import { it, expect } from 'vitest'
import {
  CELL_METERS,
  GENERATOR_IDS,
  LAYOUT_IDS,
  LEGACY_WORLD,
  MAX_SIDE,
  SEED_MAX,
  cellOf,
  cellToMeters,
  createWorldSpec,
  flatIndex,
  inBounds,
  metersToCell,
  type WorldSpecFields,
  type WorldSpec,
} from '../../src/core/world-spec'
import { CELL, DEPTH, SEED, TERRAIN_VERSION, WIDTH } from '../../src/core/terrain'

const fields = (over: Partial<WorldSpecFields> = {}): WorldSpecFields => ({
  width: 96,
  depth: 96,
  seed: SEED,
  generator: 'terrain',
  generatorVersion: TERRAIN_VERSION,
  layout: 'legacy',
  ...over,
})

it('definiert die klassische Welt 96×96 mit Seed 9146', () => {
  expect(LEGACY_WORLD.width).toBe(WIDTH)
  expect(LEGACY_WORLD.depth).toBe(DEPTH)
  expect(LEGACY_WORLD.seed).toBe(SEED)
  expect(LEGACY_WORLD.generatorVersion).toBe(TERRAIN_VERSION)
  expect(LEGACY_WORLD.generator).toBe('terrain')
  expect(LEGACY_WORLD.layout).toBe('legacy')
})
it('legt das Zellmaß contract-seitig auf 4 m fest', () => {
  expect(CELL_METERS).toBe(CELL)
  expect(LEGACY_WORLD.cellMeters).toBe(4)
  expect(createWorldSpec(fields({ width: MAX_SIDE, depth: MAX_SIDE })).cellMeters).toBe(4)
})
it('akzeptiert 128×96', () => {
  const spec = createWorldSpec(fields({ width: 128 }))
  expect(spec.width).toBe(128)
  expect(spec.depth).toBe(96)
})
it('akzeptiert 512×512 als Maximalmaß pro Achse', () => {
  const spec = createWorldSpec(fields({ width: MAX_SIDE, depth: MAX_SIDE }))
  expect(spec.width).toBe(MAX_SIDE)
  expect(spec.depth).toBe(MAX_SIDE)
})
it('weist Maße ab: 0, negativ, gebrochen, nicht endlich und übergroß', () => {
  for (const bad of [0, -1, -96, 4.5, NaN, Infinity, -Infinity, MAX_SIDE + 1, 2 * MAX_SIDE]) {
    expect(() => createWorldSpec(fields({ width: bad }))).toThrow(/width/)
    expect(() => createWorldSpec(fields({ depth: bad }))).toThrow(/depth/)
  }
})
it('weist ungültige Seeds ab: negativ, gebrochen, nicht endlich, über 32 Bit', () => {
  for (const bad of [-1, -SEED, 0.5, NaN, Infinity, SEED_MAX + 1]) {
    expect(() => createWorldSpec(fields({ seed: bad }))).toThrow(/seed/)
  }
})
it('weist unbekannte Generatoren und Layouts ab', () => {
  expect(GENERATOR_IDS).toContain('terrain')
  expect(LAYOUT_IDS).toContain('legacy')
  expect(() => createWorldSpec(fields({ generator: 'unbekannt' }))).toThrow(/generator/)
  expect(() => createWorldSpec(fields({ layout: 'unbekannt' }))).toThrow(/layout/)
})
it('weist eine negative oder gebrochene Generatorversion ab', () => {
  for (const bad of [-1, 1.5, NaN]) {
    expect(() => createWorldSpec(fields({ generatorVersion: bad }))).toThrow(/generatorVersion/)
  }
})
it('ist unveränderlich: jeder Schreibversuch wirft', () => {
  expect(Object.isFrozen(LEGACY_WORLD)).toBe(true)
  const spec = createWorldSpec(fields())
  expect(() => {
    ;(spec as { width: number }).width = 1
  }).toThrow(TypeError)
  expect(() => {
    ;(spec as { seed: number }).seed = 1
  }).toThrow(TypeError)
  expect(spec.width).toBe(96)
  expect(spec.seed).toBe(SEED)
})
it('trennt Regelprofil und Weltbeschreibung: kein Profil im WorldSpec', () => {
  expect('profile' in LEGACY_WORLD).toBe(false)
  expect(Object.keys(LEGACY_WORLD)).not.toContain('profile')
})

// ---------------------------------------------------------------------------
// A02: eindeutige Koordinaten — Zelle, Meter und flacher Index.
// ---------------------------------------------------------------------------

const RECT = createWorldSpec(fields({ width: 128, depth: 96 }))

it('bildet alle vier Ecken korrekt ab und zerlegt sie zurück', () => {
  const corners: [number, number, number][] = [
    [0, 0, 0], // linke obere Ecke, Geschoss 0
    [127, 0, 0], // rechte obere Ecke
    [0, 95, 0], // linke untere Ecke
    [127, 95, 0], // rechte untere Ecke
  ]
  for (const [x, z, storey] of corners) {
    const index = flatIndex(RECT, storey, x, z)
    expect(index).not.toBeNull()
    expect(cellOf(RECT, index!)).toEqual({ storey, x, z })
    expect(flatIndex(RECT, storey, x, z)).toBe(index)
  }
})

it('legt auf 128×96 fest: (127,95) unten Index 12287 und (0,0) oben 12288', () => {
  expect(flatIndex(RECT, 0, 127, 95)).toBe(128 * 96 - 1)
  expect(flatIndex(RECT, 0, 127, 95)).toBe(12287)
  expect(flatIndex(RECT, 1, 0, 0)).toBe(128 * 96)
  expect(flatIndex(RECT, 1, 0, 0)).toBe(12288)
})

it('lässt x = width nicht in die nächste Zeile zeigen', () => {
  expect(flatIndex(RECT, 0, 128, 0)).toBeNull()
  expect(flatIndex(RECT, 0, 128, 5)).toBeNull()
  expect(inBounds(RECT, 128, 0)).toBe(false)
  expect(inBounds(RECT, 127, 0)).toBe(true)
})

it('weicht negative, gebrochene und nicht endliche Abfragen ohne Wurf ab', () => {
  for (const bad of [-1, -0.5, 1.5, NaN, Infinity, -Infinity]) {
    expect(flatIndex(RECT, 0, bad, 0)).toBeNull()
    expect(flatIndex(RECT, 0, 0, bad)).toBeNull()
    expect(flatIndex(RECT, bad, 0, 0)).toBeNull()
  }
  expect(cellOf(RECT, -1)).toBeNull()
  expect(cellOf(RECT, 0.5)).toBeNull()
  expect(cellOf(RECT, NaN)).toBeNull()
})

it('verwendet zwei zeitgleich unterschiedliche Größen getrennt voneinander', () => {
  const small = createWorldSpec(fields({ width: 96, depth: 96 }))
  const big = createWorldSpec(fields({ width: 128, depth: 96 }))
  // Dieselben Zellkoordinaten ergeben auf verschiedenen Größen verschiedene Indizes.
  expect(flatIndex(small, 0, 50, 50)).toBe(50 * 96 + 50)
  expect(flatIndex(big, 0, 50, 50)).toBe(50 * 128 + 50)
  expect(cellOf(small, flatIndex(small, 1, 95, 95)!)).toEqual({ storey: 1, x: 95, z: 95 })
  expect(cellOf(big, flatIndex(big, 1, 127, 95)!)).toEqual({ storey: 1, x: 127, z: 95 })
  // Geschosse bleiben auf beiden Größen sauber getrennt.
  expect(flatIndex(small, 1, 0, 0)).toBe(96 * 96)
  expect(flatIndex(big, 1, 0, 0)).toBe(128 * 96)
})

it('wandelt Zelle und Meter exakt hin und zurück', () => {
  for (const cell of [0, 1, 29, 95, 511]) {
    const meters = cellToMeters(cell)
    expect(meters).toBe(cell * CELL_METERS)
    expect(metersToCell(meters!)).toBe(cell)
  }
  expect(cellToMeters(1.5)).toBeNull()
  expect(cellToMeters(NaN)).toBeNull()
  expect(metersToCell(NaN)).toBeNull()
  expect(metersToCell(Infinity)).toBeNull()
  expect(metersToCell(6)).toBe(1) // Meterkante 6 m liegt in Zelle 1 (4 m pro Zelle)
})

it('D-103: gleiche Werte liefern dasselbe Objekt, damit Karte und Felsen nur einmal entstehen', () => {
  const fields = { width: 64, depth: 64, seed: 5, generator: 'world', generatorVersion: 1, layout: 'legacy' }
  expect(createWorldSpec(fields)).toBe(createWorldSpec({ ...fields }))
  expect(createWorldSpec({ ...fields, seed: 6 })).not.toBe(createWorldSpec(fields))
})

it('nimmt eine Weltbeschreibung als Typ an, ohne sie zu verändern', () => {
  const spec: WorldSpec = RECT
  expect(spec.width).toBe(128)
  expect(Object.isFrozen(spec)).toBe(true)
})