import { it, expect } from 'vitest'
import { SessionWorld } from '../../src/simulation/objectives'
import { goal, type Kind, type Product } from '../../src/data/catalog'
it('T15 frische Fabrik erfüllt den Auftrag mit regulären Commands und produziert danach weiter', () => {
  const w = new SessionWorld()
  function place(kind: Kind, x: number, z: number) {
    const p = { kind, x, z, rotation: 0, left: false }
    expect(w.place(p, { x, z, range: 5, px: x * 4 + 7, pz: z * 4 + 2 })).toBe('ok')
    return w.at(x, z)!
  }
  expect(w.gather(24, 30, 2)).toBe('ok')
  expect(w.craft('smelt_iron')).toBe('ok')
  expect(w.deliver('iron_plate', 60)).toBe(0)
  place('generator', 31, 34)
  for (const x of [24, 38]) {
    place('miner', x, 31)
    place('belt', x, 32)
    w.setRecipe(place('smelter', x, 33), x === 24 ? 'smelt_iron' : 'smelt_copper')
    w.setRecipe(place('constructor', x, 34), x === 24 ? 'make_plate' : 'make_wire')
    place('storage', x, 35)
  }
  for (let i = 0; i < 2700; i++) w.step()
  expect(w.deliver('iron_plate', 12)).toBe(12)
  expect(w.deliver('iron_plate', 100)).toBe(48)
  expect(w.deliver('copper_wire', 100)).toBe(60)
  const constructor = w.at(24, 34)!
  expect(w.setRecipe(constructor, 'make_rod', true)).toBe('ok')
  expect(w.at(24, 34)).toBe(constructor)
  for (let i = 0; i < 800; i++) w.step()
  expect(w.deliver('iron_rod', 30)).toBe(30)
  expect(w.won).toBe(true)
  expect(w.checklist()).toEqual(Array(7).fill(true))
  for (const k of Object.keys(goal) as Product[]) expect(w.deliver(k, 1)).toBe(0)
  const t = w.tick
  w.step()
  expect(w.tick).toBe(t + 1)
})
