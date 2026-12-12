import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'
import { WIDTH, spawn } from '../../src/core/terrain'
import { add, catalog, limits, type Item, type Kind, type Tech } from '../../src/data/catalog'
import { logisticsTechs, techs } from '../../src/data/tech'
import { truck } from '../../src/data/vehicles'
import { decode, encode } from '../../src/persistence/schema'
import { addRoute, addVehicle, routeQuota, setRoute, vehicleCost } from '../../src/simulation/freight'
import { SessionWorld } from '../../src/simulation/objectives'
import { anchor } from '../../src/simulation/roads'
import type { Building } from '../../src/simulation/world'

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
  const done: Tech[] = []
  for (const tech of [...logisticsTechs, 'power_grid' as Tech]) research(tech, done)
  w.researched = done
  return w
}
// Builds at a fixed cell; the cost comes from the stock like in the other integration tests.
function put(w: SessionWorld, kind: Kind, x: number, z: number, rotation = 0, left = false): Building {
  add(w.inventory, catalog[kind].cost)
  const p = { kind, x, z, rotation, left }
  expect(w.check(p, aim(x, z)), `${kind} ${x},${z}`).toBe('ok')
  expect(w.place(p, aim(x, z))).toBe('ok')
  return w.at(x, z)!
}
// First free spot in columns [from, to) and rows [zFrom, zTo), as in the trucks and trains tests.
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
}
// Track on the shortest free path; a road cell on the way becomes a rail crossing (D-50), as in the trains tests.
function lay(w: SessionWorld, a: Building, b: Building, kind: Kind = 'rail_track') {
  const start = anchor(a),
    end = anchor(b),
    key = (x: number, z: number) => z * WIDTH + x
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
  const from = search(false) ?? search(true)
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
}
// Goods of one kind on the whole map: buildings, belts, running jobs, orders and the player's inventory.
function worldTotal(w: SessionWorld, k: Item) {
  let n = w.inventory[k] ?? 0
  for (const b of w.sorted())
    n +=
      (b.input[k] ?? 0) +
      (b.output[k] ?? 0) +
      (b.job?.consumed[k] ?? 0) +
      b.slots.filter((s) => s === k).length +
      (b.queue ?? []).filter((s) => s === k).length
  for (const o of w.orders) n += o.cargo[k] ?? 0
  return n
}

// D-51 acceptance: east miners → belt → east depot → trucks over the pass → home depot (outlet closed);
// home station → 2-wagon train → east station. Both routes run for 15 full minutes, with a reload after minute 7.
// Measured (probe, same layout): 2 miners = 600 ore per 6000 ticks = 60 per minute, 30 each.
// Truck target 60 per minute (the measured supply, rounded down). Sweep at this target: 1 truck quota 0.49,
// 2 trucks 0.98 (smallest passing), 3 trucks 1.00 (used: smallest passing plus one spare). 4–24 trucks also give 1.00,
// because the supply limits the delivery, not the fleet.
// Train target 50 per minute: one cycle of 800 pieces (4561 ticks, D-50 calibration) delivers at least 800 in any
// 9000-tick window, and 750 are needed. In the run the train delivered 1552 in 15 minutes (quota 2.07), so it
// completed about two cycles in that window; a higher target would not be covered by one cycle.
it('regionale Versorgung: Quote über 15 Minuten, Neuladen in der Mitte und exakte Materialbilanz', { timeout: 60000 }, () => {
  let w = world()
  const at = (x: number, z: number) => w.at(x, z)!
  // Test supply: the generator is topped up every minute (it burns 1 coal per 100 ticks, the buffer holds 30).
  const step = () => {
    w.step()
    if (w.tick % 600 === 0) at(85, 8).input.coal = limits.fuel
  }

  // East: two miners on the rare earth deposit, belts to the east depot (80,12), generator and pole powering the miners.
  put(w, 'miner', 82, 8, 3)
  put(w, 'miner', 83, 8, 2)
  put(w, 'curve', 81, 8, 3)
  for (const z of [9, 10, 11]) put(w, 'belt', 81, z, 0)
  put(w, 'curve', 83, 7, 2)
  for (const x of [82, 81]) put(w, 'belt', x, 7, 3)
  put(w, 'curve', 80, 7, 3)
  for (const z of [8, 9, 10, 11]) put(w, 'belt', 80, z, 0)
  const eastDepot = put(w, 'freight_depot', 80, 12)
  const generator = put(w, 'coal_generator', 85, 8)
  generator.input.coal = limits.fuel
  const pole = put(w, 'power_pole', 84, 9)
  expect(w.connect(generator.id, pole.id, 0)).toBe('ok')
  expect(w.connect(at(82, 8).id, pole.id, 0)).toBe('ok')
  expect(w.connect(at(83, 8).id, pole.id, 0)).toBe('ok')

  // Home side and the two stations; the road runs east depot → pass → home depot, then the track next to it.
  const homeDepot = place(w, 'freight_depot', 0, 63)
  const homeStation = place(w, 'rail_station', 0, 63)
  const eastStation = place(w, 'rail_station', 71, 120)
  connect(w, eastDepot, homeDepot)
  lay(w, homeStation, eastStation)
  expect(w.setOutlet(homeDepot, null)).toBe('ok')

  // Stock: batteries are consumed by the trucks in the east depot and by the train in the home station, steel waits there.
  eastDepot.input.battery_cell = 300
  homeStation.input.battery_cell = 40
  homeStation.input.steel_beam = 2000

  // Routes: trucks (priority 5) and train (priority 1).
  expect(addRoute(w, eastDepot.id, homeDepot.id, 'rare_earth_ore', null)).toBe('ok')
  const truckId = w.routes[w.routes.length - 1].id
  expect(addRoute(w, homeStation.id, eastStation.id, 'steel_beam', null)).toBe('ok')
  const railId = w.routes[w.routes.length - 1].id
  expect(setRoute(w, truckId, { target: 60, priority: 5 }, true)).toBe('ok')
  expect(setRoute(w, railId, { target: 50, priority: 1 }, true)).toBe('ok')
  add(w.inventory, truck.cost, 3)
  for (let i = 0; i < 3; i++) expect(addVehicle(w, truckId)).toBe('ok')
  add(w.inventory, vehicleCost(2))
  expect(addVehicle(w, railId, 2)).toBe('ok')

  const start = {
    rare: worldTotal(w, 'rare_earth_ore'),
    steel: worldTotal(w, 'steel_beam'),
    produced: w.produced.rare_earth_ore ?? 0,
  }
  const route = (id: number) => w.routes.find((r) => r.id === id)!

  // Warm-up: both routes have delivered at least once.
  for (let i = 0; (homeDepot.input.rare_earth_ore ?? 0) === 0 || (eastStation.input.steel_beam ?? 0) === 0; i++) {
    if (i >= 6000) throw Error('Zeitlimit beim Anlauf bei Tick ' + w.tick)
    step()
  }
  // Next full minute: the marks sit one tick before the boundary, because a delivery counts in the minute its step ends in.
  for (let i = 0; (w.tick + 1) % 600 !== 0; i++) {
    if (i >= 600) throw Error('Keine volle Minute bei Tick ' + w.tick)
    step()
  }
  const homeStart = homeDepot.input.rare_earth_ore ?? 0,
    eastStart = eastStation.input.steel_beam ?? 0
  step()
  // Exactly 15 minutes from the boundary.
  for (let i = 0; i < 7 * 600; i++) step()
  // Reload after minute 7: the restored world must equal the saved one and carry on the same way.
  const saved = encode(w, spawn)
  w = decode(saved).world
  expect(JSON.parse(encode(w, spawn))).toEqual(JSON.parse(saved))
  for (let i = 0; i < 8 * 600 - 1; i++) step()
  const homeEnd = at(homeDepot.x, homeDepot.z).input.rare_earth_ore ?? 0,
    eastEnd = at(eastStation.x, eastStation.z).input.steel_beam ?? 0
  step()

  const truckQuota = routeQuota(w, route(truckId)),
    railQuota = routeQuota(w, route(railId))
  expect(truckQuota.minutes).toBe(15)
  expect(railQuota.minutes).toBe(15)
  expect(truckQuota.quota).toBeGreaterThanOrEqual(0.9)
  expect(railQuota.quota).toBeGreaterThanOrEqual(0.9)

  // Hand count: the home depot only receives, and the east station only receives steel.
  expect(homeEnd - homeStart).toBe(truckQuota.delivered)
  expect(eastEnd - eastStart).toBe(railQuota.delivered)

  // Material balance over the whole test: rare earth comes only from the miners, steel is conserved.
  expect(worldTotal(w, 'rare_earth_ore') - start.rare).toBe((w.produced.rare_earth_ore ?? 0) - start.produced)
  expect(worldTotal(w, 'steel_beam')).toBe(start.steel)
})

// V0.6 failure cases are covered by the existing tests, not repeated here:
// - full destination: trucks.test.ts 'volles Ziel hält den Auftrag an, bis Platz frei wird';
//   trains.test.ts 'Ziel voll hält den Block; Platz am Ziel löst ihn; Abbruch gibt die Fracht zurück'
// - locked route: trucks.test.ts 'Strecke ohne Fahrweg, gesperrt und mit Filterkonflikt meldet die Ursache'
// - no batteries: trucks.test.ts 'ohne Batteriezellen wartet der LKW, bis welche im Depot liegen'
// - abort: trucks.test.ts 'Abbruch in der Fahrt kehrt um, stellt die Ware her, danach wartet der LKW ohne Batterie';
//   trains.test.ts 'Abbruch während der Fahrt bringt die Fracht zurück, ohne Verlust und ohne gemeinsame Zellen'
// - save in transit: trucks.test.ts 'speichert Fahrt, Beladen und Leerfahrt, lädt und rechnet gleich weiter';
//   trains.test.ts 'Spielstand mitten im Lauf: ein Zug lädt, einer wartet auf den Block, ein Fahrplan'
// - two vehicles loading: trucks.test.ts 'zwei LKW einer Strecke laden nacheinander am Ladeplatz und liefern beide'
// - block conflict: trains.test.ts 'zwei Züge auf Gegenstrecken: der kleinere Zug fährt, der andere wartet auf den Block, nie gemeinsame Zellen'

// Runs until the condition holds; fails instead of looping forever.
function until(w: SessionWorld, done: () => boolean, limit = 3000) {
  for (let i = 0; !done(); i++) {
    if (i >= limit) throw Error('Zeitlimit erreicht bei Tick ' + w.tick)
    w.step()
  }
}

// A freight depot with its own bay, joined to the existing road by a short spur. The spur is the only new road, and
// roads connect by adjacency. Spots are tried in the order of xs, so far-from-the-pass spots come first.
function spurDepot(w: SessionWorld, xs: number[]): Building {
  const dirs = [[0, 1], [1, 0], [0, -1], [-1, 0]]
  const key = (c: { x: number; z: number }) => c.z * WIDTH + c.x
  for (const x of xs)
    for (let z = 7; z <= 55; z++) {
      const p = { kind: 'freight_depot' as Kind, x, z, rotation: 0, left: false }
      if (w.check(p, aim(x, z)) !== 'ok') continue
      const footprint = (c: { x: number; z: number }) => c.x >= x && c.x <= x + 1 && c.z >= z && c.z <= z + 1
      const free = (c: { x: number; z: number }) =>
        !footprint(c) && w.check({ kind: 'road', x: c.x, z: c.z, rotation: 0, left: false }, aim(c.x, c.z)) === 'ok'
      const joins = (c: { x: number; z: number }) =>
        dirs.some(([dx, dz]) => ['road', 'rail_crossing'].includes(w.at(c.x + dx, c.z + dz)?.kind ?? ''))
      const start = anchor(p)
      const from = new Map<number, number>([[key(start), -1]]),
        depth = new Map<number, number>([[key(start), 0]]),
        queue = free(start) ? [start] : []
      let goal: { x: number; z: number } | undefined
      for (let i = 0; i < queue.length && !goal; i++) {
        const c = queue[i]
        if (joins(c)) goal = c
        else if (depth.get(key(c))! < 14)
          for (const [dx, dz] of dirs) {
            const n = { x: c.x + dx, z: c.z + dz }
            if (from.has(key(n)) || !free(n)) continue
            from.set(key(n), key(c))
            depth.set(key(n), depth.get(key(c))! + 1)
            queue.push(n)
          }
      }
      if (!goal) continue
      const path = [goal]
      for (let k = key(goal); k !== key(start); ) {
        k = from.get(k)!
        path.unshift({ x: k % WIDTH, z: Math.floor(k / WIDTH) })
      }
      expect(w.place(p, aim(x, z))).toBe('ok')
      for (const c of path) expect(w.place({ kind: 'road', x: c.x, z: c.z, rotation: 0, left: false }, aim(c.x, c.z))).toBe('ok')
      return w.at(x, z)!
    }
  throw Error('Kein Platz für ein Depot mit Anschluss')
}

// Stress save (V0.6 D2): the v11 rail line, regional dispatch and ten freight-depot pairs, each pair one home depot and
// one east depot (5 trucks, one route, seeded at home), 53 trucks and 6 trains. Writes
// tests/fixtures/saves/v12-110-regional-supply.json with IRON_FRONTIER_REGIONAL_FIXTURE=1; the file is kept as is.
;(process.env.IRON_FRONTIER_REGIONAL_FIXTURE === '1' ? it : it.skip)('erzeugt den Stressstand (Schema 12)', { timeout: 120000 }, () => {
  const { world: w, pose } = decode(readFileSync(join(saves, 'v11-100-rail-line.json'), 'utf8'))
  // Research through the rules: the cost waits in a storage, as in the trains fixture.
  const storage = place(w, 'storage', 0, 120)
  storage.input = { computer: 10, freight_container: 20, locomotive: 1 }
  expect(w.startResearch('regional_dispatch')).toBe('ok')
  until(w, () => w.researched.includes('regional_dispatch'), 5000)

  // Existing routes 1 and 2 (home ↔ east trucks), 3 and 4 (steel trains): targets and priorities.
  expect(setRoute(w, 1, { target: 30, priority: 3 }, true)).toBe('ok')
  expect(setRoute(w, 2, { target: 20, priority: 5 }, true)).toBe('ok')
  expect(setRoute(w, 3, { target: 50, priority: 1 }, true)).toBe('ok')
  expect(setRoute(w, 4, { target: 50, priority: 2 }, true)).toBe('ok')

  // Stock on the existing stations: steel for the trains, batteries for their trips.
  const homeStation = w.buildings.get(365)!,
    eastStation = w.buildings.get(366)!
  for (const s of [homeStation, eastStation]) s.input.battery_cell = (s.input.battery_cell ?? 0) + 40
  homeStation.input.steel_beam = (homeStation.input.steel_beam ?? 0) + 800
  eastStation.input.steel_beam = (eastStation.input.steel_beam ?? 0) + 800

  // Ten pairs: far west homes and far east destinations. Destinations stay empty; homes hold steel and batteries
  // (at most the depot capacity of 1200 together), enough for 5000 ticks of loading at one bay.
  const west = Array.from({ length: 49 }, (_, i) => 7 + i),
    east = Array.from({ length: 17 }, (_, i) => 87 - i)
  // Stock for the depots and spurs (checks need the cost in stock; the rest of the inventory is cleared at the end).
  add(w.inventory, catalog.freight_depot.cost, 20)
  add(w.inventory, catalog.road.cost, 400)
  add(w.inventory, vehicleCost(2), 4)
  add(w.inventory, truck.cost, 50)
  for (let i = 0; i < 10; i++) {
    const home = spurDepot(w, west),
      dest = spurDepot(w, east)
    home.input = { steel_beam: 1000, battery_cell: 200 }
    expect(addRoute(w, home.id, dest.id, 'steel_beam', null)).toBe('ok')
    const id = w.routes[w.routes.length - 1].id
    expect(setRoute(w, id, { target: 60, priority: 5 }, true)).toBe('ok')
    for (let k = 0; k < 5; k++) expect(addVehicle(w, id)).toBe('ok')
  }
  // Four more two-wagon trains on the steel routes: 6 in all.
  for (const id of [3, 4]) for (let k = 0; k < 2; k++) expect(addVehicle(w, id, 2)).toBe('ok')

  // Run until 20 vehicles are moving: in transit, or on the empty way back. Trains count.
  const moving = () =>
    w.vehicles.filter((v) => (v.order === null ? v.arrivalTick !== null : w.orders.find((o) => o.id === v.order)?.status === 'transit'))
      .length
  for (let i = 0; moving() < 20; i++) {
    if (i >= 40000) throw Error('Zu wenige Fahrzeuge unterwegs bei Tick ' + w.tick)
    w.step()
  }
  w.inventory = {}
  // Player at the pass (cells 57–70, z 28–34, centre 63 and 31) looking east (yaw π/2 points along +x).
  const stressPose = { ...pose, x: 242, y: 1.75, z: 126, yaw: Math.PI / 2 }
  writeFileSync(join(saves, 'v12-110-regional-supply.json'), encode(w, stressPose) + '\n')
})
