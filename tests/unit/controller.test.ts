import { expect, it } from 'vitest'
import type { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import type { Kind } from '../../src/data/catalog'
import { Controller } from '../../src/player/controller'
import { blocksWalk } from '../../src/simulation/roads'
import { World, type Building } from '../../src/simulation/world'
import { ground } from '../../src/core/terrain'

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
