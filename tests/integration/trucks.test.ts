import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'
import { WIDTH } from '../../src/core/terrain'
import { add, catalog, limits, total, type Bag, type Kind, type Tech } from '../../src/data/catalog'
import { truck } from '../../src/data/vehicles'
import { techs } from '../../src/data/tech'
import { decode, encode } from '../../src/persistence/schema'
import { abortOrder, addRoute, addVehicle, dispatch, removeRoute, removeVehicle, setRoute, vehicleWait, vehicleState } from '../../src/simulation/freight'
import { SessionWorld } from '../../src/simulation/objectives'
import { anchor, roadPath, steps } from '../../src/simulation/roads'
import { errors, type Building, type Vehicle } from '../../src/simulation/world'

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
  w.researched = research('freight_vehicles')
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
// Road on the shortest free path between the two depot connections (BFS over the cells the rules allow).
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
// One route home → east with the given trucks; the source holds the goods and battery cells.
function line(goods: Bag, batteries: number, trucks = 1) {
  const w = world()
  const src = home(w),
    dst = east(w)
  connect(w, src, dst)
  src.input = { ...goods, battery_cell: batteries }
  add(w.inventory, truck.cost, trucks)
  expect(addRoute(w, src.id, dst.id, null, null)).toBe('ok')
  for (let i = 0; i < trucks; i++) expect(addVehicle(w, 1)).toBe('ok')
  return { w, src, dst }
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
// Like until, but the goods stay constant and the battery cells only fall on every tick.
function untilKept(w: SessionWorld, done: () => boolean, limit = 3000) {
  const goods = goodsOnHand(w)
  let cells = batteries(w)
  for (let i = 0; !done(); i++) {
    if (i >= limit) throw Error('Zeitlimit erreicht bei Tick ' + w.tick)
    w.step()
    expect(goodsOnHand(w)).toBe(goods)
    expect(batteries(w)).toBeLessThanOrEqual(cells)
    cells = batteries(w)
  }
}
const batteries = (w: SessionWorld) => w.sorted().reduce((n, b) => (b.kind === 'freight_depot' ? n + (b.input.battery_cell ?? 0) : n), 0)
// Trucks by state: loading or in transit by their order, and on the empty way back.
function states(w: SessionWorld) {
  const status = (v: Vehicle) => w.orders.find((o) => o.id === v.order)?.status
  return {
    loading: w.vehicles.some((v) => status(v) === 'loading'),
    transit: w.vehicles.some((v) => status(v) === 'transit'),
    empty: w.vehicles.some((v) => v.order === null && v.arrivalTick !== null),
  }
}
// Goods in depots and on orders (batteries are consumed, not goods): must never change.
function goodsOnHand(w: SessionWorld) {
  const stock: Bag = {}
  for (const b of w.sorted()) if (b.kind === 'freight_depot') add(stock, b.input)
  for (const o of w.orders) add(stock, o.cargo)
  delete stock.battery_cell
  return total(stock)
}

it('Strecke ohne Fahrweg, gesperrt und mit Filterkonflikt meldet die Ursache', () => {
  const w = world()
  const src = home(w),
    dst = east(w)
  add(w.inventory, truck.cost, 1)
  expect(addRoute(w, src.id, dst.id, null, null)).toBe('ok')
  expect(addVehicle(w, 1)).toBe('ok')
  const v = w.vehicles[0]
  expect(vehicleWait(w, v)).toBe('Kein Fahrweg')
  connect(w, src, dst)
  expect(setRoute(w, 1, { locked: true }, false)).toBe('ok')
  expect(vehicleWait(w, v)).toBe('Strecke gesperrt')
  expect(setRoute(w, 1, { locked: false }, false)).toBe('ok')
  expect(w.setDepot(dst, { item: 'steel_plate' })).toBe('ok')
  expect(setRoute(w, 1, { item: 'steel_beam' }, false)).toBe('ok')
  src.input = { steel_beam: 200 }
  expect(vehicleWait(w, v)).toBe('Ziel nimmt die Ware nicht an')
})

it('voll laden: ein LKW fährt mit 100 Stück, verbraucht Batteriezellen und fährt leer zurück', () => {
  const { w, src, dst } = line({ steel_beam: 150 }, 5)
  const path = roadPath(w, src, dst)!
  const need = Math.ceil(steps(path) / truck.stepsPerBattery)
  const v = w.vehicles[0]
  untilKept(w, () => w.orders.length === 1)
  const o = w.orders[0]
  const created = w.tick
  expect(o.reservation).toEqual({ steel_beam: 100 })
  expect(src.input.battery_cell).toBe(5 - need)
  expect(o.travel).toBe(steps(path) * truck.ticksPerStep)
  untilKept(w, () => o.status === 'transit')
  // 100 bay cycles of 5 ticks; the order leaves on the cycle that loads the last piece.
  expect(o.departureTick! - created).toBe(499)
  expect(o.cargo).toEqual({ steel_beam: 100 })
  untilKept(w, () => v.arrivalTick !== null)
  // The empty return takes as long as the way out.
  expect(v.arrivalTick! - v.departureTick!).toBe(steps(path) * truck.ticksPerStep)
  untilKept(w, () => v.order === null && v.arrivalTick === null)
  // Battery cells are the truck's fuel, not freight: only the 50 pieces are free.
  expect(vehicleState(w, v)).toBe('Wartet auf Ladung 50/100')
  expect(src.input).toMatchObject({ steel_beam: 50, battery_cell: 5 - need })
  expect(dst.input).toEqual({ steel_beam: 100 })
  expect(goodsOnHand(w)).toBe(150)
  expect(batteries(w)).toBe(5 - need)
})

it('Wartezeit 10 s: der LKW fährt nach 100 Ticken mit dem, was frei ist', () => {
  const { w } = line({ steel_beam: 30 }, 1)
  expect(setRoute(w, 1, { wait: 100 }, false)).toBe('ok')
  until(w, () => w.orders.length === 1)
  expect(w.tick).toBe(100)
  expect(w.orders[0].reservation).toEqual({ steel_beam: 30 })
})

it('ein Lastwagen ohne Strecke-Ware lässt Batteriezellen im Depot; Abbruch gibt sie nicht zurück', () => {
  const { w, src, dst } = line({ steel_beam: 100 }, 3)
  const need = Math.ceil(steps(roadPath(w, src, dst)!) / truck.stepsPerBattery)
  until(w, () => w.orders.length === 1)
  expect(src.input.battery_cell).toBe(3 - need)
  expect(w.orders[0].reservation).toEqual({ steel_beam: 100 })
  expect(abortOrder(w, 1)).toBe('ok')
  until(w, () => w.orders.length === 0)
  expect(src.input.battery_cell).toBe(3 - need)
})

it('Auftragslimit: der LKW wartet mit der Ursache statt eine Buchung zu erzwingen', () => {
  const { w, src, dst } = line({ steel_beam: 1000 }, 5)
  for (let i = 0; i < limits.orders; i++) expect(dispatch(w, src.id, dst.id, { steel_beam: 1 }, 100)).toBe('ok')
  const v = w.vehicles[0]
  expect(vehicleWait(w, v)).toBe(errors.backlog)
  expect(() => run(w, 10)).not.toThrow()
  expect(v.order).toBeNull()
  expect(w.orders).toHaveLength(limits.orders)
})

it('ohne Batteriezellen wartet der LKW, bis welche im Depot liegen', () => {
  const { w, src } = line({ steel_beam: 150 }, 0)
  run(w, 10)
  expect(w.orders).toHaveLength(0)
  expect(vehicleState(w, w.vehicles[0])).toBe('Keine Batteriezellen im Depot')
  src.input.battery_cell = 1
  until(w, () => w.orders.length === 1)
})

it('zwei LKW einer Strecke laden nacheinander am Ladeplatz und liefern beide', () => {
  const { w, dst } = line({ steel_beam: 200 }, 10, 2)
  until(w, () => w.orders.length === 2)
  expect(w.vehicles.map((v) => v.order)).toEqual([1, 2])
  until(w, () => w.orders[0].status === 'transit')
  expect(w.orders[1].cargo).toEqual({})
  until(w, () => w.orders.length === 0)
  expect(dst.input).toEqual({ steel_beam: 200 })
  expect(goodsOnHand(w)).toBe(200)
})

it('volles Ziel hält den Auftrag an, bis Platz frei wird', () => {
  const { w, dst } = line({ steel_beam: 100 }, 2)
  const v = w.vehicles[0]
  until(w, () => w.orders[0]?.status === 'transit')
  dst.input = { steel_plate: 1200 }
  until(w, () => w.orders[0]?.status === 'unloading')
  run(w, 5)
  expect(vehicleState(w, v)).toBe('Entladen · Ziel voll')
  dst.input.steel_plate = 1100
  until(w, () => w.orders.length === 0)
  expect(dst.input).toEqual({ steel_plate: 1100, steel_beam: 100 })
  expect(vehicleState(w, v)).toMatch(/^Leerfahrt/)
  // 1100 pieces put in by the test plus the 100 delivered.
  expect(goodsOnHand(w)).toBe(1200)
})

it('Abbruch in der Fahrt kehrt um, stellt die Ware her, danach wartet der LKW ohne Batterie', () => {
  const { w, src } = line({ steel_beam: 100 }, 1)
  const v = w.vehicles[0]
  until(w, () => w.orders[0]?.status === 'transit')
  expect(abortOrder(w, 1)).toBe('ok')
  expect(w.orders[0].status).toBe('returning')
  until(w, () => w.orders.length === 0)
  expect(src.input).toEqual({ steel_beam: 100 })
  expect(v.order).toBeNull()
  expect(vehicleState(w, v)).toBe('Keine Batteriezellen im Depot')
  expect(goodsOnHand(w)).toBe(100)
})

it('Abbruch beim Beladen ohne Ware gibt den LKW sofort frei', () => {
  const { w } = line({ steel_beam: 100 }, 2)
  until(w, () => w.orders.length === 1)
  expect(abortOrder(w, 1)).toBe('ok')
  expect(w.orders).toHaveLength(0)
  expect(w.vehicles[0].order).toBeNull()
  expect(w.vehicles[0].since).toBe(w.tick)
})

it('Fahrweg unter einem fahrenden LKW bleibt; danach ist er abreißbar und die Strecke gesperrt', () => {
  const { w, src, dst } = line({ steel_beam: 100 }, 2)
  const v = w.vehicles[0]
  until(w, () => w.orders[0]?.status === 'transit')
  const mid = roadPath(w, src, dst)![5]
  expect(w.demolitionQuote(w.at(mid.x, mid.z)!.id, 0)).toMatchObject({ result: 'traffic' })
  until(w, () => v.order === null && v.arrivalTick === null)
  expect(w.demolish(w.at(mid.x, mid.z)!.id, 0)).toBe('ok')
  expect(vehicleWait(w, v)).toBe('Kein Fahrweg')
})

it('Abriss, Entfernen und Anlegen: Depot mit Strecke, Strecke mit LKW, LKW unterwegs, Kosten und Flottengrenze', () => {
  const { w, src } = line({ steel_beam: 100 }, 2)
  expect(w.demolish(src.id, 0)).toBe('orders')
  expect(removeRoute(w, 1)).toBe('assigned')
  until(w, () => w.orders.length === 1)
  expect(removeVehicle(w, 1)).toBe('vehicle')
  until(w, () => w.orders.length === 0 && w.vehicles[0].order === null && w.vehicles[0].arrivalTick === null, 5000)
  expect(removeVehicle(w, 1)).toBe('ok')
  expect(w.inventory).toMatchObject(truck.cost)
  expect(removeRoute(w, 1)).toBe('ok')
  const bare = new SessionWorld()
  bare.researched = research('freight_vehicles')
  const h = home(bare),
    e = east(bare)
  bare.inventory = {}
  expect(addRoute(bare, h.id, e.id, null, null)).toBe('ok')
  expect(addVehicle(bare, 1)).toBe('cost')
  add(bare.inventory, truck.cost, limits.vehicles + 1)
  for (let i = 0; i < limits.vehicles; i++) expect(addVehicle(bare, 1)).toBe('ok')
  expect(addVehicle(bare, 1)).toBe('fleet')
})

it('speichert Fahrt, Beladen und Leerfahrt, lädt und rechnet gleich weiter', () => {
  const { w } = line({ steel_beam: 1000 }, 30, 3)
  until(w, () => Object.values(states(w)).every(Boolean), 6000)
  const pose = { x: 0.5, y: 0, z: 0.5, yaw: 0, pitch: 0 }
  const text = encode(w, pose)
  const restored = decode(text)
  for (let i = 0; i < 3000; i++) {
    w.step()
    restored.world.step()
  }
  expect(JSON.parse(encode(restored.world, restored.pose))).toEqual(JSON.parse(encode(w, pose)))
})

it('lehnt fehlerhafte LKW- und Streckenstände ab', () => {
  const { w } = line({ steel_beam: 1000 }, 30, 3)
  until(w, () => w.vehicles.some((v) => v.order === null && v.arrivalTick !== null), 6000)
  type Saved = { freight: { routes: { wait: number | null; source: number; destination: number }[]; orders: { id: number }[]; vehicles: { id: number; route: number; order: number | null; arrivalTick: number | null }[]; nextVehicleId: number } }
  const text = encode(w, { x: 0.5, y: 0, z: 0.5, yaw: 0, pitch: 0 })
  const broken = (change: (f: Saved['freight']) => void) => {
    const o: Saved = JSON.parse(text)
    change(o.freight)
    return JSON.stringify(o)
  }
  const busy = (f: Saved['freight']) => f.vehicles.find((v) => v.order !== null)!
  for (const change of [
    (f: Saved['freight']) => (f.vehicles[0].route = 99),
    (f: Saved['freight']) => (f.vehicles = []),
    (f: Saved['freight']) => {
      f.vehicles.push({ ...busy(f), id: 99 })
      f.nextVehicleId = 100
    },
    (f: Saved['freight']) => {
      const empty = f.vehicles.find((v) => v.order === null && v.arrivalTick !== null)!
      empty.order = f.orders[0].id
    },
    (f: Saved['freight']) => (f.routes[0].wait = 5),
    (f: Saved['freight']) => (f.routes[0].destination = f.routes[0].source),
  ])
    expect(() => decode(broken(change))).toThrow()
})

it('Kalibrierung: Schritte, Fahrzeit und Zyklus eines LKW über 100 Stück Hin- und Rückfahrt', () => {
  // Both depots sit at the pass (z 28–34): the road crosses the ridge there.
  const w = world()
  const src = place(w, 'freight_depot', 30, 50, 28, 35),
    dst = place(w, 'freight_depot', 75, 95, 28, 35)
  const path = connect(w, src, dst)
  expect(path.some((c) => c.x >= 57 && c.x <= 70 && c.z >= 28 && c.z <= 34)).toBe(true)
  src.input = { steel_beam: 100, battery_cell: 1 }
  add(w.inventory, truck.cost)
  expect(addRoute(w, src.id, dst.id, null, null)).toBe('ok')
  expect(addVehicle(w, 1)).toBe('ok')
  until(w, () => w.orders.length === 1)
  const start = w.tick
  until(w, () => w.orders.length === 0 && w.vehicles[0].arrivalTick === null && w.vehicles[0].order === null)
  // Measured: 47 steps, 235 ticks one way, 1464 ticks for load, way out, unload and way back.
  expect({ steps: steps(path), travel: steps(path) * truck.ticksPerStep, cycle: w.tick - start }).toEqual({ steps: 47, travel: 235, cycle: 1464 })
})
;(process.env.IRON_FRONTIER_TRUCK_FIXTURE === '1' ? it : it.skip)('erzeugt den LKW-Spielstand (Schema 10)', () => {
  const text = readFileSync(join(saves, 'v9-080-freight-transit.json'), 'utf8')
  const { world: w, pose } = decode(text)
  // Research through the rules: the cost waits in a storage, as in the depot save.
  const storage = place(w, 'storage', 0, 120)
  storage.input = { freight_container: 10, electric_motor: 20, pcb: 10 }
  expect(w.startResearch('freight_vehicles')).toBe('ok')
  until(w, () => w.researched.includes('freight_vehicles'), 5000)
  const src = w.sorted().find((b) => b.kind === 'freight_depot' && b.x < 64)!,
    dst = w.sorted().find((b) => b.kind === 'freight_depot' && b.x >= 64)!
  connect(w, src, dst)
  // Enough goods and cells for every truck to load and come back.
  src.input.battery_cell = 30
  src.input.steel_beam = (src.input.steel_beam ?? 0) + 300
  dst.input.battery_cell = 4
  add(w.inventory, truck.cost, 3)
  expect(addRoute(w, src.id, dst.id, null, null)).toBe('ok')
  expect(addVehicle(w, 1)).toBe('ok')
  expect(addVehicle(w, 1)).toBe('ok')
  expect(addRoute(w, dst.id, src.id, null, null)).toBe('ok')
  expect(addVehicle(w, 2)).toBe('ok')
  until(w, () => Object.values(states(w)).every(Boolean), 6000)
  // The save is capped at 500 items: the player's inventory is emptied first, as in the review saves.
  w.inventory = {}
  writeFileSync(join(saves, 'v10-090-truck-route.json'), encode(w, pose) + '\n')
})
