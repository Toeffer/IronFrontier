import { expect, it, vi } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Ray } from '@babylonjs/core/Culling/ray'
import { Scene } from '@babylonjs/core/scene'
import { catalog } from '../../src/data/catalog'
import { AnimatedFactory, lampSpot, roofLamp } from '../../src/rendering/animated'
import { FactoryView } from '../../src/rendering/factory'
import { Mesh, Vector3, type Landscape } from '../../src/rendering/landscape'
import { Factory } from '../../src/simulation/production'

// The 2x2 lamps once sat inside the steelworks and assembler bodies, and one flat roof lamp hid behind
// the roof edge seen from the ground. Each roof lamp is now a column on two diagonal corners.
it('Signalsäulen stehen frei auf dem Dach, an zwei gegenüberliegenden Ecken', () => {
  const engine = new NullEngine()
  try {
    const scene = new Scene(engine)
    new FactoryView(scene, {} as Landscape, 'classic')
    expect([...lampSpot.keys()].sort()).toEqual([
      'alloy_foundry', 'assembler', 'battery_factory', 'chemical_plant', 'coke_oven', 'consumer_goods_factory', 'cooling_station',
      'electronics_assembler', 'farm', 'food_factory', 'fuel_miner', 'fuel_plant', 'housing_module', 'pcb_line', 'polymer_plant', 'reactor', 'refinery',
      'research_lab', 'semiconductor_fab', 'signal_controller', 'signal_sensor', 'silicon_furnace', 'steelworks', 'storage_bank',
      'supply_hub', 'wafer_station', 'water_treatment',
    ])
    const radius = 0.16,
      height = 0.18 * roofLamp
    for (const [kind, spot] of lampSpot) {
      const model = scene.getMeshByName(catalog[kind].label) as Mesh
      model.computeWorldMatrix(true)
      for (const side of [1, -1]) {
        const x = side * spot.x,
          z = side * spot.z,
          label = kind + ' ' + side
        // The foot rests on the roof.
        const down = model.intersects(new Ray(new Vector3(x, spot.y + 0.01, z), new Vector3(0, -1, 0), 5), false)
        expect(down.hit, label).toBe(true)
        expect(down.distance, label).toBeLessThan(0.03)
        // Axis and mantle of the column are clear of chimneys, posts and beams, up to the sky.
        for (const [dx, dz] of [[0, 0], [radius, 0], [-radius, 0], [0, radius], [0, -radius]]) {
          const up = new Ray(new Vector3(x + dx, spot.y + 0.01, z + dz), new Vector3(0, 1, 0), 30)
          expect(model.intersects(up, false).hit, label).toBe(false)
        }
      }
      expect(height).toBeGreaterThan(0.5)
    }
  } finally {
    engine.dispose()
  }
})

it('berechnet die Leuchtenzustände einmal pro Takt, nicht in jedem Bild', () => {
  const engine = new NullEngine()
  try {
    const scene = new Scene(engine),
      camera = new FreeCamera('Test', new Vector3(136, 12, 120), scene),
      w = new Factory()
    camera.setTarget(new Vector3(136, 0, 134))
    expect(w.place({ x: 33, z: 33, rotation: 0, left: false, kind: 'smelter' }, { x: 33, z: 33, range: 6, px: 126, pz: 134 })).toBe('ok')
    const anim = new AnimatedFactory(scene),
      status = vi.spyOn(w, 'status')
    anim.draw(w, camera, 0.2)
    anim.draw(w, camera, 0.6)
    expect(status).toHaveBeenCalledTimes(1)
    w.step()
    anim.draw(w, camera, 0.1)
    expect(status).toHaveBeenCalledTimes(2)
  } finally {
    engine.dispose()
  }
})
