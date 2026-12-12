import { add, affords, items, limits, total, type Bag, type Item } from '../data/catalog'
import { truck } from '../data/vehicles'
import { roadPath, steps } from './roads'
import { errors, type Building, type Order, type Result, type Route, type Vehicle, type World } from './world'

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
  const src = w.buildings.get(source),
    dst = w.buildings.get(destination)
  if (!src || !dst || src.kind !== 'freight_depot' || dst.kind !== 'freight_depot' || source === destination) return 'route'
  if (w.orders.length >= limits.orders) return 'backlog'
  if (!Number.isSafeInteger(travel) || travel < 1 || travel > limits.travel) return 'freight'
  const keys = Object.keys(cargo) as Item[]
  if (!keys.length || keys.some((k) => !items.includes(k) || !Number.isSafeInteger(cargo[k]) || cargo[k]! < 1)) return 'freight'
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

// D-49: a route connects two depots; its trucks are added and removed one by one.
export function addRoute(w: World, source: number, destination: number, item: Item | null, wait: number | null): Result {
  const src = w.buildings.get(source),
    dst = w.buildings.get(destination)
  if (!src || !dst || src.kind !== 'freight_depot' || dst.kind !== 'freight_depot' || source === destination) return 'route'
  if (w.routes.length >= limits.routes) return 'routes'
  if (item !== null && !items.includes(item)) return 'missing'
  if (!validWait(wait)) return 'wait'
  w.routes.push({ id: w.nextRouteId++, source, destination, item, wait, locked: false })
  return 'ok'
}

export function setRoute(w: World, id: number, patch: { item?: Item | null; wait?: number | null; locked?: boolean }): Result {
  const r = w.routes.find((x) => x.id === id)
  if (!r) return 'missing'
  const item = patch.item === undefined ? r.item : patch.item,
    wait = patch.wait === undefined ? r.wait : patch.wait
  if (item !== null && !items.includes(item)) return 'missing'
  if (!validWait(wait)) return 'wait'
  r.item = item
  r.wait = wait
  r.locked = patch.locked ?? r.locked
  return 'ok'
}

export function removeRoute(w: World, id: number): Result {
  const r = w.routes.find((x) => x.id === id)
  if (!r) return 'missing'
  if (w.vehicles.some((v) => v.route === id)) return 'assigned'
  w.routes.splice(w.routes.indexOf(r), 1)
  return 'ok'
}

export function addTruck(w: World, routeId: number): Result {
  if (!w.routes.some((r) => r.id === routeId)) return 'missing'
  if (w.vehicles.length >= limits.vehicles) return 'fleet'
  if (!affords(w.inventory, truck.cost)) return 'cost'
  add(w.inventory, truck.cost, -1)
  w.vehicles.push({ id: w.nextVehicleId++, route: routeId, order: null, since: w.tick, departureTick: null, arrivalTick: null })
  return 'ok'
}

export function removeTruck(w: World, id: number): Result {
  const v = w.vehicles.find((x) => x.id === id)
  if (!v) return 'missing'
  if (v.order !== null || v.arrivalTick !== null) return 'vehicle'
  if (total(w.inventory) + total(truck.cost) > limits.player) return 'space'
  add(w.inventory, truck.cost)
  w.vehicles.splice(w.vehicles.indexOf(v), 1)
  return 'ok'
}

// Goods a route may carry: its item, or the goods the destination takes. Battery cells are the trucks' fuel,
// so "alle Waren" leaves them out unless the route names them (D-49).
function goods(r: Route, dst: Building): Item[] {
  return r.item ? [r.item] : dst.item ? [dst.item] : items.filter((k) => k !== 'battery_cell')
}

// Null when the truck may leave now, else the German cause (D-49 order of checks).
export function truckWait(w: World, v: Vehicle): string | null {
  // D-48 caps open orders: a truck waits rather than book an order the limit refuses.
  if (w.orders.length >= limits.orders) return errors.backlog
  const r = w.routes.find((x) => x.id === v.route)!
  if (r.locked) return 'Strecke gesperrt'
  const src = w.buildings.get(r.source)!,
    dst = w.buildings.get(r.destination)!,
    path = roadPath(w, src, dst)
  if (!path) return 'Kein Fahrweg'
  if (r.item && dst.item && dst.item !== r.item) return 'Ziel nimmt die Ware nicht an'
  const need = Math.ceil(steps(path) / truck.stepsPerBattery)
  if (freeAt(w, src, 'battery_cell') < need) return 'Keine Batteriezellen im Depot'
  const list = goods(r, dst)
  const free = list.reduce((n, k) => n + freeAt(w, src, k), 0) - (list.includes('battery_cell') ? need : 0),
    full = Math.min(free, truck.capacity)
  if (full === truck.capacity || (r.wait !== null && w.tick - v.since >= r.wait && full >= 1)) return null
  return 'Wartet auf Ladung ' + full + '/' + truck.capacity
}

export function vehicleState(w: World, v: Vehicle): string {
  if (v.order !== null) return orderState(w, w.orders.find((o) => o.id === v.order)!)
  if (v.arrivalTick !== null) return 'Leerfahrt · Ankunft in ' + Math.ceil((v.arrivalTick - w.tick) / 10) + ' s'
  return truckWait(w, v) ?? 'Bereit'
}

// Starts a ready truck: consumes its battery cells, reserves the cargo and books the order (D-49).
function depart(w: World, v: Vehicle) {
  const r = w.routes.find((x) => x.id === v.route)!,
    src = w.buildings.get(r.source)!,
    dst = w.buildings.get(r.destination)!,
    path = roadPath(w, src, dst)!,
    need = Math.ceil(steps(path) / truck.stepsPerBattery)
  add(src.input, { battery_cell: need }, -1)
  const cargo: Bag = {}
  let left = truck.capacity
  for (const k of goods(r, dst)) {
    const n = Math.min(left, freeAt(w, src, k))
    if (n) cargo[k] = n
    left -= n
  }
  const id = w.nextOrderId
  if (dispatch(w, src.id, dst.id, cargo, steps(path) * truck.ticksPerStep, r.id) !== 'ok') throw Error('Fahrt nicht buchbar')
  v.order = id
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
    o.departureTick = w.tick
    o.arrivalTick = w.tick + back
    o.status = 'returning'
  } else if (o.status === 'unloading') {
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
  if (!total(o.reservation)) {
    o.status = 'transit'
    o.departureTick = w.tick
    o.arrivalTick = w.tick + o.travel
  }
  return true
}

// Unloading at the destination obeys its filter; a restored order goes back to its source without it.
function unload(o: Order, depot: { input: Bag; item?: Item | null }, filter: boolean) {
  if (total(depot.input) >= limits.depot) return false
  const k = items.find((i) => (o.cargo[i] ?? 0) > 0 && (!filter || !depot.item || depot.item === i))
  if (!k) return false
  add(o.cargo, { [k]: 1 }, -1)
  add(depot.input, { [k]: 1 })
  return true
}

// Arrived trucks wait again; ready trucks leave after the bays (D-49).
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
  for (const v of w.vehicles) if (v.order === null && v.arrivalTick === null && truckWait(w, v) === null) depart(w, v)
}

function bays(w: World) {
  // One bay per depot and cycle: the smallest id that can move takes it.
  const used = new Set<number>()
  for (const o of w.orders) {
    const at = o.status === 'loading' || o.status === 'restoring' ? o.source : o.status === 'unloading' ? o.destination : -1
    const depot = w.buildings.get(at)
    if (!depot || used.has(at)) continue
    const moved = o.status === 'loading' ? load(w, o, depot) : unload(o, depot, o.status === 'unloading')
    if (moved) used.add(at)
  }
  const done = w.orders.filter((o) => (o.status === 'unloading' || o.status === 'restoring') && !total(o.cargo))
  w.orders = w.orders.filter((o) => !done.includes(o))
  for (const o of done) {
    const v = w.vehicles.find((x) => x.order === o.id)
    if (!v) continue
    v.order = null
    if (o.status === 'unloading') {
      v.departureTick = w.tick
      v.arrivalTick = w.tick + o.travel
    } else v.since = w.tick
  }
}

export function orderState(w: World, o: Order): string {
  const eta = (t: number) => Math.ceil((t - w.tick) / 10)
  if (o.status === 'loading') return 'Beladen ' + total(o.cargo) + '/' + (total(o.cargo) + total(o.reservation))
  if (o.status === 'transit') return 'Fahrt · Ankunft in ' + eta(o.arrivalTick!) + ' s'
  if (o.status === 'returning') return 'Rückfahrt · Ankunft in ' + eta(o.arrivalTick!) + ' s'
  if (o.status === 'unloading') {
    const dst = w.buildings.get(o.destination)!
    if (total(dst.input) >= limits.depot) return 'Entladen · Ziel voll'
    if (!Object.keys(o.cargo).some((k) => !dst.item || dst.item === k)) return 'Entladen · Ziel nimmt Ware nicht an'
    return 'Entladen · ' + total(o.cargo) + ' übrig'
  }
  const src = w.buildings.get(o.source)!
  return 'Rückgabe' + (total(src.input) >= limits.depot ? ' · Herkunft voll' : '')
}
