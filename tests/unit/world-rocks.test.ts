import type { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { expect, it } from 'vitest'
import { buildable, fluid, ore, spawnPose } from '../../src/core/terrain-access'
import { startProblem } from '../../src/core/world-check'
import { rockAt, rockCell, rocksOf } from '../../src/core/world-rocks'
import { createWorldSpec } from '../../src/core/world-spec'
import { isFordCell, isWaterCell, lakeCentre, reservedAreas, worldSpawnCell } from '../../src/core/world-terrain'
import { implemented } from '../../src/data/tech'
import type { Item } from '../../src/data/catalog'
import { enabledMapSizes } from '../../src/data/maps'
import { regionsFor } from '../../src/data/regions'
import { decode, encode } from '../../src/persistence/schema'
import { Controller } from '../../src/player/controller'
import { drivable, tripPath } from '../../src/simulation/exploration-trip'
import { standsOf } from '../../src/simulation/fieldwork'
import { SessionWorld } from '../../src/simulation/objectives'

const world = (seed: number, generatorVersion = 3, width = 128, depth = width) =>
  createWorldSpec({ width, depth, seed, generator: 'world', generatorVersion, layout: 'testgrid' })
// Zelle mitten im Fels.
const inRock = (spec: ReturnType<typeof world>) => {
  const r = rocksOf(spec).find((r) => r.kind === 'cliff' && Math.min(r.x, r.z) > 40 && Math.max(r.x, r.z) < 470)!
  return { x: Math.floor(r.x / 4), z: Math.floor(r.z / 4) }
}

it('D-92: jeder geprüfte Startwert hat Felsen, genug Bauland und erreichbare Vorkommen und Ankünfte', () => {
  for (const size of enabledMapSizes())
    for (const seed of size.seeds) {
      const spec = world(seed, 3, size.width, size.depth),
        label = size.id + ' ' + seed
      expect(startProblem(spec), label).toBeNull()
      let land = 0,
        rock = 0
      for (let z = 0; z < spec.depth; z++)
        for (let x = 0; x < spec.width; x++) {
          if (isWaterCell(spec, x, z)) continue
          land++
          if (!rockCell(spec, x, z)) continue
          rock++
          if (ore(spec, x, z) || fluid(spec, x, z) || buildable(spec, x, z)) throw Error(label + ': Fels auf ' + x + ',' + z)
        }
      expect(rock / land, label).toBeGreaterThan(0.03)
      expect(rock / land, label).toBeLessThan(0.2)
      for (const r of reservedAreas(spec)) expect(rockAt(spec, r.x, r.z, 8), label).toBe(false)
      for (const [x, z] of standsOf(spec)) if (rockCell(spec, x, z)) throw Error(label + ': Niederwald im Fels')
      // Jedes einzelne Erzfeld und jede Ankunft liegt am selben begehbaren Gebiet wie der Start.
      const seen = new Uint8Array(spec.width * spec.depth),
        p = spawnPose(spec),
        queue = [Math.floor(p.z / 4) * spec.width + Math.floor(p.x / 4)]
      seen[queue[0]] = 1
      for (let i = 0; i < queue.length; i++) {
        const x = queue[i] % spec.width,
          z = Math.floor(queue[i] / spec.width)
        for (const [nx, nz] of [[x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]]) {
          const k = nz * spec.width + nx
          if (nx < 0 || nz < 0 || nx >= spec.width || nz >= spec.depth || seen[k] || rockCell(spec, nx, nz)) continue
          if (isWaterCell(spec, nx, nz) && !isFordCell(spec, nx, nz)) continue
          seen[k] = 1
          queue.push(k)
        }
      }
      for (const { arrival: a } of Object.values(regionsFor(spec))) expect(seen[a.z * spec.width + a.x], label).toBe(1)
      // Ohne Fels unerreichbar war kein Feld der geprüften Startwerte.
      for (let k = 0; k < seen.length; k++)
        if (!seen[k] && ore(spec, k % spec.width, Math.floor(k / spec.width))) throw Error(label + ': Erz unerreichbar')
    }
}, 60000)

it('D-92: Fels sperrt Bau, Schritt und Fahrt; der Spieler wird aus dem Fels gesetzt', () => {
  const spec = world(7),
    w = new SessionWorld(true, 'industrial', spec),
    c = inRock(spec),
    x = c.x * 4 + 2,
    z = c.z * 4 + 2
  w.inventory.iron_plate = 1000
  expect(w.place({ kind: 'storage', ...c, rotation: 0, left: false }, { ...c, range: 3, px: -1000, pz: -1000 })).toBe('ground')
  expect(drivable(w, c)).toBe(false)
  const p = spawnPose(spec),
    start = { x: Math.floor(p.x / 4), z: Math.floor(p.z / 4) }
  expect(tripPath(w, start, c)).toBeNull()
  const camera = { position: { x: 0, y: 0, z: 0, set(a: number, b: number, d: number) { Object.assign(this, { x: a, y: b, z: d }) } }, rotation: { x: 0, y: 0, z: 0, set() {} } }
  const player = new Controller(camera as unknown as FreeCamera, [], () => false, undefined, undefined, spec)
  expect(player.blocked(x, z)).toBe(true)
  expect(player.blocked(x, z, 1)).toBe(true)
  player.restore({ x, y: 3, z, pitch: 0, yaw: 0 })
  expect(rockAt(spec, camera.position.x, camera.position.z)).toBe(false)
})

it('D-92: unter einem Felsbogen bleibt der Durchgang frei, gebaut wird dort nicht', () => {
  const spec = world(7, 3, 512),
    all = rocksOf(spec),
    // Ein Bogen, dem kein anderer Fels nahe steht.
    r = all.find((a) => a.kind === 'arch' && all.every((b) => a === b || Math.hypot(a.x - b.x, a.z - b.z) > 2 * (a.w + b.w)))!,
    c = Math.cos(r.angle),
    s = Math.sin(r.angle)
  expect(rockAt(spec, r.x, r.z)).toBe(false)
  expect(rockAt(spec, r.x + 0.95 * r.w * c, r.z - 0.95 * r.w * s)).toBe(true)
  expect(rockAt(spec, r.x - 0.95 * r.w * c, r.z + 0.95 * r.w * s)).toBe(true)
  expect(buildable(spec, Math.floor(r.x / 4), Math.floor(r.z / 4))).toBe(false)
})

it('D-92: Welten der Version 1 bleiben ohne feste Felsen und laden mit Gebäuden an diesen Stellen', () => {
  const old = world(7, 1),
    c = inRock(world(7))
  expect(rocksOf(old)).toEqual([])
  expect(buildable(old, c.x, c.z)).toBe(true)
  const w = new SessionWorld(true, 'industrial', old)
  w.researched = [...implemented]
  const cost = w.buildCost('road', c)
  for (const [k, n] of Object.entries(cost)) w.inventory[k as Item] = n
  expect(w.place({ kind: 'road', ...c, rotation: 0, left: false }, { ...c, range: 3, px: -1000, pz: -1000 })).toBe('ok')
  const loaded = decode(encode(w, spawnPose(old))).world
  expect(loaded.spec.generatorVersion).toBe(1)
  expect(loaded.at(c.x, c.z)?.kind).toBe('road')
})

it('D-93: jeder geprüfte Startwert hat einen Wasserfall am See, zum Start gewandt; Welten der Version 2 bleiben ohne', () => {
  for (const size of enabledMapSizes().slice(0, 2))
    for (const seed of size.seeds) {
      const spec = world(seed, 3, size.width, size.depth),
        label = size.id + ' ' + seed,
        falls = rocksOf(spec).filter((r) => r.kind === 'fall')
      expect(falls, label).toHaveLength(1)
      const [r] = falls,
        // Fußpunkt des Wassers vor der Wand.
        x = r.x - Math.sin(r.angle) * 0.42 * r.w,
        z = r.z - Math.cos(r.angle) * 0.42 * r.w,
        lake = lakeCentre(spec),
        spawn = worldSpawnCell(spec)
      expect(isWaterCell(spec, Math.floor(x / 4), Math.floor(z / 4)), label).toBe(true)
      expect(Math.hypot(r.x - spawn.x * 4, r.z - spawn.z * 4), label).toBeGreaterThan(Math.hypot(lake.x - spawn.x * 4, lake.z - spawn.z * 4))
      expect(rockAt(spec, r.x, r.z), label).toBe(true)
      expect(rocksOf(world(seed, 2, size.width, size.depth)).some((r) => r.kind === 'fall'), label).toBe(false)
    }
})
