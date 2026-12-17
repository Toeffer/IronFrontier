import { expect, it } from 'vitest'
import { add, catalog, limits, names, type Kind } from '../../src/data/catalog'
import { fluidNames } from '../../src/data/fluids'
import type { Building } from '../../src/simulation/world'
import { SessionWorld } from '../../src/simulation/objectives'
import { regionOverview } from '../../src/simulation/planet'

const aim = (x: number, z: number) => ({ x, z, range: 5, px: x * 4 - 2, pz: z * 4 - 2 })
function put(w: SessionWorld, kind: Kind, x: number, z: number): Building {
  add(w.inventory, catalog[kind].cost)
  expect(w.place({ kind, x, z, rotation: 0, left: false }, aim(x, z)), `${kind} ${x},${z}`).toBe('ok')
  return w.at(x, z)!
}

it('Vorkommen je Region: das Werk hat Erze und Kohle, der Norden Wasser, Kohle, Eisen und Kalkstein, der Osten keine Kohle (D-63)', () => {
  const w = new SessionWorld()
  expect(regionOverview(w, 'home').resources).toEqual(expect.arrayContaining([names.iron_ore, names.copper_ore, names.coal, names.limestone]))
  expect(regionOverview(w, 'north').resources).toHaveLength(4)
  expect(regionOverview(w, 'north').resources).toEqual(expect.arrayContaining([names.iron_ore, names.coal, names.limestone, fluidNames.water]))
  expect(regionOverview(w, 'east').resources).not.toContain(names.coal)
})

it('Gebäude, Depots, Bahnhöfe und Strom je Region: abgeschaltete Verbraucher zählen nicht (D-63)', () => {
  const w = new SessionWorld()
  w.guide.enabled = false
  put(w, 'generator', 25, 31)
  put(w, 'miner', 24, 31)
  put(w, 'storage', 24, 33)
  const off = put(w, 'miner', 38, 30)
  expect(w.setOff(off, true)).toBe('ok')
  const home = regionOverview(w, 'home')
  expect(home.buildings).toBe(4)
  expect(home.depots).toBe(0)
  expect(home.stations).toBe(0)
  expect(home.power).toMatchObject({ generation: limits.power, demand: catalog.miner.mw, spec: { unit: 'MW' } })
  expect(regionOverview(w, 'east')).toMatchObject({ buildings: 0, power: { generation: 0, demand: 0 } })
})

it('Waren: die Produktion je Minute steht in der Region, nur Raten über null', () => {
  const w = new SessionWorld()
  w.guide.enabled = false
  put(w, 'generator', 25, 31)
  put(w, 'miner', 24, 31)
  put(w, 'storage', 24, 33)
  for (let i = 0; i < 1200; i++) w.step()
  const goods = regionOverview(w, 'home').goods
  expect(goods.map((g) => g.label)).toEqual([names.iron_ore])
  expect(goods[0].perMin).toBeGreaterThan(0)
  expect(regionOverview(w, 'east').goods).toEqual([])
})

it('Waren: höchstens drei Waren, absteigend nach Rate je Minute', () => {
  const w = new SessionWorld()
  w.guide.enabled = false
  put(w, 'generator', 25, 31)
  put(w, 'miner', 24, 31)
  put(w, 'miner', 38, 30)
  put(w, 'storage', 24, 33)
  put(w, 'storage', 38, 32)
  for (let i = 0; i < 1200; i++) w.step()
  const goods = regionOverview(w, 'home').goods
  expect(goods.length).toBeGreaterThan(0)
  expect(goods.length).toBeLessThanOrEqual(3)
  for (let i = 1; i < goods.length; i++) expect(goods[i - 1].perMin).toBeGreaterThanOrEqual(goods[i].perMin)
})

it('Waren: genau die drei höchsten Raten, absteigend', () => {
  const w = new SessionWorld()
  w.tick = 600
  w.ledgerStart = 0
  for (const [item, count] of [['iron_ore', 5], ['copper_ore', 20], ['coal', 1], ['limestone', 12]] as const)
    w.ledger.push({ tick: 600, id: 1, kind: 'miner', recipe: null, region: 'home', consumed: {}, output: { [item]: count } })
  expect(regionOverview(w, 'home').goods).toEqual([
    { label: names.copper_ore, perMin: 20 },
    { label: names.limestone, perMin: 12 },
    { label: names.iron_ore, perMin: 5 },
  ])
})

it('Strom: ein Kohlegenerator ohne Kohle erzeugt nichts, mit Kohle die volle Leistung', () => {
  const w = new SessionWorld()
  w.guide.enabled = false
  w.researched.push('coal_processing', 'power_grid')
  const g = put(w, 'coal_generator', 25, 31)
  expect(regionOverview(w, 'home').power.generation).toBe(0)
  g.input.coal = 1
  expect(regionOverview(w, 'home').power.generation).toBe(limits.power)
})
