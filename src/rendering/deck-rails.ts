import type { Scene } from '@babylonjs/core/scene'
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { CreateBox, Mesh, material } from './landscape'
import { deckRailRig, scatter } from './pilot-decor'
import { ground } from '../core/terrain-access'
import type { WorldSpec } from '../core/world-spec'
import { directions, type Building } from '../simulation/world'

// D-80 B: railings on the free edges of the storey-1 decks. An edge is free when the next cell holds no deck, no stairs
// arriving from there and no lift. Look only: the body can still step off (a player without stairs must not be trapped).
type DeckWorld = { spec: WorldSpec; floors: Map<number, Building>; at(x: number, z: number, storey?: number): Building | undefined }
export type Edge = { x: number; z: number; side: number }

export function freeEdges(w: DeckWorld): Edge[] {
  const edges: Edge[] = []
  for (const key of [...w.floors.keys()].sort((a, b) => a - b)) {
    const x = key % w.spec.width,
      z = Math.floor(key / w.spec.width)
    for (let side = 0; side < 4; side++) {
      const [dx, dz] = directions[side],
        nx = x + dx,
        nz = z + dz
      if (w.floors.has(nz * w.spec.width + nx)) continue
      const next = w.at(nx, nz)
      // Stairs whose top end meets this deck, or a lift shaft, leave the edge open.
      if (next?.kind === 'lift' || (next?.kind === 'stairs' && next.rotation === (side + 2) % 4)) continue
      edges.push({ x, z, side })
    }
  }
  return edges
}

export class DeckRails {
  private mesh: Mesh | null = null
  private key = ''
  private readonly paint: StandardMaterial

  constructor(private readonly scene: Scene, private readonly kit = false) {
    this.paint = material(scene, 'Geländer', '#e1a044')
  }

  // hidden: the top view with storey 1 hidden (H) hides the rails as well.
  update(w: DeckWorld | null, hidden = false) {
    this.mesh?.setEnabled(!hidden)
    const edges = w ? freeEdges(w) : []
    const key = edges.map((e) => e.x + ',' + e.z + ',' + e.side).join(' ')
    if (key === this.key) return
    this.key = key
    this.mesh?.dispose()
    this.mesh = null
    if (!edges.length) return
    if (this.kit) {
      this.mesh = scatter(this.scene, deckRailRig(), 'Deckgeländer', edges.map((e) => {
        const [dx, dz] = directions[e.side],
          x = e.x * 4 + 2,
          z = e.z * 4 + 2
        return [x + dx * 1.94, ground(w!.spec, x, z) + 4, z + dz * 1.94, dx === 0 ? 0 : Math.PI / 2]
      }))
      this.mesh.setEnabled(!hidden)
      return
    }
    const parts: Mesh[] = []
    const box = (w: number, h: number, d: number, x: number, y: number, z: number) => {
      const b = CreateBox('Geländer', { width: w, height: h, depth: d }, this.scene)
      b.position.set(x, y, z)
      b.material = this.paint
      parts.push(b)
    }
    for (const e of edges) {
      const [dx, dz] = directions[e.side],
        cx = e.x * 4 + 2 + dx * 1.94,
        cz = e.z * 4 + 2 + dz * 1.94,
        along = dx === 0,
        base = ground(w!.spec, e.x * 4 + 2, e.z * 4 + 2)
      // Top rail 1.1 m and knee rail 0.55 m above the deck top (4 m), posts at both ends and in the middle.
      for (const y of [5.1, 4.55]) box(along ? 4 : 0.06, 0.06, along ? 0.06 : 4, cx, base + y, cz)
      for (const o of [-1.94, 0, 1.94]) box(0.06, 1.1, 0.06, cx + (along ? o : 0), base + 4.55, cz + (along ? 0 : o))
    }
    this.mesh = Mesh.MergeMeshes(parts, true, true, undefined, false, true)!
    this.mesh.name = 'Deckgeländer'
    this.mesh.isPickable = false
    this.mesh.setEnabled(!hidden)
  }
}
