import type { Scene } from '@babylonjs/core/scene'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { CreateBox, Mesh, material } from './landscape'
import { buildable, ground, waterCell } from '../core/terrain-access'
import type { WorldSpec } from '../core/world-spec'
import { settlementStage, settlementStages } from '../simulation/settlement'
import { houseRig, scatter } from './pilot-decor'
import { loadLabModel, type LabModel } from './lab-models'
import { footprint, type Building } from '../simulation/world'

type SettlementWorld = {
  spec: WorldSpec
  settlements: { hub: number | null; population: number }[]
  buildings: Map<number, Building>
  at(x: number, z: number): Building | undefined
}

// 0.9.9-D (D-74): houses on free buildable cells two and three cells around each supply hub, as many as the growth stage
// allows. Decor only: no collision, no picking, no save field. The houses are rebuilt only when the
// set of house cells changes; a building on a house cell sends that house to the next free cell.
export function houseCells(w: SettlementWorld) {
  const cells: { x: number; z: number }[] = []
  for (const s of w.settlements) {
    const hub = s.hub === null ? undefined : w.buildings.get(s.hub)
    if (!hub) continue
    let n = settlementStages[settlementStage(s.population)].houses
    const f = footprint(hub),
      x0 = Math.min(...f.map((c) => c.x)), x1 = Math.max(...f.map((c) => c.x)),
      z0 = Math.min(...f.map((c) => c.z)), z1 = Math.max(...f.map((c) => c.z))
    for (const r of [2, 3])
      for (let z = z0 - r; z <= z1 + r && n > 0; z++)
        for (let x = x0 - r; x <= x1 + r && n > 0; x++) {
          const edge = x === x0 - r || x === x1 + r || z === z0 - r || z === z1 + r
          if (!edge || !buildable(w.spec, x, z) || waterCell(w.spec, x, z) || w.at(x, z) || cells.some((c) => c.x === x && c.z === z)) continue
          cells.push({ x, z })
          n--
        }
  }
  return cells
}

// D-109: three homes of the design lab. The shape follows from the cell, so a house keeps it while others come and go.
const homes = ['house1', 'house2', 'house3'] as const
export const homeOf = (c: { x: number; z: number }) => homes[(((c.x * 5 + c.z * 7) % 3) + 3) % 3]

export class SettlementDecor {
  private meshes: AbstractMesh[] = []
  // null: on its way or not available, then the kit model stands.
  private readonly models = new Map<(typeof homes)[number], LabModel | null>()
  private key = ''
  private cells = new Set<string>()
  private readonly wall: StandardMaterial
  private readonly roof: StandardMaterial
  private readonly window: StandardMaterial

  constructor(private readonly scene: Scene, private readonly kit = false, private readonly lab = false) {
    this.wall = material(scene, 'Wohnhaus Wand', '#c9b89a')
    this.roof = material(scene, 'Wohnhaus Dach', '#8c4a3a')
    this.window = material(scene, 'Wohnhaus Fenster', '#ffd98a')
  }

  // D-80 B: a house stops the body (2.6 m walls plus the 0.32 m body radius) on storey 0.
  blocks(x: number, z: number) {
    const cx = Math.floor(x / 4),
      cz = Math.floor(z / 4)
    return this.cells.has(cx + ',' + cz) && Math.abs(x - cx * 4 - 2) < 1.62 && Math.abs(z - cz * 4 - 2) < 1.62
  }
  update(w: SettlementWorld | null) {
    const cells = w ? houseCells(w) : []
    const key = cells.length ? w!.spec.seed + ' ' + cells.map((c) => c.x + ',' + c.z).join(' ') : ''
    if (key === this.key) return
    this.key = key
    this.cells = new Set(cells.map((c) => c.x + ',' + c.z))
    for (const mesh of this.meshes) mesh.dispose()
    this.meshes = []
    if (!cells.length) return
    if (this.kit) {
      const old: number[][] = []
      for (const c of cells) {
        const x = c.x * 4 + 2, z = c.z * 4 + 2,
          y = ground(w!.spec, x, z),
          yaw = (((c.x * 3 + c.z * 5) % 4) * Math.PI) / 2,
          model = this.lab && this.home(homeOf(c))
        if (!model) {
          old.push([x, y, z, yaw])
          continue
        }
        const house = model.body.createInstance('Wohnhaus')
        house.position.set(x, y, z)
        house.rotationQuaternion = null
        house.rotation.y = yaw
        house.isVisible = true
        house.isPickable = false
        this.meshes.push(house)
      }
      if (old.length) this.meshes.push(scatter(this.scene, houseRig(), 'Wohnhäuser', old))
      return
    }
    const parts: Mesh[] = []
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: StandardMaterial) => {
      const b = CreateBox('Wohnhaus', { width: w, height: h, depth: d }, this.scene)
      b.position.set(x, y, z)
      b.material = m
      parts.push(b)
    }
    for (const c of cells) {
      const x = c.x * 4 + 2, z = c.z * 4 + 2, y = ground(w!.spec, x, z)
      box(2.6, 2.2, 2.6, x, y + 1.1, z, this.wall)
      box(3, 0.3, 3, x, y + 2.35, z, this.roof)
      box(2, 0.5, 2, x, y + 2.75, z, this.roof)
      for (const dx of [-0.6, 0.6]) box(0.5, 0.5, 0.06, x + dx, y + 1.3, z + 1.31, this.window)
    }
    const mesh = Mesh.MergeMeshes(parts, true, true, undefined, false, true)!
    mesh.name = 'Wohnhäuser'
    mesh.isPickable = false
    this.meshes = [mesh]
  }
  private home(kind: (typeof homes)[number]) {
    const model = this.models.get(kind)
    if (model === undefined) {
      this.models.set(kind, null)
      void loadLabModel(this.scene, kind).then((loaded) => {
        if (!loaded || this.scene.isDisposed) return
        this.models.set(kind, loaded)
        this.key = ''
      })
    }
    return model
  }
}
