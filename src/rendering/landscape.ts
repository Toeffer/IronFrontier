import { natural } from '../core/world-spec'
import { RockView } from './rocks'
import { Scene } from '@babylonjs/core/scene'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Vector3, Matrix, Quaternion } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder'
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import { CreateIcoSphere } from '@babylonjs/core/Meshes/Builders/icoSphereBuilder'
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import '@babylonjs/core/Meshes/thinInstanceMesh'
import '@babylonjs/core/Culling/ray'
import '@babylonjs/core/Rendering/outlineRenderer'
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent'
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import { castsShadow } from './lab-models'
import { skyDome } from './sky'
import type { Daylight } from './daylight'
import { environment } from './light'
import { materialQuality, type MaterialQuality } from './pbr'
import type { Profile } from '../app/settings'
import type { ModelStyle } from './concept'
import { biomeTrees, conceptTree, extraTrees, undergrowth } from './nature'
import type { Exploration } from '../simulation/exploration'
import { VegetationLod } from './vegetation-lod'
import { ValleyView } from './valley'
import { creviceOre, creviceRock } from './valley-shapes'
import { pilotMaterials } from './pilot-kit'
import { stationRig } from './pilot-decor'
import { acquireGroundResources, releaseGroundResources, depositPatch } from './groundmap'
import { GroundSections, advanceTerrainStreams, type GroundView } from './ground-sections'
import { sectionKey, sectionOfKey, sectionRect, sectionsInView, SectionView, type SectionRect } from './sections'
import { stationCell, basinSurface, ground as worldGround, waterSurface } from '../core/terrain-access'
import type { WorldSpec } from '../core/world-spec'
import { groundDetail, sign } from './surfaces'
import {
  random,
  ground,
  props,
  SEED,
  station,
  spawn,
  deposits,
  fluidDeposits,
  WIDTH,
  DEPTH,
} from '../core/terrain'
import { depositAtCell } from '../core/world-deposits'
import type { Item } from '../data/catalog'
import type { Fluid } from '../data/fluids'
export { Vector3, Color3, Mesh, CreateBox, CreateCylinder, CreateIcoSphere, CreateTorus }
export function material(s: Scene, name: string, hex: string, glow = false) {
  const m = new StandardMaterial(name, s)
  m.diffuseColor = Color3.FromHexString(hex)
  m.specularColor.set(0.09, 0.1, 0.09)
  if (glow) m.emissiveColor = m.diffuseColor.scale(0.65)
  return m
}
// 0.9.7-C2 (D-72): a concept rock is 2 to 4 flattened slabs in two greys, alternating per layer. The layer count and the
// offsets come from a hash of the position, not from rand(), so the random streams stay in step.
export function rockSlabs(x: number, y: number, z: number, k: number, r: number): [number, number[]][] {
  const hash = (n: number) => {
    const v = Math.sin(x * 12.9898 + z * 78.233 + n * 37.719) * 43758.5453
    return v - Math.floor(v)
  }
  const layers = 2 + Math.floor(hash(0) * 3),
    step = (1.25 * k) / layers
  return Array.from({ length: layers }, (_, j): [number, number[]] => {
    const f = 1 - 0.08 * j
    return [
      j % 2,
      [
        x + (hash(j + 1) - 0.5) * 0.06 * k,
        y - 0.025 * k + (j + 0.5) * step,
        z + (hash(j + 5) - 0.5) * 0.06 * k,
        1.45 * k * f,
        step * 1.2,
        1.7 * k * f,
        r + (hash(j + 9) - 0.5) * 0.3,
      ],
    ]
  })
}
// K5 (D-69): the concept style adds its own colours and vegetation; classic keeps the V0.3 to V0.9 landscape.
// V0.10 D02: Wasserflächen und Uferkanten des neuen Geländes (Generator 'world'), abschnittsweise wie der Boden
// (B03). Je aktivem Abschnitt entsteht ein Mesh aus einem flachen Viereck pro Wasserzelle auf ihrem Spiegel
// (Fluss: fallender Spiegel an x; See: fester Spiegel); verlassene Abschnitte werden entsorgt. Bestand und
// Testgitter zeichnen ihre Teiche weiterhin fest in landscape() (Wasserteich/Wasser) — hier bleibt es leer.
export class ShoreView {
  private readonly view = new SectionView()
  private readonly meshes = new Map<number, Mesh>()
  private spec: WorldSpec | null = null
  private water: StandardMaterial | null = null
  // Echte Erzeugungen und Freigaben (Protokoll für Tests).
  created = 0
  disposed = 0
  constructor(private readonly scene: Scene, private readonly pilot = false) {}
  private waterMaterial() {
    if (!this.water) {
      const m = material(this.scene, 'Wasserfläche', '#3f7f9e')
      m.alpha = 0.82
      m.specularColor.set(0.4, 0.5, 0.6)
      if (this.pilot) {
        const n = 256, data = new Uint8Array(n*n*4), rand = random(923)
        for (let j=0; j<n; j++) for(let i=0; i<n; i++) {
          const x = i * Math.PI*2/n, z = j * Math.PI*2/n
          const swell = Math.sin(z*12 + Math.cos(x*3)*2) + 0.6*Math.cos(z*26 - Math.sin(x*5)*3)
          const shimmer = 0.38 + 0.21*swell + rand()*0.16
          data.set([80+150*shimmer,147+90*shimmer,174+78*shimmer,255],(j*n+i)*4)
        }
        m.diffuseTexture = RawTexture.CreateRGBATexture(data,n,n,this.scene)
        m.diffuseColor.set(0.19,0.39,0.49)
        m.specularPower = 42
      }
      this.water = m
    }
    return this.water
  }
  get activeKeys(): number[] {
    return [...this.meshes.keys()].sort((a, b) => a - b)
  }
  mesh(key: number): Mesh | undefined {
    return this.meshes.get(key)
  }
  // Kamera wie bei den Bodenabschnitten: fremde Abschnitte werden entsorgt, neue gebaut. Ohne Gewässer (Bestand,
  // Testgitter) bleibt die Sicht leer und es entsteht nichts.
  update(spec: WorldSpec, camera: GroundView, reach?: number): boolean {
    if (spec !== this.spec) {
      this.clear()
      this.spec = spec
    }
    if (!natural(spec)) return false
    const distance = reach ?? camera.maxZ
    return this.apply(
      spec,
      sectionsInView(spec, {
        x: camera.position.x,
        z: camera.position.z,
        reach: Number.isFinite(distance) && distance > 0 ? distance : 0,
      }),
    )
  }
  private apply(spec: WorldSpec, wanted: ReadonlySet<number>): boolean {
    const changes = this.view.apply(wanted)
    if (!changes) return false
    for (const key of changes.leave) {
      const mesh = this.meshes.get(key)
      if (!mesh) continue
      this.meshes.delete(key)
      mesh.dispose()
      this.disposed++
    }
    for (const key of changes.enter) {
      const rect = sectionRect(spec, sectionOfKey(key))
      if (!rect) continue
      const mesh = this.surface(spec, rect, key)
      if (!mesh) continue
      this.meshes.set(key, mesh)
      this.created++
    }
    return true
  }
  // Ein Viereck je Zelle, unter der Wasser steht: Wasserzellen und Uferzellen, deren Boden an einer Ecke unter dem
  // Spiegel liegt. Das Gelände über dem Spiegel verdeckt den Rest, so entsteht die Uferlinie ohne trockene Gräben.
  // Die Vierecke schließen lückenlos an; jede Ecke liegt auf dem Spiegel ihres Beckens (Fluss: fallend an x).
  private surface(spec: WorldSpec, rect: SectionRect, key: number): Mesh | null {
    const cm = spec.cellMeters,
      positions: number[] = [],
      indices: number[] = []
    for (let cz = rect.z0; cz <= rect.z1; cz++)
      for (let cx = rect.x0; cx <= rect.x1; cx++) {
        const x0 = cx * cm,
          z0 = cz * cm,
          wet = waterSurface(spec, x0 + cm / 2, z0 + cm / 2),
          level = wet ?? basinSurface(spec, x0 + cm / 2, z0 + cm / 2)
        if (level === null) continue
        const corners = [[x0, z0], [x0 + cm, z0], [x0 + cm, z0 + cm], [x0, z0 + cm]] as const
        if (wet === null && corners.every(([x, z]) => worldGround(spec, x, z) >= level)) continue
        const a = positions.length / 3
        for (const [x, z] of corners) positions.push(x, basinSurface(spec, x, z) ?? level, z)
        // Nach oben gerichtete Fläche (Normalen +y).
        indices.push(a, a + 1, a + 2, a, a + 2, a + 3)
      }
    if (!indices.length) return null
    const id = sectionOfKey(key),
      mesh = new Mesh(`Wasserfläche ${id.sx},${id.sz}`, this.scene),
      data = new VertexData(),
      normals: number[] = []
    VertexData.ComputeNormals(positions, indices, normals)
    data.positions = positions
    if (this.pilot) {
      data.uvs = []
      for (let i = 0; i < positions.length; i += 3) data.uvs.push(positions[i] / 18, positions[i+2] / 4)
    }
    data.indices = indices
    data.normals = normals
    data.applyToMesh(mesh)
    mesh.material = this.waterMaterial()
    mesh.isPickable = false
    mesh.receiveShadows = true
    mesh.metadata = { water: true, section: sectionKey(rect) }
    return mesh
  }
  clear() {
    for (const mesh of this.meshes.values()) {
      mesh.dispose()
      this.disposed++
    }
    this.meshes.clear()
    this.view.clear()
  }
  dispose() {
    this.clear()
    this.spec = null
    if (this.water) {
      this.water.dispose(false, true)
      this.water = null
    }
  }
}

// V0.10 G01: sichtbare Erzfelder der neuen Welt (Generator 'world'). Nur bekannte Lagerstätten (G00) stehen im Bild.
// D-113: je Feldzelle bricht Fels auf, und in seiner Spalte steht das Erz in der Farbe der Ware. Die Spalten eines Lagers
// laufen alle in die Richtung, in der seine Felder liegen. Unter einer Anlage bleibt der Fels flach. Unbekannte
// Lagerstätten bleiben unsichtbar; Bestand und Testgitter zeichnen ihre festen Erzadern weiter in landscape().
// Je Kartenabschnitt entstehen eigene Meshes: die Kamera lässt ferne Abschnitte weg, und nur geänderte werden neu gebaut.
const ORE_SECTION = 32
type OreKind = Item | 'crude_oil' | 'rock'
export class WorldOreView {
  private readonly sections = new Map<string, { x: number; z: number; signature: string; meshes: Mesh[] }>()
  private readonly materials = new Map<OreKind, StandardMaterial>()
  private readonly shapes = new Map<'rock' | 'ore', VertexData>()
  private source: Exploration | null = null
  private revealed = -1
  private built = -1
  private count = 0
  private near = ''
  constructor(private readonly scene: Scene, private readonly shadow?: ShadowGenerator) {}
  /** Zeigt die bekannten Erzfelder; die Zahl der sichtbaren Zellen wird zurückgegeben. */
  update(exploration: Exploration | null, occupied?: TreeCells, eye?: { x: number; z: number }): number {
    const count = this.sync(exploration, occupied)
    if (eye && exploration) this.castNear(exploration.spec, eye)
    return count
  }
  // Schatten nur zwei Abschnitte weit um die Kamera: die Schattenkarte zeichnet sonst die Felsen der ganzen Karte.
  private castNear(spec: WorldSpec, eye: { x: number; z: number }) {
    const size = ORE_SECTION * spec.cellMeters,
      x = Math.floor(eye.x / size),
      z = Math.floor(eye.z / size)
    if (this.near === x + ',' + z) return
    this.near = x + ',' + z
    for (const s of this.sections.values())
      if (Math.max(Math.abs(s.x - x), Math.abs(s.z - z)) <= 2) this.shadow?.addShadowCaster(s.meshes[0])
      else this.shadow?.removeShadowCaster(s.meshes[0])
  }
  private sync(exploration: Exploration | null, occupied?: TreeCells): number {
    const spec = exploration?.spec ?? null
    if (!exploration || !spec || !natural(spec)) {
      this.clear()
      return 0
    }
    // Paketprüfung G: Lagerstätten werden nur mit neu aufgedeckten Zellen bekannt — ohne Änderung von revealedCount
    // bleibt alles, statt in jedem Bild alle bekannten Zellen zu sammeln und zu vergleichen.
    const revision = occupied?.revision ?? -1
    if (exploration === this.source && exploration.revealedCount === this.revealed && revision === this.built) return this.count
    if (exploration !== this.source) this.clear()
    this.source = exploration
    this.revealed = exploration.revealedCount
    this.built = revision
    const groups = new Map<string, { item: OreKind; x: number; z: number; built: boolean }[]>()
    this.count = 0
    for (const c of [...exploration.knownCells(), ...exploration.knownOil().map((o) => ({ ...o, item: 'crude_oil' as const }))]) {
      const key = Math.floor(c.x / ORE_SECTION) + ',' + Math.floor(c.z / ORE_SECTION),
        list = groups.get(key) ?? []
      groups.set(key, list)
      list.push({ item: c.item, x: c.x, z: c.z, built: Boolean(occupied?.at(c.x, c.z)) })
      this.count++
    }
    // Bekanntes wird nie wieder unbekannt: innerhalb einer Welt verschwindet kein Abschnitt.
    for (const [key, cells] of groups) {
      const signature = cells.map((c) => c.x + '/' + c.z + (c.built ? 'b' : '')).join(),
        old = this.sections.get(key)
      if (old?.signature === signature) continue
      for (const mesh of old?.meshes ?? []) mesh.dispose()
      const byItem = new Map<OreKind, Matrix[]>([['rock', []]])
      for (const c of cells) {
        const at = this.place(spec, c.x, c.z, c.built)
        byItem.get('rock')!.push(at)
        byItem.set(c.item, [...(byItem.get(c.item) ?? []), at])
      }
      const [x, z] = key.split(',').map(Number)
      this.near = ''
      // Der Fels steht immer an erster Stelle.
      this.sections.set(key, { x, z, signature, meshes: [...byItem].map(([item, list]) => this.mesh(item, list)) })
    }
    return this.count
  }
  private mesh(item: OreKind, list: Matrix[]) {
    const kind = item === 'rock' ? 'rock' : 'ore'
    let shape = this.shapes.get(kind)
    if (!shape) {
      const model = kind === 'rock' ? creviceRock(this.scene, 'Erzfels') : creviceOre(this.scene, 'Erzfeld')
      this.shapes.set(kind, (shape = VertexData.ExtractFromMesh(model, true)))
      model.dispose()
    }
    const mesh = new Mesh(kind === 'rock' ? 'Erzfels' : 'Erzfeld ' + item, this.scene),
      buf = new Float32Array(list.length * 16)
    shape.applyToMesh(mesh)
    list.forEach((m, i) => m.copyToArray(buf, i * 16))
    mesh.thinInstanceSetBuffer('matrix', buf)
    mesh.material = this.materialOf(item)
    mesh.metadata = { ore: true, world: true }
    return mesh
  }
  // Liegt am Hang an und folgt der Richtung des Lagers; kleine Abweichungen aus einem festen Hash je Zelle.
  private place(spec: WorldSpec, cx: number, cz: number, built: boolean) {
    const cm = spec.cellMeters,
      x = (cx + 0.5) * cm,
      z = (cz + 0.5) * cm,
      h = (n: number) => {
        const v = Math.sin(cx * 12.9898 + cz * 78.233 + n * 37.719) * 43758.5453
        return v - Math.floor(v)
      },
      fields = depositAtCell(spec, cx, cz)?.fields ?? [],
      far = fields.reduce((a, f) => (Math.hypot(f.x - fields[0].x, f.z - fields[0].z) > Math.hypot(a.x - fields[0].x, a.z - fields[0].z) ? f : a), fields[0]),
      strike = fields.length > 1 ? Math.atan2(far.z - fields[0].z, far.x - fields[0].x) : (fields[0]?.x ?? cx >> 1) * 1.7,
      // Jede zweite Zelle zeigt die hohe Seite nach hinten, sonst sähen alle Zellen gleich aus.
      yaw = -strike + (h(3) - 0.5) * 0.35 + (h(4) < 0.5 ? Math.PI : 0),
      up = new Vector3((worldGround(spec, x - 1.5, z) - worldGround(spec, x + 1.5, z)) / 3, 1, (worldGround(spec, x, z - 1.5) - worldGround(spec, x, z + 1.5)) / 3).normalize(),
      tilt = Quaternion.FromUnitVectorsToRef(Vector3.Up(), up, new Quaternion()),
      k = 0.92 + h(5) * 0.16
    return Matrix.Compose(new Vector3(k, (0.85 + h(6) * 0.4) * (built ? 0.3 : 1), k), tilt.multiply(Quaternion.FromEulerAngles(0, yaw, 0)), new Vector3(x, worldGround(spec, x, z), z))
  }
  // Iron in rock is rusty red; the grey of its sign colour would vanish between the slabs.
  private materialOf(item: OreKind) {
    let m = this.materials.get(item)
    if (!m) {
      m = material(this.scene, 'Erzfeld ' + item, item === 'rock' ? '#ffffff' : item === 'crude_oil' ? '#17130f' : item === 'iron_ore' ? '#94503f' : (depositPatch[item] ?? '#857e79'))
      if (item === 'rock') m.specularColor.set(0.018, 0.022, 0.016)
      m.backFaceCulling = false
      this.materials.set(item, m)
    }
    return m
  }
  private clear() {
    for (const { meshes } of this.sections.values()) for (const mesh of meshes) mesh.dispose()
    this.sections.clear()
    this.near = ''
    this.source = null
    this.revealed = this.built = -1
    this.count = 0
  }
  dispose() {
    this.clear()
    for (const m of this.materials.values()) m.dispose()
    this.materials.clear()
  }
}

export type TreeCells = { revision: number; at(x: number, z: number): boolean }

// V0.10 E01: Vegetation des neuen Geländes (Generator 'world') aus dem Biom (E00), abschnittsweise wie der Boden
// (B03). Je aktivem Abschnitt entstehen dünn instanzierte Stämme und Kronen (Nadelbäume als Kegel, Laubbäume als
// Kugeln), verlassene Abschnitte werden entsorgt. Bestand und Testgitter behalten ihre feste Konzeptvegetation.
export class NatureView {
  private readonly view = new SectionView()
  private readonly meshes = new Map<number, Mesh[]>()
  // Paketprüfung E: Einträge je Mesh mit Zelle, damit Bäume auf bebauten Zellen ausgeblendet werden (Maßstab 0).
  private readonly parts = new Map<number, { mesh: Mesh; entries: number[][]; buf: Float32Array }[]>()
  private occupied: TreeCells | null = null
  private revision = -1
  private spec: WorldSpec | null = null
  private bark: StandardMaterial | null = null
  private pine: StandardMaterial | null = null
  private leaf: StandardMaterial | null = null
  // Echte Erzeugungen und Freigaben (Protokoll für Tests).
  created = 0
  disposed = 0
  constructor(
    private readonly scene: Scene,
    private readonly shadow: ShadowGenerator,
  ) {}
  private materials() {
    if (!this.bark) {
      this.bark = material(this.scene, 'Rinde neu', '#5d493b')
      this.pine = material(this.scene, 'Tanne neu', '#315549')
      this.leaf = material(this.scene, 'Laub neu', '#4d7038')
    }
    return { bark: this.bark, pine: this.pine!, leaf: this.leaf! }
  }
  get activeKeys(): number[] {
    return [...this.meshes.keys()].sort((a, b) => a - b)
  }
  meshesOf(key: number): Mesh[] {
    return this.meshes.get(key) ?? []
  }
  // occupied: bebaute Zellen der Simulation; ändert sich revision, werden die Bäume aktiver Abschnitte neu gesetzt.
  update(spec: WorldSpec, camera: GroundView, reach?: number, occupied?: TreeCells): boolean {
    if (spec !== this.spec) {
      this.clear()
      this.spec = spec
    }
    if (!natural(spec)) return false
    this.occupied = occupied ?? null
    const revision = occupied?.revision ?? -1
    if (revision !== this.revision) {
      this.revision = revision
      for (const list of this.parts.values()) for (const part of list) this.fill(part)
    }
    const distance = reach ?? camera.maxZ
    const changes = this.view.apply(
      sectionsInView(spec, {
        x: camera.position.x,
        z: camera.position.z,
        reach: Number.isFinite(distance) && distance > 0 ? distance : 0,
      }),
    )
    if (!changes) return false
    for (const key of changes.leave) this.drop(key)
    for (const key of changes.enter) {
      const rect = sectionRect(spec, sectionOfKey(key))
      if (rect) this.build(spec, rect, key)
    }
    return true
  }
  private build(spec: WorldSpec, rect: SectionRect, key: number) {
    const trees = biomeTrees(spec, rect)
    if (!trees.length) return
    const m = this.materials(),
      trunks: number[][] = [],
      cones: number[][] = [],
      balls: number[][] = []
    for (const t of trees) {
      const y = worldGround(spec, t.x, t.z)
      trunks.push([t.x, y + t.k, t.z, 0.32 * t.k, 2.2 * t.k, 0.32 * t.k, t.r, t.cx, t.cz])
      if (t.fir) cones.push([t.x, y + 3.3 * t.k, t.z, 2.1 * t.k, 3.2 * t.k, 2.1 * t.k, t.r, t.cx, t.cz])
      else balls.push([t.x, y + 3.2 * t.k, t.z, 2.1 * t.k, 2 * t.k, 2.1 * t.k, t.r, t.cx, t.cz])
    }
    const id = sectionOfKey(key),
      built: Mesh[] = [],
      parts: { mesh: Mesh; entries: number[][]; buf: Float32Array }[] = []
    const make = (name: string, mesh: Mesh, mat: StandardMaterial, entries: number[][]) => {
      if (!entries.length) {
        mesh.dispose()
        return
      }
      mesh.material = mat
      mesh.isPickable = false
      const part = { mesh, entries, buf: new Float32Array(entries.length * 16) }
      this.fill(part, false)
      mesh.thinInstanceSetBuffer('matrix', part.buf)
      parts.push(part)
      mesh.receiveShadows = true
      this.shadow.addShadowCaster(mesh)
      mesh.metadata = { nature: true, section: key }
      built.push(mesh)
      this.created++
    }
    make('Stämme', CreateBox(`Neue Stämme ${id.sx},${id.sz}`, {}, this.scene), m.bark, trunks)
    make(
      'Nadelwald',
      CreateCylinder(`Neue Nadelbäume ${id.sx},${id.sz}`, { height: 1, diameterTop: 0, diameterBottom: 1, tessellation: 6 }, this.scene),
      m.pine,
      cones,
    )
    make(
      'Laubbäume',
      CreateIcoSphere(`Neue Laubbäume ${id.sx},${id.sz}`, { radius: 1, subdivisions: 1, flat: true }, this.scene),
      m.leaf,
      balls,
    )
    if (built.length) {
      this.meshes.set(key, built)
      this.parts.set(key, parts)
    }
  }
  // Baum auf einer bebauten Zelle: Maßstab 0 (die Maschine steht dort, kein Baum ragt hindurch).
  private fill(part: { mesh: Mesh; entries: number[][]; buf: Float32Array }, upload = true) {
    part.entries.forEach(([x, y, z, w, h, d, r, cx, cz], i) => {
      const s = this.occupied?.at(cx, cz) ? 0 : 1
      Matrix.Compose(new Vector3(w * s, h * s, d * s), Quaternion.FromEulerAngles(0, r, 0), new Vector3(x, y, z)).copyToArray(
        part.buf,
        i * 16,
      )
    })
    if (upload) part.mesh.thinInstanceBufferUpdated('matrix')
  }
  /** Anzahl der ausgeblendeten Bäume aktiver Abschnitte (Stämme; für Tests). */
  get hidden(): number {
    let n = 0
    for (const list of this.parts.values())
      for (const e of list[0]?.entries ?? []) if (this.occupied?.at(e[7], e[8])) n++
    return n
  }
  private drop(key: number) {
    const list = this.meshes.get(key)
    if (!list) return
    for (const mesh of list) {
      mesh.dispose()
      this.disposed++
    }
    this.meshes.delete(key)
    this.parts.delete(key)
  }
  clear() {
    for (const key of [...this.meshes.keys()]) this.drop(key)
    this.view.clear()
  }
  dispose() {
    this.clear()
    this.spec = null
    for (const mat of [this.bark, this.pine, this.leaf]) mat?.dispose()
    this.bark = this.pine = this.leaf = null
  }
}

export function landscape(s: Scene, style: ModelStyle = 'concept', profile: Profile = 'Low', pilot = false) {
  const concept = style === 'concept'
  const camera = new FreeCamera('Ego', new Vector3(spawn.x, spawn.y, spawn.z), s)
  camera.minZ = 0.08
  camera.maxZ = 360
  camera.fov = 1.12
  camera.rotation.set(spawn.pitch, spawn.yaw, 0)
  const sky = new Color3(0.69, 0.82, 0.83)
  s.clearColor = new Color4(sky.r, sky.g, sky.b, 1)
  s.fogMode = Scene.FOGMODE_EXP2
  s.fogColor = sky
  s.fogDensity = 0.0045
  const ambient = new HemisphericLight('Himmel', Vector3.Up(), s)
  ambient.intensity = 0.84
  ambient.groundColor = new Color3(0.43, 0.39, 0.29)
  const sun = new DirectionalLight('Sonne', new Vector3(0.42, -0.8, 0.34), s)
  sun.position.set(65, 115, 74)
  sun.intensity = 1.27
  sun.diffuse = new Color3(1, 0.93, 0.78)
  const shadow = new ShadowGenerator(1024, sun)
  shadow.usePercentageCloserFiltering = true
  shadow.bias = 0.001
  shadow.customAllowRendering = castsShadow
  // 0.9.7-A (D-72): pbr adds the sky light and tunes the shadows. A failed environment keeps the standard kit.
  const quality: MaterialQuality = materialQuality(profile, style) === 'pbr' && environment(s) ? 'pbr' : 'standard'
  if (quality === 'pbr') {
    ambient.intensity = 0.8
    shadow.bias = 0.0006
    shadow.normalBias = 0.02
    shadow.darkness = 0.3
    if (profile === 'High') shadow.filteringQuality = ShadowGenerator.QUALITY_MEDIUM
  }
  // East and north draw from their own streams, so the draws of the old area match V0.3 (D-39, D-62).
  // V0.10 B03: das Gitter der Bodenfläche entsteht in ground-sections.ts; hier werden nur die Zufallsfolgen der
  // früheren Gitterfarbe in derselben Reihenfolge gezogen, damit die späteren Verbraucher (Gräser, Kämme, Erzadern)
  // ihre Werte behalten.
  const rand = random(SEED),
    eastRand = random(SEED + 1),
    northRand = random(SEED + 3)
  advanceTerrainStreams(rand, eastRand, northRand, WIDTH, DEPTH)
  const dome = skyDome(s, pilot),
    ambientBase = ambient.intensity
  // Gemeinsame Bodenressourcen (Farbkarte, Korn): Lease bis zum letzten Nutzer, Freigabe in dispose().
  const shared = concept ? acquireGroundResources(s) : null
  const grass = material(s, 'Wiese', '#ffffff')
  if (shared) {
    grass.diffuseTexture = shared.map
    // Fine grain on top of the colour map; the detail blend and bump stay weak so the colours still read.
    grass.detailMap.texture = shared.grain
    grass.detailMap.isEnabled = true
    // Stronger values read as white glints in the foreground (review 16.12.).
    grass.detailMap.diffuseBlendLevel = 0.2
    grass.detailMap.bumpLevel = 0.15
  } else grass.diffuseTexture = groundDetail(s)
  const sections = new GroundSections(s, grass, concept),
    // V0.10 D02: Wasserflächen des neuen Geländes, abschnittsweise nach derselben Sicht wie der Boden.
    shore = new ShoreView(s, pilot),
    // V0.10 E01: Vegetation des neuen Geländes aus dem Biom (E00), ebenfalls abschnittsweise.
    nature = new NatureView(s, shadow),
    solidRocks = new RockView(s, shadow),
    valley = pilot ? new ValleyView(s, shadow) : null,
    // V0.10 G01: sichtbare Erzfelder der bekannten Lagerstätten neuer Welten.
    ore = new WorldOreView(s, shadow)
  // Paketprüfung E: im Konzeptstil trägt das neue Gelände nur das Korn, die Farbe kommt aus den Biomen (Scheitelpunkte).
  if (shared) {
    const wild = (sections.worldMaterial = material(s, 'Wiese Biom', '#ffffff'))
    wild.detailMap.texture = shared.grain
    wild.detailMap.isEnabled = true
    wild.detailMap.diffuseBlendLevel = pilot ? 0.65 : 0.2
    wild.detailMap.bumpLevel = pilot ? 0.32 : 0.15
    if (valley) {
      sections.bakedBiomes = true
      wild.diffuseTexture = valley.map
    }
  }
  // V0.10 H02: everything built from here on belongs to the legacy map (trees, rocks, markers, ore signs, ridge); the station
  // is taken out below because new worlds have one too.
  const firstLegacy = s.meshes.length
  function box(
    name: string,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    m: StandardMaterial,
  ) {
    const b = CreateBox(name, { width: w, height: h, depth: d }, s)
    b.position.set(x, y, z)
    b.material = m
    b.receiveShadows = true
    return b
  }
  function batch(
    mesh: Mesh,
    mat: StandardMaterial,
    entries: number[][],
    cast = false,
    blockRay = false,
  ) {
    mesh.material = mat
    mesh.isPickable = blockRay
    mesh.thinInstanceEnablePicking = blockRay
    const buf = new Float32Array(entries.length * 16)
    entries.forEach(([x, y, z, w, h, d, r], i) =>
      Matrix.Compose(
        new Vector3(w, h, d),
        Quaternion.FromEulerAngles(0, r, 0),
        new Vector3(x, y, z),
      ).copyToArray(buf, i * 16),
    )
    mesh.thinInstanceSetBuffer('matrix', buf)
    mesh.receiveShadows = true
    if (cast) shadow.addShadowCaster(mesh)
  }
  const rock = material(s, 'Granit', '#6d746a'),
    rockLight = concept ? material(s, 'Granit hell', '#7b7f76') : rock,
    pine = material(s, 'Tanne', '#315549'),
    leaf = material(s, 'Nadelspitzen', '#51715b')
  const trunks: number[][] = [],
    tops: number[][] = [],
    crowns: number[][] = [],
    rocks: number[][] = [],
    slabs: number[][][] = [[], []]
  const decor = props(SEED)
  for (const p of decor) {
    const { x, z, size: k, angle: r } = p,
      y = ground(x, z)
    if (p.tree) {
      trunks.push([x, y + k, z, 0.45 * k, 2.2 * k, 0.45 * k, r])
      if (concept) {
        const tree = conceptTree(x, z, k, r)
        crowns.push(...tree.cones)
        tops.push(...tree.spheres)
      } else {
        crowns.push([x, y + 3 * k, z, 2.8 * k, 3.8 * k, 2.8 * k, r])
        tops.push([x, y + 4.4 * k, z, 2 * k, 3.2 * k, 2 * k, r + 0.5])
      }
    } else if (concept) {
      for (const [grey, slab] of rockSlabs(x, y, z, k, r)) slabs[grey].push(slab)
    } else rocks.push([x, y + 0.6 * k, z, 1.45 * k, 1.25 * k, 1.7 * k, r])
  }
  if (concept)
    for (const { x, z, k, r } of extraTrees()) {
      const y = ground(x, z),
        tree = conceptTree(x, z, k, r)
      trunks.push([x, y + k, z, 0.45 * k, 2.2 * k, 0.45 * k, r])
      crowns.push(...tree.cones)
      tops.push(...tree.spheres)
    }
  const cone = (n: string) =>
    CreateCylinder(n, { height: 1, diameterTop: 0, diameterBottom: 1, tessellation: 7 }, s)
  batch(CreateBox('Stämme', {}, s), material(s, 'Rinde', '#5d493b'), trunks, false, true)
  batch(cone('Nadelwald'), pine, crowns, true)
  batch(cone('Baumkronen'), leaf, tops, true)
  if (concept) {
    batch(CreateIcoSphere('Felsblöcke', { radius: 1, subdivisions: 1, flat: true }, s), rock, slabs[0], true, true)
    batch(CreateIcoSphere('Felsschicht', { radius: 1, subdivisions: 1, flat: true }, s), rockLight, slabs[1], true, true)
  } else
    batch(
      CreateIcoSphere('Felsblöcke', { radius: 1, subdivisions: 1, flat: true }, s),
      rock,
      rocks,
      true,
      true,
    )
  const markers: number[][] = []
  for (let i = 2; i < WIDTH * 4; i += 8)
    for (const [x, z] of [
      [i, 0.3],
      [i, DEPTH * 4 - 0.3],
    ])
      markers.push([x, ground(x, z) + 0.65, z, 0.24, 1.3, 0.24, 0])
  for (let i = 2; i < DEPTH * 4; i += 8)
    for (const [x, z] of [
      [0.3, i],
      [WIDTH * 4 - 0.3, i],
    ])
      markers.push([x, ground(x, z) + 0.65, z, 0.24, 1.3, 0.24, 0])
  batch(CreateBox('Grenzmarken', {}, s), material(s, 'Grenzocker', '#dfae50'), markers)
  const grasses: number[][] = []
  for (let i = 0; i < 2300; i++) {
    const x = rand() * 256,
      z = rand() * 256,
      k = rand()
    grasses.push([x, ground(x, z) + 0.12, z, 0.2 + k * 0.22, 0.28 + k * 0.35, 0.27, k * 7])
  }
  const eastGrass = random(SEED + 2)
  for (let i = 0; i < 1150; i++) {
    const x = 256 + eastGrass() * 128,
      z = eastGrass() * 256,
      k = eastGrass()
    grasses.push([x, ground(x, z) + 0.12, z, 0.2 + k * 0.22, 0.28 + k * 0.35, 0.27, k * 7])
  }
  const vegetation = new VegetationLod(shadow),
    flat = (n: string) => CreateIcoSphere(n, { radius: 1, subdivisions: 1, flat: true }, s)
  vegetation.add('grass', 'Gräser', grasses, cone, material(s, 'Gras', '#80894b'))
  if (concept) {
    const { tufts, ferns, shrubs } = undergrowth()
    vegetation.add('tuft', 'Grasbüschel', tufts, cone, material(s, 'Grasbüschel', '#8fa24e'))
    vegetation.add('fern', 'Farnbüschel', ferns, flat, material(s, 'Farn', '#3c5f34'))
    vegetation.add('shrub', 'Sträucher', shrubs, flat, material(s, 'Strauch', '#4a6a34'), true)
  }
  const ridges: number[][] = []
  for (let i = 0; i < 83; i++) {
    const a = i * 0.23,
      d = 151 + rand() * 57
    ridges.push([
      128 + Math.sin(a) * d + 128 * Math.max(0, Math.sin(a)),
      -5,
      128 + Math.cos(a) * d,
      16 + rand() * 33,
      14 + rand() * 34,
      20 + rand() * 23,
      a,
    ])
  }
  batch(
    CreateIcoSphere('Bergkamm', { subdivisions: 2, flat: true }, s),
    material(s, 'Felsflanken', concept ? '#6c716a' : '#647981'),
    ridges,
  )
  const steel = material(s, 'Stahl', '#334a4c'),
    amber = material(s, 'Lack', '#db963e'),
    ivory = material(s, 'Keramik', '#dad1ab')
  const sx = station.x * 4 + 2,
    sz = station.z * 4 + 2
  const firstStation = s.meshes.length
  let hall: Mesh | null = null
  if (pilot && quality === 'pbr') {
    hall = stationRig().build(s, 'Station', pilotMaterials(s))
    hall.position.set(sx, 0, sz)
    hall.isVisible = hall.isPickable = true
    hall.metadata = { station: true }
    shadow.addShadowCaster(hall)
    sign(s, 'VERSORGUNG', 'ANNAHME  /  01', 2.36, 0.79, sx + 1.63, 3.05, sz, -Math.PI / 2, '#eeb45d')
  } else {
  for (const b of [
    box('Station', 3.6, 0.32, 3.6, sx, 0.16, sz, steel),
    box('Leitzentrale', 2.55, 2.15, 2.35, sx, 1.3, sz, ivory),
    box('Fensterband', 2.63, 0.67, 2.43, sx, 1.8, sz, steel),
    box('Vordach', 3.5, 0.24, 3, sx, 2.55, sz, amber),
    box('Funkmast', 0.13, 3.7, 0.13, sx - 0.9, 3.1, sz + 0.7, steel),
    box(
      'Positionslicht',
      0.25,
      0.25,
      0.25,
      sx - 0.9,
      5,
      sz + 0.7,
      material(s, 'Signal', '#ffbb67', true),
    ),
  ]) {
    b.metadata = { station: true }
    shadow.addShadowCaster(b)
  }
  sign(s, 'VERSORGUNG', 'ANNAHME  /  01', 2.2, 0.73, sx + 1.285, 0.95, sz, -Math.PI / 2, '#eeb45d')
  for (const side of [-1, 1])
    for (const offset of [-0.8, -0.4, 0, 0.4, 0.8]) {
      const grille = box('Lüftung', 0.08, 0.07, 0.29, sx + side * 1.3, 1.35, sz + offset, steel)
      grille.metadata = { station: true }
    }
  }
  const depot = s.meshes.slice(firstStation),
    depotAt = depot.map((m) => m.position.clone())
  const floz: Partial<
    Record<Item | Fluid, { abbr: string; label: string; sign: string; patch: string }>
  > = {
    iron_ore: { abbr: 'Fe', label: 'EISENFLÖZ', sign: '#9bbab5', patch: '#857e79' },
    copper_ore: { abbr: 'Cu', label: 'KUPFERFLÖZ', sign: '#e5a56a', patch: '#b77141' },
    coal: { abbr: 'C', label: 'KOHLEFLÖZ', sign: '#a9a39a', patch: '#34322f' },
    limestone: { abbr: 'Ca', label: 'KALKSTEIN', sign: '#e8e1cc', patch: '#cfc8b4' },
    sulfur: { abbr: 'S', label: 'SCHWEFEL', sign: '#e9d66b', patch: '#c8ad35' },
    salt: { abbr: 'NaCl', label: 'SALZ', sign: '#f3f1ea', patch: '#dcd8cc' },
    water: { abbr: 'H₂O', label: 'WASSER', sign: '#bfe3f0', patch: '#3d7896' },
    crude_oil: { abbr: 'ÖL', label: 'ROHÖL', sign: '#c9b48a', patch: '#17130f' },
    quartz: { abbr: 'SiO₂', label: 'QUARZ', sign: '#d7e6f0', patch: '#8fa9bb' },
    rare_earth_ore: { abbr: 'SE', label: 'SELTENE ERDEN', sign: '#c9a6c4', patch: '#8e6a88' },
    bauxite: { abbr: 'Al', label: 'BAUXITFLÖZ', sign: '#d8a27e', patch: '#8a4f32' },
    lithium_ore: { abbr: 'Li', label: 'LITHIUMFLÖZ', sign: '#dfe9d2', patch: '#7f9a6e' },
    uranium_ore: { abbr: 'U', label: 'URANFLÖZ', sign: '#b8e07a', patch: '#4f6b2a' },
  }
  // Mast and sign at the north-west corner of a field.
  const survey = (cells: [number, number][], f: { abbr: string; label: string; sign: string }, n: number) => {
    const xs = cells.map(([x]) => x),
      zs = cells.map(([, z]) => z)
    const px = (Math.min(...xs) + Math.max(...xs) + 1) * 2,
      pz = Math.min(...zs) * 4 + 0.4
    const mast = box('Messpfahl', 0.13, 2.4, 0.13, px, 1.2, pz, amber)
    mast.isPickable = false
    sign(s, f.abbr + '  /  ' + String(n).padStart(2, '0'), f.label, 1.8, 0.66, px, 2.27, pz, Math.PI, f.sign)
  }
  deposits.forEach((d, i) => survey(d.cells, floz[d.item]!, i + 1))
  // 0.9.7-C1 (D-72): concept deposits have no 'Flöz' boxes, the patch is in the ground map. The nuggets draw the same
  // radius, x and z as the classic ones, so the rand stream stays in step; their yaw has a stream of its own.
  const nuggets = new Map<Item, number[][]>(),
    yaw = random(SEED + 41)
  for (const d of deposits)
    for (const [x, z] of d.cells) {
      if (concept) {
        const list = nuggets.get(d.item) ?? []
        nuggets.set(d.item, list)
        for (let i = 0; i < 10; i++) {
          const r = 0.52 + rand() * 0.28,
            px = x * 4 + 0.7 + rand() * 2.6,
            pz = z * 4 + 0.7 + rand() * 2.6
          list.push([px, ground(px, pz) + 0.14 - 0.25 * r, pz, r, 0.65 * r, r, (yaw() - 0.5) * 0.8])
        }
        continue
      }
      const m = material(s, 'Erz' + x + z, floz[d.item]!.patch)
      const patch = box('Flöz', 3.72, 0.1, 3.72, x * 4 + 2, 0.045, z * 4 + 2, m)
      patch.metadata = { ore: true }
      for (let i = 0; i < 10; i++) {
        const b = CreateIcoSphere(
          'Erzader',
          { radius: 0.52 + rand() * 0.28, subdivisions: 1, flat: true },
          s,
        )
        b.scaling.y = 0.65
        b.position.set(x * 4 + 0.7 + rand() * 2.6, 0.14, z * 4 + 0.7 + rand() * 2.6)
        b.material = m
        b.metadata = { ore: true }
      }
    }
  for (const [item, entries] of nuggets) {
    const m = material(s, 'Erzader ' + item, depositPatch[item]!)
    m.diffuseColor = m.diffuseColor.scale(0.85)
    const veins = CreateIcoSphere('Erzader', { radius: 1, subdivisions: 1, flat: true }, s)
    batch(veins, m, entries, false, true)
    veins.metadata = { ore: true }
  }
  fluidDeposits.forEach((d, i) => {
    const f = floz[d.fluid]!,
      m = material(s, f.label, f.patch)
    survey(d.cells, f, deposits.length + i + 1)
    // 0.9.7-D (D-72): concept pools are one flat disc per cell; the shore is in the ground map. Oil keeps its bubbles.
    const water = d.fluid === 'water',
      pond = concept ? material(s, f.label + ' Teich', water ? '#2f6d86' : '#17130f') : null
    if (pond) {
      // Opaque: the discs overlap, and a translucent overlap would blend twice into darker rings.
      pond.specularColor = water ? new Color3(0.5, 0.55, 0.6) : new Color3(0.7, 0.7, 0.7)
      pond.specularPower = water ? 64 : 96
    }
    for (const [x, z] of d.cells) {
      if (pond) {
        const cx = x * 4 + 2,
          cz = z * 4 + 2,
          disc = CreateCylinder(water ? 'Wasserteich' : 'Oelteich', { height: 0.02, diameter: 4.7, tessellation: 16 }, s)
        disc.position.set(cx, ground(cx, cz) + 0.04, cz)
        disc.material = pond
        disc.receiveShadows = true
        disc.metadata = { ore: true }
      }
      if (d.fluid === 'water') {
        if (!concept) box('Wasser', 3.9, 0.06, 3.9, x * 4 + 2, 0.04, z * 4 + 2, m).metadata = { ore: true }
      } else {
        if (!concept) box('Ölfeld', 3.72, 0.1, 3.72, x * 4 + 2, 0.045, z * 4 + 2, m).metadata = { ore: true }
        for (let k = 0; k < 3; k++) {
          const b = CreateIcoSphere('Ölblase', { radius: 0.4 + rand() * 0.2, subdivisions: 1, flat: true }, s)
          b.scaling.y = 0.65
          b.position.set(x * 4 + 0.7 + rand() * 2.6, 0.14, z * 4 + 0.7 + rand() * 2.6)
          b.material = m
          b.metadata = { ore: true }
        }
      }
    }
  })
  // 0.9.7-D (D-72): reeds and pebbles on the shore of the water pools, two meshes at most. Their own stream; rand is untouched.
  if (concept) {
    const shore = random(SEED + 42),
      wetKeys = new Set(fluidDeposits.flatMap((d) => d.cells.map(([x, z]) => x + ',' + z))),
      reeds: number[][] = [],
      pebbles: number[][] = []
    for (const d of fluidDeposits)
      for (const [x, z] of d.cells)
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx,
            nz = z + dz
          if (d.fluid !== 'water' || nx < 0 || nz < 0 || nx >= WIDTH || nz >= DEPTH || wetKeys.has(nx + ',' + nz)) continue
          const n = 6 + Math.floor(shore() * 5)
          for (let k = 0; k < n; k++) {
            // Outside the cell edge by 0.6 to 1.4 m, along it within 1.6 m of the middle.
            const reach = 2 + 0.6 + shore() * 0.8,
              along = (shore() - 0.5) * 3.2,
              px = x * 4 + 2 + dx * reach - dz * along,
              pz = z * 4 + 2 + dz * reach + dx * along
            if (shore() < 0.5) reeds.push([px, ground(px, pz) + 0.45, pz, 0.07, 0.9, 0.07, shore() * 7])
            else {
              const r = 0.12 + shore() * 0.1
              pebbles.push([px, ground(px, pz) + 0.02, pz, r, 0.6 * r, r, shore() * 7])
            }
          }
        }
    const reedMesh = CreateCylinder('Schilf', { height: 1, diameterTop: 0, diameterBottom: 1, tessellation: 5 }, s)
    batch(reedMesh, material(s, 'Schilf', '#6f7a3c'), reeds)
    batch(CreateIcoSphere('Kiesel', { radius: 1, subdivisions: 1, flat: true }, s), material(s, 'Kiesel', '#8d8a80'), pebbles)
  }
  const scenery = s.meshes.slice(firstLegacy).filter((m) => !depot.includes(m))
  let shown: WorldSpec | null = null
  return {
    camera,
    shadow,
    decor,
    // Station of the new look with its name board behind it; null without the material kit.
    station: hall && { hall, board: depot[depot.length - 1] },
    valley,
    get valleyActive() { return Boolean(valley && shown?.generator === 'world') },
    // V0.10 H02: a new world hides the legacy scenery and gets the station on its own cell; the legacy map and the test grid
    // keep both as they were built.
    useSpec(spec: WorldSpec) {
      if (spec === shown) return
      shown = spec
      if (valley) {
        s.fogDensity = natural(spec) ? 0.0065 : 0.0045
        sun.shadowFrustumSize = natural(spec) ? 76 : 0
        if (spec.generator === 'world') valley.paint(spec, [])
        else if (!natural(spec)) {
          sun.position.set(65,115,74)
          sun.shadowMinZ = camera.minZ
          sun.shadowMaxZ = camera.maxZ
          shadow.darkness = 0.3
        }
      } else s.fogDensity = 0.0045
      const site = natural(spec) ? stationCell(spec) : null,
        dx = site ? (site.x - station.x) * spec.cellMeters : 0,
        dz = site ? (site.z - station.z) * spec.cellMeters : 0,
        dy = site ? worldGround(spec, (site.x + 0.5) * spec.cellMeters, (site.z + 0.5) * spec.cellMeters) : 0
      for (const m of scenery) m.setEnabled(!site)
      depot.forEach((m, i) => m.position.copyFrom(depotAt[i]).addInPlaceFromFloats(dx, dy, dz))
      vegetation.hidden = Boolean(site)
    },
    sections,
    water: shore,
    nature,
    solidRocks,
    ore,
    quality,
    vegetation,
    sun,
    ambient,
    ambientBase,
    dome,
    // V0.10 B03: gemeinsame Bodenressourcen und Abschnitts-Meshes werden zusammen freigegeben.
    resources: shared,
    dispose: () => {
      sections.dispose()
      shore.dispose()
      nature.dispose()
      solidRocks.dispose()
      valley?.dispose()
      ore.dispose()
      if (shared) releaseGroundResources(s)
    },
  }
}
export type Landscape = ReturnType<typeof landscape>
// D-79 B: sets the light of a moment of the day; at noon (daylight(0.5)) the scene is exactly as built above.
export function applyDaylight(s: Scene, land: Landscape, d: Daylight) {
  land.sun.direction.set(...d.sun.direction)
  land.sun.diffuse.set(...d.sun.colour)
  land.sun.intensity = d.sun.intensity
  land.ambient.intensity = land.ambientBase * d.ambient.scale
  land.ambient.diffuse.set(...d.ambient.colour)
  land.ambient.groundColor.set(...d.ambient.ground)
  s.fogColor.set(...d.fog)
  s.clearColor.set(...d.fog, 1)
  if (s.environmentTexture) s.environmentIntensity = d.environment
  const sky = land.dome.material as StandardMaterial
  if (sky.emissiveTexture) sky.emissiveTexture.level = d.sky.level
  sky.emissiveColor.set(...d.sky.tint)
  if (land.valleyActive) {
    land.sun.direction.set(0.78 * d.sun.direction[0], d.sun.direction[1] * 0.72, d.sun.direction[2] * 1.65)
    land.sun.diffuse.set(d.sun.colour[0], d.sun.colour[1]*0.96, d.sun.colour[2]*0.94)
    sky.emissiveColor.set(d.sky.tint[0]*0.79, d.sky.tint[1]*0.92, d.sky.tint[2]*1.07)
    s.fogColor.set(d.fog[0]*0.85,d.fog[1]*0.96,d.fog[2]*1.04)
    land.ambient.diffuse.set(d.ambient.colour[0]*0.76, d.ambient.colour[1]*0.86, d.ambient.colour[2])
    land.shadow.darkness = 0.16
  }
}
