import type { Camera } from '@babylonjs/core/Cameras/camera'
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import type { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import '@babylonjs/core/Meshes/thinInstanceMesh'

// 0.9.7-C2 (D-72): small vegetation is split into 64 m chunks and only the chunks near the camera are drawn.
export type VegetationType = 'grass' | 'tuft' | 'fern' | 'shrub'

export const CHUNK = 64
// Share of the view distance (camera.maxZ) within which a chunk is drawn.
const CUTOFF: Record<VegetationType, number> = { grass: 0.45, tuft: 0.45, fern: 0.45, shrub: 0.7 }
const HYSTERESIS = 8
const MOVED = 4

interface Chunk {
  mesh: Mesh
  type: VegetationType
  count: number
  minX: number
  maxX: number
  minZ: number
  maxZ: number
}

export class VegetationLod {
  private chunks: Chunk[] = []
  private last: { x: number; z: number; view: number } | null = null
  // Number of times the chunk distances were recomputed; the tests read it.
  recomputes = 0

  constructor(private shadow: ShadowGenerator) {}

  // Entries are [x, y, z, w, h, d, r]. Each one goes to the chunk that contains its x and z.
  add(
    type: VegetationType,
    name: string,
    entries: number[][],
    make: (name: string) => Mesh,
    mat: StandardMaterial,
    cast = false,
  ) {
    const groups = new Map<string, number[][]>()
    for (const e of entries) {
      const key = Math.floor(e[0] / CHUNK) + ',' + Math.floor(e[2] / CHUNK)
      const list = groups.get(key) ?? []
      groups.set(key, list)
      list.push(e)
    }
    for (const [key, list] of groups) {
      const [cx, cz] = key.split(',').map(Number)
      const mesh = make(name + ' ' + key)
      mesh.material = mat
      mesh.isPickable = false
      mesh.receiveShadows = true
      mesh.setEnabled(false)
      const buf = new Float32Array(list.length * 16)
      list.forEach(([x, y, z, w, h, d, r], i) =>
        Matrix.Compose(new Vector3(w, h, d), Quaternion.FromEulerAngles(0, r, 0), new Vector3(x, y, z)).copyToArray(buf, i * 16),
      )
      mesh.thinInstanceSetBuffer('matrix', buf)
      mesh.thinInstanceRefreshBoundingInfo(true)
      if (cast) this.shadow.addShadowCaster(mesh)
      this.chunks.push({
        mesh,
        type,
        count: list.length,
        minX: cx * CHUNK,
        maxX: (cx + 1) * CHUNK,
        minZ: cz * CHUNK,
        maxZ: (cz + 1) * CHUNK,
      })
    }
  }

  meshes(type: VegetationType): Mesh[] {
    return this.chunks.filter((c) => c.type === type).map((c) => c.mesh)
  }

  instances(type: VegetationType): number {
    return this.chunks.reduce((sum, c) => sum + (c.type === type ? c.count : 0), 0)
  }

  // Call once per frame. A chunk is shown while its nearest point is within the cutoff, and stays shown up to 8 m beyond it.
  update(camera: Camera) {
    const { x, z } = camera.position,
      view = camera.maxZ
    const moved = !this.last || Math.hypot(x - this.last.x, z - this.last.z) > MOVED
    if (!moved && this.last!.view === view) return
    this.last = { x, z, view }
    this.recomputes++
    for (const c of this.chunks) {
      const d = Math.hypot(Math.max(c.minX - x, 0, x - c.maxX), Math.max(c.minZ - z, 0, z - c.maxZ)),
        limit = CUTOFF[c.type] * view
      c.mesh.setEnabled(d <= limit + (c.mesh.isEnabled() ? HYSTERESIS : 0))
    }
  }
}
