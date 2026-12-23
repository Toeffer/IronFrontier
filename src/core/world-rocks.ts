// D-92: feste Felsen des Generators 'world' ab Version 2. Eine Quelle für Bauregel, Laufsperre, Erkundungsfahrt, Karte
// und Darstellung. Welten der Version 1 haben keine festen Felsen: ihre Spielstände können dort Gebäude tragen.
import { regionsFor } from '../data/regions'
import { biomeGround, HOME_STAND_OFFSETS } from './world-biome'
import { FIELD_SIZE, oilFields, oreFields } from './world-deposits'
import { basinLevel, heightAt, heightVertex, isFordCell, isWaterCell, lakeCentre, lakeLevel, RIVER_HALF, riverCenter, reservedAreas, sample, SHORE_WIDTH, SLOPE_LIMIT, valueNoise, worldBuildable, worldSpawnCell } from './world-terrain'
import { inBounds, type WorldSpec } from './world-spec'

/** Ab dieser Generatorversion sind Felsen fest. */
export const SOLID_ROCKS = 2
/** Ab dieser Generatorversion fällt am See ein Wasserfall (D-93). */
export const WATERFALL = 3
/** Massive eines Tafelbergs in Einheiten seiner Breite: Mitte x, z, Halbachsen x, z, Höhenanteil (auch für das Mesh). */
export const CLIFF_PARTS = [
  [0, 0, 0.78, 0.6, 1],
  [0.62, 0.22, 0.52, 0.46, 0.74],
  [-0.6, -0.2, 0.5, 0.42, 0.58],
] as const
/** Pfeiler eines Felsbogens: Mitte x, Halbachse x. */
export const ARCH_PIERS = [
  [-0.95, 0.42],
  [0.98, 0.36],
] as const
/** Massive der Wasserfallwand, Aufbau wie CLIFF_PARTS: zwei Flanken, die Rinne, drei Vorsprünge zur Landseite. Das Wasser fällt nach -z. */
export const FALL_PARTS = [
  [-1.1, 0.06, 0.8, 0.62, 1],
  [1.04, 0.12, 0.72, 0.58, 0.86],
  [0, 0.44, 0.78, 0.6, 0.94],
  [-1.5, 0.52, 0.42, 0.36, 0.62],
  [-0.45, 0.95, 0.5, 0.34, 0.74],
  [0.62, 0.72, 0.46, 0.4, 0.55],
] as const
/** So weit liegt der Schuttfuß dieser Wand hinter dem Fels, damit er nicht vor dem Wasser liegt. */
export const FALL_SCREE = 0.38
export type Rock = { kind: 'cliff' | 'arch' | 'fall'; x: number; y: number; z: number; w: number; h: number; angle: number }

const PURPOSE = 144,
  STEP = 4, // Zellen zwischen zwei möglichen Felsen
  RIDGE = 0.95, // Rücken ab diesem Wert tragen Fels
  START_FREE = 61, // m um die Startzelle ohne Fels
  CLEAR = 3, // Zellen Abstand zu Erz und Öl
  REACH = 1.45, // größte Ausdehnung in Einheiten der Breite
  BUCKET = 16, // Zellen je Suchfeld
  FALL_WIDTH = 17, // m, Maßeinheit der Wasserfallwand; über alles rund 65 m breit
  FALL_HEIGHT = 34,
  FALL_SHORE = 47 // m von der Seemitte zur Wand: die Flanken stehen im Flachwasser

type Ellipse = [x: number, z: number, a: number, b: number]
// Grundriss auf Bodenhöhe: Körper (Laufsperre) etwas innerhalb des Schuttfußes, Bauplatz ganz außerhalb.
const grow = (parts: typeof CLIFF_PARTS | typeof FALL_PARTS, k: number) => parts.map(([x, z, a, b]): Ellipse => [x, z, a * k, b * k])
const fallAt = (k: number) => [...grow(FALL_PARTS, k), ...grow(FALL_PARTS, k * 0.95).map(([x, z, a, b]): Ellipse => [x, z + FALL_SCREE, a, b]).slice(0, 3)]
const BODY = { cliff: grow(CLIFF_PARTS, 1.3), fall: fallAt(1.25), arch: ARCH_PIERS.map(([x, w]): Ellipse => [x, 0, w * 1.6, 0.64]) },
  SITE = { cliff: grow(CLIFF_PARTS, 1.45), fall: fallAt(1.4), arch: [[0, 0, 1.9, 0.9]] as Ellipse[] },
  EXTENT = { cliff: REACH, fall: 2.25, arch: 1.9 }

function inside(r: Rock, shapes: Ellipse[], x: number, z: number, pad: number) {
  const c = Math.cos(r.angle),
    s = Math.sin(r.angle),
    dx = x - r.x,
    dz = z - r.z,
    u = dx * c - dz * s,
    v = dx * s + dz * c
  return shapes.some(([ex, ez, a, b]) => ((u - ex * r.w) / (a * r.w + pad)) ** 2 + ((v - ez * r.w) / (b * r.w + pad)) ** 2 < 1)
}

// Zellen, die der Fels berührt (Ecken, Kantenmitten und Mitte der Zelle).
function cellsOf(spec: WorldSpec, r: Rock): number[] {
  const cm = spec.cellMeters,
    shapes = SITE[r.kind],
    reach = EXTENT[r.kind] * r.w,
    out: number[] = []
  for (let cz = Math.floor((r.z - reach) / cm); cz <= (r.z + reach) / cm; cz++)
    for (let cx = Math.floor((r.x - reach) / cm); cx <= (r.x + reach) / cm; cx++) {
      if (!inBounds(spec, cx, cz)) continue
      let hit = false
      for (let i = 0; i < 9 && !hit; i++) hit = inside(r, shapes, (cx + (i % 3) / 2) * cm, (cz + Math.floor(i / 3) / 2) * cm, 0)
      if (hit) out.push(cz * spec.width + cx)
    }
  return out
}

// D-93: die Wasserfallwand am Seeufer. Bevorzugt wird die Seite gegenüber dem Start, damit das Wasser zu ihm hin fällt.
// Vorkommen, Start, Ankünfte, Flusstal und Furt bleiben frei; passt keine Seite, hat die Welt keinen Wasserfall.
function waterfall(spec: WorldSpec, kept: (k: number) => boolean): { rock: Rock; cells: number[] } | null {
  const { width, depth, cellMeters: cm } = spec,
    lake = lakeCentre(spec),
    spawn = worldSpawnCell(spec),
    home = { x: (spawn.x + 0.5) * cm, z: (spawn.z + 0.5) * cm },
    away = Math.atan2(lake.x - home.x, lake.z - home.z),
    far = EXTENT.fall * FALL_WIDTH
  for (let i = 0; i < 24; i++) {
    const angle = away + Math.ceil(i / 2) * (i % 2 ? 1 : -1) * (Math.PI / 12),
      x = lake.x + Math.sin(angle) * FALL_SHORE,
      z = lake.z + Math.cos(angle) * FALL_SHORE,
      rock: Rock = { kind: 'fall', x, y: lakeLevel(spec), z, w: FALL_WIDTH, h: FALL_HEIGHT, angle }
    if (Math.min(x, z, width * cm - x, depth * cm - z) < far || Math.hypot(x - home.x, z - home.z) < START_FREE + far) continue
    if (reservedAreas(spec).some((r) => Math.hypot(x - r.x, z - r.z) < 20 + far)) continue
    const cells = cellsOf(spec, rock)
    if (!cells.some((k) => kept(k) || Math.abs((Math.floor(k / width) + 0.5) * cm - riverCenter(spec, ((k % width) + 0.5) * cm)) < RIVER_HALF + SHORE_WIDTH))
      return { rock, cells }
  }
  return null
}

type Book = { list: Rock[]; solid: Uint8Array; buckets: Map<number, Rock[]> }
const books = new WeakMap<WorldSpec, Book>()

function build(spec: WorldSpec): Book {
  const { width, depth, cellMeters: cm, seed } = spec,
    spawn = worldSpawnCell(spec),
    size = width * depth,
    // Zellen ohne Fels: Erz und Öl mit Abstand, dazu der Start-Hain.
    keep = new Uint8Array(size),
    goals: number[][] = []
  for (const [dx, dz] of HOME_STAND_OFFSETS) if (inBounds(spec, spawn.x + dx, spawn.z + dz)) keep[(spawn.z + dz) * width + spawn.x + dx] = 1
  for (const f of [...oreFields(spec), ...oilFields(spec)]) {
    // Zellen am Rand des Felds: von hier geht der Weg los.
    const edge: number[] = []
    for (let z = f.z - 1; z <= f.z + FIELD_SIZE; z++)
      for (let x = f.x - 1; x <= f.x + FIELD_SIZE; x++)
        if ((z < f.z || z >= f.z + FIELD_SIZE || x < f.x || x >= f.x + FIELD_SIZE) && inBounds(spec, x, z)) edge.push(z * width + x)
    goals.push(edge)
    for (let z = Math.max(0, f.z - CLEAR); z < Math.min(depth, f.z + FIELD_SIZE + CLEAR); z++)
      keep.fill(1, z * width + Math.max(0, f.x - CLEAR), z * width + Math.min(width, f.x + FIELD_SIZE + CLEAR))
  }
  for (const { arrival: a } of Object.values(regionsFor(spec))) if (inBounds(spec, a.x, a.z)) goals.push([a.z * width + a.x])

  let placed: { rock: Rock; cells: number[] }[] = []
  const fall = spec.generatorVersion >= WATERFALL && waterfall(spec, (k) => keep[k] === 1)
  if (fall) {
    placed.push(fall)
    for (const k of fall.cells) keep[k] = 1 // Kein anderer Fels ragt in die Wand.
  }
  for (let cz = STEP / 2; cz < depth; cz += STEP)
    for (let cx = STEP / 2; cx < width; cx += STEP) {
      const pick = (n: number) => sample(seed, PURPOSE, cx, cz, n)
      if (pick(0) > 0.5) continue
      const x = (cx + pick(5) * STEP) * cm,
        z = (cz + pick(6) * STEP) * cm,
        ridge = valueNoise(spec, 142, x, z, 43) + heightAt(spec, x, z) * 0.12 + 0.18
      if (ridge <= RIDGE) continue
      const w = 9 + pick(1) * 8,
        kind = pick(4) < 0.07 ? 'arch' : 'cliff',
        far = EXTENT[kind] * w
      if (Math.hypot(x - (spawn.x + 0.5) * cm, z - (spawn.z + 0.5) * cm) < START_FREE + far) continue
      if (reservedAreas(spec).some((r) => Math.hypot(x - r.x, z - r.z) < 20 + far)) continue
      const feet = [[0, 0], [far, 0], [-far, 0], [0, far], [0, -far]].map(([dx, dz]) => heightAt(spec, x + dx * 0.7, z + dz * 0.7)),
        rock: Rock = {
          kind, x, z, w,
          // Tiefster Punkt unter dem Fuß: am Hang schwebt kein Fels.
          y: Math.min(...feet),
          h: 9 + Math.min(1, (ridge - 0.47) * 1.5) * (18 + pick(2) * 16),
          angle: pick(3) * 6.28,
        },
        cells = cellsOf(spec, rock)
      if (cells.some((k) => keep[k] || basinLevel(spec, ((k % width) + 0.5) * cm, (Math.floor(k / width) + 0.5) * cm) !== null)) continue
      placed.push({ rock, cells })
    }

  // Gelände, auf dem ein Fahrweg liegen kann: bebaubar, höchstens SLOPE_LIMIT steil, trocken oder Furt, kein Vorkommen.
  const solid = new Uint8Array(size),
    memo = new Int8Array(size)
  for (const f of [...oreFields(spec), ...oilFields(spec)])
    for (let i = 0; i < FIELD_SIZE ** 2; i++) memo[(f.z + Math.floor(i / FIELD_SIZE)) * width + f.x + (i % FIELD_SIZE)] = -1
  const corner = new Float64Array((width + 1) * (depth + 1)).fill(NaN),
    height = (x: number, z: number) => {
      const k = z * (width + 1) + x
      if (Number.isNaN(corner[k])) corner[k] = heightVertex(spec, x, z)
      return corner[k]
    }
  const road = (k: number) => {
    if (!memo[k]) {
      const x = k % width,
        z = Math.floor(k / width),
        a = height(x, z), b = height(x + 1, z), c = height(x, z + 1), d = height(x + 1, z + 1)
      memo[k] =
        worldBuildable(spec, x, z) &&
        Math.max(a, b, c, d) - Math.min(a, b, c, d) <= SLOPE_LIMIT &&
        (!isWaterCell(spec, x, z) || isFordCell(spec, x, z))
          ? 1
          : -1
    }
    return memo[k] > 0
  }
  for (const p of placed) for (const k of p.cells) solid[k] = 1
  // Jedes Erz- und Ölfeld und jede Ankunft bleibt per Fahrweg erreichbar. Eine Suche vom Start aus zählt nur Felszellen
  // als Schritt; Felsen auf dem Weg zu einem Ziel entfallen.
  const parent = new Int32Array(size),
    from = spawn.z * width + spawn.x,
    done = new Uint8Array(size)
  parent[from] = from + 1
  for (let level = [from]; level.length; ) {
    const later: number[] = []
    for (let i = 0; i < level.length; i++) {
      const k = level[i],
        x = k % width
      if (done[k]) continue
      done[k] = 1
      for (const n of [x ? k - 1 : -1, x < width - 1 ? k + 1 : -1, k - width, k + width]) {
        if (n < 0 || n >= size || done[n] || (parent[n] && solid[n]) || !road(n)) continue
        parent[n] = k + 1
        ;(solid[n] ? later : level).push(n)
      }
    }
    level = later
  }
  const path = new Set<number>()
  for (const goal of goals) {
    let k = goal.find((c) => done[c] && !solid[c]) ?? goal.find((c) => done[c]) ?? from
    for (; k !== from && !path.has(k); k = parent[k] - 1) path.add(k)
  }
  placed = placed.filter((p) => !p.cells.some((k) => path.has(k)))
  solid.fill(0)
  for (const p of placed) for (const k of p.cells) solid[k] = 1

  const buckets = new Map<number, Rock[]>()
  for (const { rock, cells } of placed)
    for (const b of new Set(cells.map((k) => bucketOf(k % width, Math.floor(k / width))))) buckets.set(b, [...(buckets.get(b) ?? []), rock])
  return { list: placed.map((p) => p.rock), solid, buckets }
}
const bucketOf = (cx: number, cz: number) => Math.floor(cz / BUCKET) * 4096 + Math.floor(cx / BUCKET)

function bookOf(spec: WorldSpec): Book | null {
  if (spec.generator !== 'world' || spec.generatorVersion < SOLID_ROCKS) return null
  let book = books.get(spec)
  if (!book) books.set(spec, (book = build(spec)))
  return book
}

/** Alle festen Felsen einer Welt in fester Reihenfolge; leer für Version 1, Bestandskarte und Testgitter. */
export function rocksOf(spec: WorldSpec): readonly Rock[] {
  return bookOf(spec)?.list ?? []
}
/** Felszelle: nicht bebaubar und nicht befahrbar. */
export function rockCell(spec: WorldSpec, cx: number, cz: number): boolean {
  return inBounds(spec, cx, cz) && bookOf(spec)?.solid[cz * spec.width + cx] === 1
}
/** Steht ein Körper mit diesem Radius (m) am Punkt (m) im Fels? Unter einem Felsbogen bleibt der Durchgang frei. */
export function rockAt(spec: WorldSpec, x: number, z: number, radius = 0.32): boolean {
  const cx = Math.floor(x / spec.cellMeters),
    cz = Math.floor(z / spec.cellMeters)
  if (!rockCell(spec, cx, cz)) return false
  return (bookOf(spec)!.buckets.get(bucketOf(cx, cz)) ?? []).some((r) => inside(r, BODY[r.kind], x, z, radius))
}

/** Bodenfarbe mit Fels: in der weiten Draufsicht bleiben gesperrte Flächen erkennbar. */
export function groundColour(spec: WorldSpec, x: number, z: number): [number, number, number] {
  return rockCell(spec, Math.floor(x / spec.cellMeters), Math.floor(z / spec.cellMeters)) ? [0.5, 0.44, 0.36] : biomeGround(spec, x, z)
}
