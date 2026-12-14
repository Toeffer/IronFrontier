import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'
import { fluidAt, spawn, WIDTH } from '../../src/core/terrain'
import { add, catalog, goal, type Item, type Kind } from '../../src/data/catalog'
import { fuelGoal, polymerGoal } from '../../src/data/chemistry'
import { fluidPortsOf } from '../../src/data/fluids'
import { truck } from '../../src/data/vehicles'
import { implemented } from '../../src/data/tech'
import { decode, encode } from '../../src/persistence/schema'
import { addRoute, addVehicle } from '../../src/simulation/freight'
import { energyGoal, SessionWorld } from '../../src/simulation/objectives'
import { plan } from '../../src/simulation/planner'
import { anchor } from '../../src/simulation/roads'
import { assignSettlementRoute, emergencySupply, missingSettlementRoutes, settlementHousing, settlementQuota } from '../../src/simulation/settlement'
import { accepts, directions, outPorts, toWorld, type Building } from '../../src/simulation/world'

// The east settlement is the first of the save order (D-64); these tests place no north settlement.
const east = (w: SessionWorld) => w.settlements[0]

const aim = (x: number, z: number) => ({ x, z, range: 5, px: x * 4 - 2, pz: z * 4 - 2 })

// Every implemented tech; civic_industry stays locked, so consumer goods have no demand in these tests.
function world() {
  const w = new SessionWorld()
  w.researched = implemented.filter((t) => t !== 'civic_industry' && t !== 'urban_planning' && t !== 'regional_mapping' && t !== 'interregional_exchange' && t !== 'planetary_grid' && t !== 'planetary_coordination')
  w.guide.enabled = false
  return w
}
// Adds the cost first, as the energy chain test does, so the layout does not depend on the starting stock.
function put(w: SessionWorld, kind: Kind, x: number, z: number, rotation = 0, left = false): Building {
  add(w.inventory, catalog[kind].cost)
  expect(w.place({ kind, x, z, rotation, left }, aim(x, z)), kind + ' ' + x + '/' + z).toBe('ok')
  return w.at(x, z)!
}
function free(w: SessionWorld, kind: Kind, x: number, z: number, rotation = 0) {
  // Cost is not a placement rule: put() adds it, so a short stock does not count as blocked.
  return ['ok', 'cost'].includes(w.check({ kind, x, z, rotation, left: false }, aim(x, z)))
}
type Cell = { x: number; z: number }
function next(cell: Cell, dir: number) {
  const [dx, dz] = directions[dir]
  return { x: cell.x + dx, z: cell.z + dz }
}

function freePath(w: SessionWorld, kind: 'pipe' | 'road' | 'belt', start: Cell, end: Cell) {
  const key = ({ x, z }: Cell) => z * WIDTH + x
  const queue = [start]
  const previous = new Map<number, Cell | null>([[key(start), null]])
  expect(free(w, kind, start.x, start.z)).toBe(true)
  for (const cell of queue) {
    if (key(cell) === key(end)) {
      const path = [cell]
      let prior = previous.get(key(cell))
      while (prior) {
        path.push(prior)
        prior = previous.get(key(prior))
      }
      return path.reverse()
    }
    for (let dir = 0; dir < 4; dir++) {
      const n = next(cell, dir)
      if (!previous.has(key(n)) && free(w, kind, n.x, n.z)) {
        previous.set(key(n), cell)
        queue.push(n)
      }
    }
  }
  throw new Error('Kein freier Weg für ' + kind)
}

function beltToHub(w: SessionWorld, source: Building, hub: Building) {
  const output = outPorts(source)[0]
  const input = { x: hub.x, z: hub.z + 2 }
  const path = [output, ...freePath(w, 'belt', next(output, output.dir), next(input, 3)), input]
  const dir = (from: Cell, to: Cell) => directions.findIndex(([dx, dz]) => from.x + dx === to.x && from.z + dz === to.z)
  for (let i = 1; i < path.length - 1; i++) {
    const inn = dir(path[i - 1], path[i])
    const out = dir(path[i], path[i + 1])
    put(w, inn === out ? 'belt' : 'curve', path[i].x, path[i].z, inn, (out - inn + 4) % 4 === 3)
  }
}

function supplyFarm(w: SessionWorld, c: ReturnType<typeof chain>) {
  const out = next(c.pump, c.pump.rotation)
  const old = w.at(out.x, out.z)!
  expect(w.demolish(old.id, 0)).toBe('ok')
  const branch = (c.pump.rotation + 3) % 4
  const tee = put(w, 'pipe_tee', out.x, out.z, (c.pump.rotation + 1) % 4)
  const port = fluidPortsOf(c.farm.kind)[0]
  const at = toWorld(c.farm, port.u, port.v)
  const end = next(at, (c.farm.rotation + port.side) % 4)
  const path = [tee, ...freePath(w, 'pipe', next(tee, branch), end), at]
  for (let i = 1; i < path.length - 1; i++) {
    const cell = path[i]
    const sides = [path[i - 1], path[i + 1]].map(
      (n) => directions.findIndex(([dx, dz]) => cell.x + dx === n.x && cell.z + dz === n.z),
    )
    const straight = (sides[0] + 2) % 4 === sides[1]
    const kind = straight ? 'pipe' : 'pipe_curve'
    const rotation = [0, 1, 2, 3].find((r) => fluidPortsOf(kind).every((p) => sides.includes((p.side + r) % 4)))!
    put(w, kind, cell.x, cell.z, rotation)
  }
}

function stockCoal(w: SessionWorld, gen: Building, amount: number) {
  const cell = next(gen, (gen.rotation + 2) % 4)
  const store = put(w, 'storage', cell.x, cell.z, gen.rotation)
  expect(w.setOutlet(store, 'coal')).toBe('ok')
  store.input.coal = amount
}
// A pole or a building in the 5 × 5 area around c, first free cell wins.
function nearby(w: SessionWorld, c: Building, kind: Kind): Building {
  for (let dz = -2; dz <= 2; dz++)
    for (let dx = -2; dx <= 2; dx++)
      if (free(w, kind, c.x + dx, c.z + dz)) return put(w, kind, c.x + dx, c.z + dz)
  throw new Error(kind + ' has no free cell next to ' + c.kind)
}
function link(w: SessionWorld, a: Building, b: Building) {
  add(w.inventory, { copper_wire: 1 })
  expect(w.connect(a.id, b.id, 0), a.kind + ' ' + b.kind).toBe('ok')
}
// Links two poles; a link reaches 8 cells (limits.line), so relay poles are placed on the way when they are further apart.
function linkPoles(w: SessionWorld, from: Building, to: Building) {
  let at = from
  while (Math.hypot(4 * (to.x - at.x), 4 * (to.z - at.z)) > 32) {
    const d = Math.hypot(to.x - at.x, to.z - at.z),
      tx = Math.round(at.x + (7 * (to.x - at.x)) / d),
      tz = Math.round(at.z + (7 * (to.z - at.z)) / d)
    let best: [number, number] | null = null
    for (let dz = -2; dz <= 2; dz++)
      for (let dx = -2; dx <= 2; dx++) {
        const x = tx + dx,
          z = tz + dz
        if (Math.hypot(4 * (x - at.x), 4 * (z - at.z)) > 32 || !free(w, 'power_pole', x, z)) continue
        if (!best || Math.hypot(to.x - x, to.z - z) < Math.hypot(to.x - best[0], to.z - best[1])) best = [x, z]
      }
    if (!best) throw new Error('no relay pole between ' + at.x + '/' + at.z + ' and ' + to.x + '/' + to.z)
    const relay = put(w, 'power_pole', best[0], best[1])
    link(w, at, relay)
    at = relay
  }
  link(w, at, to)
}
// One coal generator in the area of the first consumer's pole; each further consumer gets a pole linked to it (40 MW covers the chain).
function grid(w: SessionWorld, consumers: Building[]) {
  const main = nearby(w, consumers[0], 'power_pole')
  const gen = nearby(w, main, 'coal_generator')
  gen.input.coal = 30
  const poles = [main]
  for (const c of consumers.slice(1)) {
    const pole = nearby(w, c, 'power_pole')
    linkPoles(w, main, pole)
    poles.push(pole)
  }
  return { gen, poles }
}

// The chain in a canonical frame: pump at (0, 0) facing west, pipes and treatment on row 0, the treatment's output and the
// hub's pipe on row 1, the food complex south of the hub. Items are [kind, x, z, rotation]; x and z are the cell with the
// smallest coordinates of the footprint. turn() and place_plan() then put the chain on the map in one of four turns.
type Piece = [Kind, number, number, number]
function layout(tx: number, hx: number, k: number, s: number): Piece[] {
  const gx = hx + s,
    fz = -8 - k
  const plan: Piece[] = [['water_pump', 0, 0, 3]]
  for (let x = tx + 2; x < 0; x++) plan.push(['pipe', x, 0, 3])
  plan.push(['water_treatment', tx, 0, 3])
  for (let x = hx + 3; x < tx; x++) plan.push(['pipe', x, 1, 3])
  plan.push(['supply_hub', hx, 0, 0], ['farm', gx, fz, 0], ['food_factory', gx, -3, 0], ['storage', gx, fz + 3, 0], ['belt', gx + 1, -1, 0])
  for (let z = fz + 3; z <= -4; z++) plan.push(['belt', gx + 1, z, 0])
  for (let z = fz + 4; z <= -4; z++) plan.push(['belt', gx, z, 0])
  return plan
}
// A quarter turn counter-clockwise R times; directions[d] becomes directions[d + R].
function turn(x: number, z: number, R: number): [number, number] {
  let a = x,
    b = z
  for (let i = 0; i < R; i++) [a, b] = [b, -a]
  return [a, b]
}
// The cells a building covers when placed at (x, z) with the rotation, as the game computes them.
function cellsOf(kind: Kind, x: number, z: number, rotation: number) {
  const size = catalog[kind].size,
    cells: string[] = []
  for (let u = 0; u < size; u++)
    for (let v = 0; v < size; v++) {
      const c = toWorld({ kind, x, z, rotation, left: false }, u, v)
      cells.push(c.x + ',' + c.z)
    }
  return cells.sort().join(' ')
}
// The canonical plan turned by R and moved so that its pump stands on (px, pz); each origin is the one the game expects.
function place_plan(R: number, px: number, pz: number, items: Piece[]): [Kind, number, number, number][] {
  return items.map(([kind, x, z, rotation]) => {
    const size = catalog[kind].size,
      cells: [number, number][] = []
    for (let u = 0; u < size; u++)
      for (let v = 0; v < size; v++) {
        const [dx, dz] = turn(x + u, z + v, R)
        cells.push([px + dx, pz + dz])
      }
    const rot = (rotation + R) % 4,
      want = cells.map(([a, b]) => a + ',' + b).sort().join(' '),
      origin = cells.find(([a, b]) => cellsOf(kind, a, b, rot) === want)
    if (!origin) throw new Error('no origin for ' + kind)
    return [kind, origin[0], origin[1], rot]
  })
}
// The first pump cell on water in the east whose whole chain is free and inside the map; the hub stands in the Ostregion.
// The map has two small ponds, hemmed in by ore: the search tries every turn of the chain.
function site(w: SessionWorld) {
  for (let pz = 12; pz < 60; pz++)
    for (let px = 66; px < 120; px++) {
      if (fluidAt(px, pz) !== 'water') continue
      for (let R = 0; R < 4; R++)
        for (let k = 0; k <= 8; k++)
          for (let s = 1; s >= -1; s--)
            for (let tx = -3; tx >= -12; tx--)
              for (let hx = tx - 4; hx >= tx - 10; hx--) {
                const plan = place_plan(R, px, pz, layout(tx, hx, k, s))
                const hub = plan.find(([kind]) => kind === 'supply_hub')!
                if (hub[1] < 64) continue
                if (plan.every(([kind, x, z, rotation]) => x >= 0 && z >= 0 && x < WIDTH && z < WIDTH && free(w, kind, x, z, rotation)))
                  return { px, pz, plan }
              }
    }
  throw new Error('no site for the water chain')
}

// The whole chain (D-59): water pump → pipes → treatment → pipes → hub, the food complex into the hub's back edge.
// Every consumer is powered by one coal generator.
function chain(w: SessionWorld) {
  const { px, pz, plan } = site(w)
  for (const [kind, x, z, rotation] of plan) put(w, kind, x, z, rotation)
  const pick = (kind: Kind) => {
    const [, x, z] = plan.find(([k]) => k === kind)!
    return w.at(x, z)!
  }
  const pump = w.at(px, pz)!,
    treat = pick('water_treatment'),
    hub = pick('supply_hub'),
    farm = pick('farm'),
    factory = pick('food_factory'),
    salt = pick('storage')
  expect(w.setRecipe(treat, 'treat_water')).toBe('ok')
  expect(w.setRecipe(farm, 'grow_biomass')).toBe('ok')
  expect(w.setRecipe(factory, 'make_food')).toBe('ok')
  expect(w.setOutlet(salt, 'salt')).toBe('ok')
  add(salt.input, { salt: 100 })
  const { gen, poles } = grid(w, [pump, treat, hub, farm, factory])
  return { px, pz, pump, treat, hub, farm, factory, salt, gen, poles }
}
// The farm's water is stocked each tick: the test has no second pump for it. The pump and treatment chain is real.
function feedFarm(c: { farm: Building; gen: Building }) {
  c.farm.fluid = { water: 2000 }
  c.gen.input.coal = 30
}
// Ten minutes (600 ticks each) with the farm and the generator refuelled.
function minute(w: SessionWorld, c: { farm: Building; gen: Building }) {
  for (let t = 0; t < 600; t++) {
    feedFarm(c)
    w.step()
  }
}

// The planner reaches the raw water through the pumps: potable water, food and goods each end in a pump or a miner.
it('Planer: Trinkwasser, Nahrung und Konsumgüter bis zu Pumpen und Vorkommen', () => {
  const water = plan('potable_water', 20)
  expect(water.machines.map((m) => m.recipe)).toEqual(expect.arrayContaining(['treat_water']))
  expect(water.rawFluids.map((r) => r.fluid)).toContain('water')
  const food = plan('food', 10)
  expect(food.machines.map((m) => m.recipe)).toEqual(expect.arrayContaining(['make_food', 'grow_biomass']))
  expect(food.rawFluids.map((r) => r.fluid)).toContain('water')
  expect(plan('consumer_goods', 4).machines.map((m) => m.recipe)).toContain('make_consumer_goods')
})

it('Wasserkette: Pumpe, Rohr, Aufbereitung, Rohr, Hub; Trinkwasser kommt im Hub an', { timeout: 60000 }, () => {
  const w = world()
  const c = chain(w)
  for (let t = 0; t < 300; t++) {
    c.gen.input.coal = 30
    w.step()
  }
  expect(c.hub.fluid?.potable_water ?? 0).toBeGreaterThan(0)
})

it('Nahrungskette: Farm, Salzlager und Nahrungsfabrik liefern Nahrung über das Band in den Hub', { timeout: 60000 }, () => {
  const w = world()
  const c = chain(w)
  for (let t = 0; t < 1200; t++) {
    feedFarm(c)
    w.step()
  }
  expect(c.hub.input.food ?? 0).toBeGreaterThan(0)
})

it('Hub-Anschlüsse: Band stoppt bei 400 Nahrung, falsches Gut (Eisenplatte) wird abgewiesen', { timeout: 60000 }, () => {
  const w = world()
  const { hub } = chain(w)
  // A depot next to the hub feeds its back edge through a belt, as in the freight test below.
  const d = depot(w, hub, 'food')
  d.input.food = 500
  hub.input.food = 398
  for (let t = 0; t < 300; t++) w.step()
  expect(hub.input.food).toBe(400)
  expect(d.input.food).toBeGreaterThan(0)
})

it('Freight: ein Depot neben dem Hub gibt Nahrung über ein Band in den Hub', { timeout: 60000 }, () => {
  const w = world()
  const { hub } = chain(w)
  const { src, dst } = foodRoute(w, hub, 10)
  for (let t = 0; t < 260; t++) w.step()
  expect(w.orders[0]?.status).toBe('transit')
  expect(dst.input.food).toBeUndefined()
  w.inventory = {}
  const resumed = decode(encode(w, spawn)).world
  for (let t = 0; t < 1800; t++) resumed.step()
  const consumed = resumed.ledger.reduce((n, entry) => n + (entry.consumed.food ?? 0), 0)
  expect((resumed.buildings.get(hub.id)!.input.food ?? 0) + consumed).toBe(40)
  expect(resumed.buildings.get(src.id)!.input.food).toBeUndefined()
})

function foodRoute(w: SessionWorld, hub: Building, wait: number | null) {
  const dst = depot(w, hub, 'food')
  const src = put(w, 'freight_depot', 54, 29)
  for (const cell of freePath(w, 'road', anchor(src), anchor(dst))) put(w, 'road', cell.x, cell.z)
  src.input = { food: 40, battery_cell: 5 }
  add(w.inventory, truck.cost)
  expect(addRoute(w, src.id, dst.id, 'food', wait)).toBe('ok')
  const route = w.routes[w.routes.length - 1]
  expect(addVehicle(w, route.id)).toBe('ok')
  return { src, dst, route }
}

it('Stadtplanung reserviert eine dringende Teillieferung und deckt danach nur offenen Bedarf', { timeout: 60000 }, () => {
  const w = world()
  w.researched.push('civic_industry', 'urban_planning')
  const { hub } = chain(w)
  const { src, dst, route } = foodRoute(w, hub, null)
  expect(assignSettlementRoute(w, east(w)!, 'food', route.id)).toBe(true)
  expect(emergencySupply(w, east(w)!, 'food')).toBe('Notversorgung beauftragt')
  expect(w.orders[0]).toMatchObject({ urgent: true, reservation: { food: 2 } })
  expect(src.input.food).toBe(40)
  expect(src.input.battery_cell).toBeLessThan(5)
  expect(emergencySupply(w, east(w)!, 'food')).not.toBe('Notversorgung beauftragt')
  w.inventory = {}
  const resumed = decode(encode(w, spawn)).world
  expect(east(resumed)?.routes).toEqual({ food: route.id })
  expect(resumed.orders[0].urgent).toBe(true)
  for (let t = 0; t < 1800; t++) resumed.step()
  expect(resumed.orders[0]).toBeDefined()
  const received = resumed.buildings.get(hub.id)!.input.food ?? 0
  const delivered = resumed.buildings.get(dst.id)!.input.food ?? 0
  expect(received + delivered).toBeLessThanOrEqual(20)
  expect(resumed.buildings.get(src.id)!.input.food ?? 0).toBeGreaterThanOrEqual(18)
})

it.skipIf(!process.env.IRON_FRONTIER_SETTLEMENT_SHIPPING_FIXTURE)('erzeugt den Siedlungsstand mit leerem Zieldepot und einer LKW-Strecke', () => {
  const w = world()
  w.researched.push('civic_industry', 'urban_planning')
  const { hub } = chain(w)
  foodRoute(w, hub, null)
  w.inventory = {}
  const pose = { ...spawn, x: (hub.x + 1.5) * 4, z: (hub.z + 3) * 4 + 1.5, yaw: Math.PI, pitch: 0.41 }
  const text = encode(w, pose)
  expect(decode(text).world.vehicles).toHaveLength(1)
  writeFileSync(join(dirname(fileURLToPath(import.meta.url)), '../fixtures/saves/v18-175-settlement-dispatch.json'), text + '\n')
})

// V0.9 (D-64): goods with demand and no route to the hub are listed; a settlement without hub lists nothing.
it('Fehlende Strecke: Nahrung und Konsumgüter fehlen, bis eine Lieferstrecke zum Hub führt', { timeout: 60000 }, () => {
  const w = world()
  w.researched.push('civic_industry', 'urban_planning')
  const { hub } = chain(w)
  const s = east(w)!
  s.population = 50
  expect(missingSettlementRoutes(w, s)).toEqual(['food', 'consumer_goods'])
  foodRoute(w, hub, null)
  expect(missingSettlementRoutes(w, s)).toEqual(['consumer_goods'])
  s.hub = null
  expect(missingSettlementRoutes(w, s)).toEqual([])
})

it('Freight: falsches Gut (Eisenplatte) bleibt auf dem Band und erreicht den Hub nie', { timeout: 60000 }, () => {
  const w = world()
  const { hub } = chain(w)
  const d = depot(w, hub, 'iron_plate')
  d.input.iron_plate = 20
  for (let t = 0; t < 300; t++) w.step()
  // The belt takes a few plates and holds them; the hub never takes one.
  expect(hub.input.iron_plate ?? 0).toBe(0)
  expect(d.input.iron_plate).toBeGreaterThan(0)
})

// A freight depot whose output runs on two belts into the hub's back edge (D-59: depot → belt → hub). The search turns with
// the hub, so it finds a free back edge in any orientation.
function depot(w: SessionWorld, hub: Building, item: Item) {
  const back = (hub.rotation + 2) % 4,
    into = (back + 2) % 4,
    [bx, bz] = directions[back]
  for (let x = hub.x - 1; x < hub.x + 4; x++)
    for (let z = hub.z - 1; z < hub.z + 4; z++) {
      // An edge cell of the hub's back face, with the belt cells B1 and B2 outward and the depot's output cell D beyond.
      if (!accepts(hub, x, z, back)) continue
      const b1 = { x: x + bx, z: z + bz },
        b2 = { x: b1.x + bx, z: b1.z + bz },
        d = { x: b2.x + bx, z: b2.z + bz }
      for (let ox = d.x - 2; ox <= d.x + 1; ox++)
        for (let oz = d.z - 2; oz <= d.z + 1; oz++) {
          const port = outPorts({ kind: 'freight_depot', x: ox, z: oz, rotation: into, left: false }).some(
            (q) => q.x === d.x && q.z === d.z && q.dir === into,
          )
          if (!port || !free(w, 'freight_depot', ox, oz, into) || !free(w, 'belt', b1.x, b1.z, into) || !free(w, 'belt', b2.x, b2.z, into)) continue
          const out = put(w, 'freight_depot', ox, oz, into)
          put(w, 'belt', b2.x, b2.z, into)
          put(w, 'belt', b1.x, b1.z, into)
          expect(w.setOutlet(out, item)).toBe('ok')
          return out
        }
    }
  throw new Error('no room for a depot at the hub')
}

it.each([
  { product: 'infrastructure_module', base: 'construction_kit', wiring: 'cable' },
  { product: 'grid_module', base: 'advanced_alloy', wiring: 'copper_coil' },
] as const)('$product braucht alle drei Eingänge und erreicht über ein Band das Lager', ({ product, base, wiring }) => {
  const w = world()
  w.researched = [...implemented]
  const c = chain(w)
  const { ax, az } = kitLine(w, c.poles)
  const assembler = put(w, 'assembler', ax, az)
  expect(w.setRecipe(assembler, `make_${product}`)).toBe('ok')
  const supplies = [
    { item: base, amount: 2, x: ax, z: az - 1, rotation: 0 },
    { item: 'controller', amount: 1, x: ax + 1, z: az - 1, rotation: 0 },
    { item: wiring, amount: 4, x: ax - 1, z: az, rotation: 1 },
  ] as const
  for (const { item, amount, x, z, rotation } of supplies) {
    const feed = put(w, 'storage', x, z, rotation)
    feed.input[item] = amount
    expect(w.setOutlet(feed, item)).toBe('ok')
  }
  stockCoal(w, c.gen, 10)
  put(w, 'belt', ax + 1, az + 2)
  const store = put(w, 'storage', ax + 1, az + 3)
  for (let t = 0; t < 370; t++) w.step()
  expect(store.input).toEqual({ [product]: 1 })
  expect(assembler.input).toEqual({})
  expect(w.withdraw(store)).toBe('ok')
  expect(w.inventory[product]).toBe(1)
})

it('packt erst mit Planetarer Koordination fünf Nahrung und zwei Konsumgüter und lädt den laufenden Auftrag', () => {
  const w = world()
  w.researched = implemented.filter((t) => t !== 'planetary_coordination')
  const c = chain(w)
  const { ax, az } = kitLine(w, c.poles)
  const assembler = put(w, 'assembler', ax, az)
  expect(w.setRecipe(assembler, 'make_regional_supply_kit')).toBe('recipe')
  w.researched.push('planetary_coordination')
  expect(w.setRecipe(assembler, 'make_regional_supply_kit')).toBe('ok')
  for (const [offset, item, amount] of [[0, 'food', 5], [1, 'consumer_goods', 2]] as const) {
    const feed = put(w, 'storage', ax + offset, az - 1)
    feed.input[item] = amount
    expect(w.setOutlet(feed, item)).toBe('ok')
  }
  stockCoal(w, c.gen, 10)
  put(w, 'belt', ax + 1, az + 2)
  const store = put(w, 'storage', ax + 1, az + 3)
  for (let t = 0; t < 80; t++) w.step()
  expect(assembler.job?.consumed).toEqual({ food: 5, consumer_goods: 2 })
  const restored = decode(encode(w, spawn)).world
  for (let t = 0; t < 150; t++) restored.step()
  expect(restored.buildings.get(store.id)?.input).toEqual({ regional_supply_kit: 1 })
})

it('Montageanlage: Baukit aus dem Vorrat, ein Wohnmodul aus Baukit hebt den Wohnraum auf 70', { timeout: 60000 }, () => {
  const w = world()
  const c = chain(w)
  expect(settlementHousing(w, east(w)!)).toBe(20)
  const { ax, az } = kitLine(w, c.poles)
  const kits = put(w, 'assembler', ax, az, 0)
  expect(w.setRecipe(kits, 'make_construction_kit')).toBe('ok')
  const feeds = [
    { item: 'steel_plate', amount: 100, x: ax, z: az - 1, rotation: 0 },
    { item: 'concrete', amount: 100, x: ax + 1, z: az - 1, rotation: 0 },
    { item: 'frame', amount: 50, x: ax - 1, z: az, rotation: 1 },
  ] as const
  for (const { item, amount, x, z, rotation } of feeds) {
    const feed = put(w, 'storage', x, z, rotation)
    expect(w.setOutlet(feed, item)).toBe('ok')
    feed.input[item] = amount
  }
  stockCoal(w, c.gen, 90)
  put(w, 'belt', ax + 1, az + 2, 0)
  const store = put(w, 'storage', ax + 1, az + 3, 0)
  for (let t = 0; t < 6400 && store.input.construction_kit !== 50; t++) w.step()
  expect(store.input.construction_kit).toBe(50)
  expect(w.withdraw(store)).toBe('ok')
  const pole = c.poles[0]
  add(w.inventory, { steel_beam: 10 })
  const target = Array.from({ length: 25 }, (_, i) => ({ x: pole.x + i % 5 - 2, z: pole.z + Math.floor(i / 5) - 2 }))
    .find(({ x, z }) => free(w, 'housing_module', x, z))!
  expect(w.place({ kind: 'housing_module', ...target, rotation: 0, left: false }, aim(target.x, target.z))).toBe('ok')
  expect(w.inventory.construction_kit).toBeUndefined()
  expect(settlementHousing(w, east(w)!)).toBe(70)
})

// Housing counts follow building and demolition at once (the cached module list, D-59), without a scan per call.
it('Wohnraum-Cache: ein gebautes Modul hebt den Wohnraum, der Abriss senkt ihn wieder', { timeout: 60000 }, () => {
  const w = world()
  const c = chain(w)
  add(w.inventory, { construction_kit: 50 })
  const module = nearby(w, c.poles[0], 'housing_module')
  expect(settlementHousing(w, east(w)!)).toBe(70)
  expect(w.demolish(module.id, 5)).toBe('ok')
  expect(settlementHousing(w, east(w)!)).toBe(20)
})

// An assembler origin with its output belt and storage free, all inside the 5 × 5 area of one pole.
function kitLine(w: SessionWorld, poles: Building[]) {
  for (const p of poles)
    for (let az = p.z - 2; az <= p.z + 2; az++)
      for (let ax = p.x - 2; ax <= p.x + 2; ax++)
        if (free(w, 'assembler', ax, az) && free(w, 'belt', ax + 1, az + 2) && free(w, 'storage', ax + 1, az + 3)
          && free(w, 'storage', ax, az - 1) && free(w, 'storage', ax + 1, az - 1) && free(w, 'storage', ax - 1, az))
          return { ax, az }
  throw new Error('no room for the assembler line')
}

// Ten minutes fully supplied: the quotas are 100 and the population grows from 20 to at least 45.
it('Zehn Minuten voll versorgt: Quoten 100, Bevölkerung wächst auf 45 oder mehr', { timeout: 180000 }, () => {
  const w = world()
  const c = chain(w)
  supplyFarm(w, c)
  stockCoal(w, c.gen, 90)
  add(w.inventory, { construction_kit: 50 })
  nearby(w, c.poles[0], 'housing_module')
  expect(east(w)!.population).toBe(20)
  for (let t = 0; t < 600; t++) w.step()
  for (let m = 0; m < 10; m++) {
    for (let t = 0; t < 600; t++) w.step()
    const quota = settlementQuota(east(w)!)!
    expect(quota, 'Minute ' + (m + 1)).toMatchObject({ food: 100, potable_water: 100, power: 100 })
  }
  expect(east(w)!.population).toBeGreaterThanOrEqual(45)
})

function operatingSettlement() {
  const w = world()
  w.researched.push('civic_industry', 'urban_planning')
  w.delivered = { ...goal }
  w.completedPhases = ['mechanization', 'industrialization', 'electromechanics']
  w.motorTest.streak = 2
  w.chemistry = { polymers: { ...polymerGoal }, fuelMl: fuelGoal }
  w.electronics.delivered = { pcb: 100, computer: 30, controller: 10 }
  w.energy.delivered = { ...energyGoal }
  const c = chain(w)
  supplyFarm(w, c)
  stockCoal(w, c.gen, 400)
  const gen = put(w, 'coal_generator', 84, 9)
  stockCoal(w, gen, 400)
  const basePole = c.poles[0]
  link(w, basePole, gen)
  const houses = [nearby(w, basePole, 'housing_module'), nearby(w, basePole, 'housing_module')]
  const factory = put(w, 'consumer_goods_factory', 82, 21)
  expect(w.setRecipe(factory, 'make_consumer_goods')).toBe('ok')
  const feeds = [
    { item: 'plastic', n: 300, x: 82, z: 20, rotation: 0 },
    { item: 'aluminum_ingot', n: 150, x: 83, z: 20, rotation: 0 },
    { item: 'pcb', n: 150, x: 81, z: 21, rotation: 1 },
  ] as const
  for (const { item, n, x, z, rotation } of feeds) {
    const store = put(w, 'storage', x, z, rotation)
    store.input[item] = n
    expect(w.setOutlet(store, item)).toBe('ok')
  }
  const pole = nearby(w, factory, 'power_pole')
  linkPoles(w, basePole, pole)
  beltToHub(w, factory, c.hub)
  w.inventory = {}
  return { w, c, houses, factory }
}

it('Siedlungsauftrag wächst von 20 auf 100, speichert die Serie und bleibt nach dem Abschluss erreicht', { timeout: 90000 }, () => {
  const { w, c } = operatingSettlement()
  expect(east(w)?.population).toBe(20)
  for (let t = 0; t < 33 * 600 && east(w)?.goal?.minutes !== 9; t++) w.step()
  expect(east(w)?.population).toBeGreaterThanOrEqual(100)
  expect(east(w)?.goal?.minutes).toBe(9)
  w.inventory = {}
  const save = encode(w, spawn)
  const copy = decode(save).world
  expect(east(copy)?.goal).toEqual(east(w)?.goal)
  const disrupted = decode(save).world
  const hub = disrupted.buildings.get(c.hub.id)!
  expect(disrupted.setOff(hub, true)).toBe('ok')
  for (let t = 0; t < 600; t++) {
    copy.step()
    disrupted.step()
  }
  expect(east(copy)?.goal?.minutes).toBe(10)
  expect(east(disrupted)?.goal?.minutes).toBe(0)
  expect(east(disrupted)?.last?.power).toBe(0)
  expect(disrupted.setOff(hub, false)).toBe('ok')
  for (let t = 0; t < 600; t++) disrupted.step()
  expect(east(disrupted)?.goal?.minutes).toBe(1)
  expect(east(decode(encode(copy, spawn)).world)?.goal?.minutes).toBe(10)

  const shortages = [
    { need: 'food', building: c.factory.id },
    { need: 'potable_water', building: c.treat.id },
    { need: 'consumer_goods', building: w.sorted().find((b) => b.kind === 'consumer_goods_factory')!.id },
  ] as const
  for (const { need, building } of shortages) {
    const branch = decode(encode(copy, spawn)).world
    const producer = branch.buildings.get(building)!
    expect(branch.setOff(producer, true)).toBe('ok')
    for (let min = 0; min < 20 && east(branch)!.last![need] === 100; min++)
      for (let t = 0; t < 600; t++) branch.step()
    expect(east(branch)?.last?.[need], need).toBeLessThan(100)
    expect(branch.setOff(producer, false)).toBe('ok')
    // At 120 inhabitants the original line needs some time to catch up with its 100-person design rate.
    for (let min = 0; min < 18 && east(branch)!.last![need] !== 100; min++)
      for (let t = 0; t < 600; t++) branch.step()
    expect(east(branch)?.last?.[need], need).toBe(100)
    expect(east(branch)?.goal?.minutes).toBe(10)
  }
})

it.skipIf(!process.env.IRON_FRONTIER_SETTLEMENT_RELEASE_FIXTURE)('erzeugt den Siedlungsstand kurz vor Spielabschluss', { timeout: 90000 }, () => {
  const { w, c } = operatingSettlement()
  for (let t = 0; t < 33 * 600 && east(w)?.goal?.minutes !== 9; t++) w.step()
  expect(east(w)?.goal?.minutes).toBe(9)
  for (let t = 0; t < 560; t++) w.step()
  const pose = { ...spawn, x: (c.hub.x + 1.5) * 4, z: (c.hub.z + 3) * 4 + 1.5, yaw: Math.PI, pitch: 0.41 }
  const text = encode(w, pose)
  expect(east(decode(text).world)?.goal).toEqual({ minutes: 9, eligible: true })
  writeFileSync(join(dirname(fileURLToPath(import.meta.url)), '../fixtures/saves/v18-180-settlement-goal.json'), text + '\n')
})

// Run with IRON_FRONTIER_SETTLEMENT_CHAIN_FIXTURE=1; the file is then kept unchanged.
// The running chain (D-59): hub with food and potable water, population 45 after ten full minutes, 300 ticks into the eleventh.
it.skipIf(!process.env.IRON_FRONTIER_SETTLEMENT_CHAIN_FIXTURE)('erzeugt tests/fixtures/saves/v17-170-settlement-chain.json', { timeout: 300000 }, () => {
  const w = world()
  const c = chain(w)
  add(w.inventory, { construction_kit: 50 })
  nearby(w, c.poles[0], 'housing_module')
  for (let m = 0; m < 10; m++) minute(w, c)
  for (let t = 0; t < 300; t++) {
    feedFarm(c)
    w.step()
  }
  w.inventory = {}
  const text = encode(w, spawn) + '\n'
  writeFileSync(join(dirname(fileURLToPath(import.meta.url)), '../fixtures/saves/v17-170-settlement-chain.json'), text)
})
