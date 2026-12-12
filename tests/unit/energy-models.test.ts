import { expect, it } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { catalog, type Kind } from '../../src/data/catalog'
import { chargeSegments, segmentSpots, signal } from '../../src/rendering/animated'
import { bankSegmentZ, FactoryView } from '../../src/rendering/factory'
import { Mesh, type Landscape } from '../../src/rendering/landscape'
import { bankSpec } from '../../src/simulation/energy'
import type { Factory } from '../../src/simulation/production'
import type { Building } from '../../src/simulation/world'

const v07: Kind[] = ['aluminum_plant', 'alloy_foundry', 'battery_factory', 'storage_bank', 'fuel_plant', 'reactor', 'cooling_station', 'spent_fuel_store']
const v08: Kind[] = ['farm', 'water_treatment', 'food_factory', 'housing_module', 'supply_hub', 'consumer_goods_factory']

// V0.7 (B2): the four energy buildings stay within the triangle budget and have their own silhouettes.
it.each([v07, v08].map((kinds) => ({ kinds })))('Gebäudemodelle bleiben im Dreiecksbudget und sind an Größe unterscheidbar', ({ kinds }) => {
  const engine = new NullEngine()
  try {
    const scene = new Scene(engine)
    new FactoryView(scene, {} as Landscape)
    const extents = new Set<string>()
    for (const kind of kinds) {
      const model = scene.getMeshByName(catalog[kind].label) as Mesh
      expect(model, kind).toBeDefined()
      expect(model.getTotalIndices() / 3, kind).toBeLessThanOrEqual(8000)
      const box = model.getBoundingInfo().boundingBox,
        size = box.maximum.subtract(box.minimum)
      // Centimetre steps: the alloy foundry and the battery factory share a footprint and differ only in height.
      extents.add([size.x, size.y, size.z].map((n) => n.toFixed(2)).join(' x '))
    }
    expect(extents.size).toBe(kinds.length)
  } finally {
    engine.dispose()
  }
})

// Each model fills its footprint like the other buildings: inside it (a model shifted by a cell leaves it) and at least
// 70 % of it on both axes.
it('Energie- und Siedlungsmodelle füllen ihre Grundfläche, ohne sie zu verlassen', () => {
  const engine = new NullEngine()
  try {
    const scene = new Scene(engine)
    new FactoryView(scene, {} as Landscape)
    for (const kind of [...v07, ...v08]) {
      const model = scene.getMeshByName(catalog[kind].label) as Mesh,
        box = model.getBoundingInfo().boundingBox,
        half = (catalog[kind].size * 4) / 2,
        tolerance = 0.2
      for (const axis of ['x', 'z'] as const) {
        expect(box.minimum[axis], kind + ' ' + axis).toBeGreaterThanOrEqual(-half - tolerance)
        expect(box.maximum[axis], kind + ' ' + axis).toBeLessThanOrEqual(half + tolerance)
        expect(box.maximum[axis] - box.minimum[axis], kind + ' ' + axis).toBeGreaterThanOrEqual(0.7 * 2 * half)
      }
    }
  } finally {
    engine.dispose()
  }
})

// The charge panel lights one segment above zero and one more at each quarter of the capacity; full is four.
it('Ladeanzeige: Segmente nach Viertel der Speicherkapazität', () => {
  expect(chargeSegments(0)).toBe(0)
  expect(chargeSegments(1)).toBe(1)
  expect(chargeSegments(bankSpec.capacity * 0.25)).toBe(2)
  expect(chargeSegments(bankSpec.capacity * 0.5)).toBe(3)
  expect(chargeSegments(bankSpec.capacity * 0.75)).toBe(4)
  expect(chargeSegments(bankSpec.capacity)).toBe(4)
})

// The lit segments turn with the bank: at rotation 1 the panel faces +x, so every lit spot sits at x = panel z.
it('Ladeanzeige folgt der Drehung des Speichers', () => {
  const full = bankSpec.capacity
  const north = segmentSpots(full, 0)
  expect(north).toHaveLength(4)
  for (const spot of north) expect(spot.z).toBeCloseTo(bankSegmentZ)
  const east = segmentSpots(full, 1)
  expect(east).toHaveLength(4)
  for (const spot of east) expect(spot.x).toBeCloseTo(bankSegmentZ)
  const back = segmentSpots(full, 2)
  for (const spot of back) expect(spot.z).toBeCloseTo(-bankSegmentZ)
})

// A storage bank has no power draw: its lamp runs while the network moves charge, and rests otherwise.
it('Speicherbank: Lampe läuft beim Laden und Entladen, ruht sonst', () => {
  const bank = { kind: 'storage_bank', x: 0, z: 0, rotation: 0 } as unknown as Building
  const network = (grid: unknown) => ({ grid: () => grid }) as unknown as Factory
  expect(signal(network({ charged: 5, discharged: 0 }), bank)).toBe('work')
  expect(signal(network({ charged: 0, discharged: 3 }), bank)).toBe('work')
  expect(signal(network({ charged: 0, discharged: 0 }), bank)).toBe('idle')
  expect(signal(network(null), bank)).toBe('idle')
})
