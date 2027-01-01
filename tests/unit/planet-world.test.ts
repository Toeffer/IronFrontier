import { expect, it } from 'vitest'
import { groundOf, packGround, planetCell, planetSeeds, registerPlanet, sphereOf, unpackGround } from '../../src/core/planet-ground'
import { atlasSpot, onFace } from '../../src/core/sphere'
import { startProblem } from '../../src/core/world-check'
import { depositsOf, LATE_ITEMS, oilFields, oreFields, START_ITEMS } from '../../src/core/world-deposits'
import { rockCell, rocksOf } from '../../src/core/world-rocks'
import { heightAt, isWaterCell, worldBuildable, worldSpawnCell } from '../../src/core/world-terrain'
import { regionOf, regionsFor } from '../../src/data/regions'
import { decode, encode } from '../../src/persistence/schema'
import { spawnPose } from '../../src/core/terrain-access'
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

it('„Neue Welt“ bietet den Planeten mit geprüften Startwerten an, aber noch ohne Siedler', () => {
  registerPlanet(planet2())
  // The newest version counts; the small planet of this test must not be the one that is offered.
  const draft = { ...newWorldDraft(), size: 'planet' as const }
  const spec = (seed: number) => planetSpec(planet2(), seed)
  for (const seed of planetSeeds) expect(startProblem(spec(seed)), String(seed)).toBeNull()
  expect(readNewWorld({ ...draft, profile: 'civilization' })).toMatchObject({ error: expect.stringContaining('noch keine Siedler') })
  const html = newWorldPanel(draft)
  expect(html).toContain('Planet (Vorschau)')
  expect(html).toContain('<option value="planet" selected>')
})
