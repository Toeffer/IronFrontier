import { expect, it } from 'vitest'
import type { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import type { Kind } from '../../src/data/catalog'
import { Controller } from '../../src/player/controller'
import { blocksWalk } from '../../src/simulation/roads'
import { World, type Building } from '../../src/simulation/world'

// Places a building without the build rules: these tests cover walking only.
function put(w: World, kind: Kind, x: number, z: number): Building {
  const b = { id: w.nextId++, kind, x, z, rotation: 0, left: false, recipe: null, input: {}, output: {}, job: null, slots: [], cursor: 0 } as Building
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
