import type { Scene } from '@babylonjs/core/scene'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'

// 0.9.7-A (D-72): procedural surface textures for the PBR kit. The bytes are built here, so Node tests can read them.
export type Family = 'orange' | 'graphite' | 'steel' | 'petrol' | 'ceramic' | 'board' | 'cyan' | 'hot' | 'rubber' | 'concrete' | 'glass' | 'enamel' | 'bare'
type Pattern = 'worn' | 'paint' | 'brushed' | 'mottle' | 'trace' | 'grain'
// Start values, tuned by eye with npm run review. cyan and hot keep their emissive colour in pbr.ts.
export const families: Record<Family, { pattern: Pattern; roughness: number; metallic: number; bump: number }> = {
  orange: { pattern: 'paint', roughness: 0.55, metallic: 0, bump: 1 },
  graphite: { pattern: 'paint', roughness: 0.6, metallic: 0.1, bump: 1 },
  steel: { pattern: 'brushed', roughness: 0.35, metallic: 0.85, bump: 1.5 },
  petrol: { pattern: 'paint', roughness: 0.5, metallic: 0, bump: 1 },
  ceramic: { pattern: 'mottle', roughness: 0.7, metallic: 0, bump: 1 },
  board: { pattern: 'trace', roughness: 0.5, metallic: 0, bump: 2.5 },
  cyan: { pattern: 'grain', roughness: 0.4, metallic: 0, bump: 1 },
  hot: { pattern: 'grain', roughness: 0.4, metallic: 0, bump: 1 },
  // 0.9.7-B (D-72): added at the end so the seeds of the families above stay the same. Glass has no albedo grain (pbr.ts).
  rubber: { pattern: 'paint', roughness: 0.85, metallic: 0, bump: 1 },
  concrete: { pattern: 'grain', roughness: 0.9, metallic: 0, bump: 1 },
  glass: { pattern: 'grain', roughness: 0.1, metallic: 0, bump: 0 },
  // Design pilot: smooth painted and bare plate with scratches and rubbed spots.
  enamel: { pattern: 'worn', roughness: 0.46, metallic: 0.05, bump: 0.5 },
  bare: { pattern: 'worn', roughness: 0.34, metallic: 0.8, bump: 0.5 },
}
export const textureSize = 128
// Seeded generator (mulberry32): the same bytes on every run.
function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
// Tileable value noise: a lattice of cells x cells random values, smoothly blended and wrapped at the edge.
function noise(rand: () => number, cells: number) {
  const n = textureSize,
    lattice = Array.from({ length: cells * cells }, () => rand()),
    at = (i: number, j: number) => lattice[(j % cells) * cells + (i % cells)],
    out = new Float32Array(n * n)
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const fx = (x / n) * cells,
        fy = (y / n) * cells,
        x0 = Math.floor(fx),
        y0 = Math.floor(fy),
        sx = (fx - x0) ** 2 * (3 - 2 * (fx - x0)),
        sy = (fy - y0) ** 2 * (3 - 2 * (fy - y0)),
        top = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * sx,
        bottom = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * sx
      out[y * n + x] = top + (bottom - top) * sy
    }
  return out
}
// Height field per pattern; the order of draws is fixed so the bytes stay the same.
function height(rand: () => number, pattern: Pattern) {
  const n = textureSize,
    h = new Float32Array(n * n)
  if (pattern === 'paint') {
    const fine = noise(rand, 96),
      coarse = noise(rand, 12)
    for (let i = 0; i < n * n; i++) h[i] = 0.55 * fine[i] + 0.25 * coarse[i] + 0.2 * rand()
  } else if (pattern === 'brushed') {
    // Streaks run along U: one value per row.
    const rows = Array.from({ length: n }, () => rand())
    for (let i = 0; i < n * n; i++) h[i] = 0.75 * rows[Math.floor(i / n)] + 0.25 * rand()
  } else if (pattern === 'worn') {
    // Even plate with soft clouds of dirt, a few chips and fine scratches.
    const dirt = noise(rand, 5),
      stain = noise(rand, 17)
    for (let i = 0; i < n * n; i++) h[i] = 0.7 + 0.2 * (dirt[i] - 0.5) + 0.1 * (stain[i] - 0.5) + 0.02 * rand()
    const mark = (x: number, y: number, d: number) => {
      const i = ((Math.round(y) + n) % n) * n + ((Math.round(x) + n) % n)
      h[i] = Math.min(1, Math.max(0, h[i] + d))
    }
    for (let k = 0; k < 26; k++) {
      const x = rand() * n,
        y = rand() * n,
        a = (rand() - 0.5) * 0.9 + (rand() < 0.3 ? Math.PI / 2 : 0),
        len = 5 + rand() * 22,
        d = rand() < 0.5 ? 0.22 : -0.3
      for (let t = 0; t < len; t++) mark(x + Math.cos(a) * t, y + Math.sin(a) * t, d)
    }
    for (let k = 0; k < 9; k++) {
      const x = rand() * n,
        y = rand() * n
      for (let t = 0; t < 9; t++) mark(x + (rand() - 0.5) * 4, y + (rand() - 0.5) * 3, -0.38)
    }
  } else if (pattern === 'mottle') {
    const soft = noise(rand, 6),
      softer = noise(rand, 24)
    for (let i = 0; i < n * n; i++) h[i] = 0.7 * soft[i] + 0.3 * softer[i]
  } else if (pattern === 'trace') {
    // A faint grid of traces every 16 texels.
    const base = noise(rand, 32)
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const line = x % 16 === 0 || y % 16 === 0
        h[y * n + x] = 0.85 + 0.1 * (base[y * n + x] - 0.5) - (line ? 0.5 : 0)
      }
  } else {
    const coarse = noise(rand, 32)
    for (let i = 0; i < n * n; i++) h[i] = 0.6 * coarse[i] + 0.4 * rand()
  }
  // Stretch to 0..1 so each family uses the full range.
  const lo = Math.min(...h),
    hi = Math.max(...h)
  for (let i = 0; i < n * n; i++) h[i] = (h[i] - lo) / (hi - lo || 1)
  return h
}
const encode = (v: number) => Math.round((v * 0.5 + 0.5) * 255)
// Detail (albedo, near-white greys), normal (tangent space, +Y up in G) and ORM (R occlusion, G roughness, B metallic).
export function familyBytes(family: Family) {
  const cfg = families[family],
    n = textureSize,
    index = Object.keys(families).indexOf(family),
    h = height(mulberry32(101 + index), cfg.pattern),
    albedo = new Uint8Array(n * n * 4),
    normal = new Uint8Array(n * n * 4),
    orm = new Uint8Array(n * n * 4)
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = y * n + x,
        slopeX = h[y * n + ((x + 1) % n)] - h[y * n + ((x + n - 1) % n)],
        slopeY = h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x],
        nx = -slopeX * cfg.bump * 2,
        ny = -slopeY * cfg.bump * 2,
        len = Math.hypot(nx, ny, 1),
        o = i * 4
      const grey = Math.round((cfg.pattern === 'worn' ? 0.62 + 0.38 * h[i] : 0.82 + 0.18 * h[i]) * 255)
      albedo.set([grey, grey, grey, 255], o)
      normal.set([encode(nx / len), encode(ny / len), encode(1 / len), 255], o)
      const roughness = cfg.roughness + (h[i] * 2 - 1) * 0.08
      orm.set([255, Math.round(roughness * 255), Math.round(cfg.metallic * 255), 255], o)
    }
  return { albedo, normal, orm }
}
export type FamilyTextures = { detail: RawTexture; normal: RawTexture; orm: RawTexture }
const cache = new WeakMap<Scene, Partial<Record<Family, FamilyTextures>>>()
// One set per family and scene, repeating every 128 texels.
export function familyTextures(s: Scene, family: Family): FamilyTextures {
  const sets = cache.get(s) ?? {}
  cache.set(s, sets)
  if (!sets[family]) {
    const bytes = familyBytes(family)
    const make = (data: Uint8Array) => {
      const t = RawTexture.CreateRGBATexture(data, textureSize, textureSize, s, true, false, Texture.TRILINEAR_SAMPLINGMODE)
      t.wrapU = Texture.WRAP_ADDRESSMODE
      t.wrapV = Texture.WRAP_ADDRESSMODE
      return t
    }
    sets[family] = { detail: make(bytes.albedo), normal: make(bytes.normal), orm: make(bytes.orm) }
  }
  return sets[family]
}
