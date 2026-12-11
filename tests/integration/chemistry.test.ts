import { readFileSync, writeFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { spawn } from '../../src/core/terrain'
import { add, catalog, recipes, type Kind, type Recipe, type Tech } from '../../src/data/catalog'
import { addFluid, fluidLimits, fluids, pumpFluid, type FluidBag } from '../../src/data/fluids'
import { techs } from '../../src/data/tech'
import { decode, encode } from '../../src/persistence/schema'
import type { SessionWorld } from '../../src/simulation/objectives'
import { statistics } from '../../src/simulation/statistics'

function step(w: SessionWorld, ticks: number) {
  for (let i = 0; i < ticks; i++) w.step()
}

function held(w: SessionWorld) {
  const stock: FluidBag = {}
  for (const b of w.sorted()) {
    addFluid(stock, b.fluid ?? {})
    addFluid(stock, b.job?.fluid ?? {})
  }
  return stock
}

it('verarbeitet Öl und Wasser nach V0.3 über alle sechs Chemie-Rezepte mit erhaltener Stoffbilanz', () => {
  const v3 = readFileSync(new URL('../fixtures/saves/v6-050-phase-c-delivery.json', import.meta.url), 'utf8')
  let w = decode(v3).world
  expect(w.deliverPhase('electric_motor', 30)).toBe(30)
  expect(w.completedPhases).toHaveLength(3)

  function put(kind: Kind, x: number, z: number, rotation = 0, left = false) {
    // Test supply represents construction stock from the previous tier.
    add(w.inventory, catalog[kind].cost)
    expect(w.place({ kind, x, z, rotation, left }, { x, z, range: 0, px: 0, pz: 0 }), kind + ' ' + x + '/' + z).toBe('ok')
    return w.at(x, z)!
  }
  function select(kind: Kind, x: number, z: number, recipe: Recipe, rotation = 0) {
    const b = put(kind, x, z, rotation)
    expect(w.setRecipe(b, recipe)).toBe('ok')
    return b
  }
  function research(tech: Tech) {
    for (const k of Object.keys(techs[tech].cost) as (keyof typeof w.inventory)[])
      if (k !== 'plastic') w.inventory[k] = techs[tech].cost[k]
    expect(w.startResearch(tech)).toBe('ok')
    step(w, techs[tech].ticks)
    expect(w.researched).toContain(tech)
  }
  expect(w.startResearch('refining')).toBe('prerequisite')
  expect(w.canBuild('refinery')).toBe(false)
  expect(w.craft('make_plastic')).toBe('recipe')
  research('fluid_handling')
  research('oil_extraction')
  research('refining')
  put('generator', 77, 23)
  put('generator', 74, 31)
  put('generator', 84, 32)
  put('oil_pump', 79, 23)
  put('pipe', 79, 24)
  select('refinery', 78, 25, 'refine_crude')
  put('tank', 80, 28)
  put('pipe_curve', 80, 29)
  put('pipe_curve', 81, 29, 1, true)
  select('refinery', 80, 30, 'make_fuel')
  put('fuel_storage', 80, 33)

  research('polymers')
  select('polymer_plant', 77, 28, 'make_plastic')
  put('storage', 77, 31)
  put('pipe_curve', 79, 31, 0, true)
  put('pipe_curve', 78, 31, 3)
  select('refinery', 77, 32, 'recover_residue')
  put('tank', 77, 35)
  step(w, 1700)
  const plastic = w.at(77, 31)!
  expect(plastic.input.plastic).toBeGreaterThanOrEqual(30)
  const beforeResearch = plastic.input.plastic!
  research('industrial_chemistry')
  expect((plastic.input.plastic ?? 0) - (w.produced.plastic ?? 0)).toBe(-30)
  expect(w.produced.plastic).toBeGreaterThanOrEqual(beforeResearch)
  expect(w.demolish(plastic.id, 0)).toBe('ok')
  put('polymer_depot', 77, 31)

  put('generator', 77, 42)
  put('generator', 87, 47)
  put('generator', 88, 41)
  put('oil_pump', 84, 47, 2)
  select('refinery', 83, 44, 'refine_crude', 2)
  put('tank', 83, 43)
  put('pipe_curve', 85, 43, 2, true)
  put('pipe_curve', 86, 43, 1)
  put('pipe', 86, 42)
  select('chemical_plant', 84, 39, 'make_rubber', 2)
  put('polymer_depot', 86, 38, 2)
  put('miner', 83, 38, 1)
  put('belt', 84, 38, 1)
  put('curve', 85, 38, 1)
  put('curve', 85, 37, 2, true)
  put('belt', 86, 37, 1)
  put('curve', 87, 37, 1, true)
  put('belt', 87, 38)
  put('belt', 87, 39)
  put('curve', 87, 40, 0, true)

  put('water_pump', 75, 37, 1)
  put('pipe', 76, 37, 1)
  put('pipe_curve', 77, 37, 1, true)
  put('pipe', 77, 38)
  select('chemical_plant', 77, 39, 'make_acid')
  put('miner', 76, 44, 2)
  for (const z of [43, 42, 41]) put('belt', 76, z, 2)
  put('curve', 76, 40, 2, true)
  put('pipe_curve', 79, 42)
  for (const x of [80, 81, 82, 83]) put('pipe', x, 42, 1)
  put('pipe_curve', 84, 42, 1)
  step(w, 701)
  for (const b of w.sorted().filter((b) => b.x >= 71 && catalog[b.kind].mw))
    expect(w.powered(b), b.kind + ' ' + b.x + '/' + b.z).toBe(true)
  const snapshot = encode(w, spawn)
  const restored = decode(snapshot).world
  const continuous = w
  step(continuous, 100)
  step(restored, 100)
  expect(JSON.parse(encode(restored, spawn))).toEqual(JSON.parse(encode(continuous, spawn)))
  w = restored

  const expected = held(w)
  const pumps = w.sorted().filter((b) => pumpFluid[b.kind])
  const priorPlastic = w.produced.plastic ?? 0
  const priorRubber = w.produced.rubber ?? 0
  for (let i = 0; i < 6000; i++) {
    for (const b of pumps) {
      const medium = pumpFluid[b.kind]!
      if (w.powered(b))
        addFluid(expected, { [medium]: Math.min(fluidLimits.pump, fluidLimits.pumpBuffer - (b.fluid?.[medium] ?? 0)) })
    }
    w.step()
    for (let j = w.ledger.length - 1; j >= 0 && w.ledger[j].tick === w.tick; j--) {
      const entry = w.ledger[j]
      addFluid(expected, entry.fluidIn ?? {}, -1)
      addFluid(expected, entry.fluidOut ?? {})
    }
  }
  const actual = held(w)
  for (const f of fluids) expect(actual[f] ?? 0, f).toBe(expected[f] ?? 0)
  expect(w.spills.size).toBe(0)
  expect((w.produced.plastic ?? 0) - priorPlastic).toBe(200)
  expect((w.produced.rubber ?? 0) - priorRubber).toBe(40)
  expect(w.at(80, 33)?.fluid?.fuel).toBeGreaterThanOrEqual(100_000)
  expect(w.at(77, 35)?.fluid?.heavy_oil).toBeGreaterThan(0)
  const stats = statistics(w, 3000, { fluid: 'light_oil' })
  expect(stats.recipes.map((r) => r.recipe)).toEqual(['refine_crude', 'make_plastic', 'make_rubber'])
  expect(stats.fluids).toMatchObject([{ fluid: 'light_oil', produced: 60, consumed: 60, balance: 0 }])
  expect(stats.recipes[0].fluidRates).toEqual([
    { fluid: 'light_oil', actual: 60, target: 80 },
    { fluid: 'heavy_oil', actual: 30, target: 40 },
  ])
  expect(Object.values(recipes).filter((r) => r.unlock === 'industrial_chemistry')).toHaveLength(2)
  step(w, 2000)
  expect(w.available('plastic', 'polymer_depot')).toBeGreaterThanOrEqual(100)
  expect(w.available('rubber', 'polymer_depot')).toBeGreaterThanOrEqual(50)
  expect(w.deliverPolymer('plastic', 40)).toBe(40)
  expect(w.deliverFuel(15_500)).toBe(15_500)
  const atStation = { ...spawn, x: 121.5, yaw: -Math.PI / 2, pitch: 0.12 }
  const deliverySave = encode(w, atStation)
  if (process.env.IRON_FRONTIER_CHEMISTRY_FIXTURE)
    writeFileSync(process.env.IRON_FRONTIER_CHEMISTRY_FIXTURE, deliverySave + '\n')
  w = decode(deliverySave).world
  expect(w.chemistry).toEqual({ polymers: { plastic: 40 }, fuelMl: 15_500 })
  expect(w.chemistryComplete).toBe(false)
  expect(w.deliverPolymer('plastic', 1000)).toBe(60)
  expect(w.deliverPolymer('rubber', 1000)).toBe(50)
  expect(w.deliverFuel(1_000_000)).toBe(84_500)
  expect(w.chemistryComplete).toBe(true)
  expect(w.deliverFuel(1)).toBe(0)
  expect(w.deliverPolymer('plastic', 1)).toBe(0)
  expect(decode(encode(w, atStation)).world.chemistryComplete).toBe(true)
})
