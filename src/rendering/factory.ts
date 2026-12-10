import type { Scene } from '@babylonjs/core/scene'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { CreateLines, CreateLineSystem } from '@babylonjs/core/Meshes/Builders/linesBuilder'
import '@babylonjs/core/Meshes/instancedMesh'
import { Mesh, CreateBox, CreateCylinder, Color3, Vector3, material } from './landscape'
import type { Landscape } from './landscape'
import { catalog, kinds } from '../data/catalog'
import { acceptsSide, mergerInputs, outputs, type Building, type Placement, type World } from '../simulation/world'
import { Connections } from './connections'
export class FactoryView {
  private templates = new Map<string, Mesh>()
  private units = new Map<number, { mesh: AbstractMesh; building: Building }>()
  private connections: Connections
  private revision = -1
  private owner: World | null = null
  private ghost: Mesh | null = null
  private ghostKey = ''
  private ring
  private removalOutline
  private removalColor = Color3.FromHexString('#ffbd69')
  private blockedColor = Color3.FromHexString('#ff7366')
  private green
  private red
  constructor(
    readonly scene: Scene,
    readonly land: Landscape,
  ) {
    this.connections = new Connections(scene)
    const steel = material(scene, 'Chassis', '#34474a'),
      ochre = material(scene, 'Schutzlack', '#e1a044'),
      light = material(scene, 'Kantenschutz', '#d9ceaa'),
      hot = material(scene, 'Ofen', '#ff8441', true),
      rubber = material(scene, 'Gurt', '#273239'),
      teal = material(scene, 'Gehäuse', '#437476'),
      brick = material(scene, 'Ziegel', '#9c3d2b')
    this.green = material(scene, 'Freigabe', '#53ffc6', true)
    this.red = material(scene, 'Gesperrt', '#ff6959', true)
    this.green.alpha = this.red.alpha = 0.48
    for (const kind of kinds)
      for (const left of kind === 'curve' ? [false, true] : [false]) {
        const parts: Mesh[] = []
        function box(
          w: number,
          h: number,
          d: number,
          x: number,
          y: number,
          z: number,
          m: StandardMaterial,
          angle = 0,
        ) {
          const b = CreateBox(kind, { width: w, height: h, depth: d }, scene)
          b.position.set(x, y, z)
          b.rotation.y = angle
          b.material = m
          parts.push(b)
          return b
        }
        function cyl(
          w: number,
          h: number,
          x: number,
          y: number,
          z: number,
          m: StandardMaterial,
          top = w,
        ) {
          const b = CreateCylinder(
            kind,
            { diameterBottom: w, diameterTop: top, height: h, tessellation: 12 },
            scene,
          )
          b.position.set(x, y, z)
          b.material = m
          parts.push(b)
          return b
        }
        const conveyor = kind === 'belt' || kind === 'curve' || kind === 'splitter' || kind === 'merger'
        if (conveyor) {
          const sign = left ? -1 : 1
          if (kind === 'curve') {
            box(1.46, 0.36, 2.1, 0, 0.42, -0.95, rubber)
            box(2.07, 0.36, 1.46, sign * 0.97, 0.42, 0, rubber)
            for (const d of [-1, 1]) {
              box(0.12, 0.18, 1.5, d * 0.77, 0.62, -1.23, ochre)
              box(1.5, 0.18, 0.12, sign * 1.23, 0.62, d * 0.77, ochre)
            }
          } else {
            box(1.55, 0.38, 4, 0, 0.42, 0, rubber)
            for (const x of [-0.84, 0.84]) {
              if (kind === 'merger')
                for (const z of [-1.4, 1.4]) box(0.13, 0.22, 1.2, x, 0.61, z, ochre)
              else box(0.13, 0.22, 4, x, 0.61, 0, ochre)
            }
          }
          for (const z of [-1.4, -0.78]) box(1.35, 0.025, 0.1, 0, 0.625, z, steel)
          if (kind === 'splitter') {
            box(4, 0.35, 1.45, 0, 0.43, 0, rubber)
            box(1.7, 0.2, 1.65, 0, 0.53, 0, teal)
          }
          if (kind === 'merger') {
            box(4, 0.35, 1.45, 0, 0.43, 0, rubber)
            box(1.48, 0.07, 1.48, 0, 0.63, 0, teal)
            for (const z of [-0.78, 0.78])
              for (const x of [-1.38, 1.38]) box(1.18, 0.19, 0.13, x, 0.64, z, ochre)
          }
        } else {
          box(3.55, 0.24, 3.55, 0, 0.13, 0, steel)
          for (const x of [-1.35, 1.35])
            for (const z of [-1.35, 1.35]) box(0.37, 0.45, 0.37, x, 0.34, z, ochre)
          if (kind === 'miner') {
            box(2.6, 0.64, 2.75, 0, 0.76, 0, teal)
            for (const x of [-1.03, 1.03]) box(0.29, 3.1, 0.38, x, 2.04, -0.2, ochre)
            box(2.55, 0.46, 0.91, 0, 3.6, -0.2, ochre)
            cyl(0.24, 2.65, 0, 2.15, -0.2, light)
            for (let n = 0; n < 4; n++) cyl(0.85, 0.28, 0, 1.35 + n * 0.39, -0.2, steel, 0.26)
          }
          if (kind === 'smelter') {
            cyl(2.65, 1.8, 0, 1.35, 0, teal)
            cyl(2.45, 0.29, 0, 2.32, 0, ochre)
            cyl(2.3, 0.8, 0, 2.84, 0, steel, 1.15)
            cyl(0.9, 1.23, 0, 3.8, 0, steel)
            cyl(1.13, 0.14, 0, 4.45, 0, ochre)
            for (const z of [-1.31, 1.31]) box(1.22, 0.55, 0.18, 0, 1.2, z, hot)
          }
          if (kind === 'constructor') {
            box(2.88, 1.1, 2.6, 0, 0.89, 0, teal)
            for (const x of [-1.1, 1.1]) box(0.34, 1.73, 0.65, x, 2.15, 0, light)
            box(2.77, 0.56, 1.05, 0, 3, 0, ochre)
            cyl(0.58, 0.85, 0, 2.4, 0, steel)
            box(1.16, 0.22, 0.96, 0, 1.91, 0, ochre)
          }
          if (kind === 'storage') {
            box(2.95, 2.27, 2.94, 0, 1.52, 0, teal)
            for (const z of [-1.12, -0.38, 0.38, 1.12]) box(3.04, 2.39, 0.14, 0, 1.52, z, ochre)
            box(3.15, 0.22, 3.18, 0, 2.76, 0, steel)
          }
          if (kind === 'buffer') {
            box(1.44, 0.27, 3.18, 0, 0.49, 0, rubber)
            for (const x of [-1.19, 1.19]) {
              box(0.54, 2.26, 2.94, x, 1.52, 0, teal)
              for (const z of [-1.32, 1.32]) box(0.63, 2.32, 0.17, x, 1.51, z, ochre)
            }
            box(3.13, 0.25, 3.14, 0, 2.77, 0, teal)
            for (const z of [-1.35, 1.35]) box(3.17, 0.24, 0.13, 0, 2.64, z, ochre)
            box(1.43, 0.17, 0.11, 0, 2.6, 1.43, light)
          }
          if (kind === 'generator') {
            for (const x of [-0.77, 0.77]) {
              cyl(1.26, 2.25, x, 1.62, 0, teal)
              for (const y of [0.8, 1.2, 1.6, 2]) cyl(1.4, 0.15, x, y, 0, light)
              cyl(1.37, 0.35, x, 2.87, 0, ochre)
            }
            box(0.9, 0.65, 0.82, 0, 0.85, 1.13, ochre)
          }
          if (kind === 'coke_oven') {
            box(2.9, 1.9, 2.9, 0, 1.1, 0, brick)
            box(3.1, 0.22, 3.1, 0, 2.1, 0, steel)
            box(1.6, 0.9, 0.12, 0, 0.9, 1.46, hot)
            cyl(0.5, 2.4, 1, 3.3, -0.9, brick, 0.42)
          }
          if (kind === 'research_lab') {
            box(2.7, 1.5, 2.7, 0, 0.9, 0, teal)
            box(2.85, 0.2, 2.85, 0, 1.7, 0, steel)
            cyl(0.1, 2, 0, 2.8, 0, light)
            cyl(1.2, 0.18, 0, 3.8, 0, ochre, 0.4)
          }
          const port = { kind, left, rotation: 0, x: 0, z: 0 }
          for (const d of [0, 2]) {
            if (!outputs(port).includes(d) && !acceptsSide(port, d)) continue
            const sign = d === 0 ? 1 : -1
            box(1.46, 0.31, 0.69, 0, 0.49, sign * 1.62, rubber)
            for (const x of [-0.74, 0.74])
              box(0.11, 0.19, 0.68, x, 0.66, sign * 1.61, ochre)
          }
          for (const side of [-1, 1]) {
            const x = side * 1.48
            box(0.13, 0.12, 2.66, x, 0.5, 0, light)
            for (const z of [-1.12, -0.87, -0.62]) box(0.15, 0.16, 0.12, x, 0.65, z, ochre)
            if (kind === 'storage' || kind === 'constructor') {
              box(0.09, 0.6, 1.23, x, 1.09, 0, steel)
              for (let j = 0; j < 5; j++) box(0.12, 0.055, 0.87, x, 0.89 + j * 0.1, 0, light)
            }
          }
        }
        const outgoing = outputs({ kind, left, rotation: 0, x: 0, z: 0 })
        const incoming = kind === 'merger' ? mergerInputs(0) : []
        for (const d of [...outgoing, ...incoming]) {
          const portAngle = (d * Math.PI) / 2,
            input = incoming.includes(d),
            angle = portAngle + (input ? Math.PI : 0),
            sz = Math.cos(portAngle),
            sx = Math.sin(portAngle)
          for (const side of [-1, 1])
            box(
              0.105,
              0.055,
              0.58,
              sx * 1.53 + side * sz * 0.16,
              conveyor || kind === 'buffer' ? 0.69 : 1.02,
              sz * 1.53 - side * sx * 0.16,
              light,
              angle - side * 0.64,
            )
        }
        const groups = new Map<StandardMaterial, Mesh[]>()
        for (const part of parts) {
          const m = part.material as StandardMaterial
          if (!groups.has(m)) groups.set(m, [])
          groups.get(m)!.push(part)
        }
        const batches = Array.from(groups.values(), (group) => Mesh.MergeMeshes(group, true, true)!)
        const merged = Mesh.MergeMeshes(batches, true, true, undefined, false, true)!
        merged.name = catalog[kind].label
        merged.isVisible = false
        merged.isPickable = false
        this.templates.set(kind + (left ? 'L' : ''), merged)
      }
    const points = Array.from(
      { length: 97 },
      (_, i) =>
        new Vector3(Math.sin((i * Math.PI) / 48) * 64, 0.12, Math.cos((i * Math.PI) / 48) * 64),
    )
    this.ring = CreateLines('64 m', { points }, scene)
    this.ring.isPickable = false
    this.ring.setEnabled(false)
    const ringAt = (y: number) => [
      new Vector3(-0.5, y, -0.5),
      new Vector3(0.5, y, -0.5),
      new Vector3(0.5, y, 0.5),
      new Vector3(-0.5, y, 0.5),
      new Vector3(-0.5, y, -0.5),
    ]
    const bottom = ringAt(-0.5)
    const top = ringAt(0.5)
    this.removalOutline = CreateLineSystem(
      'Abrissziel',
      {
        lines: [bottom, top, ...bottom.slice(0, 4).map((point, i) => [point, top[i]])],
      },
      scene,
    )
    this.removalOutline.isPickable = false
    this.removalOutline.setEnabled(false)
  }
  private model(p: Placement) {
    return this.templates.get(p.kind + (p.kind === 'curve' && p.left ? 'L' : ''))!
  }
  private position(mesh: AbstractMesh, p: Placement) {
    mesh.position.set(p.x * 4 + 2, 0, p.z * 4 + 2)
    mesh.rotation.y = (p.rotation * Math.PI) / 2
  }
  sync(w: World) {
    if (this.owner !== w) {
      for (const { mesh: m } of this.units.values()) {
        this.land.shadow.removeShadowCaster(m)
        m.dispose()
      }
      this.units.clear()
      this.connections.clear()
      this.revision = -1
      this.owner = w
    }
    if (w.revision === this.revision) return
    this.revision = w.revision
    const changed: Building[] = []
    for (const [id, { mesh: m, building }] of this.units)
      if (!w.buildings.has(id)) {
        this.land.shadow.removeShadowCaster(m)
        m.dispose()
        this.units.delete(id)
        changed.push(building)
      }
    for (const b of w.sorted())
      if (!this.units.has(b.id)) {
        const m = this.model(b).createInstance('Maschine ' + b.id)
        m.metadata = { building: b.id }
        m.isPickable = true
        this.position(m, b)
        m.receiveShadows = true
        this.land.shadow.addShadowCaster(m)
        this.units.set(b.id, { mesh: m, building: b })
        changed.push(b)
      }
    this.connections.sync(w, changed)
  }
  preview(p: Placement | null, ok = false) {
    const key = p ? p.kind + (p.left ? 'L' : '') : ''
    if (key !== this.ghostKey) {
      this.ghost?.dispose()
      this.ghost = null
      this.ghostKey = key
      if (p) {
        this.ghost = this.model(p).clone('Bauvorschau')
        this.ghost.isVisible = true
        this.ghost.isPickable = false
      }
    }
    if (this.ghost && p) {
      this.position(this.ghost, p)
      this.ghost.material = ok ? this.green : this.red
    }
    this.ring.setEnabled(p?.kind === 'generator')
    if (p) this.ring.position.set(p.x * 4 + 2, 0, p.z * 4 + 2)
    return this.connections.preview(this.owner, p, ok)
  }
  markRemoval(id?: number, blocked = false) {
    const target = id === undefined ? undefined : this.units.get(id)?.mesh
    this.removalOutline.setEnabled(Boolean(target))
    if (!target) return
    target.computeWorldMatrix()
    const bounds = target.getBoundingInfo().boundingBox
    this.removalOutline.position.copyFrom(bounds.centerWorld)
    this.removalOutline.scaling.set(
      bounds.maximumWorld.x - bounds.minimumWorld.x + 0.08,
      bounds.maximumWorld.y - bounds.minimumWorld.y + 0.08,
      bounds.maximumWorld.z - bounds.minimumWorld.z + 0.08,
    )
    this.removalOutline.color = blocked ? this.blockedColor : this.removalColor
  }
}
