import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { spawn } from '../../src/core/terrain'
import { add, catalog, recipes, type Bag, type Item, type Kind, type Recipe, type Tech } from '../../src/data/catalog'
import { implemented, techs } from '../../src/data/tech'
import { decode, encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'
import type { Outlet } from '../../src/simulation/world'

const aim = (x: number, z: number) => ({ x, z, range: 0, px: 0, pz: 0 })
const electronics = new Set<Item>(['silicon', 'silicon_wafer', 'semiconductor', 'pcb', 'processor', 'computer'])

function step(w: SessionWorld, ticks: number) {
  for (let i = 0; i < ticks; i++) w.step()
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

it('baut die Elektronikkette ab dem V0.4-Spielstand und erforscht sie mit eigenen Produkten', () => {
  let w = decode(readFileSync(new URL('../fixtures/saves/v7-060-chemistry-delivery.json', import.meta.url), 'utf8')).world
  expect(w.research).toBeNull()

  function put(kind: Kind, x: number, z: number, rotation = 0, left = false) {
    // Test supply represents construction stock from the previous tiers.
    add(w.inventory, catalog[kind].cost)
    expect(w.place({ kind, x, z, rotation, left }, aim(x, z)), kind + ' ' + x + '/' + z).toBe('ok')
    return w.at(x, z)!
  }
  function machine(kind: Kind, x: number, z: number, id: Recipe) {
    const b = put(kind, x, z)
    expect(w.setRecipe(b, id)).toBe('ok')
    return b
  }
  // A storage with an outlet. Coke, sulfur, plastic and copper wire stand for stock of the earlier tiers.
  function storage(x: number, z: number, rotation: number, outlet: Outlet, stock: Bag = {}) {
    const b = put('storage', x, z, rotation)
    expect(w.setOutlet(b, outlet)).toBe('ok')
    add(b.input, stock)
    return b
  }
  // Goods of earlier tiers come from the inventory; electronics only from the chain's own storages.
  function research(tech: Tech) {
    const cost = techs[tech].cost,
      before: Bag = {}
    for (const k of Object.keys(cost) as Item[])
      if (electronics.has(k)) {
        expect(w.inventory[k] ?? 0, k).toBe(0)
        before[k] = w.available(k)
      } else w.inventory[k] = Math.max(w.inventory[k] ?? 0, cost[k]!)
    expect(w.startResearch(tech)).toBe('ok')
    for (const k of Object.keys(before) as Item[]) expect(w.available(k), k).toBe(before[k]! - cost[k]!)
    step(w, techs[tech].ticks)
    expect(w.researched).toContain(tech)
  }
  function until(what: string, done: () => boolean, max: number) {
    for (let i = 0; i < max && !done(); i++) w.step()
    expect(done(), what).toBe(true)
  }

  expect(w.canBuild('silicon_furnace')).toBe(false)
  expect(w.startResearch('semiconductors')).toBe('prerequisite')
  // The plastic for silicon processing is the fixture's own, withdrawn from the polymer plant.
  expect(w.inventory.plastic).toBe(40)
  research('silicon_processing')
  expect(w.canBuild('silicon_furnace')).toBe(true)
  expect(w.canBuild('semiconductor_fab')).toBe(false)

  // North edge of the east: quartz miner and coke into the furnace, rare earth on a belt into the wafer station.
  put('generator', 83, 10)
  put('generator', 83, 19)
  put('miner', 79, 16)
  storage(80, 16, 0, 'coke', { coke: 300 })
  machine('silicon_furnace', 79, 17, 'make_silicon')
  put('belt', 80, 19)
  machine('wafer_station', 80, 20, 'make_wafer')
  put('miner', 82, 8, 3)
  put('curve', 81, 8, 3)
  for (let z = 9; z <= 19; z++) put('belt', 81, z)
  storage(81, 22, 0, 'silicon_wafer')
  until('20 Wafer', () => w.available('silicon_wafer') >= 20, 3000)
  research('semiconductors')

  // Acid from a new chemical plant on the northern water, piped to the fab.
  // A recipe with one fluid takes it at the first fluid input, back left of the plant.
  put('water_pump', 85, 13)
  machine('chemical_plant', 85, 14, 'make_acid')
  storage(84, 15, 1, 'sulfur', { sulfur: 200 })
  for (let z = 17; z <= 21; z++) put('pipe', 87, z)
  put('pipe_curve', 87, 22, 1)
  for (const x of [86, 85, 84, 83]) put('pipe', x, 22, 1)
  put('pipe_curve', 82, 22, 3)
  put('generator', 83, 24)
  machine('semiconductor_fab', 81, 23, 'make_semiconductor')
  put('splitter', 82, 25)
  const forBoards = storage(82, 26, 0, null)
  const forAssembler = storage(83, 25, 1, null)
  until('30 Halbleiter', () => w.available('semiconductor') >= 30, 4000)
  research('circuit_boards')

  storage(83, 26, 0, 'plastic', { plastic: 250 })
  storage(81, 27, 1, 'copper_wire', { copper_wire: 300 })
  machine('pcb_line', 82, 27, 'make_pcb')
  expect(w.setOutlet(forBoards, 'semiconductor')).toBe('ok')
  put('splitter', 83, 29)
  storage(83, 30, 0, null)
  until('20 Leiterplatten und 20 Halbleiter', () => w.available('pcb') >= 20 && w.available('semiconductor') >= 20, 4000)
  research('computing')
  expect(w.canBuild('signal_sensor')).toBe(false)
  expect(w.startResearch('programmable_control')).toBe('materials')

  put('generator', 86, 29)
  expect(w.setOutlet(forAssembler, 'semiconductor')).toBe('ok')
  put('curve', 84, 25, 1, true)
  for (const z of [26, 27, 28]) put('belt', 84, z)
  machine('electronics_assembler', 84, 29, 'make_processor')
  storage(85, 31, 0, null)
  step(w, 1200)
  for (const b of w.sorted().filter((b) => b.x >= 71 && catalog[b.kind].mw))
    expect(w.powered(b), b.kind + ' ' + b.x + '/' + b.z).toBe(true)

  const snapshot = encode(w, spawn)
  const restored = decode(snapshot).world
  step(w, 100)
  step(restored, 100)
  expect(JSON.parse(encode(restored, spawn))).toEqual(JSON.parse(encode(w, spawn)))
  w = restored

  // Ten minutes: every change of the electronics stock is a completed batch, nothing appears or vanishes.
  const tracked: Item[] = ['quartz', 'rare_earth_ore', 'coke', ...electronics]
  const start = held(w),
    made = { ...w.produced },
    flow: Bag = {}
  for (let i = 0; i < 6000; i++) {
    w.step()
    for (let j = w.ledger.length - 1; j >= 0 && w.ledger[j].tick === w.tick; j--) {
      add(flow, w.ledger[j].output)
      add(flow, w.ledger[j].consumed, -1)
    }
  }
  const end = held(w)
  for (const k of tracked) expect((end[k] ?? 0) - (start[k] ?? 0), k).toBe(flow[k] ?? 0)
  // Per ten minutes. The wafer station takes 10 silicon/min, so the furnace runs below its 15. The one fab
  // splits its 15 semiconductors between board line and assembler, so both run below their 10 and 5 (D-44).
  const count = (k: Item) => (w.produced[k] ?? 0) - (made[k] ?? 0)
  expect(count('silicon')).toBeGreaterThanOrEqual(99)
  expect(count('silicon')).toBeLessThanOrEqual(101)
  expect(count('silicon_wafer')).toBe(200)
  expect(count('semiconductor')).toBe(150)
  expect(count('pcb')).toBeGreaterThanOrEqual(74)
  expect(count('pcb')).toBeLessThanOrEqual(76)
  expect(count('processor')).toBeGreaterThanOrEqual(37)
  expect(count('processor')).toBeLessThanOrEqual(38)
  expect(w.available('silicon_wafer')).toBeLessThan(300)
}, 30000)

it.each([
  ['silicon_furnace', 'make_silicon', 15],
  ['wafer_station', 'make_wafer', 20],
  ['semiconductor_fab', 'make_semiconductor', 15],
  ['pcb_line', 'make_pcb', 10],
  ['electronics_assembler', 'make_processor', 5],
  ['electronics_assembler', 'make_computer', 4],
  ['electronics_assembler', 'make_sensor', 6],
  ['electronics_assembler', 'make_controller', 4],
] as const)('%s mit %s liefert voll versorgt %i Stück pro Minute (D-44)', (kind, id, perMinute) => {
  const w = new SessionWorld()
  w.researched = [...implemented]
  w.guide.enabled = false
  function put(k: Kind, x: number, z: number, rotation = 0) {
    add(w.inventory, catalog[k].cost)
    expect(w.place({ kind: k, x, z, rotation, left: false }, aim(x, z)), k + ' ' + x + '/' + z).toBe('ok')
    return w.at(x, z)!
  }
  const x = 30,
    z = 16,
    r = recipes[id]
  put('generator', x + 3, z)
  const m = put(kind, x, z)
  expect(w.setRecipe(m, id)).toBe('ok')
  // Back left, back right, left side: the input ports of D-44, one storage per ingredient.
  const feeds: [number, number, number][] = [[x, z - 1, 0], [x + 1, z - 1, 0], [x - 1, z, 1]]
  ;(Object.keys(r.input) as Item[]).forEach((item, i) => {
    const s = put('storage', ...feeds[i])
    expect(w.setOutlet(s, item)).toBe('ok')
    s.input = { [item]: 300 }
  })
  if (r.fluidIn.acid) put('tank', x + 1, z - 1).fluid = { acid: 1_000_000 }
  put('storage', x + 1, z + 2)
  step(w, 600)
  const output = Object.keys(r.output)[0] as Item,
    before = w.produced[output] ?? 0
  // 2400 ticks are a whole number of batches for every recipe here.
  step(w, 2400)
  expect((w.produced[output] ?? 0) - before).toBe(perMinute * 4)
})
