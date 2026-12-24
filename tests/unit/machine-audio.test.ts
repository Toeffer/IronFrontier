import { afterEach, expect, it, vi } from 'vitest'
import { freshWarnings, jamKnocks, jamLoop, pickVoices, soundClass, sounds, voiceGain, voicePan } from '../../src/audio/machines'
import type { Building } from '../../src/simulation/world'
import { Sound } from '../../src/audio/sound'
import { readSettings } from '../../src/app/settings'

afterEach(() => vi.unstubAllGlobals())

it('calls only warning reasons that are new since the last check (D-79 D)', () => {
  expect(freshWarnings(null, new Set(['Kein Strom']))).toEqual([])
  expect(freshWarnings(new Set(['Kein Strom']), new Set(['Kein Strom', 'Ausgang voll']))).toEqual(['Ausgang voll'])
  expect(freshWarnings(new Set(['Ausgang voll']), new Set())).toEqual([])
})

it('knocks unevenly inside the jam loop (D-79 D)', () => {
  const gaps = jamKnocks.slice(1).map((t, i) => t - jamKnocks[i]).concat(jamLoop - jamKnocks[jamKnocks.length - 1])
  expect(new Set(gaps.map((g) => g.toFixed(2))).size).toBe(gaps.length)
  expect(Math.max(...jamKnocks)).toBeLessThan(jamLoop)
})

it('maps the main kinds to their sound class and falls back to generic', () => {
  expect(soundClass('miner')).toBe('drill')
  expect(soundClass('smelter')).toBe('furnace')
  expect(soundClass('constructor')).toBe('press')
  expect(soundClass('generator')).toBe('generator')
  expect(soundClass('road')).toBe('generic')
})

it('power plants, pumps and the Kleinminer sound while they work, valves and stalled machines do not', () => {
  const b = (kind: string, job: unknown = null) => ({ kind, job }) as unknown as Building
  for (const kind of ['generator', 'coal_generator', 'reactor', 'water_pump', 'oil_pump']) expect(sounds(b(kind), 'work'), kind).toBe(true)
  expect(sounds(b('fuel_miner', {}), 'work')).toBe(true)
  expect(sounds(b('valve'), 'work')).toBe(false)
  expect(sounds(b('smelter', {}), 'error')).toBe(false)
  expect(soundClass('fuel_miner')).toBe('drill')
})

it('pickVoices returns at most six voices, nearest first', () => {
  const candidates = Array.from({ length: 8 }, (_, i) => ({ x: i + 1, z: 0 }))
  const voices = pickVoices({ x: 0, z: 0 }, candidates)
  expect(voices).toHaveLength(6)
  expect(voices[0]).toBe(candidates[0])
  expect(voices.at(-1)).toBe(candidates[5])
})

it('pickVoices ignores machines farther than 24 m', () => {
  const far = { x: 30, z: 0 }
  const near = { x: 3, z: 4 }
  expect(pickVoices({ x: 0, z: 0 }, [far, near])).toEqual([near, null, null, null, null, null])
})

it('pickVoices keeps a building in its voice slot when the set barely changes', () => {
  const a = { x: 1, z: 0 }
  const b = { x: 2, z: 0 }
  const c = { x: 3, z: 0 }
  const first = pickVoices({ x: 0, z: 0 }, [a, b, c])
  const d = { x: 0.5, z: 0 }
  const second = pickVoices({ x: 0, z: 0 }, [a, b, c, d], 6, 24, first)
  expect(second.slice(0, 4)).toEqual([a, b, c, d])
})

it('voiceGain is the base level at 0 m, zero from 24 m on, and monotonic', () => {
  expect(voiceGain(0, 'drill')).toBeGreaterThan(0)
  expect(voiceGain(24, 'drill')).toBe(0)
  expect(voiceGain(30, 'drill')).toBe(0)
  let previous = Infinity
  for (let d = 0; d <= 24; d += 2) {
    const gain = voiceGain(d, 'press')
    expect(gain).toBeLessThanOrEqual(previous)
    previous = gain
  }
})

it('voicePan is positive for a machine to the right of the view and clamped to ±0.8', () => {
  // Yaw 0 faces north (+z), so +x is to the right.
  expect(voicePan(5, 0, 0)).toBeGreaterThan(0)
  expect(voicePan(5, 0, 0)).toBeLessThanOrEqual(0.8)
  expect(voicePan(100, 0, 0)).toBe(0.8)
  expect(voicePan(-100, 0, 0)).toBe(-0.8)
  expect(voicePan(0, 5, 0)).toBe(0)
  // Facing east (yaw +π/2), the right-hand side is -z.
  expect(voicePan(0, 5, Math.PI / 2)).toBeLessThan(0)
})

it('old stored settings load the new volume categories with defaults', () => {
  vi.stubGlobal('localStorage', { getItem: () => JSON.stringify({ volume: 0.3 }) })
  const s = readSettings()
  expect(s.machineVolume).toBe(0.8)
  expect(s.uiVolume).toBe(1)
  expect(s.ambientVolume).toBe(0.7)
  expect(s.volume).toBe(0.3)
})

it('out-of-range volume categories fall back to their defaults', () => {
  vi.stubGlobal('localStorage', { getItem: () => JSON.stringify({ machineVolume: 5, uiVolume: -1 }) })
  const s = readSettings()
  expect(s.machineVolume).toBe(0.8)
  expect(s.uiVolume).toBe(1)
})

it('unlock without an AudioContext does not throw', () => {
  vi.stubGlobal('AudioContext', undefined)
  const sound = new Sound()
  expect(() => sound.unlock()).not.toThrow()
  expect(sound.machines).toBeNull()
})
