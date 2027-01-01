// Ground of the round planets on the factory grid (K2, D-114). The numbers come from the design lab, packed by
// scripts/planet-ground.mjs; radius, size and kinds of land stand in the file, never in the code.
// Whoever starts the game reads the file and registers it before the first planet world is built.
import { atlasPlace, atlasSpot, directionOf, distance, FACES, onFace, scaleAt, spotOf } from './sphere'
import type { WorldSpec } from './world-spec'

export const NO_WATER = -32768
type Head = {
  /** Saves name it as their generator version: another ground is another version. */
  version: number
  planet: number
  /** metres */
  radius: number
  /** cells of one tile of the atlas; the map has 3 × 2 of them */
  side: number
  spawn: { x: number; z: number }
  biomes: string[]
  grounds: string[]
  lab: string
}
export type PlanetGround = Head & {
  /** centimetres at the corners of the cells, (3 · side + 1) a row */
  heights: Int16Array
  /** surface of the water in centimetres for every cell, or NO_WATER */
  water: Int16Array
  biome: Uint8Array
  ground: Uint8Array
}

/** One line of JSON, then heights (differences along a row, they pack far better), water, biome and ground. */
export function packGround({ heights, water, biome, ground, ...head }: PlanetGround): Uint8Array {
  const row = 3 * head.side + 1,
    steps = heights.map((h, i) => (i % row ? h - heights[i - 1] : h)),
    line = new TextEncoder().encode(JSON.stringify(head) + '\n'),
    parts = [line, ...[steps, water, biome, ground].map((a) => new Uint8Array(a.buffer, a.byteOffset, a.byteLength))],
    out = new Uint8Array(parts.reduce((n, a) => n + a.length, 0))
  let at = 0
  for (const a of parts) {
    out.set(a, at)
    at += a.length
  }
  return out
}

export function unpackGround(bytes: Uint8Array): PlanetGround {
  const end = bytes.indexOf(10),
    head = JSON.parse(new TextDecoder().decode(bytes.subarray(0, end))) as Head,
    row = 3 * head.side + 1,
    corners = row * (2 * head.side + 1),
    cells = 6 * head.side * head.side
  let at = end + 1
  // A copy, because two-byte numbers must start at an even place.
  const take = (length: number) => bytes.slice(at, (at += length)).buffer
  const heights = new Int16Array(take(corners * 2)),
    water = new Int16Array(take(cells * 2)),
    biome = new Uint8Array(take(cells)),
    ground = new Uint8Array(take(cells))
  if (at !== bytes.length) throw Error('Planetendaten: falsche Länge')
  for (let i = 0; i < corners; i++) if (i % row) heights[i] += heights[i - 1]
  return { ...head, heights, water, biome, ground }
}

const known = new Map<number, PlanetGround>()
export const registerPlanet = (g: PlanetGround) => void known.set(g.version, g)
/** Seeds of Planet 2 that have been checked (tests/unit/planet-world.test.ts); they decide where the deposits lie. */
export const planetSeeds: readonly number[] = [1, 2, 3, 4]
export const planetVersions = () => [...known.keys()]

/** Ground of a planet world. Throws if its data has not been read. */
export function groundOf(spec: WorldSpec | number): PlanetGround {
  const version = typeof spec === 'number' ? spec : spec.generatorVersion,
    g = known.get(version)
  if (!g) throw Error('Planetendaten fehlen: Version ' + version)
  return g
}
/** What the picture needs to bend a world, or null for a flat one. */
export function sphereOf(spec: WorldSpec): { radius: number; side: number } | null {
  if (spec.generator !== 'planet') return null
  const { radius, side } = groundOf(spec)
  return { radius, side: side * spec.cellMeters }
}

export const planetSpawn = (spec: WorldSpec) => groundOf(spec).spawn
export const planetHeight = (spec: WorldSpec, ix: number, iz: number) => {
  const g = groundOf(spec)
  return (g.heights[iz * (3 * g.side + 1) + ix] ?? 0) / 100
}
/**
 * Ground between the corners as a smooth surface, place in cells, height in metres. Along every edge it stays between its
 * two corners: a level cell is level all over, and two cells meet without a gap. The picture is drawn from the same sum.
 */
export function planetGround(g: PlanetGround, x: number, z: number): number {
  const row = 3 * g.side + 1,
    rows = 2 * g.side + 1,
    i = Math.min(row - 2, Math.max(0, Math.floor(x))),
    j = Math.min(rows - 2, Math.max(0, Math.floor(z))),
    u = x - i,
    v = z - j,
    west = i ? 1 : 0,
    east = i < row - 2 ? 2 : 1,
    h = g.heights
  const curve = (a: number, b: number, c: number, d: number, t: number) => {
    const y = b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
    return b < c ? Math.min(c, Math.max(b, y)) : Math.min(b, Math.max(c, y))
  }
  const along = (k: number) => {
    const o = Math.min(rows - 1, Math.max(0, k)) * row + i
    return curve(h[o - west], h[o], h[o + 1], h[o + east], u)
  }
  return curve(along(j - 1), along(j), along(j + 1), along(j + 2), v) / 100
}
/** Cell on its own chart and not closer than two cells to a seam, where the cells of two charts do not meet. */
export function planetCell(spec: WorldSpec, x: number, z: number): boolean {
  const g = groundOf(spec),
    cm = spec.cellMeters,
    at = atlasSpot(g.side * cm, (x + 0.5) * cm, (z + 0.5) * cm)
  return at !== null && onFace(g.radius, at.x, at.z, 2 * cm)
}
const cellIndex = (g: PlanetGround, x: number, z: number) => (x >= 0 && z >= 0 && x < 3 * g.side && z < 2 * g.side ? z * 3 * g.side + x : -1)
/** Surface of the water on this cell in metres, or null on dry land. */
export function planetWater(spec: WorldSpec, x: number, z: number): number | null {
  const g = groundOf(spec),
    level = g.water[cellIndex(g, x, z)] ?? NO_WATER
  return level === NO_WATER ? null : level / 100
}
/** Kind of land and of soil of a cell, in the words of the design lab. */
export const planetLand = (spec: WorldSpec, x: number, z: number) => {
  const g = groundOf(spec)
  return g.biomes[g.biome[cellIndex(g, x, z)]] ?? ''
}
export const planetSoil = (spec: WorldSpec, x: number, z: number) => {
  const g = groundOf(spec)
  return g.grounds[g.ground[cellIndex(g, x, z)]] ?? ''
}

/** A place as one chart of the world sees it, in atlas metres, and the part of the atlas this chart fills. */
export type ChartView = { x: number; z: number; x0: number; z0: number; x1: number; z1: number }
/**
 * Everything within reach of a place, seam or not: for every chart that holds some of it the same place in the metres of
 * that chart. On a flat map that is the place and the whole map.
 */
export function chartsNear(spec: WorldSpec, x: number, z: number, reach: number): ChartView[] {
  const planet = sphereOf(spec),
    at = planet && atlasSpot(planet.side, x, z)
  if (!planet || !at) return [{ x, z, x0: 0, z0: 0, x1: spec.width * spec.cellMeters, z1: spec.depth * spec.cellMeters }]
  const d = directionOf(planet.radius, at.face, at.x, at.z),
    half = planet.side / 2
  return FACES.flatMap((_, face) => {
    const spot = face === at.face ? at : spotOf(planet.radius, d, face)
    if (!(Math.max(Math.abs(spot.x), Math.abs(spot.z)) < half + reach)) return []
    const middle = atlasPlace(planet.side, { face, x: 0, z: 0 })
    return [{ x: middle.x + spot.x, z: middle.z + spot.z, x0: middle.x - half, z0: middle.z - half, x1: middle.x + half, z1: middle.z + half }]
  })
}
/** The way from one place to another in metres along x and z of the first one; on a planet the short way over the seams. */
export function wayTo(spec: WorldSpec, from: { x: number; z: number }, to: { x: number; z: number }): { dx: number; dz: number } {
  const dx = to.x - from.x,
    dz = to.z - from.z,
    planet = sphereOf(spec),
    a = planet && atlasSpot(planet.side, from.x, from.z),
    b = planet && atlasSpot(planet.side, to.x, to.z)
  if (!planet || !a || !b || a.face === b.face) return { dx, dz }
  const R = planet.radius,
    there = directionOf(R, b.face, b.x, b.z),
    image = spotOf(R, there, a.face),
    ix = image.x - a.x,
    iz = image.z - a.z,
    length = (2 * distance(R, directionOf(R, a.face, a.x, a.z), there)) / (scaleAt(R, a.x, a.z) + scaleAt(R, b.x, b.z)),
    share = length / Math.hypot(ix, iz)
  return Number.isFinite(share) && share > 0 ? { dx: ix * share, dz: iz * share } : { dx: length, dz: 0 }
}
