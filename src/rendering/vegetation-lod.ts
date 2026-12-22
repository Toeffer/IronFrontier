import type { Camera } from '@babylonjs/core/Cameras/camera'
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import type { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import '@babylonjs/core/Meshes/thinInstanceMesh'

// 0.9.7-C2 (D-72): small vegetation is split into 64 m chunks and only the chunks near the camera are drawn.
// V0.10 B04: die Instanzen hängen an der Lebensdauer ihres Abschnitts — ein ferner Abschnitt wird entsorgt und
// beim Zurückkehren aus den gespeicherten Einträgen neu gebaut (keine doppelten Instanzen, kein Fortschreiben von
// Zustand in der Darstellung; Nachwachsen und Ernte leben allein in der Simulation).
export type VegetationType = 'grass' | 'tuft' | 'fern' | 'shrub'

export const CHUNK = 64
// Share of the view distance (camera.maxZ) within which a chunk is drawn.
const CUTOFF: Record<VegetationType, number> = { grass: 0.45, tuft: 0.45, fern: 0.45, shrub: 0.7 }
const HYSTERESIS = 8
const MOVED = 4

interface Chunk {
  type: VegetationType
  name: string
  entries: number[][]
  make: (name: string) => Mesh
  mat: StandardMaterial
  cast: boolean
  minX: number
  maxX: number
  minZ: number
  maxZ: number
  mesh: Mesh | null
}

export class VegetationLod {
  private chunks: Chunk[] = []
  private last: { x: number; z: number; view: number } | null = null
  // Number of times the chunk distances were recomputed; the tests read it.
  recomputes = 0
  // V0.10 B04: echte Mesh-Erzeugungen und -Freigaben (Protokoll für Tests und B09).
  built = 0
  disposed = 0
  // V0.10 H02: a new world has its own vegetation (NatureView); the legacy chunks stay disposed there.
  hidden = false

  constructor(private shadow: ShadowGenerator) {}

  // Entries are [x, y, z, w, h, d, r]. Each one goes to the chunk that contains its x and z. Meshes entstehen erst,
  // wenn die Sicht einen Abschnitt erreicht (update).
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
      this.chunks.push({
        type,
        name: name + ' ' + key,
        entries: list,
        make,
        mat,
        cast,
        minX: cx * CHUNK,
        maxX: (cx + 1) * CHUNK,
        minZ: cz * CHUNK,
        maxZ: (cz + 1) * CHUNK,
        mesh: null,
      })
    }
  }

  private build(c: Chunk) {
    const mesh = c.make(c.name)
    mesh.material = c.mat
    mesh.isPickable = false
    mesh.receiveShadows = true
    const buf = new Float32Array(c.entries.length * 16)
    c.entries.forEach(([x, y, z, w, h, d, r], i) =>
      Matrix.Compose(new Vector3(w, h, d), Quaternion.FromEulerAngles(0, r, 0), new Vector3(x, y, z)).copyToArray(buf, i * 16),
    )
    mesh.thinInstanceSetBuffer('matrix', buf)
    mesh.thinInstanceRefreshBoundingInfo(true)
    if (c.cast) this.shadow.addShadowCaster(mesh)
    c.mesh = mesh
    this.built++
  }

  private release(c: Chunk) {
    if (!c.mesh) return
    if (c.cast) this.shadow.removeShadowCaster(c.mesh)
    c.mesh.dispose()
    c.mesh = null
    this.disposed++
  }

  // Currently built meshes (only chunks within the view).
  meshes(type: VegetationType): Mesh[] {
    return this.chunks.filter((c) => c.type === type && c.mesh).map((c) => c.mesh!)
  }

  // All entries of the type (built and not built) and of the currently built chunks.
  instances(type: VegetationType): number {
    return this.chunks.reduce((sum, c) => sum + (c.type === type ? c.entries.length : 0), 0)
  }

  activeInstances(type: VegetationType): number {
    return this.chunks.reduce((sum, c) => sum + (c.type === type && c.mesh ? c.entries.length : 0), 0)
  }

  chunkCount(type: VegetationType): number {
    return this.chunks.filter((c) => c.type === type).length
  }

  // Call once per frame. A chunk is built while its nearest point is within the cutoff and stays up to 8 m beyond
  // it; leaving the view disposes its mesh, coming back rebuilds it from the stored entries.
  update(camera: Pick<Camera, 'position' | 'maxZ'>) {
    if (this.hidden) {
      if (this.last) this.clear()
      return
    }
    const { x, z } = camera.position,
      view = camera.maxZ
    const moved = !this.last || Math.hypot(x - this.last.x, z - this.last.z) > MOVED
    if (!moved && this.last!.view === view) return
    this.last = { x, z, view }
    this.recomputes++
    for (const c of this.chunks) {
      const d = Math.hypot(Math.max(c.minX - x, 0, x - c.maxX), Math.max(c.minZ - z, 0, z - c.maxZ)),
        limit = CUTOFF[c.type] * view,
        keep = d <= limit + (c.mesh ? HYSTERESIS : 0)
      if (keep && !c.mesh) this.build(c)
      else if (!keep && c.mesh) this.release(c)
      else if (c.mesh) c.mesh.setEnabled(true)
    }
  }

  // Entsorgt alle gebauten Abschnitte (Weltwechsel, Freigabe).
  clear() {
    for (const c of this.chunks) this.release(c)
    this.last = null
  }
}
