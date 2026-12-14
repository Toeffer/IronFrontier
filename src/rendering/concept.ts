import type { Scene } from '@babylonjs/core/scene'
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { material, type Mesh } from './landscape'
import type { Kind } from '../data/catalog'

// D-69: 'concept' draws the Concept Atlas models, 'classic' keeps the procedural models of earlier versions.
export type ModelStyle = 'concept' | 'classic'

export type ConceptMaterials = {
  orange: StandardMaterial
  graphite: StandardMaterial
  steel: StandardMaterial
  petrol: StandardMaterial
  cyan: StandardMaterial
  hot: StandardMaterial
  ceramic: StandardMaterial
  board: StandardMaterial
}

// Parts are added through the factory's box() and cyl(), so every kind still merges into one template.
export type ConceptKit = {
  box: (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    m: StandardMaterial,
    angle?: number,
  ) => Mesh
  cyl: (w: number, h: number, x: number, y: number, z: number, m: StandardMaterial, top?: number) => Mesh
  m: ConceptMaterials
}

export function conceptMaterials(s: Scene): ConceptMaterials {
  return {
    orange: material(s, 'Konzept Industrieorange', '#D88A2D'),
    graphite: material(s, 'Konzept Graphit', '#29343A'),
    steel: material(s, 'Konzept Stahl', '#849398'),
    petrol: material(s, 'Konzept Petrol', '#32666A'),
    cyan: material(s, 'Konzept Betriebslicht', '#53CFD0', true),
    hot: material(s, 'Konzept Prozesshitze', '#FF9B42', true),
    ceramic: material(s, 'Konzept Keramik', '#CFD3CC'),
    board: material(s, 'Konzept Leiterplatte', '#2E7D4F'),
  }
}

// Bausatz: graphite plate with steel edge band and four orange corner pads. plate is 3.7 m (1x1) or 7.6 m (2x2).
function base(k: ConceptKit, plate: number) {
  const { box, m } = k,
    edge = plate / 2 - 0.05,
    pad = plate / 2 - 0.5
  box(plate, 0.3, plate, 0, 0.15, 0, m.graphite)
  for (const e of [-1, 1]) {
    box(plate, 0.06, 0.1, 0, 0.33, e * edge, m.steel)
    box(0.1, 0.06, plate, e * edge, 0.33, 0, m.steel)
  }
  for (const x of [-pad, pad]) for (const z of [-pad, pad]) box(0.9, 0.42, 0.9, x, 0.51, z, m.orange)
}

// Ceramic roof on a graphite rim; the top lies at y0 + 0.3.
function slab(k: ConceptKit, w: number, d: number, x: number, y0: number, z: number) {
  k.box(w + 0.2, 0.2, d + 0.2, x, y0 + 0.1, z, k.m.graphite)
  k.box(w, 0.1, d, x, y0 + 0.25, z, k.m.ceramic)
}

// Stacked thin steel slats, n of them from y0. side = true puts them on an x face (x), otherwise on a z face (z).
function louvres(k: ConceptKit, n: number, span: number, x: number, y0: number, z: number, side = false) {
  for (let i = 0; i < n; i++)
    if (side) k.box(0.12, 0.05, span, x, y0 + i * 0.12, z, k.m.steel)
    else k.box(span, 0.05, 0.12, x, y0 + i * 0.12, z, k.m.steel)
}

// Simple robot: orange base, two orange links, steel tool; the arm reaches `reach` m towards -z.
function arm(k: ConceptKit, x: number, y0: number, z: number, reach: number) {
  const { box, cyl, m } = k
  cyl(0.6, 0.4, x, y0 + 0.2, z, m.orange)
  box(0.26, 1.1, 0.26, x, y0 + 0.95, z, m.orange)
  box(0.22, 0.22, reach, x, y0 + 1.6, z - reach / 2, m.orange)
  cyl(0.18, 0.5, x, y0 + 1.25, z - reach, m.steel)
}

// Concept models, drawn in metres around the footprint centre at rotation 0; front = +z.
// Returns false for kinds without a concept model, which keep their classic look.
export function conceptModel(kind: Kind, k: ConceptKit): boolean {
  const { box, cyl, m } = k
  switch (kind) {
    case 'silicon_furnace':
      base(k, 7.6)
      box(3.6, 1.4, 3.4, -1.6, 1.0, -1.6, m.graphite)
      box(3.6, 2.8, 3.4, -1.6, 3.1, -1.6, m.orange)
      box(2.2, 2.4, 0.1, -1.6, 1.8, 0.15, m.graphite)
      box(1.2, 1.2, 0.12, -1.6, 1.5, 0.27, m.hot)
      slab(k, 3.6, 3.4, -1.6, 4.5, -1.6)
      for (const x of [-2.4, -1.6, -0.8]) cyl(0.4, 1.2, x, 5.4, -1.6, m.steel)
      box(2.4, 1.6, 2.2, 2.0, 1.1, 1.6, m.ceramic)
      slab(k, 2.4, 2.2, 2.0, 1.9, 1.6)
      louvres(k, 5, 1.8, 2.0, 0.6, 2.72)
      box(2.0, 0.07, 0.07, 2.0, 1.55, 2.75, m.cyan)
      cyl(0.5, 5.5, 3.1, 3.05, -2.6, m.steel)
      cyl(0.66, 0.25, 3.1, 4.8, -2.6, m.orange)
      return true
    case 'wafer_station':
      base(k, 7.6)
      box(7.0, 2.2, 3.6, 0, 1.4, -2.0, m.graphite)
      box(7.0, 0.8, 3.6, 0, 2.9, -2.0, m.ceramic)
      slab(k, 7.0, 3.6, 0, 3.3, -2.0)
      for (const x of [-3.56, 3.56]) louvres(k, 6, 2.4, x, 1.0, -2.0, true)
      box(5.0, 0.07, 0.07, 0, 2.3, -0.18, m.cyan)
      cyl(1.4, 0.6, 0, 0.6, 1.2, m.steel)
      cyl(3.0, 0.14, 0, 0.97, 1.2, m.cyan)
      arm(k, -2.6, 0.3, 2.6, 1.2)
      arm(k, 2.6, 0.3, 2.6, 1.2)
      return true
    case 'semiconductor_fab':
      base(k, 7.6)
      box(7.0, 1.7, 6.0, 0, 1.15, -0.8, m.graphite)
      box(7.0, 0.9, 6.0, 0, 2.45, -0.8, m.ceramic)
      slab(k, 7.0, 6.0, 0, 2.9, -0.8)
      for (const x of [-2.2, 0, 2.2]) {
        cyl(1.3, 0.12, x, 1.5, 2.26, m.petrol).rotation.x = Math.PI / 2
        cyl(1.0, 0.14, x, 1.5, 2.3, m.cyan).rotation.x = Math.PI / 2
      }
      cyl(0.4, 4.6, 0.3, 3.5, -1.8, m.steel).rotation.z = Math.PI / 2
      cyl(0.5, 0.5, 2.8, 3.5, -1.8, m.orange)
      cyl(0.4, 2.4, 2.8, 2.3, -1.8, m.steel)
      cyl(0.8, 0.3, 2.6, 0.5, 2.25, m.orange).rotation.x = Math.PI / 2
      return true
    case 'pcb_line':
      base(k, 7.6)
      box(7.4, 1.7, 2.8, 0, 1.15, -2.2, m.graphite)
      box(7.4, 0.7, 2.8, 0, 2.35, -2.2, m.ceramic)
      box(7.4, 0.3, 0.14, 0, 1.9, -0.78, m.orange)
      slab(k, 7.4, 2.8, 0, 2.7, -2.2)
      box(7.0, 0.3, 2.4, 0, 0.45, 1.2, m.graphite)
      box(6.8, 0.1, 1.6, 0, 0.65, 1.2, m.steel)
      for (const x of [-3, -2, -1, 0, 1, 2, 3]) box(0.7, 0.06, 0.8, x, 0.76, 1.2, m.board)
      for (const x of [-2.4, 0, 2.4]) arm(k, x, 0.3, 2.8, 1.6)
      return true
    case 'electronics_assembler':
      base(k, 7.6)
      box(7.0, 2.0, 3.4, 0, 1.3, -2.0, m.graphite)
      box(7.0, 0.6, 3.4, 0, 2.6, -2.0, m.ceramic)
      box(6.2, 1.8, 0.14, 0, 1.6, -0.27, m.petrol)
      box(7.1, 0.25, 0.16, 0, 2.6, -0.27, m.orange)
      slab(k, 7.0, 3.4, 0, 2.9, -2.0)
      box(7.0, 0.25, 3.6, 0, 0.425, 2.0, m.steel)
      box(1.4, 0.5, 1.0, -0.8, 0.8, 2.8, m.graphite)
      box(1.0, 0.06, 0.6, -0.8, 1.08, 2.8, m.cyan)
      box(1.4, 0.5, 1.0, 1.4, 0.8, 2.4, m.graphite)
      box(1.0, 0.06, 0.6, 1.4, 1.08, 2.4, m.cyan)
      for (const x of [-2.6, 2.6]) arm(k, x, 0.55, 2.0, 1.0)
      return true
    case 'signal_sensor':
      base(k, 3.7)
      box(1.8, 0.9, 1.8, 0, 0.75, 0, m.orange)
      cyl(0.22, 1.2, 0, 1.8, 0, m.steel)
      box(1.6, 0.8, 1.0, 0, 2.8, 0, m.graphite)
      box(1.7, 0.12, 1.1, 0, 2.38, 0, m.orange)
      box(1.7, 0.12, 1.1, 0, 3.26, 0, m.ceramic)
      cyl(0.5, 0.14, 0, 2.8, 0.55, m.cyan).rotation.x = Math.PI / 2
      box(0.9, 0.5, 0.9, 1.1, 0.55, 1.0, m.graphite)
      return true
    case 'signal_controller':
      base(k, 3.7)
      box(2.2, 0.5, 1.9, 0, 0.55, 0, m.orange)
      box(2.0, 2.0, 1.8, 0, 1.8, -0.1, m.graphite)
      slab(k, 2.0, 1.8, 0, 2.8, -0.1)
      box(1.4, 0.9, 0.06, 0, 1.9, 0.83, m.petrol)
      for (const x of [-0.45, -0.15, 0.15, 0.45]) box(0.14, 0.6, 0.04, x, 1.9, 0.88, m.cyan)
      for (const x of [-0.4, 0, 0.4]) cyl(0.14, 0.1, x, 1.3, 0.86, m.orange).rotation.x = Math.PI / 2
      cyl(0.24, 0.3, 0.5, 3.25, -0.4, m.cyan)
      return true
    default:
      return false
  }
}

// Status lamp per concept kind: one column on the roof (or cabinet top) at the given footprint-local point.
// Concept roofs cover one half of the footprint, so a mirrored second lamp would float; one lamp per building.
export const conceptLampSpot = new Map<Kind, { x: number; y: number; z: number }>([
  ['silicon_furnace', { x: -2.95, y: 4.8, z: -2.95 }],
  ['wafer_station', { x: -3.0, y: 3.6, z: -3.1 }],
  ['semiconductor_fab', { x: -3.0, y: 3.2, z: -3.0 }],
  ['pcb_line', { x: -3.2, y: 3.0, z: -3.1 }],
  ['electronics_assembler', { x: -3.0, y: 3.2, z: -3.0 }],
  ['signal_sensor', { x: 1.1, y: 0.8, z: 1.0 }],
  ['signal_controller', { x: -0.7, y: 3.1, z: -0.5 }],
])

// Drive bar height per concept kind, following the new geometry.
export const conceptArmHeight = new Map<Kind, number>([
  ['silicon_furnace', 2.4],
  ['wafer_station', 1.2],
  ['semiconductor_fab', 2.4],
  ['pcb_line', 1.4],
  ['electronics_assembler', 1.6],
  ['signal_sensor', 2.6],
  ['signal_controller', 2.0],
])
