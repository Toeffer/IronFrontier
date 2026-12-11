import { expect, it } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { catalog, type Kind } from '../../src/data/catalog'
import { FactoryView } from '../../src/rendering/factory'
import { Mesh, type Landscape } from '../../src/rendering/landscape'

const v05: Kind[] = ['silicon_furnace', 'wafer_station', 'semiconductor_fab', 'pcb_line', 'electronics_assembler']

// Each V0.5 2x2 model stays within the triangle budget and has its own silhouette (D-44).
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
    // Signal parts stay functional blockouts until package C.
    const sensor = scene.getMeshByName(catalog.signal_sensor.label) as Mesh,
      controller = scene.getMeshByName(catalog.signal_controller.label) as Mesh
    expect(sensor.getTotalIndices()).toBe(controller.getTotalIndices())
  } finally {
    engine.dispose()
  }
})
