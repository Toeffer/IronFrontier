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
import { changeGridLink, installGridLink } from '../../src/simulation/grid-links'
import { SessionWorld } from '../../src/simulation/objectives'
import { regionOverview } from '../../src/simulation/planet'
import { regionalPlan, setRegionalOrder } from '../../src/simulation/regional'
import { regionIds, regions } from '../../src/data/regions'
import { anchor } from '../../src/simulation/roads'
import { assignSettlementRoute, missingSettlementRoutes, settlementAllowance, supplyForecast } from '../../src/simulation/settlement'
import { accepts, directions, outPorts, type Building, type Result } from '../../src/simulation/world'

const aim = (x: number, z: number) => ({ x, z, range: 5, px: x * 4 - 2, pz: z * 4 - 2 })

// Every implemented tech, so both regions, their hubs and the consumer goods are open (D-64).
function world(industrial = false) {
  const w = industrial ? new SessionWorld(true, 'industrial') : new SessionWorld()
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
  w.researched = w.researched.filter((t) => t !== 'interregional_exchange' && t !== 'planetary_grid' && t !== 'planetary_coordination')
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
// D-81 D: industrial (25/24) builds the same layout and ties generator, hub and housing to the pole by cable.
function regionalNetwork(packed = false, industrial = false) {
  const w = world(industrial)
  if (!packed) w.researched = w.researched.filter((t) => t !== 'planetary_grid' && t !== 'planetary_coordination')
  const item = packed ? 'regional_supply_kit' : 'food'
  add(w.inventory, { concrete: 600, infrastructure_module: packed ? 2 : 1 })
  for (const [px, pz, sx, sz] of [[76, 28, 50, 30], [27, 76, 30, 48]]) {
    const pole = place(w, 'power_pole', px, pz)
    const gen = inArea(w, pole, 'coal_generator')
    const fuel = place(w, 'storage', gen.x, gen.z - 1)
    if (!packed || pz < 64) {
      gen.input.coal = 1
      fuel.input.coal = 120
    }
    expect(w.setOutlet(fuel, 'coal')).toBe('ok')
    const hub = inArea(w, pole, 'supply_hub', 2)
    hub.input = packed ? { food: 5, consumer_goods: 2 } : { food: 6, consumer_goods: 40 }
    hub.fluid = { potable_water: 200000 }
    const dst = depot(w, hub, item)
    const housing = inArea(w, pole, 'housing_module')
    if (industrial)
      for (const b of pz < 64 ? [gen, hub, housing] : [hub, housing]) {
        add(w.inventory, { copper_wire: w.wireCost(pole.id, b.id) })
        expect(w.connect(pole.id, b.id, 1)).toBe('ok')
      }
    const src = place(w, 'freight_depot', sx, sz)
    for (const cell of freeRoad(w, anchor(src), anchor(dst))) place(w, 'road', cell.x, cell.z)
    src.input = { [item]: packed ? 20 : 200, battery_cell: 30 }
    add(w.inventory, truck.cost)
    expect(addRoute(w, src.id, dst.id, item, null)).toBe('ok')
    const route = w.routes[w.routes.length - 1]
    expect(addVehicle(w, route.id)).toBe('ok')
    if (packed) expect(setRegionalOrder(w, route.id, 4)).toBe('ok')
    else if (pz < 64) expect(assignSettlementRoute(w, w.settlements[0], 'food', route.id)).toBe(true)
    else expect(setRegionalOrder(w, route.id, 12)).toBe('ok')
  }
  if (packed) {
    w.inventory = { grid_module: 2, cable: 7 }
    expect(installGridLink(w, 1, 45)).toBe('ok')
  }
  w.inventory = {}
  return w
}

const kitFile = new URL('../fixtures/saves/v22-230-supply-kits.json', import.meta.url)
it.skipIf(!process.env.IRON_FRONTIER_KITS_FIXTURE)('erzeugt zwei Paketstrecken am Verbund', () => {
  const w = regionalNetwork(true)
  while (w.tick < 690) w.step()
  expect(w.orders.map((o) => o.status)).toEqual(['transit', 'transit'])
  writeFileSync(kitFile, encode(w, spawn) + '\n', { flag: 'wx' })
})

it('Paketprognose und echte Lieferungen für 20 Minuten mit Wachstum, Überlandstrom und Laden unterwegs', { timeout: 60000 }, () => {
  let w = regionalNetwork(true)
  const before = encode(w, spawn)
  for (const s of w.settlements) {
    expect(supplyForecast(w, s.region)).toMatchObject({ population: 20, people: 70, kits: 18, food: 87, goods: 35, water: 0 })
    expect(missingSettlementRoutes(w, s)).toEqual([])
  }
  expect(encode(w, spawn)).toBe(before)
  while (w.tick < 12000) {
    w.step()
    if (w.tick === 690) {
      const raw = readFileSync(kitFile, 'utf8')
      expect(JSON.parse(encode(w, spawn))).toEqual({ ...JSON.parse(raw), schemaVersion: 23 })
      w = decode(raw).world
    }
    if (w.tick % 600 === 0)
      for (const s of w.settlements) expect(s.last).toEqual({ power: 100, food: 100, potable_water: 100, consumer_goods: 100 })
  }
  expect(w.linkFlow.get(1)).toBe(2)
  for (const s of w.settlements) {
    expect(s.full).toBe(20)
    const hub = w.buildings.get(s.hub!)!
    expect(hub.input).toEqual({ food: 13, consumer_goods: 5 })
    expect(hub.fluid?.potable_water).toBe(15000)
  }
})

// Use the completed campaign milestones on the three-region test layout.
// The 20 planetary minutes themselves run without commands, new stock or time skips.
function planetaryRun() {
  const { world: prior } = decode(readFileSync(new URL('../fixtures/saves/v18-180-settlement-goal.json', import.meta.url), 'utf8'))
  while (prior.tick < 18600) prior.step()
  expect(prior.settlements[0].goal?.minutes).toBe(10)
  const w = regionalNetwork(true)
  w.tick = prior.tick
  w.delivered = prior.delivered
  w.completedPhases = prior.completedPhases
  w.motorTest = prior.motorTest
  w.chemistry = prior.chemistry
  w.electronics = prior.electronics
  w.energy = prior.energy
  w.settlements[0].goal = prior.settlements[0].goal
  for (const r of w.routes) {
    r.created = w.tick
    r.logMinute = w.tick / 600
  }
  for (const v of w.vehicles) v.since = w.tick
  for (let t = 0; t < 11900; t++) w.step()
  expect(w.planetaryGoal?.minutes).toBe(19)
  expect(Object.keys(w.planetaryGoal?.last ?? {})).toHaveLength(3)
  expect(w.settlements.map((s) => s.full)).toEqual([19, 19])
  return w
}

const goalFile = new URL('../fixtures/saves/v23-240-planetary-goal.json', import.meta.url)
it.skipIf(!process.env.IRON_FRONTIER_PLANET_FIXTURE)('erzeugt den S23-Stand vor dem planetaren Abschluss', () => {
  const text = encode(planetaryRun(), spawn)
  expect(decode(text).world.planetaryGoal?.minutes).toBe(19)
  writeFileSync(goalFile, text + '\n', { flag: 'wx' })
})

it('schließt den Planetaren Auftrag mit realer Fracht und Überlandstrom nach genau 12000 Ticks ab', { timeout: 90000 }, () => {
  const w = planetaryRun()
  const raw = readFileSync(goalFile, 'utf8')
  expect(JSON.parse(encode(w, spawn))).toEqual(JSON.parse(raw))
  const resumed = decode(raw).world
  for (let t = 0; t < 100; t++) {
    expect(w.planetaryGoal?.minutes).toBe(19)
    resumed.step()
    w.step()
  }
  expect(w.planetaryGoal).toEqual({ minutes: 20, completedAt: 51, last: { homeEast: 37, homeNorth: 37, eastNorth: 51 } })
  expect(w.settlements.map((s) => s.full)).toEqual([20, 20])
  // Placed and decoded buildings use different property order (kind/id).
  expect(JSON.parse(encode(resumed, spawn))).toEqual(JSON.parse(encode(w, spawn)))
})

it('ein Paket bleibt bei zu wenig Platz für eine der beiden Waren vor dem Hub', () => {
  const w = regionalNetwork(true)
  const hub = w.buildings.get(w.settlements[0].hub!)!
  const dst = w.buildings.get(w.routes[0].destination)!
  dst.input.regional_supply_kit = 1
  for (const input of [{ food: 396, consumer_goods: 398 }, { food: 395, consumer_goods: 399 }]) {
    hub.input = { ...input }
    for (let i = 0; i < 50; i++) w.step()
    expect(hub.input).toEqual(input)
    expect(supplyForecast(w, 'east')?.blocked).toBe(true)
  }
  hub.input = { food: 395, consumer_goods: 398 }
  for (let i = 0; i < 10; i++) w.step()
  expect(hub.input).toEqual({ food: 400, consumer_goods: 400 })
  expect(w.ledger.filter((e) => e.id === hub.id && e.consumed.regional_supply_kit)).toHaveLength(1)
  expect(decode(encode(w, spawn)).world.buildings.get(hub.id)!.input).toEqual(hub.input)
})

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
    if (t === 690) expect(JSON.parse(encode(reference, spawn))).toEqual({
      ...JSON.parse(readFileSync(regionalFile, 'utf8')), schemaVersion: 23, contentVersion: 22,
    })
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
  expect(JSON.parse(encode(world, pose))).toEqual({ ...JSON.parse(text), schemaVersion: 23, contentVersion: 22 })
  const run = () => {
    const { world, pose } = decode(text)
    for (let i = 0; i < 600; i++) world.step()
    return encode(world, pose)
  }
  expect(run()).toBe(run())
})
// D-81 D: the kits layout in an industrial world 25/24 with local cables 1–2, 1–4, 1–8, 45–48 and 45–52. Each
// settlement starts with 20 people, both routes carry kits, the hubs hold a limited stock, the north takes 30 kW from
// the east over the line. A stocked run: it shows supply and growth, not autonomous kit production.
function industrialKits() {
  const w = regionalNetwork(true, true)
  expect(w.lines).toEqual([[1, 2], [1, 4], [1, 8], [45, 48], [45, 52]])
  expect([1, 2, 4, 8, 45, 48, 52].map((id) => w.buildings.get(id)!.kind)).toEqual(
    ['power_pole', 'coal_generator', 'supply_hub', 'housing_module', 'power_pole', 'supply_hub', 'housing_module'])
  expect(w.energySpec.unit).toBe('kW')
  expect(w.settlements.map((s) => s.population)).toEqual([20, 20])
  return w
}
const full = { power: 100, food: 100, potable_water: 100, consumer_goods: 100 }

it('Industrie 25/24: zwei Siedlungen 20 Minuten voll versorgt, 30 kW Überlandstrom, Laden nach 6000 Ticks ändert nichts', { timeout: 180000 }, () => {
  const w = industrialKits()
  let copy: SessionWorld | null = null
  const population: Record<number, number[]> = {}
  while (w.tick < 12000) {
    w.step()
    copy?.step()
    if (w.tick === 6000) copy = decode(encode(w, spawn)).world
    if ([6000, 6690, 12000].includes(w.tick)) population[w.tick] = w.settlements.map((s) => s.population)
    if (w.tick % 600 === 0) {
      expect(w.linkFlow.get(1)).toBe(30)
      for (const s of w.settlements) expect(s.last).toEqual(full)
      // Stocks, freight, reservations, water, power, fuel: the whole state of the loaded copy matches each minute.
      if (copy) expect(JSON.parse(encode(copy, spawn))).toEqual(JSON.parse(encode(w, spawn)))
    }
  }
  // 55 after ten minutes counts from tick 690 like the V22 kits fixture; from tick 0 it is 50.
  expect(population).toEqual({ 6000: [50, 50], 6690: [55, 55], 12000: [70, 70] })
  expect(w.settlements.map((s) => s.full)).toEqual([20, 20])
  expect(copy!.linkFlow.get(1)).toBe(30)
})

it('Industrie 25/24: Netzausfall der Überlandleitung trifft nur den Norden, danach Erholung', { timeout: 180000 }, () => {
  const w = industrialKits()
  const north = () => w.settlements.find((s) => s.region === 'north')!,
    east = () => w.settlements.find((s) => s.region === 'east')!
  while (w.tick < 3000) w.step()
  expect(changeGridLink(w, 1, 'disable')).toBe('ok')
  while (w.tick < 4200) {
    w.step()
    if (w.tick % 600 === 0) {
      expect(w.linkFlow.size).toBe(0)
      expect(north().last!.power).toBeLessThan(100)
      expect(east().last).toEqual(full)
    }
  }
  expect(changeGridLink(w, 1, 'enable')).toBe('ok')
  while (w.tick < 5400) w.step()
  expect(w.linkFlow.get(1)).toBe(30)
  for (const s of w.settlements) expect(s.last).toEqual(full)
  while (w.tick < 12000) w.step()
  for (const s of w.settlements) expect(s.last).toEqual(full)
  expect(north().population).toBeLessThanOrEqual(east().population)
})
