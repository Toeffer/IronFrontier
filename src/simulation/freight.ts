import { add, affords, items, limits, total, type Bag, type Item } from '../data/catalog'
import { payloadsFor, type RulesProfile } from '../data/industrial'
import { cargoLoad, type Payload } from '../data/materials'
import { civilizationTruck } from '../data/civilization'
import { depotSpec, isDepot, train, truck } from '../data/vehicles'
import { flatIndex } from '../core/world-spec'
import { railBlocks, roadPath, signalled, steps } from './roads'
import { directions, errors, type Building, type Order, type Result, type Route, type Vehicle, type World } from './world'

// D-48: goods free for a new order: stock minus reservations minus the minimum buffer.
export function freeAt(w: World, d: { id: number; input: Bag; reserve?: number }, k: Item) {
  return Math.max(0, (d.input[k] ?? 0) - (w.reserved(d.id)[k] ?? 0) - (d.reserve ?? 0))
}

export function incomingAt(w: World, id: number): Bag {
  const bag: Bag = {}
  for (const o of w.orders) if (o.destination === id && (o.status === 'transit' || o.status === 'unloading')) add(bag, o.cargo)
  return bag
}

export function dispatch(w: World, source: number, destination: number, cargo: Bag, travel: number, route: number | null = null): Result {
  return bookCargo(w, source, destination, cargo, travel, route)
}

function bookCargo(
  w: World, source: number, destination: number, cargo: Bag, travel: number, route: number | null, vehicle?: Vehicle,
): Result {
  const src = w.buildings.get(source),
    dst = w.buildings.get(destination)
  if (!src || !dst || !isDepot(src.kind) || !isDepot(dst.kind) || (src.kind === 'rail_station') !== (dst.kind === 'rail_station') || source === destination) return 'route'
  if (w.orders.length >= limits.orders) return 'backlog'
  if (!Number.isSafeInteger(travel) || travel < 1 || travel > limits.travel) return 'freight'
  const keys = Object.keys(cargo) as Item[]
  if (!keys.length || keys.some((k) => !items.includes(k) || !Number.isSafeInteger(cargo[k]) || cargo[k]! < 1)) return 'freight'
  if (w.foundations) {
    if (route !== null && vehicle?.route !== route) return 'route'
    const wagons = vehicle?.wagons ?? (src.kind === 'rail_station' ? train.maxWagons : 0)
    if (!cargoFits(cargo, wagons, undefined, w.profile)) return 'freight'
  }
  if (keys.some((k) => cargo[k]! > freeAt(w, src, k))) return 'freight'
  if (dst.item && keys.some((k) => k !== dst.item)) return 'filter'
  w.orders.push({
    id: w.nextOrderId++,
    route,
    source,
    destination,
    reservation: { ...cargo },
    cargo: {},
    travel,
    departureTick: null,
    arrivalTick: null,
    status: 'loading',
  })
  return 'ok'
}

const validWait = (wait: number | null) => wait === null || (Number.isSafeInteger(wait) && wait >= 10 && wait <= 36000)
// D-50: timetable interval 6 to 3600 s in ticks.
const validEvery = (every: number | null) => every === null || (Number.isSafeInteger(every) && every >= 60 && every <= 36000)

// D-49: a route connects two depots of one kind: two freight depots by road, two rail stations by rail (D-50).
// 0.9.9-A (D-74): a freight terminal is a road depot, so it connects with freight depots and other terminals.
export function addRoute(w: World, source: number, destination: number, item: Item | null, wait: number | null, every: number | null = null): Result {
  const src = w.buildings.get(source),
    dst = w.buildings.get(destination)
  if (!src || !dst || !isDepot(src.kind) || !isDepot(dst.kind) || (src.kind === 'rail_station') !== (dst.kind === 'rail_station') || source === destination) return 'route'
  if (w.routes.length >= limits.routes) return 'routes'
  if (item !== null && !items.includes(item)) return 'missing'
  if (!validWait(wait)) return 'wait'
  if (!validEvery(every) || (wait !== null && every !== null)) return 'every'
  w.routes.push({
    id: w.nextRouteId++, source, destination, item, wait, locked: false, every,
    target: null, priority: 5, created: w.tick, log: new Array<number>(16).fill(0), logMinute: Math.floor(w.tick / 600),
  })
  return 'ok'
}

// D-51: dispatchOpen says whether regional_dispatch is researched; only then may target or priority change.
export function setRoute(
  w: World,
  id: number,
  patch: { item?: Item | null; wait?: number | null; every?: number | null; locked?: boolean; target?: number | null; priority?: number },
  dispatchOpen: boolean,
): Result {
  const r = w.routes.find((x) => x.id === id)
  if (!r) return 'missing'
  const item = patch.item === undefined ? r.item : patch.item,
    wait = patch.wait === undefined ? r.wait : patch.wait,
    every = patch.every === undefined ? r.every : patch.every,
    target = patch.target === undefined ? r.target : patch.target,
    priority = patch.priority === undefined ? r.priority : patch.priority
  if (item !== null && !items.includes(item)) return 'missing'
  if (r.stockGoal && item !== r.item) return 'installed'
  if (!validWait(wait)) return 'wait'
  if (!validEvery(every) || (wait !== null && every !== null)) return 'every'
  if (patch.target !== undefined || patch.priority !== undefined) {
    if (!dispatchOpen) return 'dispatch'
    if (target !== null && !(Number.isSafeInteger(target) && target >= 1 && target <= 2400)) return 'target'
    if (!Number.isSafeInteger(priority) || priority < 1 || priority > 9) return 'priority'
  }
  r.item = item
  r.wait = wait
  r.every = every
  r.target = target
  r.priority = priority
  r.locked = patch.locked ?? r.locked
  return 'ok'
}

export function removeRoute(w: World, id: number): Result {
  const r = w.routes.find((x) => x.id === id)
  if (!r) return 'missing'
  if (w.vehicles.some((v) => v.route === id)) return 'assigned'
  if (r.stockGoal) return 'installed'
  w.routes.splice(w.routes.indexOf(r), 1)
  return 'ok'
}

// D-50: a train has 1 to 4 wagons on a rail route; a truck (0 wagons) only on a road route.
export function addVehicle(w: World, routeId: number, wagons = 0): Result {
  const r = w.routes.find((x) => x.id === routeId)
  if (!r) return 'missing'
  const rail = w.buildings.get(r.source)?.kind === 'rail_station'
  if (rail ? !Number.isSafeInteger(wagons) || wagons < 1 || wagons > train.maxWagons : wagons !== 0) return 'wagons'
  if (w.vehicles.length >= limits.vehicles) return 'fleet'
  const cost = vehicleCost(wagons, w.civilization)
  if (!affords(w.inventory, cost)) return 'cost'
  add(w.inventory, cost, -1)
  w.vehicles.push({ id: w.nextVehicleId++, route: routeId, order: null, since: w.tick, departureTick: null, arrivalTick: null, wagons })
  return 'ok'
}

export function removeVehicle(w: World, id: number): Result {
  const v = w.vehicles.find((x) => x.id === id)
  if (!v) return 'missing'
  if (v.order !== null || v.arrivalTick !== null) return 'vehicle'
  const cost = vehicleCost(v.wagons, w.civilization)
  if (total(w.inventory) + total(cost) > limits.player) return 'space'
  add(w.inventory, cost)
  w.vehicles.splice(w.vehicles.indexOf(v), 1)
  return 'ok'
}

// D-49/D-50: a truck costs its chassis, container and PCBs; a train its locomotive plus one wagon bag per wagon.
// D-100 (Z4): in the civilization profile the simple truck costs steel and rubber instead.
export function vehicleCost(wagons: number, civilization = false): Bag {
  if (!wagons) return civilization ? civilizationTruck.cost : truck.cost
  const bag: Bag = { ...train.locomotive }
  for (let i = 0; i < wagons; i++) add(bag, train.wagon)
  return bag
}

// D-50: a truck carries 100 pieces, a train 400 per wagon.
export function capacityOf(v: Pick<Vehicle, 'wagons'>) {
  return v.wagons ? v.wagons * train.wagonCapacity : truck.capacity
}

export function vehiclePayload(wagons: number): Payload {
  return wagons
    ? { kg: wagons * train.wagonPayload.kg, litres: wagons * train.wagonPayload.litres }
    : truck.payload
}

export function cargoFits(cargo: Bag, wagons: number, reservation?: Bag, profile: RulesProfile = 'legacy') {
  const load = cargoLoad(cargo, reservation, profile)
  const limit = vehiclePayload(wagons)
  return total(cargo) + (reservation ? total(reservation) : 0) <= capacityOf({ wagons }) &&
    load.kg <= limit.kg && load.litres <= limit.litres
}

export function stepTicks(v: Vehicle) {
  return v.wagons ? train.ticksPerStep : truck.ticksPerStep
}

// Battery cells for a trip of `path` steps: trucks take one per 100 steps, each wagon one per 200 (D-49, D-50).
export function batteryNeed(v: Pick<Vehicle, 'wagons'>, path: number) {
  return v.wagons ? v.wagons * Math.ceil(path / train.stepsPerBattery) : Math.ceil(path / truck.stepsPerBattery)
}

// D-100 (Z4): civilization trucks burn fuel canisters; trains and the other profiles use battery cells.
export function fuelOf(w: Pick<World, 'civilization'>, v: Pick<Vehicle, 'wagons'>): Item {
  return w.civilization && !v.wagons ? civilizationTruck.fuel : 'battery_cell'
}

// Storage size of a depot (D-48, D-50).
function depotCapacity(b: Building) {
  return isDepot(b.kind) ? depotSpec[b.kind].capacity : 0
}

// Goods a route may carry: its item, or the goods the destination takes. Battery cells are the trucks' fuel,
// so "alle Waren" leaves them out unless the route names them (D-49); so do fuel canisters in civilization (D-100).
function goods(r: Route, dst: Building, fuel: Item): Item[] {
  return r.item ? [r.item] : dst.item ? [dst.item] : items.filter((k) => k !== 'battery_cell' && k !== fuel)
}

// Pack in catalog order. For a "full" departure, stop waiting once a limit
// prevents loading available freight or another package of any loaded kind.
function planLoad(w: World, v: Vehicle, src: Building, list: Item[], fuel: number, allowance: number | null) {
  const fuelItem = fuelOf(w, v)
  const cargo: Bag = {}
  const materialSpecs = payloadsFor(w.profile)
  const reserved = w.reserved(src.id)
  const capacity = Math.min(capacityOf(v), allowance ?? Infinity)
  const payload = w.foundations ? vehiclePayload(v.wagons) : null
  let kg = payload?.kg ?? Infinity, litres = payload?.litres ?? Infinity
  let count = 0, leftAtSource = false
  for (const item of list) {
    const available = Math.max(0, (src.input[item] ?? 0) - (reserved[item] ?? 0) -
      (src.reserve ?? 0) - (item === fuelItem ? fuel : 0))
    const spec = materialSpecs[item]
    const n = Math.min(available, capacity - count, Math.floor(kg / spec.kg), Math.floor(litres / spec.litres))
    if (n > 0) cargo[item] = n
    count += n
    kg -= n * spec.kg
    litres -= n * spec.litres
    if (n < available) leftAtSource = true
  }
  const cannotAdd = count > 0 && list.every((item) => !cargo[item] ||
    materialSpecs[item].kg > kg || materialSpecs[item].litres > litres)
  return { cargo, count, full: count === capacity || (count > 0 && leftAtSource) || cannotAdd }
}

// D-50: a train of another route whose path shares a cell with this path, filtered by the given state.
function sharing(w: World, v: Vehicle, path: { x: number; z: number }[], holds: (o: Vehicle) => boolean): Vehicle | undefined {
  const cells = new Set(path.map((c) => c.x + ',' + c.z))
  return w.vehicles.find((o) => {
    if (o.id === v.id || !o.wagons || !holds(o)) return false
    const r = w.routes.find((x) => x.id === o.route)!
    return roadPath(w, w.buildings.get(r.source)!, w.buildings.get(r.destination)!)?.some((c) => cells.has(c.x + ',' + c.z)) ?? false
  })
}

// D-50: the active train of smallest id whose path shares a cell with this train's path.
function blockingTrain(w: World, v: Vehicle, path: { x: number; z: number }[]): Vehicle | undefined {
  return sharing(w, v, path, (o) => o.order !== null || o.arrivalTick !== null)
}

// D-50 fairness (assumption): a waiting train yields to an older waiting train on its path, ties by id, but only to one
// that is ready except for the block. A train stuck on cargo, batteries or a timetable would otherwise block everyone (no hidden deadlock).
function queuedTrain(w: World, v: Vehicle, path: { x: number; z: number }[]): Vehicle | undefined {
  return sharing(w, v, path, (o) => o.order === null && o.arrivalTick === null && ahead(w, o, v) && vehicleWait(w, o, true) === null)
}

// D-51: a route's priority (1 highest to 9); a deleted route counts as the default 5.
function priorityOf(w: World, route: number | null) {
  return w.routes.find((x) => x.id === route)?.priority ?? 5
}

// D-51: a waiting train goes first by route priority, then by the longer wait, then by the smaller id.
function ahead(w: World, o: Vehicle, v: Vehicle) {
  const po = priorityOf(w, o.route),
    pv = priorityOf(w, v.route)
  return po < pv || (po === pv && (o.since < v.since || (o.since === v.since && o.id < v.id)))
}

// Null when the vehicle may leave now, else the German cause (D-49, D-50 order of checks). ignoreBlock skips the block check.
export function vehicleWait(w: World, v: Vehicle, ignoreBlock = false, urgent = false): string | null {
  // D-48 caps open orders: a vehicle waits rather than book an order the limit refuses.
  if (w.orders.length >= limits.orders) return errors.backlog
  const r = w.routes.find((x) => x.id === v.route)!
  if (r.locked) return 'Strecke gesperrt'
  const src = w.buildings.get(r.source)!,
    dst = w.buildings.get(r.destination)!,
    path = roadPath(w, src, dst)
  if (!path) return v.wagons ? 'Kein Gleisweg' : 'Kein Fahrweg'
  if (r.item && dst.item && dst.item !== r.item) return 'Ziel nimmt die Ware nicht an'
  // 0.9.9-B (D-74): with signals a train books and loads at the platform; it waits for free blocks before it leaves.
  if (v.wagons && !ignoreBlock && !signalled(w, path)) {
    const other = blockingTrain(w, v, path) ?? (urgent ? undefined : queuedTrain(w, v, path))
    if (other) return 'Wartet auf freien Block (Zug #' + other.id + ')'
  }
  const need = batteryNeed(v, steps(path))
  if (freeAt(w, src, fuelOf(w, v)) < need) return fuelOf(w, v) === 'battery_cell' ? 'Keine Batteriezellen im Depot' : 'Keine Brennstoffkanister im Depot'
  const allowance = w.freightAllowance?.(r, urgent) ?? null
  const { count, full } = planLoad(w, v, src, goods(r, dst, fuelOf(w, v)), need, allowance)
  if (allowance !== null) {
    if (r.stockGoal) {
      if (!allowance) return 'Zielbestand gedeckt oder Depot voll'
      if (count < 1) return 'Keine verfügbare Ware im Quelldepot'
      return w.tick % 600 === 0 ? null : 'Regionalauftrag zur nächsten Minute'
    }
    if (!allowance) return 'Kein offener Siedlungsbedarf oder keine Verbindung zum Hub'
    if (count < 1) return 'Keine verfügbare Ware im Quelldepot'
    return urgent || w.tick % 600 === 0 ? null : 'Prüft Siedlungsbedarf zur nächsten Minute'
  }
  const capacity = capacityOf(v)
  if (r.every !== null) {
    if (w.tick % r.every !== 0) return 'Nächste Abfahrt in ' + Math.ceil((r.every - (w.tick % r.every)) / 10) + ' s'
    return count >= 1 ? null : 'Wartet auf Ladung 0/' + capacity
  }
  if (full || (r.wait !== null && w.tick - v.since >= r.wait && count >= 1)) return null
  return 'Wartet auf Ladung ' + count + '/' + capacity
}

// D-50: the name of a vehicle in lists: a truck, or a train with its wagon count.
export function vehicleLabel(v: Vehicle): string {
  return v.wagons ? 'Zug #' + v.id + ' (' + v.wagons + (v.wagons === 1 ? ' Waggon' : ' Waggons') + ')' : 'LKW #' + v.id
}

// D-50: the number of vehicles of a route with its noun: trains on rail routes, trucks on road routes.
export function vehicleCount(rail: boolean, n: number): string {
  return n + (rail ? (n === 1 ? ' Zug' : ' Züge') : ' LKW')
}

export function vehicleState(w: World, v: Vehicle): string {
  if (v.order !== null) return orderState(w, w.orders.find((o) => o.id === v.order)!)
  if (v.arrivalTick !== null) return 'Leerfahrt · Ankunft in ' + Math.ceil((v.arrivalTick - w.tick) / 10) + ' s'
  return vehicleWait(w, v) ?? 'Bereit'
}

// Starts a ready vehicle: consumes its battery cells, reserves the cargo and books the order (D-49, D-50).
function depart(w: World, v: Vehicle, urgent = false) {
  const r = w.routes.find((x) => x.id === v.route)!,
    src = w.buildings.get(r.source)!,
    dst = w.buildings.get(r.destination)!,
    path = roadPath(w, src, dst)!,
    need = batteryNeed(v, steps(path))
  const allowance = w.freightAllowance?.(r, urgent) ?? null
  const { cargo } = planLoad(w, v, src, goods(r, dst, fuelOf(w, v)), need, allowance)
  const id = w.nextOrderId
  const result = bookCargo(w, src.id, dst.id, cargo, steps(path) * stepTicks(v), r.id, v)
  if (result !== 'ok') return result
  add(src.input, { [fuelOf(w, v)]: need }, -1)
  if (urgent) w.orders[w.orders.length - 1].urgent = true
  v.order = id
  return 'ok'
}

export function emergencyDeparture(w: World, route: Route) {
  const vehicles = w.vehicles.filter((v) => v.route === route.id && v.order === null && v.arrivalTick === null)
  if (!vehicles.length) return 'Kein abfahrbereites Fahrzeug auf der Strecke'
  const wait = vehicleWait(w, vehicles[0], false, true)
  if (wait !== null) return wait
  const result = depart(w, vehicles[0], true)
  return result === 'ok' ? 'Notversorgung beauftragt' : errors[result]
}

export function abortOrder(w: World, id: number): Result {
  const o = w.orders.find((x) => x.id === id)
  if (!o) return 'missing'
  if (o.status === 'loading') {
    o.reservation = {}
    if (total(o.cargo)) o.status = 'restoring'
    else {
      w.orders.splice(w.orders.indexOf(o), 1)
      freeTruck(w, o)
    }
  } else if (o.status === 'transit') {
    // Return trip takes as long as the way out so far (D-48).
    const back = Math.max(1, w.tick - o.departureTick!)
    if (blockedLeg(w, o, true, back) !== null) return 'block'
    o.departureTick = w.tick
    o.arrivalTick = w.tick + back
    o.status = 'returning'
  } else if (o.status === 'unloading') {
    if (blockedLeg(w, o, true) !== null) return 'block'
    o.departureTick = w.tick
    o.arrivalTick = w.tick + o.travel
    o.status = 'returning'
  } else return 'returning'
  return 'ok'
}

function freeTruck(w: World, o: Order) {
  const v = w.vehicles.find((x) => x.order === o.id)
  if (!v) return
  v.order = null
  v.since = w.tick
}

function load(w: World, o: Order, depot: { input: Bag }) {
  const k = items.find((i) => (o.reservation[i] ?? 0) > 0)
  if (!k || (depot.input[k] ?? 0) < 1) return false
  add(o.reservation, { [k]: 1 }, -1)
  add(depot.input, { [k]: 1 }, -1)
  add(o.cargo, { [k]: 1 })
  if (!total(o.reservation) && blockedLeg(w, o, false) === null) leave(w, o)
  return true
}

function leave(w: World, o: Order) {
  o.status = 'transit'
  o.departureTick = w.tick
  o.arrivalTick = w.tick + o.travel
}

// 0.9.9-B (D-74): a block a moving train holds from `from` to `to` (ticks); train is the vehicle id, or minus the order id.
type Hold = { block: number; from: number; to: number; train: number }

// The blocks of one run along `path` that ends at `arrival`; `full` is the time for the whole path. A train holds a block
// from the moment its locomotive enters it until its last wagon has left it (1 + 0.9 cells per wagon), at most until arrival.
function holds(w: World, path: { x: number; z: number }[], start: number, arrival: number, full: number, wagons: number, train: number) {
  const { block } = railBlocks(w),
    n = steps(path),
    perStep = full / n,
    begin = arrival - full,
    length = 1 + 0.9 * wagons,
    span = new Map<number, [number, number]>()
  path.forEach((c, i) => {
    const b = block.get(flatIndex(w.spec, 0, c.x, c.z)!)
    if (b === undefined) return
    const s = span.get(b)
    span.set(b, s ? [s[0], i] : [i, i])
  })
  const out: Hold[] = []
  for (const [b, [first, last]] of span) {
    const from = Math.max(start, begin + perStep * first),
      to = Math.min(arrival, begin + perStep * (last + 1 + length))
    if (to > from) out.push({ block: b, from, to, train })
  }
  return out
}

// Blocks held now or later by every moving train: runs out, runs back after an abort and empty runs back.
export function heldBlocks(w: World): Hold[] {
  return moving(w)
}
// D-50/D-74: running trains never share a cell of a line without signals, nor a block at the same time. Names the broken
// rule or null. The save check and the build check (D-96) use the same rule, so building never makes a save invalid.
export function trainConflict(w: World): 'Fahrzeug' | 'Blockabschnitt' | null {
  const held = new Set<string>()
  for (const v of w.vehicles) {
    if (!v.wagons || (v.order === null && v.arrivalTick === null)) continue
    const r = w.routes.find((x) => x.id === v.route)!,
      path = roadPath(w, w.buildings.get(r.source)!, w.buildings.get(r.destination)!) ?? []
    if (path.length && signalled(w, path)) continue
    for (const c of path) {
      const key = c.x + ',' + c.z
      if (held.has(key)) return 'Fahrzeug'
      held.add(key)
    }
  }
  const holds = moving(w)
  return holds.some((a) => holds.some((b) => b.train !== a.train && b.block === a.block && a.from < b.to && b.from < a.to)) ? 'Blockabschnitt' : null
}
function moving(w: World): Hold[] {
  const out: Hold[] = []
  // Without signals whole lines are kept apart instead of blocks (D-50), so such a train holds none.
  const path = (source: number, destination: number) => {
    const src = w.buildings.get(source), dst = w.buildings.get(destination)
    const p = src?.kind === 'rail_station' && dst ? roadPath(w, src, dst) : null
    return p && signalled(w, p) ? p : null
  }
  for (const o of w.orders) {
    if (o.status !== 'transit' && o.status !== 'returning') continue
    const p = path(o.source, o.destination)
    if (!p) continue
    const v = w.vehicles.find((x) => x.order === o.id)
    out.push(...holds(w, o.status === 'transit' ? p : [...p].reverse(), o.departureTick!, o.arrivalTick!, o.travel, v?.wagons ?? train.maxWagons, v?.id ?? -o.id))
  }
  for (const v of w.vehicles) {
    if (!v.wagons || v.order !== null || v.arrivalTick === null) continue
    const r = w.routes.find((x) => x.id === v.route)!,
      p = path(r.source, r.destination)
    if (p) out.push(...holds(w, [...p].reverse(), v.departureTick!, v.arrivalTick, v.arrivalTick - v.departureTick!, v.wagons, v.id))
  }
  return out.filter((h) => h.to > w.tick)
}

// D-80 C: the block signals that show red: a moving train holds the signal's own block or a block next to it now.
// A train standing at a platform holds no block (D-74), so its signals stay green.
export function redSignals(w: World): Set<number> {
  const red = new Set<number>(),
    signals = [...w.buildings.values()].filter((b) => b.kind === 'rail_signal')
  if (!signals.length) return red
  const held = new Set(moving(w).filter((h) => h.from <= w.tick && w.tick < h.to).map((h) => h.block))
  if (!held.size) return red
  const { block } = railBlocks(w)
  for (const s of signals) {
    const cells = [[0, 0], ...directions].map(([dx, dz]) => flatIndex(w.spec, 0, s.x + dx, s.z + dz)).filter((c): c is number => c !== null)
    if (cells.some((c) => held.has(block.get(c) ?? -1))) red.add(s.id)
  }
  return red
}

// 0.9.9-B (D-74): in a rail network with signals, the train that holds a block this run would need, else null.
// back: the run from the destination (or from where the train is, after `back` ticks of the way out) to the source.
function blockedLeg(w: World, o: Order, back: boolean, elapsed = o.travel): number | null {
  const src = w.buildings.get(o.source)!, dst = w.buildings.get(o.destination)!
  if (src.kind !== 'rail_station') return null
  const p = roadPath(w, src, dst)
  if (!p || !signalled(w, p)) return null
  const v = w.vehicles.find((x) => x.order === o.id)
  if (back && !v) return null
  const self = v?.id ?? -o.id,
    mine = holds(w, back ? [...p].reverse() : p, w.tick, w.tick + elapsed, o.travel, v?.wagons ?? train.maxWagons, self)
  const others = moving(w).filter((h) => h.train !== self)
  for (const m of mine) {
    const hit = others.find((h) => h.block === m.block && h.from < m.to && m.from < h.to)
    if (hit) return Math.abs(hit.train)
  }
  return null
}

// Unloading at the destination obeys its filter; a restored order goes back to its source without it.
function unload(o: Order, depot: Building, filter: boolean) {
  if (total(depot.input) >= depotCapacity(depot)) return false
  const k = items.find((i) => (o.cargo[i] ?? 0) > 0 && (!filter || !depot.item || depot.item === i))
  if (!k) return false
  add(o.cargo, { [k]: 1 }, -1)
  add(depot.input, { [k]: 1 })
  return true
}

// D-51: a delivered piece counts for its route in its minute; skipped minutes lose their old buckets (at most 16).
function logDelivery(w: World, o: Order) {
  const r = w.routes.find((x) => x.id === o.route)
  if (!r) return
  const m = Math.floor(w.tick / 600)
  if (m > r.logMinute) {
    for (let k = r.logMinute + 1; k <= m && k <= r.logMinute + 16; k++) r.log[k % 16] = 0
    r.logMinute = m
  }
  r.log[m % 16]! += 1
}

// D-51: deliveries over the last 15 completed minutes of a route, and their rate and share of the target.
export function routeQuota(w: World, r: Route) {
  const c = Math.floor(w.tick / 600),
    first = Math.max(c - 15, Math.ceil(r.created / 600)),
    minutes = Math.max(0, c - first)
  let delivered = 0
  for (let k = first; k < c; k++) if (k <= r.logMinute && k > r.logMinute - 16) delivered += r.log[k % 16]!
  return {
    minutes,
    delivered,
    perMinute: minutes ? delivered / minutes : 0,
    quota: r.target && minutes ? delivered / (r.target * minutes) : null,
  }
}

// Arrived vehicles wait again; ready vehicles leave after the bays (D-49, D-50).
export function stepFreight(w: World) {
  for (const o of w.orders) {
    if (o.status === 'transit' && w.tick >= o.arrivalTick!) o.status = 'unloading'
    else if (o.status === 'returning' && w.tick >= o.arrivalTick!) o.status = 'restoring'
  }
  for (const v of w.vehicles)
    if (v.order === null && v.arrivalTick !== null && w.tick >= v.arrivalTick) {
      v.departureTick = null
      v.arrivalTick = null
      v.since = w.tick
    }
  if (w.tick % 5 === 0) bays(w)
  // D-51: waiting vehicles leave by route priority, then by id; equal priority keeps the id order.
  for (const v of [...w.vehicles].sort((a, b) => priorityOf(w, a.route) - priorityOf(w, b.route) || a.id - b.id))
    if (v.order === null && v.arrivalTick === null && vehicleWait(w, v) === null) depart(w, v)
}

function bays(w: World) {
  // D-48/D-50: a depot moves up to `ports` pieces per cycle. Pass p is open to depots with more than p ports;
  // in each pass the smallest id that can move takes the move, so one order may use both ports.
  // D-51: orders by route priority, then by id; equal priority keeps the id order.
  const priority = (o: Order) => o.urgent ? 0 : priorityOf(w, o.route)
  const ordered = [...w.orders].sort((a, b) => priority(a) - priority(b) || a.id - b.id)
  // 0.9.9-B (D-74): a loaded train that waits at the platform for free blocks tries again.
  for (const o of ordered)
    if (o.status === 'loading' && !total(o.reservation) && total(o.cargo) && blockedLeg(w, o, false) === null) leave(w, o)
  for (let pass = 0; pass < 3; pass++) {
    const used = new Set<number>()
    for (const o of ordered) {
      const at = o.status === 'loading' || o.status === 'restoring' ? o.source : o.status === 'unloading' ? o.destination : -1
      const depot = w.buildings.get(at)
      if (!depot || !isDepot(depot.kind) || used.has(at) || depotSpec[depot.kind].ports <= pass) continue
      const moved = o.status === 'loading' ? load(w, o, depot) : unload(o, depot, o.status === 'unloading')
      if (moved) used.add(at)
      if (moved && o.status === 'unloading') {
        logDelivery(w, o)
        w.recordExchange?.(o.source, o.destination)
      }
    }
  }
  // One order after the other, so a train that starts its way back holds its blocks for the next (D-74).
  const done: Order[] = []
  for (const o of w.orders) {
    if ((o.status !== 'unloading' && o.status !== 'restoring') || total(o.cargo)) continue
    if (o.status === 'unloading' && blockedLeg(w, o, true) !== null) continue
    done.push(o)
    const v = w.vehicles.find((x) => x.order === o.id)
    if (!v) continue
    v.order = null
    if (o.status === 'unloading') {
      v.departureTick = w.tick
      v.arrivalTick = w.tick + o.travel
    } else v.since = w.tick
  }
  w.orders = w.orders.filter((o) => !done.includes(o))
}

export function orderState(w: World, o: Order): string {
  const eta = (t: number) => Math.ceil((t - w.tick) / 10)
  if (o.status === 'loading' && !total(o.reservation)) {
    const other = blockedLeg(w, o, false)
    return 'Beladen · ' + (other === null ? 'fährt ab' : 'wartet auf freien Block (Zug #' + other + ')')
  }
  if (o.status === 'loading') return 'Beladen ' + total(o.cargo) + '/' + (total(o.cargo) + total(o.reservation))
  if (o.status === 'transit') return 'Fahrt · Ankunft in ' + eta(o.arrivalTick!) + ' s'
  if (o.status === 'returning') return 'Rückfahrt · Ankunft in ' + eta(o.arrivalTick!) + ' s'
  if (o.status === 'unloading' && !total(o.cargo)) {
    const other = blockedLeg(w, o, true)
    return other === null ? 'Entladen · fährt zurück' : 'Wartet auf freien Block für Rückfahrt (Zug #' + other + ')'
  }
  if (o.status === 'unloading') {
    const dst = w.buildings.get(o.destination)!
    if (total(dst.input) >= depotCapacity(dst)) return 'Entladen · Ziel voll'
    if (!Object.keys(o.cargo).some((k) => !dst.item || dst.item === k)) return 'Entladen · Ziel nimmt Ware nicht an'
    return 'Entladen · ' + total(o.cargo) + ' übrig'
  }
  const src = w.buildings.get(o.source)!
  return 'Rückgabe' + (total(src.input) >= depotCapacity(src) ? ' · Herkunft voll' : '')
}
