import { expect, it } from 'vitest'
import { buildable, DEPTH, deposits, fluidDeposits, WIDTH } from '../../src/core/terrain'
import { testBuildable } from '../../src/core/test-terrain'
import { createWorldSpec } from '../../src/core/world-spec'
import { addressOf, canTravel, regionIds, regionOf, regions, regionsFor, world, type Region } from '../../src/data/regions'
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

// A06: das Layout 'testgrid' leitet seine regionale Tabelle aus dem WorldSpec ab;
// die Legacy-Tabelle bleibt unverändert.
const grid = createWorldSpec({ width: 128, depth: 96, seed: 1, generator: 'testflat', generatorVersion: 0, layout: 'testgrid' })

it('regionsFor liefert für legacy die unveränderte Tabelle und merkt sich testgrid pro spec (A06)', () => {
  expect(regionsFor()).toBe(regions)
  expect(regionsFor(grid)).toBe(regionsFor(grid))
  expect(regionsFor(grid)).not.toBe(regions)
})

it('regionOf am Testgitter: splitX/splitZ trennen die drei Regionen (A06)', () => {
  const splitX = Math.floor(grid.width / 2)
  const splitZ = Math.floor(grid.depth / 2)
  expect(regionOf(0, 0, grid)).toBe('home')
  expect(regionOf(splitX - 1, splitZ - 1, grid)).toBe('home')
  expect(regionOf(splitX, splitZ - 1, grid)).toBe('east')
  expect(regionOf(grid.width - 1, 0, grid)).toBe('east')
  expect(regionOf(0, splitZ, grid)).toBe('north')
  expect(regionOf(grid.width - 1, grid.depth - 1, grid)).toBe('north')
})

it('die Testgitter-Regionen decken jede Zelle genau einmal ab (A06)', () => {
  const table = regionsFor(grid)
  const owner = new Map<string, Region>()
  for (const r of regionIds) {
    const { x0, x1, z0, z1 } = table[r]
    for (let x = x0; x <= x1; x++)
      for (let z = z0; z <= z1; z++) {
        expect(owner.has(x + ',' + z), x + ',' + z).toBe(false)
        owner.set(x + ',' + z, r)
      }
  }
  expect(owner.size).toBe(grid.width * grid.depth)
})

it('Ankunftszellen des Testgitters liegen in ihrer Region und sind bebaubar (A06)', () => {
  const table = regionsFor(grid)
  for (const r of regionIds) {
    const { arrival, x0, x1, z0, z1 } = table[r]
    expect(arrival.x >= x0 && arrival.x <= x1 && arrival.z >= z0 && arrival.z <= z1, r).toBe(true)
    expect(testBuildable(grid, arrival.x, arrival.z), r).toBe(true)
  }
})

it('Nordregion des Testgitters bleibt hinter Regionale Kartierung gesperrt (A06)', () => {
  expect(regionsFor(grid).north.unlock).toBe('regional_mapping')
  expect(regionsFor(grid).home.unlock).toBeUndefined()
  expect(regionsFor(grid).east.unlock).toBeUndefined()
  const w = new SessionWorld(true, 'legacy', grid)
  expect(w.regionsUnlocked).toEqual(['home', 'east'])
  w.researched.push('regional_mapping')
  expect(w.regionsUnlocked).toEqual(['home', 'east', 'north'])
})

it('addressOf nutzt ohne spec die Legacy-Tabelle, mit spec die Testgitter-Tabelle (A06)', () => {
  expect(addressOf(80, 10).region).toBe('east')
  expect(addressOf(0, 0, grid).region).toBe('home')
  expect(addressOf(grid.width - 1, 0, grid).region).toBe('east')
  expect(addressOf(0, grid.depth - 1, grid).region).toBe('north')
})
