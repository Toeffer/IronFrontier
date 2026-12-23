import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { SubMesh } from '@babylonjs/core/Meshes/subMesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { MultiMaterial } from '@babylonjs/core/Materials/multiMaterial'
import type { Material } from '@babylonjs/core/Materials/material'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import type { Scene } from '@babylonjs/core/scene'
import { pbrMaterial } from './pbr'

// Building kit of the design pilot: worn, chamfered plate work after the reference pictures. Coordinates are those
// of the factory templates (metres around the footprint centre, y up, front = +z). A whole model is one mesh with at
// most five materials; colours sit in the vertices. far = true leaves the small parts out (distant model).
export type V = [number, number, number]
const paints = {
  graphite: '#5f5a55',
  dark: '#2c2b2b',
  plate: '#827c74',
  orange: '#dc8324',
  yellow: '#d9a62c',
  light: '#b9b3a6',
  concrete: '#8d8a83',
  brick: '#6e3b26',
  board: '#2e7d4f',
  leaf: '#6f9a3c',
  soil: '#4a3728',
  petrol: '#3c6668',
  steel: '#a8a299',
  chrome: '#c3c6c8',
  copper: '#c0713a',
  cyan: '#53cfd0',
  hot: '#ff9b42',
  glass: '#6fa7b8',
} as const
export type Paint = keyof typeof paints
const surfaces = ['paint', 'metal', 'cyan', 'hot', 'glass'] as const
type Surface = (typeof surfaces)[number]
const surfaceOf = (p: Paint): Surface =>
  p === 'cyan' || p === 'hot' || p === 'glass' ? p : p === 'steel' || p === 'chrome' || p === 'copper' ? 'metal' : 'paint'
const linear = Object.fromEntries(
  Object.entries(paints).map(([name, hex]) => {
    const c = Color3.FromHexString(hex).toLinearSpace()
    return [name, [c.r, c.g, c.b]]
  }),
) as Record<Paint, number[]>

export type PilotMaterials = Record<Surface, Material>
const cache = new WeakMap<Scene, PilotMaterials>()
// One set per scene, shared by buildings, vehicles and decor.
export function pilotMaterials(s: Scene): PilotMaterials {
  let set = cache.get(s)
  if (!set) cache.set(s, (set = createMaterials(s)))
  return set
}
function createMaterials(s: Scene): PilotMaterials {
  const glass = pbrMaterial(s, 'Pilot Glas', paints.glass, 'glass')
  glass.alpha = 0.55
  return {
    // White: the colour comes from the vertices.
    paint: pbrMaterial(s, 'Pilot Lack', '#ffffff', 'enamel'),
    metal: pbrMaterial(s, 'Pilot Metall', '#ffffff', 'bare'),
    cyan: pbrMaterial(s, 'Pilot Betriebslicht', paints.cyan, 'cyan', true),
    hot: pbrMaterial(s, 'Pilot Glut', paints.hot, 'hot', true),
    glass,
  }
}

const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = (a: V): V => {
  const n = Math.hypot(...a) || 1
  return [a[0] / n, a[1] / n, a[2] / n]
}
const mean = (points: V[]): V => {
  const c: V = [0, 0, 0]
  for (const p of points) for (let i = 0; i < 3; i++) c[i] += p[i] / points.length
  return c
}
// Rectangle with cut corners; even sides are the long faces, odd sides the chamfers.
function section(w: number, h: number, cut: number): [number, number][] {
  const x = w / 2,
    y = h / 2,
    c = Math.min(cut, x * 0.9, y * 0.9)
  if (!c) return [[-x, -y], [x, -y], [x, y], [-x, y]]
  return [[-x + c, -y], [x - c, -y], [x, -y + c], [x, y - c], [x - c, y], [-x + c, y], [-x, y - c], [-x, -y + c]]
}

export type Draw = (r: Rig, left: boolean, variant: string) => void

export class Rig {
  private readonly data = Object.fromEntries(
    surfaces.map((s) => [s, { p: [] as number[], n: [] as number[], c: [] as number[], u: [] as number[], i: [] as number[] }]),
  ) as Record<Surface, { p: number[]; n: number[]; c: number[]; u: number[]; i: number[] }>
  private o: V = [0, 0, 0]
  private cos = 1
  private sin = 0
  private mirror = 1
  private tone = 0
  // Foot of the status lamp column; the mount under it is part of the model.
  lampAt: V | null = null
  // Open tops of the exhaust stacks: smoke rises here while the building works.
  readonly stacks: V[] = []
  constructor(readonly far = false) {}

  get triangles() {
    return surfaces.reduce((n, s) => n + this.data[s].i.length / 3, 0)
  }
  private map([x, y, z]: V): V {
    const m = x * this.mirror
    return [this.o[0] + m * this.cos + z * this.sin, this.o[1] + y, this.o[2] - m * this.sin + z * this.cos]
  }
  // Draws `fn` around (x, y, z), turned by quarter turns: local +z then faces side 0 (+z), 1 (+x), 2 (-z) or 3 (-x).
  at(x: number, y: number, z: number, side: number, fn: () => void, mirror = 1) {
    const before = [this.o, this.cos, this.sin, this.mirror] as const,
      a = (side * Math.PI) / 2,
      c = Math.cos(a),
      s = Math.sin(a),
      sign = this.mirror
    this.o = this.map([x, y, z])
    // A mirrored parent turns the other way round.
    this.cos = before[1] * c - before[2] * s * sign
    this.sin = before[2] * c + before[1] * s * sign
    this.mirror = sign * mirror
    fn()
    ;[this.o, this.cos, this.sin, this.mirror] = before
  }
  // Both halves of a symmetric model.
  twice(fn: (side: number) => void) {
    for (const s of [1, -1]) this.at(0, 0, 0, 0, () => fn(s), s)
  }

  // Convex face; `inside` is any point behind it. normals: smooth shading of round parts.
  private face(points: V[], inside: V, paint: Paint, shade: number, normals?: V[]) {
    const p = points.map((q) => this.map(q)),
      d = this.data[surfaceOf(paint)]
    let n = unit(cross(sub(p[0], p[1]), sub(p[2], p[1])))
    const out = sub(mean(p), this.map(inside)),
      flip = n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0
    if (flip) n = [-n[0], -n[1], -n[2]]
    const start = d.p.length / 3,
      base = linear[paint],
      glow = paint === 'cyan' || paint === 'hot' || paint === 'glass',
      ax = Math.abs(n[0]),
      ay = Math.abs(n[1]),
      az = Math.abs(n[2]),
      zero = this.map([0, 0, 0])
    p.forEach((q, i) => {
      d.p.push(...q)
      if (normals) {
        const m = this.map(normals[i])
        d.n.push(...sub(m, zero))
      } else d.n.push(...n)
      // Contact shade near the ground and under overhangs, a slightly different tone per part.
      const k = glow ? 1 : shade * (1 + this.tone) * (0.6 + 0.4 * Math.min(1, q[1] / 1.1)) * (n[1] < -0.5 ? 0.6 : 1)
      if (glow) d.c.push(1, 1, 1, 1)
      else d.c.push(base[0] * k, base[1] * k, base[2] * k, 1)
      // One texture repeat per 2 m; streaks of brushed metal run level on walls.
      if (ay >= ax && ay >= az) d.u.push(q[0] / 2, q[2] / 2)
      else if (ax >= az) d.u.push(q[2] / 2, q[1] / 2)
      else d.u.push(q[0] / 2, q[1] / 2)
    })
    for (let i = 1; i < p.length - 1; i++) d.i.push(start, start + (flip ? i + 1 : i), start + (flip ? i : i + 1))
  }
  // Skin over closed convex sections of equal point count. worn: sides that show bright, rubbed edges.
  loft(rings: V[][], paint: Paint, { smooth = false, caps = 3, bands = [] as (Paint | undefined)[], worn = (_side: number, _band: number): boolean => false } = {}) {
    // Repeatable per part, not random per run.
    const seed = rings[0][0]
    this.tone = 0.13 * (Math.abs(Math.sin(seed[0] * 12.9 + seed[1] * 78.2 + seed[2] * 37.7) * 43758.5) % 1) - 0.065
    const count = rings[0].length,
      axis = rings.map(mean)
    for (let j = 0; j + 1 < rings.length; j++) {
      const inside = mean([axis[j], axis[j + 1]])
      for (let i = 0; i < count; i++) {
        const k = (i + 1) % count,
          quad = [rings[j][i], rings[j][k], rings[j + 1][k], rings[j + 1][i]]
        const normals = smooth
          ? [unit(sub(quad[0], axis[j])), unit(sub(quad[1], axis[j])), unit(sub(quad[2], axis[j + 1])), unit(sub(quad[3], axis[j + 1]))]
          : undefined
        this.face(quad, inside, bands[j] ?? paint, worn(i, j) ? 1.42 : 1, normals)
      }
    }
    const last = rings.length - 1
    if (caps & 1) this.face(rings[0], axis[last], bands[0] ?? paint, 1)
    if (caps & 2) this.face(rings[last], axis[0], bands[last - 1] ?? paint, 1)
    this.tone = 0
  }

  // Chamfered plate or casting, centred on (x, y, z).
  box(w: number, h: number, d: number, x: number, y: number, z: number, paint: Paint, cut = Math.min(0.07, Math.min(w, h, d) * 0.2)) {
    const ring = (c: number, inset: number, yy: number) =>
      section(w - 2 * inset, d - 2 * inset, c).map(([a, b]): V => [x + a, yy, z + b])
    const y0 = y - h / 2,
      y1 = y + h / 2
    if (this.far || cut < 0.012) return this.loft([ring(0, 0, y0), ring(0, 0, y1)], paint, { caps: y0 < 0.02 ? 2 : 3 })
    this.loft([ring(cut, cut * 0.7, y0), ring(cut, 0, y0 + cut * 0.7), ring(cut, 0, y1 - cut * 0.7), ring(cut, cut * 0.7, y1)], paint, {
      worn: (i, j) => j !== 1 || i % 2 === 1,
      caps: y0 < 0.02 ? 2 : 3,
    })
  }
  // Tapered casting on a vertical axis: [y, width, depth, chamfer, paint of the band above].
  taper(x: number, z: number, rows: [number, number, number, number, Paint?][], paint: Paint) {
    this.loft(
      rows.map(([y, w, d, c]) => section(w, d, Math.max(c, 0.01)).map(([a, b]): V => [x + a, y, z + b])),
      paint,
      { bands: rows.map((r) => r[4]), worn: (i) => i % 2 === 1, caps: rows[0][0] < 0.02 ? 2 : 3 },
    )
  }
  // Straight member between two points; w lies level, h upright.
  beam(a: V, b: V, w: number, h: number, paint: Paint, cut = Math.min(w, h) * 0.16) {
    const dir = unit(sub(b, a)),
      side = Math.abs(dir[1]) > 0.99 ? ([1, 0, 0] as V) : unit(cross([0, 1, 0], dir)),
      up = cross(dir, side),
      small = this.far || cut < 0.012
    const ring = (p: V) =>
      section(w, h, small ? 0 : cut).map(([u, v]): V => [p[0] + side[0] * u + up[0] * v, p[1] + side[1] * u + up[1] * v, p[2] + side[2] * u + up[2] * v])
    this.loft([ring(a), ring(b)], paint, { worn: (i) => !small && i % 2 === 1 })
  }
  // Round part between two points: rows of [position 0..1, radius, paint of the band after it].
  turn(a: V, b: V, rows: [number, number, Paint?][], paint: Paint, n = 12) {
    const sides = this.far ? Math.max(6, Math.round(n * 0.6)) : n,
      dir = unit(sub(b, a)),
      side = unit(cross(Math.abs(dir[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0], dir)),
      up = cross(dir, side),
      len = sub(b, a)
    // Steps and lids share one position: a hair of slope keeps their faces turned outwards.
    let before = -1
    const steps = rows.map(([t, r]) => [(before = t <= before ? before + 0.002 : t), r] as const)
    this.loft(
      steps.map(([t, r]) =>
        Array.from({ length: sides }, (_, i): V => {
          const q = (2 * Math.PI * i) / sides,
            u = Math.cos(q) * r,
            v = Math.sin(q) * r
          return [0, 1, 2].map((k) => a[k] + len[k] * t + side[k] * u + up[k] * v) as V
        }),
      ),
      paint,
      { smooth: true, bands: rows.map((r) => r[2]) },
    )
  }
  tube(a: V, b: V, r: number, paint: Paint, n = 10, r2 = r) {
    this.turn(a, b, [[0, r], [1, r2]], paint, n)
  }
  cyl(x: number, z: number, y0: number, y1: number, r: number, paint: Paint, r2 = r, n = 14) {
    this.tube([x, y0, z], [x, y1, z], r, paint, n, r2)
  }
  // Pipe through a list of points with collars at the bends.
  pipe(points: V[], r: number, paint: Paint = 'steel', collar: Paint = 'orange') {
    for (let i = 0; i + 1 < points.length; i++) this.tube(points[i], points[i + 1], r, paint, 8)
    for (const p of points.slice(1, -1)) this.box(r * 2.3, r * 2.3, r * 2.3, ...p, collar, r * 0.6)
  }

  // ---- wall parts: drawn in the wall's own space, x along the wall, +z out of it, centred on the origin

  strip(w: number, x = 0, y = 0, z = 0) {
    if (!this.far) this.box(w + 0.12, 0.17, 0.05, x, y, z + 0.02, 'dark')
    this.box(w, 0.07, 0.05, x, y, z + 0.045, 'cyan', 0)
  }
  louver(w: number, h: number, x = 0, y = 0, z = 0, fins = Math.max(3, Math.round(h / 0.13))) {
    this.box(w, h, 0.07, x, y, z + 0.02, 'steel', 0.02)
    this.box(w - 0.12, h - 0.12, 0.06, x, y, z + 0.035, 'dark', 0)
    if (this.far) return
    const step = (h - 0.14) / fins
    for (let i = 0; i < fins; i++)
      this.beam([x - w / 2 + 0.07, y - h / 2 + 0.07 + (i + 0.5) * step, z + 0.075], [x + w / 2 - 0.07, y - h / 2 + 0.07 + (i + 0.5) * step, z + 0.075], step * 0.5, 0.05, 'plate', 0)
  }
  // Roller shutter with a hazard edge.
  shutter(w: number, h: number, x = 0, y = 0, z = 0) {
    this.box(w, h, 0.06, x, y, z + 0.01, 'dark', 0)
    const n = this.far ? 1 : Math.max(3, Math.round(h / 0.19)),
      step = h / n
    for (let i = 0; i < n; i++) this.box(w - 0.06, step * 0.78, 0.07, x, y - h / 2 + (i + 0.5) * step, z + 0.035, 'plate', this.far ? 0 : 0.02)
  }
  hazard(w: number, h: number, x = 0, y = 0, z = 0) {
    this.box(w, h, 0.03, x, y, z + 0.01, 'dark', 0)
    if (this.far) return
    const n = Math.max(2, Math.round(w / (h * 1.15))),
      step = w / n,
      s = Math.min(step * 0.42, h * 0.5)
    for (let i = 0; i < n; i++) {
      const c = x - w / 2 + (i + 0.5) * step
      this.face(
        [[c - s, y - h / 2, z + 0.03], [c, y - h / 2, z + 0.03], [c + s, y + h / 2, z + 0.03], [c, y + h / 2, z + 0.03]],
        [c, y, z],
        'yellow',
        1,
      )
    }
  }
  // Bolted cover plate.
  hatch(w: number, h: number, x = 0, y = 0, z = 0, paint: Paint = 'plate') {
    this.box(w, h, 0.08, x, y, z + 0.02, paint, 0.03)
    if (this.far) return
    for (const a of [-1, 1]) for (const b of [-1, 1]) this.box(0.05, 0.05, 0.03, x + a * (w / 2 - 0.08), y + b * (h / 2 - 0.08), z + 0.07, 'steel', 0)
  }
  door(x = 0, y = 0, z = 0, h = 1.9) {
    this.box(1.02, h + 0.14, 0.12, x, y + h / 2 + 0.05, z + 0.02, 'steel', 0.05)
    this.box(0.8, h - 0.04, 0.1, x, y + h / 2, z + 0.06, 'graphite', 0.04)
    if (this.far) return
    this.strip(0.4, x, y + h - 0.2, z + 0.1)
    this.box(0.06, 0.2, 0.06, x + 0.28, y + h * 0.48, z + 0.13, 'yellow', 0)
  }
  window(w: number, h: number, x = 0, y = 0, z = 0) {
    this.box(w + 0.16, h + 0.16, 0.08, x, y, z, 'steel', 0.03)
    this.box(w, h, 0.05, x, y, z + 0.035, 'dark', 0)
    this.box(w, h, 0.02, x, y, z + 0.075, 'glass', 0)
  }
  ladder(h: number, x = 0, y = 0, z = 0) {
    if (this.far) return
    for (const s of [-0.2, 0.2]) this.beam([x + s, y, z + 0.12], [x + s, y + h, z + 0.12], 0.045, 0.045, 'yellow', 0)
    for (let q = 0.2; q < h; q += 0.3) this.beam([x - 0.2, y + q, z + 0.12], [x + 0.2, y + q, z + 0.12], 0.035, 0.035, 'yellow', 0)
  }
  // Walkway on brackets with a yellow guard rail; y is the walking surface.
  balcony(w: number, d: number, x = 0, y = 0, z = 0) {
    this.box(w, 0.13, d, x, y - 0.065, z + d / 2, 'graphite', 0.03)
    if (!this.far) {
      for (const s of [-1, 1]) this.beam([x + s * (w / 2 - 0.15), y - 0.55, z], [x + s * (w / 2 - 0.15), y - 0.12, z + d * 0.75], 0.09, 0.09, 'graphite', 0)
      this.at(x, y - 0.065, z + d, 0, () => this.strip(Math.min(0.6, w * 0.4)))
    }
    const e = 0.05
    this.rail([[x - w / 2 + e, y, z + 0.05], [x - w / 2 + e, y, z + d - e], [x + w / 2 - e, y, z + d - e], [x + w / 2 - e, y, z + 0.05]])
  }

  // Wall panels side by side, centred: S shutter, L louvre, H hatch, D door, W window, B window with walkway, . empty.
  flank(parts: string, len: number, y: number, h: number) {
    const step = len / parts.length
    ;[...parts].forEach((part, i) => {
      const x = -len / 2 + (i + 0.5) * step,
        w = step - 0.42
      if (part === 'S') {
        this.shutter(w, h, x, y)
        this.strip(Math.min(0.8, w * 0.5), x, y + h / 2 + 0.14)
      } else if (part === 'L') this.louver(w, h, x, y)
      else if (part === 'H') {
        this.hatch(w, h, x, y)
        this.hazard(w, 0.13, x, y - h / 2 - 0.12)
      } else if (part === 'D') this.door(x, 0.2)
      else if (part === 'W' || part === 'B') {
        this.window(w, h * 0.7, x, y)
        if (part === 'B') this.balcony(w + 0.25, 0.4, x, y - h * 0.5)
      }
    })
  }
  // Steel frame with crates: shelves for halls and stores.
  shelf(w: number, levels: number[], d = 0.6) {
    for (const x of [-w / 2, w / 2])
      for (const z of [-d / 2, d / 2]) this.beam([x, 0, z], [x, levels[levels.length - 1] + 0.75, z], 0.07, 0.07, 'orange', 0)
    levels.forEach((y, j) => {
      this.box(w, 0.06, d, 0, y, 0, 'steel', 0)
      const n = Math.max(1, Math.floor(w / 0.72))
      for (let i = 0; i < n; i++)
        if ((i * 7 + j * 3) % 5 !== 4) this.crate(-w / 2 + ((i + 0.5) * w) / n, y + 0.03, 0, 0.58, 0.46, d * 0.85, (i + j) % 3 ? 'plate' : 'light')
    })
  }
  // Robot on an orange foot, reaching `reach` m to local -z.
  robot(x: number, y: number, z: number, reach: number) {
    this.turn([x, y, z], [x, y + 0.45, z], [[0, 0.34, 'graphite'], [0.4, 0.34, 'orange'], [0.45, 0.26], [1, 0.22]], 'orange')
    this.beam([x, y + 0.35, z], [x, y + 1.35, z + 0.25], 0.24, 0.26, 'orange')
    this.beam([x, y + 1.3, z + 0.3], [x, y + 1.5, z - reach], 0.18, 0.2, 'orange')
    for (const p of [[x, y + 1.33, z + 0.25], [x, y + 1.48, z - reach]] as V[]) this.tube([p[0] - 0.16, p[1], p[2]], [p[0] + 0.16, p[1], p[2]], 0.15, 'graphite', 8)
    this.cyl(x, z - reach, y + 0.95, y + 1.45, 0.08, 'steel', 0.08, 8)
  }

  // ---- free-standing parts

  // Yellow guard rail, 0.95 m high, along a list of floor points.
  rail(points: V[], h = 0.95) {
    if (this.far) return
    for (let i = 0; i + 1 < points.length; i++) {
      const [a, b] = [points[i], points[i + 1]],
        len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
        n = Math.max(1, Math.round(len / 0.8))
      for (const k of [h, h * 0.52]) this.beam([a[0], a[1] + k, a[2]], [b[0], b[1] + k, b[2]], 0.045, 0.045, 'yellow', 0)
      for (let j = i ? 1 : 0; j <= n; j++) {
        const p = [0, 1, 2].map((q) => a[q] + ((b[q] - a[q]) * j) / n) as V
        this.beam(p, [p[0], p[1] + h, p[2]], 0.05, 0.05, 'yellow', 0)
      }
    }
  }
  // Load-spreading foot: sloped casting, orange collar, work light and hazard edge on the outer sides.
  foot(x: number, z: number, w = 0.95, h = 0.62) {
    this.taper(x, z, [
      [0, w, w, w * 0.12],
      [h * 0.18, w, w, w * 0.12],
      [h * 0.8, w * 0.68, w * 0.68, w * 0.1, 'orange'],
      [h, w * 0.66, w * 0.66, w * 0.1],
    ], 'graphite')
    if (this.far) return
    for (const side of [x > 0 ? 1 : 3, z > 0 ? 0 : 2])
      this.at(x, 0, z, side, () => this.beam([-w * 0.16, h * 0.42, w * 0.44], [w * 0.16, h * 0.42, w * 0.44], 0.05, 0.075, 'cyan', 0))
  }
  // Base plate over the footprint of `cells` cells with feet on its corners.
  pad(cells: number, feet = true) {
    const e = cells * 2 - 0.12
    this.box(2 * e, 0.16, 2 * e, 0, 0.08, 0, 'dark', 0.05)
    if (!this.far)
      for (const side of [0, 1, 2, 3])
        this.at(0, 0, 0, side, () => {
          for (const s of [-1, 1]) this.at(s * (e - 0.75), 0.165, e - 0.2, 0, () => this.box(1.1, 0.02, 0.16, 0, 0, 0, 'yellow', 0))
        })
    if (feet) for (const x of [-1, 1]) for (const z of [-1, 1]) this.foot(x * (e - 0.45), z * (e - 0.45), 0.9 + cells * 0.06)
  }
  // Portal frame in the local x-y plane: outer width and height, member size t, depth d, corner cut c.
  arch(w: number, h: number, t: number, d: number, paint: Paint = 'orange', c = Math.min(w, h) * 0.24, y0 = 0) {
    const line = (inset: number): [number, number][] => {
      const x = w / 2 - inset,
        y = y0 + h - inset,
        k = c - inset * 0.55
      return [[-x, y0], [-x, y - k], [-x + k, y], [x - k, y], [x, y - k], [x, y0]]
    }
    const outer = line(0),
      inner = line(t)
    const ring = (i: number): V[] => [
      [...outer[i], d / 2],
      [...inner[i], d / 2],
      [...inner[i], -d / 2],
      [...outer[i], -d / 2],
    ]
    for (let i = 0; i < 5; i++) this.loft([ring(i), ring(i + 1)], paint, { caps: i === 0 ? 1 : i === 4 ? 2 : 0 })
    if (this.far) return
    // Rubbed front edge and bolts at the joints.
    for (let i = 1; i < 5; i++) this.box(0.07, 0.07, 0.04, (outer[i][0] + inner[i][0]) / 2, (outer[i][1] + inner[i][1]) / 2, d / 2 + 0.01, 'steel', 0)
  }
  // Hall along local z: cut roof edges, orange slopes, ribs around the body. y0 is its floor.
  hall(w: number, d: number, h: number, { y0 = 0.16, cut = Math.min(w, h) * 0.26, ribs = Math.max(2, Math.round(d / 1.7) + 1), body = 'graphite' as Paint, slope = 'orange' as Paint, roof = 'graphite' as Paint, rib = 'orange' as Paint } = {}) {
    const x = w / 2,
      y = y0 + h
    const ring = (z: number): V[] => [
      [-x, y0, z],
      [-x, y - cut, z],
      [-x + cut, y, z],
      [x - cut, y, z],
      [x, y - cut, z],
      [x, y0, z],
    ]
    const paintOf = (i: number) => (i === 1 || i === 3 ? slope : i === 2 ? roof : body)
    const a = ring(-d / 2),
      b = ring(d / 2),
      c = mean([...a, ...b])
    for (let i = 0; i < 5; i++) this.face([a[i], a[i + 1], b[i + 1], b[i]], c, paintOf(i), 1)
    this.face(a, c, body, 0.95)
    this.face(b, c, body, 0.95)
    this.box(w + 0.16, 0.36, d + 0.16, 0, y0 + 0.18, 0, 'graphite', 0.1)
    for (let i = 0; i < ribs; i++) {
      const z = -d / 2 + (d * i) / (ribs - 1),
        end = i === 0 || i === ribs - 1
      this.at(0, 0, z * (end ? 1 - 0.1 / d : 1), 0, () => this.arch(w + 0.2, h + 0.1, 0.24, end ? 0.3 : 0.22, end ? rib : 'graphite', cut + 0.05, y0))
    }
    // Seams between the slope plates.
    if (!this.far)
      for (let i = 0; i + 1 < ribs; i++)
        for (const s of [-1, 1]) {
          const z = -d / 2 + (d * (i + 0.5)) / (ribs - 1),
            half = d / (ribs - 1) / 2 - 0.24
          if (half < 0.2) continue
          const p = (t: number, q: number): V => [s * (x - cut * t + 0.02), y - cut * (1 - t) + 0.02, z + q]
          this.beam(p(0.25, -half), p(0.25, half), 0.05, 0.05, 'dark', 0)
          for (const t of [0.5, 0.64, 0.78]) this.beam(p(t, -half * 0.75), p(t, half * 0.75), 0.07, 0.07, 'dark', 0)
        }
  }
  // Exhaust stack with rings and a light band.
  stack(x: number, z: number, y0: number, y1: number, r: number) {
    const h = y1 - y0
    this.stacks.push(this.map([x, y1, z]))
    this.turn([x, y0, z], [x, y1, z], [
      [0, r * 1.35, 'graphite'], [0.08, r * 1.35, 'graphite'], [0.12, r, 'steel'], [0.4, r, 'orange'], [0.405, r * 1.14, 'orange'], [0.47, r * 1.14, 'orange'],
      [0.475, r, 'steel'], [1 - 0.42 / h, r, 'cyan'], [1 - 0.34 / h, r, 'graphite'], [1 - 0.33 / h, r * 1.22, 'graphite'], [1, r * 1.22, 'dark'], [1, r * 0.95],
    ], 'steel')
  }
  // Upright pressure bottle with an orange band.
  bottle(x: number, z: number, y0: number, h: number, r: number) {
    this.turn([x, y0, z], [x, y0 + h, z], [
      [0, r * 0.8, 'graphite'], [0.08, r, 'steel'], [0.34, r, 'orange'], [0.5, r, 'steel'], [0.78, r, 'steel'], [0.9, r * 0.62, 'graphite'], [0.92, r * 0.3, 'graphite'], [1, r * 0.26],
    ], 'steel', 10)
  }
  antenna(x: number, z: number, y: number, h: number) {
    if (this.far) return
    this.turn([x, y, z], [x, y + h, z], [[0, 0.075], [0.3, 0.075], [0.31, 0.045], [0.84, 0.035, 'orange'], [0.85, 0.06, 'orange'], [1, 0.055]], 'dark', 6)
  }
  // Roof unit with louvres and a light.
  vent(x: number, y: number, z: number, w: number, d: number, h: number, paint: Paint = 'graphite') {
    this.taper(x, z, [
      [y, w, d, 0.06],
      [y + h * 0.6, w, d, 0.06, paint === 'graphite' ? 'orange' : 'graphite'],
      [y + h * 0.68, w, d, 0.06],
      [y + h, w * 0.74, d * 0.74, 0.06],
    ], paint)
    if (this.far) return
    this.at(x, y + h * 0.32, z + d / 2, 0, () => this.louver(w * 0.7, h * 0.42))
    this.at(x + w / 2, y + h * 0.32, z, 1, () => this.strip(d * 0.5))
    this.at(x - w / 2, y + h * 0.32, z, 3, () => this.strip(d * 0.5))
  }
  crate(x: number, y: number, z: number, w = 0.8, h = 0.55, d = 0.65, paint: Paint = 'plate') {
    this.box(w, h, d, x, y + h / 2, z, paint, 0.06)
    if (this.far) return
    for (const s of [-1, 1]) this.box(0.09, h + 0.03, d + 0.03, x + s * w * 0.32, y + h / 2, z, 'graphite', 0.015)
    this.box(w * 0.3, 0.06, d + 0.03, x, y + h * 0.62, z, 'cyan', 0)
  }
  // Belt mouth on a footprint edge (local z = 0 is the edge): bed at belt height, orange portal, dark throat, arrows.
  // tail: length of the feeder casing between the mouth and the machine.
  port(x: number, z: number, side: number, io: 'in' | 'out', portal = true, tail = 0) {
    this.at(x, 0, z, side, () => {
      if (tail) this.at(0, 0, -0.8 - tail / 2, 0, () => this.box(1.76, 1.5, tail, 0, 0.85, 0, 'graphite', 0.16))
      this.box(1.42, 0.3, 0.9, 0, 0.46, -0.5, 'dark', 0)
      for (const s of [-0.77, 0.77]) this.box(0.13, 0.42, 0.9, s, 0.56, -0.5, 'graphite', 0.03)
      if (portal) {
        this.at(0, 0, -0.62, 0, () => this.arch(1.98, 1.78, 0.2, 0.34, 'orange', 0.42))
        this.box(1.6, 1.5, 0.05, 0, 0.8, -0.86, 'dark', 0)
        this.strip(0.7, 0, 1.68, -0.47)
      }
      if (this.far) return
      for (const s of [-1, 1]) {
        const tip = io === 'out' ? -0.12 : -0.42
        this.beam([0, 0.625, tip], [s * 0.32, 0.625, io === 'out' ? tip - 0.3 : tip + 0.3], 0.1, 0.02, 'yellow', 0)
        this.at(s * 0.835, 0.56, -0.28, s > 0 ? 1 : 3, () => this.hazard(0.42, 0.2))
      }
    })
  }
  // Fluid flange on a footprint edge, axis at 0.9 m; the pipe reaches `depth` into the model.
  flange(x: number, z: number, side: number, depth = 1.2) {
    this.at(x, 0.9, z, side, () => {
      this.turn([0, 0, -depth], [0, 0, -0.03], [
        [0, 0.33], [0.3, 0.33, 'orange'], [0.3, 0.42, 'orange'], [0.42, 0.42, 'orange'], [0.42, 0.33], [0.86, 0.33, 'petrol'], [0.86, 0.49, 'petrol'], [1, 0.49],
      ], 'steel')
      if (!this.far) this.box(0.5, 0.62, 0.22, 0, -0.55, -0.45, 'graphite')
    })
  }
  // Status lamp mount; the lamp column (animated.ts) stands on its top at y.
  lamp(x: number, y: number, z: number, h = 0.2) {
    this.lampAt = this.map([x, y, z])
    this.box(0.36, h, 0.36, x, y - h / 2, z, 'graphite', 0.05)
  }

  build(s: Scene, name: string, m: PilotMaterials) {
    const mesh = new Mesh(name, s),
      out = new VertexData(),
      p: number[] = [],
      n: number[] = [],
      c: number[] = [],
      u: number[] = [],
      indices: number[] = [],
      spans: [Surface, number, number, number, number][] = []
    for (const key of surfaces) {
      const d = this.data[key]
      if (!d.i.length) continue
      const at = p.length / 3
      spans.push([key, at, d.p.length / 3, indices.length, d.i.length])
      for (const v of d.p) p.push(v)
      for (const v of d.n) n.push(v)
      for (const v of d.c) c.push(v)
      for (const v of d.u) u.push(v)
      for (const v of d.i) indices.push(v + at)
    }
    Object.assign(out, { positions: p, normals: n, colors: c, uvs: u, indices })
    out.applyToMesh(mesh)
    mesh.subMeshes = []
    const multi = new MultiMaterial(name, s)
    for (const [key, vs, vc, is, ic] of spans) {
      new SubMesh(multi.subMaterials.length, vs, vc, is, ic, mesh)
      multi.subMaterials.push(m[key])
    }
    mesh.material = multi
    mesh.isVisible = false
    mesh.isPickable = false
    mesh.receiveShadows = true
    return mesh
  }
}
