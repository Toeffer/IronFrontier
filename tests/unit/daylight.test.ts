import { expect, it } from 'vitest'
import { dayPhase, daylight, dayTicks } from '../../src/rendering/daylight'

// D-79 B: noon is exactly the fixed light of 0.9.7 to 0.9.11.
it('Mittag entspricht dem bisherigen Licht', () => {
  const d = daylight(0.5)
  d.sun.direction.forEach((v, i) => expect(v).toBeCloseTo([0.42, -0.8, 0.34][i]!, 6))
  expect(d.sun.intensity).toBeCloseTo(1.27, 6)
  d.sun.colour.forEach((v, i) => expect(v).toBeCloseTo([1, 0.93, 0.78][i]!, 6))
  d.fog.forEach((v, i) => expect(v).toBeCloseTo([0.69, 0.82, 0.83][i]!, 6))
  expect(d.ambient.scale).toBe(1)
  expect(d.environment).toBe(1)
  expect(d.sky.level).toBe(1)
  expect(d.sky.tint).toEqual([0, 0, 0])
  expect(d.night).toBe(0)
})

it('Die Nacht bleibt lesbar, das Licht kommt immer von oben', () => {
  const midnight = daylight(0)
  expect(midnight.night).toBe(1)
  expect(midnight.ambient.scale).toBeGreaterThanOrEqual(0.55)
  expect(midnight.sun.intensity).toBeGreaterThanOrEqual(0.3)
  for (let p = 0; p < 1; p += 0.01) expect(daylight(p).sun.direction[1]).toBeLessThan(-0.3)
})

it('Kein Sprung im Tagesverlauf, ein Tag dauert 24 Minuten', () => {
  const step = 1 / 1440
  for (let p = 0; p < 1; p += step) {
    const a = daylight(p), b = daylight((p + step) % 1)
    expect(Math.abs(a.sun.intensity - b.sun.intensity)).toBeLessThan(0.02)
    for (let i = 0; i < 3; i++) {
      expect(Math.abs(a.sun.direction[i]! - b.sun.direction[i]!)).toBeLessThan(0.02)
      expect(Math.abs(a.fog[i]! - b.fog[i]!)).toBeLessThan(0.02)
    }
  }
  expect(dayTicks).toBe(24 * 60 * 10)
  expect(dayPhase(0)).toBeCloseTo(0.3)
  expect(dayPhase(dayTicks)).toBeCloseTo(0.3)
})
