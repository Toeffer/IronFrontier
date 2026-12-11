import { add, items, limits, total, type Bag, type Item } from '../data/catalog'
import type { Order, Result, World } from './world'

// D-48: goods free for a new order: stock minus reservations minus the minimum buffer.
export function freeAt(w: World, d: { id: number; input: Bag; reserve?: number }, k: Item) {
  return Math.max(0, (d.input[k] ?? 0) - (w.reserved(d.id)[k] ?? 0) - (d.reserve ?? 0))
}

export function incomingAt(w: World, id: number): Bag {
  const bag: Bag = {}
  for (const o of w.orders) if (o.destination === id && (o.status === 'transit' || o.status === 'unloading')) add(bag, o.cargo)
  return bag
}

export function dispatch(w: World, source: number, destination: number, cargo: Bag, travel: number): Result {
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
    route: null,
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

export function abortOrder(w: World, id: number): Result {
  const o = w.orders.find((x) => x.id === id)
  if (!o) return 'missing'
  if (o.status === 'loading') {
    o.reservation = {}
    if (total(o.cargo)) o.status = 'restoring'
    else w.orders.splice(w.orders.indexOf(o), 1)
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

export function stepFreight(w: World) {
  for (const o of w.orders) {
    if (o.status === 'transit' && w.tick >= o.arrivalTick!) o.status = 'unloading'
    else if (o.status === 'returning' && w.tick >= o.arrivalTick!) o.status = 'restoring'
  }
  if (w.tick % 5 !== 0) return
  // One bay per depot and cycle: the smallest id that can move takes it.
  const used = new Set<number>()
  for (const o of w.orders) {
    const at = o.status === 'loading' || o.status === 'restoring' ? o.source : o.status === 'unloading' ? o.destination : -1
    const depot = w.buildings.get(at)
    if (!depot || used.has(at)) continue
    const moved = o.status === 'loading' ? load(w, o, depot) : unload(o, depot, o.status === 'unloading')
    if (moved) used.add(at)
  }
  w.orders = w.orders.filter((o) => !((o.status === 'unloading' || o.status === 'restoring') && !total(o.cargo)))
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
