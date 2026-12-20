// V0.10 A04: weltbezogener Geländezugriff (terrain-access) und Testgenerator
// 'testflat' (test-terrain). Legacy-Delegation bleibt bit-identisch zu
// src/core/terrain.ts; das Testgelände ist rein aus dem spec abgeleitet.
import { it, expect } from 'vitest'
import {
  buildable,
  fluid,
  ground,
  ore,
} from '../../src/core/terrain-access'
import { testSpawnCell } from '../../src/core/test-terrain'
import {
  GENERATOR_IDS,
  LEGACY_WORLD,
  TEST_GENERATOR_IDS,
  createWorldSpec,
  type GeneratorId,
  type WorldSpecFields,
} from '../../src/core/world-spec'
import * as terrain from '../../src/core/terrain'

const fields = (over: Partial<WorldSpecFields> = {}): WorldSpecFields => ({
  width: 96,
  depth: 96,
  seed: 9146,
  generator: 'testflat',
  generatorVersion: 1,
  layout: 'legacy',
  ...over,
})

it('delegiert an den Generator terrain bit-identisch zu terrain.ts', () => {
  const points: [number, number][] = [
    [24, 30], // Eisenfeld
    [20, 42], // Kohlefeld (since 2)
    [29, 31],
    [0, 0],
    [95, 95],
    [96, 48], // außerhalb
    [-1, 0], // außerhalb
    [4.5, 0], // nicht ganzzahlig
  ]
  for (const [x, z] of points) {
    expect(buildable(LEGACY_WORLD, x, z)).toBe(terrain.buildable(x, z))
    expect(ore(LEGACY_WORLD, x, z)).toBe(terrain.ore(x, z))
    expect(fluid(LEGACY_WORLD, x, z)).toBe(terrain.fluidAt(x, z))
    expect(ground(LEGACY_WORLD, x * 4, z * 4)).toBe(terrain.ground(x * 4, z * 4))
  }
})

it('ägt ältere Terrainversionen im Legacy-Zweig durch (D-03-Tor)', () => {
  // Kohle liegt erst ab Version 2: mit alter Version null, aktuell 'coal'.
  expect(ore(LEGACY_WORLD, 20, 42, 1)).toBeNull()
  expect(ore(LEGACY_WORLD, 20, 42)).toBe('coal')
  expect(ore(LEGACY_WORLD, 20, 42, terrain.TERRAIN_VERSION)).toBe('coal')
})

it('bietet der Testwelt einen flachen, bebaubaren Rand und eine Mitte als Start', () => {
  const spec = createWorldSpec(fields({ width: 128, depth: 96 }))
  // Rand der Bebaubarkeit: 8..side-1-8.
  expect(buildable(spec, 8, 8)).toBe(true)
  expect(buildable(spec, 119, 87)).toBe(true)
  expect(buildable(spec, 7, 48)).toBe(false)
  expect(buildable(spec, 120, 48)).toBe(false)
  // Startzelle = Kartenmitte, bebaubar.
  const spawn = testSpawnCell(spec)
  expect(spawn).toEqual({ x: 64, z: 48 })
  expect(buildable(spec, spawn.x, spawn.z)).toBe(true)
  // Ebener Boden in Metern.
  expect(ground(spec, spawn.x * 4, spawn.z * 4)).toBe(0)
  expect(Number.isNaN(ground(spec, Number.NaN, 0))).toBe(true)
})

it('beantwortet dieselben Punkte der Testwelt in umgekehrter Reihenfolge identisch', () => {
  const spec = createWorldSpec(fields({ width: 128, depth: 96 }))
  const points: [number, number][] = [
    [10, 10], // Eisen NW
    [11, 11],
    [116, 84], // Kupfer SE
    [117, 85],
    [10, 84], // Wasser SW
    [64, 48], // Mitte
    [0, 0],
    [127, 95],
    [128, 0], // außerhalb der Karte
  ]
  const forward = points.map(([x, z]) => ({
    buildable: buildable(spec, x, z),
    ore: ore(spec, x, z),
    fluid: fluid(spec, x, z),
  }))
  const backward = [...points].reverse().map(([x, z]) => ({
    buildable: buildable(spec, x, z),
    ore: ore(spec, x, z),
    fluid: fluid(spec, x, z),
  }))
  expect(backward).toEqual([...forward].reverse())
})

it('hält Erz- und Wasserregionen der Testwelt in zwei getrennten Ecken', () => {
  const spec = createWorldSpec(fields({ width: 128, depth: 96 }))
  // Eisen 2×2 in der NW-Ecke (10..11, 10..11).
  for (const x of [10, 11]) for (const z of [10, 11]) expect(ore(spec, x, z)).toBe('iron_ore')
  // Kupfer 2×2 in der SE-Ecke (116..117, 84..85).
  for (const x of [116, 117]) for (const z of [84, 85]) expect(ore(spec, x, z)).toBe('copper_ore')
  // Wasser 2×2 in der SW-Ecke (10..11, 84..85); dort kein Erz.
  for (const x of [10, 11]) for (const z of [84, 85]) expect(fluid(spec, x, z)).toBe('water')
  expect(ore(spec, 10, 84)).toBeNull()
  // Außerhalb der Felder nichts.
  expect(ore(spec, 12, 10)).toBeNull()
  expect(fluid(spec, 64, 48)).toBeNull()
  // Getrennte Regionen: Abstand der Erzfelder weit über eine Zelle.
  expect(116 - 10).toBeGreaterThan(64)
})

it('lehnt Bauplätze außerhalb der Kartengrenzen ab, auch jenseits von Zelle 95', () => {
  const spec = createWorldSpec(fields({ width: 128, depth: 96 }))
  // Jenseits von Zelle 95 liegt in der 128 breiten Testwelt noch auf der Karte.
  expect(buildable(spec, 100, 48)).toBe(true)
  // Außerhalb der Karte wird abgelehnt, nicht geworfen.
  expect(buildable(spec, 128, 48)).toBe(false)
  expect(buildable(spec, 48, 96)).toBe(false)
  expect(buildable(spec, -1, 48)).toBe(false)
  expect(ore(spec, 128, 48)).toBeNull()
  expect(fluid(spec, 48, 96)).toBeNull()
})

it('registriert Testgeneratoren getrennt und lehnt unbekannte IDs ab', () => {
  expect(TEST_GENERATOR_IDS).toContain('testflat')
  expect(GENERATOR_IDS).toContain('terrain')
  expect(GENERATOR_IDS).toContain('testflat')
  expect(LEGACY_WORLD.generator).toBe('terrain')
  const spec = createWorldSpec(fields())
  expect(spec.generator).toBe('testflat')
  expect(() => createWorldSpec(fields({ generator: 'unbekannt' as GeneratorId }))).toThrow(
    /generator/,
  )
  // Unbekannter Generator im Dispatch wirft, statt still zu delegieren.
  const broken = { ...LEGACY_WORLD, generator: 'unbekannt' as GeneratorId }
  expect(() => buildable(broken, 0, 0)).toThrow(/Unbekannter Weltgenerator/)
  expect(() => ore(broken, 0, 0)).toThrow(/Unbekannter Weltgenerator/)
  expect(() => fluid(broken, 0, 0)).toThrow(/Unbekannter Weltgenerator/)
  expect(() => ground(broken, 0, 0)).toThrow(/Unbekannter Weltgenerator/)
})