import { readFileSync } from 'node:fs'
import { expect, it, vi } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Scene } from '@babylonjs/core/scene'
import { ground } from '../../src/core/terrain-access'
import { createWorldSpec } from '../../src/core/world-spec'
import { regionOf, regions, type Region } from '../../src/data/regions'
import { decode, encode } from '../../src/persistence/schema'
import { AnimatedFactory } from '../../src/rendering/animated'
import { FactoryView } from '../../src/rendering/factory'
import { Vector3, type Landscape } from '../../src/rendering/landscape'
import { Overview, zoomSpans } from '../../src/rendering/overview'
import { RegionView } from '../../src/rendering/region-view'
import { WaypointBeam } from '../../src/rendering/waypoint-beam'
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

// V0.10 A12: Übersicht, Regionssicht und Lichtsäule folgen den Weltgrenzen. 128 × 96 'testflat'/'testgrid' misst
// 512 × 384 m; die Bestandskarte endet bei 384 m. Die Nordgrenze liegt bei z 48 (192 m), nicht bei 256 m.
const grid = createWorldSpec({ width: 128, depth: 96, seed: 7, generator: 'testflat', generatorVersion: 0, layout: 'testgrid' })

it('A12: Zoomstufen reichen bis zur langen Weltkante, Zielpunkt am langen Rand bleibt im Bild', () => {
  // Bestand unverändert: 96 × 96 mit 4 m → 384 m; Testkarte 512 × 384 → 512 m.
  expect(zoomSpans()).toEqual([32, 64, 128, 256, 384])
  expect(zoomSpans(grid)).toEqual([32, 64, 128, 256, 512])
  const engine = new NullEngine({ renderWidth: 1280, renderHeight: 720, textureSize: 512,
    deterministicLockstep: false, lockstepMaxSteps: 4 })
  try {
    const scene = new Scene(engine)
    const overview = new Overview(scene, grid)
    expect(overview.span).toBe(32)
    for (let i = 0; i < 6; i++) overview.zoom(1)
    expect(overview.span).toBe(512)
    for (let i = 0; i < 9; i++) overview.zoom(-1)
    expect(overview.span).toBe(32)
    // Zielpunkt am langen Rand: Zelle (127, 48) → 510 m, 194 m. Die alte 384-m-Kante klemmt nicht mehr;
    // die Bestandsübersicht klemmt dieselbe Position weiterhin bei 384 m.
    overview.centre(510, 194)
    expect(overview.camera.position.x).toBeGreaterThan(384)
    expect(overview.camera.position.x).toBeLessThanOrEqual(512)
    expect(overview.camera.position.z).toBe(194)
    const legacy = new Overview(scene)
    legacy.centre(510, 194)
    expect(legacy.camera.position.x).toBeLessThanOrEqual(384)
    // Regionssicht am langen Rand: Zelle (30, 50) ist auf der Testkarte Norden (Bestandstabelle: Werk).
    overview.enter({ x: 510, y: 1.75, z: 194, pitch: 0, yaw: 0 })
    const view = new RegionView(grid)
    expect(view.update(overview.camera, true)).toBe(true)
    expect(view.includes(127, 48)).toBe(true)
    expect(view.includes(30, 50)).toBe(true)
    expect(view.includes(0, 0)).toBe(false)
    // Lichtsäule am langen Rand: Zellmitte (510, 194), 30 m über dem Testboden.
    const beam = new WaypointBeam(scene, grid)
    beam.show({ x: 127, z: 48 })
    const mesh = scene.getMeshByName('Wegpunkt-Lichtsäule')!
    expect(mesh.isEnabled()).toBe(true)
    expect(mesh.position.x).toBe(510)
    expect(mesh.position.y).toBe(ground(grid, 510, 194) + 30)
    expect(mesh.position.z).toBe(194)
    beam.show(undefined)
    expect(mesh.isEnabled()).toBe(false)
  } finally {
    engine.dispose()
  }
})
