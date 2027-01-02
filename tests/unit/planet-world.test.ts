import { expect, it } from 'vitest'
import { surroundings } from '../../src/audio/ambience'
import { groundOf, packGround, planetCell, planetGround, planetSeeds, registerPlanet, sphereOf, unpackGround, wayTo } from '../../src/core/planet-ground'
import { atlasPlace, atlasSpot, crossSeam, onFace, seenFrom } from '../../src/core/sphere'
import { startProblem } from '../../src/core/world-check'
import { depositsOf, LATE_ITEMS, oilFields, oreFields, START_ITEMS } from '../../src/core/world-deposits'
import { rockCell, rocksOf } from '../../src/core/world-rocks'
import { heightAt, isWaterCell, worldBuildable, worldSpawnCell } from '../../src/core/world-terrain'
import { regionOf, regionsFor } from '../../src/data/regions'
import { decode, encode } from '../../src/persistence/schema'
import { spawnPose, waterCell } from '../../src/core/terrain-access'
import { Exploration } from '../../src/simulation/exploration'
import { cellOwner, sectionsInView } from '../../src/rendering/sections'
import { SessionWorld } from '../../src/simulation/objectives'
import { newWorldDraft, newWorldPanel, readNewWorld } from '../../src/ui/new-world'
import { planet2, planetSpec, smallPlanet } from '../fixtures/planet'

const two = planetSpec(planet2()),
  small = planetSpec(smallPlanet()),
  both = [['Planet 2', two], ['kleiner Planet', small]] as const

it('packt und entpackt das Gelände ohne Verlust', () => {
  const g = smallPlanet(),
    back = unpackGround(packGround(g))
  expect(back).toEqual(g)
  expect(() => unpackGround(packGround(g).slice(0, -1))).toThrow()
})

it.each(both)('%s: die Landung hat ebenes, trockenes Land und alle Rohstoffe der ersten Linien', (_, spec) => {
  expect(startProblem(spec)).toBeNull()
  const spawn = worldSpawnCell(spec),
    fields = oreFields(spec)
  for (const item of START_ITEMS) {
    const first = fields.find((f) => f.item === item)!
    expect(Math.hypot(first.x - spawn.x, first.z - spawn.z) * spec.cellMeters, item).toBeLessThanOrEqual(92)
  }
  for (const item of [...START_ITEMS, ...LATE_ITEMS]) expect(fields.some((f) => f.item === item && regionOf(f.x, f.z, spec) === 'home'), item).toBe(true)
  expect(oilFields(spec)).toHaveLength(2)
})

it.each(both)('%s: gebaut wird nur auf einer Karte und nie an der Naht', (_, spec) => {
  const g = groundOf(spec),
    cm = spec.cellMeters
  for (let z = 1; z < spec.depth; z += 7)
    for (let x = 1; x < spec.width; x += 5) {
      const at = atlasSpot(g.side * cm, (x + 0.5) * cm, (z + 0.5) * cm)!
      if (worldBuildable(spec, x, z)) expect(onFace(g.radius, at.x, at.z, 2 * cm)).toBe(true)
      expect(Number.isFinite(heightAt(spec, x * cm + 1, z * cm + 1))).toBe(true)
    }
  for (const d of depositsOf(spec))
    for (const f of d.fields) expect(planetCell(spec, f.x, f.z) && !isWaterCell(spec, f.x, f.z) && !rockCell(spec, f.x, f.z)).toBe(true)
  for (const r of Object.values(regionsFor(spec))) expect(planetCell(spec, r.arrival.x, r.arrival.z) && !isWaterCell(spec, r.arrival.x, r.arrival.z)).toBe(true)
})

it('der Planet ist in wenigen Sekunden aufgebaut', () => {
  const spec = planetSpec(planet2(), 1234),
    t = performance.now()
  rocksOf(spec)
  const ms = performance.now() - t
  console.log('Aufbau', Math.round(ms), 'ms,', depositsOf(spec).length, 'Lager,', rocksOf(spec).length, 'Felsen')
  expect(ms).toBeLessThan(15000)
})

it.each(both)('%s: speichern und laden', (_, spec) => {
  const w = new SessionWorld(true, 'industrial', spec)
  const pose = spawnPose(spec)
  w.exploration.reveal(pose.x + 60, pose.z + 20)
  for (let i = 0; i < 20; i++) w.step()
  const text = encode(w, pose),
    back = decode(text)
  expect(back.world.spec).toEqual(spec)
  expect(JSON.parse(encode(back.world, back.pose))).toEqual(JSON.parse(text))
  expect(back.world.exploration.revealedCount).toBe(w.exploration.revealedCount)
})

it('weist einen Spielstand mit unbekanntem Planeten oder falschen Maßen ab', () => {
  const text = encode(new SessionWorld(true, 'industrial', small), spawnPose(small)),
    bad = (f: (o: Record<string, unknown>) => void) => {
      const o = JSON.parse(text)
      f(o.worldSpec ?? o.spec ?? o.world)
      return () => decode(JSON.stringify(o))
    }
  expect(bad((s) => (s.generatorVersion = 12345))).toThrow(/Planet/)
  expect(bad((s) => (s.width = 300))).toThrow()
})

it('flache Welten haben keine Kugel', () => {
  expect(sphereOf(two)).toEqual({ radius: 1630, side: 2720 })
  expect(sphereOf({ ...two, generator: 'world' })).toBeNull()
})

it('„Neue Welt“ bietet den Planeten mit geprüften Startwerten an, auch mit Siedlern', () => {
  registerPlanet(planet2())
  // The newest version counts; the small planet of this test must not be the one that is offered.
  const draft = { ...newWorldDraft(), size: 'planet' as const }
  const spec = (seed: number) => planetSpec(planet2(), seed)
  for (const seed of planetSeeds) expect(startProblem(spec(seed)), String(seed)).toBeNull()
  expect(readNewWorld({ ...draft, seed: '1', profile: 'civilization' })).toMatchObject({ spec: { generator: 'planet', layout: 'planet_city', seed: 1 } })
  expect(newWorldPanel({ ...draft, profile: 'civilization' })).toContain('Lagerstätten sind hier groß')
  expect(newWorldPanel(draft, 'Der Planet fehlt.')).toContain('Der Planet fehlt.')
  expect(newWorldPanel(draft, 'Der Planet fehlt.')).not.toContain('value="planet"')
  const html = newWorldPanel(draft)
  expect(html).toContain('Planet · rund')
  expect(html).toContain('<option value="planet" selected>')
})

it.each(both)('%s: der Boden ist zwischen den Ecken glatt, ohne Lücke zwischen den Zellen, und ebene Zellen bleiben eben', (_, spec) => {
  const g = groundOf(spec),
    row = 3 * g.side + 1,
    at = (x: number, z: number) => g.heights[z * row + x] / 100
  let level = 0
  for (let n = 0; n < 4000; n++) {
    const x = 3 + ((n * 7919) % (3 * g.side - 6)),
      z = 3 + ((n * 104729) % (2 * g.side - 6)),
      t = (n % 97) / 97,
      corners = [at(x, z), at(x + 1, z), at(x, z + 1), at(x + 1, z + 1)]
    expect(planetGround(g, x, z)).toBeCloseTo(corners[0], 9)
    for (const edge of [0, 1]) expect(planetGround(g, x + edge - 1e-9, z + t)).toBeCloseTo(planetGround(g, x + edge, z + t), 5)
    const low = Math.min(...corners), high = Math.max(...corners), h = planetGround(g, x, z + t)
    expect(h).toBeGreaterThanOrEqual(Math.min(corners[0], corners[2]) - 1e-9)
    expect(h).toBeLessThanOrEqual(Math.max(corners[0], corners[2]) + 1e-9)
    if (low !== high) continue
    level++
    expect(planetGround(g, x + 0.37, z + 0.61)).toBeCloseTo(low, 9)
  }
  const s = g.spawn
  for (const [u, v] of [[0.2, 0.7], [0.5, 0.5], [0.9, 0.1]]) expect(heightAt(spec, (s.x + u) * 4, (s.z + v) * 4)).toBeCloseTo(planetGround(g, s.x + u, s.z + v), 9)
  expect(level).toBeGreaterThan(0)
})

it.each(both)('%s: Wege, Aufdeckung und Abschnitte reichen über eine Naht', (_, spec) => {
  const { radius, side } = sphereOf(spec)!,
    cm = spec.cellMeters
  let over = 0
  for (let n = 0; n < 3000; n++) {
    // Pairs near the edge of a chart, some 100 m apart; the second one stepped over the seam if there is one.
    const face = n % 6,
      along = ((n * 37) % 100) / 100 - 0.5,
      a = { face, x: radius * 0.8284 * (n % 2 ? 1 : -1) * 0.97, z: along * radius * 1.2 },
      b = { face, x: a.x + (n % 2 ? 1 : -1) * radius * 0.06, z: a.z + 20 }
    if (!onFace(radius, a.x, a.z)) continue
    const to = crossSeam(radius, b) ?? b,
      from = atlasPlace(side, a),
      there = atlasPlace(side, to),
      way = wayTo(spec, from, there),
      seen = seenFrom(radius, a, to, 0),
      length = Math.hypot(way.dx, way.dz)
    if (to.face !== face) over++
    // The eye sees it where the way points, and as far as the way is long.
    expect(Math.abs(length / Math.hypot(seen[0], seen[2]) - 1)).toBeLessThan(0.03)
    expect((way.dx * seen[0] + way.dz * seen[2]) / length / Math.hypot(seen[0], seen[2])).toBeGreaterThan(0.999)
    expect(wayTo(spec, from, from)).toEqual({ dx: 0, dz: 0 })
    if (to.face !== face && over < 40) {
      const e = new Exploration(spec)
      e.reveal(from.x, from.z, length + 3 * cm)
      expect(e.seen(Math.floor(there.x / cm), Math.floor(there.z / cm))).toBe(true)
      const keys = sectionsInView(spec, { x: from.x, z: from.z, reach: length + 3 * cm })
      expect(keys.has(cellOwner(spec, Math.floor(there.x / cm), Math.floor(there.z / cm))!)).toBe(true)
    }
  }
  expect(over).toBeGreaterThan(100)
})

it.each(both)('%s: Wasser rauscht am Ufer aus seiner Richtung und verstummt im Landesinneren', (_, spec) => {
  const cm = spec.cellMeters,
    wet = (x: number, z: number) => waterCell(spec, x, z)
  let shores = 0,
    inland = 0
  for (let n = 0; n < 40000 && (shores < 20 || inland < 20); n++) {
    const x = 20 + ((n * 7919) % (spec.width - 40)),
      z = 20 + ((n * 104729) % (spec.depth - 40)),
      at = { x: (x + 0.5) * cm, z: (z + 0.5) * cm, yaw: 0 }
    // Near a seam the water of the next chart counts as well; that has a test of its own.
    const spot = atlasSpot(sphereOf(spec)!.side, at.x, at.z)!
    if (wet(x, z) || !onFace(sphereOf(spec)!.radius, spot.x, spot.z, 90)) continue
    const near = Array.from({ length: 21 * 21 }, (_, i) => wet(x - 10 + (i % 21), z - 10 + Math.floor(i / 21))).some(Boolean)
    if (!near) {
      inland++
      expect(surroundings(spec, at, 0).water.gain).toBe(0)
      continue
    }
    // The small planet has its water to the left, Planet 2 on either side.
    const way = wet(x + 1, z) ? 1 : -1
    if (wet(x + way, z) && wet(x + 2 * way, z) && !wet(x - way, z) && !wet(x, z - 1) && !wet(x, z + 1)) {
      shores++
      const { gain, pan } = surroundings(spec, at, 0).water
      expect(gain).toBeGreaterThan(0.8)
      expect(pan * way).toBeGreaterThan(0)
    }
  }
  expect(Math.min(shores, inland)).toBeGreaterThan(5)
})

it.each(both)('%s: Wasser jenseits einer Naht ist so laut wie diesseits', (_, spec) => {
  const { radius, side } = sphereOf(spec)!,
    cm = spec.cellMeters
  let heard = 0
  for (let n = 0; n < 4000; n++) {
    // The same place as seen from both charts: just before the seam on one, just behind it on the other.
    const a = { face: n % 6, x: radius * 0.8284 * (n % 2 ? 1 : -1) * 0.995, z: (((n * 37) % 1000) / 1000 - 0.5) * radius },
      b = crossSeam(radius, { ...a, x: a.x + (n % 2 ? 1 : -1) * 2 * cm })
    if (!b || !onFace(radius, a.x, a.z)) continue
    const from = atlasPlace(side, a),
      there = atlasPlace(side, b)
    if (!wet(spec, there)) continue
    heard++
    expect(surroundings(spec, { ...from, yaw: 0 }, 0).water.gain).toBeGreaterThan(0.4)
  }
  expect(heard).toBeGreaterThan(0)
})
const wet = (spec: (typeof both)[number][1], p: { x: number; z: number }) => waterCell(spec, Math.floor(p.x / spec.cellMeters), Math.floor(p.z / spec.cellMeters))
