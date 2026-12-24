import { expect, it } from 'vitest'
import { catalog, items, recipes, type Tech } from '../../src/data/catalog'
import { recipesFor } from '../../src/data/industrial'
import { implemented, itemTechs, techs, unlocks } from '../../src/data/tech'

const ids: Tech[] = [
  'surveying',
  'civil_works',
  'logistics_1',
  'coal_processing',
  'power_grid',
  'steelmaking',
  'advanced_fabrication',
  'assembly',
  'industrial_electrics',
  'logistics_2',
  'process_recovery',
  'industrial_mastery',
]
const v04: Tech[] = ['fluid_handling', 'oil_extraction', 'refining', 'polymers', 'industrial_chemistry']
const v05: Tech[] = ['silicon_processing', 'semiconductors', 'circuit_boards', 'computing', 'programmable_control']
const v06: Tech[] = ['depots', 'freight_vehicles', 'rail_transport', 'regional_dispatch']
const v07: Tech[] = ['advanced_alloys', 'grid_storage', 'nuclear_fuel', 'fission']
// V0.8 (D-58): data only in package A, not yet implemented.
const v08: Tech[] = ['settlement_services', 'water_and_food', 'housing', 'civic_industry', 'urban_planning']
// V0.9 (D-66): only coordination is still data-only.
const v09: Tech[] = ['regional_mapping', 'interregional_exchange', 'planetary_grid', 'planetary_coordination']

it('T05 kennt alle zwölf V0.3-Technologien eindeutig', () => {
  expect(Object.keys(techs).sort()).toEqual([...ids, ...v04, ...v05, ...v06, ...v07, ...v08, ...v09].sort())
  expect(new Set(ids).size).toBe(12)
})

it('T05 verweist nur auf existierende Voraussetzungen und ist kreisfrei', () => {
  for (const id of ids) for (const r of techs[id].requires) expect(ids).toContain(r)
  const done = new Set<Tech>()
  let progress = true
  while (progress) {
    progress = false
    for (const id of ids)
      if (!done.has(id) && techs[id].requires.every((r) => done.has(r))) {
        done.add(id)
        progress = true
      }
  }
  expect(done.size).toBe(ids.length)
})

// D-99: Schienenverkehr kostete Schienen, deren Rezept er erst freischaltete; elf Forschungen waren damit unerreichbar.
it.each(['legacy', 'industrial'] as const)('D-99: aus Rohstoffen sind alle Forschungen, Gebäude und Waren erreichbar · %s', (profile) => {
  const have = new Set<string>([
    'iron_ore', 'copper_ore', 'coal', 'limestone', 'sulfur', 'salt', 'quartz', 'rare_earth_ore', 'bauxite', 'lithium_ore',
    'uranium_ore', 'biomass', 'water', 'crude_oil',
  ])
  const done = new Set<string>(),
    built = new Set<string>(),
    all = (bag: object) => Object.keys(bag).every((k) => have.has(k))
  // Die Handfertigung am Start liefert, was die ersten Maschinen kosten.
  for (const item of ['iron_ingot', 'copper_ingot', 'iron_plate', 'iron_rod', 'copper_wire']) have.add(item)
  for (let size = -1; size !== have.size + done.size + built.size; ) {
    size = have.size + done.size + built.size
    for (const [kind, b] of Object.entries(catalog)) if ((!b.unlock || done.has(b.unlock)) && all(b.cost)) built.add(kind)
    for (const r of Object.values(recipesFor(profile)))
      if ((!r.unlock || done.has(r.unlock)) && built.has(r.machine) && all(r.input) && all(r.fluidIn))
        for (const k of [...Object.keys(r.output), ...Object.keys(r.fluidOut)]) have.add(k)
    if (built.has('reactor') && have.has('nuclear_fuel')) have.add('spent_fuel')
    for (const t of implemented) if (techs[t].requires.every((p) => done.has(p)) && all(techs[t].cost)) done.add(t)
  }
  expect(implemented.filter((t) => !done.has(t))).toEqual([])
  expect(Object.keys(catalog).filter((k) => !built.has(k))).toEqual([])
  expect(items.filter((k) => !have.has(k))).toEqual([])
})

it('D-99: nennt die Forschung, ohne die eine fehlende Ware nicht herstellbar ist', () => {
  expect(itemTechs({ battery_cell: 40, controller: 10, aluminum_ingot: 1 }, ['advanced_alloys', 'silicon_processing'])).toEqual([
    'freight_vehicles', 'programmable_control',
  ])
  expect(itemTechs(techs.grid_storage.cost, ['advanced_alloys', 'freight_vehicles', 'programmable_control'])).toEqual([])
  expect(itemTechs({ iron_plate: 5, iron_ore: 5 }, [])).toEqual([])
})

it('T05 verlangt für implementierte Knoten nur implementierte Voraussetzungen', () => {
  for (const id of implemented)
    for (const r of techs[id].requires) expect(implemented).toContain(r)
})

it('T05 implementiert alle Knoten der Fertigung und Chemie', () => {
  expect([...implemented].sort()).toEqual([...ids, ...v04, ...v05, ...v06, ...v07, ...v08, ...v09].sort())
})

it('T05 schaltet jede Technologie über Katalog oder Zusatztext frei', () => {
  for (const id of ids) expect(unlocks(id).length).toBeGreaterThan(0)
  for (const b of Object.values(catalog))
    if (b.unlock) expect(Object.keys(techs)).toContain(b.unlock)
  for (const r of Object.values(recipes))
    if (r.unlock) expect(Object.keys(techs)).toContain(r.unlock)
})
