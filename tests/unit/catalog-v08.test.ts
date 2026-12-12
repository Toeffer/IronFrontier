import { expect, it } from 'vitest'
import { catalog, CONTENT_VERSION, names, portTable, recipes, type Item, type Recipe } from '../../src/data/catalog'
import { fluidNames, fluidPorts } from '../../src/data/fluids'
import { deposits } from '../../src/core/terrain'
import { implemented, settlementPlayableTechs, settlementTechs, techs } from '../../src/data/tech'
import { settlementSpec } from '../../src/simulation/settlement'

const newItems = { biomass: 'Biomasse', food: 'Nahrung', construction_kit: 'Baukit', consumer_goods: 'Konsumgüter' }
const newRecipes = ['grow_biomass', 'treat_water', 'make_food', 'make_construction_kit', 'make_consumer_goods'] as const

it('V0.8 (D-58): Inhaltsversion 17 und die vier Güter mit deutschen Namen', () => {
  expect(CONTENT_VERSION).toBe(17)
  for (const [id, label] of Object.entries(newItems)) expect(names[id as Item]).toBe(label)
})

it('V0.8: Trinkwasser ist ein Fluid in mL, und die Anlagen haben ihre Fluidanschlüsse', () => {
  expect(fluidNames.potable_water).toBe('Trinkwasser')
  expect(fluidPorts.water_treatment).toEqual([
    { u: 0, v: 0, side: 2, io: 'in' },
    { u: 1, v: 1, side: 0, io: 'out' },
  ])
  expect(fluidPorts.farm).toEqual([{ u: 1, v: 0, side: 2, io: 'in' }])
  // V0.8 (D-59): the water port moved to the middle of the right edge, clear of the item ports on the back.
  expect(fluidPorts.supply_hub).toEqual([{ u: 2, v: 1, side: 1, io: 'in' }])
})

it('V0.8: die fünf Rezepte mit Maschine, Ein- und Ausgang, Zeit und Freischaltung', () => {
  const r = (id: Recipe) => recipes[id]
  expect(r('grow_biomass')).toMatchObject({ label: 'Biomasse anbauen', machine: 'farm', input: {}, output: { biomass: 4 }, ticks: 240, unlock: 'water_and_food', fluidIn: { water: 1000 } })
  expect(r('treat_water')).toMatchObject({ label: 'Wasser aufbereiten', machine: 'water_treatment', input: {}, output: {}, ticks: 60, unlock: 'water_and_food', fluidIn: { water: 2400 }, fluidOut: { potable_water: 2000 } })
  expect(r('make_food')).toMatchObject({ label: 'Nahrung herstellen', machine: 'food_factory', input: { biomass: 4, salt: 1 }, output: { food: 4 }, ticks: 240, unlock: 'water_and_food' })
  expect(r('make_construction_kit')).toMatchObject({ label: 'Baukit fertigen', machine: 'assembler', input: { steel_plate: 2, concrete: 2, frame: 1 }, output: { construction_kit: 1 }, ticks: 120, unlock: 'housing' })
  expect(r('make_consumer_goods')).toMatchObject({ label: 'Konsumgüter fertigen', machine: 'consumer_goods_factory', input: { plastic: 2, aluminum_ingot: 1, pcb: 1 }, output: { consumer_goods: 2 }, ticks: 300, unlock: 'civic_industry' })
})

it('V0.8: die sechs Gebäude mit Kosten, Leistung, Größe und Freischaltung', () => {
  expect(catalog.farm).toMatchObject({ label: 'Farm', cost: { iron_plate: 20, iron_rod: 20, concrete: 20 }, mw: 6, size: 3, unlock: 'water_and_food' })
  expect(catalog.water_treatment).toMatchObject({ label: 'Wasseraufbereitung', cost: { steel_plate: 10, concrete: 20, electric_motor: 2, controller: 1 }, mw: 8, size: 2, unlock: 'water_and_food' })
  expect(catalog.food_factory).toMatchObject({ label: 'Nahrungsmittelfabrik', cost: { steel_plate: 10, frame: 6, electric_motor: 2 }, mw: 10, size: 2, unlock: 'water_and_food' })
  expect(catalog.supply_hub).toMatchObject({ label: 'Versorgungshub', cost: { steel_beam: 30, concrete: 40, frame: 10, controller: 4 }, mw: 1, size: 3, unlock: 'settlement_services' })
  expect(catalog.housing_module).toMatchObject({ label: 'Wohnmodul', cost: { construction_kit: 50, steel_beam: 10 }, mw: 1, size: 2, unlock: 'housing' })
  expect(catalog.consumer_goods_factory).toMatchObject({ label: 'Konsumgüterfabrik', cost: { steel_plate: 20, frame: 10, controller: 4, cable: 10 }, mw: 12, size: 2, unlock: 'civic_industry' })
})

it('V0.8: Ports der neuen Anlagen', () => {
  expect(portTable.farm).toEqual([{ u: 1, v: 2, side: 0, io: 'out' }])
  expect(portTable.food_factory).toEqual(portTable.silicon_furnace)
  expect(portTable.consumer_goods_factory).toEqual(portTable.assembler)
  expect(portTable.supply_hub).toEqual([
    { u: 0, v: 0, side: 2, io: 'in' },
    { u: 1, v: 0, side: 2, io: 'in' },
    { u: 2, v: 0, side: 2, io: 'in' },
  ])
  expect(portTable.housing_module).toBeUndefined()
  expect(portTable.water_treatment).toBeUndefined()
})

it('V0.8: die fünf Techniken stehen in der Reihenfolge der Spezifikation; vier sind in implemented, Stadtplanung nicht', () => {
  expect(settlementTechs).toEqual(['settlement_services', 'water_and_food', 'housing', 'civic_industry', 'urban_planning'])
  expect(techs.settlement_services).toMatchObject({ label: 'Siedlungsversorgung', requires: ['regional_dispatch', 'grid_storage'], cost: { steel_beam: 40, battery: 10, computer: 10 }, ticks: 1200, extras: ['Versorgungshub gründet die Pioniersiedlung in der Ostregion'] })
  expect(techs.water_and_food).toMatchObject({ requires: ['settlement_services'], cost: { concrete: 40, pcb: 10, electric_motor: 10 }, ticks: 1200 })
  expect(techs.housing).toMatchObject({ requires: ['water_and_food'], cost: { steel_beam: 40, concrete: 60, frame: 20 }, ticks: 1200 })
  expect(techs.civic_industry).toMatchObject({ requires: ['housing'], cost: { plastic: 40, aluminum_ingot: 20, controller: 10 }, ticks: 1200, extras: ['Komfortstufe 2: die Siedlung verlangt Konsumgüter'] })
  expect(techs.urban_planning).toMatchObject({ label: 'Stadtplanung', requires: ['civic_industry'], cost: { computer: 20, advanced_alloy: 10, concrete: 80 }, ticks: 1800, extras: ['Notversorgung und Priorität für die Siedlung'] })
  // V0.8 (D-59): the first four are playable; urban_planning waits for package C.
  for (const tech of settlementPlayableTechs) expect(implemented).toContain(tech)
  expect(implemented).not.toContain('urban_planning')
})

it('V0.8: jede neue Zutat ist aus früherem Inhalt herstellbar oder ein Vorkommen (in Reihenfolge)', () => {
  const produced = new Set<Item>()
  for (const [id, r] of Object.entries(recipes)) if (!(newRecipes as readonly string[]).includes(id)) for (const k of Object.keys(r.output)) produced.add(k as Item)
  const mined = new Set(deposits.map((d) => d.item))
  // The chain is walked in order: biomass comes from grow_biomass, which comes before make_food.
  for (const id of newRecipes) {
    for (const input of Object.keys(recipes[id].input) as Item[]) expect(produced.has(input) || mined.has(input), input).toBe(true)
    for (const k of Object.keys(recipes[id].output)) produced.add(k as Item)
  }
})

it('V0.8: Ausbeute der Kette passt zum Bedarf je 100 Einwohner und Minute (600 Ticks)', () => {
  const perMinute = (id: Recipe, amount: number) => (600 / recipes[id].ticks) * amount
  // One farm plus one food factory: 10 biomass in, 10 food out per minute.
  expect(perMinute('grow_biomass', 4)).toBe(10)
  expect(perMinute('make_food', 4)).toBe(10)
  expect(settlementSpec.demand.food).toBe(10)
  // One treatment plant: 20 L potable water per minute.
  expect(perMinute('treat_water', 2000)).toBe(20000)
  expect(settlementSpec.demand.potable_water).toBe(20000)
  // One goods factory: 4 goods per minute.
  expect(perMinute('make_consumer_goods', 2)).toBe(4)
  expect(settlementSpec.demand.consumer_goods).toBe(4)
})
