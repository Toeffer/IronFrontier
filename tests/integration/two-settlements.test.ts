import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'
import { spawn, WIDTH } from '../../src/core/terrain'
import { add, type Item, type Kind } from '../../src/data/catalog'
import { implemented } from '../../src/data/tech'
import { truck } from '../../src/data/vehicles'
import { decode, encode } from '../../src/persistence/schema'
import { addRoute, addVehicle } from '../../src/simulation/freight'
import { SessionWorld } from '../../src/simulation/objectives'
import { regionOverview } from '../../src/simulation/planet'
import { regionalPlan, setRegionalOrder } from '../../src/simulation/regional'
import { regionIds, regions } from '../../src/data/regions'
import { anchor } from '../../src/simulation/roads'
import { assignSettlementRoute, settlementAllowance } from '../../src/simulation/settlement'
import { accepts, directions, outPorts, type Building, type Result } from '../../src/simulation/world'

const aim = (x: number, z: number) => ({ x, z, range: 5, px: x * 4 - 2, pz: z * 4 - 2 })

// Every implemented tech, so both regions, their hubs and the consumer goods are open (D-64).
function world() {
  const w = new SessionWorld()
  w.researched = [...implemented]
  w.guide.enabled = false
  w.inventory = {
    iron_plate: 200, iron_rod: 200, copper_wire: 200, concrete: 200, steel_beam: 200, steel_plate: 200,
    frame: 100, cable: 100, electric_motor: 50, controller: 50, construction_kit: 300, plastic: 50,
  }
  return w
}
function place(w: SessionWorld, kind: Kind, x: number, z: number, rotation = 0): Building {
  expect(w.place({ kind, x, z, rotation, left: false }, aim(x, z))).toBe('ok')
  return w.at(x, z)!
}
// The first cell in the window where a placement of kind gives the wanted check result (no side effect).
function cellWhere(w: SessionWorld, kind: Kind, want: Result, x0: number, x1: number, z0: number, z1: number) {
  for (let z = z0; z < z1; z++)
    for (let x = x0; x < x1; x++)
      if (w.check({ kind, x, z, rotation: 0, left: false }, aim(x, z)) === want) return { x, z }
  throw new Error(kind + ' has no cell with ' + want)
}
// Places a building of kind on the first free cell of the 5 × 5 area of the pole.
function inArea(w: SessionWorld, pole: Building, kind: Kind, rotation = 0): Building {
  for (let dz = -2; dz <= 2; dz++)
    for (let dx = -2; dx <= 2; dx++) {
      const x = pole.x + dx,
        z = pole.z + dz
      if (w.place({ kind, x, z, rotation, left: false }, aim(x, z)) === 'ok') return w.at(x, z)!
    }
  throw new Error(kind + ' has no free cell in the area of ' + pole.id)
}
// A pole with a coal generator, a hub and one housing module in its area, inside the given window.
function camp(w: SessionWorld, window: [number, number, number, number]) {
  const { x, z } = cellWhere(w, 'power_pole', 'ok', ...window)
  const pole = place(w, 'power_pole', x, z)
  const gen = inArea(w, pole, 'coal_generator')
  inArea(w, pole, 'housing_module')
  const hub = inArea(w, pole, 'supply_hub')
  return { gen, hub }
}
const eastWindow: [number, number, number, number] = [66, 110, 2, 60]
const northWindow: [number, number, number, number] = [8, 86, 74, 86]

// One step of the stocked run: hubs refilled each minute, generators refuelled every tick.
function run(w: SessionWorld, ticks: number) {
  for (let t = 0; t < ticks; t++) {
    if (t % 600 === 0)
      for (const b of w.buildings.values())
        if (b.kind === 'supply_hub') {
          b.input.food = 400
          b.input.consumer_goods = 400
          b.fluid = { potable_water: 200000 }
        }
    for (const b of w.buildings.values()) if (b.kind === 'coal_generator') b.input.coal = 30
    w.step()
  }
}
const settlementOf = (w: SessionWorld, region: 'east' | 'north') => w.settlements.find((s) => s.region === region)!

it('eine Nordsiedlung entsteht mit Hub und Wohnmodul; beide Siedlungen versorgen sich über 12 000 Ticks voll', { timeout: 120000 }, () => {
  const w = world()
  const east = camp(w, eastWindow)
  expect(w.settlements.map((s) => s.region)).toEqual(['east'])
  const north = camp(w, northWindow)
  expect(w.settlements.map((s) => s.region)).toEqual(['east', 'north'])
  expect(settlementOf(w, 'north').hub).toBe(north.hub.id)
  expect(settlementOf(w, 'east').hub).toBe(east.hub.id)
  run(w, 12000)
  for (const region of ['east', 'north'] as const)
    expect(settlementOf(w, region).last, region).toEqual({ food: 100, potable_water: 100, consumer_goods: 100, power: 100 })
})

it('die Ostsiedlung bleibt unabhängig von der Nordsiedlung: gleiche Zahlen wie ein Lauf ohne Norden', { timeout: 120000 }, () => {
  const both = world()
  camp(both, eastWindow)
  camp(both, northWindow)
  run(both, 12000)
  const alone = world()
  camp(alone, eastWindow)
  run(alone, 12000)
  expect(JSON.parse(JSON.stringify(settlementOf(both, 'east')))).toEqual(JSON.parse(JSON.stringify(settlementOf(alone, 'east'))))
})

it('Speichern mitten im Lauf: nach weiteren 600 Ticks dieselbe Ausgabe wie der Lauf ohne Unterbrechung', { timeout: 120000 }, () => {
  const w = world()
  camp(w, eastWindow)
  camp(w, northWindow)
  run(w, 6000)
  w.inventory = {}
  const copy = decode(encode(w, spawn)).world
  run(w, 600)
  run(copy, 600)
  expect(JSON.parse(encode(copy, spawn))).toEqual(JSON.parse(encode(w, spawn)))
})

it('ohne Interregionalen Austausch steht der Versorgungshub nur in der Ostregion', () => {
  const w = world()
  w.researched = w.researched.filter((t) => t !== 'interregional_exchange')
  const north = cellWhere(w, 'supply_hub', 'region', ...northWindow)
  expect(w.check({ kind: 'supply_hub', ...north, rotation: 0, left: false }, aim(north.x, north.z))).toBe('region')
})

type Cell = { x: number; z: number }
const next = (cell: Cell, dir: number) => ({ x: cell.x + directions[dir][0], z: cell.z + directions[dir][1] })
function free(w: SessionWorld, kind: Kind, x: number, z: number, rotation = 0) {
  return ['ok', 'cost'].includes(w.check({ kind, x, z, rotation, left: false }, aim(x, z)))
}
function freeRoad(w: SessionWorld, start: Cell, end: Cell) {
  const key = ({ x, z }: Cell) => z * WIDTH + x
  const queue = [start]
  const previous = new Map<number, Cell | null>([[key(start), null]])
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
      if (!previous.has(key(n)) && free(w, 'road', n.x, n.z)) {
        previous.set(key(n), cell)
        queue.push(n)
      }
    }
  }
  throw new Error('Kein freier Weg für road')
}
// A freight depot whose output runs on two belts into the hub's back edge (D-59), searched as in settlement-chain.test.ts.
function depot(w: SessionWorld, hub: Building, item: Item) {
  const back = (hub.rotation + 2) % 4,
    into = (back + 2) % 4,
    [bx, bz] = directions[back]
  for (let x = hub.x - 1; x < hub.x + 4; x++)
    for (let z = hub.z - 1; z < hub.z + 4; z++) {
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
          const out = place(w, 'freight_depot', ox, oz, into)
          place(w, 'belt', b2.x, b2.z, into)
          place(w, 'belt', b1.x, b1.z, into)
          expect(w.setOutlet(out, item)).toBe('ok')
          return out
        }
    }
  throw new Error('no room for a depot at the hub')
}

// The home region sends food over both passes. Water and consumer goods are initially buffered at each hub.
// Once the run starts there is no refilling, no resource injection and no clock outside step().
function regionalNetwork() {
  const w = world()
  add(w.inventory, { concrete: 600, infrastructure_module: 1 })
  for (const [px, pz, sx, sz] of [[76, 28, 50, 30], [27, 76, 30, 48]]) {
    const pole = place(w, 'power_pole', px, pz)
    const gen = inArea(w, pole, 'coal_generator')
    gen.input.coal = 1
    const fuel = place(w, 'storage', gen.x, gen.z - 1)
    fuel.input.coal = 120
    expect(w.setOutlet(fuel, 'coal')).toBe('ok')
    const hub = inArea(w, pole, 'supply_hub', 2)
    hub.input = { food: 6, consumer_goods: 40 }
    hub.fluid = { potable_water: 200000 }
    const dst = depot(w, hub, 'food')
    inArea(w, pole, 'housing_module')
    const src = place(w, 'freight_depot', sx, sz)
    for (const cell of freeRoad(w, anchor(src), anchor(dst))) place(w, 'road', cell.x, cell.z)
    src.input = { food: 200, battery_cell: 30 }
    add(w.inventory, truck.cost)
    expect(addRoute(w, src.id, dst.id, 'food', null)).toBe('ok')
    const route = w.routes[w.routes.length - 1]
    expect(addVehicle(w, route.id)).toBe('ok')
    if (pz < 64) expect(assignSettlementRoute(w, w.settlements[0], 'food', route.id)).toBe(true)
    else expect(setRegionalOrder(w, route.id, 12)).toBe('ok')
  }
  w.inventory = {}
  return w
}

const regionalFile = new URL('../fixtures/saves/v21-210-three-regions.json', import.meta.url)
it.skipIf(!process.env.IRON_FRONTIER_NETWORK_FIXTURE)('erzeugt drei Regionen mit zwei laufenden Fahrten', () => {
  const w = regionalNetwork()
  for (let t = 0; t < 690; t++) w.step()
  expect(w.orders.map((o) => o.status)).toEqual(['transit', 'transit'])
  writeFileSync(regionalFile, encode(w, spawn) + '\n', { flag: 'wx' })
})

it('drei Regionen, zwei reale Lieferwege, 20 volle Minuten und identischer Zustand trotz Kartenwechsel und Laden', { timeout: 90000 }, () => {
  const reference = regionalNetwork()
  let active = decode(encode(reference, spawn)).world
  const full = { food: 100, potable_water: 100, consumer_goods: 100, power: 100 }
  for (let t = 1; t <= 12000; t++) {
    reference.step()
    active.step()
    if (t % 50 === 0) {
      for (const region of regionIds) regionOverview(active, region)
      regionalPlan(active)
    }
    if (t === 690) expect(encode(reference, spawn)).toBe(readFileSync(regionalFile, 'utf8').trim())
    if ([690, 4730, 9560].includes(t)) {
      const region = regionIds[t === 690 ? 1 : t === 4730 ? 2 : 0]
      const arrival = regions[region].arrival
      const pose = { ...spawn, x: arrival.x * 4 + 2, z: arrival.z * 4 + 2 }
      active = decode(encode(active, pose)).world
    }
    if (t % 600 === 0)
      for (const s of active.settlements) expect(s.last, s.region + ' · Minute ' + t / 600).toEqual(full)
  }
  expect(active.settlements.map((s) => s.population)).toEqual([70, 70])
  const routes = regionalPlan(active)
  expect(routes.map((r) => [r.from, r.to])).toEqual([['home', 'east'], ['home', 'north']])
  for (const r of routes) expect(r.quota.delivered).toBeGreaterThan(0)
  expect(JSON.parse(encode(active, spawn))).toEqual(JSON.parse(encode(reference, spawn)))
})

// Run with IRON_FRONTIER_TWO_SETTLEMENTS_FIXTURE=1; the file is then kept unchanged.
// East settlement with hub and housing module; north settlement with hub, housing module and a food route from a north depot.
// The east settlement has no route, so its food line is missing (D-64).
it.skipIf(!process.env.IRON_FRONTIER_TWO_SETTLEMENTS_FIXTURE)('erzeugt tests/fixtures/saves/v20-190-two-settlements.json', { timeout: 60000 }, () => {
  const w = world()
  camp(w, eastWindow)
  const { x: px, z: pz } = cellWhere(w, 'power_pole', 'ok', ...northWindow)
  const pole = place(w, 'power_pole', px, pz)
  inArea(w, pole, 'coal_generator').input.coal = 30
  const northHub = inArea(w, pole, 'supply_hub', 2)
  const dst = depot(w, northHub, 'food')
  inArea(w, pole, 'housing_module')
  const { x, z } = cellWhere(w, 'freight_depot', 'ok', 8, 40, 74, 86)
  const src = place(w, 'freight_depot', x, z)
  for (const cell of freeRoad(w, anchor(src), anchor(dst))) place(w, 'road', cell.x, cell.z)
  src.input = { food: 40, battery_cell: 5 }
  add(w.inventory, truck.cost)
  expect(addRoute(w, src.id, dst.id, 'food', null)).toBe('ok')
  const route = w.routes[w.routes.length - 1]
  expect(addVehicle(w, route.id)).toBe('ok')
  expect(assignSettlementRoute(w, w.settlements[1]!, 'food', route.id)).toBe(true)
  w.inventory = {}
  writeFileSync(join(dirname(fileURLToPath(import.meta.url)), '../fixtures/saves/v20-190-two-settlements.json'), encode(w, spawn) + '\n')
})

it('eine neu verbundene Strecke bedient genau eine Siedlung und wechselt erst nach erfolgreicher Prüfung', () => {
  const text = readFileSync(new URL('../fixtures/saves/v20-190-two-settlements.json', import.meta.url), 'utf8')
  const { world: w, pose } = decode(text)
  const [east, north] = w.settlements
  const route = w.routes[0]
  east.routes = { food: route.id }
  expect(() => decode(encode(w, pose))).toThrow('Siedlungsrouten')
  delete north.routes
  expect(settlementAllowance(w, route, false)).toBe(0)
  expect(assignSettlementRoute(w, north, 'consumer_goods', route.id)).toBe(false)
  expect(east.routes.food).toBe(route.id)
  expect(assignSettlementRoute(w, north, 'food', route.id)).toBe(true)
  expect(east.routes.food).toBeUndefined()
  expect(settlementAllowance(w, route, false)).toBe(20)
  expect(decode(encode(w, pose)).world.settlements[1].routes).toEqual({ food: route.id })
})

// The saved two-settlement state loads, round-trips and runs the same twice (schema 20).
it('liest den Zweisiedlungsstand (Schema 20) und läuft 600 Ticks gleich', { timeout: 60000 }, () => {
  const text = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../fixtures/saves/v20-190-two-settlements.json'), 'utf8')
  const { world, pose } = decode(text)
  expect(world.settlements.map((s) => s.region)).toEqual(['east', 'north'])
  expect(world.settlements[1]!.routes).toEqual({ food: world.routes[0]!.id })
  expect(world.settlements[0]!.routes).toBeUndefined()
  expect(JSON.parse(encode(world, pose))).toEqual({ ...JSON.parse(text), schemaVersion: 21, contentVersion: 20 })
  const run = () => {
    const { world, pose } = decode(text)
    for (let i = 0; i < 600; i++) world.step()
    return encode(world, pose)
  }
  expect(run()).toBe(run())
})
