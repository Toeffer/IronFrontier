import type { Scene } from '@babylonjs/core/scene'
import type { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { rocksOf } from '../core/world-rocks'
import type { WorldSpec } from '../core/world-spec'
import type { GroundView } from './ground-sections'
import { styles } from './valley-shapes'

const REACH = 240,
  TOP_REACH = 700 // m; farther out the ground colour shows the rock

// D-92: the solid rocks of a new world, drawn at full size in every style and quality, because they stop the player.
export class RockView {
  private meshes: { arch: boolean; mesh: Mesh }[] = []
  private spec?: WorldSpec
  private last = ''
  constructor(private readonly scene: Scene, private readonly shadow: ShadowGenerator) {}
  update(spec: WorldSpec, camera: GroundView, overhead: boolean) {
    const x = Math.round(camera.position.x / 8) * 8,
      z = Math.round(camera.position.z / 8) * 8,
      reach = overhead ? TOP_REACH : Math.min(REACH, camera.maxZ),
      state = x + '/' + z + '/' + reach
    if (spec === this.spec && state === this.last) return
    this.spec = spec
    this.last = state
    const rocks = rocksOf(spec)
    if (rocks.length && !this.meshes.length) this.build()
    for (const { arch, mesh } of this.meshes) {
      const batch: number[] = []
      for (const r of rocks) {
        if (r.arch !== arch || Math.hypot(r.x - x, r.z - z) > reach) continue
        const c = Math.cos(r.angle) * r.w,
          s = Math.sin(r.angle) * r.w
        batch.push(c, 0, -s, 0, 0, r.h, 0, 0, s, 0, c, 0, r.x, r.y, r.z, 1)
      }
      mesh.setEnabled(batch.length > 0)
      if (batch.length) mesh.thinInstanceSetBuffer('matrix', new Float32Array(batch))
    }
  }
  private build() {
    const surface = new StandardMaterial('Fels · fest', this.scene)
    surface.specularColor.set(0.018, 0.022, 0.016)
    surface.backFaceCulling = false
    for (const arch of [false, true]) {
      const mesh = styles[arch ? 'arch' : 'cliff']().mesh(this.scene, arch ? 'Fels · Bogen' : 'Fels · Tafelberg', 'facets')
      mesh.material = surface
      mesh.receiveShadows = false // Large slanted faces show stripes of their own shadow.
      this.shadow.addShadowCaster(mesh)
      this.meshes.push({ arch, mesh })
    }
  }
  dispose() {
    this.meshes[0]?.mesh.material?.dispose()
    for (const { mesh } of this.meshes) mesh.dispose()
    this.meshes = []
  }
}
