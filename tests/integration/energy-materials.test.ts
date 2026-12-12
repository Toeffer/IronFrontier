import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'
import { spawn } from '../../src/core/terrain'
import { add, catalog, recipes, type Bag, type Item, type Kind, type Recipe, type Tech } from '../../src/data/catalog'
import { techs } from '../../src/data/tech'
import { plan } from '../../src/simulation/planner'
import { SessionWorld } from '../../src/simulation/objectives'
import { decode, encode } from '../../src/persistence/schema'
import type { Building } from '../../src/simulation/world'

const aim = (x: number, z: number) => ({ x, z, range: 0, px: 0, pz: 0 })
const saves = fileURLToPath(new URL('../fixtures/saves/', import.meta.url))
// The generated fixture stands beside the aluminum plant (D-53).
const pose = { ...spawn, x: 150, z: 168 }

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
// A storage with an outlet (none for a collector) and its stock. The test supply stands for earlier tiers.
function store(w: SessionWorld, x: number, z: number, rotation: number, outlet: Item | null, stock: Bag = {}) {
  const b = put(w, 'storage', x, z, rotation)
  if (outlet) expect(w.setOutlet(b, outlet)).toBe('ok')
  add(b.input, stock)
  return b
}
// Every non-pole takes one line; a pole takes any number. The cable costs one copper wire.
function link(w: SessionWorld, a: Building, b: Building) {
  add(w.inventory, { copper_wire: 1 })
  expect(w.connect(a.id, b.id, 0), a.kind + ' ' + b.kind).toBe('ok')
}
function research(w: SessionWorld, tech: Tech) {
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

// Chain positions (D-53): home bauxite field 34/44–45, plant and foundry in the home region, the battery factory
// on the lithium field at 74/15 in the east. Three networks, none joined by a line: plant (A) with a bank,
// foundry (B), battery factory (C).
function build() {
  const w = decode(readFileSync(join(saves, 'v8-070-electronics-contract.json'), 'utf8')).world
  // The research cost lies in a storage of its own, placed before the chain stock so that only it is drawn on.
  store(w, 20, 50, 0, null, { steel_beam: 40, computer: 5, plastic: 20, aluminum_ingot: 40, battery_cell: 40, controller: 10 })
  research(w, 'advanced_alloys')
  research(w, 'grid_storage')
  expect(w.canBuild('storage_bank')).toBe(true)

  // Network A: two bauxite miners feed one port through a merger; coke has the other port from a storage (no mixing, D-53).
  put(w, 'miner', 34, 44, 1)
  put(w, 'belt', 35, 44, 1)
  put(w, 'curve', 36, 44, 1, false)
  put(w, 'curve', 36, 43, 2, true)
  put(w, 'miner', 33, 44, 2)
  put(w, 'belt', 33, 43, 2)
  put(w, 'curve', 33, 42, 2, true)
  for (const x of [34, 35, 36]) put(w, 'belt', x, 42, 1)
  put(w, 'curve', 37, 42, 1, true)
  put(w, 'merger', 37, 43, 1)
  store(w, 37, 45, 1, 'coke', { coke: 300 })
  machine(w, 'aluminum_plant', 38, 43, 1, 'smelt_aluminum')
  for (const x of [41, 42, 43, 44]) put(w, 'belt', x, 44, 1)

  // The foundry takes aluminum from the belt, steel from the west and copper from the north; its output is a collector.
  machine(w, 'alloy_foundry', 45, 43, 1, 'make_alloy')
  store(w, 44, 43, 1, 'steel_ingot', { steel_ingot: 100 })
  store(w, 45, 45, 2, 'copper_ingot', { copper_ingot: 100 })
  store(w, 47, 43, 1, null)

  // Power A: coal from a storage through a splitter into two generators; the plant and the miners draw 70 MW of 80.
  store(w, 42, 38, 1, 'coal', { coal: 300 })
  put(w, 'splitter', 43, 38, 1)
  const gen1 = put(w, 'coal_generator', 44, 38, 1)
  const gen2 = put(w, 'coal_generator', 43, 39, 0)
  const bank = put(w, 'storage_bank', 46, 35)
  const poleA = put(w, 'power_pole', 36, 40)
  const poleA2 = put(w, 'power_pole', 42, 36)
  link(w, w.at(34, 44)!, poleA)
  link(w, w.at(33, 44)!, poleA)
  link(w, w.at(38, 43)!, poleA)
  link(w, poleA, poleA2)
  link(w, gen1, poleA2)
  link(w, gen2, poleA2)
  link(w, bank, poleA2)

  // Power B: one generator for the foundry (30 MW of 40).
  store(w, 49, 44, 3, 'coal', { coal: 300 })
  const genB = put(w, 'coal_generator', 48, 44, 3)
  const poleB = put(w, 'power_pole', 50, 40)
  link(w, genB, poleB)
  link(w, w.at(45, 43)!, poleB)

  // Network C: lithium miner, belts into the battery factory's back ports, stock on the left and the back-right.
  put(w, 'miner', 75, 15, 0)
  put(w, 'belt', 75, 16, 0)
  put(w, 'belt', 75, 17, 0)
  machine(w, 'battery_factory', 74, 18, 0, 'make_battery')
  store(w, 74, 17, 0, 'battery_cell', { battery_cell: 100 })
  store(w, 73, 18, 1, 'pcb', { pcb: 50 })
  store(w, 73, 19, 1, 'aluminum_ingot', { aluminum_ingot: 100 })
  store(w, 75, 20, 0, null)
  store(w, 77, 17, 1, 'coal', { coal: 300 })
  const genC = put(w, 'coal_generator', 78, 17, 1)
  const poleC = put(w, 'power_pole', 77, 20)
  link(w, genC, poleC)
  link(w, w.at(75, 15)!, poleC)
  link(w, w.at(74, 18)!, poleC)
  return w
}

it('Materialketten und Netzspeicher: Raten, Materialbilanz, Energiebilanz und Neuladen bei Tick 3000 (D-53)', { timeout: 300000 }, () => {
  const w = build()
  for (let i = 0; i < 600; i++) w.step()
  for (const [x, z] of [[38, 43], [45, 43], [74, 18], [34, 44], [33, 44], [75, 15]] as const)
    expect(w.powered(w.at(x, z)!), x + '/' + z).toBe(true)
  const bankId = w.at(46, 35)!.id
  // Bank charge moved this tick (MW), read right after the step that booked it.
  const energy = () => w.gridPlan.get(w.network.get(bankId)!)?.charged ?? 0

  // Ten simulated minutes with the ledger of every tick; a reload after 3000 ticks, then both worlds must match tick by tick.
  const tracked: Item[] = ['bauxite', 'lithium_ore', 'aluminum_ingot', 'advanced_alloy', 'battery']
  const start = held(w),
    made = { ...w.produced },
    flow: Bag = {},
    used: Bag = {}
  const charge0 = w.at(46, 35)!.charge!
  let charged = 0
  const step = (world: SessionWorld) => {
    world.step()
    for (let j = world.ledger.length - 1; j >= 0 && world.ledger[j].tick === world.tick; j--) {
      add(flow, world.ledger[j].output)
      add(flow, world.ledger[j].consumed, -1)
      add(used, world.ledger[j].consumed)
    }
  }
  for (let i = 0; i < 3000; i++) {
    step(w)
    charged += energy()
  }
  const saved = encode(w, pose)
  const copy = decode(saved).world
  for (let i = 0; i < 3000; i++) {
    step(w)
    charged += energy()
    copy.step()
    // Compared as objects: the key order of a reloaded job differs from the live one, the state does not.
    expect(JSON.parse(encode(copy, pose)), 'Tick ' + w.tick).toEqual(JSON.parse(encode(w, pose)))
  }

  const end = held(w)
  for (const k of tracked) expect((end[k] ?? 0) - (start[k] ?? 0), k).toBe(flow[k] ?? 0)
  const count = (k: Item) => (w.produced[k] ?? 0) - (made[k] ?? 0)
  // Ten minutes at the catalog rates: 600 / ticks per minute (plant 10 ingots, foundry 5 modules, factory 2.5 batteries).
  const minutes = 10
  expect(count('aluminum_ingot')).toBe((600 / recipes.smelt_aluminum.ticks) * minutes)
  expect(count('advanced_alloy')).toBe((600 / recipes.make_alloy.ticks) * minutes)
  expect(count('battery')).toBe((600 / recipes.make_battery.ticks) * minutes)
  // Literal recipe inputs (D-53), so a changed catalog amount fails here and not only in the fixture decode.
  expect(used.bauxite).toBe(4 * count('aluminum_ingot'))
  expect(used.lithium_ore).toBe(4 * count('battery'))
  // Generation 80 MW minus the 70 MW load of the plant and its two miners leaves 10 MW for the bank, every tick.
  expect(charged).toBe(10 * 6000)
  // 90 kJ per MW and tick (D-52) as a literal: 60,000 MW ticks store 5.4 million kJ.
  expect(w.at(46, 35)!.charge! - charge0).toBe(5_400_000)
})

it('Planer kennt die neuen Rezepte und den 60-MW-Aluminiumwerk', () => {
  expect(plan('aluminum_ingot', 10).machines).toContainEqual(expect.objectContaining({ recipe: 'smelt_aluminum', whole: 1, mw: 60 }))
  expect(plan('advanced_alloy', 5).machines).toContainEqual(expect.objectContaining({ recipe: 'make_alloy', whole: 1, mw: 30 }))
  expect(plan('battery', 2.5).machines).toContainEqual(expect.objectContaining({ recipe: 'make_battery', whole: 1, mw: 20 }))
})

// Writes the V0.7 energy save (schema 13) after the same ten minutes; run with IRON_FRONTIER_ENERGY_FIXTURE=1.
it.skipIf(!process.env.IRON_FRONTIER_ENERGY_FIXTURE)('erzeugt tests/fixtures/saves/v13-120-energy-materials.json', { timeout: 300000 }, () => {
  const w = build()
  for (let i = 0; i < 6600; i++) w.step()
  writeFileSync(join(saves, 'v13-120-energy-materials.json'), encode(w, pose) + '\n')
})
