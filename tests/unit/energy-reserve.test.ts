import { expect, it } from 'vitest'
import { gridReserve } from '../../src/simulation/energy'

it('Reserve ist die freie Generatorleistung plus die Restentladung der Banken', () => {
  expect(gridReserve(40, 30, [])).toBe(10)
  expect(gridReserve(40, 20, [0])).toBe(20)
  // A bank with 10000 kJ can give its 40 MW rate, one with 2500 kJ only 25 MW.
  expect(gridReserve(40, 30, [10000, 2500])).toBe(10 + 40 + 25)
  // Charge below 100 kJ (less than 1 MW·tick) gives no discharge.
  expect(gridReserve(40, 40, [50])).toBe(0)
})

it('über der Generatorleistung zählt nur die Banken, nie negativ', () => {
  expect(gridReserve(40, 60, [10000])).toBe(40)
  expect(gridReserve(40, 45, [0])).toBe(0)
  expect(gridReserve(0, 0, [])).toBe(0)
})
