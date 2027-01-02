import { nextCell } from '../core/planet-ground'
import { ground } from '../core/terrain-access'
import { LEGACY_WORLD, type WorldSpec } from '../core/world-spec'
import { recipes } from '../data/catalog'
import { settlementSpec } from './settlement'
import { addFluid, fluidLimits, fluidPortsOf, holdsFluid, recipeFluidAt, type Fluid, type FluidBag } from '../data/fluids'
import { toWorld, type Building } from './world'

// One fluid port of a building. k is the index among the ports with the same io (D-37 table order).
export type Endpoint = { b: Building; port: number; k: number; x: number; z: number; dir: number; io: 'in' | 'out' | 'both'; storey: number }
export type FluidNetwork = { endpoints: Endpoint[]; tanks: Building[]; medium: Fluid | null; mixed: boolean; moved: number }
export type Change = { b: Building; fluid: Fluid; ml: number }

const joined = ['pipe', 'pipe_curve', 'pipe_tee', 'pipe_riser', 'tank']

export function bagOf(b: Building): FluidBag {
  return (b.fluid ??= {})
}

// Endpoints are numbered in (building id, port index) order, which the caller supplies sorted by id.
// Only groups with at least two endpoints are networks, since every link joins two endpoints.
export function buildNetworks(buildings: Building[], spec: WorldSpec = LEGACY_WORLD): FluidNetwork[] {
  const ends: Endpoint[] = []
  for (const b of buildings) {
    const defs = fluidPortsOf(b.kind, b.left)
    defs.forEach((p, port) => {
      const cell = toWorld(b, p.u, p.v)
      const k = defs.slice(0, port).filter((q) => q.io === p.io).length
      ends.push({ b, port, k, x: cell.x, z: cell.z, dir: (b.rotation + p.side) % 4, io: p.io, storey: (b.storey ?? 0) + (p.storey ?? 0) })
    })
  }
  const parent = ends.map((_, i) => i)
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])))
  const union = (i: number, j: number) => {
    parent[find(i)] = find(j)
  }
  const at = new Map<string, number>()
  const first = new Map<Building, number>()
  ends.forEach((e, i) => {
    // D-73: ports meet only within one storey.
    at.set(e.x + ',' + e.z + ',' + e.dir + ',' + e.storey, i)
    if (!joined.includes(e.b.kind)) return
    if (first.has(e.b)) union(i, first.get(e.b)!)
    else first.set(e.b, i)
  })
  ends.forEach((e, i) => {
    const to = nextCell(spec, e.x, e.z, e.dir)
    const j = at.get(to.x + ',' + to.z + ',' + ((to.dir + 2) % 4) + ',' + e.storey)
    if (j !== undefined) union(i, j)
  })
  const groups = new Map<number, Endpoint[]>()
  ends.forEach((e, i) => {
    const root = find(i)
    groups.set(root, [...(groups.get(root) ?? []), e])
  })
  return [...groups.values()]
    .filter((list) => list.length > 1)
    .map((list) => ({
      endpoints: list,
      tanks: [...new Map(list.filter((e) => e.b.kind === 'tank').map((e) => [e.b.id, e.b])).values()].sort(
        (x, y) => x.id - y.id,
      ),
      medium: null,
      mixed: false,
      moved: 0,
    }))
}

function held(bag: FluidBag): Fluid | null {
  return (Object.keys(bag) as Fluid[])[0] ?? null
}

// The fluid an endpoint offers (D-38 sources), or null.
// Pipe pieces hold nothing, so they never get a bag here (their schema rejects a fluid field).
function offered(e: Endpoint, recipeBook: typeof recipes): Fluid | null {
  const b = e.b
  if (!holdsFluid(b.kind)) return null
  const bag = bagOf(b)
  if (b.kind === 'tank') return b.drain && e.port === 0 ? held(bag) : null
  if (e.io !== 'out') return null
  if (b.kind === 'fuel_storage') return b.drain && bag.fuel ? 'fuel' : null
  if (b.kind === 'valve') return b.open ? held(bag) : null
  if (b.kind === 'water_pump' || b.kind === 'oil_pump') return held(bag)
  if (!b.recipe) return null
  const key = recipeFluidAt(recipeBook[b.recipe], 'out', e.k)
  return key && (bag[key] ?? 0) > 0 ? key : null
}

// The mL an endpoint accepts of fluid m (D-38 sinks), capped by the per-tick rate.
function accepts(e: Endpoint, m: Fluid, rate: number, recipeBook: typeof recipes): number {
  const b = e.b
  if (e.io !== 'in' || !holdsFluid(b.kind)) return 0
  const bag = bagOf(b)
  if (b.kind === 'fuel_storage')
    return !b.drain && m === 'fuel' ? Math.min(fluidLimits.tank - (bag.fuel ?? 0), rate) : 0
  // V0.8 (D-59): the hub takes potable water up to the stock limit, like a machine input.
  if (b.kind === 'supply_hub') return m === 'potable_water' ? Math.min(settlementSpec.stock.potable_water - (bag[m] ?? 0), rate) : 0
  // V0.7 (D-54): a cooling station buffers water only, up to the pump buffer.
  if (b.kind === 'cooling_station') return m === 'water' ? Math.min(fluidLimits.pumpBuffer - (bag.water ?? 0), rate) : 0
  if (b.kind === 'valve') {
    if (!b.open || (b.filter ?? m) !== m || Object.keys(bag).some((k) => k !== m)) return 0
    return Math.min(fluidLimits.valve - (bag[m] ?? 0), rate)
  }
  if (b.recipe) {
    const recipe = recipeBook[b.recipe]
    if (recipeFluidAt(recipe, 'in', e.k) !== m) return 0
    return Math.max(0, Math.min(2 * recipe.fluidIn[m]! - (bag[m] ?? 0), rate))
  }
  return 0
}

export function pumpRate(pump: Building, net: FluidNetwork, spec: WorldSpec = LEGACY_WORLD) {
  // Linear pump curve. A shared header is sized for its highest outlet.
  const cellMeters = spec.cellMeters
  const source = ground(spec, pump.x * cellMeters + cellMeters / 2, pump.z * cellMeters + cellMeters / 2)
  let rise = 0
  // D-73: an endpoint on storey 1 lies 4 m higher.
  for (const { b, x, z, storey } of net.endpoints) {
    const level = b.kind === 'tank' ? 4 * Object.values(b.fluid ?? {}).reduce((a, n) => a + n, 0) / fluidLimits.tank : 0
    rise = Math.max(rise, ground(spec, x * cellMeters + cellMeters / 2, z * cellMeters + cellMeters / 2) + 4 * (storey ?? 0) + level - source)
  }
  return Math.max(0, Math.floor(fluidLimits.pump * (1 - rise / 12)))
}
// Plans one network against the tick's snapshot and returns the changes; sets medium, mixed and moved.
export function flowNetwork(net: FluidNetwork, foundations = false, recipeBook = recipes, spec: WorldSpec = LEGACY_WORLD): Change[] {
  net.medium = null
  net.mixed = false
  net.moved = 0
  const tankFluids = [...new Set(net.tanks.flatMap((t) => Object.keys(bagOf(t)) as Fluid[]))]
  if (tankFluids.length > 1) {
    net.mixed = true
    return []
  }
  const rate = fluidLimits.rate,
    ends = net.endpoints,
    sourceFluid = ends.map((e) => offered(e, recipeBook)),
    medium = tankFluids[0] ?? sourceFluid.find((f) => f) ?? null
  if (!medium) return []
  net.medium = medium

  const flowLimit = (b: Building) => foundations && (b.kind === 'water_pump' || b.kind === 'oil_pump')
    ? pumpRate(b, net, spec) : rate
  const sources = ends.flatMap((e, i) =>
      sourceFluid[i] === medium ? [{ b: e.b, offer: Math.min(bagOf(e.b)[medium] ?? 0, flowLimit(e.b)) }] : [],
    ),
    sinks = ends.flatMap((e) => {
      const demand = accepts(e, medium, rate, recipeBook)
      return demand ? [{ b: e.b, demand }] : []
      // D-106: cooling stations drink first; a dry reactor trips within a second, a farm only waits.
    }).sort((p, q) => Number(q.b.kind === 'cooling_station') - Number(p.b.kind === 'cooling_station')),
    buffers = net.tanks.filter((t) => !t.drain),
    free = buffers.reduce((n, t) => n + fluidLimits.tank - (bagOf(t)[medium] ?? 0), 0),
    stock = buffers.reduce((n, t) => n + (bagOf(t)[medium] ?? 0), 0),
    offers = sources.reduce((n, s) => n + s.offer, 0),
    demands = sinks.reduce((n, s) => n + s.demand, 0),
    direct = Math.min(offers, demands, rate),
    toTanks = offers > direct ? Math.min(offers - direct, free, rate - direct) : 0,
    fromTanks = demands > direct ? Math.min(demands - direct, stock, rate - direct) : 0

  const changes: Change[] = []
  let take = direct + toTanks
  for (const s of sources) {
    const n = Math.min(s.offer, take)
    if (n) changes.push({ b: s.b, fluid: medium, ml: -n })
    take -= n
  }
  let give = direct + fromTanks
  for (const s of sinks) {
    const n = Math.min(s.demand, give)
    if (n) changes.push({ b: s.b, fluid: medium, ml: n })
    give -= n
  }
  let put = toTanks
  for (const t of buffers) {
    const n = Math.min(put, fluidLimits.tank - (bagOf(t)[medium] ?? 0))
    if (n) changes.push({ b: t, fluid: medium, ml: n })
    put -= n
  }
  let drawn = fromTanks
  for (const t of buffers) {
    const n = Math.min(drawn, bagOf(t)[medium] ?? 0)
    if (n) changes.push({ b: t, fluid: medium, ml: -n })
    drawn -= n
  }
  net.moved = direct + toTanks + fromTanks
  return changes
}

export function applyChanges(changes: Change[]) {
  for (const c of changes) addFluid(bagOf(c.b), { [c.fluid]: c.ml })
}
