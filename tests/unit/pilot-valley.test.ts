import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import type { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { rocksOf } from '../../src/core/world-rocks'
import { RockView } from '../../src/rendering/rocks'
import { createWorldSpec } from '../../src/core/world-spec'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent'
import '@babylonjs/core/Meshes/thinInstanceMesh'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Scene } from '@babylonjs/core/scene'
import { expect, it } from 'vitest'
import { ground, ore, waterCell } from '../../src/core/terrain-access'
import { LEGACY_WORLD } from '../../src/core/world-spec'
import { decode, encode } from '../../src/persistence/schema'
import { ValleyView, valleySites } from '../../src/rendering/valley'
import { pilotValley } from '../fixtures/pilot-valley'

it('liefert nach dem Laden weiter Erz und kann wieder ohne Pilot geladen werden', () => {
  const { world, pose } = decode(pilotValley())
  expect(world.spec).toMatchObject({ generator: 'world', seed: 27 })
  const before = world.at(57, 60)!.input.iron_ore!
  expect(before).toBeGreaterThan(0)
  for (let i = 0; i < 80; i++) world.step()
  const restored = decode(encode(world, pose)).world
  expect(restored.at(57, 60)!.input.iron_ore).toBeGreaterThan(before)
  expect(restored.demolish(restored.at(60, 60)!.id, 1)).toBe('ok')
  expect(restored.at(60, 60)).toBeUndefined()
})

it('teilt Pflanzen an Abschnittsgrenzen deterministisch, ohne Erz oder Wasser zu belegen', () => {
  const { spec } = decode(pilotValley()).world
  const both = { sx: 1, sz: 1, x0: 56, x1: 68, z0: 53, z1: 63 }
  for (const close of [true, false]) {
    const sites = valleySites(spec, both, close)
    expect(sites.length).toBeGreaterThan(0)
    const right = valleySites(spec, { ...both, x0: 64 }, close)
    const left = valleySites(spec, { ...both, x1: 63 }, close)
    expect(sites.filter((t) => t.cx < 64)).toEqual(left)
    expect(sites.filter((t) => t.cx >= 64)).toEqual(right)
    expect(
      sites.every((t) => !ore(spec, t.cx, t.cz) && !waterCell(spec, t.cx, t.cz) && t.y === ground(spec, t.x, t.z)),
    ).toBe(true)
  }
})

it('blendet bebaute Zellen aus und gibt Talinstanzen beim Weltwechsel frei', () => {
  const engine = new NullEngine()
  try {
    const { spec } = decode(pilotValley()).world
    const scene = new Scene(engine)
    const shadow = new ShadowGenerator(256, new DirectionalLight('Sonne', new Vector3(1, -1, 1), scene))
    const valley = new ValleyView(scene, shadow)
    const camera = { position: { x: 242, z: 242 }, maxZ: 80 }
    const free = { revision: 0, at: () => false }
    valley.paint(spec, [])
    valley.update(spec, camera, free, false)
    const active = () =>
      scene.meshes
        .filter((m) => m.isEnabled())
        .map((m) => m.name)
        .sort()
    const first = active()
    expect(first).toContain('Tal · grass')
    valley.update(spec, camera, { revision: 1, at: () => true }, false)
    expect(active()).toEqual([])
    valley.update(spec, { ...camera, position: { x: 470, z: 470 } }, free, false)
    valley.update(spec, camera, free, false)
    expect(active()).toEqual(first)
    valley.update(LEGACY_WORLD, camera, free, false)
    expect(active()).toEqual([])
    valley.dispose()
    expect(scene.meshes).toHaveLength(0)
  } finally {
    engine.dispose()
  }
})

it('zeigt Felswände alter Welten nur in der Ferne und nie in der Draufsicht, damit Bauflächen frei bleiben', () => {
  const engine = new NullEngine()
  try {
    const { spec: made } = decode(pilotValley()).world,
      spec = createWorldSpec({ ...made, generatorVersion: 1 })
    const scene = new Scene(engine)
    const valley = new ValleyView(
      scene,
      new ShadowGenerator(256, new DirectionalLight('Sonne', new Vector3(1, -1, 1), scene)),
    )
    const free = { revision: 0, at: () => false }
    const camera = { position: { x: 242, z: 242 }, maxZ: 220 }
    valley.update(spec, camera, free, false)
    const cliffs = scene.getMeshByName('Tal · cliff') as Mesh
    const near = cliffs.thinInstanceGetWorldMatrices().map((m) => Math.hypot(m.m[12]! - 242, m.m[14]! - 242))
    expect(near.length).toBeGreaterThan(5)
    expect(Math.min(...near)).toBeGreaterThan(48)
    valley.update(spec, camera, free, true)
    expect(cliffs.isEnabled()).toBe(false)
    expect(scene.getMeshByName('Tal · arch')?.isEnabled() ?? false).toBe(false)
    valley.dispose()
  } finally {
    engine.dispose()
  }
})

it('D-92: feste Felsen stehen in neuen Welten in voller Größe auch nah und in der Draufsicht', () => {
  const engine = new NullEngine()
  try {
    const { spec } = decode(pilotValley()).world,
      scene = new Scene(engine),
      view = new RockView(scene, new ShadowGenerator(256, new DirectionalLight('Sonne', new Vector3(1, -1, 1), scene))),
      rock = rocksOf(spec).find((r) => r.kind === 'cliff')!,
      camera = { position: { x: rock.x, z: rock.z }, maxZ: 220 }
    for (const overhead of [false, true]) {
      view.update(spec, camera, overhead)
      const m = (scene.getMeshByName('Fels · Tafelberg') as Mesh).thinInstanceGetWorldMatrices().find((m) => Math.abs(m.m[12]! - rock.x) < 0.01)!
      expect(Math.hypot(m.m[0]!, m.m[2]!)).toBeCloseTo(rock.w, 3)
      expect(m.m[5]).toBeCloseTo(rock.h, 3)
    }
    view.update(createWorldSpec({ ...spec, generatorVersion: 1 }), camera, false)
    expect(scene.getMeshByName('Fels · Tafelberg')!.isEnabled()).toBe(false)
    view.dispose()
  } finally {
    engine.dispose()
  }
})

it('D-93: der Wasserfall fließt mit dem Spieltakt, ruht in der Pause und verschwindet in alten Welten', () => {
  const engine = new NullEngine()
  try {
    const { spec } = decode(pilotValley()).world,
      scene = new Scene(engine),
      view = new RockView(scene, new ShadowGenerator(256, new DirectionalLight('Sonne', new Vector3(1, -1, 1), scene))),
      rock = rocksOf(spec).find((r) => r.kind === 'fall')!,
      camera = { position: { x: rock.x, z: rock.z }, maxZ: 220 },
      flow = () => ((scene.getMeshByName('Wasserfall')!.material as StandardMaterial).diffuseTexture as RawTexture).vOffset
    view.update(spec, camera, false, 100)
    const before = flow()
    view.update(spec, camera, false, 100)
    expect(flow()).toBe(before)
    view.update(spec, camera, false, 101)
    expect(flow()).not.toBe(before)
    view.update(createWorldSpec({ ...spec, generatorVersion: 2 }), camera, false, 102)
    expect(scene.getMeshByName('Wasserfall')).toBeNull()
    view.dispose()
    expect(scene.meshes).toHaveLength(0)
  } finally {
    engine.dispose()
  }
})

it('D-92: am Kartenrand ist jeder Fels zu sehen, der Zellen in der Karte sperrt', () => {
  const engine = new NullEngine(),
    scene = new Scene(engine)
  try {
    const spec = createWorldSpec({ width: 128, depth: 128, seed: 3, generator: 'world', generatorVersion: 5, layout: 'testgrid' }),
      view = new RockView(scene, new ShadowGenerator(256, new DirectionalLight('Sonne', new Vector3(1, -1, 1), scene))),
      outside = rocksOf(spec).filter((r) => Math.min(r.x, r.z) < 0 || Math.max(r.x, r.z) >= 512)
    expect(outside.length).toBeGreaterThan(0)
    for (const r of outside) {
      view.update(spec, { position: { x: r.x, z: r.z }, maxZ: 220 }, false)
      const shown = (scene.meshes as Mesh[]).filter((m) => m.isEnabled() && m.thinInstanceCount).flatMap((m) => m.thinInstanceGetWorldMatrices())
      expect(shown.some((m) => Math.hypot(m.m[12]! - r.x, m.m[14]! - r.z) < 0.01)).toBe(true)
    }
    view.dispose()
  } finally {
    engine.dispose()
  }
})
