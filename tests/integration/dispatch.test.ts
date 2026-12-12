import { expect, it } from 'vitest'
import { spawn, WIDTH } from '../../src/core/terrain'
import { add, catalog, total, type Bag, type Kind, type Tech } from '../../src/data/catalog'
import { techs } from '../../src/data/tech'
import { decode, encode } from '../../src/persistence/schema'
import { abortOrder, addRoute, addVehicle, routeQuota, setRoute, vehicleCost, vehicleWait } from '../../src/simulation/freight'
import { SessionWorld } from '../../src/simulation/objectives'
import { anchor } from '../../src/simulation/roads'
import type { Building } from '../../src/simulation/world'

const aim = (x: number, z: number) => ({ x, z, range: 0, px: 0, pz: 0 })

// Every prerequisite of a tech, in an order the save loader accepts.
function research(tech: Tech, done: Tech[] = []) {
  for (const r of techs[tech].requires) research(r, done)
  if (!done.includes(tech)) done.push(tech)
  return done
}
function world() {
  const w = new SessionWorld()
  w.researched = research('regional_dispatch')
  return w
}
// First free spot in columns [from, to) and rows [zFrom, zTo): the home region ends at x 63, the east region starts at x 64.
function place(w: SessionWorld, kind: Kind, from: number, to: number, zFrom = 10, zTo = 60): Building {
  add(w.inventory, catalog[kind].cost)
  for (let z = zFrom; z < zTo; z++)
    for (let x = from; x < to; x++) {
      const p = { kind, x, z, rotation: 0, left: false }
      if (w.check(p, aim(x, z)) === 'ok') {
        expect(w.place(p, aim(x, z))).toBe('ok')
        return w.at(x, z)!
      }
    }
  throw Error('Kein Platz für ' + kind)
}
const home = (w: SessionWorld) => place(w, 'freight_depot', 0, 63)
const east = (w: SessionWorld) => place(w, 'freight_depot', 64, 120)
const station = (w: SessionWorld, from: number, to: number) => place(w, 'rail_station', from, to)

function connect(w: SessionWorld, a: Building, b: Building) {
  w.inventory.concrete = 2000
  const start = anchor(a),
    end = anchor(b),
    key = (x: number, z: number) => z * WIDTH + x,
    free = (x: number, z: number) => w.check({ kind: 'road', x, z, rotation: 0, left: false }, aim(x, z)) === 'ok',
    from = new Map<number, number>([[key(start.x, start.z), -1]]),
    queue = [start]
  for (let i = 0; i < queue.length && !from.has(key(end.x, end.z)); i++) {
    const c = queue[i]
    for (const [dx, dz] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
      const x = c.x + dx,
        z = c.z + dz
      if (!free(x, z) || from.has(key(x, z))) continue
      from.set(key(x, z), key(c.x, c.z))
      queue.push({ x, z })
    }
  }
  if (!from.has(key(end.x, end.z))) throw Error('Kein freier Weg zwischen den Anschlüssen')
  const path: { x: number; z: number }[] = []
  for (let i = key(end.x, end.z); i >= 0; i = from.get(i)!) path.unshift({ x: i % WIDTH, z: Math.floor(i / WIDTH) })
  for (const c of path) expect(w.place({ kind: 'road', x: c.x, z: c.z, rotation: 0, left: false }, aim(c.x, c.z))).toBe('ok')
  delete w.inventory.concrete
  return path
}
// Track or road on the shortest free path between two connections (BFS over the cells the rules allow).
// With crossRoads, the path may cross existing road cells, which become rail crossings once no truck is on them (D-50);
// the search only crosses a road when no path avoids it.
function lay(w: SessionWorld, a: Building, b: Building, kind: Kind = 'rail_track', crossRoads = false) {
  const start = anchor(a),
    end = anchor(b),
    key = (x: number, z: number) => z * WIDTH + x
  // Affordability only matters when placing: the search runs with a stock that always covers it.
  add(w.inventory, catalog[kind].cost, 200)
  const search = (cross: boolean) => {
    const free = (x: number, z: number) =>
        w.check({ kind, x, z, rotation: 0, left: false }, aim(x, z)) === 'ok' || (cross && w.at(x, z)?.kind === 'road'),
      from = new Map<number, number>([[key(start.x, start.z), -1]]),
      queue = [start]
    for (let i = 0; i < queue.length && !from.has(key(end.x, end.z)); i++) {
      const c = queue[i]
      for (const [dx, dz] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
        const x = c.x + dx,
          z = c.z + dz
        if (!free(x, z) || from.has(key(x, z))) continue
        from.set(key(x, z), key(c.x, c.z))
        queue.push({ x, z })
      }
    }
    return from.has(key(end.x, end.z)) ? from : null
  }
  const from = search(false) ?? (crossRoads ? search(true) : null)
  add(w.inventory, catalog[kind].cost, -200)
  if (!from) throw Error('Kein freier Weg zwischen den Anschlüssen')
  const path: { x: number; z: number }[] = []
  for (let i = key(end.x, end.z); i >= 0; i = from.get(i)!) path.unshift({ x: i % WIDTH, z: Math.floor(i / WIDTH) })
  for (const c of path) {
    const road = w.at(c.x, c.z),
      k = road ? 'rail_crossing' : kind
    add(w.inventory, catalog[k].cost)
    if (road) while (w.demolish(road.id, 0) === 'traffic') w.step()
    expect(w.place({ kind: k, x: c.x, z: c.z, rotation: 0, left: false }, aim(c.x, c.z))).toBe('ok')
  }
  return path
}
// Trucks between two freight depots on a road; the goods and battery cells sit in the source.
function trucks(stock: Bag, batteries = 30) {
  const w = world()
  const src = home(w),
    dst = east(w)
  connect(w, src, dst)
  add(w.inventory, vehicleCost(0), 3)
  src.input = { ...stock, battery_cell: batteries }
  return { w, src, dst }
}
const run = (w: SessionWorld, ticks: number) => {
  for (let i = 0; i < ticks; i++) w.step()
}

it('Priorität 1 vor 5: die Strecke mit Priorität 1 bekommt den Bestand, auch mit der höheren LKW-ID', () => {
  const { w, src, dst } = trucks({ steel_beam: 100 })
  expect(addRoute(w, src.id, dst.id, 'steel_beam', null)).toBe('ok')
  expect(addRoute(w, src.id, dst.id, 'steel_beam', null)).toBe('ok')
  const [first, second] = w.routes
  expect(setRoute(w, second.id, { priority: 1 }, true)).toBe('ok')
  expect(addVehicle(w, first.id)).toBe('ok')
  expect(addVehicle(w, second.id)).toBe('ok')
  w.step()
  expect(w.orders).toHaveLength(1)
  expect(w.orders[0].route).toBe(second.id)
  expect(w.vehicles.find((v) => v.route === first.id)!.order).toBeNull()
})

it('Priorität am Ladeplatz: der Auftrag mit Priorität 1 bekommt jeden Zug, bis er voll ist', () => {
  const { w, src, dst } = trucks({ steel_beam: 200 })
  expect(addRoute(w, src.id, dst.id, 'steel_beam', null)).toBe('ok')
  expect(addRoute(w, src.id, dst.id, 'steel_beam', null)).toBe('ok')
  const [first, second] = w.routes
  expect(setRoute(w, second.id, { priority: 1 }, true)).toBe('ok')
  // The priority-5 order is booked first (lower id), the priority-1 order one tick later and before the next bay pass.
  while (w.tick % 5 !== 0) w.step()
  expect(addVehicle(w, first.id)).toBe('ok')
  w.step()
  expect(addVehicle(w, second.id)).toBe('ok')
  w.step()
  const orderOn = (route: number) => w.orders.find((o) => o.route === route)!
  expect(w.orders).toHaveLength(2)
  expect(orderOn(first.id).id).toBeLessThan(orderOn(second.id).id)
  const start = w.tick
  for (let i = 0; orderOn(second.id).status === 'loading'; i++) {
    if (i >= 1000) throw Error('Zeitlimit erreicht bei Tick ' + w.tick)
    w.step()
    expect(orderOn(first.id).reservation.steel_beam).toBe(100)
    expect(orderOn(first.id).cargo.steel_beam ?? 0).toBe(0)
  }
  expect(w.tick - start).toBeGreaterThanOrEqual(15)
  expect(orderOn(second.id).cargo.steel_beam).toBe(100)
})

it('Block: ein bereiter Zug mit Priorität 1 hält den älteren Zug mit Priorität 2 auf, ein nicht bereiter hält niemanden', () => {
  const w = world()
  const x = station(w, 0, 63),
    y = station(w, 64, 120)
  lay(w, x, y)
  x.input = { steel_beam: 100, battery_cell: 30 }
  y.input = { steel_beam: 100, battery_cell: 30 }
  expect(addRoute(w, x.id, y.id, 'steel_beam', 10)).toBe('ok')
  expect(addRoute(w, y.id, x.id, 'steel_beam', 10)).toBe('ok')
  const [xy, yx] = w.routes
  expect(setRoute(w, xy.id, { priority: 2 }, true)).toBe('ok')
  expect(setRoute(w, yx.id, { priority: 1 }, true)).toBe('ok')
  add(w.inventory, vehicleCost(1), 2)
  expect(addVehicle(w, xy.id, 1)).toBe('ok')
  expect(addVehicle(w, yx.id, 1)).toBe('ok')
  const [low, high] = w.vehicles
  low.since = 0
  high.since = 500
  w.tick = 1000
  expect(vehicleWait(w, low)).toBe('Wartet auf freien Block (Zug #' + high.id + ')')
  y.input = { battery_cell: 30 }
  expect(vehicleWait(w, high)).toBe('Wartet auf Ladung 0/400')
  expect(vehicleWait(w, low)).toBeNull()
})

it('Lieferungen je Minute: die Quote zählt die vollen Minuten, hier 15 Minuten gegen Handzählung', () => {
  const { w, src, dst } = trucks({ steel_beam: 1000 })
  expect(addRoute(w, src.id, dst.id, 'steel_beam', null)).toBe('ok')
  const r = w.routes[0]
  expect(setRoute(w, r.id, { target: 30 }, true)).toBe('ok')
  expect(addVehicle(w, r.id)).toBe('ok')
  expect(routeQuota(w, r)).toEqual({ minutes: 0, delivered: 0, perMinute: 0, quota: null })
  run(w, 600)
  const before = total(dst.input)
  run(w, 9000)
  const counted = total(dst.input) - before
  expect(counted).toBeGreaterThan(0)
  expect(routeQuota(w, r)).toEqual({ minutes: 15, delivered: counted, perMinute: counted / 15, quota: counted / (30 * 15) })
})

it('Abbruch zählt nicht: zurückgeholte Fracht ist keine Lieferung', () => {
  const { w, src, dst } = trucks({ steel_beam: 100 })
  expect(addRoute(w, src.id, dst.id, 'steel_beam', null)).toBe('ok')
  const r = w.routes[0]
  expect(addVehicle(w, r.id)).toBe('ok')
  for (let i = 0; !w.orders.some((o) => o.status === 'transit'); i++) {
    if (i >= 3000) throw Error('Zeitlimit erreicht bei Tick ' + w.tick)
    w.step()
  }
  const id = w.orders[0].id
  expect(abortOrder(w, id)).toBe('ok')
  for (let i = 0; w.orders.some((o) => o.id === id); i++) {
    if (i >= 3000) throw Error('Zeitlimit erreicht bei Tick ' + w.tick)
    w.step()
  }
  expect(total(dst.input)).toBe(0)
  expect(routeQuota(w, r).delivered).toBe(0)
})

it('Strecke fällt während des Entladens weg: kein Fehler, die Ware kommt an', () => {
  const { w, src, dst } = trucks({ steel_beam: 100 })
  expect(addRoute(w, src.id, dst.id, 'steel_beam', null)).toBe('ok')
  expect(addVehicle(w, w.routes[0].id)).toBe('ok')
  for (let i = 0; !w.orders.some((o) => o.status === 'unloading'); i++) {
    if (i >= 3000) throw Error('Zeitlimit erreicht bei Tick ' + w.tick)
    w.step()
  }
  w.routes.splice(0)
  for (let i = 0; w.orders.length; i++) {
    if (i >= 3000) throw Error('Zeitlimit erreicht bei Tick ' + w.tick)
    expect(() => w.step()).not.toThrow()
  }
  expect(total(dst.input)).toBe(100)
})

it('Ablehnungen: Disposition erst nach der Forschung, Soll und Priorität nur in ihren Grenzen', () => {
  const { w, src, dst } = trucks({})
  expect(addRoute(w, src.id, dst.id, null, null)).toBe('ok')
  const r = w.routes[0]
  expect(setRoute(w, r.id, { target: 30 }, false)).toBe('dispatch')
  expect(setRoute(w, r.id, { priority: 1 }, false)).toBe('dispatch')
  for (const target of [0, 2401, 1.5]) expect(setRoute(w, r.id, { target }, true)).toBe('target')
  for (const priority of [0, 10, 1.5]) expect(setRoute(w, r.id, { priority }, true)).toBe('priority')
  expect(setRoute(w, r.id, { target: 2400, priority: 9 }, true)).toBe('ok')
  expect(setRoute(w, r.id, { target: null, priority: 5 }, true)).toBe('ok')
  expect(setRoute(w, r.id, { locked: true, target: 30 }, true)).toBe('ok')
  expect(r.target).toBe(30)
  expect(r.priority).toBe(5)
})

it('Spielstand mitten im Fenster: Log, Zeitpunkt, Soll und Priorität bleiben, die Quote stimmt nach dem Laden', () => {
  const { w, src, dst } = trucks({ steel_beam: 1000 })
  expect(addRoute(w, src.id, dst.id, 'steel_beam', null)).toBe('ok')
  const r = w.routes[0]
  expect(setRoute(w, r.id, { target: 30, priority: 3 }, true)).toBe('ok')
  expect(addVehicle(w, r.id)).toBe('ok')
  run(w, 3000)
  const text = encode(w, spawn)
  const restored = decode(text).world
  expect(restored.routes).toEqual(w.routes)
  expect(routeQuota(restored, restored.routes[0])).toEqual(routeQuota(w, r))
  for (let i = 0; i < 3000; i++) {
    w.step()
    restored.step()
    expect(restored.routes).toEqual(w.routes)
  }
  expect(routeQuota(restored, restored.routes[0])).toEqual(routeQuota(w, r))
  expect(JSON.parse(encode(restored, spawn))).toEqual(JSON.parse(encode(w, spawn)))
})

it('Lieferung in der laufenden Minute: die Quote zählt sie erst, wenn die Minute voll ist', () => {
  const { w, src, dst } = trucks({ steel_beam: 1000 })
  expect(addRoute(w, src.id, dst.id, 'steel_beam', null)).toBe('ok')
  const r = w.routes[0]
  expect(setRoute(w, r.id, { target: 30 }, true)).toBe('ok')
  expect(addVehicle(w, r.id)).toBe('ok')
  const base = total(dst.input)
  for (let i = 0; total(dst.input) === base; i++) {
    if (i >= 3000) throw Error('Zeitlimit erreicht bei Tick ' + w.tick)
    w.step()
  }
  const m = Math.floor(w.tick / 600)
  expect(r.logMinute).toBe(m)
  expect(routeQuota(w, r).delivered).toBe(0)
  let before = 0
  for (;;) {
    before = total(dst.input)
    w.step()
    if (Math.floor(w.tick / 600) !== m) break
    expect(routeQuota(w, r).delivered).toBe(0)
  }
  // The step that starts minute m + 1 may deliver too; that piece belongs to m + 1 and is not counted yet.
  expect(before - base).toBeGreaterThan(0)
  expect(routeQuota(w, r).delivered).toBe(before - base)
  expect(routeQuota(w, r).minutes).toBe(m + 1 - Math.max(m - 14, 0))
})

it('Lücke über 16 Minuten: der alte Eimer kommt nach einer neuen Lieferung nicht zurück', () => {
  const { w, src, dst } = trucks({ steel_beam: 1000 })
  expect(addRoute(w, src.id, dst.id, 'steel_beam', null)).toBe('ok')
  const r = w.routes[0]
  expect(setRoute(w, r.id, { target: 30 }, true)).toBe('ok')
  expect(addVehicle(w, r.id)).toBe('ok')
  // Handzählung: jedes Stück, das in dst ankommt, zählt in der Minute, in der es ankommt.
  const hand = new Map<number, number>()
  const step = () => {
    const before = total(dst.input)
    w.step()
    const got = total(dst.input) - before
    const m = Math.floor(w.tick / 600)
    if (got) hand.set(m, (hand.get(m) ?? 0) + got)
  }
  const until = (done: () => boolean) => {
    for (let i = 0; !done(); i++) {
      if (i >= 20000) throw Error('Zeitlimit erreicht bei Tick ' + w.tick)
      step()
    }
  }
  const handQuota = () => {
    const c = Math.floor(w.tick / 600)
    let sum = 0
    for (let k = Math.max(c - 15, 0); k < c; k++) sum += hand.get(k) ?? 0
    return sum
  }
  until(() => total(dst.input) > 0)
  // Der Bestand geht aus, der letzte Lkw entlädt, dann vergehen mehr als 16 Minuten ohne Lieferung.
  src.input = { ...src.input, steel_beam: 0 }
  until(() => w.orders.length === 0)
  until(() => Math.floor(w.tick / 600) >= r.logMinute + 17)
  const quiet = total(dst.input)
  src.input = { ...src.input, steel_beam: 1000 }
  until(() => total(dst.input) > quiet)
  expect(routeQuota(w, r).delivered).toBe(handQuota())
  for (let i = 0; i < 1200; i++) {
    step()
    expect(routeQuota(w, r).delivered).toBe(handQuota())
  }
  expect(handQuota()).toBeGreaterThan(0)
})

it('Speicherreihenfolge: Fahrzeuge und Aufträge bleiben aufsteigend nach ID, auch bei gemischter Priorität', () => {
  const { w, src, dst } = trucks({ steel_beam: 1000 })
  add(w.inventory, vehicleCost(0), 1)
  expect(addRoute(w, src.id, dst.id, 'steel_beam', null)).toBe('ok')
  expect(addRoute(w, src.id, dst.id, 'steel_beam', null)).toBe('ok')
  const [low, high] = w.routes
  expect(setRoute(w, high.id, { priority: 1 }, true)).toBe('ok')
  for (const r of [low, high, low, high]) expect(addVehicle(w, r.id)).toBe('ok')
  const sorted = (ids: number[]) => [...ids].sort((a, b) => a - b)
  let both = false
  for (let i = 0; i < 3000; i++) {
    w.step()
    expect(w.vehicles.map((v) => v.id)).toEqual(sorted(w.vehicles.map((v) => v.id)))
    expect(w.orders.map((o) => o.id)).toEqual(sorted(w.orders.map((o) => o.id)))
    if (new Set(w.orders.map((o) => o.route)).size === 2) both = true
  }
  expect(both).toBe(true)
  const restored = decode(encode(w, spawn)).world
  expect(restored.vehicles.map((v) => v.id)).toEqual(sorted(w.vehicles.map((v) => v.id)))
  expect(restored.orders.map((o) => o.id)).toEqual(sorted(w.orders.map((o) => o.id)))
})
