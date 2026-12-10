import { it, expect } from 'vitest'
import type { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Controller } from '../../src/player/controller'
it('Bewegung normalisiert Diagonalen, kollidiert und landet nach Sprung', () => {
  const camera = { position: { x: 126, y: 1.75, z: 126 }, rotation: { x: 0, y: 0 } } as FreeCamera
  const p = new Controller(camera, [], (x, z) => x === 32 && z === 32)
  p.keys.add('KeyW')
  p.keys.add('KeyD')
  p.move(100)
  expect(Math.hypot(p.pose.x - 126, p.pose.z - 126)).toBeCloseTo(0.45)
  p.jump()
  p.move(100)
  expect(p.pose.y).toBeGreaterThan(2)
  for (let i = 0; i < 30; i++) {
    p.move(100)
    expect(p.blocked(p.pose.x, p.pose.z)).toBe(false)
  }
  expect(p.pose.y).toBeCloseTo(1.75)
  expect(p.blocked(p.pose.x, p.pose.z)).toBe(false)
  camera.position.x = 130
  camera.position.z = 127
  p.keys.delete('KeyD')
  for (let i = 0; i < 10; i++) p.move(100)
  expect(p.pose.z).toBeLessThan(127.69)
})
