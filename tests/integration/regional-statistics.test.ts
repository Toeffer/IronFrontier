import { expect, it } from 'vitest'
import { add, catalog, type Kind } from '../../src/data/catalog'
import { regionIds } from '../../src/data/regions'
import { SessionWorld } from '../../src/simulation/objectives'
import { statistics } from '../../src/simulation/statistics'
import type { Building } from '../../src/simulation/world'

const aim = (x: number, z: number) => ({ x, z, range: 0, px: 0, pz: 0 })
function place(w: SessionWorld, kind: Kind, x: number, z: number, rotation = 0): Building {
  add(w.inventory, catalog[kind].cost)
  expect(w.place({ kind, x, z, rotation, left: false }, aim(x, z))).toBe('ok')
  return w.at(x, z)!
}
// Home: iron line from the statistics tests. East: a sulfur miner line and a water pump with its tank.
function twoRegions() {
  const w = new SessionWorld()
  w.researched = ['fluid_handling']
  place(w, 'generator', 25, 31)
  place(w, 'miner', 24, 31)
  place(w, 'belt', 24, 32)
  expect(w.setRecipe(place(w, 'smelter', 24, 33), 'smelt_iron')).toBe('ok')
  place(w, 'storage', 24, 34)
  place(w, 'generator', 75, 44)
  place(w, 'miner', 76, 44)
  place(w, 'belt', 76, 45)
  place(w, 'storage', 76, 46)
  place(w, 'generator', 73, 39)
  place(w, 'water_pump', 75, 37)
  place(w, 'tank', 75, 38)
  return w
}
function run(w: SessionWorld, n: number) {
  for (let i = 0; i < n; i++) w.step()
}

it('Werk und Ostregion laufen zwei Minuten und zählen getrennt', () => {
  const w = twoRegions()
  run(w, 1200)
  const [home, east] = regionIds.map((region) => statistics(w, 3000, { region }))
  expect(home.items.find((r) => r.item === 'iron_ingot')!.produced).toBeGreaterThan(0)
  expect(east.items.find((r) => r.item === 'sulfur')!.produced).toBeGreaterThan(0)
  expect(east.fluids.find((f) => f.fluid === 'water')!.produced).toBeGreaterThan(0)
  expect(home.items.find((r) => r.item === 'sulfur')).toBeUndefined()
  expect(east.items.find((r) => r.item === 'iron_ingot')).toBeUndefined()
})

it('die Regionen ergeben zusammen die Gesamtstatistik je Ware und Fluid', () => {
  const w = twoRegions()
  run(w, 1200)
  const all = statistics(w, 3000)
  const parts = regionIds.map((region) => statistics(w, 3000, { region }))
  for (const p of parts) {
    for (const row of p.items) expect(all.items.some((a) => a.item === row.item)).toBe(true)
    for (const row of p.fluids) expect(all.fluids.some((a) => a.fluid === row.fluid)).toBe(true)
  }
  for (const row of all.items) {
    const sum = (key: 'produced' | 'consumed') =>
      parts.reduce((total, p) => total + (p.items.find((r) => r.item === row.item)?.[key] ?? 0), 0)
    expect(sum('produced'), row.item).toBeCloseTo(row.produced, 9)
    expect(sum('consumed'), row.item).toBeCloseTo(row.consumed, 9)
  }
  for (const row of all.fluids) {
    const sum = (key: 'produced' | 'consumed' | 'balance' | 'stockMl') =>
      parts.reduce((total, p) => total + (p.fluids.find((r) => r.fluid === row.fluid)?.[key] ?? 0), 0)
    expect(sum('produced'), row.fluid).toBeCloseTo(row.produced, 9)
    expect(sum('consumed'), row.fluid).toBeCloseTo(row.consumed, 9)
    expect(sum('balance'), row.fluid).toBeCloseTo(row.balance, 9)
    expect(sum('stockMl'), row.fluid).toBe(row.stockMl)
  }
})

it('ein abgerissenes Gebäude behält seine vergangenen Einträge in seiner Region', () => {
  const w = twoRegions()
  run(w, 1200)
  const sulfur = () => statistics(w, 3000, { region: 'east' }).items.find((r) => r.item === 'sulfur')!.produced
  const before = sulfur()
  const homeBefore = statistics(w, 3000, { region: 'home' }).items.find((r) => r.item === 'iron_ingot')!.produced
  expect(w.demolish(w.at(76, 44)!.id, 0)).toBe('ok')
  expect(sulfur()).toBe(before)
  expect(statistics(w, 3000, { region: 'home' }).items.find((r) => r.item === 'iron_ingot')!.produced).toBe(homeBefore)
})
