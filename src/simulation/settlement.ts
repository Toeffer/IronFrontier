import { nextCell } from '../core/planet-ground'
import { add, kitContents, names, total, type Bag, type Item } from '../data/catalog'
import { cityHold, cityNeeds, cityReserve, civilizationSettlement, heatPump, type CityNeed } from '../data/civilization'
import { addFluid, type FluidBag } from '../data/fluids'
import { regionOf } from '../data/regions'
import { isDepot } from '../data/vehicles'
import { emergencyDeparture, orderState, vehicleState } from './freight'
import type { WarningGroup } from './inspector'
import type { SessionWorld } from './objectives'
import { expectedStock } from './regional'
import { accepts, outPorts, type Building, type Route } from './world'
import { implemented } from '../data/tech'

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

// D-100: the civilization profile adds the early needs coal (heat) and iron rods (tools).
// D-101: the city rules add concrete, household goods, appliances and clothing.
export type Need = keyof typeof settlementSpec.demand | CityNeed['good']
type World = { civilization: boolean; cityRules?: boolean; researched: readonly string[] }
// Units per 100 inhabitants and minute of every need that applies now, in booking order. With the city rules the size of
// the settlement decides; otherwise the research does.
export function activeNeeds(w: World, people = Infinity): [Need, number][] {
  if (w.cityRules) return cityNeeds.filter((n) => people > n.from).map((n) => [n.good, people > 100 ? (n.above100 ?? n.per100) : n.per100])
  const later: [Need, number][] = [
    ...(!w.civilization || w.researched.includes('water_and_food')
      ? ([['food', settlementSpec.demand.food], ['potable_water', settlementSpec.demand.potable_water]] as [Need, number][])
      : []),
    ...(w.researched.includes('civic_industry') ? ([['consumer_goods', settlementSpec.demand.consumer_goods]] as [Need, number][]) : []),
  ]
  return w.civilization ? [...(Object.entries(civilizationSettlement.early) as [Need, number][]), ...later] : later
}
// Goods the hub takes by belt, truck or hand.
export function hubGoods(w: { civilization: boolean; cityRules?: boolean }): Item[] {
  if (w.cityRules) return [...cityNeeds.flatMap((n) => (n.good === 'potable_water' ? [] : [n.good])), 'heat_pump']
  return w.civilization ? ['coal', 'iron_rod', 'food', 'consumer_goods'] : ['food', 'consumer_goods']
}
export const settlementStart = (w: { civilization: boolean }) => (w.civilization ? civilizationSettlement.start : settlementSpec.start)
export const settlementFloor = (w: { civilization: boolean }) => (w.civilization ? civilizationSettlement.floor : settlementSpec.floor)
export const settlementGoods = ['food', 'consumer_goods'] as const
export const settlementGoal = { population: 100, minutes: 10 }

// 0.9.9-D (D-74): visible growth stages; the stage follows from the population and is not saved.
export const settlementStages = [
  { min: 0, label: 'Lager', houses: 0 },
  { min: 40, label: 'Weiler', houses: 2 },
  { min: 100, label: 'Dorf', houses: 5 },
  { min: 200, label: 'Kleinstadt', houses: 8 },
] as const
export function settlementStage(population: number) {
  let i = 0
  while (i + 1 < settlementStages.length && population >= settlementStages[i + 1].min) i++
  return i
}
export type SettlementGood = typeof settlementGoods[number]
// D-100: coal and iron_rod only in the civilization profile; food and water read 100 there before they are needed.
export type Quota = { food: number; potable_water: number; consumer_goods: number | null; power: number } & Partial<Record<CityNeed['good'], number | null>>
// V0.9 (D-64): one settlement per region; the array order is east before north. D-100: the home region only in the
// civilization profile, where the first settlers come to the factory.
export type SettlementRegion = 'home' | 'east' | 'north'
export const settlementRegions: readonly SettlementRegion[] = ['home', 'east', 'north']
// The regions with a settlement in this profile; the other profiles keep east and north (as before D-100).
export function settlementRegionsOf(w: { civilization: boolean }): readonly SettlementRegion[] {
  return w.civilization ? settlementRegions : settlementRegions.filter((r) => r !== 'home')
}
export type Settlement = {
  region: SettlementRegion
  hub: number | null
  population: number
  attractiveness: number
  full: number
  short: number
  acc: Partial<Record<Need, number>>
  powered: number
  last: Quota | null
  // D-105: installed heat pumps; absent until the first one.
  heatPumps?: number
  routes?: Partial<Record<SettlementGood, number>>
  // V0.8 goal (D-60): a property of the east settlement only (D-64).
  goal?: { minutes: number; eligible: boolean }
}

export function newSettlement(hub: number, region: SettlementRegion, civilization = false): Settlement {
  return {
    region,
    hub,
    population: civilization ? civilizationSettlement.start : settlementSpec.start,
    attractiveness: settlementSpec.attractiveStart,
    full: 0,
    short: 0,
    acc: { food: 0, potable_water: 0, consumer_goods: 0, ...(civilization ? { coal: 0, iron_rod: 0 } : {}) },
    powered: 0,
    last: null,
  }
}

// Housing places: 20 while the hub exists, plus 50 per housing module in the settlement's region. Derived, not saved.
export function settlementHousing(w: SessionWorld, s: Settlement) {
  let modules = 0
  for (const b of w.housingModules()) if (regionOf(b.x, b.z, w.spec) === s.region) modules++
  return (s.hub === null ? 0 : settlementSpec.hubHousing) + settlementSpec.moduleHousing * modules
}

// D-105: inhabitants with a heat pump, and the inhabitants who count for a need: a heated one burns no coal.
export const heatedPeople = (s: Settlement) => Math.min(s.population, (s.heatPumps ?? 0) * heatPump.people)
export const needPeople = (s: Settlement, c: Need) => (c === 'coal' ? s.population - heatedPeople(s) : s.population)

// D-105: the grid of the hub must have the power for one more heat pump, or the hub would switch itself off.
export const nextPumpKw = (s: Settlement) => Math.min(heatPump.people, s.population - heatedPeople(s)) * heatPump.kwPerPerson
export function heatPumpFits(w: SessionWorld, hub: Building, s: Settlement) {
  const grid = w.grid(hub)
  return Boolean(grid) && grid!.capacity - grid!.load >= nextPumpKw(s)
}

// Units needed in the next minute per class, without moving the accumulators. Consumer goods only after civic_industry.
export function settlementDemand(w: SessionWorld, s: Settlement) {
  const rates = new Map(activeNeeds(w, s.population))
  const need = (c: Need) => Math.floor((needPeople(s, c) * (rates.get(c) ?? 0) + (s.acc[c] ?? 0)) / 100)
  return {
    food: need('food'),
    potable_water: need('potable_water'),
    ...(w.cityRules ? Object.fromEntries([...rates.keys()].map((c) => [c, need(c)])) : {}),
    consumer_goods: rates.has('consumer_goods') ? need('consumer_goods') : null,
    ...(w.civilization ? { coal: need('coal'), iron_rod: need('iron_rod') } : {}),
  } as { food: number; potable_water: number; consumer_goods: number | null } & Partial<Record<CityNeed['good'], number | null>>
}

// D-101: with the city rules the hub also takes its goods from stores within 16 m, like the station and the lab.
export function hubStores(w: SessionWorld, hub: Building) {
  return w.cityRules ? w.near('storage', hub) : []
}
export function hubStock(w: SessionWorld, hub: Building | undefined, c: Need | 'heat_pump') {
  if (!hub) return 0
  if (c === 'potable_water') return hub.fluid?.potable_water ?? 0
  return hubStores(w, hub).reduce((n, b) => n + (b.input[c] ?? 0), hub.input[c] ?? 0)
}

// D-101: the next need of a growing settlement: what it asks for, how much must be in stock, which research makes it and
// which research its additional inhabitants open. Null once every need is met.
export function nextNeed(w: SessionWorld, s: Settlement) {
  if (!w.cityRules) return null
  const from = cityNeeds.find((n) => n.from >= s.population)?.from
  if (from === undefined) return null
  const people = from + settlementSpec.grow,
    hub = w.buildings.get(s.hub ?? 0),
    goods = cityNeeds.filter((n) => n.from === from).map((n) => ({ ...n, have: hubStock(w, hub, n.good), want: Math.ceil((people * n.per100 * cityReserve) / 100) })),
    until = cityNeeds.find((n) => n.from > from)?.from ?? Infinity
  return {
    from, until, goods,
    ready: goods.every((g) => g.have >= g.want),
    opens: implemented.filter((t) => !w.researched.includes(t) && w.techs[t].people > from && w.techs[t].people <= until),
  }
}

// The quotas of the last full minute, or null before the first one.
export function settlementQuota(s: Settlement): Quota | null {
  return s.last
}

// Traverse the depot's actual forward path. Stop at buildings that consume, divert or store the cargo.
function deliveryBelt(w: SessionWorld, s: Settlement, route: Route, good: SettlementGood | 'regional_supply_kit') {
  const depot = w.buildings.get(route.destination)
  if (!depot || !isDepot(depot.kind) || (depot.outlet !== good && depot.outlet !== 'all') || (depot.item && depot.item !== good)) return null
  const line = new Map<number, typeof depot>()
  let current = depot
  while (true) {
    const port = outPorts(current)[0]
    if (!port) return null
    const { x, z, dir } = nextCell(w.spec, port.x, port.z, port.dir)
    const next = w.receiver(x, z, port.storey ?? current.storey)
    if (!next || line.has(next.id) || !accepts(next, x, z, (dir + 2) % 4, w.foundations)) return null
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
  if (w.cityRules || kitRoutes(w, s).length) return [] // city rules: stores near the hub count, a route is one way of many
  const demand = settlementDemand(w, s)
  return settlementGoods.filter((good) => (demand[good] ?? 0) > 0 && settlementRoutes(w, s, good).length === 0)
}

export function kitRoutes(w: SessionWorld, s: Settlement) {
  return w.routes.filter((r) => r.item === 'regional_supply_kit' && deliveryBelt(w, s, r, r.item) !== null)
}

export const forecastMinutes = 20

// Sum person-minutes at full supply. Include fractional consumption already
// accrued, but do not count stock that has yet to reach the hub.
export function supplyForecast(w: SessionWorld, region: SettlementRegion) {
  const s = w.settlements.find((entry) => entry.region === region)
  const hub = w.buildings.get(s?.hub ?? 0)
  if (!s || !hub) return null
  const housing = settlementHousing(w, s)
  let people = s.population, personMinutes = 0
  for (let minute = 1; minute <= forecastMinutes; minute++) {
    personMinutes += people
    if (s.full + minute >= settlementSpec.fullStreak && people < housing)
      people = Math.min(housing, people + settlementSpec.grow)
    if (people > housing) people = Math.max(settlementFloor(w), housing, people - settlementSpec.decline)
  }
  const missing = (item: Need & keyof typeof settlementSpec.demand, stock = 0) =>
    Math.max(0, Math.floor(((s.acc[item] ?? 0) + personMinutes * needRate(w, s, item)) / 100) - stock)
  const food = missing('food', hubStock(w, hub, 'food'))
  const goods = w.researched.includes('civic_industry') ? missing('consumer_goods', hubStock(w, hub, 'consumer_goods')) : 0
  const water = missing('potable_water', hub.fluid?.potable_water)
  const kits = Math.ceil(Math.max(food / kitContents.food, goods / kitContents.consumer_goods))
  const blocked = (hub.input.food ?? 0) + kitContents.food > settlementSpec.stock.item ||
    (hub.input.consumer_goods ?? 0) + kitContents.consumer_goods > settlementSpec.stock.item
  return { population: s.population, people, full: s.full, powered: poweredNow(w, s),
    food, goods, water, kits, blocked, routes: kitRoutes(w, s).map((r) => r.id) }
}

// Rate of a class for one settlement; with the city rules 0 until the settlement is large enough.
export function needRate(w: SessionWorld, s: Settlement, item: keyof typeof settlementSpec.demand) {
  return w.cityRules ? (activeNeeds(w, s.population).find(([c]) => c === item)?.[1] ?? 0) : settlementSpec.demand[item]
}

export function assignSettlementRoute(w: SessionWorld, s: Settlement, good: SettlementGood, id: number | null) {
  if (!s.hub || !w.researched.includes('urban_planning')) return false
  if (id !== null && !settlementRoutes(w, s, good).some((route) => route.id === id && !route.stockGoal)) return false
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
  const { stock: depotStock, inbound, space } = expectedStock(w, route.destination, good)
  const beltStock = belt.reduce((n, b) => n + [...b.slots, ...(b.queue ?? [])].filter((item) => item === good).length, 0)
  const target = Math.min(settlementSpec.stock.item, Math.floor(
    (s.population * needRate(w, s, good) * (urgent ? 1 : 10) + (s.acc[good] ?? 0)) / 100,
  ))
  return Math.max(0, Math.min(
    target - ((hub.input[good] ?? 0) + depotStock + beltStock + inbound),
    space,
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
  return [...(hub ? [hub] : []), ...w.housingModules().filter((b) => regionOf(b.x, b.z, w.spec) === s.region)]
}

// The hub has power and so does every housing module in the settlement's region (D-56: off or blocked means unpowered).
function poweredNow(w: SessionWorld, s: Settlement) {
  if (s.hub === null) return false
  const building = w.buildings.get(s.hub)
  // Off (D-56) or blocked counts as unpowered: powered() only answers whether the network serves the building.
  if (!building || !w.powered(building) || w.blocked(building)) return false
  for (const b of w.housingModules())
    if (regionOf(b.x, b.z, w.spec) === s.region && (!w.powered(b) || w.blocked(b))) return false
  return true
}

// D-100 (Z3): skilled workers are the inhabitants of settlements whose last minute was fully supplied.
export function fullySupplied(s: Settlement) {
  const q = s.last
  return Boolean(q) && Object.values(q!).every((n) => (n ?? 100) === 100)
}
// D-101: when a later need runs short, only the inhabitants who came with it fall out; the smaller town is still content.
function content(s: Settlement) {
  if (!s.last || s.last.power < 100) return 0
  return Math.min(s.population, ...cityNeeds.filter((n) => (s.last![n.good] ?? 100) < 100).map((n) => n.from))
}
// D-107: skilled workers fall in step with the shortage; whoever lived here before the need began, or heats with a pump
// when coal is short, is not affected.
function skilledIn(s: Settlement) {
  if (!s.last) return 0
  const kept = (affected: number, level: number) => s.population - Math.ceil((affected * (100 - level)) / 100)
  return Math.min(kept(s.population, s.last.power), ...cityNeeds.filter((n) => n.from < s.population)
    .map((n) => kept(needPeople(s, n.good) - n.from, s.last![n.good] ?? 100)))
}
export function skilledWorkers(w: { settlements: readonly Settlement[]; cityRules?: boolean }) {
  return w.settlements.reduce((n, s) => n + (w.cityRules ? skilledIn(s) : fullySupplied(s) ? s.population : 0), 0)
}

// D-107 (city rules): what a settlement lacked in its last minute, one warning per settlement at its hub.
export function settlementWarnings(w: SessionWorld): WarningGroup[] {
  if (!w.cityRules) return []
  return w.settlements.flatMap((s) => {
    const hub = w.buildings.get(s.hub ?? 0)
    if (!hub || !s.last) return []
    const lacking = [
      ...cityNeeds.filter((n) => (s.last![n.good] ?? 100) < 100).map((n) => (n.good === 'potable_water' ? 'Trinkwasser' : names[n.good])),
      ...(s.last.power < 100 ? ['Strom'] : []),
    ]
    if (!lacking.length) return []
    const reason = 'Siedlung fehlt ' + lacking.join(', ')
    return [{ reason, hint: 'Weniger Fachkräfte, größere Siedlungen schrumpfen nach fünf Minuten → Versorgungshub öffnen, er nennt Bedarf und Vorrat',
      ids: [hub.id], first: { id: hub.id, kind: hub.kind, x: hub.x, z: hub.z, status: reason } }]
  })
}

// Called after every tick of the factory. Power is counted per tick; the demand model runs once per minute.
export function advanceSettlement(w: SessionWorld) {
  for (const s of w.settlements) advance(w, s)
}

function advance(w: SessionWorld, s: Settlement) {
  // Older saves can have more power ticks than have passed in the current minute.
  s.powered = Math.min(s.powered, (w.tick - 1) % settlementSpec.minute)
  if (s.hub !== null && poweredNow(w, s)) s.powered++
  if (s.region === 'east' && (s.goal?.minutes ?? 0) < settlementGoal.minutes && (s.goal || (w.researched.includes('civic_industry') && w.energyComplete))) {
    const goal = s.goal ??= { minutes: 0, eligible: false }
    const ready = s.hub !== null && s.population >= settlementGoal.population && settlementHousing(w, s) >= s.population
    goal.eligible = w.tick % settlementSpec.minute === 1 ? ready : goal.eligible && ready
  }
  if (w.tick % settlementSpec.minute === 0) settleMinute(w, s)
}

// D-101: inhabitants the settlement may still gain before a need begins whose goods are not in stock yet.
function growthRoom(w: SessionWorld, s: Settlement) {
  const next = nextNeed(w, s)
  return !next || next.ready ? Infinity : next.from - s.population
}

function settleMinute(w: SessionWorld, s: Settlement) {
  const hub = s.hub === null ? undefined : w.buildings.get(s.hub)
  const consumed: Bag = {}
  // Goods leave the hub first, then the stores next to it.
  const book = (item: Item, count: number) => {
    let left = count
    for (const b of [hub!, ...hubStores(w, hub!)]) {
      const n = Math.min(left, b.input[item] ?? 0)
      if (n) add(b.input, { [item]: n }, -1)
      left -= n
    }
    consumed[item] = count
  }
  // D-105: one heat pump a minute, after a minute of full power and only with the power for it to spare.
  if (w.cityRules && hub && s.powered === settlementSpec.minute && heatedPeople(s) < s.population && hubStock(w, hub, 'heat_pump') && heatPumpFits(w, hub, s)) {
    book('heat_pump', 1)
    s.heatPumps = (s.heatPumps ?? 0) + 1
  }
  const fluidIn: FluidBag = {}
  const quota: Quota = { food: 100, potable_water: 100, consumer_goods: null, power: 0 }
  for (const [c, rate] of activeNeeds(w, s.population)) {
    const sum = needPeople(s, c) * rate + (s.acc[c] ?? 0)
    const need = Math.floor(sum / 100)
    s.acc[c] = sum % 100
    // Bookings are real: the units leave the hub stock. No hub means nothing is booked.
    const stock = hubStock(w, hub, c)
    const booked = Math.min(need, stock)
    if (hub && booked && c === 'potable_water') addFluid(hub.fluid!, { potable_water: booked }, -1)
    else if (hub && booked) book(c as Item, booked)
    if (c === 'potable_water') fluidIn.potable_water = booked
    else consumed[c as Item] = booked
    const level = need ? Math.floor((booked * 100) / need) : 100
    if (c === 'consumer_goods') quota.consumer_goods = level
    else quota[c] = level
  }
  if (hub && (total(consumed) || fluidIn.potable_water))
    w.ledger.push({ tick: w.tick, id: hub.id, kind: 'supply_hub', recipe: null, region: regionOf(hub.x, hub.z, w.spec), consumed, output: {}, fluidIn })
  quota.power = Math.floor((s.powered * 100) / settlementSpec.minute)
  s.powered = 0
  s.last = quota

  const levels = Object.values(quota).map((q) => q ?? 100)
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
      s.population += Math.min(settlementSpec.grow, housing - s.population, growthRoom(w, s))
  }
  // One decline of 2 per minute at most, whether the shortage or the lost housing causes it.
  if (s.short >= settlementSpec.shortStreak) {
    s.attractiveness = Math.max(0, s.attractiveness - settlementSpec.attractiveLoss)
    // D-101: with the city rules a missing later good only takes back the growth it had carried.
    // D-102: whatever runs short, even all power, a hamlet stays; shortage slows a town down and does not wipe it out.
    const keep = w.cityRules ? Math.max(cityHold, content(s)) : 0
    s.population = Math.max(settlementFloor(w), Math.min(s.population, keep), s.population - settlementSpec.decline)
  } else if (s.population > housing) {
    s.population = Math.max(settlementFloor(w), housing, s.population - settlementSpec.decline)
  }
}
