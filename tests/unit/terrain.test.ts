import { it, expect } from 'vitest'
import {
  fluidAt,
  fluidDeposits,
  ore,
  ground,
  props,
  SEED,
  buildable,
  deposits,
  station,
  TERRAIN_VERSION,
  vertexHeight,
} from '../../src/core/terrain'
import { regionOf, regions } from '../../src/data/regions'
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
  expect(TERRAIN_VERSION).toBe(6)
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

// The V0.3 height formula with the east ridge (V0.3 terrain before D-62); the north ridge and the east fade leave it unchanged.
function oldHeight(x: number, z: number) {
  const pass = Math.min(1, Math.max(0, (Math.abs(z - 126) - 16) / 12))
  const rim = Math.max(0, 28 - Math.min(x, z, 384 - x, 256 - z), (28 - Math.abs(x - 256)) * pass)
  return rim * (0.36 + 0.14 * Math.sin(x * 0.073) + 0.13 * Math.cos(z * 0.085))
}

it('Höhe der alten 96 × 64 Zellen bleibt, außer im neuen Nordpass (D-62)', () => {
  for (let x = 0; x <= 384; x += 4)
    for (let z = 0; z <= 256; z += 4)
      if (z <= 228 || Math.abs(x - 126) >= 28) expect(vertexHeight(x, z), `${x},${z}`).toBe(oldHeight(x, z))
})

it('Version 6 ergänzt Nordvorkommen nur im Nordtal, nie auf dem Pass oder der Ankunftszelle (D-62)', () => {
  const v6 = deposits.filter((d) => d.since === 6)
  const v6fluids = fluidDeposits.filter((d) => d.since === 6)
  expect(v6.map((d) => d.item)).toEqual(['coal', 'iron_ore', 'limestone'])
  expect(v6fluids.map((d) => d.fluid)).toEqual(['water', 'water'])
  const arrival = regions.north.arrival
  for (const d of v6)
    for (const [x, z] of d.cells) {
      expect(ore(x, z)).toBe(d.item)
      expect(ore(x, z, 5)).toBeNull()
      expect(buildable(x, z), `${x},${z}`).toBe(true)
      expect(regionOf(x, z)).toBe('north')
      expect(x === arrival.x && z === arrival.z).toBe(false)
    }
  for (const d of v6fluids)
    for (const [x, z] of d.cells) {
      expect(fluidAt(x, z)).toBe(d.fluid)
      expect(fluidAt(x, z, 5)).toBeNull()
      expect(buildable(x, z), `${x},${z}`).toBe(true)
      expect(regionOf(x, z)).toBe('north')
    }
})

it('Das Nordtal und sein Pass sind bebaubar, der Pass nur zwischen z 57 und 70 (D-62)', () => {
  expect(buildable(7, 71)).toBe(true)
  expect(buildable(88, 88)).toBe(true)
  expect(buildable(31, 74)).toBe(true)
  expect(buildable(31, 57)).toBe(true)
  expect(buildable(31, 70)).toBe(true)
  expect(buildable(27, 60)).toBe(false)
  expect(buildable(6, 80)).toBe(false)
  expect(buildable(31, 90)).toBe(false)
})

it('Props stehen weder im Ostpass noch im Nordpass (D-62)', () => {
  for (const p of props(SEED)) {
    expect(Math.abs(p.x - 256) < 28 && Math.abs(p.z - 126) < 28, `${p.x},${p.z}`).toBe(false)
    expect(Math.abs(p.z - 256) < 28 && Math.abs(p.x - 126) < 28, `${p.x},${p.z}`).toBe(false)
  }
})
