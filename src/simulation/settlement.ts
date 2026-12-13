import { add, total, type Bag, type Item } from '../data/catalog'
import { addFluid, type FluidBag } from '../data/fluids'
import { regionOf } from '../data/regions'
import { depotSpec, isDepot } from '../data/vehicles'
import { emergencyDeparture, orderState, vehicleState } from './freight'
import type { SessionWorld } from './objectives'
import { accepts, directions, outPorts, type Route } from './world'

// V0.8 (D-58): starting values, balanced later. Demand is per 100 inhabitants per minute (600 ticks).
export const settlementSpec = {
  start: 20,
  floor: 10,
  hubHousing: 20,
  moduleHousing: 50,
  minute: 600,
  grow: 5,
  decline: 2,
  fullStreak: 5,
  shortStreak: 5,
  attractiveStart: 100,
  attractiveLoss: 10,
  attractiveGain: 5,
  demand: { food: 10, potable_water: 20000, consumer_goods: 4 },
  stock: { item: 400, potable_water: 200000 },
}

export type Need = keyof typeof settlementSpec.demand
export const settlementGoods = ['food', 'consumer_goods'] as const
export const settlementGoal = { population: 100, minutes: 10 }
export type SettlementGood = typeof settlementGoods[number]
export type Quota = { food: number; potable_water: number; consumer_goods: number | null; power: number }
// V0.9 (D-64): one settlement per region; the array order is east before north.
export type SettlementRegion = 'east' | 'north'
export const settlementRegions: readonly SettlementRegion[] = ['east', 'north']
export type Settlement = {
  region: SettlementRegion
  hub: number | null
  population: number
  attractiveness: number
  full: number
  short: number
  acc: Record<Need, number>
  powered: number
  last: Quota | null
  routes?: Partial<Record<SettlementGood, number>>
  // V0.8 goal (D-60): a property of the east settlement only (D-64).
  goal?: { minutes: number; eligible: boolean }
}

export function newSettlement(hub: number, region: SettlementRegion): Settlement {
  return {
    region,
    hub,
    population: settlementSpec.start,
    attractiveness: settlementSpec.attractiveStart,
    full: 0,
    short: 0,
    acc: { food: 0, potable_water: 0, consumer_goods: 0 },
    powered: 0,
    last: null,
  }
}

// Housing places: 20 while the hub exists, plus 50 per housing module in the settlement's region. Derived, not saved.
export function settlementHousing(w: SessionWorld, s: Settlement) {
  let modules = 0
  for (const b of w.housingModules()) if (regionOf(b.x, b.z) === s.region) modules++
  return (s.hub === null ? 0 : settlementSpec.hubHousing) + settlementSpec.moduleHousing * modules
}

// Units needed in the next minute per class, without moving the accumulators. Consumer goods only after civic_industry.
export function settlementDemand(w: SessionWorld, s: Settlement) {
  const need = (c: Need) => Math.floor(((s.population * settlementSpec.demand[c]) + s.acc[c]) / 100)
  return {
    food: need('food'),
    potable_water: need('potable_water'),
    consumer_goods: w.researched.includes('civic_industry') ? need('consumer_goods') : null,
  }
}

// The quotas of the last full minute, or null before the first one.
export function settlementQuota(s: Settlement): Quota | null {
  return s.last
}

// Traverse the depot's actual forward path. Stop at buildings that consume, divert or store the cargo.
function deliveryBelt(w: SessionWorld, s: Settlement, route: Route, good: SettlementGood) {
  const depot = w.buildings.get(route.destination)
  if (!depot || !isDepot(depot.kind) || (depot.outlet !== good && depot.outlet !== 'all') || (depot.item && depot.item !== good)) return null
  const line = new Map<number, typeof depot>()
  let current = depot
  while (true) {
    const port = outPorts(current)[0]
    if (!port) return null
    const [dx, dz] = directions[port.dir]
    const x = port.x + dx
    const z = port.z + dz
    const next = w.at(x, z)
    if (!next || line.has(next.id) || !accepts(next, x, z, (port.dir + 2) % 4)) return null
    if (next.id === s.hub) return [...line.values()]
    if (!(next.slots.length || next.kind === 'merger' || next.kind === 'buffer')) return null
    line.set(next.id, next)
    current = next
  }
}

export function settlementRoutes(w: SessionWorld, s: Settlement, good: SettlementGood) {
  return w.routes.filter((route) => route.item === good && deliveryBelt(w, s, route, good) !== null)
}

// V0.9 (D-64): goods with demand above zero that no route delivers to the settlement's hub. No hub, no list.
// Potable water has no delivery check yet, so only food and consumer goods are listed.
export function missingSettlementRoutes(w: SessionWorld, s: Settlement): SettlementGood[] {
  if (s.hub === null) return []
  const demand = settlementDemand(w, s)
  return settlementGoods.filter((good) => (demand[good] ?? 0) > 0 && settlementRoutes(w, s, good).length === 0)
}

export function assignSettlementRoute(w: SessionWorld, s: Settlement, good: SettlementGood, id: number | null) {
  if (!s.hub || !w.researched.includes('urban_planning')) return false
  if (id !== null && !settlementRoutes(w, s, good).some((route) => route.id === id)) return false
  if (id === null) delete s.routes?.[good]
  else {
    // Rebuilding a belt can redirect a route. Transfer its old assignment only after validating the new path.
    for (const other of w.settlements)
      for (const item of settlementGoods)
        if (other.routes?.[item] === id) delete other.routes[item]
    ;(s.routes ??= {})[good] = id
  }
  return true
}

export function settlementAllowance(w: SessionWorld, route: Route, urgent: boolean) {
  for (const s of w.settlements) {
    const good = settlementGoods.find((item) => s.routes?.[item] === route.id)
    if (good) return routeAllowance(w, s, good, route, urgent)
  }
  return null
}

function routeAllowance(w: SessionWorld, s: Settlement, good: SettlementGood, route: Route, urgent: boolean) {
  const hub = w.buildings.get(s.hub ?? 0)
  if (!hub || route.item !== good || !w.researched.includes('urban_planning')) return 0
  const belt = deliveryBelt(w, s, route, good)
  if (!belt) return 0
  const dst = w.buildings.get(route.destination)!
  const depotStock = dst.input[good] ?? 0
  const beltStock = belt.reduce((n, b) => n + [...b.slots, ...(b.queue ?? [])].filter((item) => item === good).length, 0)
  let inbound = 0
  let inboundTotal = 0
  for (const order of w.orders) {
    if (order.destination !== dst.id || order.status === 'returning' || order.status === 'restoring') continue
    inbound += (order.reservation[good] ?? 0) + (order.cargo[good] ?? 0)
    inboundTotal += total(order.reservation) + total(order.cargo)
  }
  const target = Math.min(settlementSpec.stock.item, Math.floor(
    (s.population * settlementSpec.demand[good] * (urgent ? 1 : 10) + s.acc[good]) / 100,
  ))
  return Math.max(0, Math.min(
    target - ((hub.input[good] ?? 0) + depotStock + beltStock + inbound),
    (isDepot(dst.kind) ? depotSpec[dst.kind].capacity : 0) - total(dst.input) - inboundTotal,
  ))
}

export function settlementShipping(w: SessionWorld, s: Settlement, good: SettlementGood) {
  const id = s.routes?.[good]
  const route = w.routes.find((r) => r.id === id)
  if (!route) return { route, status: id ? 'Strecke fehlt' : 'Keine Strecke zugeordnet' }
  const vehicles = w.vehicles.filter((v) => v.route === route.id)
  const orders = w.orders.filter((o) => o.route === route.id)
  let status: string
  if (route.item !== good || deliveryBelt(w, s, route, good) === null) status = 'Förderweg oder Warenfilter am Zieldepot prüfen'
  else if (route.locked) status = 'Strecke gesperrt'
  else if (orders.length) status = orders.map((o) => orderState(w, o)).join(' · ')
  else if (!vehicles.length) status = 'Kein Fahrzeug zugeordnet'
  else status = vehicleState(w, vehicles[0])
  return { route, status }
}

export function emergencySupply(w: SessionWorld, s: Settlement, good: SettlementGood) {
  if (!w.researched.includes('urban_planning')) return 'Stadtplanung erforschen'
  const { route } = settlementShipping(w, s, good)
  if (!route) return 'Zuerst eine Lieferstrecke zuordnen'
  if (!(settlementAllowance(w, route, true)! > 0)) return 'Kein ungedeckter Akutbedarf oder kein freier Förderweg'
  return emergencyDeparture(w, route)
}

export function settlementBuildings(w: SessionWorld, s: Settlement) {
  const hub = w.buildings.get(s.hub ?? 0)
  return [...(hub ? [hub] : []), ...w.housingModules().filter((b) => regionOf(b.x, b.z) === s.region)]
}

// The hub has power and so does every housing module in the settlement's region (D-56: off or blocked means unpowered).
function poweredNow(w: SessionWorld, s: Settlement) {
  if (s.hub === null) return false
  const building = w.buildings.get(s.hub)
  // Off (D-56) or blocked counts as unpowered: powered() only answers whether the network serves the building.
  if (!building || !w.powered(building) || w.blocked(building)) return false
  for (const b of w.housingModules())
    if (regionOf(b.x, b.z) === s.region && (!w.powered(b) || w.blocked(b))) return false
  return true
}

// Called after every tick of the factory. Power is counted per tick; the demand model runs once per minute.
export function advanceSettlement(w: SessionWorld) {
  for (const s of w.settlements) advance(w, s)
}

function advance(w: SessionWorld, s: Settlement) {
  if (s.hub !== null && poweredNow(w, s)) s.powered++
  if (s.region === 'east' && (s.goal?.minutes ?? 0) < settlementGoal.minutes && (s.goal || (w.researched.includes('civic_industry') && w.energyComplete))) {
    const goal = s.goal ??= { minutes: 0, eligible: false }
    const ready = s.hub !== null && s.population >= settlementGoal.population && settlementHousing(w, s) >= s.population
    goal.eligible = w.tick % settlementSpec.minute === 1 ? ready : goal.eligible && ready
  }
  if (w.tick % settlementSpec.minute === 0) settleMinute(w, s)
}

function settleMinute(w: SessionWorld, s: Settlement) {
  const hub = s.hub === null ? undefined : w.buildings.get(s.hub)
  const consumed: Bag = {}
  const fluidIn: FluidBag = {}
  const quota: Quota = { food: 0, potable_water: 0, consumer_goods: null, power: 0 }
  for (const c of Object.keys(settlementSpec.demand) as Need[]) {
    if (c === 'consumer_goods' && !w.researched.includes('civic_industry')) continue
    const sum = s.population * settlementSpec.demand[c] + s.acc[c]
    const need = Math.floor(sum / 100)
    s.acc[c] = sum % 100
    // Bookings are real: the units leave the hub stock. No hub means nothing is booked.
    const stock = !hub ? 0 : c === 'potable_water' ? (hub.fluid?.potable_water ?? 0) : (hub.input[c as Item] ?? 0)
    const booked = Math.min(need, stock)
    if (hub && booked && c === 'potable_water') addFluid(hub.fluid!, { potable_water: booked }, -1)
    else if (hub && booked) add(hub.input, { [c]: booked }, -1)
    if (c === 'potable_water') fluidIn.potable_water = booked
    else consumed[c as Item] = booked
    quota[c] = need ? Math.floor((booked * 100) / need) : 100
  }
  if (hub && (total(consumed) || fluidIn.potable_water))
    w.ledger.push({ tick: w.tick, id: hub.id, kind: 'supply_hub', recipe: null, region: regionOf(hub.x, hub.z), consumed, output: {}, fluidIn })
  quota.power = Math.floor((s.powered * 100) / settlementSpec.minute)
  s.powered = 0
  s.last = quota

  const levels = [quota.food, quota.potable_water, quota.power, quota.consumer_goods ?? 100]
  const full = levels.every((q) => q === 100)
  const short = levels.some((q) => q < 100)
  if (s.goal && s.goal.minutes < settlementGoal.minutes)
    s.goal.minutes = s.goal.eligible && full ? s.goal.minutes + 1 : 0
  s.full = full ? s.full + 1 : 0
  s.short = short ? s.short + 1 : 0
  const housing = settlementHousing(w, s)
  if (full) {
    s.attractiveness = Math.min(100, s.attractiveness + settlementSpec.attractiveGain)
    if (s.full >= settlementSpec.fullStreak && s.population < housing)
      s.population += Math.min(settlementSpec.grow, housing - s.population)
  }
  // One decline of 2 per minute at most, whether the shortage or the lost housing causes it.
  if (s.short >= settlementSpec.shortStreak) {
    s.attractiveness = Math.max(0, s.attractiveness - settlementSpec.attractiveLoss)
    s.population = Math.max(settlementSpec.floor, s.population - settlementSpec.decline)
  } else if (s.population > housing) {
    s.population = Math.max(settlementSpec.floor, housing, s.population - settlementSpec.decline)
  }
}
