import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'
import { spawn } from '../../src/core/terrain'
import { add, catalog, type Bag, type Item, type Kind, type Recipe, type Tech } from '../../src/data/catalog'
import { techs } from '../../src/data/tech'
import { fuelBurnTicks, reactorMW, coolingPerTick } from '../../src/simulation/energy'
import { SessionWorld } from '../../src/simulation/objectives'
import { statistics } from '../../src/simulation/statistics'
import { decode, encode } from '../../src/persistence/schema'
import type { Building } from '../../src/simulation/world'

const aim = (x: number, z: number) => ({ x, z, range: 0, px: 0, pz: 0 })
const saves = fileURLToPath(new URL('../fixtures/saves/', import.meta.url))
const pose = spawn

function put(w: SessionWorld, kind: Kind, x: number, z: number, rotation = 0, left = false): Building {
  add(w.inventory, catalog[kind].cost)
  expect(w.place({ kind, x, z, rotation, left }, aim(x, z)), kind + ' ' + x + '/' + z).toBe('ok')
  return w.at(x, z)!
}
function machine(w: SessionWorld, kind: Kind, x: number, z: number, rotation: number, id: Recipe) {
  const b = put(w, kind, x, z, rotation)
  expect(w.setRecipe(b, id), id).toBe('ok')
  return b
}
// A storage with an outlet and its stock. The test supply stands for earlier tiers.
function store(w: SessionWorld, x: number, z: number, rotation: number, outlet: Item | null, stock: Bag = {}) {
  const b = put(w, 'storage', x, z, rotation)
  if (outlet) expect(w.setOutlet(b, outlet)).toBe('ok')
  add(b.input, stock)
  return b
}
// Every non-pole takes one line to a pole.
function link(w: SessionWorld, a: Building, b: Building) {
  add(w.inventory, { copper_wire: 1 })
  expect(w.connect(a.id, b.id, 0), a.kind + ' ' + b.kind).toBe('ok')
}
function research(w: SessionWorld, tech: Tech) {
  if (w.researched.includes(tech)) return
  expect(w.startResearch(tech), tech).toBe('ok')
  for (let i = 0; i < techs[tech].ticks; i++) w.step()
  expect(w.researched, tech).toContain(tech)
}
// Every item the world holds: inventory, storages, machine buffers, running jobs, belts and buffers.
function held(w: SessionWorld) {
  const stock: Bag = { ...w.inventory }
  for (const b of w.sorted()) {
    add(stock, b.input)
    add(stock, b.output)
    add(stock, b.job?.consumed ?? {})
    for (const k of [...b.slots, ...(b.queue ?? [])]) if (k) add(stock, { [k]: 1 })
  }
  return stock
}

// Nuclear chain (D-54): two uranium miners and an advanced alloy store feed the fuel plant, its output runs
// straight into the reactor, and the reactor delivers its spent elements into the spent fuel store. The water
// pump feeds the cooling station through one pipe. Two coal generators start the grid; the cooling station, the
// pump, the miners and the fuel plant take class 1 so that coal alone carries them until the reactor is cooled.
function plant(withPipe = true) {
  const w = decode(readFileSync(join(saves, 'v8-070-electronics-contract.json'), 'utf8')).world
  // Research costs lie in a storage of its own, placed before the chain stock so that only it is drawn on.
  store(w, 20, 50, 0, null, {
    steel_beam: 40, computer: 60, plastic: 20, aluminum_ingot: 40, battery_cell: 40, controller: 10,
    advanced_alloy: 40, concrete: 50, turbine_component: 10, shielding: 20,
  })
  research(w, 'advanced_alloys')
  research(w, 'grid_storage')
  research(w, 'nuclear_fuel')
  research(w, 'fission')
  expect(w.canBuild('reactor')).toBe(true)

  // Poles reach 8 cells: one by the plant, one by the miners, one by the pipe and one by the pump and station.
  const pole = put(w, 'power_pole', 77, 47)
  const polePlant = put(w, 'power_pole', 71, 51)
  const poleLine = put(w, 'power_pole', 75, 41)
  const poleWater = put(w, 'power_pole', 72, 38)
  const gens = [put(w, 'coal_generator', 79, 50), put(w, 'coal_generator', 79, 52)]
  add(w.inventory, { coal: 60 })
  for (const g of gens) expect(w.refuel(g)).toBe('ok')
  const bank = put(w, 'storage_bank', 80, 50)
  const alum = put(w, 'aluminum_plant', 79, 44)

  // Uranium: the curve turns M1's output east into the merger, M2 enters the merger from the north, and a curve
  // turns the merger's output south into the fuel plant's first input. The quartz field at 72/52 rules out belts there.
  const m1 = put(w, 'miner', 72, 55, 2)
  const m2 = put(w, 'miner', 73, 55, 2)
  put(w, 'curve', 72, 54, 2, true)
  put(w, 'merger', 73, 54, 1)
  put(w, 'curve', 74, 54, 1, false)
  put(w, 'belt', 74, 53, 2)
  // Advanced alloy from a store into the fuel plant's second input.
  const alloyStore = store(w, 76, 54, 2, 'advanced_alloy', { advanced_alloy: 200 })
  put(w, 'belt', 76, 53, 2)
  const fuel = machine(w, 'fuel_plant', 74, 50, 2, 'make_nuclear_fuel')
  // Output runs south into the reactor's input port.
  put(w, 'belt', 75, 49, 2)
  const reactor = put(w, 'reactor', 74, 46, 2)
  // The spent fuel store stands at the reactor's output so that a full store stops the reactor at once.
  const spent = put(w, 'spent_fuel_store', 74, 44, 2)

  // Water: pump on the deposit at 74/36, one pipe south of it, cooling station at 73/33 facing the pipe.
  const pump = put(w, 'water_pump', 74, 36, 2)
  const pipes = [withPipe ? put(w, 'pipe', 74, 35, 2) : null]
  const station = put(w, 'cooling_station', 73, 33, 2)

  for (const b of [alum, bank, gens[0], gens[1], fuel, reactor]) link(w, b, pole)
  link(w, m1, polePlant)
  link(w, m2, polePlant)
  link(w, pump, poleWater)
  link(w, station, poleWater)
  link(w, pole, polePlant)
  link(w, pole, poleLine)
  link(w, poleLine, poleWater)
  // Class 1 (pump and station, 14 MW) is carried by the bank alone when the reactor stops; class 2 starts the chain.
  for (const b of [pump, station]) expect(w.setGridPriority(b, 1), b.kind).toBe('ok')
  for (const b of [m1, m2, fuel]) expect(w.setGridPriority(b, 2), b.kind).toBe('ok')
  return { w, pole, gens, bank, alum, m1, m2, alloyStore, fuel, reactor, spent, pump, station, pipes: pipes.filter((p): p is Building => p !== null) }
}

// One tick with the reactor's observations: burn steps, completed elements and burning ticks.
type Tally = { starts: number; completed: number; burning: number; water: number; ready: number }
function step(p: ReturnType<typeof plant>, tally?: Tally) {
  const { w, reactor, pump, station } = p
  const before = reactor.burn ?? 0,
    waterBefore = (pump.fluid?.water ?? 0) + (station.fluid?.water ?? 0)
  w.step()
  const after = reactor.burn ?? 0
  if (!tally) return
  if (before === 0 && after === fuelBurnTicks - 1) {
    tally.starts++
    tally.burning++
  } else if (before > 0 && after === before - 1) {
    tally.burning++
    if (before === 1) tally.completed++
  }
  // Only this pump: the chemistry block of the save has pumps of its own. A one-tick window (cast: the type allows 600 or 3000) is this tick's output.
  const pumped = w.pumpProduction(1 as 600, 'water_pump').reduce((sum, entry) => (entry.id === pump.id ? sum + entry.ml : sum), 0)
  const waterAfter = (pump.fluid?.water ?? 0) + (station.fluid?.water ?? 0)
  // Water in pump and station changes by what the pump adds, minus what the reactor's cooling takes.
  tally.water += pumped + waterBefore - waterAfter
  if (w.grid(reactor)?.ready.includes(reactor)) tally.ready++
}
const emptyTally = (): Tally => ({ starts: 0, completed: 0, burning: 0, water: 0, ready: 0 })

it('a: Reaktor liefert 200 MW, verbraucht je 3000 Brennticks ein Element und 100 mL Wasser je Tick', { timeout: 120000 }, () => {
  const p = plant()
  const { w, reactor } = p
  // Warm-up: the fuel plant makes the first element, then the reactor starts.
  const warmTally = emptyTally()
  while (!reactor.burn && warmTally.starts === 0) step(p, warmTally)
  expect(reactor.burn, 'Brennvorgang nach dem Anlauf').toBe(fuelBurnTicks - 1)
  // Ten minutes of burning from here on, measured tick by tick.
  const tally = emptyTally()
  for (let i = 0; i < 6000; i++) {
    step(p, tally)
    const grid = w.grid(reactor)!
    if (grid.ready.includes(reactor)) expect(grid.capacity - 40 * grid.fuelled).toBe(reactorMW)
  }
  // The reactor burns every tick of the window: one element per 3000 burning ticks.
  expect(tally.burning).toBe(6000)
  expect(tally.ready).toBe(6000)
  // Water: 100 mL per burning tick (the pump adds what the station took).
  expect(tally.water).toBe(coolingPerTick * tally.burning)
  // Material balance: mined uranium is in the world or became fuel; elements are in the world or burnt.
  const stock = held(w)
  expect(w.produced.uranium_ore).toBe((stock.uranium_ore ?? 0) + 10 * (w.produced.nuclear_fuel ?? 0))
  expect(w.produced.nuclear_fuel).toBe((stock.nuclear_fuel ?? 0) + tally.starts + warmTally.starts)
  expect(stock.spent_fuel ?? 0).toBe(tally.completed)
  // Both on one network with the load and the bank.
  expect(w.network.get(reactor.id)).toBe(w.network.get(p.station.id))
  expect(w.network.get(p.bank.id)).toBe(w.network.get(reactor.id))
})

it('b: Kühlungsverlust schaltet den Reaktor ab, der Wiederanlauf braucht Kühlung', { timeout: 120000 }, () => {
  const p = plant()
  const { w, reactor, pipes, station } = p
  while (!reactor.burn) step(p)
  const capacityBefore = w.grid(reactor)!.capacity
  const burnBefore = reactor.burn!
  // Remove the pipe: the station's buffer drains by 100 mL per burning tick, the reactor trips once it runs short.
  for (const pipe of pipes) expect(w.demolish(pipe.id, 0)).toBe('ok')
  let ticks = 0
  while (!reactor.tripped && ticks < 2000) {
    step(p)
    ticks++
  }
  expect(reactor.tripped).toBe(true)
  // The buffer holds up to 1000 mL; the trip comes once it runs below one tick of cooling water.
  expect(ticks).toBeLessThanOrEqual(11)
  expect(station.fluid?.water ?? 0).toBeLessThan(coolingPerTick)
  const grid = w.grid(reactor)!
  expect(grid.capacity).toBe(capacityBefore - reactorMW)
  expect(grid.ready).not.toContain(reactor)
  expect(reactor.input.nuclear_fuel ?? 0).toBeGreaterThanOrEqual(0)
  expect(reactor.burn).toBeLessThanOrEqual(burnBefore)
  expect(w.status(reactor)).toBe('Abgeschaltet – Kühlung fehlte')
  // Without cooling the restart fails.
  expect(w.restartReactor(reactor)).toBe('cooling')
  // The bank or the coal generators carry the cooling station meanwhile; the pipe back brings the water.
  put(w, 'pipe', 74, 35, 2)
  for (let i = 0; i < 3; i++) step(p)
  expect(w.restartReactor(reactor)).toBe('ok')
  expect(reactor.tripped).toBeUndefined()
  for (let i = 0; i < 20; i++) step(p)
  expect(reactor.burn).toBeGreaterThan(0)
})

it('c: volle Abklinglager stoppen den Reaktor, nach dem Leeren läuft er weiter', { timeout: 180000 }, () => {
  const p = plant()
  const { w, reactor, spent } = p
  add(spent.input, { spent_fuel: 40 })
  while (!reactor.burn) step(p)
  // Two elements finish, then the output holds two and the reactor stops.
  const tally = emptyTally()
  for (let i = 0; i < 6100; i++) step(p, tally)
  expect(tally.completed).toBe(2)
  expect(reactor.output.spent_fuel).toBe(2)
  expect(reactor.burn ?? 0).toBe(0)
  expect(w.status(reactor)).toBe('Ausgang voll')
  const fuelHeld = reactor.input.nuclear_fuel ?? 0
  for (let i = 0; i < 1000; i++) step(p, tally)
  expect(tally.starts).toBe(1)
  expect(reactor.input.nuclear_fuel ?? 0).toBe(fuelHeld)
  // Emptying the store lets the output move on; the reactor takes its next element.
  add(spent.input, { spent_fuel: 40 }, -1)
  for (let i = 0; i < 5; i++) step(p, tally)
  expect(reactor.output.spent_fuel ?? 0).toBeLessThan(2)
  expect(w.status(reactor)).not.toBe('Ausgang voll')
  for (let i = 0; i < 20; i++) step(p, tally)
  expect(tally.starts).toBe(2)
})

it('d: Brennelemente aufarbeiten gibt 5 Uran aus zwei Abfallelementen', { timeout: 60000 }, () => {
  const p = plant()
  const { w, fuel } = p
  expect(w.setRecipe(fuel, 'recover_fuel')).toBe('ok')
  add(fuel.input, { spent_fuel: 2 })
  for (let i = 0; i < 700; i++) w.step()
  const runs = w.ledger.filter((e) => e.recipe === 'recover_fuel')
  expect(runs).toHaveLength(1)
  expect(runs[0].consumed).toEqual({ spent_fuel: 2 })
  expect(runs[0].output).toEqual({ uranium_ore: 5 })
})

it('e: Speicherstand mitten im Element und abgeschaltet liefert jeden Tick denselben Zustand', { timeout: 180000 }, () => {
  const p = plant()
  const { w, reactor, pipes } = p
  while (!reactor.burn) step(p)
  for (let i = 0; i < 1500; i++) step(p)
  for (const pipe of pipes) expect(w.demolish(pipe.id, 0)).toBe('ok')
  for (let i = 0; i < 40 && !reactor.tripped; i++) step(p)
  expect(reactor.tripped).toBe(true)
  expect(reactor.burn).toBeGreaterThan(0)
  const copy = decode(encode(w, pose)).world
  const q = { ...p, w: copy, reactor: copy.at(reactor.x, reactor.z)!, pump: copy.at(p.pump.x, p.pump.z)!, station: copy.at(p.station.x, p.station.z)! }
  for (let i = 0; i < 3000; i++) {
    step(p)
    step(q)
    // Compared as objects: the key order of a reloaded job differs from the live one, the state does not.
    expect(JSON.parse(encode(copy, pose)), 'Tick ' + w.tick).toEqual(JSON.parse(encode(w, pose)))
  }
})

it('f: Reaktor mit Brennstoff ohne Kühlung läuft nicht an und schaltet nicht ab, bis die Kühlung bereit ist', { timeout: 60000 }, () => {
  const p = plant(false)
  const { w, reactor, pipes } = p
  void pipes
  add(reactor.input, { nuclear_fuel: 1 })
  for (let i = 0; i < 200; i++) w.step()
  expect(reactor.tripped).toBeUndefined()
  expect(reactor.burn ?? 0).toBe(0)
  expect(w.status(reactor)).toBe('Kühlung fehlt')
  put(w, 'pipe', 74, 35, 2)
  let ticks = 0
  while (!reactor.burn && ticks < 50) {
    w.step()
    ticks++
  }
  expect(reactor.burn).toBe(fuelBurnTicks - 1)
  expect(reactor.tripped).toBeUndefined()
})

// Writes the V0.7 nuclear save (schema 14): a running reactor mid-element, a tripped second reactor and a half filled
// spent fuel store. Run with IRON_FRONTIER_NUCLEAR_FIXTURE=1.
it.skipIf(!process.env.IRON_FRONTIER_NUCLEAR_FIXTURE)('erzeugt tests/fixtures/saves/v14-130-nuclear.json', { timeout: 300000 }, () => {
  const p = plant()
  const { w, reactor, spent, pipes } = p
  while (!reactor.burn) step(p)
  for (let i = 0; i < 1200; i++) step(p)
  add(spent.input, { spent_fuel: 12 })
  // A second reactor, tripped: it has burning fuel left and no cooling.
  const second = put(w, 'reactor', 80, 54, 0)
  const relay = put(w, 'power_pole', 79, 53)
  link(w, relay, p.pole)
  link(w, second, relay)
  second.burn = 1800
  second.tripped = true
  add(second.input, { nuclear_fuel: 1 })
  void pipes
  writeFileSync(join(saves, 'v14-130-nuclear.json'), encode(w, pose) + '\n')
})

// Schema 14 validation: burn range, tripped only on reactors, water only in cooling stations.
it('Schema 14 prüft Brennzähler, Abschaltung und Kühlwasser', () => {
  const p = plant()
  const { w, reactor, station, gens } = p
  add(reactor.input, { nuclear_fuel: 1 })
  reactor.burn = 100
  const saved = JSON.parse(encode(w, pose)) as { buildings: { kind: string; id: number }[] }
  const entry = (kind: string, id: number) => saved.buildings.find((b) => b.kind === kind && (b as { id: number }).id === id) as Record<string, unknown>
  const r = entry('reactor', reactor.id)
  const s = entry('cooling_station', station.id)
  const g = entry('coal_generator', gens[0].id)
  expect(() => decode(JSON.stringify(saved))).not.toThrow()
  r.burn = fuelBurnTicks + 1
  expect(() => decode(JSON.stringify(saved))).toThrow('Brennzähler')
  r.burn = 100
  g.tripped = true
  expect(() => decode(JSON.stringify(saved))).toThrow('Abschaltung')
  delete g.tripped
  s.fluid = { water: 1001 }
  expect(() => decode(JSON.stringify(saved))).toThrow('Flüssigkeit')
  s.fluid = { steel_plate: 1 }
  expect(() => decode(JSON.stringify(saved))).toThrow('Flüssigkeit')
})

it('Spielstände mit belegtem Reaktorausgang bleiben ladbar und prüfen die Lagerware', () => {
  const { w, reactor, spent } = plant()
  reactor.output.spent_fuel = 2
  spent.input.spent_fuel = 40
  const text = encode(w, pose)
  const restored = decode(text).world
  expect(restored.buildings.get(reactor.id)?.output.spent_fuel).toBe(2)
  const edited = JSON.parse(text)
  edited.buildings.find((b: Building) => b.id === spent.id).input = { copper_wire: 1 }
  expect(() => decode(JSON.stringify(edited))).toThrow('Eingangsware')
})

// 0.7.2 (N2): the reactor lies in the 5 × 5 area of the pole at 77/47, so cutting its line does not take it off the grid.
it('Netztrennung in einer Versorgungsfläche lässt den Reaktor am Netz und Abriss erhält den Brennstoff', () => {
  const p = plant()
  while (!p.reactor.burn) step(p)
  const line = p.w.lines.find(([a, b]) => a === p.reactor.id || b === p.reactor.id)!
  expect(p.w.demolitionQuote(p.reactor.id, 0).refund?.spent_fuel).toBe(1)
  expect(p.w.disconnect(line[0], line[1], 0)).toBe('ok')
  step(p)
  expect(p.w.areaPole.has(p.reactor.id)).toBe(true)
  expect(p.w.status(p.reactor)).toBe('Liefert Strom')
  expect(p.reactor.tripped).toBeFalsy()
  expect(p.w.connect(line[0], line[1], 0)).toBe('ok')
  step(p)
  expect(p.reactor.tripped).toBeFalsy()
})

// D-54: without line and pole area a burning reactor trips; a new pole in the same place does not restart it.
it('Ohne Leitung und Mastfläche schaltet ein brennender Reaktor ab und bleibt nach dem Wiederanschluss aus', () => {
  const p = plant()
  while (!p.reactor.burn) step(p)
  expect(p.w.demolish(p.pole.id, 0)).toBe('ok')
  step(p)
  expect(p.w.areaPole.has(p.reactor.id)).toBe(false)
  expect(p.reactor.tripped).toBe(true)
  put(p.w, 'power_pole', 77, 47)
  step(p)
  expect(p.w.areaPole.has(p.reactor.id)).toBe(true)
  expect(p.reactor.tripped).toBe(true)
})

it('Statistik erfasst Kühlwasser, Brennelemente und abgebrannte Elemente', () => {
  const p = plant()
  while (!p.reactor.burn) step(p)
  const before = statistics(p.w, 600, { kind: 'cooling_station' }).fluids.find((f) => f.fluid === 'water')?.consumed ?? 0
  for (let i = 0; i < 600; i++) step(p)
  const after = statistics(p.w, 600, { kind: 'cooling_station' }).fluids.find((f) => f.fluid === 'water')!
  expect(after.consumed).toBe(60)
  expect(after.consumed).toBeGreaterThanOrEqual(before)
  for (let i = 0; i < fuelBurnTicks; i++) step(p)
  const items = statistics(p.w, 3000, { kind: 'reactor' }).items
  expect(items.find((row) => row.item === 'nuclear_fuel')?.consumed).toBeGreaterThan(0)
  expect(items.find((row) => row.item === 'spent_fuel')?.produced).toBeGreaterThan(0)
})

it('Energienetz läuft 20 Minuten, fängt einen Kühlungsausfall ab und startet wieder', { timeout: 180000 }, () => {
  const p = plant()
  while (!p.reactor.burn) step(p)
  const tally = emptyTally()
  for (let i = 0; i < 12000; i++) step(p, tally)
  expect(tally.burning).toBe(12000)
  expect(tally.water).toBe(12000 * coolingPerTick)
  expect(tally.completed).toBe(4)
  expect(p.w.demolish(p.pipes[0].id, 0)).toBe('ok')
  for (let i = 0; i < 20; i++) step(p)
  expect(p.reactor.tripped).toBe(true)
  const resumed = decode(encode(p.w, pose)).world
  const r = resumed.buildings.get(p.reactor.id)!
  expect(r.tripped).toBe(true)
  put(resumed, 'pipe', 74, 35, 2)
  for (let i = 0; i < 10; i++) resumed.step()
  expect(resumed.restartReactor(r)).toBe('ok')
  for (let i = 0; i < 20; i++) resumed.step()
  expect(r.burn).toBeGreaterThan(0)
  expect(r.tripped).toBeUndefined()
})
