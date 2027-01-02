import type { Tech } from './catalog'
import { natural, LEGACY_WORLD, type WorldSpec } from '../core/world-spec'
import { MARGIN } from '../core/test-terrain'
import { planetCell, planetHeight, planetSpawn, planetWater } from '../core/planet-ground'

// Cell bounds are inclusive. The ridge at x 64 (256 m) separates home and east; the ridge at z 64 (256 m) separates the north (D-62).
// The arrival cell is where a fast travel puts the player (D-61); it lies on open buildable ground.
// V0.9 (D-63): unlock is the tech that opens a region; a region without one is open from the start.
export type RegionSpec = { label: string; x0: number; x1: number; z0: number; z1: number; arrival: { x: number; z: number }; unlock?: Tech }
export type Region = 'home' | 'east' | 'north'
export type RegionTable = Record<Region, RegionSpec>
// A06: the legacy table below stays byte-identical; every other layout derives its table from the world spec.
export const regions: RegionTable = {
  home: { label: 'Werk', x0: 0, x1: 63, z0: 0, z1: 63, arrival: { x: 31, z: 31 } },
  east: { label: 'Ostregion', x0: 64, x1: 95, z0: 0, z1: 63, arrival: { x: 72, z: 31 } },
  north: { label: 'Nordregion', x0: 0, x1: 95, z0: 64, z1: 95, arrival: { x: 31, z: 74 }, unlock: 'regional_mapping' },
}
export const regionIds = Object.keys(regions) as Region[]
// System and body are fixed until V2.0 (D-48, D-61).
export const world = { system: 'heimat', body: 'grenzwelt' } as const
export const worldLabels = { system: 'Heimatsystem', body: 'Grenzwelt' } as const

// A06: 'testgrid' teilt die Karte in Hälften — splitX/splitZ. Heimatkarte bleibt
// unverändert; nur das Testlayout leitet seine Tabelle aus dem spec ab.
const testTables = new WeakMap<WorldSpec, RegionTable>()
// D-114: the chart round the landing place is home, the next two on the equator are the east. The far side and both poles
// open with regional mapping, like the north of the flat maps.
function planetRegions(spec: WorldSpec): RegionTable {
  const side = spec.width / 3,
    // The dry and level place next to the middle of a chart.
    arrival = (i: number, j: number) => {
      const cx = Math.floor((i + 0.5) * side),
        cz = Math.floor((j + 0.5) * side)
      for (let r = 0; r < side / 2; r++)
        for (let dz = -r; dz <= r; dz++)
          for (let dx = -r; dx <= r; dx += Math.abs(dz) === r ? 1 : 2 * r || 1) {
            const h = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b]) => planetHeight(spec, cx + dx + a, cz + dz + b))
            if (planetCell(spec, cx + dx, cz + dz) && planetWater(spec, cx + dx, cz + dz) === null && Math.max(...h) - Math.min(...h) < 0.3) return { x: cx + dx, z: cz + dz }
          }
      return { x: cx, z: cz }
    }
  return {
    home: { label: 'Landeseite', x0: 0, x1: side - 1, z0: 0, z1: side - 1, arrival: planetSpawn(spec) },
    east: { label: 'Ostseite', x0: side, x1: 3 * side - 1, z0: 0, z1: side - 1, arrival: arrival(1, 0) },
    north: { label: 'Pole und Westseite', x0: 0, x1: 3 * side - 1, z0: side, z1: 2 * side - 1, arrival: arrival(1, 1), unlock: 'regional_mapping' },
  }
}
export function regionsFor(spec: WorldSpec = LEGACY_WORLD): RegionTable {
  if (spec.layout === 'legacy') return regions
  const hit = testTables.get(spec)
  if (hit) return hit
  if (spec.generator === 'planet') {
    const table = planetRegions(spec)
    testTables.set(spec, table)
    return table
  }
  const w = spec.width
  const d = spec.depth
  const splitX = Math.floor(w / 2)
  const splitZ = Math.floor(d / 2)
  // Arrival clamp band: the buildable margin of the test terrain, never outside the map.
  const loX = Math.min(MARGIN, w - 1)
  const hiX = Math.max(loX, w - 1 - MARGIN)
  const loZ = Math.min(MARGIN, d - 1)
  const hiZ = Math.max(loZ, d - 1 - MARGIN)
  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
  const mid = (a: number, b: number) => Math.floor((a + b) / 2)
  const table: RegionTable = {
    home: { label: 'Werk', x0: 0, x1: splitX - 1, z0: 0, z1: splitZ - 1, arrival: { x: clamp(mid(0, splitX - 1), loX, hiX), z: clamp(mid(0, splitZ - 1), loZ, hiZ) } },
    east: { label: 'Ostregion', x0: splitX, x1: w - 1, z0: 0, z1: splitZ - 1, arrival: { x: clamp(mid(splitX, w - 1), loX, hiX), z: clamp(mid(0, splitZ - 1), loZ, hiZ) } },
    north: { label: 'Nordregion', x0: 0, x1: w - 1, z0: splitZ, z1: d - 1, arrival: { x: clamp(mid(0, splitX - 1), loX, hiX), z: clamp(mid(splitZ, d - 1), loZ, hiZ) }, unlock: 'regional_mapping' },
  }
  testTables.set(spec, table)
  return table
}
// Pass halves belong to their side: z >= north.z0 is the north, then the split column separates home and east.
// The spec defaults to the legacy world, so every existing call site keeps its behaviour (A06).
export function regionOf(x: number, z: number, spec: WorldSpec = LEGACY_WORLD): Region {
  const table = regionsFor(spec)
  if (z >= table.north.z0) return 'north'
  return x <= table.home.x1 ? 'home' : 'east'
}
// D-95: new worlds start on the first row of the north. This square around the start is open for building from the
// beginning; the region table stays as it is, because the deposits of begun worlds follow it.
export const START_ZONE = 24
export function startZone(spec: WorldSpec) {
  if (!natural(spec)) return null
  if (spec.generator === 'planet') {
    const { x, z } = planetSpawn(spec)
    return { x0: x - START_ZONE, x1: x + START_ZONE, z0: z - START_ZONE, z1: z + START_ZONE }
  }
  const { east, north } = regionsFor(spec)
  return { x0: east.x0 - START_ZONE, x1: east.x0 + START_ZONE, z0: north.z0 - START_ZONE, z1: north.z0 + START_ZONE }
}
export function buildLocked(x: number, z: number, spec: WorldSpec, unlocked: readonly Region[]) {
  if (z >= spec.depth || unlocked.includes(regionOf(x, z, spec))) return false
  const s = startZone(spec)
  return !s || x < s.x0 || x > s.x1 || z < s.z0 || z > s.z1
}
// A fast travel needs an unlocked target that is not the current region (D-61, D-62).
export function canTravel(unlocked: readonly Region[], current: Region, target: Region) {
  return unlocked.includes(target) && target !== current
}
export function addressOf(x: number, z: number, spec: WorldSpec = LEGACY_WORLD) {
  const table = regionsFor(spec)
  const region = regionIds.find((r) => x >= table[r].x0 && x <= table[r].x1 && z >= table[r].z0 && z <= table[r].z1)
  return { system: world.system, body: world.body, region: region ?? regionOf(x, z, spec) }
}
