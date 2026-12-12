import { expect, it } from 'vitest'
import { buildable, DEPTH, deposits, fluidDeposits, WIDTH } from '../../src/core/terrain'
import { addressOf, regionIds, regionOf, regions, world, type Region } from '../../src/data/regions'
import { SessionWorld } from '../../src/simulation/objectives'

it('die Grenze liegt am Grat bei x 64: links das Werk, rechts die Ostregion', () => {
  expect(regionOf(63)).toBe('home')
  expect(regionOf(64)).toBe('east')
})

it('Feste Rohstoffe liegen im Werk, Öl, Wasser und Seltene Erden in der Ostregion', () => {
  const home = ['iron_ore', 'copper_ore', 'coal', 'limestone', 'bauxite']
  for (const d of deposits) for (const [x] of d.cells) expect(regionOf(x), d.item).toBe(home.includes(d.item) ? 'home' : 'east')
  for (const d of fluidDeposits) for (const [x] of d.cells) expect(regionOf(x), d.fluid).toBe('east')
})

it('die Regionen decken jede Zelle der Welt genau einmal ab', () => {
  const owner = new Map<string, Region>()
  for (const r of regionIds) {
    const { x0, x1, z0, z1 } = regions[r]
    for (let x = x0; x <= x1; x++)
      for (let z = z0; z <= z1; z++) {
        expect(owner.has(x + ',' + z), x + ',' + z).toBe(false)
        owner.set(x + ',' + z, r)
      }
  }
  expect(owner.size).toBe(WIDTH * DEPTH)
})

it('regionOf liefert für jede Zelle die alte Grenze bei 64', () => {
  for (let x = -4; x < WIDTH + 4; x++) expect(regionOf(x), String(x)).toBe(x < 64 ? 'home' : 'east')
})

it('Ankunftszellen liegen in ihrer Region, sind bebaubar und in einer neuen Welt frei', () => {
  for (const r of regionIds) {
    const { arrival, x0, x1, z0, z1 } = regions[r]
    expect(arrival.x >= x0 && arrival.x <= x1 && arrival.z >= z0 && arrival.z <= z1, r).toBe(true)
    expect(buildable(arrival.x, arrival.z), r).toBe(true)
    expect(new SessionWorld().at(arrival.x, arrival.z) ?? null, r).toBeNull()
  }
})

it('Adressen bestehen aus festen Systemkonstanten, Region und Zelle', () => {
  expect(world).toEqual({ system: 'heimat', body: 'grenzwelt' })
  expect(addressOf(31, 31)).toEqual({ system: 'heimat', body: 'grenzwelt', region: 'home' })
  expect(addressOf(80, 10)).toEqual({ system: 'heimat', body: 'grenzwelt', region: 'east' })
})
