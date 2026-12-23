import type { Scene } from '@babylonjs/core/scene'
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { CreateBox, CreateCylinder, Mesh, material } from './landscape'
import { ground } from '../core/terrain-access'
import { LEGACY_WORLD, type WorldSpec } from '../core/world-spec'
import { scatter, workshopRig } from './pilot-decor'
import { workshopTile } from './nature'

// 0.9.7-B (D-72): field workshop decor near the spawn, shown in the Foundations rules only. Stage 1 is a folding bench,
// stage 2 adds a stone field kiln with a charcoal mound, stage 3 swaps the folding bench for a metal bench.
// Decor only: no collision, no picking, no save field. Parts are rebuilt on a stage change, never per frame.
export class WorkshopDecor {
  private parts: Mesh[] = []
  private stage = -1
  private spec: WorldSpec | null = null
  private readonly wood: StandardMaterial
  private readonly steel: StandardMaterial
  private readonly stone: StandardMaterial
  private readonly coal: StandardMaterial

  constructor(private readonly scene: Scene, private readonly kit = false) {
    this.wood = material(scene, 'Klapptisch', '#8a6a4a')
    this.steel = material(scene, 'Werkbank Stahl', '#849398')
    this.stone = material(scene, 'Feldofen Stein', '#7d7a72')
    this.coal = material(scene, 'Holzkohle', '#2b2e31')
  }

  update(stage: number, spec: WorldSpec = LEGACY_WORLD) {
    if (stage === this.stage && spec === this.spec) return
    this.stage = stage
    this.spec = spec
    for (const m of this.parts) m.dispose()
    this.parts = []
    const tile = workshopTile(spec)
    if (stage < 1 || !tile) return
    const x = tile.x * spec.cellMeters + 1,
      z = tile.z * spec.cellMeters + 1,
      y = ground(spec, x, z)
    if (this.kit) {
      this.parts.push(scatter(this.scene, workshopRig(stage), 'Feldwerkstatt', [[x, y, z, 0]]))
      return
    }
    const box = (name: string, w: number, h: number, d: number, dx: number, dy: number, dz: number, m: StandardMaterial) => {
      const b = CreateBox(name, { width: w, height: h, depth: d }, this.scene)
      b.position.set(x + dx, y + dy, z + dz)
      b.material = m
      b.isPickable = false
      this.parts.push(b)
    }
    if (stage < 3) {
      box('Klapptisch', 1.2, 0.06, 0.6, 0, 0.8, 0, this.wood)
      for (const dx of [-0.5, 0.5]) for (const dz of [-0.25, 0.25]) box('Klappbein', 0.05, 0.8, 0.05, dx, 0.4, dz, this.steel)
    } else {
      box('Metallwerkbank', 1.4, 0.08, 0.7, 0, 0.9, 0, this.steel)
      for (const dx of [-0.6, 0.6]) for (const dz of [-0.28, 0.28]) box('Werkbankbein', 0.08, 0.9, 0.08, dx, 0.45, dz, this.steel)
    }
    if (stage >= 2) {
      const kiln = CreateCylinder('Feldofen', { diameter: 1.0, height: 0.9, tessellation: 12 }, this.scene)
      kiln.position.set(x + 1.5, y + 0.45, z)
      kiln.material = this.stone
      kiln.isPickable = false
      const mound = CreateCylinder('Meiler', { diameterBottom: 0.9, diameterTop: 0.2, height: 0.5, tessellation: 12 }, this.scene)
      mound.position.set(x + 1.5, y + 0.25, z + 1.1)
      mound.material = this.coal
      mound.isPickable = false
      this.parts.push(kiln, mound)
    }
  }
}
