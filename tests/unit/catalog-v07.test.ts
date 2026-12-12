import { expect, it } from 'vitest'
import { catalog, CONTENT_VERSION, names, portTable, recipes, type Item, type Recipe, type Tech } from '../../src/data/catalog'
import { energyTechs, implemented, techs } from '../../src/data/tech'

const v07Items = [
  'bauxite', 'lithium_ore', 'uranium_ore', 'aluminum_ingot', 'advanced_alloy',
  'battery', 'turbine_component', 'shielding', 'nuclear_fuel', 'spent_fuel',
] as Item[]
// Raw resources are mined; spent fuel comes from the reactor (package C), not from a recipe.
const rawOrReactor = ['bauxite', 'lithium_ore', 'uranium_ore', 'spent_fuel'] as Item[]
const v07Recipes = [
  'smelt_aluminum', 'make_alloy', 'make_turbine_component', 'make_battery',
  'make_shielding', 'make_nuclear_fuel', 'recover_fuel',
] as Recipe[]
const v07Techs = ['advanced_alloys', 'grid_storage', 'nuclear_fuel', 'fission'] as Tech[]

it('V0.7 Waren haben Namen und ein Rezept, außer Rohstoffen und Abgebranntem Brennelement', () => {
  for (const item of v07Items) {
    expect(names[item]).toBeTruthy()
    if (rawOrReactor.includes(item)) continue
    expect(Object.values(recipes).some((r) => Object.keys(r.output).includes(item))).toBe(true)
  }
})

it('V0.7 Rezepte nutzen vorhandene Maschinen und Waren', () => {
  for (const id of v07Recipes) {
    const r = recipes[id]
    expect(Object.hasOwn(catalog, r.machine)).toBe(true)
    for (const k of [...Object.keys(r.input), ...Object.keys(r.output)]) expect(Object.hasOwn(names, k)).toBe(true)
  }
})

it('V0.7 Technik-Kette: Legierungen → Netzspeicher, Legierungen → Kernbrennstoff → Kernspaltung', () => {
  expect(techs.advanced_alloys.requires).toEqual(['industrial_chemistry', 'computing'])
  expect(techs.grid_storage.requires).toEqual(['advanced_alloys'])
  expect(techs.nuclear_fuel.requires).toEqual(['advanced_alloys'])
  expect(techs.fission.requires).toEqual(['nuclear_fuel'])
  expect(techs.advanced_alloys.ticks).toBe(1200)
  expect(techs.fission.ticks).toBe(1800)
  expect(energyTechs).toEqual(v07Techs)
})

it('V0.7 Energietechnik: Legierungen, Netzspeicher, Kernbrennstoff und Kernspaltung sind implementiert (D-53, D-54)', () => {
  expect(implemented.filter((t) => v07Techs.includes(t))).toEqual(['advanced_alloys', 'grid_storage', 'nuclear_fuel', 'fission'])
})

it('V0.7 Gebäude haben Größe, Leistung und Freischaltung wie im Plan', () => {
  const plan = [
    ['aluminum_plant', 3, 60, 'advanced_alloys'],
    ['alloy_foundry', 2, 30, 'advanced_alloys'],
    ['battery_factory', 2, 20, 'grid_storage'],
    ['storage_bank', 2, 0, 'grid_storage'],
    ['fuel_plant', 3, 40, 'nuclear_fuel'],
    ['reactor', 3, 0, 'fission'],
    ['cooling_station', 2, 10, 'fission'],
    ['spent_fuel_store', 2, 0, 'fission'],
  ] as const
  for (const [kind, size, mw, unlock] of plan) {
    expect(catalog[kind].size).toBe(size)
    expect(catalog[kind].mw).toBe(mw)
    expect(catalog[kind].unlock).toBe(unlock)
  }
})

it('V0.7 Speicherbank hat keine Warenanschlüsse; Inhaltsversion 15', () => {
  expect(portTable.storage_bank).toBeUndefined()
  expect(CONTENT_VERSION).toBe(15)
})
