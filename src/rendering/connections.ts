import type { Scene } from '@babylonjs/core/scene'
import { Matrix } from '@babylonjs/core/Maths/math.vector'
import { CreateBox, Mesh, material } from './landscape'
import {
  acceptsSide,
  connectsOutput,
  directions,
  outputs,
  type Placement,
  type World,
} from '../simulation/world'

type Link = { x: number; z: number; direction: number }
type Cell = Pick<Placement, 'x' | 'z'>

function between(a: Placement, b: Placement, direction: number): Link | null {
  const [dx, dz] = directions[direction],
    opposite = (direction + 2) % 4
  const x = a.x * 4 + 2 + dx * 2,
    z = a.z * 4 + 2 + dz * 2
  if (connectsOutput(a, b, direction)) return { x, z, direction }
  if (connectsOutput(b, a, opposite)) return { x, z, direction: opposite }
  return null
}

function model(scene: Scene, preview: boolean) {
  const deck = material(scene, 'Fördersteg', preview ? '#36c6b0' : '#405158', preview),
    trim = material(scene, 'Stegmarkierung', preview ? '#9dffe5' : '#ffd277', true)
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
    parts.push(rail, arrow)
  }
  const mesh = Mesh.MergeMeshes(parts, true, true, undefined, false, true)!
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

  constructor(scene: Scene) {
    this.mesh = model(scene, false)
    const ghost = model(scene, true)
    this.previews = [ghost, ...Array.from({ length: 3 }, () => ghost.clone('Anschlussvorschau'))]
  }

  clear() {
    this.links.clear()
    this.mesh.isVisible = false
    this.preview(null, null, false)
  }

  sync(w: World, changed: Cell[]) {
    if (!changed.length) return
    for (const { x, z } of changed)
      directions.forEach(([dx, dz], direction) => {
        const key = Math.min(x, x + dx) + '/' + Math.min(z, z + dz) + '/' + (direction % 2)
        const a = w.at(x, z),
          b = w.at(x + dx, z + dz),
          link = a && b && between(a, b, direction)
        if (link) this.links.set(key, link)
        else this.links.delete(key)
      })
    this.mesh.isVisible = this.links.size > 0
    if (!this.mesh.isVisible) return
    const buffer = new Float32Array(this.links.size * 16),
      transform = Matrix.Identity()
    let offset = 0
    for (const { x, z, direction } of this.links.values()) {
      Matrix.RotationYToRef((direction * Math.PI) / 2, transform)
      transform.setTranslationFromFloats(x, 0, z)
      transform.copyToArray(buffer, offset)
      offset += 16
    }
    this.mesh.thinInstanceSetBuffer('matrix', buffer)
  }

  preview(w: World | null, p: Placement | null, valid: boolean) {
    const key = p && w ? [w.revision, p.x, p.z, p.kind, p.rotation, p.left, valid].join('/') : ''
    if (key === this.previewKey) return this.notice
    this.previewKey = key
    this.notice = ''
    for (const m of this.previews) m.isVisible = false
    if (!p || !w || !valid) return this.notice
    let count = 0,
      wrong = ''
    directions.forEach(([dx, dz], direction) => {
      const neighbor = w.at(p.x + dx, p.z + dz)
      if (!neighbor) return
      const link = between(p, neighbor, direction)
      if (link) {
        const m = this.previews[count++]
        m.position.set(link.x, 0, link.z)
        m.rotation.y = (link.direction * Math.PI) / 2
        m.isVisible = true
        return
      }
      const opposite = (direction + 2) % 4,
        out = outputs(p).includes(direction),
        neighborOut = outputs(neighbor).includes(opposite)
      if (out && neighborOut) wrong = 'Ausgang trifft Ausgang'
      else if (acceptsSide(p, direction) && acceptsSide(neighbor, opposite))
        wrong = 'Eingang trifft Eingang'
      else if (out || neighborOut) wrong = 'Gegenüberliegender Eingang fehlt'
    })
    const connected =
      count === 1 ? '1 Anschluss rastet ein' : count ? count + ' Anschlüsse rasten ein' : ''
    this.notice = [connected, wrong].filter(Boolean).join(' · ')
    return this.notice
  }
}
