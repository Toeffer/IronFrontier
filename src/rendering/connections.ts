import type { Scene } from '@babylonjs/core/scene'
import { Matrix } from '@babylonjs/core/Maths/math.vector'
import { CreateBox, Mesh, material } from './landscape'
import { ground } from '../core/terrain-access'
import {
  accepts,
  directions,
  footprint,
  liftStoreys,
  outPorts,
  type Building,
  type Placement,
  type World,
} from '../simulation/world'

type Link = { x: number; y?: number; z: number; direction: number }

// Link across the edge from cell (x, z) towards `direction`; a and b are the buildings on either side.
function link(
  a: Placement | null | undefined,
  b: Placement | null | undefined,
  x: number,
  z: number,
  direction: number,
  foundations: boolean,
  // D-73: the storey of the edge; a lift's out port and input belong to one storey each.
  s = 0,
): Link | null {
  if (!a || !b || a === b) return null
  const [dx, dz] = directions[direction],
    opposite = (direction + 2) % 4,
    nx = x + dx,
    nz = z + dz,
    mx = x * 4 + 2 + dx * 2,
    mz = z * 4 + 2 + dz * 2
  const isOut = (p: Placement, cx: number, cz: number, d: number) =>
    outPorts(p).some((port) => port.x === cx && port.z === cz && port.dir === d && (port.storey ?? p.storey ?? 0) === s)
  const takes = (p: Placement) => p.kind !== 'lift' || liftStoreys(p).in === s
  if (isOut(a, x, z, direction) && takes(b) && accepts(b, nx, nz, opposite, foundations))
    return { x: mx, z: mz, direction }
  if (isOut(b, nx, nz, opposite) && takes(a) && accepts(a, x, z, direction, foundations))
    return { x: mx, z: mz, direction: opposite }
  return null
}

function model(scene: Scene, preview: boolean, pilot = false, lab = false) {
  const deck = material(scene, 'Fördersteg', preview ? '#36c6b0' : '#405158', preview),
    // Painted instead of glowing in the pilot valley, where daylight turns the markings white.
    trim = material(scene, 'Stegmarkierung', preview ? '#9dffe5' : pilot ? '#b98a3e' : '#ffd277', preview || !pilot)
  function part(width: number, height: number, depth: number, x: number, y: number, z: number) {
    const b = CreateBox('Stegteil', { width, height, depth }, scene)
    b.position.set(x, y, z)
    return b
  }
  const parts = [part(1.38, 0.18, 0.68, 0, 0.59, 0)]
  parts[0].material = deck
  for (const side of [-1, 1]) {
    const rail = part(0.13, 0.15, 0.72, side * 0.77, 0.73, 0)
    const arrow = part(0.11, 0.04, 0.39, side * 0.12, 0.72, 0)
    arrow.rotation.y = -side * 0.65
    rail.material = arrow.material = trim
    parts.push(arrow)
    // The belts of the lab are narrower and bring their own edges (D-98).
    if (lab) rail.dispose()
    else parts.push(rail)
  }
  const mesh = Mesh.MergeMeshes(parts, true, true, undefined, false, true)!
  if (lab) mesh.bakeTransformIntoVertices(Matrix.Scaling(0.7, 1, 1))
  mesh.name = preview ? 'Anschlussvorschau' : 'Förderstege'
  mesh.isPickable = false
  mesh.isVisible = false
  mesh.receiveShadows = !preview
  return mesh
}

export class Connections {
  private readonly mesh: Mesh
  private readonly previews: Mesh[]
  private readonly links = new Map<string, Link>()
  private previewKey = ''
  private notice = ''

  constructor(scene: Scene, pilot = false, lab = false) {
    this.mesh = model(scene, false, pilot, lab)
    const ghost = model(scene, true, false, lab)
    this.previews = [ghost, ...Array.from({ length: 7 }, () => ghost.clone('Anschlussvorschau'))]
  }

  clear() {
    this.links.clear()
    this.mesh.isVisible = false
    this.preview(null, null, false)
  }

  sync(w: World, changed: Building[], visible: ReadonlyMap<number, unknown> = w.buildings) {
    if (!changed.length) return
    for (const building of changed)
      for (const { x, z } of footprint(building))
        directions.forEach(([dx, dz], direction) => {
          // D-73: links join neighbours within one storey; a lift has an edge on each storey.
          for (const s of building.kind === 'lift' ? [0, 1] : [building.storey ?? 0]) {
            const key = Math.min(x, x + dx) + '/' + Math.min(z, z + dz) + '/' + (direction % 2) + '/' + s
            const a = w.at(x, z, s), b = w.at(x + dx, z + dz, s)
            const found = a && b && visible.has(a.id) && visible.has(b.id) && link(a, b, x, z, direction, w.foundations, s)
            // V0.10 C03: Förderstege liegen auf der Bodenhöhe der Welt (Bestand 0, unverändert).
            if (found) this.links.set(key, { ...found, y: s * 4 + ground(w.spec, found.x, found.z) })
            else this.links.delete(key)
          }
        })
    this.mesh.isVisible = this.links.size > 0
    if (!this.mesh.isVisible) return
    const buffer = new Float32Array(this.links.size * 16),
      transform = Matrix.Identity()
    let offset = 0
    for (const { x, y, z, direction } of this.links.values()) {
      Matrix.RotationYToRef((direction * Math.PI) / 2, transform)
      transform.setTranslationFromFloats(x, y ?? 0, z)
      transform.copyToArray(buffer, offset)
      offset += 16
    }
    this.mesh.thinInstanceSetBuffer('matrix', buffer)
  }

  preview(w: World | null, p: Placement | null, valid: boolean) {
    const key = p && w ? [w.revision, p.x, p.z, p.storey, p.kind, p.rotation, p.left, valid].join('/') : ''
    if (key === this.previewKey) return this.notice
    this.previewKey = key
    this.notice = ''
    for (const m of this.previews) m.isVisible = false
    if (!p || !w || !valid) return this.notice
    const cells = footprint(p)
    let count = 0,
      wrong = ''
    for (const { x, z } of cells)
      directions.forEach(([dx, dz], direction) => {
        const nx = x + dx,
          nz = z + dz
        if (cells.some((c) => c.x === nx && c.z === nz)) return
        const neighbor = w.at(nx, nz, p.storey)
        if (!neighbor) return
        const found = link(p, neighbor, x, z, direction, w.foundations, p.storey ?? 0)
        if (found) {
          const m = this.previews[count++]
          m.position.set(found.x, (p.storey ?? 0) * 4 + ground(w.spec, found.x, found.z), found.z)
          m.rotation.y = (found.direction * Math.PI) / 2
          m.isVisible = true
          return
        }
        const opposite = (direction + 2) % 4,
          out = outPorts(p).some((port) => port.x === x && port.z === z && port.dir === direction),
          neighborOut = outPorts(neighbor).some(
            (port) => port.x === nx && port.z === nz && port.dir === opposite,
          )
        if (out && neighborOut) wrong = 'Ausgang trifft Ausgang'
        else if (accepts(p, x, z, direction, w.foundations) && accepts(neighbor, nx, nz, opposite, w.foundations))
          wrong = 'Eingang trifft Eingang'
        else if (out || neighborOut) wrong = 'Gegenüberliegender Eingang fehlt'
      })
    const connected =
      count === 1 ? '1 Anschluss rastet ein' : count ? count + ' Anschlüsse rasten ein' : ''
    this.notice = [connected, wrong].filter(Boolean).join(' · ')
    return this.notice
  }
}
