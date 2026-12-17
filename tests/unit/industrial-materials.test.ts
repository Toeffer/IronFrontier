import { expect, it } from 'vitest'
import { items, kitContents, recipes, type Bag, type Recipe } from '../../src/data/catalog'
import { payloadsFor, recipesFor } from '../../src/data/industrial'
import { cargoLoad, industrialMaterials, materialSpecs } from '../../src/data/materials'
import { truck } from '../../src/data/vehicles'

const netGrams = (bag: Bag) => items.reduce((grams, item) => grams + (bag[item] ?? 0) * industrialMaterials[item].netGrams, 0)

it('gibt für jedes Gebinde ganzzahlige Grundwerte und binär exakt darstellbare Transportwerte an', () => {
  expect(Object.keys(industrialMaterials)).toEqual(items)
  const payloads = payloadsFor('industrial')
  expect(Object.keys(payloads)).toEqual(items)
  for (const item of items) {
    const spec = industrialMaterials[item]
    for (const value of [spec.netGrams, spec.packagingGrams, spec.grossGrams, spec.volumeMl, spec.unitsPerBundle]) {
      expect(Number.isSafeInteger(value), item).toBe(true)
      expect(value, item).toBeGreaterThan(0)
    }
    expect(spec.grossGrams, item).toBe(spec.netGrams + spec.packagingGrams)
    expect(spec.grossGrams % 500, item).toBe(0)
    expect(spec.volumeMl % 1000, item).toBe(0)
    expect(spec.materialClass, item).toBeTruthy()
    expect(spec.storage, item).toBeTruthy()
    expect(payloads[item], item).toEqual({ kg: spec.grossGrams / 1000, litres: spec.volumeMl / 1000 })
    expect(payloads[item].kg, item).toBeLessThanOrEqual(truck.payload.kg)
    expect(payloads[item].litres, item).toBeLessThanOrEqual(truck.payload.litres)
  }
})

it('rechnet Fracht und Reservierung einschließlich Verpackung im gewählten Regelprofil', () => {
  const cargo = { iron_ore: 2, iron_rod: 1 }
  const reservation = { iron_ore: 1, steel_beam: 1 }
  expect(payloadsFor('legacy')).toBe(materialSpecs)
  expect(cargoLoad(cargo, reservation)).toEqual({ kg: 487, litres: 249 })
  expect(cargoLoad(cargo, reservation, 'legacy')).toEqual({ kg: 487, litres: 249 })
  expect(cargoLoad(cargo, reservation, 'industrial')).toEqual({ kg: 264.5, litres: 159 })
  expect(cargoLoad(cargo, undefined, 'industrial')).toEqual({ kg: 109.5, litres: 64 })
  expect(cargoLoad({}, reservation, 'industrial')).toEqual({ kg: 155, litres: 95 })
  expect(cargoLoad({}, {}, 'industrial')).toEqual({ kg: 0, litres: 0 })
})

it('verwendet die geplanten Nettomassen und ändert ausschließlich drei Rezeptmengen', () => {
  expect(netGrams({ iron_ore: 1 })).toBe(50_000)
  expect(netGrams({ copper_ore: 1 })).toBe(50_000)
  expect(netGrams({ iron_ingot: 1 })).toBe(25_000)
  expect(netGrams({ copper_ingot: 1 })).toBe(25_000)
  expect(netGrams({ steel_ingot: 1 })).toBe(25_000)
  expect(netGrams({ iron_plate: 1 })).toBe(25_000)
  expect(netGrams({ iron_rod: 1 })).toBe(5_000)
  expect(netGrams({ steel_beam: 1 })).toBe(100_000)
  expect(netGrams({ coal: 1 })).toBe(25_000)
  expect(netGrams({ limestone: 1 })).toBe(25_000)
  expect(netGrams({ concrete: 1 })).toBe(50_000)
  expect(netGrams({ biomass: 1 })).toBe(10_000)

  expect(recipesFor('legacy')).toBe(recipes)
  expect(recipesFor('industrial')).toEqual({
    ...recipes,
    make_plate: { ...recipes.make_plate, input: { iron_ingot: 1 } },
    make_rod: { ...recipes.make_rod, output: { iron_rod: 5 } },
    steel_beam: { ...recipes.steel_beam, input: { steel_ingot: 4 } },
  })
})

it('hält die Nettomassenbilanz jedes Trockenrezepts ein', () => {
  const industrial = recipesFor('industrial')
  for (const id of Object.keys(industrial) as Recipe[]) {
    const { input, output, fluidIn, fluidOut } = industrial[id]
    if (Object.keys(fluidIn).length || Object.keys(fluidOut).length) continue
    expect(netGrams(output), id).toBeLessThanOrEqual(netGrams(input))
  }
  const losses = (id: Recipe) => netGrams(industrial[id].input) - netGrams(industrial[id].output)
  expect(losses('make_steel')).toBe(5_000)
  expect(losses('make_aggregate')).toBe(2_000)
  expect(losses('concrete_recovery')).toBe(3_000)
  expect(losses('recover_fuel')).toBe(30_000)
  expect(netGrams({ spent_fuel: 1 })).toBe(netGrams({ nuclear_fuel: 1 }))
})

it('bilanziert den Inhalt des Versorgungspakets beim Packen und Entpacken ohne Nettoverlust', () => {
  expect(recipesFor('industrial').make_regional_supply_kit.input).toBe(kitContents)
  expect(netGrams(kitContents)).toBe(netGrams({ regional_supply_kit: 1 }))
  expect(cargoLoad({ regional_supply_kit: 1 }, undefined, 'industrial').kg).toBe(cargoLoad(kitContents, undefined, 'industrial').kg + 2)
})
