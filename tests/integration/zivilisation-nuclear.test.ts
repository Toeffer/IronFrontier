import { expect, it } from 'vitest'
import { total, type Bag, type Item, type Kind, type Recipe } from '../../src/data/catalog'
import { fuelBurnTicks } from '../../src/simulation/energy'
import { civilizationRun } from '../fixtures/civilization-run'

// ZIVILISATION2.md, „Energie“: Nach der Stadt lohnt sich Kernkraft nachweisbar. Verglichen wird derselbe Strom aus einem
// Reaktor und aus Kohlegeneratoren: Rohstoffe je Minute, Bauaufwand in Rohstoffen und die Zeit, bis er sich auszahlt.
const { w } = civilizationRun('standard')
const energy = w.energySpec,
  mw = energy.reactor
// Rohstoffe hinter einer Ware, das jeweils erste Rezept des Profils; Fluide zählen nicht, sie gehen nie aus.
const raw = (item: Item): Bag => {
  const id = (Object.keys(w.recipes) as Recipe[]).find((r) => w.recipes[r].output[item] && !r.startsWith('recover') && !r.startsWith('recycle'))
  if (!id) return { [item]: 1 }
  const out: Bag = {}
  for (const [k, n] of Object.entries(w.recipes[id].input) as [Item, number][])
    for (const [m, c] of Object.entries(raw(k)) as [Item, number][]) out[m] = (out[m] ?? 0) + (c * n) / w.recipes[id].output[item]!
  return out
}
const sum = (bag: Bag) => (Object.entries(bag) as [Item, number][]).reduce((n, [k, c]) => n + c * total(raw(k)), 0)
const build = (kinds: [Kind, number][]) => kinds.reduce((n, [k, c]) => n + c * sum(w.buildCost(k)), 0)

it('Kernkraft braucht je Minute einen Bruchteil der Rohstoffe von Kohle und zahlt ihren Bau in unter drei Stunden zurück', () => {
  // Eigenbedarf des Reaktors: Kühlstation, eine Pumpe, Brennelementfabrik und ein Miner.
  const own = (['cooling_station', 'water_pump', 'fuel_plant', 'miner'] as Kind[]).reduce((n, k) => n + w.powerOf(k), 0) / 1000,
    net = mw / (w.profile === 'industrial' ? 1000 : 1) - own,
    coal = (net * 60_000_000) / energy.coalFuel,
    nuclear = (sum({ nuclear_fuel: 1 }) * 600) / fuelBurnTicks
  const plant: [Kind, number][] = [['reactor', 1], ['cooling_station', 1], ['water_pump', 1], ['fuel_plant', 1], ['spent_fuel_store', 1], ['miner', 1]],
    coalPlant: [Kind, number][] = [['coal_generator', Math.ceil(net)], ['miner', Math.ceil(coal / 60)], ['splitter', Math.ceil(net / 2)]]
  const extra = build(plant) - build(coalPlant),
    payback = extra / (coal - nuclear)
  if (process.env.IRON_FRONTIER_CIV_TIMELINE)
    console.log('NUKLEAR netto MW ' + net.toFixed(2) + ' Kohle/min ' + coal.toFixed(1) + ' Kernkraft/min ' + nuclear.toFixed(1) + ' Bau ' + build(plant).toFixed(0) + ' gegen ' + build(coalPlant).toFixed(0) + ' zurück nach min ' + payback.toFixed(0) + ' ' + JSON.stringify(raw('nuclear_fuel')))
  expect(nuclear).toBeLessThan(coal / 10)
  expect(payback).toBeLessThan(180)
})
