import { expect, it } from 'vitest'
import { catalog, names, portTable, recipes, type Item, type Recipe, type Tech } from '../../src/data/catalog'
import { implemented, techs } from '../../src/data/tech'

const v06Items = ['bearing', 'vehicle_chassis', 'battery_cell', 'freight_container', 'rail', 'locomotive'] as Item[]
const v06Recipes = ['make_bearing', 'make_chassis', 'make_battery_cell', 'make_container', 'make_rail', 'make_locomotive'] as Recipe[]
const v06Techs = ['depots', 'freight_vehicles', 'rail_transport', 'regional_dispatch'] as Tech[]

it('V0.6 Waren haben Namen und je ein Rezept', () => {
  for (const item of v06Items) {
    expect(names[item]).toBeTruthy()
    expect(Object.values(recipes).some((r) => Object.keys(r.output).includes(item))).toBe(true)
  }
})

it('V0.6 Rezepte nutzen vorhandene Maschinen und Waren', () => {
  for (const id of v06Recipes) {
    const r = recipes[id]
    expect(Object.hasOwn(catalog, r.machine)).toBe(true)
    for (const k of [...Object.keys(r.input), ...Object.keys(r.output)]) expect(Object.hasOwn(names, k)).toBe(true)
  }
})

it('V0.6 Technik-Kette: Depots → Frachtfahrzeuge → Schienenverkehr → Regionale Disposition', () => {
  expect(techs.depots.requires).toEqual(['computing'])
  expect(techs.freight_vehicles.requires).toEqual(['depots'])
  expect(techs.rail_transport.requires).toEqual(['freight_vehicles'])
  expect(techs.regional_dispatch.requires).toEqual(['rail_transport', 'programmable_control'])
  expect(implemented.filter((t) => v06Techs.includes(t))).toEqual(['depots', 'freight_vehicles', 'rail_transport', 'regional_dispatch'])
})

it('Frachtdepot ist 2 × 2, braucht keinen Strom und hat drei Anschlüsse', () => {
  expect(catalog.freight_depot.size).toBe(2)
  expect(catalog.freight_depot.mw).toBe(0)
  expect(catalog.freight_depot.unlock).toBe('depots')
  expect(portTable.freight_depot).toEqual([
    { u: 0, v: 0, side: 2, io: 'in' },
    { u: 1, v: 0, side: 2, io: 'in' },
    { u: 1, v: 1, side: 0, io: 'out' },
  ])
})

it('Fahrweg ist 1 × 1, kostet 2 Beton und ist nach Frachtfahrzeugen freigeschaltet', () => {
  expect(catalog.road.size).toBe(1)
  expect(catalog.road.cost).toEqual({ concrete: 2 })
  expect(catalog.road.unlock).toBe('freight_vehicles')
})

it('Lokomotive braucht Elektromotor und Controller, der Container ist nach Depots freigeschaltet', () => {
  expect(Object.keys(recipes.make_locomotive.input)).toEqual(expect.arrayContaining(['electric_motor', 'controller']))
  expect(recipes.make_container.unlock).toBe('depots')
})
