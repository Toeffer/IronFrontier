import { expect, it } from 'vitest'
import { createWorldSpec, LEGACY_WORLD } from '../../src/core/world-spec'
import { Factory } from '../../src/simulation/production'
import { SessionWorld } from '../../src/simulation/objectives'

// A03: every world instance carries its own spec; the default keeps the legacy 96 x 96 / seed 9146 map.
const rect = createWorldSpec({
  width: 128,
  depth: 96,
  seed: 4242,
  generator: 'terrain',
  generatorVersion: LEGACY_WORLD.generatorVersion,
  layout: 'legacy',
})

it('defaults every construction form to the legacy spec', () => {
  expect(new SessionWorld().spec).toBe(LEGACY_WORLD)
  expect(new SessionWorld(true).spec).toBe(LEGACY_WORLD)
  expect(new SessionWorld(true, 'industrial').spec).toBe(LEGACY_WORLD)
  expect(new Factory().spec).toBe(LEGACY_WORLD)
  // The legacy defaults stay the values the game has always used.
  expect(LEGACY_WORLD.width).toBe(96)
  expect(LEGACY_WORLD.depth).toBe(96)
  expect(LEGACY_WORLD.seed).toBe(9146)
})

it('keeps two concurrent instances\' dimensions and seeds separate', () => {
  const legacy = new SessionWorld()
  const modern = new SessionWorld(true, 'industrial', rect)
  expect(legacy.spec).toBe(LEGACY_WORLD)
  expect(legacy.spec.width).toBe(96)
  expect(legacy.spec.seed).toBe(9146)
  expect(modern.spec).toBe(rect)
  expect(modern.spec.width).toBe(128)
  expect(modern.spec.seed).toBe(4242)
  // Creating the second instance leaves the legacy spec untouched.
  expect(LEGACY_WORLD.width).toBe(96)
  expect(legacy.spec).not.toBe(modern.spec)
})

it('preserves the classic profile constraint for existing call sites', () => {
  expect(() => new SessionWorld(false, 'industrial')).toThrow('Klassik erfordert das Regelprofil legacy')
  expect(new SessionWorld(true, 'industrial', rect).profile).toBe('industrial')
})

it('passes the spec through the inheritance chain', () => {
  const w = new Factory(true, 'industrial', rect)
  expect(w.spec).toBe(rect)
  // SessionWorld inherits World's constructor and accepts the same third argument.
  expect(new SessionWorld(true, 'industrial', rect).spec).toBe(rect)
})

it('keeps instance state isolated while both worlds exist', () => {
  const a = new SessionWorld()
  const b = new SessionWorld()
  const aim = { x: 10, z: 20, range: 0, px: 0, pz: 0 }
  expect(a.place({ kind: 'storage', x: 10, z: 20, rotation: 1, left: false }, aim)).toBe('ok')
  expect(a.buildings.size).toBe(1)
  expect(b.buildings.size).toBe(0)
  expect(b.place({ kind: 'storage', x: 10, z: 20, rotation: 1, left: false }, aim)).toBe('ok')
  expect(a.buildings.size).toBe(1)
  expect(b.buildings.size).toBe(1)
})