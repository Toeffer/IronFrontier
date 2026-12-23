import { expect, it } from 'vitest'
import { FALL_REACH, surroundings } from '../../src/audio/ambience'
import { rocksOf } from '../../src/core/world-rocks'
import { createWorldSpec, LEGACY_WORLD } from '../../src/core/world-spec'
import { lakeCentre, riverCenter } from '../../src/core/world-terrain'

const at = (generatorVersion: number) => createWorldSpec({ width: 128, depth: 128, seed: 99, generator: 'world', generatorVersion, layout: 'legacy' }),
  spec = at(3),
  fall = rocksOf(spec).find((r) => r.kind === 'fall')!,
  lake = lakeCentre(spec)

it('hears the waterfall fade with distance and from its side (D-94)', () => {
  // From the lake the wall is straight ahead at its own angle.
  const front = (d: number, turn = 0) =>
    surroundings(spec, { x: fall.x - Math.sin(fall.angle) * d, z: fall.z - Math.cos(fall.angle) * d, yaw: fall.angle + turn }, 0).fall
  expect(front(50).gain).toBeGreaterThan(front(100).gain)
  expect(front(100).gain).toBeGreaterThan(0)
  expect(front(FALL_REACH + 60).gain).toBe(0)
  expect(front(100).pan).toBeCloseTo(0)
  // Looking to the left of it, it sounds from the right.
  expect(front(100, -Math.PI / 2).pan).toBeGreaterThan(0.7)
})

it('stays without waterfall noise in worlds that have none', () => {
  expect(surroundings(at(2), { x: fall.x, z: fall.z, yaw: 0 }, 0).fall.gain).toBe(0)
  expect(surroundings(LEGACY_WORLD, { x: 126, z: 126, yaw: 0 }, 0)).toMatchObject({ fall: { gain: 0 }, water: { gain: 0 } })
})

it('hears the river at its bank and the lake more quietly', () => {
  const x = 60,
    z = riverCenter(spec, x),
    bank = surroundings(spec, { x, z: z + 10, yaw: 0 }, 0).water.gain
  expect(bank).toBeGreaterThan(surroundings(spec, { x, z: z + 30, yaw: 0 }, 0).water.gain)
  expect(surroundings(spec, { x, z: z + 60, yaw: 0 }, 0).water.gain).toBe(0)
  expect(surroundings(spec, { ...lake, yaw: 0 }, 0).water.gain).toBeLessThan(bank)
})

it('has birds by day and crickets by night, never both', () => {
  const hear = (night: number) => surroundings(LEGACY_WORLD, { x: 126, z: 126, yaw: 0 }, night)
  expect(hear(0).birds).toBeGreaterThan(0)
  expect(hear(0).crickets).toBe(0)
  expect(hear(1).birds).toBe(0)
  expect(hear(1).crickets).toBeGreaterThan(0)
})
