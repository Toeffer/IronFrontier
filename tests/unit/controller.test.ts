import { expect, it } from 'vitest'
import type { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import type { Kind } from '../../src/data/catalog'
import { limits } from '../../src/data/catalog'
import type { Region } from '../../src/data/regions'
import { Controller, travelPose } from '../../src/player/controller'
import { blocksWalk } from '../../src/simulation/roads'
import { SessionWorld } from '../../src/simulation/objectives'
import { World, type Building } from '../../src/simulation/world'
import { spawn, ground } from '../../src/core/terrain'
import { spawnPose, stationCell } from '../../src/core/terrain-access'
import { createWorldSpec, LEGACY_WORLD } from '../../src/core/world-spec'
import { atlasSpot, directionOf, distance } from '../../src/core/sphere'
import { planetSpec, smallPlanet } from '../fixtures/planet'

// Places a building without the build rules: these tests cover walking only.
function put(w: World, kind: Kind, x: number, z: number, storey?: number): Building {
  const b = { id: w.nextId++, kind, x, z, ...(storey ? { storey } : {}), rotation: 0, left: false, recipe: null, input: {}, output: {}, job: null, slots: [], cursor: 0 } as Building
  w.index(b)
  return b
}

// Stands in for the camera: restore only sets its position and rotation.
function camera() {
  const c = {
    position: { x: 0, y: 0, z: 0, set: (x: number, y: number, z: number) => Object.assign(c.position, { x, y, z }) },
    rotation: { x: 0, y: 0, z: 0, set: (x: number, y: number, z: number) => Object.assign(c.rotation, { x, y, z }) },
  }
  return c
}

it('Fahrwege sind begehbar, andere Gebäude versperren den Weg', () => {
  const w = new World()
  put(w, 'road', 10, 10)
  put(w, 'storage', 12, 10)
  const player = new Controller(camera() as unknown as FreeCamera, [], (x, z) => blocksWalk(w.at(x, z)))
  expect(player.blocked(42, 42)).toBe(false)
  expect(player.blocked(50, 42)).toBe(true)
})

it('Eine Pose auf einem Fahrweg wird nicht auf den Spawn zurückgesetzt', () => {
  const w = new World()
  put(w, 'road', 10, 10)
  const cam = camera()
  const player = new Controller(cam as unknown as FreeCamera, [], (x, z) => blocksWalk(w.at(x, z)))
  player.restore({ x: 42, y: 1.75, z: 42, pitch: 0.1, yaw: 0 })
  expect(cam.position.x).toBe(42)
  expect(cam.position.z).toBe(42)
})

it('Treppe und Stahlbühne tragen die Spielfigur in Geschoss 1 (D-73)', () => {
  const w = new World()
  put(w, 'stairs', 20, 10)
  put(w, 'deck', 20, 11)
  put(w, 'deck', 20, 12)
  put(w, 'storage', 20, 12, 1)
  const cam = camera()
  const player = new Controller(cam as unknown as FreeCamera, [], (x, z, s) => blocksWalk(w.at(x, z, s)), (x, z, feet) => w.surface(x, z, feet))
  player.restore({ x: 82, y: ground(82, 40.5) + 1.75, z: 40.5, pitch: 0, yaw: 0 })
  player.keys.add('KeyW')
  for (let i = 0; i < 12; i++) player.move(100)
  expect(cam.position.z).toBeGreaterThan(44)
  expect(cam.position.y - ground(cam.position.x, cam.position.z)).toBeCloseTo(5.75, 1)
  // The storage on storey 1 stops the walk; under the decks storey 0 stays free.
  for (let i = 0; i < 20; i++) player.move(100)
  expect(cam.position.z).toBeLessThan(48)
  expect(player.blocked(82, 50, 0)).toBe(false)
  expect(player.blocked(82, 50, 1)).toBe(true)
})

it('Bühnenstützen und Treppenwangen halten die Spielfigur auf, die Treppe ist nur in Laufrichtung begehbar (D-80 B)', () => {
  const w = new World()
  const stairs = put(w, 'stairs', 20, 10)
  put(w, 'deck', 24, 10)
  const solid = (x: number, z: number, s: number) => w.obstacle(x, z, s)
  const player = new Controller(camera() as unknown as FreeCamera, [], (x, z, s) => blocksWalk(w.at(x, z, s)), (x, z, feet) => w.surface(x, z, feet), solid)
  // Deck cell 24,10 spans x 96–100, z 40–44; its posts stand 0.2 m inside each corner.
  expect(player.blocked(96.2, 40.2, 0)).toBe(true)
  expect(player.blocked(99.8, 43.8, 0)).toBe(true)
  expect(player.blocked(98, 42, 0)).toBe(false)
  expect(player.blocked(98, 42, 1)).toBe(false)
  // Stairs rising toward +z: the treads are free, the sides are not.
  expect(stairs.rotation).toBe(0)
  expect(player.blocked(82, 42, 0)).toBe(false)
  expect(player.blocked(83.2, 42, 0)).toBe(true)
  expect(player.blocked(80.8, 42, 0)).toBe(true)
  // Walking in from the side stops at the stair wall.
  const cam = camera()
  const side = new Controller(cam as unknown as FreeCamera, [], (x, z, s) => blocksWalk(w.at(x, z, s)), (x, z, feet) => w.surface(x, z, feet), solid)
  side.restore({ x: 78, y: ground(78, 42) + 1.75, z: 42, pitch: 0, yaw: Math.PI / 2 })
  side.keys.add('KeyW')
  for (let i = 0; i < 20; i++) side.move(100)
  expect(cam.position.x).toBeLessThan(81.6)
})

// V0.10 A10: Zellmaß, Grenzen, Start, Station und Reiseziele kommen aus der Weltbeschreibung.
// 128 × 96 'testflat'/'testgrid': halbe Breite 64, halbe Tiefe 48 — der Norden beginnt bei z 48.
const rect = createWorldSpec({ width: 128, depth: 96, seed: 4242, generator: 'testflat', generatorVersion: 0, layout: 'testgrid' })
const walker = (w: World, cam: ReturnType<typeof camera>) =>
  new Controller(cam as unknown as FreeCamera, [], (x, z) => blocksWalk(w.at(x, z)), (x, z, feet) => w.surface(x, z, feet), () => false, rect)

it('Start und Bodenkontakt folgen der Weltbeschreibung (A10)', () => {
  // Bestand bleibt unverändert: Start 126 m, Station (29, 31) in Zellen.
  expect(spawnPose(LEGACY_WORLD)).toEqual(spawn)
  expect(stationCell(LEGACY_WORLD)).toEqual({ x: 29, z: 31 })
  // Testwelt: Kartenmitte (64, 48) in Zellmitten, 1,75 m über Grund; keine Versorgungsstation.
  const p = spawnPose(rect)
  expect(p).toMatchObject({ x: 258, y: 1.75, z: 194, yaw: spawn.yaw, pitch: spawn.pitch })
  expect(stationCell(rect)).toBeNull()
  const cam = camera()
  const player = walker(new World(false, 'legacy', rect), cam)
  player.restore()
  expect(cam.position).toMatchObject({ x: 258, y: 1.75, z: 194 })
  // Die alte Stationszelle sperrt auf der Testwelt nicht; die Bestandswelt sperrt sie weiterhin.
  expect(player.blocked(29 * 4 + 2, 31 * 4 + 2)).toBe(false)
  expect(new Controller(camera() as unknown as FreeCamera, [], () => false).blocked(29 * 4 + 2, 31 * 4 + 2)).toBe(true)
})

it('Bewegung an allen Rändern folgt den Weltgrenzen (A10)', () => {
  const w = new World(false, 'legacy', rect)
  const cam = camera()
  const player = walker(w, cam)
  // West- und Südrand: innerhalb 0,4 m frei, dahinter gesperrt.
  expect(player.blocked(0.5, 0.5)).toBe(false)
  expect(player.blocked(0.3, 5)).toBe(true)
  expect(player.blocked(5, 0.3)).toBe(true)
  // Ostgrenze bei 128 × 4 = 512 m: die alte Kartengrenze bei 384 m ist frei, 512 m sperrt.
  expect(player.blocked(384, 40)).toBe(false)
  expect(player.blocked(511.5, 40)).toBe(false)
  expect(player.blocked(511.7, 40)).toBe(true)
  // Südgrenze bei 96 × 4 = 384 m.
  expect(player.blocked(40, 383.5)).toBe(false)
  expect(player.blocked(40, 383.7)).toBe(true)
  // Die Bestandswelt sperrt bereits bei 96 × 4 = 384 m.
  expect(new Controller(camera() as unknown as FreeCamera, [], () => false).blocked(384, 40)).toBe(true)
  // Laufen bis an die Ostgrenze: der Körper bleibt innerhalb 512 m stehen und am Boden.
  player.restore({ ...spawnPose(rect), x: 505, z: 100, y: 1.75, yaw: 0, pitch: 0 })
  player.keys.add('KeyD')
  for (let i = 0; i < 40; i++) player.move(100)
  expect(cam.position.x).toBeLessThanOrEqual(512 - 0.4)
  expect(cam.position.x).toBeGreaterThan(511)
  expect(cam.position.y).toBeCloseTo(1.75, 5)
})

it('Rückkehr aus einer entfernten Region: Reise und Rückweg über die alte Kartengrenze (A10)', () => {
  const w = new World(false, 'legacy', rect)
  const cam = camera()
  const player = walker(w, cam)
  // Reiseziel Norden: Ankunftsfeld (31, 71) in Zellmitten → (126, 286).
  const north = travelPose(rect, 'north')!
  expect(north).toMatchObject({ x: 126, z: 286 })
  player.restore(north)
  expect([cam.position.x, cam.position.z]).toEqual([126, 286])
  // Rückreise ins Werk: Ankunftsfeld (31, 23) → (126, 94).
  const home = travelPose(rect, 'home')!
  expect(home).toMatchObject({ x: 126, z: 94 })
  player.restore(home)
  expect([cam.position.x, cam.position.z]).toEqual([126, 94])
  // Zu Fuß über die frühere Kartengrenze x = 95 | 96 (= 384 m): sie hält nicht mehr auf.
  player.restore({ ...home, x: 380, y: 1.75, z: 100, yaw: 0, pitch: 0 })
  player.keys.add('KeyD')
  for (let i = 0; i < 40; i++) player.move(100)
  expect(cam.position.x).toBeGreaterThan(384)
  expect(cam.position.y).toBeCloseTo(1.75, 5)
})

it('ein ungültiges Reiseziel überschreibt keine Position (A10)', () => {
  // Die Bestandstabelle kennt nur 96 × 96; auf einer 64 × 64-Welt liegt jedes Ankunftsfeld außerhalb.
  const small = createWorldSpec({ width: 64, depth: 64, seed: 1, generator: 'testflat', generatorVersion: 0, layout: 'legacy' })
  expect(travelPose(small, 'east')).toBeNull()
  expect(travelPose(small, 'north')).toBeNull()
  // Unbekannte Region und Bestandstreue: gültige Ziele bleiben gültig, der Bestand unverändert.
  expect(travelPose(rect, 'west' as Region)).toBeNull()
  expect(travelPose(LEGACY_WORLD, 'east')).toMatchObject({ x: 72 * 4 + 2, z: 31 * 4 + 2, y: ground(72 * 4 + 2, 31 * 4 + 2) + 1.75 })
  expect(travelPose(rect, 'east')).not.toBeNull()
})

it('Interaktionsreichweite bleibt vier Meter (A10)', () => {
  const w = new SessionWorld(false, 'legacy', rect)
  w.guide.enabled = false
  expect(limits.interact).toBe(4)
  // Testgelände: Eisenfeld bei (10, 10)–(11, 11). Handabbau nur innerhalb von vier Metern.
  expect(w.gather(10, 10, 4)).toBe('ok')
  expect(w.gather(10, 11, 4.01)).toBe('range')
  expect(w.gather(10, 11, -1)).toBe('range')
})

it.each([400, 560])('auf dem Planeten (Radius %i m) führt der Weg geradeaus über die Nähte und die Pole zurück an den Start', (radius) => {
  const g = smallPlanet(radius, 200 + radius)
  // Flat, dry and without obstacles: this is about the way alone.
  g.heights.fill(0)
  g.water.fill(-32768)
  const spec = planetSpec(g),
    side = g.side * 4
  for (const yaw of [0, 0.7, 2.1]) {
    const c = camera(),
      player = new Controller(c as unknown as FreeCamera, [], () => false, undefined, undefined, spec),
      site = stationCell(spec)!,
      start = { x: (site.x + 9) * 4, z: (site.z - 4) * 4 }
    player.restore({ ...spawnPose(spec), ...start, yaw })
    player.blocked = () => false
    player.keys.add('KeyW')
    const from = atlasSpot(side, start.x, start.z)!,
      there = directionOf(radius, from.face, from.x, from.z),
      faces = new Set<number>()
    let walked = 0,
      nearest = Infinity
    for (let n = 0; walked < 2 * Math.PI * radius * 1.01 && n < 25 * radius; n++) {
      const before = atlasSpot(side, c.position.x, c.position.z)!
      player.move(90)
      const at = atlasSpot(side, c.position.x, c.position.z)!,
        here = directionOf(radius, at.face, at.x, at.z),
        step = distance(radius, directionOf(radius, before.face, before.x, before.z), here)
      expect(step).toBeGreaterThan(0.25)
      expect(step).toBeLessThan(0.42)
      faces.add(at.face)
      walked += step
      if (walked > radius) nearest = Math.min(nearest, distance(radius, here, there))
    }
    expect(faces.size).toBeGreaterThanOrEqual(4)
    expect(nearest).toBeLessThan(radius * 0.005)
  }
})
