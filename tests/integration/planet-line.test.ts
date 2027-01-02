import { expect, it } from 'vitest'
import { logisticsMap } from '../../src/ui/logistics'
import { groundOf } from '../../src/core/planet-ground'
import { atlasPlace, atlasSpot, onFace, spotOf, type Vec } from '../../src/core/sphere'
import { ground } from '../../src/core/terrain-access'
import { SessionWorld } from '../../src/simulation/objectives'
import { decode, encode } from '../../src/persistence/schema'
import { planet2, planetSpec, smallPlanet } from '../fixtures/planet'
import { planetLine } from '../fixtures/planet-line'
import { drivable, tripPath } from '../../src/simulation/exploration-trip'
import { planetCell } from '../../src/core/planet-ground'

const both = [['Planet 2', planetSpec(planet2(), 1)], ['kleiner Planet', planetSpec(smallPlanet())]] as const

it.each(both)('%s: eine Eisenlinie fördert, schmilzt und walzt, auch nach Speichern und Laden', (_, spec) => {
  const { w, store, pose } = planetLine(spec)
  for (let i = 0; i < 1500; i++) w.step()
  const plates = store.input.iron_plate ?? 0
  expect(plates).toBeGreaterThan(3)
  const back = decode(encode(w, pose))
  expect(back.pose).toEqual(pose)
  expect(back.world.spec).toEqual(spec)
  for (let i = 0; i < 1500; i++) {
    w.step()
    back.world.step()
  }
  expect(back.world.buildings.get(store.id)!.input.iron_plate).toBe(w.buildings.get(store.id)!.input.iron_plate)
  expect(w.buildings.get(store.id)!.input.iron_plate).toBeGreaterThan(plates)
})

it.each(both)('%s: auf dem höchsten Berg und nach einer Reise über die ganze Kugel lässt sich speichern', (_, spec) => {
  const g = groundOf(spec),
    row = 3 * g.side + 1,
    cm = spec.cellMeters,
    side = g.side * cm,
    w = new SessionWorld(true, 'industrial', spec)
  let top = 0
  for (let i = 0; i < g.heights.length; i++) {
    const at = atlasSpot(side, (i % row) * cm, Math.floor(i / row) * cm)
    if (at && onFace(g.radius, at.x, at.z) && g.heights[i] > g.heights[top]) top = i
  }
  // Ten different ways round the planet, a look every 30 m.
  for (let n = 0; n < 10; n++)
    for (let a = 0; a < 2 * Math.PI; a += 30 / g.radius) {
      const d: Vec = [Math.cos(a), Math.sin(a) * Math.cos(n * 0.7), Math.sin(a) * Math.sin(n * 0.7)],
        p = atlasPlace(side, spotOf(g.radius, d))
      w.exploration.reveal(p.x, p.z)
    }
  const x = (top % row) * cm,
    z = Math.floor(top / row) * cm,
    pose = { x, y: ground(spec, x, z) + 1.75, z, yaw: 0, pitch: 0 },
    text = encode(w, pose),
    back = decode(text)
  expect(back.pose).toEqual(pose)
  expect(back.world.exploration.revealedCount).toBe(w.exploration.revealedCount)
  // Far below the 5 MiB of a save, so that the factory keeps its room.
  expect(text.length).toBeLessThan(500_000)
})

it.each(both)('%s: die Karte zeigt das Kartenblatt des Spielers und wächst nicht über alle Blätter', (_, spec) => {
  const { w, pose } = planetLine(spec),
    { side } = groundOf(spec),
    cm = spec.cellMeters,
    begin = performance.now(),
    svg = logisticsMap(w, { x: pose.x / cm, z: pose.z / cm, yaw: 0 }, w.regionsUnlocked),
    [x, y, width, height] = /viewBox="([^"]+)"/.exec(svg)![1].split(' ').map(Number)
  expect([width, height]).toEqual([side, side])
  expect(x).toBe(Math.floor(pose.x / cm / side) * side)
  // North is up: the picture counts from the top.
  expect(spec.depth - y - side).toBe(Math.floor(pose.z / cm / side) * side)
  logisticsMap(w, { x: pose.x / cm, z: pose.z / cm, yaw: 1 }, w.regionsUnlocked)
  expect(svg.length).toBeLessThan(2_000_000)
  expect(performance.now() - begin).toBeLessThan(5000)
})

it.each(both)('%s: der Erkundungswagen bleibt auf seinem Kartenblatt', (_, spec) => {
  const w = new SessionWorld(true, 'industrial', spec),
    side = spec.width / 3,
    tile = (c: { x: number; z: number }) => Math.floor(c.z / side) * 3 + Math.floor(c.x / side),
    from = groundOf(spec).spawn,
    start = { x: Math.floor(from.x), z: Math.floor(from.z) },
    cells = (t: number) => Array.from({ length: side * side }, (_, i) => ({ x: (t % 3) * side + (i % side), z: Math.floor(t / 3) * side + Math.floor(i / side) })).filter((c) => drivable(w, c))
  for (let t = 0; t < 6; t++) {
    const land = cells(t)
    expect(land.every((c) => planetCell(spec, c.x, c.z))).toBe(true)
    if (t !== tile(start) && land.length) expect(tripPath(w, start, land[Math.floor(land.length / 2)])).toBeNull()
  }
})

it.each(both)('%s: die Erkundung wird zellgenau gespeichert', (_, spec) => {
  const w = new SessionWorld(true, 'industrial', spec)
  w.exploration.reveal(spec.width * 2, spec.depth * 1.3, 90)
  const cells = w.exploration.snapshot().seen.reduce((n, [, a, b]) => n + b - a + 1, 0)
  expect(cells).toBe(w.exploration.revealedCount)
})
