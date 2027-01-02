import { chartsNear, sphereOf } from '../core/planet-ground'
import type { Scene } from '@babylonjs/core/scene'
import type { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { rocksOf, type Rock } from '../core/world-rocks'
import type { WorldSpec } from '../core/world-spec'
import type { GroundView } from './ground-sections'
import { styles } from './valley-shapes'
import { Waterfall } from './waterfall'

const REACH = 240,
  TOP_REACH = 700 // m; farther out the ground colour shows the rock

// D-92: the solid rocks of a new world, drawn at full size in every style and quality, because they stop the player.
export class RockView {
  private meshes: { kind: Rock['kind']; mesh: Mesh }[] = []
  private fall: Waterfall | null = null
  private spec?: WorldSpec
  private last = ''
  constructor(private readonly scene: Scene, private readonly shadow: ShadowGenerator) {}
  update(spec: WorldSpec, camera: GroundView, overhead: boolean, time = 0, night = 0) {
    if (spec !== this.spec) {
      this.fall?.dispose()
      const rock = rocksOf(spec).find((r) => r.kind === 'fall')
      this.fall = rock ? new Waterfall(this.scene, rock) : null
    }
    this.fall?.update(camera, time, night)
    const x = Math.round(camera.position.x / 8) * 8,
      z = Math.round(camera.position.z / 8) * 8,
      reach = overhead ? TOP_REACH : Math.min(REACH, camera.maxZ),
      state = x + '/' + z + '/' + reach
    if (spec === this.spec && state === this.last) return
    this.spec = spec
    this.last = state
    // On a flat map the middle of a rock may lie outside while its foot blocks cells inside.
    const flat = !sphereOf(spec),
      charts = chartsNear(spec, x, z, reach),
      rocks = rocksOf(spec).filter((r) => charts.some((c) => (flat || (r.x >= c.x0 && r.x < c.x1 && r.z >= c.z0 && r.z < c.z1)) && Math.hypot(r.x - c.x, r.z - c.z) <= reach))
    if (rocks.length && !this.meshes.length) this.build()
    for (const { kind, mesh } of this.meshes) {
      const batch: number[] = []
      for (const r of rocks) {
        if (r.kind !== kind) continue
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
    for (const [kind, name] of [['cliff', 'Tafelberg'], ['arch', 'Bogen'], ['fall', 'Wasserfallwand']] as const) {
      const mesh = styles[kind]().mesh(this.scene, 'Fels · ' + name, 'facets')
      mesh.material = surface
      mesh.receiveShadows = false // Large slanted faces show stripes of their own shadow.
      this.shadow.addShadowCaster(mesh)
      this.meshes.push({ kind, mesh })
    }
  }
  dispose() {
    this.fall?.dispose()
    this.fall = null
    this.meshes[0]?.mesh.material?.dispose()
    for (const { mesh } of this.meshes) mesh.dispose()
    this.meshes = []
  }
}
