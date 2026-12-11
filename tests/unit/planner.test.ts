import { expect, it } from 'vitest'
import { catalog, items, recipes, type Recipe } from '../../src/data/catalog'
import { fluids } from '../../src/data/fluids'
import { alternatives, plan } from '../../src/simulation/planner'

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
  expect(p.raw).toEqual([{ item: 'limestone', perMin: 10, miners: 10 / 30, mw: 5 }])
})

it('Rohstoff als Ziel wird direkt als Miner gerechnet', () => {
  expect(plan('iron_ore', 30).raw).toEqual([{ item: 'iron_ore', perMin: 30, miners: 1, mw: 5 }])
})

it('jede Ware terminiert', () => {
  for (const item of [...items, ...fluids]) expect(() => plan(item, 1)).not.toThrow()
})

it('rechnet 20 Kunststoff/min und 4 Kautschuk/min mit getrennten Fluidströmen', () => {
  const plastic = plan('plastic', 20)
  expect(machines(plastic)).toEqual({ make_plastic: 1, refine_crude: 1 })
  expect(plastic.rawFluids).toEqual([{ fluid: 'crude_oil', perMin: 60, pumps: 1, mw: 8 }])
  expect(plastic.fluidByproducts).toEqual({ residue: 10, heavy_oil: 20 })
  const rubber = plan('rubber', 4)
  expect(machines(rubber)).toEqual({ make_rubber: 1, make_acid: 1 / 6, refine_crude: 0.5 })
  expect(rubber.raw).toEqual([
    { item: 'sulfur', perMin: 1, miners: 1 / 30, mw: 5 },
    { item: 'salt', perMin: 2, miners: 2 / 30, mw: 5 },
  ])
  expect(rubber.rawFluids).toEqual([
    { fluid: 'water', perMin: 10, pumps: 1 / 6, mw: 4 },
    { fluid: 'crude_oil', perMin: 30, pumps: 0.5, mw: 8 },
  ])
  expect(rubber.fluidByproducts).toEqual({ heavy_oil: 10 })
})

it('ungültige Wahl wirft', () => {
  expect(() => plan('concrete', 1, { concrete: 'make_steel' })).toThrow()
  expect(() => plan('concrete', 1, { concrete: 'unbekannt' as Recipe })).toThrow()
})

it('plan(pcb, 10) rechnet die Elektronikkette bis Quarz, Seltenerderz und Säure (D-44)', () => {
  const p = plan('pcb', 10)
  const m = machines(p)
  expect(m.make_pcb).toBeCloseTo(1)
  expect(m.make_semiconductor).toBeCloseTo(2 / 3)
  expect(m.make_wafer).toBeCloseTo(0.25)
  expect(m.make_silicon).toBeCloseTo(1 / 6)
  expect(m.make_acid).toBeCloseTo(25 / 60)
  const raw = Object.fromEntries(p.raw.map((r) => [r.item, r.perMin]))
  expect(raw.quartz).toBeCloseTo(5)
  expect(raw.rare_earth_ore).toBeCloseTo(1.25)
  expect(p.external).toEqual({})
})

it('alternatives() nennt Waren mit mindestens zwei freigegebenen Rezepten', () => {
  const alt = alternatives()
  expect(alt.concrete).toContain('make_concrete')
  expect(alt.concrete).toContain('concrete_recovery')
  expect(alt.heavy_oil).toContain('refine_crude')
  expect(alt.heavy_oil).toContain('recover_residue')
  for (const [material, ids] of Object.entries(alt)) {
    expect(ids!.length, material).toBeGreaterThanOrEqual(2)
    for (const id of ids!)
      expect(Object.keys({ ...recipes[id].output, ...recipes[id].fluidOut }), material + ' ' + id).toContain(material)
  }
})

it('plan(computer, 4) rechnet Auslastung, Leistung und Generatoren', () => {
  const p = plan('computer', 4)
  for (const m of p.machines) {
    expect(m.whole).toBe(Math.ceil(m.count - 1e-6))
    expect(m.utilization).toBeCloseTo(m.count / m.whole)
    expect(m.mw).toBe(m.whole * catalog[recipes[m.recipe].machine].mw)
  }
  const rows = [...p.machines, ...p.raw, ...p.rawFluids]
  expect(p.power.mw).toBe(rows.reduce((sum, row) => sum + row.mw, 0))
  expect(p.power.generators).toBe(Math.ceil(p.power.mw / 40))
})
