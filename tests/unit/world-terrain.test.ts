import { expect, it } from 'vitest'
import { travelPose } from '../../src/player/controller'
import { regionIds, regionsFor } from '../../src/data/regions'
import { buildable, footprintRise, ground, spawnPose } from '../../src/core/terrain-access'
import {
  FOUNDATION_RISE,
  heightAt,
  heightVertex,
  reservedAreas,
  RESERVED_FLAT,
  sample,
  SLOPE_LIMIT,
  worldBuildable,
  worldSpawnCell,
  WORLD_GENERATOR_VERSION,
} from '../../src/core/world-terrain'
import { createWorldSpec, GENERATOR_IDS, LEGACY_WORLD } from '../../src/core/world-spec'

// V0.10 C00: eigener, versionierter Generator 'world' — Teilwerte aus Seed, globaler Koordinate und Zweck, ohne
// Zufallsfolge mit Zustand. V0.10 C01: Höhen in Metern auf dem 4-m-Gitter, gemeinsame Kanten in globalen
// Koordinaten, reservierte Start- und Ankunftsflächen. Bestand und Testgitter bleiben unberührt.
export const worldSpec = (seed: number, width = 512, depth = 512) =>
  createWorldSpec({ width, depth, seed, generator: 'world', generatorVersion: WORLD_GENERATOR_VERSION, layout: 'testgrid' })

it('C00: Teilwerte hängen nur von Seed, Koordinate und Zweck ab — nicht von der Abrufreihenfolge', () => {
  expect(GENERATOR_IDS).toContain('world')
  expect(GENERATOR_IDS).toContain('terrain')
  expect(GENERATOR_IDS).toContain('testflat')
  const spec = worldSpec(7)
  expect(spec.generator).toBe('world')
  expect(spec.generatorVersion).toBe(WORLD_GENERATOR_VERSION)
  // Stichprobe in fester Reihenfolge, rückwärts und noch einmal vorwärts: gleiche Werte.
  const points = Array.from({ length: 64 }, (_, i) => [i * 13 - 200, i * 7 - 50] as const)
  const forward = points.map(([x, z]) => sample(9146, 1, x, z))
  const backward = [...points]
    .reverse()
    .map(([x, z]) => sample(9146, 1, x, z))
    .reverse()
  expect(backward).toEqual(forward)
  expect(points.map(([x, z]) => sample(9146, 1, x, z))).toEqual(forward)
  for (const v of forward) {
    expect(v).toBeGreaterThanOrEqual(0)
    expect(v).toBeLessThan(1)
  }
  // Ein anderer Seed verändert die Stichprobe deutlich; Zweck und Kanal trennen die Ebenen.
  const other = points.map(([x, z]) => sample(9147, 1, x, z))
  expect(other.filter((v, i) => v !== forward[i]).length).toBeGreaterThan(50)
  expect(points.map(([x, z]) => sample(9146, 2, x, z))).not.toEqual(forward)
  expect(points.map(([x, z]) => sample(9146, 1, x, z, 1))).not.toEqual(forward)
})

// Gitterknoten eines Abschnitts auf dem 32-Zellen-Raster: 33 × 33 Werte in Metern.
function vertexGrid(spec: ReturnType<typeof worldSpec>, sx: number, sz: number) {
  const g: number[][] = []
  for (let ix = sx * 32; ix <= sx * 32 + 32; ix++) {
    const row: number[] = []
    for (let iz = sz * 32; iz <= sz * 32 + 32; iz++) row.push(heightVertex(spec, ix, iz))
    g.push(row)
  }
  return g
}

it('C01: Nachbarabschnitte teilen ihre Kantenwerte in beiden Bau- und Abrufreihenfolgen', () => {
  const spec = worldSpec(7)
  const a = vertexGrid(spec, 0, 0),
    b = vertexGrid(spec, 1, 0),
    c = vertexGrid(spec, 0, 1)
  // Gemeinsame x-Kante: ix = 32 mit iz 0..32 (letzte Zeile von (0,0) = erste von (1,0)).
  expect(a[32]).toEqual(b[0])
  // Gemeinsame z-Kante: iz = 32 mit ix 0..32 (letzte Spalte von (0,0) = erste Spalte von (0,1)).
  expect(a.map((row) => row[32])).toEqual(c.map((row) => row[0]))
  // Rückwärts gebaut (Abschnitt rechts zuerst, Spalten von rechts nach links) dieselben Werte.
  const bRev: number[][] = []
  for (let ix = 64; ix >= 32; ix--) {
    const row: number[] = []
    for (let iz = 32; iz >= 0; iz--) row.push(heightVertex(spec, ix, iz))
    bRev.push(row.reverse())
  }
  expect(bRev.reverse()).toEqual(b)
})

it('C01: endliche Höhen bis zur äußeren Kartenecke, auch auf 128 × 96, und spürbares Relief', () => {
  const edge = worldSpec(7)
  expect(Number.isFinite(heightVertex(edge, edge.width, edge.depth))).toBe(true)
  expect(Number.isFinite(heightVertex(edge, -1, -1))).toBe(true)
  expect(Number.isFinite(heightAt(edge, edge.width * 4, edge.depth * 4))).toBe(true)
  expect(Number.isNaN(heightAt(edge, NaN, 0))).toBe(true)
  // 128 × 96: alle Knoten endlich.
  const narrow = worldSpec(7, 128, 96)
  let count = 0
  for (let ix = 0; ix <= 128; ix++)
    for (let iz = 0; iz <= 96; iz++) {
      expect(Number.isFinite(heightVertex(narrow, ix, iz)), `${ix},${iz}`).toBe(true)
      count++
    }
  expect(count).toBe(129 * 97)
  expect(Number.isFinite(ground(narrow, 128 * 4, 96 * 4))).toBe(true)
  // Ebenen, Täler und Berge: über mehrere feste Seeds variiert die Höhe deutlich, und alles bleibt endlich.
  for (const seed of [1, 7, 9146, 1234567]) {
    const spec = worldSpec(seed)
    let min = Infinity,
      max = -Infinity
    for (let ix = 0; ix <= spec.width; ix += 4)
      for (let iz = 0; iz <= spec.depth; iz += 4) {
        const h = heightVertex(spec, ix, iz)
        expect(Number.isFinite(h), `${seed} ${ix},${iz}`).toBe(true)
        min = Math.min(min, h)
        max = Math.max(max, h)
      }
    expect(max - min, `Relief bei Seed ${seed}`).toBeGreaterThan(4)
    expect(min, `Tal bei Seed ${seed}`).toBeLessThan(1.5)
    expect(max, `Berg bei Seed ${seed}`).toBeGreaterThan(4)
  }
})

it('C01: Start und Rückkehr liegen für mehrere feste Seeds auf reservierten, ebenen Flächen', () => {
  for (const seed of [1, 7, 9146, 0xffffffff]) {
    const spec = worldSpec(seed)
    const start = spawnPose(spec),
      startCell = worldSpawnCell(spec)
    expect(Number.isFinite(start.y), `Start ${seed}`).toBe(true)
    expect(start.y).toBeCloseTo(ground(spec, start.x, start.z) + 1.75, 10)
    expect(buildable(spec, startCell.x, startCell.z), `Startzelle ${seed}`).toBe(true)
    expect(worldBuildable(spec, startCell.x, startCell.z)).toBe(true)
    // Die Startzelle ist reserviert und genau eben (alle vier Ecken auf einer Höhe).
    expect(footprintRise(spec, [{ x: startCell.x, z: startCell.z }])).toBe(0)
    const areas = reservedAreas(spec)
    expect(areas.length).toBeGreaterThanOrEqual(2)
    for (const r of areas) expect(Number.isFinite(r.height)).toBe(true)
    for (const id of regionIds) {
      const pose = travelPose(spec, id)
      expect(pose, `${id} bei Seed ${seed}`).not.toBeNull()
      expect(pose!.y).toBeCloseTo(ground(spec, pose!.x, pose!.z) + 1.75, 10)
      const arrival = regionsFor(spec)[id].arrival
      expect(footprintRise(spec, [{ x: arrival.x, z: arrival.z }]), `${id} ${seed}`).toBe(0)
      expect(buildable(spec, arrival.x, arrival.z), `${id} ${seed}`).toBe(true)
      expect(Number.isFinite(pose!.y)).toBe(true)
    }
    // Innerhalb des Innenradius (alle vier Eckknoten einer Zelle darin) liegt der Boden exakt auf der reservierten Höhe.
    const first = areas[0]
    for (const [dx, dz] of [[0, 0], [RESERVED_FLAT - 4, 0], [0, -(RESERVED_FLAT - 4)]] as const)
      expect(heightAt(spec, first.x + dx, first.z + dz)).toBeCloseTo(first.height, 10)
  }
  // Bestand bleibt unberührt: Generator, Version und Startpose der Legacy-Welt sind unverändert.
  expect(LEGACY_WORLD.generator).toBe('terrain')
  expect(spawnPose(LEGACY_WORLD)).toMatchObject({ x: 126, y: 1.75, z: 126 })
  expect(SLOPE_LIMIT).toBe(1.2)
  expect(FOUNDATION_RISE).toBe(0.3)
})

