import { expect, it } from 'vitest'
import { schauer } from '../../src/rendering/planet/schauer.js'

// The shower of the planet (D-114) follows the passage of the sister before the sun; nothing of it is stored.
const ring = [0, 0, 1],
  sun = (day: number) => [-Math.sin(day * 2 * Math.PI), 0, Math.cos(day * 2 * Math.PI)], // passes behind the sister at day 0
  course = (up: number[]) => Array.from({ length: 1440 }, (_, s) => schauer(ring, sun(s / 1440), up))

it('regnet unter dem Nachbarplaneten einmal am Tag kurz, danach trocknet das Land', () => {
  const day = course([0, 0, 1]),
    wet = day.map((d, s) => (d.regen > 0 ? s : -1)).filter((s) => s >= 0)
  expect(Math.max(...day.map((d) => d.regen))).toBe(1)
  expect(wet.length).toBeGreaterThan(60)
  expect(wet.length).toBeLessThan(150)
  expect(wet.at(-1)! - wet[0]).toBe(wet.length - 1)
  expect(day[wet.at(-1)! + 1].nass).toBe(1)
  expect(day[500]).toEqual({ regen: 0, nass: 0, dampf: 0 })
})
it('auf der Rückseite, wo der Nachbarplanet nie steht, regnet es nicht', () => {
  expect(course([0, 0, -1]).every((d) => d.regen === 0 && d.nass === 0)).toBe(true)
})
