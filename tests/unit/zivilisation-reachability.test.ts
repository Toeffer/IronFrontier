import { expect, it } from 'vitest'
import { catalog, items, kindMeta, type Kind } from '../../src/data/catalog'
import { civilizationCosts, civilizationTable, civilizationTechs, civilizationTruck, civilizationUnlock } from '../../src/data/civilization'
import { fluids } from '../../src/data/fluids'
import { implemented } from '../../src/data/tech'
import { truck, train } from '../../src/data/vehicles'
import { SessionWorld } from '../../src/simulation/objectives'
import { terminalCost } from '../../src/simulation/regional'
import { hubGoods, settlementSpec } from '../../src/simulation/settlement'

// D-100 (Z6): im Zivilisationsprofil ist jede Forschung, jedes Gebäude und jede Ware aus Rohstoffen erreichbar,
// und jede Ware und jedes Gebäude hat einen Zweck. Gelesen werden die Tabellen des Profils, nicht die des Industrieprofils.
const raw = ['iron_ore', 'copper_ore', 'coal', 'limestone', 'sulfur', 'salt', 'quartz', 'rare_earth_ore', 'bauxite', 'lithium_ore',
  'uranium_ore', 'biomass', 'water', 'crude_oil']
const cost = (kind: Kind) => civilizationCosts.get(kind) ?? catalog[kind].cost
const recipes = Object.values(civilizationTable)

function reach() {
  const have = new Set<string>(raw),
    done = new Set<string>(),
    built = new Set<string>(),
    all = (bag: object) => Object.keys(bag).every((k) => have.has(k))
  // Die Handfertigung am Start (Holzkohle aus Biomasse, Barren, Platten, Stangen, Draht).
  for (const item of ['charcoal', 'iron_ingot', 'copper_ingot', 'iron_plate', 'iron_rod', 'copper_wire']) have.add(item)
  for (let size = -1; size !== have.size + done.size + built.size; ) {
    size = have.size + done.size + built.size
    for (const kind of Object.keys(catalog) as Kind[]) {
      const unlock = civilizationUnlock(kind)
      if ((!unlock || done.has(unlock)) && all(cost(kind))) built.add(kind)
    }
    for (const r of recipes)
      if ((!r.unlock || done.has(r.unlock)) && built.has(r.machine) && all(r.input) && all(r.fluidIn))
        for (const k of [...Object.keys(r.output), ...Object.keys(r.fluidOut)]) have.add(k)
    if (built.has('reactor') && have.has('nuclear_fuel')) have.add('spent_fuel')
    for (const t of implemented)
      if (civilizationTechs[t].requires.every((p) => done.has(p)) && all(civilizationTechs[t].cost)) done.add(t)
  }
  return { have, done, built }
}

it('D-100 Z6: im Zivilisationsprofil sind alle Forschungen, Gebäude und Waren erreichbar', () => {
  const { have, done, built } = reach()
  expect(implemented.filter((t) => !done.has(t))).toEqual([])
  expect(Object.keys(catalog).filter((k) => !built.has(k))).toEqual([])
  expect(items.filter((k) => !have.has(k))).toEqual([])
  expect(fluids.filter((k) => !have.has(k))).toEqual([])
  // Die Fachkräfte-Schwelle steigt nie hinter eine Voraussetzung zurück: wer eine Forschung erreicht, hat ihre Voraussetzungen schon.
  for (const t of implemented)
    for (const p of civilizationTechs[t].requires) expect(civilizationTechs[p].people).toBeLessThanOrEqual(civilizationTechs[t].people)
})

it('D-100 Z6: im Zivilisationsprofil hat jede Ware einen Verwendungszweck', () => {
  const used = new Set<string>()
  const take = (bag: object) => Object.keys(bag).forEach((k) => used.add(k))
  for (const r of recipes) take({ ...r.input, ...r.fluidIn })
  for (const kind of Object.keys(catalog) as Kind[]) take(cost(kind))
  for (const t of implemented) take(civilizationTechs[t].cost)
  take(civilizationTruck.cost)
  take(truck.cost)
  take(train.locomotive)
  take(train.wagon)
  // Brennstoffe: Kohle und Kanister im Kohlegenerator, Biomasse im Biomassegenerator, Kernbrennstoff im Reaktor.
  for (const fuel of ['coal', civilizationTruck.fuel, 'biomass', 'nuclear_fuel']) used.add(fuel)
  // Die Siedler und die Aufträge der Station.
  for (const k of [...hubGoods({ civilization: true }), ...hubGoods({ civilization: true, cityRules: true })]) used.add(k)
  take(settlementSpec.demand)
  // Regionen: das Terminal kostet ein Infrastrukturmodul, die Überlandleitung Netzmodule, der Hub packt Versorgungspakete aus.
  take(terminalCost)
  for (const k of ['grid_module', 'regional_supply_kit']) used.add(k)
  expect(items.filter((k) => !used.has(k))).toEqual([])
  expect(fluids.filter((k) => !used.has(k))).toEqual([])
})

it('D-100 Z6: im Zivilisationsprofil hat jedes Gebäude einen Zweck', () => {
  // Herstellende Gebäude brauchen ein Rezept; Abbau, Energie, Logistik, Lager, Siedlung, Forschung und Bauwerke wirken selbst.
  const making = new Set(['Verarbeitung', 'Montage', 'Elektronik'])
  const machines = new Set<string>(recipes.map((r) => r.machine))
  expect((Object.keys(catalog) as Kind[]).filter((k) => making.has(kindMeta[k].category) && !machines.has(k))).toEqual([])
})

it('D-100 Z6: Kanister gibt es nur im Zivilisationsprofil; raffinierter Brennstoff füllt doppelt so viele', () => {
  for (const civilization of [false, true]) {
    const w = new SessionWorld(true, 'industrial', undefined, civilization)
    w.researched.push('refining')
    expect(w.canUseRecipe('fill_canister')).toBe(civilization)
    expect(w.canUseRecipe('fill_canister_fuel')).toBe(civilization)
  }
  const heavy = civilizationTable.fill_canister,
    refined = civilizationTable.fill_canister_fuel
  expect(refined.fluidIn).toEqual({ fuel: 20000 })
  expect(refined.output.fuel_canister).toBe(2 * (heavy.output.fuel_canister ?? 0))
  // Brennstoff raffinieren macht aus 20 L Schweröl 20 L Brennstoff: der Umweg lohnt sich, ist aber keine Pflicht.
  expect(civilizationTable.make_fuel.fluidIn).toEqual({ heavy_oil: 20000 })
  expect(civilizationTable.make_fuel.fluidOut).toEqual({ fuel: 20000 })
})
