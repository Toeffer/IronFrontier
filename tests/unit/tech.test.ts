import { expect, it } from 'vitest'
import { catalog, recipes, type Tech } from '../../src/data/catalog'
import { implemented, techs, unlocks } from '../../src/data/tech'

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
// V0.9 (D-62): regional_mapping is implemented; the three after it are data only.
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

it('T05 verlangt für implementierte Knoten nur implementierte Voraussetzungen', () => {
  for (const id of implemented)
    for (const r of techs[id].requires) expect(implemented).toContain(r)
})

it('T05 implementiert alle Knoten der Fertigung und Chemie', () => {
  expect([...implemented].sort()).toEqual([...ids, ...v04, ...v05, ...v06, ...v07, ...v08, 'regional_mapping', 'interregional_exchange'].sort())
})

it('T05 schaltet jede Technologie über Katalog oder Zusatztext frei', () => {
  for (const id of ids) expect(unlocks(id).length).toBeGreaterThan(0)
  for (const b of Object.values(catalog))
    if (b.unlock) expect(Object.keys(techs)).toContain(b.unlock)
  for (const r of Object.values(recipes))
    if (r.unlock) expect(Object.keys(techs)).toContain(r.unlock)
})
