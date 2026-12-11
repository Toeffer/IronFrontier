import { expect, it } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { catalog, type Kind } from '../../src/data/catalog'
import { FactoryView } from '../../src/rendering/factory'
import { Mesh, type Landscape } from '../../src/rendering/landscape'

const v05: Kind[] = ['silicon_furnace', 'wafer_station', 'semiconductor_fab', 'pcb_line', 'electronics_assembler', 'signal_sensor', 'signal_controller']

// Each V0.5 model stays within the triangle budget and has its own silhouette (D-44, D-46).
it('V0.5-Modelle bleiben im Dreiecksbudget und sind an Größe unterscheidbar', () => {
  const engine = new NullEngine()
  try {
    const scene = new Scene(engine)
    new FactoryView(scene, {} as Landscape)
    const extents = new Set<string>()
    for (const kind of v05) {
      const model = scene.getMeshByName(catalog[kind].label) as Mesh
      expect(model, kind).toBeDefined()
      expect(model.getTotalIndices() / 3, kind).toBeLessThanOrEqual(8000)
      const box = model.getBoundingInfo().boundingBox,
        size = box.maximum.subtract(box.minimum)
      extents.add([size.x, size.y, size.z].map((n) => Math.round(n * 10) / 10).join(' x '))
    }
    expect(extents.size).toBe(v05.length)
  } finally {
    engine.dispose()
  }
})

const v06: Kind[] = ['freight_depot']

// V0.6 models follow the same budget and must not look like any V0.5 model (D-48).
it('V0.6-Modelle bleiben im Dreiecksbudget und sind an Größe unterscheidbar', () => {
  const engine = new NullEngine()
  try {
    const scene = new Scene(engine)
    new FactoryView(scene, {} as Landscape)
    const extentOf = (kind: Kind) => {
      const model = scene.getMeshByName(catalog[kind].label) as Mesh
      expect(model, kind).toBeDefined()
      const box = model.getBoundingInfo().boundingBox,
        size = box.maximum.subtract(box.minimum)
      return { model, extent: [size.x, size.y, size.z].map((n) => Math.round(n * 10) / 10).join(' x ') }
    }
    const v05Extents = new Set(v05.map((kind) => extentOf(kind).extent))
    for (const kind of v06) {
      const { model, extent } = extentOf(kind)
      expect(model.getTotalIndices() / 3, kind).toBeLessThanOrEqual(8000)
      expect(v05Extents.has(extent), kind).toBe(false)
    }
  } finally {
    engine.dispose()
  }
})
