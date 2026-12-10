import type { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { ground, spawn, station, type Pose } from '../core/terrain'
import type { Landscape } from '../rendering/landscape'
export class Controller {
  keys = new Set<string>()
  sensitivity = 1
  velocity = 0
  grounded = true
  constructor(
    readonly camera: FreeCamera,
    readonly decor: Landscape['decor'],
    readonly occupied: (x: number, z: number) => boolean,
  ) {}
  get pose(): Pose {
    const p = this.camera.position,
      r = this.camera.rotation
    return { x: p.x, y: p.y, z: p.z, pitch: r.x, yaw: r.y }
  }
  restore(p: Pose = spawn) {
    if (this.blocked(p.x, p.z)) {
      // A factory can occupy the original spawn after the player leaves it.
      let candidate: Pose | undefined
      for (let radius = 0; radius < 64 && !candidate; radius++)
        for (let dx = -radius; dx <= radius && !candidate; dx++)
          for (let dz = -radius; dz <= radius && !candidate; dz++) {
            if (Math.max(Math.abs(dx), Math.abs(dz)) !== radius) continue
            const x = spawn.x + dx * 4,
              z = spawn.z + dz * 4
            if (!this.blocked(x, z)) candidate = { ...spawn, x, z, y: ground(x, z) + 1.75 }
          }
      if (candidate) p = candidate
    }
    this.camera.position.set(p.x, Math.max(p.y, ground(p.x, p.z) + 1.75), p.z)
    this.camera.rotation.set(p.pitch, p.yaw, 0)
    this.reset()
  }
  reset() {
    this.keys.clear()
    this.velocity = 0
  }
  look(dx: number, dy: number) {
    const r = this.camera.rotation
    r.y += dx * 0.002 * this.sensitivity
    r.x = Math.max(-1.48, Math.min(1.48, r.x + dy * 0.002 * this.sensitivity))
  }
  jump() {
    if (this.grounded) {
      this.velocity = 6.4
      this.grounded = false
    }
  }
  blocked(x: number, z: number) {
    if (x < 0.4 || z < 0.4 || x > 255.6 || z > 255.6) return true
    for (const a of [-0.32, 0.32])
      for (const b of [-0.32, 0.32]) {
        const cx = Math.floor((x + a) / 4),
          cz = Math.floor((z + b) / 4)
        if ((cx === station.x && cz === station.z) || this.occupied(cx, cz)) return true
      }
    return this.decor.some(
      (p) => (p.x - x) ** 2 + (p.z - z) ** 2 < (p.size * (p.tree ? 0.38 : 1.55) + 0.32) ** 2,
    )
  }
  move(ms: number) {
    const c = this.camera,
      k = this.keys
    const front = Number(k.has('KeyW')) - Number(k.has('KeyS')),
      side = Number(k.has('KeyD')) - Number(k.has('KeyA'))
    const speed =
      (k.has('ShiftLeft') || k.has('ShiftRight') ? 7 : 4.5) / Math.max(1, Math.hypot(front, side))
    const dx = (Math.sin(c.rotation.y) * front + Math.cos(c.rotation.y) * side) * speed
    const dz = (Math.cos(c.rotation.y) * front - Math.sin(c.rotation.y) * side) * speed
    let time = Math.min(ms, 100) / 1000
    while (time > 0) {
      const dt = Math.min(0.016, time)
      time -= dt
      const p = c.position
      if (!this.blocked(p.x + dx * dt, p.z)) p.x += dx * dt
      if (!this.blocked(p.x, p.z + dz * dt)) p.z += dz * dt
      this.velocity -= 18 * dt
      p.y += this.velocity * dt
      const floor = ground(p.x, p.z) + 1.75
      this.grounded = p.y <= floor
      if (this.grounded) {
        p.y = floor
        this.velocity = 0
      }
    }
  }
}
