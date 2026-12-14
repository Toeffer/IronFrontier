import type { Item } from '../data/catalog'
import type { Fluid } from '../data/fluids'

export const SEED = 9146,
  WIDTH = 96,
  DEPTH = 96,
  CELL = 4
export const station = { x: 29, z: 31 }
export const spawn = { x: 126, y: 1.75, z: 126, yaw: -1.6, pitch: 0.06 }
export type Pose = typeof spawn
export function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
// Deposits are data (D-03). A deposit with since > version does not exist yet.
export const TERRAIN_VERSION = 6
export const deposits: { item: Item; since: number; cells: [number, number][] }[] = [
  { item: 'iron_ore', since: 1, cells: [[24, 30], [24, 31]] },
  { item: 'copper_ore', since: 1, cells: [[38, 30], [38, 31]] },
  { item: 'coal', since: 2, cells: [[20, 42], [21, 42]] },
  { item: 'limestone', since: 2, cells: [[40, 20], [41, 20]] },
  { item: 'coal', since: 2, cells: [[51, 12], [52, 12], [51, 13], [52, 13]] },
  { item: 'limestone', since: 2, cells: [[10, 47], [11, 47], [10, 48], [11, 48]] },
  { item: 'iron_ore', since: 2, cells: [[12, 13], [13, 13], [12, 14], [13, 14]] },
  { item: 'copper_ore', since: 2, cells: [[49, 47], [50, 47], [49, 48], [50, 48]] },
  { item: 'sulfur', since: 3, cells: [[76, 44], [77, 44]] },
  { item: 'sulfur', since: 3, cells: [[86, 30], [87, 30]] },
  { item: 'salt', since: 3, cells: [[74, 12], [75, 12]] },
  { item: 'salt', since: 3, cells: [[82, 38], [83, 38]] },
  { item: 'quartz', since: 4, cells: [[72, 52], [73, 52], [72, 53], [73, 53]] },
  { item: 'quartz', since: 4, cells: [[78, 15], [79, 15], [78, 16], [79, 16]] },
  { item: 'rare_earth_ore', since: 4, cells: [[82, 8], [83, 8]] },
  { item: 'rare_earth_ore', since: 4, cells: [[77, 54], [78, 54]] },
  // V0.7 (D-53): bauxite in the home region, lithium near the salt and uranium in the remote east corners.
  { item: 'bauxite', since: 5, cells: [[14, 28], [15, 28], [14, 29], [15, 29]] },
  { item: 'bauxite', since: 5, cells: [[33, 44], [34, 44], [33, 45], [34, 45]] },
  { item: 'lithium_ore', since: 5, cells: [[74, 14], [75, 14], [74, 15], [75, 15]] },
  { item: 'lithium_ore', since: 5, cells: [[76, 7], [77, 7], [76, 8], [77, 8]] },
  { item: 'uranium_ore', since: 5, cells: [[86, 52], [87, 52], [86, 53], [87, 53]] },
  { item: 'uranium_ore', since: 5, cells: [[72, 55], [73, 55], [72, 56], [73, 56]] },
  // V0.9 (D-62): the Nordregion has water, coal, iron and limestone, but no copper, salt, oil, quartz, bauxite, lithium or uranium.
  { item: 'coal', since: 6, cells: [[12, 80], [13, 80], [12, 81], [13, 81]] },
  { item: 'iron_ore', since: 6, cells: [[40, 74], [41, 74], [40, 75], [41, 75]] },
  { item: 'limestone', since: 6, cells: [[60, 82], [61, 82], [60, 83], [61, 83]] },
]
export const fluidDeposits: { fluid: Fluid; since: number; cells: [number, number][] }[] = [
  { fluid: 'water', since: 3, cells: [[73, 36], [74, 36], [75, 36], [73, 37], [74, 37], [75, 37]] },
  { fluid: 'water', since: 3, cells: [[85, 12], [86, 12], [85, 13], [86, 13]] },
  { fluid: 'crude_oil', since: 3, cells: [[79, 22], [80, 22], [79, 23], [80, 23]] },
  { fluid: 'crude_oil', since: 3, cells: [[83, 47], [84, 47], [83, 48], [84, 48]] },
  // V0.9 (D-62): north water, in the valley and not on the pass or the arrival cell.
  { fluid: 'water', since: 6, cells: [[20, 76], [21, 76], [22, 76], [20, 77], [21, 77], [22, 77]] },
  { fluid: 'water', since: 6, cells: [[70, 84], [71, 84], [70, 85], [71, 85]] },
]
const depositMaps = new Map<number, Map<string, Item>>()
export function ore(x: number, z: number, version = TERRAIN_VERSION): Item | null {
  let map = depositMaps.get(version)
  if (!map) {
    map = new Map()
    for (const d of deposits)
      if (d.since <= version) for (const [cx, cz] of d.cells) map.set(cx + ',' + cz, d.item)
    depositMaps.set(version, map)
  }
  return map.get(x + ',' + z) ?? null
}
const fluidMaps = new Map<number, Map<string, Fluid>>()
export function fluidAt(x: number, z: number, version = TERRAIN_VERSION): Fluid | null {
  let map = fluidMaps.get(version)
  if (!map) {
    map = new Map()
    for (const d of fluidDeposits)
      if (d.since <= version) for (const [cx, cz] of d.cells) map.set(cx + ',' + cz, d.fluid)
    fluidMaps.set(version, map)
  }
  return map.get(x + ',' + z) ?? null
}
// 0 inside the pass (z 110–142 m), 1 outside; the eastern ridge stands only where this is 1.
const pass = (z: number) => Math.min(1, Math.max(0, (Math.abs(z - 126) - 16) / 12))
export function buildable(x: number, z: number) {
  return (
    Number.isInteger(x) &&
    Number.isInteger(z) &&
    (
      (z >= 7 && z <= 56 && ((x >= 7 && x <= 56) || (x >= 71 && x <= 88) || (x >= 57 && x <= 70 && z >= 28 && z <= 34))) ||
      // V0.9 (D-62): the Nordregion valley and its pass; only land that was unbuildable before.
      (x >= 7 && x <= 88 && z >= 71 && z <= 88) ||
      (x >= 28 && x <= 34 && z >= 57 && z <= 70)
    ) &&
    (x !== station.x || z !== station.z)
  )
}
export function vertexHeight(x: number, z: number) {
  const rim = Math.max(
    0,
    28 - Math.min(x, z, WIDTH * 4 - x, DEPTH * 4 - z),
    (28 - Math.abs(x - 256)) * pass(z) * Math.min(1, Math.max(0, (272 - z) / 16)),
    // V0.9 (D-62): the north ridge at z 256 m, with the same pass centred on x 126 m; the east ridge fades out north of z 256 m.
    (28 - Math.abs(z - 256)) * pass(x),
  )
  return rim * (0.36 + 0.14 * Math.sin(x * 0.073) + 0.13 * Math.cos(z * 0.085))
}
// The two passes (D-39, D-62): the corridors where the ridges stand down. K5 keeps vegetation off them.
export function onPass(x: number, z: number) {
  return (Math.abs(x - 256) < 28 && pass(z) < 1) || (Math.abs(z - 256) < 28 && pass(x) < 1)
}
export function ground(x: number, z: number) {
  const a = Math.floor(x / 4) * 4,
    b = Math.floor(z / 4) * 4,
    u = (x - a) / 4,
    v = (z - b) / 4
  const h = vertexHeight(a, b),
    j = vertexHeight(a + 4, b),
    k = vertexHeight(a, b + 4),
    l = vertexHeight(a + 4, b + 4)
  return u + v <= 1 ? h + (j - h) * u + (k - h) * v : l + (k - l) * (1 - u) + (j - l) * (1 - v)
}
// The old square keeps its V0.3 draws; no prop stands in the pass (D-39). The east has its own stream.
export function props(seed: number) {
  const rand = random(seed)
  const old = Array.from({ length: 540 }, () => {
    const x = rand() * 256,
      z = rand() * 256,
      size = 0.65 + rand() * 1.25,
      angle = rand() * 6.28,
      tree = rand() > 0.26
    return { x, z, size, angle, tree }
  }).filter(
    (p) =>
      Math.min(p.x, p.z, 256 - p.x, 256 - p.z) < 24 &&
      !(Math.abs(p.x - 256) < 28 && pass(p.z) < 1) &&
      !(Math.abs(p.z - 256) < 28 && pass(p.x) < 1),
  )
  const east = random(seed + 1)
  const eastern = Array.from({ length: 270 }, () => {
    const x = 256 + east() * 128,
      z = east() * 256,
      size = 0.65 + east() * 1.25,
      angle = east() * 6.28,
      tree = east() > 0.26
    return { x, z, size, angle, tree }
  }).filter(
    (p) =>
      Math.min(WIDTH * 4 - p.x, p.z, 256 - p.z) < 24 ||
      (Math.abs(p.x - 256) < 24 && pass(p.z) === 1),
  )
  // V0.9 (D-62): the north rim has its own stream; the ridge props skip the pass.
  const north = random(seed + 2)
  const northern = Array.from({ length: 200 }, () => {
    const x = north() * WIDTH * 4,
      z = 256 + north() * 128,
      size = 0.65 + north() * 1.25,
      angle = north() * 6.28,
      tree = north() > 0.26
    return { x, z, size, angle, tree }
  }).filter(
    (p) =>
      Math.min(p.x, WIDTH * 4 - p.x, DEPTH * 4 - p.z) < 24 || (Math.abs(p.z - 256) < 24 && pass(p.x) === 1),
  )
  return [...old, ...eastern, ...northern]
}
