import { expect, it } from 'vitest'
import { add, catalog, type Kind } from '../../src/data/catalog'
import { implemented } from '../../src/data/tech'
import { SessionWorld } from '../../src/simulation/objectives'
import { monitored, statistics } from '../../src/simulation/statistics'
import type { Building } from '../../src/simulation/world'

const aim = (x: number, z: number) => ({ x, z, range: 0, px: 0, pz: 0 })
function place(w: SessionWorld, kind: Kind, x: number, z: number, rotation = 0): Building {
  expect(w.place({ kind, x, z, rotation, left: false }, aim(x, z))).toBe('ok')
  return w.at(x, z)!
}
// Powered iron line: miner on (24, 31) -> belt -> smelter (24, 33) -> storage (24, 34).
function line() {
  const w = new SessionWorld()
  place(w, 'generator', 25, 31)
  place(w, 'miner', 24, 31)
  place(w, 'belt', 24, 32)
  expect(w.setRecipe(place(w, 'smelter', 24, 33), 'smelt_iron')).toBe('ok')
  place(w, 'storage', 24, 34)
  return w
}
function run(w: SessionWorld, n: number) {
  for (let i = 0; i < n; i++) w.step()
}

it('T09 Ledger-Zählung stimmt über 3000 Ticks mit w.produced überein', () => {
  const w = line()
  run(w, 300)
  const before = w.produced.iron_ingot ?? 0
  run(w, 3000)
  const row = statistics(w, 3000).items.find((r) => r.item === 'iron_ingot')!
  expect(row.produced * 5).toBeCloseTo((w.produced.iron_ingot ?? 0) - before)
})

it('T09 Schmelzer liefert etwa 30 Barren je Minute', () => {
  const w = line()
  run(w, 3300)
  const row = statistics(w, 3000).items.find((r) => r.item === 'iron_ingot')!
  // Two jobs of tolerance for the first job and the window edge.
  expect(Math.abs(row.produced - 30)).toBeLessThanOrEqual(0.4)
  const recipe = statistics(w, 3000).recipes.find((r) => r.recipe === 'smelt_iron')!
  expect(recipe).toMatchObject({ machines: 1, target: 30 })
  expect(Math.abs(recipe.actual - 30)).toBeLessThanOrEqual(0.4)
})

it('T09 Anlauf gilt bis 3000 beobachtete Ticks', () => {
  const w = line()
  expect(statistics(w, 3000).warming).toBe(true)
  run(w, 2999)
  expect(statistics(w, 3000).warming).toBe(true)
  run(w, 1)
  expect(statistics(w, 3000)).toMatchObject({ observed: 3000, warming: false })
  expect(statistics(w, 600).warming).toBe(false)
})

it('T09 filtert nach Maschinenart und Ware', () => {
  const w = line()
  run(w, 600)
  const smelters = statistics(w, 600, { kind: 'smelter' })
  expect(smelters.machines.map((m) => m.kind)).toEqual(['smelter'])
  expect(smelters.recipes.map((r) => r.recipe)).toEqual(['smelt_iron'])
  expect(smelters.items.find((r) => r.item === 'iron_ore')?.produced).toBe(0)
  const ingots = statistics(w, 600, { item: 'iron_ingot' })
  expect(ingots.items.map((r) => r.item)).toEqual(['iron_ingot'])
  expect(ingots.machines.map((m) => m.kind)).toEqual(['smelter'])
  const ore = statistics(w, 600, { item: 'iron_ore' })
  expect(ore.machines.map((m) => m.kind)).toEqual(['miner', 'smelter'])
  expect(statistics(w, 600, { kind: 'miner' }).machines.map((m) => m.kind)).toEqual(['miner'])
})

it('T09 meldet jeden Blockierungsgrund', () => {
  const w = line()
  const idle = place(w, 'smelter', 27, 36)
  expect(w.status(idle)).toBe('Rezept fehlt')
  const waiting = place(w, 'smelter', 27, 38)
  expect(w.setRecipe(waiting, 'smelt_iron')).toBe('ok')
  expect(w.status(waiting)).toBe('Wartet auf Input')
  // Output full, nothing at the out port: no attachment.
  const open = place(w, 'smelter', 27, 41)
  expect(w.setRecipe(open, 'smelt_iron')).toBe('ok')
  open.output = { iron_ingot: 20 }
  expect(w.status(open)).toBe('Ausgang ohne Anschluss')
  // Output full, belt attached that faces an empty cell: it takes two items and jams.
  const jammed = place(w, 'smelter', 30, 41)
  expect(w.setRecipe(jammed, 'smelt_iron')).toBe('ok')
  jammed.output = { iron_ingot: 20 }
  place(w, 'belt', 30, 42, 0)
  expect(w.status(jammed)).toBe('Output blockiert')
  // Outside the generator's reach.
  const far = place(w, 'smelter', 50, 50)
  expect(w.setRecipe(far, 'smelt_iron')).toBe('ok')
  expect(w.status(far)).toBe('Kein Strom')
  // The line's own smelter has no ore yet, so it waits as well.
  const row = statistics(w, 600).recipes.find((r) => r.recipe === 'smelt_iron')!
  expect(row.states).toMatchObject({
    'Wartet auf Input': 2,
    'Ausgang ohne Anschluss': 1,
    'Output blockiert': 1,
    'Kein Strom': 1,
  })
})

it('bilanziert tatsächliche Förderung, Bestand und das Zeitfenster nach Stromausfall', () => {
  const w = new SessionWorld()
  w.researched = ['fluid_handling']
  for (const kind of ['water_pump', 'tank'] as const) add(w.inventory, catalog[kind].cost)
  const power = place(w, 'generator', 73, 39)
  const pump = place(w, 'water_pump', 75, 37)
  place(w, 'tank', 75, 38)
  run(w, 3000)
  const filter = { fluid: 'water', kind: 'water_pump' } as const
  const pumping = statistics(w, 600, filter)
  expect(pumping.fluids).toEqual([{ fluid: 'water', produced: 60, consumed: 0, balance: 60, stockMl: 0 }])
  expect(pumping.machines).toMatchObject([{ id: pump.id, fluidRates: [{ fluid: 'water', actual: 60 }] }])
  expect(statistics(w, 600).fluids[0].stockMl).toBe(300_000)
  expect(w.demolish(power.id, 0)).toBe('ok')
  run(w, 600)
  expect(statistics(w, 600).fluids).toEqual([{ fluid: 'water', produced: 0, consumed: 0, balance: 0, stockMl: 300_000 }])
  expect(statistics(w, 3000).fluids[0].produced).toBe(48)
  expect(w.demolish(pump.id, 0)).toBe('ok')
  expect(statistics(w, 3000, filter).fluids[0].produced).toBe(48)
  run(w, 3000)
  expect(statistics(w, 3000, filter).fluids).toEqual([])
})

it('führt Kraftwerke in Maschinenliste und Warnungen und nennt ihren Zustand', () => {
  const w = line()
  w.researched = [...implemented]
  add(w.inventory, catalog.coal_generator.cost)
  const coal = place(w, 'coal_generator', 27, 36)
  const rows = statistics(w, 600).machines
  expect(rows.find((m) => m.kind === 'generator')).toMatchObject({ status: 'Liefert Strom', powered: true })
  expect(rows.find((m) => m.kind === 'coal_generator')).toMatchObject({ id: coal.id, status: 'Ohne Leitung', powered: false })
  expect(statistics(w, 600, { item: 'coal' }).machines.map((m) => m.kind)).toEqual(['coal_generator'])
  expect(monitored('fuel_miner')).toBe(true)
  expect(monitored('research_lab')).toBe(false)
  expect(monitored('belt')).toBe(false)
})
