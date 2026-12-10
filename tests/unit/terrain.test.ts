import { it, expect } from 'vitest'
import { ore, ground, props, SEED, buildable } from '../../src/core/terrain'
it('Startzone besitzt zwei reproduzierbare Flöze je Metall und freie Korridore', () => {
  expect(props(SEED)).toEqual(props(SEED))
  for (const x of [24, 38])
    for (const z of [30, 31]) expect(ore(x, z)).toBe(x === 24 ? 'iron_ore' : 'copper_ore')
  for (let z = 32; z < 45; z++) {
    expect(buildable(24, z)).toBe(true)
    expect(ground(98, z * 4)).toBe(0)
  }
})
