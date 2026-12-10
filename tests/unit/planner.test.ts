import { expect, it } from 'vitest'
import { items, type Recipe } from '../../src/data/catalog'
import { plan } from '../../src/simulation/planner'

function machines(p: ReturnType<typeof plan>) {
  return Object.fromEntries(p.machines.map((m) => [m.recipe, m.count])) as Partial<Record<Recipe, number>>
}

it('plan(electric_motor, 5) reproduziert das Beispiel aus PRODUCTION_CHAINS', () => {
  const p = plan('electric_motor', 5)
  const raw = Object.fromEntries(p.raw.map((r) => [r.item, r]))
  expect(raw.iron_ore.perMin).toBeCloseTo(60)
  expect(raw.iron_ore.miners).toBeCloseTo(2)
  expect(raw.copper_ore.perMin).toBeCloseTo(25)
  expect(raw.copper_ore.miners).toBeCloseTo(0.8333, 3)
  expect(raw.coal.perMin).toBeCloseTo(30)
  expect(raw.coal.miners).toBeCloseTo(1)
  expect(p.byproducts).toEqual({ slag: 15 })
  expect(p.external).toEqual({})
  const m = machines(p)
  expect(m.make_steel).toBeCloseTo(1.5)
  expect(m.make_motor).toBeCloseTo(1)
  expect(m.make_rotor).toBeCloseTo(2 / 3)
  expect(m.make_stator).toBeCloseTo(2 / 3)
  expect(m.make_coil).toBeCloseTo(1)
  expect(m.steel_plate).toBeCloseTo(1)
  expect(m.make_gear).toBeCloseTo(2 / 3)
  expect(m.make_cable).toBeCloseTo(0.25)
  expect(m.make_coke).toBeCloseTo(1)
  expect(m.make_rod).toBeCloseTo(1)
  expect(m.smelt_iron).toBeCloseTo(2)
  expect(m.make_wire).toBeCloseTo(0.8333, 3)
  expect(m.smelt_copper).toBeCloseTo(0.8333, 3)
  // Target first: the motor line comes before its inputs.
  expect(p.machines[0].recipe).toBe('make_motor')
})

it('Beton über Recyclingbeton erzeugt externen Schlackenbedarf ohne Verrechnung', () => {
  const p = plan('concrete', 10, { concrete: 'concrete_recovery' })
  expect(p.external).toEqual({ slag: 10 })
  expect(p.byproducts).toEqual({})
  expect(p.raw).toEqual([{ item: 'limestone', perMin: 10, miners: 10 / 30 }])
})

it('Rohstoff als Ziel wird direkt als Miner gerechnet', () => {
  expect(plan('iron_ore', 30).raw).toEqual([{ item: 'iron_ore', perMin: 30, miners: 1 }])
})

it('jede Ware terminiert', () => {
  for (const item of items) expect(() => plan(item, 1)).not.toThrow()
})

it('ungültige Wahl wirft', () => {
  expect(() => plan('concrete', 1, { concrete: 'make_steel' })).toThrow()
  expect(() => plan('concrete', 1, { concrete: 'unbekannt' as Recipe })).toThrow()
})
