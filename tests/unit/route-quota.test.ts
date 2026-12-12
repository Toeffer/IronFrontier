import { expect, it } from 'vitest'
import { routeQuota } from '../../src/simulation/freight'
import { SessionWorld } from '../../src/simulation/objectives'
import type { Route } from '../../src/simulation/world'

const route = (patch: Partial<Route>): Route => ({
  id: 1, source: 1, destination: 2, item: null, wait: null, locked: false, every: null,
  target: 30, priority: 5, created: 0, log: new Array<number>(16).fill(0), logMinute: 0,
  ...patch,
})

it('D-51 vor der ersten vollen Minute: keine Minuten, keine Quote', () => {
  const w = new SessionWorld()
  w.tick = 599
  expect(routeQuota(w, route({}))).toEqual({ minutes: 0, delivered: 0, perMinute: 0, quota: null })
  // Created in minute 0 at tick 300: minute 1 is the first full minute after it, so nothing is measured at tick 700 yet.
  w.tick = 700
  expect(routeQuota(w, route({ created: 300 }))).toEqual({ minutes: 0, delivered: 0, perMinute: 0, quota: null })
})

it('D-51 Lücke von mehr als 16 Minuten: alte Eimer zählen nicht mehr', () => {
  const w = new SessionWorld()
  w.tick = 20 * 600
  const q = routeQuota(w, route({ log: new Array<number>(16).fill(5), logMinute: 0 }))
  expect(q).toEqual({ minutes: 15, delivered: 0, perMinute: 0, quota: 0 })
})

it('D-51 zählt genau 15 volle Minuten, nicht 16', () => {
  const w = new SessionWorld()
  w.tick = 16 * 600
  // Minute 0 is the sixteenth-oldest bucket: 1000 there must not be counted; minutes 1 to 15 hold one piece each.
  const log = new Array<number>(16).fill(1)
  log[0] = 1000
  const q = routeQuota(w, route({ log, logMinute: 15 }))
  expect(q).toEqual({ minutes: 15, delivered: 15, perMinute: 1, quota: 15 / (30 * 15) })
})
