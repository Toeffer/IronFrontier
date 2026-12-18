import { expect, it } from 'vitest'
import { MAP_SIZE, paintWorked, workedAreas } from '../../src/rendering/groundmap'
import { CELL, DEPTH, WIDTH } from '../../src/core/terrain'

// D-79 C: machines and stores get a gravel apron, roads and tracks a worn verge; belts, pipes and poles keep the ground.
it('Arbeitsplatz für Maschinen und Lager, Randstreifen für Wege, nichts für Bänder und Rohre', () => {
  const areas = workedAreas([
    { kind: 'smelter', x: 10, z: 10 },
    { kind: 'storage', x: 12, z: 10 },
    { kind: 'belt', x: 11, z: 10 },
    { kind: 'pipe', x: 13, z: 10 },
    { kind: 'power_pole', x: 14, z: 10 },
    { kind: 'road', x: 15, z: 10 },
    { kind: 'rail_station', x: 20, z: 20 },
    { kind: 'smelter', x: 30, z: 30, storey: 1 },
  ])
  expect(areas).toEqual([
    { x: 10, z: 10, size: 1, verge: false },
    { x: 12, z: 10, size: 1, verge: false },
    { x: 15, z: 10, size: 1, verge: true },
    { x: 20, z: 20, size: 3, verge: false },
  ])
})

it('Der Arbeitsplatz färbt den Grundriss, der Randstreifen nur außerhalb der Wegzelle', () => {
  const base = new Uint8Array(MAP_SIZE * MAP_SIZE * 4).fill(100)
  const texel = (x: number, z: number) => {
    const i = Math.floor((x / (WIDTH * CELL)) * MAP_SIZE), j = Math.floor((z / (DEPTH * CELL)) * MAP_SIZE)
    return (j * MAP_SIZE + i) * 4
  }
  const out = paintWorked(base, [{ x: 10, z: 10, size: 1, verge: false }, { x: 20, z: 10, size: 1, verge: true }])
  // Footprint centre: mostly gravel (0.6 · 255 = 153 in red).
  expect(out[texel(42, 42)]).toBeGreaterThan(135)
  // Far away and inside the road cell: unchanged.
  expect(out[texel(60, 60)]).toBe(100)
  expect(out[texel(82, 42)]).toBe(100)
  // Just beside the road: worn towards the dirt colour (red 0.52 · 255 = 133).
  expect(out[texel(79.6, 42)]).toBeGreaterThan(100)
  // The base map itself is not changed.
  expect(base[texel(42, 42)]).toBe(100)
})
