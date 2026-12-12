import { it, expect } from 'vitest'
import {
  ore,
  ground,
  props,
  SEED,
  buildable,
  deposits,
  station,
  TERRAIN_VERSION,
} from '../../src/core/terrain'
it('Startzone besitzt zwei reproduzierbare Flöze je Metall und freie Korridore', () => {
  expect(props(SEED)).toEqual(props(SEED))
  for (const x of [24, 38])
    for (const z of [30, 31]) expect(ore(x, z)).toBe(x === 24 ? 'iron_ore' : 'copper_ore')
  for (let z = 32; z < 45; z++) {
    expect(buildable(24, z)).toBe(true)
    expect(ground(98, z * 4)).toBe(0)
  }
})
it('Version 5 ergänzt Bauxit, Lithium und Uran an festen Feldern (D-53)', () => {
  const v5 = deposits.filter((d) => d.since === 5)
  expect(v5.map((d) => [d.item, d.cells[0]])).toEqual([
    ['bauxite', [14, 28]],
    ['bauxite', [33, 44]],
    ['lithium_ore', [74, 14]],
    ['lithium_ore', [76, 7]],
    ['uranium_ore', [86, 52]],
    ['uranium_ore', [72, 55]],
  ])
  for (const d of v5)
    for (const [x, z] of d.cells) {
      expect(d.cells.length).toBe(4)
      expect(ore(x, z)).toBe(d.item)
      expect(ore(x, z, 4)).toBeNull()
    }
})
it('Version 2 ergänzt Kohle und Kalkstein, ohne die V0.2-Felder zu verändern', () => {
  expect(TERRAIN_VERSION).toBe(5)
  expect(deposits.slice(0, 2)).toEqual([
    { item: 'iron_ore', since: 1, cells: [[24, 30], [24, 31]] },
    { item: 'copper_ore', since: 1, cells: [[38, 30], [38, 31]] },
  ])
  const v2 = deposits.filter((d) => d.since === 2)
  for (const d of v2)
    for (const [x, z] of d.cells) {
      expect(ore(x, z)).toBe(d.item)
      expect(ore(x, z, 1)).toBeNull()
      expect(buildable(x, z)).toBe(true)
      expect(x === station.x && z === station.z).toBe(false)
    }
  for (const item of ['coal', 'limestone'] as const) {
    const fields = v2.filter((d) => d.item === item)
    expect(fields.length).toBeGreaterThanOrEqual(2)
    expect(new Set(fields.map((d) => d.cells[0].join(','))).size).toBe(fields.length)
  }
  const cells = deposits.flatMap((d) => d.cells.map(([x, z]) => x + ',' + z))
  expect(new Set(cells).size).toBe(cells.length)
  expect(ore(24, 30)).toBe('iron_ore')
  expect(ore(24, 31)).toBe('iron_ore')
  expect(ore(38, 30)).toBe('copper_ore')
  expect(ore(38, 31)).toBe('copper_ore')
})
