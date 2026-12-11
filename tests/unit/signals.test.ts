import { expect, it } from 'vitest'
import { stepRule } from '../../src/simulation/signals'
import type { Rule } from '../../src/simulation/world'

const rule = (inverse: boolean): Rule => ({ sensor: 1, low: 10, high: 20, inverse, priority: 5, mode: 'auto', route: 0 })

// D-46: the bounds themselves switch, strictly between them the last state stays.
it.each([
  [false, 10, false, true],
  [false, 11, false, false],
  [false, 19, true, true],
  [false, 20, true, false],
  [true, 20, false, true],
  [true, 19, false, false],
  [true, 11, true, true],
  [true, 10, true, false],
] as const)('Regel inverse=%s, Messwert %i, vorher %s → %s', (inverse, value, before, after) => {
  expect(stepRule(rule(inverse), value, before)).toBe(after)
})

it('ohne Messwert bleibt der Zustand', () => {
  expect(stepRule(rule(false), null, true)).toBe(true)
  expect(stepRule(rule(true), null, false)).toBe(false)
})
