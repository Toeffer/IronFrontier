import { expect, it } from 'vitest'
import { buildable, DEPTH, deposits, fluidDeposits, WIDTH } from '../../src/core/terrain'
import { addressOf, canTravel, regionIds, regionOf, regions, world, type Region } from '../../src/data/regions'
import { SessionWorld } from '../../src/simulation/objectives'

it('die Grenze liegt am Grat bei x 64: links das Werk, rechts die Ostregion', () => {
  expect(regionOf(63, 10)).toBe('home')
  expect(regionOf(64, 10)).toBe('east')
})

it('Feste Rohstoffe liegen im Werk, Öl und Seltene Erden in der Ostregion, Nordfelder im Norden (D-62)', () => {
  const home = ['iron_ore', 'copper_ore', 'coal', 'limestone', 'bauxite']
  for (const d of deposits)
    for (const [x, z] of d.cells) expect(regionOf(x, z), d.item).toBe(d.since === 6 ? 'north' : home.includes(d.item) ? 'home' : 'east')
  for (const d of fluidDeposits) for (const [x, z] of d.cells) expect(regionOf(x, z), d.fluid).toBe(d.since === 6 ? 'north' : 'east')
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
  for (let x = -4; x < WIDTH + 4; x++) expect(regionOf(x, 10), String(x)).toBe(x < 64 ? 'home' : 'east')
})

it('regionOf an allen Grenzen: Werk, Ostregion und Nordregion, Passhälften bei z 63 zum Werk (D-62)', () => {
  expect(regionOf(0, 0)).toBe('home')
  expect(regionOf(63, 63)).toBe('home')
  expect(regionOf(64, 63)).toBe('east')
  expect(regionOf(95, 0)).toBe('east')
  expect(regionOf(63, 64)).toBe('north')
  expect(regionOf(64, 64)).toBe('north')
  expect(regionOf(0, 95)).toBe('north')
  expect(regionOf(95, 95)).toBe('north')
})

it('canTravel: nur freigeschaltete Ziele, nie die aktuelle Region (D-61, D-62)', () => {
  expect(canTravel(['home', 'east'], 'home', 'north')).toBe(false)
  expect(canTravel(['home', 'east', 'north'], 'home', 'north')).toBe(true)
  expect(canTravel(['home', 'east', 'north'], 'north', 'north')).toBe(false)
  expect(canTravel(['home', 'east'], 'home', 'east')).toBe(true)
  expect(canTravel(['home', 'east'], 'east', 'east')).toBe(false)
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
  expect(addressOf(31, 74)).toEqual({ system: 'heimat', body: 'grenzwelt', region: 'north' })
})

it('die Registry nennt den Freischaltungs-Tech je Region: der Norden braucht Regionale Kartierung, Werk und Ostregion keinen (D-63)', () => {
  expect(regions.home.unlock).toBeUndefined()
  expect(regions.east.unlock).toBeUndefined()
  expect(regions.north.unlock).toBe('regional_mapping')
  const w = new SessionWorld()
  expect(w.regionsUnlocked).toEqual(['home', 'east'])
  w.researched.push('regional_mapping')
  expect(w.regionsUnlocked).toEqual(['home', 'east', 'north'])
})
