import type { Scene } from '@babylonjs/core/scene'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { CELL, DEPTH, deposits, fluidDeposits, random, SEED, vertexHeight, WIDTH } from '../core/terrain'
import { catalog, kindMeta, type Item, type Kind } from '../data/catalog'
import type { WorldSpec } from '../core/world-spec'

// 0.9.7-C1 (D-72): concept ground colour. One map covers the whole world (WIDTH*CELL by DEPTH*CELL metres) and blends
// grass, dry earth and rock by height and slope, with organic noise. The solid deposits are painted in as patches.
// Baked on the CPU and deterministic; the classic style keeps its vertex colours.
export const MAP_SIZE = 1024
const NX = WIDTH + 1,
  NZ = DEPTH + 1
const GRASS = [0.58, 0.66, 0.33],
  EARTH = [0.55, 0.47, 0.33],
  ROCK = [0.54, 0.52, 0.47]

// Patch colours of the solid deposits in concept style (classic 'Flöz' colours, K5 changes included).
export const depositPatch: Partial<Record<Item, string>> = {
  iron_ore: '#857e79',
  copper_ore: '#b77141',
  coal: '#34322f',
  limestone: '#cfc8b4',
  sulfur: '#c8ad35',
  salt: '#ece9df',
  quartz: '#9fb9c8',
  rare_earth_ore: '#7d6f86',
  bauxite: '#8a4f32',
  lithium_ore: '#7f9a6e',
  uranium_ore: '#4f6b2a',
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const ss = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}

// Two octaves of value noise, about 6 m and 1.5 m, from a stream of its own (rand is untouched).
const COARSE = 6,
  FINE = 1.5,
  coarseN = Math.ceil((WIDTH * CELL) / COARSE) + 2,
  fineN = Math.ceil((WIDTH * CELL) / FINE) + 2
const noiseStream = random(SEED + 40)
const coarseLat = Float32Array.from({ length: coarseN * coarseN }, () => noiseStream() * 2 - 1)
const fineLat = Float32Array.from({ length: fineN * fineN }, () => noiseStream() * 2 - 1)
function valueNoise(lat: Float32Array, n: number, step: number, x: number, z: number) {
  const fx = Math.min(Math.max(x / step, 0), n - 1.001),
    fz = Math.min(Math.max(z / step, 0), n - 1.001),
    i = Math.floor(fx),
    j = Math.floor(fz),
    u = ss(0, 1, fx - i),
    v = ss(0, 1, fz - j)
  const a = lat[j * n + i],
    b = lat[j * n + i + 1],
    c = lat[(j + 1) * n + i],
    d = lat[(j + 1) * n + i + 1]
  const top = a + (b - a) * u,
    bottom = c + (d - c) * u
  return top + (bottom - top) * v
}
const coarseNoise = (x: number, z: number) => valueNoise(coarseLat, coarseN, COARSE, x, z)
const fineNoise = (x: number, z: number) => valueNoise(fineLat, fineN, FINE, x, z)

// Height and slope on the 4 m vertex grid, with the slope of conceptGround; the bake and groundColourAt interpolate it.
const gridH = new Float32Array(NX * NZ),
  gridS = new Float32Array(NX * NZ)
for (let z = 0; z < NZ; z++)
  for (let x = 0; x < NX; x++) {
    const px = x * CELL,
      pz = z * CELL
    gridH[z * NX + x] = vertexHeight(px, pz)
    gridS[z * NX + x] =
      Math.abs(vertexHeight(px + CELL, pz) - vertexHeight(px - CELL, pz)) +
      Math.abs(vertexHeight(px, pz + CELL) - vertexHeight(px, pz - CELL))
  }
function sampleGrid(grid: Float32Array, x: number, z: number) {
  const fx = Math.min(Math.max(x / CELL, 0), WIDTH),
    fz = Math.min(Math.max(z / CELL, 0), DEPTH),
    i = Math.min(Math.floor(fx), WIDTH - 1),
    j = Math.min(Math.floor(fz), DEPTH - 1),
    u = fx - i,
    v = fz - j
  const a = grid[j * NX + i],
    b = grid[j * NX + i + 1],
    c = grid[(j + 1) * NX + i],
    d = grid[(j + 1) * NX + i + 1]
  const top = a + (b - a) * u,
    bottom = c + (d - c) * u
  return top + (bottom - top) * v
}

// Grass, earth and rock by rock weight (height and slope, the bands of conceptGround), with the noise moving the edges.
// Steep texels get faint strata every 1.6 m. Writes the linear colour into out.
function baseColour(h: number, s: number, n6: number, n15: number, out: number[]) {
  const steep = ss(1.5, 4, s),
    rock = clamp01(Math.max(ss(2, 7, h), steep) + 0.25 * (0.7 * n6 + 0.3 * n15)),
    stripe = (Math.max(0, Math.cos((2 * Math.PI * h) / 1.6) - 0.5) * 2) * steep,
    earth = ss(0.2, 0.45, rock),
    rockMix = ss(0.5, 0.8, rock)
  for (let k = 0; k < 3; k++) {
    let c = GRASS[k] + 0.05 * n6
    c += (EARTH[k] - c) * earth
    c += (ROCK[k] - c) * rockMix
    out[k] = c - 0.04 * stripe
  }
}

// Deposit cells: the colour and the solid cell's rectangle. The weight is 1 inside, falling to 0 within 1.2 m outside.
const cells = deposits.flatMap((d) =>
  d.cells.map(([x, z]) => {
    const c = Color3.FromHexString(depositPatch[d.item]!)
    return { x, z, rgb: [c.r, c.g, c.b] }
  }),
)
function cellWeight(cell: { x: number; z: number }, x: number, z: number) {
  const x0 = cell.x * CELL,
    z0 = cell.z * CELL,
    dx = Math.max(x0 - x, 0, x - x0 - CELL),
    dz = Math.max(z0 - z, 0, z - z0 - CELL),
    d = Math.hypot(dx, dz)
  // The outline breaks up by up to 0.4 m. The noise fades in from the edge, so the cell centre stays solid.
  const e = d + 0.4 * coarseNoise(x, z) * Math.min(1, d / 0.6)
  return 1 - ss(0, 1.2, e)
}
// Blends a deposit patch into c with weight w; mottling of ±0.04 inside.
function mixDeposit(c: number[], w: number, rgb: number[], n15: number) {
  const mottle = 0.04 * n15 * w
  for (let k = 0; k < 3; k++) c[k] = c[k] * (1 - w) + rgb[k] * w + mottle
}

// 0.9.7-D (D-72): a fluid deposit is a wet pool inside its cells, with a shore band outside the edge up to 1.5 m.
const poolWet = Color3.FromHexString('#4a4536'),
  POOL_WET = [poolWet.r, poolWet.g, poolWet.b]
const pools = fluidDeposits.flatMap((d) => {
  const c = Color3.FromHexString(d.fluid === 'water' ? '#9a8a68' : '#3b3328')
  return d.cells.map(([x, z]) => ({ x, z, shore: [c.r, c.g, c.b] }))
})
// The [wet, shore] weights of a pool cell at (x, z). The shore follows the solids' noisy outline.
function poolWeights(p: { x: number; z: number }, x: number, z: number) {
  const x0 = p.x * CELL,
    z0 = p.z * CELL,
    dx = Math.max(x0 - x, 0, x - x0 - CELL),
    dz = Math.max(z0 - z, 0, z - z0 - CELL),
    d = Math.hypot(dx, dz)
  const e = d + 0.4 * coarseNoise(x, z) * Math.min(1, d / 0.6)
  const edge = ss(0, 0.15, e)
  return [1 - edge, edge * (1 - ss(1, 1.5, e))]
}
function mixPool(c: number[], wet: number, shore: number, shoreRgb: number[]) {
  for (let k = 0; k < 3; k++) c[k] = c[k] * (1 - wet - shore) + POOL_WET[k] * wet + shoreRgb[k] * shore
}

// The colour at a world point (x, z) in metres, linear 0..1. The bake uses the same bands and blend.
export function groundColourAt(x: number, z: number): number[] {
  const out = [0, 0, 0],
    n6 = coarseNoise(x, z),
    n15 = fineNoise(x, z)
  baseColour(sampleGrid(gridH, x, z), sampleGrid(gridS, x, z), n6, n15, out)
  let best = 0,
    bestRgb: number[] = []
  for (const cell of cells) {
    const w = cellWeight(cell, x, z)
    if (w > best) {
      best = w
      bestRgb = cell.rgb
    }
  }
  if (best > 0) mixDeposit(out, best, bestRgb, n15)
  let poolS = 0,
    poolW = [0, 0],
    poolShore: number[] = []
  for (const p of pools) {
    const w = poolWeights(p, x, z)
    if (w[0] + w[1] > poolS) {
      poolS = w[0] + w[1]
      poolW = w
      poolShore = p.shore
    }
  }
  if (poolS > 0) mixPool(out, poolW[0], poolW[1], poolShore)
  return out
}

// Bakes the RGBA8 bytes of the map, row j = z, column i = x, texel centres at (i + 0.5) and (j + 0.5).
export function bakeGroundMap(): Uint8Array {
  const n = MAP_SIZE,
    px = (WIDTH * CELL) / n,
    pz = (DEPTH * CELL) / n
  // Each cell paints only the texels within its reach (1.2 m falloff plus up to 0.4 m of noise).
  const bestW = new Float32Array(n * n),
    bestCell: (number[] | undefined)[] = new Array(n * n)
  for (const cell of cells) {
    const i0 = Math.max(0, Math.floor((cell.x * CELL - 1.7) / px)),
      i1 = Math.min(n - 1, Math.ceil((cell.x * CELL + CELL + 1.7) / px)),
      j0 = Math.max(0, Math.floor((cell.z * CELL - 1.7) / pz)),
      j1 = Math.min(n - 1, Math.ceil((cell.z * CELL + CELL + 1.7) / pz))
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const k = j * n + i,
          w = cellWeight(cell, (i + 0.5) * px, (j + 0.5) * pz)
        if (w > bestW[k]) {
          bestW[k] = w
          bestCell[k] = cell.rgb
        }
      }
  }
  // Pools paint within 2 m of their cells, as the solids do within 1.7 m.
  const poolS = new Float32Array(n * n),
    poolCell: (typeof pools)[number][] = new Array(n * n)
  for (const p of pools) {
    const i0 = Math.max(0, Math.floor((p.x * CELL - 2) / px)),
      i1 = Math.min(n - 1, Math.ceil((p.x * CELL + CELL + 2) / px)),
      j0 = Math.max(0, Math.floor((p.z * CELL - 2) / pz)),
      j1 = Math.min(n - 1, Math.ceil((p.z * CELL + CELL + 2) / pz))
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const k = j * n + i,
          w = poolWeights(p, (i + 0.5) * px, (j + 0.5) * pz)
        if (w[0] + w[1] > poolS[k]) {
          poolS[k] = w[0] + w[1]
          poolCell[k] = p
        }
      }
  }
  const bytes = new Uint8Array(n * n * 4),
    out = [0, 0, 0]
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = j * n + i,
        x = (i + 0.5) * px,
        z = (j + 0.5) * pz
      const n6 = coarseNoise(x, z),
        n15 = fineNoise(x, z)
      baseColour(sampleGrid(gridH, x, z), sampleGrid(gridS, x, z), n6, n15, out)
      if (bestW[k] > 0) mixDeposit(out, bestW[k], bestCell[k]!, n15)
      if (poolS[k] > 0) {
        const w = poolWeights(poolCell[k]!, x, z)
        mixPool(out, w[0], w[1], poolCell[k]!.shore)
      }
      for (let c = 0; c < 3; c++) bytes[k * 4 + c] = Math.round(clamp01(out[c]) * 255)
      bytes[k * 4 + 3] = 255
    }
  return bytes
}

const mapCache = new Map<Scene, { texture: RawTexture; base: Uint8Array; out: Uint8Array<ArrayBuffer> }>()
// One map per scene, clamped at the world edge.
export function groundColourMap(s: Scene) {
  let map = mapCache.get(s)
  if (!map) {
    const base = bakeGroundMap(),
      texture = RawTexture.CreateRGBATexture(base, MAP_SIZE, MAP_SIZE, s, true, false, Texture.TRILINEAR_SAMPLINGMODE)
    texture.wrapU = Texture.CLAMP_ADDRESSMODE
    texture.wrapV = Texture.CLAMP_ADDRESSMODE
    mapCache.set(s, (map = { texture, base, out: new Uint8Array(base.length) }))
  }
  return map.texture
}

// V0.10 G01: Kartennebel der Draufsicht neuer Welten (Generator 'world') als RGBA-Bild, ein Texel je Zelle: entdeckte
// und beprobte Zellen sind durchsichtig, unbekannte liegen unter einem dunklen Schleier (G00). Bestandskarten sind
// vollständig entdeckt und zeichnen keinen Nebel; ihre Bodenkarte (bakeGroundMap oben) bleibt unverändert.
export const FOG_RGB = [20, 26, 29] as const
export const FOG_ALPHA = 235
export function fogBytes(spec: WorldSpec, exploration: { seen(x: number, z: number): boolean }): Uint8Array {
  const bytes = new Uint8Array(spec.width * spec.depth * 4)
  for (let z = 0; z < spec.depth; z++)
    for (let x = 0; x < spec.width; x++) {
      if (exploration.seen(x, z)) continue
      const k = (z * spec.width + x) * 4
      bytes[k] = FOG_RGB[0]
      bytes[k + 1] = FOG_RGB[1]
      bytes[k + 2] = FOG_RGB[2]
      bytes[k + 3] = FOG_ALPHA
    }
  return bytes
}

// V0.10 B03: gemeinsame Bodenressourcen (Farbkarte und Korn) leben bis zum letzten Nutzer. Jeder Abschnitt hält
// eine Lease; erst wenn die letzte freigegeben ist, werden die Texturen entsorgt und die nächste Lease backt neu
// (deterministisch, gleiche Bytes und damit gleiche Kantenwerte). Die Zähler stehen im Protokoll für Tests und B09.
export const groundResourceLog = { created: 0, disposed: 0 }
const leases = new Map<Scene, number>()
export type GroundResources = { map: RawTexture; grain: RawTexture }
export function acquireGroundResources(s: Scene): GroundResources {
  const n = leases.get(s) ?? 0
  if (n === 0) groundResourceLog.created++
  leases.set(s, n + 1)
  return { map: groundColourMap(s), grain: groundGrain(s) }
}
export function releaseGroundResources(s: Scene): boolean {
  const n = leases.get(s) ?? 0
  if (n <= 0) return false
  if (n > 1) {
    leases.set(s, n - 1)
    return false
  }
  leases.delete(s)
  const map = mapCache.get(s),
    grain = grainCache.get(s)
  if (map) {
    map.texture.dispose()
    mapCache.delete(s)
  }
  if (grain) {
    grain.dispose()
    grainCache.delete(s)
  }
  groundResourceLog.disposed++
  return true
}
export function groundResourceLeases(s: Scene): number {
  return leases.get(s) ?? 0
}

// D-79 C: worked ground. Machines, stores and plants stand on a gravel apron; roads and tracks wear a dirt verge.
// Pipes, poles, signals, the hand cart, the farm (its own field) and belts keep the ground as it is.
export type Worked = { x: number; z: number; size: number; verge: boolean }
const noApron = new Set<Kind>(['pipe', 'pipe_curve', 'pipe_riser', 'pipe_tee', 'valve', 'power_pole', 'signal_sensor', 'signal_controller', 'hand_cart', 'farm'])
const verges = new Set<Kind>(['road', 'rail_track', 'rail_signal', 'rail_crossing'])
const GRAVEL = [0.6, 0.58, 0.53],
  WORN = [0.52, 0.45, 0.33]
export function workedAreas(buildings: Iterable<{ kind: Kind; x: number; z: number; storey?: number }>): Worked[] {
  const out: Worked[] = []
  for (const b of buildings) {
    if (b.storey) continue
    const verge = verges.has(b.kind),
      category = kindMeta[b.kind].category
    if (verge || (!noApron.has(b.kind) && category !== 'Logistik' && category !== 'Bauwerk' && category !== 'Verkehr') || b.kind === 'rail_station')
      out.push({ x: b.x, z: b.z, size: catalog[b.kind].size, verge })
  }
  return out
}
// Paints the areas over a copy of the base map. The apron covers the footprint and fades over 1.8 m around it; a verge
// fades over 1.4 m outside its cell only. The edge is broken up by the fine noise.
export function paintWorked(base: Uint8Array, areas: readonly Worked[], out: Uint8Array<ArrayBuffer> = new Uint8Array(base.length), spec?: WorldSpec) {
  out.set(base)
  const n = MAP_SIZE,
    px = ((spec?.width ?? WIDTH) * CELL) / n,
    pz = ((spec?.depth ?? DEPTH) * CELL) / n
  for (const a of areas) {
    const reach = a.verge ? 1.4 : 1.8,
      x0 = a.x * CELL,
      x1 = (a.x + a.size) * CELL,
      z0 = a.z * CELL,
      z1 = (a.z + a.size) * CELL,
      colour = a.verge ? WORN : GRAVEL,
      i0 = Math.max(0, Math.floor((x0 - reach - 0.5) / px)),
      i1 = Math.min(n - 1, Math.ceil((x1 + reach + 0.5) / px)),
      j0 = Math.max(0, Math.floor((z0 - reach - 0.5) / pz)),
      j1 = Math.min(n - 1, Math.ceil((z1 + reach + 0.5) / pz))
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const x = (i + 0.5) * px,
          z = (j + 0.5) * pz,
          outside = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1))
        if (a.verge && outside === 0) continue
        const grain = spec ? (base[(j*n+i)*4] / 255 - 0.4) * 4 : fineNoise(x, z)
        const w = (a.verge ? 0.55 : 0.85) * (outside === 0 ? 1 : clamp01(1 - (outside + grain * 0.45) / reach))
        if (w <= 0) continue
        const k = (j * n + i) * 4
        const shade = spec ? 0.75 + 0.16 * grain - 0.22 * clamp01(1 - outside * 2) : 1
        for (let c = 0; c < 3; c++) out[k + c] = Math.round(out[k + c]! * (1 - w) + colour[c]! * 255 * w * shade)
      }
  }
  return out
}
// Repaints the scene's map; without a concept map (classic style) nothing happens.
export function updateWorkedGround(s: Scene, areas: readonly Worked[]) {
  const map = mapCache.get(s)
  if (!map) return false
  map.texture.update(paintWorked(map.base, areas, map.out))
  return true
}

// Fine grain in Babylon's detail layout: R diffuse offset around 0.5, G and A normal, B roughness. One repeat is 2 m.
const GRAIN = 128
function tileNoise(lat: number[], cells: number, x: number, y: number) {
  const fx = (x / GRAIN) * cells,
    fy = (y / GRAIN) * cells,
    i = Math.floor(fx),
    j = Math.floor(fy),
    u = ss(0, 1, fx - i),
    v = ss(0, 1, fy - j)
  const at = (a: number, b: number) => lat[(b % cells) * cells + (a % cells)]
  const top = at(i, j) + (at(i + 1, j) - at(i, j)) * u,
    bottom = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * u
  return top + (bottom - top) * v
}
function grainBytes() {
  const rand = random(SEED + 42),
    coarse = Array.from({ length: 8 * 8 }, () => rand()),
    fine = Array.from({ length: 32 * 32 }, () => rand()),
    h = new Float32Array(GRAIN * GRAIN),
    bytes = new Uint8Array(GRAIN * GRAIN * 4)
  for (let y = 0; y < GRAIN; y++) for (let x = 0; x < GRAIN; x++) h[y * GRAIN + x] = 0.65 * tileNoise(coarse, 8, x, y) + 0.35 * tileNoise(fine, 32, x, y)
  const at = (x: number, y: number) => h[((y + GRAIN) % GRAIN) * GRAIN + ((x + GRAIN) % GRAIN)],
    enc = (v: number) => Math.round((v * 0.5 + 0.5) * 255)
  for (let y = 0; y < GRAIN; y++)
    for (let x = 0; x < GRAIN; x++) {
      const nx = -(at(x + 1, y) - at(x - 1, y)) * 8,
        ny = -(at(x, y + 1) - at(x, y - 1)) * 8,
        len = Math.hypot(nx, ny, 1),
        o = (y * GRAIN + x) * 4,
        v = at(x, y)
      bytes.set([Math.round((0.5 + 0.12 * (v - 0.5)) * 255), enc(ny / len), Math.round((0.85 + 0.1 * (v - 0.5)) * 255), enc(nx / len)], o)
    }
  return bytes
}
const grainCache = new Map<Scene, RawTexture>()
export function groundGrain(s: Scene) {
  let t = grainCache.get(s)
  if (!t) {
    t = RawTexture.CreateRGBATexture(grainBytes(), GRAIN, GRAIN, s, true, false, Texture.TRILINEAR_SAMPLINGMODE)
    t.wrapU = Texture.WRAP_ADDRESSMODE
    t.wrapV = Texture.WRAP_ADDRESSMODE
    // The terrain UVs span the world once, so 192 repeats are one per 2 m.
    t.uScale = t.vScale = (WIDTH * CELL) / 2
    grainCache.set(s, t)
  }
  return t
}
