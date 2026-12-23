// V0.10 B03: Boden abschnittsweise. Die Höhen-, Normalen-, UV- und Farbdaten des ganzen Geländes entstehen einmal
// je Welt (gleiche Formeln und Zufallsfolgen wie der frühere eine große Boden-Mesh, damit das Aussehen gleich
// bleibt); daraus baut jeder Abschnitt (B02) sein eigenes Mesh. Verlässt ein Abschnitt die Sicht, wird nur sein
// Mesh entsorgt; Material und Texturen sind gemeinsam genutzt und leben bis zum letzten Nutzer (Lease in
// groundmap.ts). Jede gültige Zelle gehört zu genau einem Abschnitt; an den Kanten zweier Abschnitte stehen
// dieselben Höhen- und Normalenwerte, weil beide aus demselben Gitter geschnitten werden.
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import type { Scene } from '@babylonjs/core/scene'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { random } from '../core/terrain'
import { ground } from '../core/terrain-access'
import { groundColour } from '../core/world-rocks'
import type { WorldSpec } from '../core/world-spec'
import { cellOwner, sectionGrid, sectionKey, sectionOfKey, sectionRect, sectionsInView, SectionView, type SectionRect } from './sections'

// Zieht aus den drei Zufallsfolgen der Geländefarbe genau so viele Werte wie der Gitterlauf, damit die späteren
// Verbraucher derselben Folgen in landscape.ts (Gräser, Kämme, Erzadern) ihre Werte behalten.
export function advanceTerrainStreams(
  rand: () => number,
  eastRand: () => number,
  northRand: () => number,
  width: number,
  depth: number,
) {
  const zSplit = Math.floor((depth * 2) / 3),
    xSplit = Math.floor((width * 2) / 3)
  for (let z = 0; z <= depth; z++)
    for (let x = 0; x <= width; x++) {
      if (z > zSplit) northRand()
      else if (x <= xSplit) rand()
      else eastRand()
    }
}

type Grid = {
  spec: WorldSpec
  width: number
  depth: number
  nx: number
  nz: number
  positions: number[]
  normals: number[]
  uvs: number[]
  colors: number[] | null
}

function buildGrid(spec: WorldSpec, concept: boolean): Grid {
  const width = spec.width,
    depth = spec.depth,
    nx = width + 1,
    nz = depth + 1,
    cm = spec.cellMeters
  const rand = random(spec.seed),
    eastRand = random(spec.seed + 1),
    northRand = random(spec.seed + 3)
  const zSplit = Math.floor((depth * 2) / 3),
    xSplit = Math.floor((width * 2) / 3)
  const positions: number[] = [],
    uvs: number[] = [],
    colors: number[] = [],
    normals: number[] = [],
    idx: number[] = []
  for (let z = 0; z <= depth; z++)
    for (let x = 0; x <= width; x++) {
      const px = x * cm,
        pz = z * cm
      positions.push(px, ground(spec, px, pz), pz)
      uvs.push(concept ? x / width : x * 0.75, concept ? z / depth : z * 0.75)
      const lane = Math.exp(-((z - 31 + Math.sin(x * 0.28) * 0.7) ** 2) * 0.6)
      const v = 0.07 * (z > zSplit ? northRand() : x <= xSplit ? rand() : eastRand()) + 0.04 * Math.sin(x * 0.4 + z * 0.2)
      // 0.9.7-C1 (D-72): Konzeptfarben kommen aus der Bodenkarte, die Scheitelpunkte tragen keine.
      // V0.10 E01: das neue Gelände trägt Biomenfarben (E00) an den Scheitelpunkten — auch im Konzeptstil, wo sie
      // die Bodenkarte einfärben. Der Bestand behält seine Formel und seine Zufallsfolgen unverändert.
      if (spec.generator === 'world') {
        const c = groundColour(spec, px, pz)
        colors.push(c[0], c[1], c[2], 1)
      } else if (!concept) colors.push(0.37 + v + lane * 0.13, 0.43 + v + lane * 0.015, 0.245 + v + lane * 0.085, 1)
      if (x < width && z < depth) {
        const i = z * nx + x
        idx.push(i, i + 1, i + nx, i + 1, i + nx + 1, i + nx)
      }
    }
  VertexData.ComputeNormals(positions, idx, normals)
  return { spec, width, depth, nx, nz, positions, normals, uvs, colors: concept && spec.generator !== 'world' ? null : colors }
}

function buildSectionMesh(grid: Grid, rect: SectionRect, scene: Scene, name: string, material: StandardMaterial): Mesh {
  const cols = rect.x1 - rect.x0 + 2,
    rows = rect.z1 - rect.z0 + 2
  const positions: number[] = [],
    normals: number[] = [],
    uvs: number[] = [],
    colors: number[] | null = grid.colors ? [] : null
  for (let lz = 0; lz < rows; lz++)
    for (let lx = 0; lx < cols; lx++) {
      const gi = (rect.z0 + lz) * grid.nx + rect.x0 + lx
      positions.push(grid.positions[gi * 3]!, grid.positions[gi * 3 + 1]!, grid.positions[gi * 3 + 2]!)
      normals.push(grid.normals[gi * 3]!, grid.normals[gi * 3 + 1]!, grid.normals[gi * 3 + 2]!)
      uvs.push(grid.uvs[gi * 2]!, grid.uvs[gi * 2 + 1]!)
      if (colors) colors.push(grid.colors![gi * 4]!, grid.colors![gi * 4 + 1]!, grid.colors![gi * 4 + 2]!, grid.colors![gi * 4 + 3]!)
    }
  const indices: number[] = []
  for (let lz = 0; lz < rows - 1; lz++)
    for (let lx = 0; lx < cols - 1; lx++) {
      const i = lz * cols + lx
      indices.push(i, i + 1, i + cols, i + 1, i + cols + 1, i + cols)
    }
  const mesh = new Mesh(name, scene),
    data = new VertexData()
  data.positions = positions
  data.indices = indices
  data.normals = normals
  if (colors) data.colors = colors
  data.uvs = uvs
  data.applyToMesh(mesh)
  mesh.material = material
  mesh.receiveShadows = true
  mesh.metadata = { ground: true, section: sectionKey(rect) }
  return mesh
}

export type GroundSectionStats = { active: number[]; created: number; disposed: number; world: string }
/** Was die Abschnittsverwaltung von der Kamera braucht: Position in Metern und Sichtweite. */
export type GroundView = { position: { x: number; z: number }; maxZ: number }
// Hält je Abschnitt ein Boden-Mesh. Die gemeinsame Material-/Texturressource gehört dem Aufrufer (landscape.ts hält
// die Lease über groundmap.ts); hier wird nur das Mesh gebaut und entsorgt und jeder Schritt gezählt.
export class GroundSections {
  private readonly view = new SectionView()
  private readonly meshes = new Map<number, Mesh>()
  private grid: Grid | null = null
  private spec: WorldSpec | null = null
  created = 0
  disposed = 0
  // Paketprüfung E: Material für das neue Gelände ('world') ohne die Bodenkarte des Bestands, damit die Biomfarben
  // der Scheitelpunkte sichtbar bleiben (die Karte deckt nur das 96 × 96-Bestandsgelände ab). Ohne Angabe: material.
  worldMaterial: StandardMaterial | null = null
  bakedBiomes = false
  constructor(
    private readonly scene: Scene,
    private readonly material: StandardMaterial,
    private readonly concept = true,
    private readonly size?: number,
  ) {}
  get activeKeys(): number[] {
    return [...this.meshes.keys()].sort((a, b) => a - b)
  }
  get active(): number {
    return this.meshes.size
  }
  stats(): GroundSectionStats {
    return {
      active: this.activeKeys,
      created: this.created,
      disposed: this.disposed,
      world: this.spec ? `${this.spec.width}x${this.spec.depth}` : '',
    }
  }
  mesh(key: number): Mesh | undefined {
    return this.meshes.get(key)
  }
  // V0.10 B04: gehört die Zelle zu einem gerade aktiven Abschnitt? (Für Vegetation und Niederwald.)
  includes(spec: WorldSpec, x: number, z: number): boolean {
    const key = cellOwner(spec, x, z, this.size)
    return key !== null && this.view.has(key)
  }
  // Sicht auf die Kamera (Reichweite in Metern, sonst camera.maxZ): fremde Abschnitte werden entsorgt, neue aus dem
  // Gitter geschnitten. Gleiche Sicht und gleiche Welt ändern nichts; dann bleibt false.
  update(spec: WorldSpec, camera: GroundView, reach?: number): boolean {
    const distance = reach ?? camera.maxZ
    return this.enter(
      spec,
      sectionsInView(
        spec,
        { x: camera.position.x, z: camera.position.z, reach: Number.isFinite(distance) && distance > 0 ? distance : 0 },
        this.size,
      ),
    )
  }
  // V0.10 B06: Referenz ohne Ausladen für die Testumgebung — alle Abschnitte der Welt bleiben aktiv.
  updateAll(spec: WorldSpec): boolean {
    const { cols, rows } = sectionGrid(spec, this.size),
      all = new Set<number>()
    for (let sz = 0; sz < rows; sz++) for (let sx = 0; sx < cols; sx++) all.add(sectionKey({ sx, sz }))
    return this.enter(spec, all)
  }
  private enter(spec: WorldSpec, wanted: ReadonlySet<number>): boolean {
    if (spec !== this.spec) {
      this.clear()
      this.spec = spec
      this.grid = null
    }
    if (!this.grid) this.grid = buildGrid(spec, this.concept)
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
      const id = sectionOfKey(key),
        rect = sectionRect(spec, id, this.size)
      if (!rect) continue
      const mesh = buildSectionMesh(this.grid, rect, this.scene, `Baugrund ${id.sx},${id.sz}`, (spec.generator === 'world' && this.worldMaterial) || this.material)
      if (spec.generator === 'world' && this.bakedBiomes) mesh.useVertexColors = false
      this.meshes.set(key, mesh)
      this.created++
    }
    return true
  }
  // Entsorgt alle Abschnitts-Meshes, behält Gitter und Sicht nicht.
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
    this.grid = null
    this.spec = null
  }
}

