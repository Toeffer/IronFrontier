import { rockCell, rockyGround } from '../core/world-rocks'
import { buildable, CELL, DEPTH, fluidAt, ground, onPass, ore, random, SEED, station, vertexHeight, WIDTH } from '../core/terrain'
import { stationCell } from '../core/terrain-access'
import { LEGACY_WORLD } from '../core/world-spec'
import { BIOME_PURPOSE, biomeAtCell, type Biome } from '../core/world-biome'
import { isWaterCell, reservedAreas, RESERVED_FLAT, sample } from '../core/world-terrain'
import type { WorldSpec } from '../core/world-spec'
import { ore as cellOre } from '../core/terrain-access'
import { standAt } from '../simulation/fieldwork'

// K5 (D-69): concept-style nature. Every draw comes from a stream of its own (SEED + 30), so the classic streams of
// landscape.ts and props() keep their draws. Entries use the batch layout [x, y, z, w, h, d, rotation].
const tile = (v: number) => Math.floor(v / CELL)

// Vegetation keeps MARGIN metres from the edge of every blocked cell and pass, plus its own radius (D-71).
const MARGIN = 1.5

function blockedTile(tx: number, tz: number) {
  return Boolean(buildable(tx, tz) || ore(tx, tz) || fluidAt(tx, tz) || (Math.abs(tx - station.x) <= 2 && Math.abs(tz - station.z) <= 2))
}

// False when a blocked cell or a pass lies closer than reach. Cells are checked exactly by their edges; passes are
// strips in metres, so they are sampled every 0.25 m (shortcut: a pass edge may come up to 0.25 m closer than reach).
function clear(x: number, z: number, reach: number) {
  const tx = tile(x),
    tz = tile(z),
    n = Math.ceil(reach / CELL)
  for (let i = tx - n; i <= tx + n; i++)
    for (let j = tz - n; j <= tz + n; j++) {
      if (!blockedTile(i, j)) continue
      const dx = Math.max(i * CELL - x, 0, x - (i + 1) * CELL),
        dz = Math.max(j * CELL - z, 0, z - (j + 1) * CELL)
      if (Math.hypot(dx, dz) < reach) return false
    }
  if (Math.abs(x - 256) > 28 + reach && Math.abs(z - 256) > 28 + reach) return true
  for (let dx = -reach; dx <= reach; dx += 0.25)
    for (let dz = -reach; dz <= reach; dz += 0.25) if (dx * dx + dz * dz < reach * reach && onPass(x + dx, z + dz)) return false
  return true
}

// Vegetation stands on free ground only: no buildable tile, no pass, no deposit, not in the station yard, and a third
// of the density on tiles beside buildable land. Reach is the margin plus the instance's own radius.
function free(x: number, z: number, rand: () => number, reach: number) {
  const tx = tile(x),
    tz = tile(z)
  if (blockedTile(tx, tz) || onPass(x, z)) return false
  if (!clear(x, z, reach)) return false
  for (let dx = -1; dx <= 1; dx++)
    for (let dz = -1; dz <= 1; dz++) if (buildable(tx + dx, tz + dz)) return rand() < 0.33
  return true
}

// Grass tufts, fern clumps and low shrubs; the sphere meshes take the diameter as width.
export function undergrowth() {
  const rand = random(SEED + 30),
    tufts: number[][] = [],
    ferns: number[][] = [],
    shrubs: number[][] = []
  for (let i = 0; i < 2400; i++) {
    const x = rand() * WIDTH * CELL,
      z = rand() * DEPTH * CELL,
      k = rand(),
      kind = rand()
    const radius = kind < 0.6 ? (0.5 + k * 0.4) / 2 : kind < 0.85 ? (1 + k * 0.8) / 2 : (1.2 + k) / 2
    if (!free(x, z, rand, MARGIN + radius)) continue
    const y = ground(x, z),
      r = k * 7
    if (kind < 0.6) tufts.push([x, y + 0.14, z, 0.5 + k * 0.4, 0.5 + k * 0.5, 0.5 + k * 0.4, r])
    else if (kind < 0.85) ferns.push([x, y + 0.1, z, 1 + k * 0.8, 0.45 + k * 0.2, 1 + k * 0.8, r])
    else shrubs.push([x, y + 0.35 * (0.9 + k), z, 1.2 + k, 0.9 + k * 0.4, 1.2 + k, r])
  }
  return { tufts, ferns, shrubs }
}

// 0.9.7-B (D-72): the field workshop decor stands on the cell east of the supply station, between station and spawn.
// Every cell around the spawn is buildable, so game.ts hides the decor while a building occupies this cell.
// The spot is the bench centre; bench, kiln and mound stay inside the cell (x +0.3..3.0 m, z +0.65..2.55 m).
// V0.10 H02: the tile follows the station of the loaded world; a world without one shows no workshop.
export function workshopTile(spec: WorldSpec = LEGACY_WORLD) {
  const site = stationCell(spec)
  return site && { x: site.x + 1, z: site.z }
}

function nearWater(x: number, z: number) {
  const tx = tile(x),
    tz = tile(z)
  for (let dx = -4; dx <= 4; dx++)
    for (let dz = -4; dz <= 4; dz++) if (fluidAt(tx + dx, tz + dz) === 'water') return true
  return false
}

// The same prop position as before (k is its size, r its angle). Cones: compact fir (stacked tiers) or highland conifer
// (narrower, four tiers and a spire) on high ground. Spheres: riverside broadleaf round crown, only beside water.
export function conceptTree(x: number, z: number, k: number, r: number) {
  const y = ground(x, z),
    cones: number[][] = [],
    spheres: number[][] = []
  if (nearWater(x, z)) {
    spheres.push(
      [x, y + 3.6 * k, z, 2.8 * k, 2.4 * k, 2.8 * k, r],
      [x + 0.9 * k, y + 4.4 * k, z - 0.6 * k, 1.9 * k, 1.7 * k, 1.9 * k, r + 1],
    )
    return { cones, spheres }
  }
  // Tiers as [centre height, diameter, height] in units of the prop size.
  const tiers =
    y > 6
      ? [
          [2.2, 2.2, 2.2],
          [3.3, 1.9, 2],
          [4.3, 1.5, 1.8],
          [5.2, 1.1, 1.5],
          [6.3, 0.5, 2],
        ]
      : [
          [2.6, 3, 2.8],
          [3.9, 2.3, 2.4],
          [5, 1.5, 2],
        ]
  tiers.forEach(([c, w, h], i) => cones.push([x, y + c * k, z, w * k, h * k, w * k, r + i * 0.4]))
  return { cones, spheres }
}

// Ground colour for concept style: yellow-green valley floor, grey rock where the rim rises or steepens (06_landschaft.jpg).
export function conceptGround(x: number, z: number, v: number) {
  const h = vertexHeight(x, z),
    slope =
      Math.abs(vertexHeight(x + 4, z) - vertexHeight(x - 4, z)) + Math.abs(vertexHeight(x, z + 4) - vertexHeight(x, z - 4)),
    rock = Math.max(Math.min(1, Math.max(0, (h - 2) / 5)), Math.min(1, Math.max(0, (slope - 1.5) / 2.5))),
    green = [0.58, 0.66, 0.33],
    grey = [0.54, 0.52, 0.47]
  return green.map((g, i) => g + (grey[i] - g) * rock + v)
}

// Extra firs and broadleaves on the free rim (05_natur.jpg: forested rims). A stream of its own; props() keeps its trees.
export function extraTrees() {
  const rand = random(SEED + 31),
    trees: { x: number; z: number; k: number; r: number }[] = []
  for (let i = 0; i < 900; i++) {
    const x = rand() * WIDTH * CELL,
      z = rand() * DEPTH * CELL,
      k = 0.65 + rand() * 1.25,
      r = rand() * 6.28
    const edge = Math.min(x, z, WIDTH * CELL - x, DEPTH * CELL - z)
    if (edge < 24 && free(x, z, rand, MARGIN + 1.5 * k)) trees.push({ x, z, k, r })
  }
  return trees
}

// ---------------------------------------------------------------------------
// V0.10 E01: Vegetation des neuen Geländes (Generator 'world') aus dem Biom (E00) — dieselbe Quelle wie Niederwald
// (fieldwork) und Startversorgung (world-deposits). Wald trägt dicht, Grasland und Küste verstreut, Gebirge vor allem
// Nadelbäume, Wüste fast nichts. Jeder Baum kommt aus sample(seed, BIOME_PURPOSE.tree, Zelle, Kanal): reine Funktion,
// keine Zufallsfolge, dieselbe Zelle liefert immer denselben Baum. Wasser und reservierte Start-/Ankunftsflächen
// bleiben frei.
// ---------------------------------------------------------------------------
export const BIOME_TREES: Record<Biome, { density: number; fir: number }> = {
  grassland: { density: 0.06, fir: 0.2 },
  forest: { density: 0.2, fir: 0.45 },
  mountains: { density: 0.05, fir: 0.85 },
  desert: { density: 0.015, fir: 0.1 },
  coast: { density: 0.07, fir: 0.15 },
}
export type WorldTree = { x: number; z: number; cx: number; cz: number; k: number; r: number; fir: boolean }
function reservedSpot(spec: WorldSpec, x: number, z: number): boolean {
  return reservedAreas(spec).some((r) => Math.hypot(x - r.x, z - r.z) < RESERVED_FLAT + 4)
}
/**
 * Bäume eines Zellrechtecks (z. B. eines Abschnitts) nach Biom. Wasser, reservierte Flächen, Erzfelder und
 * Niederwald-Standorte bleiben frei (Paketprüfung E: kein Baum verdeckt einen nutzbaren Standort).
 */
export function biomeTrees(spec: WorldSpec, rect: { x0: number; z0: number; x1: number; z1: number }): WorldTree[] {
  const cm = spec.cellMeters,
    out: WorldTree[] = []
  for (let cz = rect.z0; cz <= rect.z1; cz++)
    for (let cx = rect.x0; cx <= rect.x1; cx++) {
      const rule = BIOME_TREES[biomeAtCell(spec, cx, cz)]
      if (sample(spec.seed, BIOME_PURPOSE.tree, cx, cz, 2) >= rule.density) continue
      const x = (cx + 0.15 + sample(spec.seed, BIOME_PURPOSE.tree, cx, cz, 3) * 0.7) * cm,
        z = (cz + 0.15 + sample(spec.seed, BIOME_PURPOSE.tree, cx, cz, 4) * 0.7) * cm
      if (isWaterCell(spec, cx, cz) || reservedSpot(spec, x, z) || cellOre(spec, cx, cz) || standAt(cx, cz, spec) >= 0 || rockCell(spec, cx, cz) || rockyGround(spec, cx, cz) > 0.5) continue
      out.push({
        x,
        z,
        cx,
        cz,
        k: 0.6 + sample(spec.seed, BIOME_PURPOSE.tree, cx, cz, 5) * 1.1,
        r: sample(spec.seed, BIOME_PURPOSE.tree, cx, cz, 6) * 6.28,
        fir: sample(spec.seed, BIOME_PURPOSE.tree, cx, cz, 7) < rule.fir,
      })
    }
  return out
}
