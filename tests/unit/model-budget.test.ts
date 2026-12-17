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

const v06: Kind[] = ['freight_depot', 'road', 'rail_station']

// V0.6 models follow the same budget and must not look like any V0.5 model (D-48, D-50).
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
    const v06Extents = new Set<string>()
    for (const kind of v06) {
      const { model, extent } = extentOf(kind)
      expect(model.getTotalIndices() / 3, kind).toBeLessThanOrEqual(8000)
      expect(v05Extents.has(extent), kind).toBe(false)
      expect(v06Extents.has(extent), kind).toBe(false)
      v06Extents.add(extent)
    }
  } finally {
    engine.dispose()
  }
})

// D-49: the road tile is a slab with kerbs, well below the budget; the truck is one mesh named LKW.
it('Fahrweg und LKW bleiben im Dreiecksbudget', () => {
  const engine = new NullEngine()
  try {
    const scene = new Scene(engine)
    new FactoryView(scene, {} as Landscape)
    const road = scene.getMeshByName(catalog.road.label) as Mesh
    expect(road.getTotalIndices() / 3).toBeLessThanOrEqual(200)
    // Flat road: nothing rises above the asphalt, so trucks and players do not clip into it.
    expect(road.getBoundingInfo().boundingBox.maximum.y).toBeLessThanOrEqual(0.15)
    const truck = scene.getMeshByName('LKW') as Mesh
    expect(truck).toBeDefined()
    expect(truck.getTotalIndices() / 3).toBeLessThanOrEqual(2500)
  } finally {
    engine.dispose()
  }
})

// D-50: tracks and crossings stay flat (crossing without posts), within budget on every rail axis; trains too.
it('Gleis, Bahnübergang und Zugmodelle bleiben im Dreiecksbudget', () => {
  const engine = new NullEngine()
  try {
    const scene = new Scene(engine)
    new FactoryView(scene, {} as Landscape)
    const budget = (name: string, triangles: number) => {
      const mesh = scene.getMeshByName(name) as Mesh
      expect(mesh, name).toBeDefined()
      expect(mesh.getTotalIndices() / 3, name).toBeLessThanOrEqual(triangles)
      return mesh
    }
    for (const name of ['Gleis', 'Gleis X', 'Gleis C'])
      expect(budget(name, 400).getBoundingInfo().boundingBox.maximum.y, name).toBeLessThanOrEqual(0.2)
    for (const name of ['Bahnübergang', 'Bahnübergang X', 'Bahnübergang C'])
      expect(budget(name, 500).getBoundingInfo().boundingBox.maximum.y, name).toBeLessThanOrEqual(0.2)
    budget('Lokomotive', 2500)
    budget('Waggon', 1500)
  } finally {
    engine.dispose()
  }
})

// 0.9.9-A (D-74): empty trucks and wagons drop their containers; the freight terminal stays within budget.
it('leere Fahrzeuge ohne Container und Frachtterminal im Dreiecksbudget', () => {
  const engine = new NullEngine()
  try {
    const scene = new Scene(engine)
    new FactoryView(scene, {} as Landscape)
    const tris = (name: string) => (scene.getMeshByName(name) as Mesh).getTotalIndices() / 3
    expect(tris('LKW leer')).toBeLessThan(tris('LKW'))
    expect(tris('Waggon leer')).toBeLessThan(tris('Waggon'))
    const terminal = scene.getMeshByName(catalog.freight_terminal.label) as Mesh
    expect(terminal.getTotalIndices() / 3).toBeLessThanOrEqual(8000)
    expect(terminal.getBoundingInfo().boundingBox.maximum.x).toBeLessThanOrEqual(6)
  } finally {
    engine.dispose()
  }
})
