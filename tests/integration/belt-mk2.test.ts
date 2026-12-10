import { expect, it } from 'vitest'
import type { Bag, Kind } from '../../src/data/catalog'
import { SessionWorld } from '../../src/simulation/objectives'
import type { Building } from '../../src/simulation/world'

const aim = (x: number, z: number) => ({ x, z, range: 0, px: 0, pz: 0 })
function put(w: SessionWorld, kind: Kind, x: number, z: number, rotation = 1, left = false): Building {
  expect(w.place({ kind, x, z, rotation, left }, aim(x, z))).toBe('ok')
  return w.at(x, z)!
}
// Source storage with an 'all' outlet, then the belts, then the sink storage. Everything faces +x.
function rig(w: SessionWorld, kinds: Kind[]) {
  const source = put(w, 'storage', 10, 20)
  source.input = { iron_plate: 600 }
  source.outlet = 'all'
  kinds.forEach((kind, i) => put(w, kind, 11 + i, 20))
  return { source, sink: put(w, 'storage', 11 + kinds.length, 20) }
}
// Two belts +x, a left curve, three belts +z: the curve is the only turn in the line.
function turn(w: SessionWorld) {
  const source = put(w, 'storage', 10, 20)
  source.input = { iron_plate: 600 }
  source.outlet = 'all'
  for (const x of [11, 12, 13]) put(w, 'belt_mk2', x, 20)
  put(w, 'curve_mk2', 14, 20, 1, true)
  for (const z of [21, 22, 23]) put(w, 'belt_mk2', 14, z, 0)
  return { source, sink: put(w, 'storage', 14, 24, 0) }
}
// Warm-up 300 ticks, empty the sink, then count what arrives in 1200 ticks (2 minutes).
function delivered(w: SessionWorld, sink: Building) {
  for (let i = 0; i < 300; i++) w.step()
  sink.input = {}
  for (let i = 0; i < 1200; i++) w.step()
  return sink.input.iron_plate ?? 0
}
// The window boundary can catch one item more or less than the steady rate, hence ±1.
function expectRate(count: number, expected: number) {
  expect(Math.abs(count - expected)).toBeLessThanOrEqual(1)
}
const stock = (w: SessionWorld) => {
  w.researched.push('logistics_2')
  w.inventory = { iron_plate: 100, iron_rod: 20, steel_plate: 20 }
}
const total = (bag: Bag) => Object.values(bag).reduce((n, v) => n + v, 0)

it('T04 Band Mk1 fördert 60/min', () => {
  const w = new SessionWorld()
  stock(w)
  const { sink } = rig(w, Array<Kind>(8).fill('belt'))
  expectRate(delivered(w, sink), 120)
})

it('T04 Band Mk2 fördert 120/min', () => {
  const w = new SessionWorld()
  stock(w)
  const { sink } = rig(w, Array<Kind>(8).fill('belt_mk2'))
  expectRate(delivered(w, sink), 240)
})

it('T04 Mk1 dann Mk2 wird durch das Mk1-Glied begrenzt (120/min)', () => {
  const w = new SessionWorld()
  stock(w)
  const { sink } = rig(w, [...Array<Kind>(4).fill('belt'), ...Array<Kind>(4).fill('belt_mk2')])
  expectRate(delivered(w, sink), 120)
})

it('T04 Mk2 dann Mk1 wird durch das Mk1-Glied begrenzt (120/min)', () => {
  const w = new SessionWorld()
  stock(w)
  const { sink } = rig(w, [...Array<Kind>(4).fill('belt_mk2'), ...Array<Kind>(4).fill('belt')])
  expectRate(delivered(w, sink), 120)
})

it('T04 Kurvenband Mk2 in einer Mk2-Linie fördert 120/min', () => {
  const w = new SessionWorld()
  stock(w)
  const { sink } = turn(w)
  expectRate(delivered(w, sink), 240)
})

it('T04 Mk2-Linie ohne Mehrfachtransfer und ohne Verlust', () => {
  const w = new SessionWorld()
  stock(w)
  const { source, sink } = rig(w, Array<Kind>(8).fill('belt_mk2'))
  const stored = () =>
    total(source.input) +
    total(sink.input) +
    w.sorted().reduce((n, b) => n + b.slots.filter(Boolean).length, 0)
  const before = stored()
  for (let i = 0; i < 600; i++) {
    w.step()
    // Each transfer phase moves a building's item at most once, as source and as destination.
    const from = w.handoffs.map((h) => h.from.id)
    const to = w.handoffs.map((h) => h.to.id)
    expect(new Set(from).size).toBe(from.length)
    expect(new Set(to).size).toBe(to.length)
    expect(stored()).toBe(before)
  }
})
