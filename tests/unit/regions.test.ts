import { expect, it } from 'vitest'
import { deposits, fluidDeposits } from '../../src/core/terrain'
import { regionOf } from '../../src/data/regions'

it('die Grenze liegt am Grat bei x 64: links das Werk, rechts die Ostregion', () => {
  expect(regionOf(63)).toBe('home')
  expect(regionOf(64)).toBe('east')
})

it('Feste Rohstoffe liegen im Werk, Öl, Wasser und Seltene Erden in der Ostregion', () => {
  const home = ['iron_ore', 'copper_ore', 'coal', 'limestone', 'bauxite']
  for (const d of deposits) for (const [x] of d.cells) expect(regionOf(x), d.item).toBe(home.includes(d.item) ? 'home' : 'east')
  for (const d of fluidDeposits) for (const [x] of d.cells) expect(regionOf(x), d.fluid).toBe('east')
})
