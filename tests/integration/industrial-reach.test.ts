import { expect, it } from 'vitest'
import { isFluid } from '../../src/data/fluids'
import { SessionWorld } from '../../src/simulation/objectives'
import { plan, type Material } from '../../src/simulation/planner'

// V0.9.10 F: every product of the industrial recipe book stays plannable with kW values and 60 ore/min miners.
it('jedes Rezeptprodukt ist im Industrieprofil planbar, mit endlichem Leistungsbedarf', () => {
  const w = new SessionWorld(true, 'industrial')
  const legacy = new SessionWorld(true)
  const rows: string[] = []
  for (const r of Object.values(w.recipes)) {
    const product = (Object.keys(r.output)[0] ?? Object.keys(r.fluidOut ?? {})[0]) as Material | undefined
    if (!product) continue
    const rate = isFluid(product) ? 1000 : 10
    const p = plan(product, rate, {}, w.recipes, w.planning)
    expect(Number.isFinite(p.power.mw), product).toBe(true)
    expect(p.power.mw, product).toBeGreaterThan(0)
    expect(p.power.generators, product).toBeGreaterThanOrEqual(1)
    if (['electric_motor', 'battery', 'regional_supply_kit', 'nuclear_fuel', 'advanced_alloy'].includes(product))
      rows.push(product + ' ' + rate + '/min: ' + p.power.mw + ' kW (bisher ' + plan(product, rate, {}, legacy.recipes, legacy.planning).power.mw + ' MW)')
  }
  console.log(rows.join('\n'))
})
