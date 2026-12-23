import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'

const puffs = 7,
  limit = 36
/** scale: Größe der Wolke, 1 = Schornstein. */
export type Chimney = { x: number; y: number; z: number; scale?: number }

// Design pilot: smoke over working stacks. Driven by the tick, so a paused game stands still. One draw call.
export class PilotSmoke {
  readonly mesh: Mesh
  private readonly matrices = new Float32Array(puffs * limit * 16)
  private readonly colours = new Float32Array(puffs * limit * 4)
  private readonly material: StandardMaterial
  constructor(scene: Scene, name = 'Schornsteinrauch', private readonly reach = 95) {
    const n = 32,
      bytes = new Uint8Array(n * n * 4)
    for (let i = 0; i < n * n; i++) {
      const x = ((i % n) + 0.5) / n - 0.5,
        y = (Math.floor(i / n) + 0.5) / n - 0.5,
        a = Math.max(0, 1 - Math.hypot(x, y) * 2)
      bytes.set([255, 255, 255, 255 * a * a * (3 - 2 * a)], i * 4)
    }
    const texture = RawTexture.CreateRGBATexture(bytes, n, n, scene)
    texture.hasAlpha = true
    this.material = new StandardMaterial(name, scene)
    this.material.diffuseTexture = texture
    this.material.useAlphaFromDiffuseTexture = true
    this.material.disableLighting = true
    this.material.disableDepthWrite = true
    this.material.backFaceCulling = false
    this.mesh = CreatePlane(name, { size: 1 }, scene)
    this.mesh.material = this.material
    this.mesh.hasVertexAlpha = true
    this.mesh.isPickable = false
    this.mesh.alwaysSelectAsActiveMesh = true
    this.mesh.isVisible = false
    this.mesh.thinInstanceSetBuffer('matrix', this.matrices, 16, false)
    this.mesh.thinInstanceSetBuffer('color', this.colours, 4, false)
  }
  update(chimneys: Chimney[], camera: { position: { x: number; z: number } }, time: number, night: number) {
    const eye = camera.position,
      gap = (c: Chimney) => Math.hypot(c.x - eye.x, c.z - eye.z),
      near = chimneys.filter((c) => gap(c) < this.reach)
    // Far to near, so the translucent puffs blend in order.
    near.sort((a, b) => gap(a) - gap(b)).splice(limit)
    near.reverse()
    let i = 0
    for (const c of near)
      for (let k = 0; k < puffs; k++) {
        const own = Math.abs(Math.sin(c.x * 3.1 + c.z * 7.7)),
          t = (time / 62 + k / puffs + own) % 1,
          grow = c.scale ?? 1,
          size = (0.4 + 1.7 * t) * grow,
          x = c.x + (1.7 * t * t + 0.16 * Math.sin(k * 2.4 + own * 6)) * grow,
          z = c.z + 0.8 * t * t * grow,
          yaw = Math.atan2(x - eye.x, z - eye.z),
          cos = Math.cos(yaw) * size,
          sin = Math.sin(yaw) * size
        this.matrices.set([cos, 0, -sin, 0, 0, size, 0, 0, sin, 0, cos, 0, x, c.y + (0.1 + 3.4 * t) * grow, z, 1], i * 16)
        this.colours.set([1, 1, 1, 0.85 * Math.min(1, t * 8) * (1 - t) * Math.min(1, (this.reach - gap(c)) / 20)], i * 4)
        i++
      }
    this.mesh.isVisible = i > 0
    this.mesh.thinInstanceCount = i
    if (!i) return
    const light = 0.78 - 0.6 * night
    this.material.emissiveColor.set(light, light * 0.98, light * 0.95)
    this.mesh.thinInstanceBufferUpdated('matrix')
    this.mesh.thinInstanceBufferUpdated('color')
  }
}
