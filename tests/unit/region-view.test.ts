import { readFileSync } from 'node:fs'
import { expect, it, vi } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Scene } from '@babylonjs/core/scene'
import { regionOf, regions, type Region } from '../../src/data/regions'
import { decode, encode } from '../../src/persistence/schema'
import { AnimatedFactory } from '../../src/rendering/animated'
import { FactoryView } from '../../src/rendering/factory'
import { Vector3, type Landscape } from '../../src/rendering/landscape'
import { Overview } from '../../src/rendering/overview'
import { truckPose } from '../../src/simulation/truck-pose'

it.each(['v21-210-three-regions', 'v22-220-grid-link'])('%s behält Fahrzeuge, Schatten und Anzeigen nur in sichtbaren Regionen', (fixture) => {
  const raw = readFileSync(new URL('../fixtures/saves/' + fixture + '.json', import.meta.url), 'utf8')
  const { world: w, pose } = decode(raw)
  const reference = decode(raw).world
  const engine = new NullEngine({ renderWidth: 1280, renderHeight: 720, textureSize: 512,
    deterministicLockstep: false, lockstepMaxSteps: 4 })
  try {
    const scene = new Scene(engine)
    const shadows = new Set<unknown>()
    const land = { shadow: {
      addShadowCaster: (m: unknown) => shadows.add(m),
      removeShadowCaster: (m: unknown) => shadows.delete(m),
    } } as unknown as Landscape
    const view = new FactoryView(scene, land)
    const overview = new Overview(scene)
    const anim = new AnimatedFactory(scene)
    const status = vi.spyOn(w, 'status')
    const show = (region: Region) => {
      const { x0, x1, z0, z1 } = regions[region]
      overview.enter({ ...pose, x: (x0 + x1 + 1) * 2, z: (z0 + z1 + 1) * 2 })
      const camera = overview.camera
      view.sync(w, camera)
      const shown = view.buildings
      expect(shown.map((b) => b.id)).toEqual(w.sorted().filter((b) => regionOf(b.x, b.z) === region).map((b) => b.id))
      view.sync(w, camera)
      expect(view.buildings).toBe(shown)
      status.mockClear()
      anim.draw(w, camera, 0, view)
      expect(status.mock.calls.every(([b]) => view.has(b.id))).toBe(true)
      view.moveTrucks(w, 0)
      const vehicles = w.vehicles.filter((v) => {
        const p = truckPose(w, v, w.tick)
        return regionOf(Math.floor(p.x), Math.floor(p.z)) === region
      })
      expect(view.vehicleMeshes).toBe(vehicles.length)
      expect(shadows.size).toBe(shown.length + vehicles.length)
      expect(scene.meshes.filter((m) => m.name.startsWith('Maschine '))).toHaveLength(shown.length)
    }
    show('home')
    show('east')
    show('north')
    show('home')
    for (let t = 0; t < 12000; t++) {
      w.step()
      reference.step()
      if (t % 300 === 0) show((['north', 'east', 'home'] as const)[(t / 300) % 3])
    }
    expect(encode(w, pose)).toBe(encode(reference, pose))
    for (let i = 0; i < 4; i++) overview.zoom(1)
    view.sync(w, overview.camera)
    expect(view.buildings).toHaveLength(w.buildings.size)
    const ego = new FreeCamera('Pass', new Vector3(254, 2, 126), scene)
    ego.maxZ = 60
    ego.setTarget(new Vector3(200, 2, 126))
    view.sync(w, ego)
    expect(view.has(1)).toBe(true)
    expect(view.has(45)).toBe(false)
    ego.position.x = 150
    view.sync(w, ego)
    expect(view.has(1)).toBe(false)
  } finally {
    engine.dispose()
  }
}, 60000)
