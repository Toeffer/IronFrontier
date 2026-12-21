import { expect, it } from 'vitest'
import {
  BIOMES,
  BIOME_INFO,
  biomeAtCell,
  biomeEdge,
  biomeGround,
  MOUNTAIN_HEIGHT,
  type Biome,
} from '../../src/core/world-biome'
import { fluid } from '../../src/core/terrain-access'
import { basinLevel, heightAt, WORLD_GENERATOR_VERSION } from '../../src/core/world-terrain'
import { createWorldSpec } from '../../src/core/world-spec'

// V0.10 E00: Biome des Generators 'world' aus Höhe, Wasserlage und reproduzierbaren Standortwerten — Grasland, Wald,
// Gebirge, Wüste, Küste, jedes mit einem spielerischen Vorteil und zusammenhängenden Übergängen.
const worldSpec = (seed: number, width = 512, depth = 512) =>
  createWorldSpec({ width, depth, seed, generator: 'world', generatorVersion: WORLD_GENERATOR_VERSION, layout: 'testgrid' })
const centre = (i: number) => (i + 0.5) * 4

it('E00: alle fünf Biome über dokumentierte Seeds, Küsten am Wasser, Vorteile benannt', () => {
  for (const seed of [7, 1, 9146, 1234567]) {
    const spec = worldSpec(seed)
    const seen = new Set<Biome>()
    for (let z = 1; z < spec.depth; z += 7)
      for (let x = 1; x < spec.width; x += 7) {
        const b = biomeAtCell(spec, x, z),
          cx = centre(x),
          cz = centre(z),
          h = heightAt(spec, cx, cz)
        seen.add(b)
        if (b === 'coast') expect(basinLevel(spec, cx, cz), `Küste am Becken ${seed} ${x},${z}`).not.toBeNull()
        if (b === 'mountains') expect(h, `Gebirgshöhe ${seed} ${x},${z}`).toBeGreaterThan(MOUNTAIN_HEIGHT)
        if (b === 'forest' || b === 'desert' || b === 'grassland') {
          expect(basinLevel(spec, cx, cz), `Binnenland ${seed} ${x},${z}`).toBeNull()
          expect(h, `Binnenhöhe ${seed} ${x},${z}`).toBeLessThanOrEqual(MOUNTAIN_HEIGHT)
        }
      }
    expect([...seen].sort(), `Biome ${seed}`).toEqual([...BIOMES].sort())
  }
  // Jedes Biom nennt Namen und spielerischen Vorteil.
  for (const b of BIOMES) {
    expect(BIOME_INFO[b].label.length, b).toBeGreaterThan(2)
    expect(BIOME_INFO[b].advantage.length, b).toBeGreaterThan(10)
  }
  // Wasserzellen gehören zur Küste (Wasserzugang, D01) und Küsten tragen eine eigene Bodenfarbe.
  const spec = worldSpec(7)
  let water = 0
  for (let z = 100; z < 300; z += 4)
    for (let x = 0; x < spec.width; x += 4)
      if (fluid(spec, x, z) === 'water') {
        expect(biomeAtCell(spec, x, z)).toBe('coast')
        water++
      }
  expect(water).toBeGreaterThan(100)
  const colours = new Set<string>()
  for (const b of BIOMES) {
    let at: { x: number; z: number } | null = null
    for (let z = 0; z < spec.depth && !at; z += 3)
      for (let x = 0; x < spec.width && !at; x += 3) if (biomeAtCell(spec, x, z) === b) at = { x, z }
    expect(at, b).not.toBeNull()
    const g = biomeGround(spec, centre(at!.x), centre(at!.z))
    expect(g.every((v) => v >= 0 && v <= 1), `Farbe ${b}`).toBe(true)
    colours.add(g.map((v) => v.toFixed(1)).join())
  }
  expect(colours.size, 'eigene Bodenfarben').toBe(BIOMES.length)
})

it('E00: Übergänge bilden zusammenhängende Landstriche; Abfragen sind reihenfolgeunabhängig, Seeds unterscheiden sich', () => {
  const spec = worldSpec(7)
  // Zusammenhang: benachbarte Zellen teilen meist dasselbe Biom, einzelne Ausreißer sind selten.
  let same = 0,
    pairs = 0,
    lone = 0,
    cells = 0,
    edges = 0
  for (let z = 1; z < 256; z += 3)
    for (let x = 1; x < 256; x += 3) {
      const b = biomeAtCell(spec, x, z)
      cells++
      let mates = 0
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        pairs++
        if (biomeAtCell(spec, x + dx, z + dz) === b) {
          same++
          mates++
        }
      }
      if (!mates) lone++
      if (biomeEdge(spec, x, z)) edges++
    }
  expect(same / pairs, 'gleiche Nachbarn').toBeGreaterThan(0.85)
  expect(lone / cells, 'einzelne Zellen').toBeLessThan(0.03)
  // Übergänge (Biomgrenzen) gibt es, und sie sind selten genug für zusammenhängende Landstriche.
  expect(edges).toBeGreaterThan(0)
  expect(edges / cells, 'Grenzanteil').toBeLessThan(0.3)
  // Reihenfolge: vorwärts und rückwärts dieselben Biome, Grenzen und Farben.
  const pts: [number, number][] = []
  for (let i = 0; i < 200; i++) pts.push([(i * 37) % spec.width, (i * 53) % spec.depth])
  const query = ([x, z]: [number, number]) =>
    JSON.stringify([biomeAtCell(spec, x, z), biomeEdge(spec, x, z), biomeGround(spec, centre(x), centre(z))])
  const forward = pts.map(query),
    backward = [...pts].reverse().map(query).reverse()
  expect(backward).toEqual(forward)
  // Außerhalb der Karte gilt Grasland, nie ein Fehler.
  expect(biomeAtCell(spec, -1, 10)).toBe('grassland')
  expect(biomeAtCell(spec, spec.width, 10)).toBe('grassland')
  expect(biomeEdge(spec, 0, 0)).toBe(biomeAtCell(spec, 1, 0) !== biomeAtCell(spec, 0, 0) || biomeAtCell(spec, 0, 1) !== biomeAtCell(spec, 0, 0))
  // Ein anderer Seed verteilt die Biome anders.
  const other = worldSpec(1)
  let differ = 0
  for (const [x, z] of pts) if (biomeAtCell(other, x, z) !== biomeAtCell(spec, x, z)) differ++
  expect(differ).toBeGreaterThan(10)
  // Kleine Karte: gültige Biome ohne Zwang, alle fünf auf einer kleinen Fläche zu haben.
  const small = worldSpec(7, 64, 48)
  const kinds = new Set<Biome>()
  for (let z = 0; z < small.depth; z += 2) for (let x = 0; x < small.width; x += 2) kinds.add(biomeAtCell(small, x, z))
  expect(kinds.size).toBeGreaterThanOrEqual(2)
  for (const b of kinds) expect(BIOMES).toContain(b)
})
