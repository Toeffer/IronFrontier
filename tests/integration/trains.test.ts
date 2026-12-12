import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'
import { spawn, WIDTH } from '../../src/core/terrain'
import { add, catalog, total, type Bag, type Kind, type Tech } from '../../src/data/catalog'
import { techs } from '../../src/data/tech'
import { truck } from '../../src/data/vehicles'
import { decode, encode } from '../../src/persistence/schema'
import { abortOrder, addRoute, addVehicle, capacityOf, dispatch, removeVehicle, setRoute, stepTicks, vehicleCost, vehicleState, vehicleWait } from '../../src/simulation/freight'
import { SessionWorld } from '../../src/simulation/objectives'
import { anchor, roadPath, steps } from '../../src/simulation/roads'
import type { Building, Vehicle } from '../../src/simulation/world'

const aim = (x: number, z: number) => ({ x, z, range: 0, px: 0, pz: 0 })
const saves = fileURLToPath(new URL('../fixtures/saves/', import.meta.url))

// Every prerequisite of a tech, in an order the save loader accepts.
function research(tech: Tech, done: Tech[] = []) {
  for (const r of techs[tech].requires) research(r, done)
  if (!done.includes(tech)) done.push(tech)
  return done
}
function world() {
  const w = new SessionWorld()
  w.researched = research('rail_transport')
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
const station = (w: SessionWorld, from: number, to: number) => place(w, 'rail_station', from, to)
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
// Two stations, one in each region, one track between them; the stock and battery cells sit in the stations.
function pair(stock: [number, number], batteries = 30) {
  const w = world()
  const x = station(w, 0, 63),
    y = station(w, 64, 120)
  lay(w, x, y)
  x.input = { iron_plate: stock[0], battery_cell: batteries }
  y.input = { iron_plate: stock[1], battery_cell: batteries }
  return { w, x, y }
}
function run(w: SessionWorld, ticks: number) {
  for (let i = 0; i < ticks; i++) w.step()
}
// Runs until the condition holds; fails instead of looping forever.
function until(w: SessionWorld, done: () => boolean, limit = 3000) {
  for (let i = 0; !done(); i++) {
    if (i >= limit) throw Error('Zeitlimit erreicht bei Tick ' + w.tick)
    w.step()
  }
}
// Goods in depots and on orders (batteries are consumed, not goods): must never change.
function goodsOnHand(w: SessionWorld) {
  const stock: Bag = {}
  for (const b of w.sorted()) if (b.kind === 'rail_station' || b.kind === 'freight_depot') add(stock, b.input)
  for (const o of w.orders) add(stock, o.cargo)
  delete stock.battery_cell
  return total(stock)
}
// Steps and checks the goods every tick.
function stepKeeping(w: SessionWorld) {
  const goods = goodsOnHand(w)
  w.step()
  expect(goodsOnHand(w)).toBe(goods)
}
// Cells that two active trains would hold at once (D-50 block rule).
function sharedCells(w: SessionWorld) {
  const seen = new Set<string>(),
    shared: string[] = []
  for (const v of w.vehicles) {
    if (!v.wagons || (v.order === null && v.arrivalTick === null)) continue
    const r = w.routes.find((x) => x.id === v.route)!
    for (const c of roadPath(w, w.buildings.get(r.source)!, w.buildings.get(r.destination)!) ?? []) {
      const key = c.x + ',' + c.z
      if (seen.has(key)) shared.push(key)
      seen.add(key)
    }
  }
  return shared
}
const orderOf = (w: SessionWorld, v: Vehicle) => w.orders.find((o) => o.id === v.order)

it('Regeln: Depot und Bahnhof sind keine Strecke, Waggonzahl und Kosten eines Zugs', () => {
  const { w, x, y } = pair([0, 0])
  const d = place(w, 'freight_depot', 0, 63)
  expect(addRoute(w, d.id, y.id, null, null)).toBe('route')
  expect(addRoute(w, x.id, y.id, null, null)).toBe('ok')
  expect(addVehicle(w, 1, 0)).toBe('wagons')
  expect(addVehicle(w, 1, 5)).toBe('wagons')
  // A road route takes trucks only.
  const e = place(w, 'freight_depot', 64, 120)
  expect(addRoute(w, d.id, e.id, null, null)).toBe('ok')
  expect(addVehicle(w, 2, 1)).toBe('wagons')
  // Cost of a 2-wagon train: 1 locomotive, 2 chassis, 8 containers; removing it refunds the same.
  expect(vehicleCost(2)).toEqual({ locomotive: 1, vehicle_chassis: 2, freight_container: 8 })
  w.inventory = { ...vehicleCost(2) }
  expect(addVehicle(w, 1, 2)).toBe('ok')
  expect(w.inventory).toEqual({})
  expect(removeVehicle(w, 1)).toBe('ok')
  expect(w.inventory).toEqual({ locomotive: 1, vehicle_chassis: 2, freight_container: 8 })
})

it('Vollzyklus mit 2 Waggons: 800 Stück laden, fahren, entladen, leer zurück', () => {
  const { w, x, y } = pair([800, 0], 10)
  expect(addRoute(w, x.id, y.id, 'iron_plate', null)).toBe('ok')
  add(w.inventory, vehicleCost(2))
  expect(addVehicle(w, 1, 2)).toBe('ok')
  const v = w.vehicles[0],
    n = steps(roadPath(w, x, y)!)
  expect(capacityOf(v)).toBe(800)
  expect(stepTicks(v)).toBe(3)
  // Both ports of the station: one order loads 2 pieces per 5-tick cycle, 800 pieces take 400 cycles.
  until(w, () => v.order !== null)
  expect(x.input.battery_cell).toBe(10 - 2 * Math.ceil(n / 200))
  const loading = w.tick
  while (orderOf(w, v)!.status === 'loading') stepKeeping(w)
  const loadTicks = w.tick - loading
  // 400 cycles of 5 ticks; the order is booked off the 5-tick grid, so the last cycle ends one tick early.
  expect(loadTicks).toBe(1999)
  expect(orderOf(w, v)!.travel).toBe(n * 3)
  expect(orderOf(w, v)!.arrivalTick! - orderOf(w, v)!.departureTick!).toBe(n * 3)
  // Unloads 2 per cycle; the empty return takes the same time as the way out.
  while (v.order !== null) stepKeeping(w)
  expect(y.input.iron_plate).toBe(800)
  until(w, () => v.order === null && v.arrivalTick === null)
  expect(x.input.iron_plate ?? 0).toBe(0)
})

it('zwei Züge auf Gegenstrecken: der kleinere Zug fährt, der andere wartet auf den Block, nie gemeinsame Zellen', () => {
  const { w, x, y } = pair([800, 800], 20)
  expect(addRoute(w, x.id, y.id, 'iron_plate', null)).toBe('ok')
  expect(addRoute(w, y.id, x.id, 'iron_plate', null)).toBe('ok')
  add(w.inventory, vehicleCost(2), 2)
  expect(addVehicle(w, 1, 2)).toBe('ok')
  expect(addVehicle(w, 2, 2)).toBe('ok')
  const [a, b] = w.vehicles
  const trips = { a: 0, b: 0 }
  let previous = [null as number | null, null as number | null]
  for (let i = 0; i < 20000; i++) {
    stepKeeping(w)
    expect(sharedCells(w)).toEqual([])
    // A block cause always names a train that is active or ready except for the block (no hidden deadlock).
    for (const me of [a, b]) {
      const named = /Zug #(\d+)\)$/.exec(vehicleState(w, me))
      if (named) {
        const other = w.vehicles.find((v) => v.id === Number(named[1]))!
        expect(other.order !== null || other.arrivalTick !== null || vehicleWait(w, other, true) === null).toBe(true)
      }
    }
    if (previous[0] !== null && a.order === null) trips.a++
    if (previous[1] !== null && b.order === null) trips.b++
    previous = [a.order, b.order]
  }
  expect(vehicleState(w, b)).toMatch(/Wartet auf freien Block \(Zug #1\)|Ladung|Fahrt|Rückfahrt|Leerfahrt|Entladen|Beladen|Rückgabe/)
  expect(trips.a).toBeGreaterThanOrEqual(2)
  expect(trips.b).toBeGreaterThanOrEqual(2)
})

it('Zwei Züge auf einer Strecke wechseln sich ab', () => {
  const { w, x, y } = pair([1600, 0], 20)
  expect(addRoute(w, x.id, y.id, 'iron_plate', null)).toBe('ok')
  add(w.inventory, vehicleCost(1), 2)
  expect(addVehicle(w, 1, 1)).toBe('ok')
  expect(addVehicle(w, 1, 1)).toBe('ok')
  const [a, b] = w.vehicles
  w.step()
  expect(a.order).not.toBeNull()
  expect(vehicleState(w, b)).toBe('Wartet auf freien Block (Zug #1)')
  until(w, () => a.order === null && a.arrivalTick === null, 8000)
  expect(b.order).not.toBeNull()
})

it('ein älterer Zug, der auf Ware wartet, hält einen neueren bereiten Zug auf überlappendem Weg nicht auf', () => {
  const { w, x, y } = pair([0, 800], 20)
  expect(addRoute(w, x.id, y.id, 'iron_plate', null)).toBe('ok')
  expect(addRoute(w, y.id, x.id, 'iron_plate', null)).toBe('ok')
  add(w.inventory, vehicleCost(1), 2)
  expect(addVehicle(w, 1, 1)).toBe('ok')
  expect(addVehicle(w, 2, 1)).toBe('ok')
  const [older, newer] = w.vehicles
  w.step()
  // The newer train is ready and departs at once; the older one waits for the block it now faces.
  expect(newer.order).not.toBeNull()
  expect(vehicleState(w, older)).toBe('Wartet auf freien Block (Zug #2)')
})

// D-50 test 7: a crossing on a rail path is protected while a train on that route is active.
it('ein Bahnübergang auf einem Gleisweg ist Verkehr, solange ein Zug darauf fährt', () => {
  const { w, x, y } = pair([800, 0], 20)
  const path = roadPath(w, x, y)!
  const cell = path[5]
  expect(w.demolish(w.at(cell.x, cell.z)!.id, 0)).toBe('ok')
  add(w.inventory, catalog.rail_crossing.cost)
  expect(w.place({ kind: 'rail_crossing', x: cell.x, z: cell.z, rotation: 0, left: false }, aim(cell.x, cell.z))).toBe('ok')
  expect(roadPath(w, x, y)).not.toBeNull()
  expect(addRoute(w, x.id, y.id, 'iron_plate', null)).toBe('ok')
  add(w.inventory, vehicleCost(1))
  expect(addVehicle(w, 1, 1)).toBe('ok')
  const v = w.vehicles[0]
  until(w, () => orderOf(w, v)?.status === 'transit', 3000)
  expect(w.demolish(w.at(cell.x, cell.z)!.id, 0)).toBe('traffic')
  // Without stock the train parks and waits: the crossing is free again.
  x.input.iron_plate = 0
  until(w, () => v.order === null && v.arrivalTick === null, 6000)
  expect(vehicleWait(w, v)).toBe('Wartet auf Ladung 0/400')
  expect(w.demolish(w.at(cell.x, cell.z)!.id, 0)).toBe('ok')
})

it('Ziel voll hält den Block; Platz am Ziel löst ihn; Abbruch gibt die Fracht zurück', () => {
  const { w, x, y } = pair([800, 0], 20)
  expect(addRoute(w, x.id, y.id, 'iron_plate', null)).toBe('ok')
  expect(addRoute(w, y.id, x.id, 'iron_plate', null)).toBe('ok')
  add(w.inventory, vehicleCost(1), 2)
  expect(addVehicle(w, 1, 1)).toBe('ok')
  expect(addVehicle(w, 2, 1)).toBe('ok')
  const [a, b] = w.vehicles
  w.step()
  expect(vehicleState(w, b)).toBe('Wartet auf freien Block (Zug #1)')
  // Fill the destination: the arriving train cannot unload and keeps the block.
  y.input.iron_plate = 2400
  until(w, () => orderOf(w, a)?.status === 'unloading', 6000)
  expect(vehicleState(w, a)).toBe('Entladen · Ziel voll')
  expect(vehicleState(w, b)).toBe('Wartet auf freien Block (Zug #1)')
  run(w, 300)
  expect(vehicleState(w, b)).toBe('Wartet auf freien Block (Zug #1)')
  // Room at the destination resolves it.
  y.input.iron_plate = 1600
  until(w, () => a.order === null && a.arrivalTick === null, 6000)
  expect(y.input.iron_plate).toBe(2000)
})

it('Abbruch während der Fahrt bringt die Fracht zurück, ohne Verlust und ohne gemeinsame Zellen', () => {
  const { w, x, y } = pair([800, 0], 20)
  expect(addRoute(w, x.id, y.id, 'iron_plate', null)).toBe('ok')
  expect(addRoute(w, y.id, x.id, 'iron_plate', null)).toBe('ok')
  add(w.inventory, vehicleCost(1), 2)
  expect(addVehicle(w, 1, 1)).toBe('ok')
  expect(addVehicle(w, 2, 1)).toBe('ok')
  const [a, b] = w.vehicles
  until(w, () => orderOf(w, a)?.status === 'transit', 4000)
  const aborted = a.order!
  expect(abortOrder(w, aborted)).toBe('ok')
  // The cargo goes back to the source in 2 pieces per 5 ticks; the order ends once it is all back.
  until(w, () => !w.orders.some((o) => o.id === aborted), 4000)
  expect(x.input.iron_plate).toBe(800)
  expect(goodsOnHand(w)).toBe(800)
  expect(sharedCells(w)).toEqual([])
  expect(vehicleState(w, b)).toMatch(/Wartet auf freien Block \(Zug #1\)|Wartet auf Ladung/)
})

it('Fahrplan: Abfahrt nur auf Takt-Ticks mit mindestens einem Stück, sonst Hinweis mit Sekunden', () => {
  const { w, x, y } = pair([5, 0], 20)
  expect(addRoute(w, x.id, y.id, 'iron_plate', null, 600)).toBe('ok')
  add(w.inventory, vehicleCost(1))
  expect(addVehicle(w, 1, 1)).toBe('ok')
  const v = w.vehicles[0]
  run(w, 1)
  expect(vehicleWait(w, v)).toBe('Nächste Abfahrt in ' + Math.ceil((600 - (w.tick % 600)) / 10) + ' s')
  until(w, () => v.order !== null, 1000)
  // The order leaves on a timetable tick and takes the 5 pieces that are free.
  expect(w.tick % 600).toBe(0)
  expect(total(orderOf(w, v)!.reservation)).toBe(5)
  expect(addRoute(w, x.id, y.id, 'iron_plate', 100, 600)).toBe('every')
  expect(addRoute(w, x.id, y.id, null, null, 30)).toBe('every')
  const r = w.routes[0]
  expect(setRoute(w, r.id, { wait: 100 }, false)).toBe('every')
})

it('Fahrplan gilt auch für LKW-Strecken', () => {
  const w = world()
  const a = place(w, 'freight_depot', 0, 63),
    b = place(w, 'freight_depot', 64, 120)
  lay(w, a, b, 'road')
  a.input = { iron_plate: 5, battery_cell: 20 }
  expect(addRoute(w, a.id, b.id, null, null, 600)).toBe('ok')
  add(w.inventory, truck.cost)
  expect(addVehicle(w, 1)).toBe('ok')
  const v = w.vehicles[0]
  run(w, 1)
  expect(vehicleWait(w, v)).toBe('Nächste Abfahrt in ' + Math.ceil((600 - (w.tick % 600)) / 10) + ' s')
  until(w, () => v.order !== null, 1000)
  expect(w.tick % 600).toBe(0)
})

it('Abriss eines Gleises unter einem fahrenden Zug: Verkehr. Danach wartet der Zug mit „Kein Gleisweg“', () => {
  const { w, x, y } = pair([800, 0], 20)
  expect(addRoute(w, x.id, y.id, 'iron_plate', null)).toBe('ok')
  add(w.inventory, vehicleCost(1))
  expect(addVehicle(w, 1, 1)).toBe('ok')
  const v = w.vehicles[0]
  until(w, () => orderOf(w, v)?.status === 'transit', 6000)
  const cell = roadPath(w, x, y)![5]
  const track = w.at(cell.x, cell.z)!
  expect(w.demolish(track.id, 0)).toBe('traffic')
  until(w, () => v.order === null && v.arrivalTick === null, 6000)
  const mid = roadPath(w, x, y)![5]
  expect(w.demolish(w.at(mid.x, mid.z)!.id, 0)).toBe('ok')
  expect(vehicleWait(w, v)).toBe('Kein Gleisweg')
})

it('zwei Aufträge an einem Bahnhof nutzen die zwei Ladeplätze im selben Takt', () => {
  const { w, x, y } = pair([1, 1], 20)
  x.input = { iron_plate: 1, iron_rod: 1, battery_cell: 20 }
  expect(dispatch(w, x.id, y.id, { iron_plate: 1 }, 100, null)).toBe('ok')
  expect(dispatch(w, x.id, y.id, { iron_rod: 1 }, 100, null)).toBe('ok')
  while (w.tick % 5 !== 4) w.step()
  w.step()
  const [first, second] = w.orders
  expect(first.status).toBe('transit')
  expect(second.status).toBe('transit')
})

it('ein Freiladeplatz-Depot bewegt je Takt nur ein Stück', () => {
  const w = world()
  const a = place(w, 'freight_depot', 0, 63),
    b = place(w, 'freight_depot', 64, 120)
  a.input = { iron_plate: 2, iron_rod: 2 }
  expect(dispatch(w, a.id, b.id, { iron_plate: 1 }, 100, null)).toBe('ok')
  expect(dispatch(w, a.id, b.id, { iron_rod: 1 }, 100, null)).toBe('ok')
  while (w.tick % 5 !== 4) w.step()
  w.step()
  const [first, second] = w.orders
  expect([first.status, second.status]).toEqual(['transit', 'loading'])
})

it('Spielstand mitten im Lauf: ein Zug lädt, einer wartet auf den Block, ein Fahrplan', () => {
  const { w, x, y } = pair([800, 800], 20)
  expect(addRoute(w, x.id, y.id, 'iron_plate', null, 600)).toBe('ok')
  expect(addRoute(w, y.id, x.id, 'iron_plate', null)).toBe('ok')
  add(w.inventory, vehicleCost(2), 2)
  expect(addVehicle(w, 1, 2)).toBe('ok')
  expect(addVehicle(w, 2, 2)).toBe('ok')
  until(w, () => w.vehicles[1].order !== null && vehicleState(w, w.vehicles[0]).startsWith('Wartet auf freien Block'), 2000)
  const restored = decode(encode(w, spawn))
  for (let i = 0; i < 3000; i++) {
    w.step()
    restored.world.step()
  }
  expect(JSON.parse(encode(restored.world, spawn))).toEqual(JSON.parse(encode(w, spawn)))
})

it('Ablehnungen: Waggonzahl, Takt und zwei aktive Züge auf gemeinsamen Zellen', () => {
  const { w, x, y } = pair([800, 800], 20)
  expect(addRoute(w, x.id, y.id, 'iron_plate', null)).toBe('ok')
  expect(addRoute(w, y.id, x.id, 'iron_plate', null)).toBe('ok')
  expect(addRoute(w, x.id, y.id, 'iron_plate', 100, 600)).toBe('every')
  expect(addRoute(w, x.id, y.id, null, null, 30)).toBe('every')
  add(w.inventory, vehicleCost(2), 2)
  expect(addVehicle(w, 1, 2)).toBe('ok')
  expect(addVehicle(w, 2, 2)).toBe('ok')
  // Two active trains on opposite routes that share the track cannot be restored.
  expect(dispatch(w, x.id, y.id, { iron_plate: 1 }, 100, w.routes[0].id)).toBe('ok')
  expect(dispatch(w, y.id, x.id, { iron_plate: 1 }, 100, w.routes[1].id)).toBe('ok')
  w.vehicles[0].order = w.orders[0].id
  w.vehicles[1].order = w.orders[1].id
  expect(() => decode(encode(w, spawn))).toThrow()
})

it('ein Bahnübergang auf einer Straße ist Verkehr, solange ein LKW darüberfährt', () => {
  const w = world()
  const a = place(w, 'freight_depot', 0, 63),
    b = place(w, 'freight_depot', 64, 120)
  lay(w, a, b, 'road')
  const cell = roadPath(w, a, b)![5]
  expect(w.demolish(w.at(cell.x, cell.z)!.id, 0)).toBe('ok')
  add(w.inventory, catalog.rail_crossing.cost)
  expect(w.place({ kind: 'rail_crossing', x: cell.x, z: cell.z, rotation: 0, left: false }, aim(cell.x, cell.z))).toBe('ok')
  expect(roadPath(w, a, b)).not.toBeNull()
  a.input = { iron_plate: 100, battery_cell: 10 }
  expect(addRoute(w, a.id, b.id, 'iron_plate', null)).toBe('ok')
  add(w.inventory, truck.cost)
  expect(addVehicle(w, 1)).toBe('ok')
  until(w, () => orderOf(w, w.vehicles[0])?.status === 'transit', 3000)
  expect(w.demolish(w.at(cell.x, cell.z)!.id, 0)).toBe('traffic')
})

// Calibration (D-50): two stations, one in each region, one track through the pass; a 2-wagon train with 800 pieces.
it('Kalibrierung: Schritte, Fahrzeit und Vollzyklus eines 2-Waggon-Zugs', () => {
  const { w, x, y } = pair([800, 0], 10)
  expect(addRoute(w, x.id, y.id, 'iron_plate', null)).toBe('ok')
  add(w.inventory, vehicleCost(2))
  expect(addVehicle(w, 1, 2)).toBe('ok')
  const v = w.vehicles[0]
  const n = steps(roadPath(w, x, y)!)
  until(w, () => v.order !== null)
  const start = w.tick
  until(w, () => v.order === null && v.arrivalTick === null, 20000)
  const cycle = w.tick - start
  // Measured: 94 steps (track 7/13 to 71/13 over the pass), 282 ticks one way, 4561 ticks for load, way out, unload and way back.
  expect({ steps: n, travel: n * 3, cycle }).toEqual({ steps: 94, travel: 282, cycle: 4561 })
})

;(process.env.IRON_FRONTIER_TRAIN_FIXTURE === '1' ? it : it.skip)('erzeugt den Zug-Spielstand (Schema 11)', () => {
  const text = readFileSync(join(saves, 'v10-090-truck-route.json'), 'utf8')
  const { world: w, pose } = decode(text)
  // Research through the rules: the cost waits in a storage, as in the truck save.
  const storage = place(w, 'storage', 0, 120)
  storage.input = { vehicle_chassis: 4, rail: 40, controller: 5 }
  expect(w.startResearch('rail_transport')).toBe('ok')
  until(w, () => w.researched.includes('rail_transport'), 5000)
  const x = station(w, 0, 63),
    y = station(w, 64, 120)
  lay(w, x, y, 'rail_track', true)
  x.input.battery_cell = 20
  x.input.steel_beam = (x.input.steel_beam ?? 0) + 800
  y.input.battery_cell = 20
  y.input.steel_beam = (y.input.steel_beam ?? 0) + 400
  add(w.inventory, vehicleCost(2))
  add(w.inventory, vehicleCost(1))
  // The save already holds the truck routes 1 and 2, so the train routes are the last two.
  expect(addRoute(w, x.id, y.id, 'steel_beam', null)).toBe('ok')
  const east = w.routes[w.routes.length - 1]
  expect(addVehicle(w, east.id, 2)).toBe('ok')
  expect(addRoute(w, y.id, x.id, 'steel_beam', null)).toBe('ok')
  const home = w.routes[w.routes.length - 1]
  expect(addVehicle(w, home.id, 1)).toBe('ok')
  const [first, second] = w.vehicles.filter((v) => v.wagons > 0)
  until(w, () => first.order !== null && vehicleState(w, second).startsWith('Wartet auf freien Block'), 6000)
  w.inventory = {}
  writeFileSync(join(saves, 'v11-100-rail-line.json'), encode(w, pose) + '\n')
})
