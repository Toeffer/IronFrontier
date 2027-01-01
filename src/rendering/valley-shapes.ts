import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import type { Scene } from '@babylonjs/core/scene'
import { random } from '../core/terrain'
import { ARCH_PIERS, CLIFF_PARTS, FALL_PARTS, FALL_SCREE } from '../core/world-rocks'

// Each prototype has one vertex-coloured surface, including the trunk and all branches.
class Shape {
  private positions: number[] = []
  private colors: number[] = []
  private indices: number[] = []
  readonly rand: () => number
  constructor(seed = 2718) {
    this.rand = random(seed)
  }
  private vertex(x: number, y: number, z: number, c: Color3, light: number) {
    this.positions.push(x, y, z)
    this.colors.push(c.r * light, c.g * light, c.b * light, 1)
    return this.positions.length / 3 - 1
  }
  // Section through a tapered limb or a ledge: centre, radii, local shade.
  rings(sides: number, colour: string, rows: number[][], rough = 0.1) {
    const c = Color3.FromHexString(colour)
    const widths = Array.from({ length: sides }, () => 1 + (this.rand() - 0.5) * rough)
    rows.forEach(([x, y, z, w, d, light], j) => {
      for (let i = 0; i < sides; i++) {
        const a = (i * 2 * Math.PI) / sides
        const r = widths[i] + (this.rand() - 0.5) * rough * 0.5
        const n = this.vertex(
          x + Math.cos(a) * w * r,
          y,
          z + Math.sin(a) * d * r,
          c,
          light * (0.86 + this.rand() * 0.23),
        )
        if (j) {
          const next = i + 1 === sides ? n + 1 - sides : n + 1
          this.indices.push(n - sides, next - sides, n, next - sides, next, n)
        }
      }
    })
    const last = this.positions.length / 3 - sides
    for (let i = 1; i < sides - 1; i++) this.indices.push(last, last + i, last + i + 1)
  }
  foliage(x: number, y: number, z: number, w: number, h: number, colour: string, far: boolean) {
    this.rings(
      far ? 5 : 8,
      colour,
      [
        [x, y - h * 0.65, z, w * 0.24, w * 0.24, 0.35],
        [x, y, z, w, w * 0.85, 0.76],
        [x + w * 0.13, y + h * 0.7, z, w * 0.72, w * 0.62, 1.03],
        [x, y + h, z, w * 0.18, w * 0.18, 1.28],
      ],
      0.55,
    )
  }
  blade(x: number, z: number, a: number, h: number, w: number, colour: string) {
    const c = Color3.FromHexString(colour),
      dx = Math.cos(a),
      dz = Math.sin(a)
    const n = this.vertex(x - dz * w, -0.035, z + dx * w, c, 0.62)
    this.vertex(x + dz * w, -0.035, z - dx * w, c, 0.66)
    this.vertex(x + h * dx * 0.27, h * 0.65, z + h * dz * 0.27, c, 0.94)
    this.vertex(x + h * dx * 0.72, h, z + h * dz * 0.72, c, 1.32)
    this.vertex(x + h * dx * 0.3 + dz * w, h * 0.6, z + h * dz * 0.3 - dx * w, c, 0.72)
    this.indices.push(n, n + 1, n + 2, n + 1, n + 4, n + 2, n + 2, n + 4, n + 3)
  }
  // Leaves take the light of the ground they stand on; rock keeps its hard edges.
  mesh(scene: Scene, name: string, surface: 'smooth' | 'upright' | 'facets' = 'smooth') {
    const mesh = new Mesh(name, scene),
      data = new VertexData(),
      normals: number[] = []
    if (surface === 'upright') for (let i = 0; i < this.positions.length; i += 3) normals.push(0, 1, 0)
    else VertexData.ComputeNormals(this.positions, this.indices, normals)
    data.positions = this.positions
    data.normals = normals
    data.colors = this.colors
    data.indices = this.indices
    data.applyToMesh(mesh)
    if (surface === 'facets') mesh.convertToFlatShadedMesh()
    mesh.isPickable = false
    mesh.receiveShadows = true
    return mesh
  }
}

function tree(fir: boolean, far: boolean) {
  const shape = new Shape(),
    rand = shape.rand
  const bark = '#594231',
    leaf = fir ? ['#315448', '#436643', '#60804a'] : ['#435c2e', '#5b772f', '#829039']
  shape.rings(far ? 4 : 7, bark, [
    [0, -0.23, 0, 0.31, 0.28, 0.52],
    [0.09, 0.6, 0, 0.18, 0.17, 0.93],
    [-0.08, 1.9, 0.06, 0.13, 0.14, 0.74],
    [0.16, 3.8, 0, 0.07, 0.07, 0.8],
  ])
  const n = far ? 3 : fir ? 7 : 5
  for (let i = 0; i < n; i++) {
    const a = 2.4 * i,
      r = far ? (fir ? 0.22 : 0.71) : fir ? 0.87 - i * 0.115 : i === n - 1 ? 0.1 : 0.86 + rand() * 0.55
    const x = Math.cos(a) * r,
      z = Math.sin(a) * r
    const y = fir ? 2.1 + i * (far ? 1.33 : 0.49) : 2.8 + i * (far ? 0.68 : 0.34) + rand() * 0.25
    if (!far)
      shape.rings(5, bark, [
        [-0.05, y * 0.51, 0, 0.11, 0.11, 0.76],
        [x * 0.65, y * 0.76, z * 0.65, 0.075, 0.075, 0.68],
        [x, y, z, 0.04, 0.04, 0.68],
      ])
    const w = far ? (fir ? 1.55 - 0.24 * i : 1.67) : fir ? 1.12 - 0.085 * i : 1.34 - rand() * 0.27
    shape.foliage(x, y, z, w, far ? 1.18 : 0.85, leaf[i % 3], far)
    if (!far)
      for (let k = 0; k < 5; k++) {
        const t = a + k * 1.257,
          l = w * (0.57 + rand() * 0.45)
        shape.foliage(
          x + Math.cos(t) * l,
          y + rand() * 0.6,
          z + Math.sin(t) * l,
          w * 0.55,
          0.45,
          leaf[(k + i) % 3],
          true,
        )
      }
  }
  return shape
}

// D-113: one cell of an outcrop in metres: bedrock broken along x, the uphill side standing higher, and the ore in the crevice.
// Rock and ore are two meshes from the same centre line, because every ore has its own material.
const creviceAt = (x: number) => 0.3 * Math.sin(x * 1.5 + 0.6) + 0.12 * Math.sin(x * 3.7)
export function creviceRock(scene: Scene, name: string) {
  const s = new Shape(31)
  for (const [x, z, w, d, h] of [
    [-1.75, 1.28, 0.78, 0.74, 0.5],
    [-0.42, 1.42, 0.74, 0.86, 0.74],
    [0.95, 1.3, 0.8, 0.72, 0.6],
    [2.05, 1.02, 0.5, 0.58, 0.38],
    [-1.0, 2.2, 0.6, 0.42, 0.34],
    [0.5, 2.25, 0.72, 0.4, 0.42],
    [-1.9, -0.98, 0.62, 0.56, 0.24],
    [-0.75, -1.12, 0.66, 0.7, 0.34],
    [0.62, -1.12, 0.74, 0.64, 0.26],
    [1.85, -0.9, 0.6, 0.6, 0.36],
    [-0.1, -2.05, 0.66, 0.4, 0.16],
    [1.5, -1.9, 0.5, 0.42, 0.2],
  ]) {
    const cz = z + creviceAt(x),
      lean = (s.rand() - 0.5) * 0.12,
      row = (y: number, k: number, light: number) => [x + lean * y, y * h * 0.8, cz, w * k, d * k, light]
    s.rings(7, s.rand() < 0.5 ? '#948c80' : '#a08872', [row(-1, 1.06, 0.5), row(0.38, 1.03, 0.86), row(0.44, 0.93, 0.6), row(0.86, 0.95, 0.98), row(1, 0.84, 1.14)], 0.42)
  }
  // Floor of the crevice: almost black, so the gap reads as depth.
  for (let i = 0; i < 6; i++) {
    const x = -1.75 + i * 0.7,
      w = i % 5 ? 0.5 : 0.3
    s.rings(6, '#2c2723', [[x, -0.3, creviceAt(x), w, w * 0.8, 0.6], [x, 0.045, creviceAt(x), w, w * 0.8, 0.8]], 0.3)
  }
  return s.mesh(scene, name, 'facets')
}
export function creviceOre(scene: Scene, name: string) {
  const s = new Shape(47)
  const lump = (x: number, z: number, y: number, w: number, h: number, i: number) =>
    s.rings(5, ['#ffffff', '#cfd1ce', '#868485', '#9b938a'][i % 4], [
      [x, y - 0.3, z, w, w, 0.45],
      [x, y + h * 0.42, z, w * 1.04, w * 0.9, 0.74],
      [x + 0.03, y + h, z, w * 0.58, w * 0.52, 1.08],
    ], 0.56)
  // The seam itself, then stringers that climb over the slabs on both sides.
  for (let i = 0; i < 30; i++) {
    const x = -2.2 + (i * 4.4) / 29
    lump(x, creviceAt(x) + (s.rand() - 0.5) * 0.5, 0, 0.14 + s.rand() * 0.15, 0.16 + s.rand() * s.rand() * 0.62, i)
  }
  for (const [x0, side, h] of [[-1.1, 1, 0.42], [0.35, 1, 0.47], [-1.3, -1, 0.17], [1.25, -1, 0.2]])
    for (let i = 0; i < 6; i++) {
      const x = x0 + i * 0.07 + (s.rand() - 0.5) * 0.12
      lump(x, creviceAt(x) + side * (0.55 + i * 0.2), h, 0.08 + s.rand() * 0.08, 0.09 + s.rand() * 0.11, i)
    }
  return s.mesh(scene, name, 'facets')
}

// Broken ore on a belt: a few stones around the origin, within `size` like the plain ball it replaces.
export function oreLump(scene: Scene, name: string, size: number) {
  const s = new Shape(name.length * 97 + name.charCodeAt(0))
  for (const [x, z, k, h] of [
    [-0.18, 0.12, 0.72, 0.25],
    [0.44, -0.34, 0.52, -0.05],
    [-0.45, -0.48, 0.44, -0.3],
    [0.44, 0.46, 0.4, -0.35],
  ]) {
    const row = (t: number, r: number, light: number) => [(x + 0.1 * t) * size, (t * (h + 1) - 1) * size, z * size, k * r * size, k * r * 0.88 * size, light]
    s.rings(5, '#a39a90', [row(0, 0.86, 0.45), row(0.42, 1.06, 0.8), row(0.86, 0.78, 1), row(1, 0.52, 1.15)], 0.5)
  }
  return s.mesh(scene, name, 'facets')
}

function boulder() {
  const s = new Shape()
  for (const [x, z, r, h] of [
    [0, 0, 0.8, 1],
    [0.52, -0.34, 0.5, 0.6],
    [-0.46, 0.36, 0.44, 0.42],
  ])
    s.rings(
      7,
      '#948c80',
      [
        [x, -0.2, z, r, r, 0.6],
        [x, h * 0.35, z, r * 1.08, r, 0.8],
        [x + 0.08, h * 0.8, z, r * 0.8, r * 0.74, 1],
        [x + 0.1, h, z, r * 0.4, r * 0.42, 1.12],
      ],
      0.5,
    )
  return s
}

// Foot of a rock, seen from close by: bare scree below, patchy grass above, and boulders stuck in the slope.
// The rows run from y0 (radius factor 1.62) to y1 (1.03); half axes a and b, everything in units of the rock.
function foot(s: Shape, x: number, z: number, a: number, b: number, y0: number, y1: number) {
  const at = (t: number) => y0 + (y1 - y0) * t,
    k = (t: number) => 1.62 - 0.59 * t,
    row = (t: number, light: number) => [x, at(t), z, a * k(t), b * k(t), light]
  s.rings(26, '#80704f', [row(0, 0.7), row(0.4, 0.8), row(0.5, 0.92), row(0.58, 0.84)], 0.12)
  s.rings(26, '#6f7a45', [row(0.52, 0.72), row(0.62, 0.96), row(0.72, 0.84), row(0.84, 1.02), row(1, 0.94)], 0.16)
  for (let i = 0; i < 16; i++) {
    const t = 0.52 + s.rand() * 0.34,
      turn = i * 2.4,
      r = 0.03 + s.rand() * 0.05,
      px = x + Math.cos(turn) * a * k(t),
      pz = z + Math.sin(turn) * b * k(t),
      y = at(t)
    s.rings(6, i % 3 ? '#948c80' : '#a08872', [[px, y - r * 0.6, pz, r, r, 0.6], [px, y + r * 0.06, pz, r * 1.08, r, 0.85], [px, y + r * 0.24, pz, r * 0.6, r * 0.6, 1.1]], 0.5)
  }
}

// Overlapping table mountains: scree slope, a broken face with set-back ledges, and a green cap.
function cliff() {
  const s = new Shape(5)
  for (const part of CLIFF_PARTS) mountain(s, part, 0.2)
  return s
}

// The wall of the waterfall: two flanks with their feet in the lake and the recessed channel between them.
function fall() {
  const s = new Shape(8)
  FALL_PARTS.forEach((part, i) => mountain(s, part, i < 3 ? -0.1 : 0, i < 3 ? FALL_SCREE : 0.1))
  // Boulders in the water below the fall.
  for (const [x, z, r] of [[-0.36, -0.5, 0.1], [0.38, -0.47, 0.085], [-0.2, -0.62, 0.05], [0.27, -0.64, 0.06], [0.5, -0.66, 0.05]])
    s.rings(7, '#80776c', [[x, -0.05, z, r, r, 0.45], [x, r * 0.16, z, r * 1.05, r, 0.7], [x + 0.01, r * 0.42, z, r * 0.7, r * 0.66, 1]], 0.5)
  return s
}

// `low` is where the bare rock starts; `back` moves the scree away from the water.
function mountain(s: Shape, [x, z, w, d, h]: readonly [number, number, number, number, number], low: number, back = 0) {
  const row = (y: number, k: number, light: number) => [x, y * h, z, w * k, d * k, light]
  foot(s, x, z + back, w, d, -0.25 * h, 0.3 * h)
  s.rings(
    23,
    '#a08872',
    [
      row(low, 1.02, 0.7),
      ...(low < 0.2 ? [row(0.13, 1.05, 0.95), row(0.15, 0.97, 0.62)] : []),
      row(0.33, 1.03, 0.98),
      row(0.35, 0.96, 0.66),
      row(0.44, 0.98, 0.95),
      row(0.47, 0.91, 0.62),
      row(0.68, 0.89, 1.05),
      row(0.7, 0.95, 0.78),
      row(0.93, 0.92, 1.12),
    ],
    0.34,
  )
  s.rings(15, '#7c8a48', [row(0.9, 0.98, 0.72), row(0.96, 0.9, 1), row(1.03, 0.45, 1.1)], 0.2)
}

// Natural arch: two piers and a slab whose underside rises towards the middle.
function arch() {
  const s = new Shape(11)
  for (const [x, w] of ARCH_PIERS) {
    foot(s, x, 0, w * 1.15, 0.46, -0.25, 0.24)
    s.rings(11, '#a08872', [[x, 0.18, 0, w, 0.42, 0.75], [x * 0.98, 0.4, 0, w * 0.86, 0.36, 1], [x * 0.95, 0.44, 0, w * 0.82, 0.34, 0.7], [x * 0.84, 0.66, 0, w * 1.15, 0.36, 1], [x * 0.68, 0.84, 0, w * 1.5, 0.38, 0.9]], 0.3)
  }
  s.rings(17, '#a08872', [[0, 0.79, 0, 0.06, 0.03, 0.42], [0, 0.76, 0, 0.6, 0.26, 0.5], [0.05, 0.7, 0, 1.16, 0.34, 0.75], [0.05, 0.84, 0, 1.24, 0.38, 1], [0.08, 0.95, 0, 1.0, 0.34, 1.1]], 0.22)
  s.rings(15, '#7c8a48', [[0.06, 0.92, 0, 1.12, 0.37, 0.75], [0.1, 0.98, 0, 0.92, 0.31, 1], [0.12, 1.07, 0, 0.45, 0.14, 1.1]], 0.2)
  return s
}

function tuft(red: boolean) {
  const s = new Shape()
  for (let i = 0; i < (red ? 13 : 18); i++) {
    const a = i * 2.4,
      r = s.rand() * (red ? 0.14 : 0.48)
    s.blade(
      r * Math.cos(a),
      r * Math.sin(a),
      a,
      (0.12 + s.rand() * 0.29) * (red ? 1.55 : 1),
      red ? 0.095 : 0.023,
      red ? (i % 2 ? '#a44327' : '#cc6033') : ['#697e2b', '#819634', '#b6ad49'][i % 3],
    )
  }
  return s
}

export const styles = {
  crown: () => tree(false, false),
  pine: () => tree(true, false),
  distant: () => tree(false, true),
  spruce: () => tree(true, true),
  rock: boulder,
  cliff,
  arch,
  fall,
  grass: () => tuft(false),
  red: () => tuft(true),
}
