import { readFile } from 'node:fs/promises'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { Ray } from '@babylonjs/core/Culling/ray'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Scene } from '@babylonjs/core/scene'
import { afterEach, expect, it, vi } from 'vitest'
import { FactoryView } from '../../src/rendering/factory'
import { AnimatedFactory } from '../../src/rendering/animated'
import { loadPilotMiner } from '../../src/rendering/pilot-miner'
import { Mesh, type Landscape } from '../../src/rendering/landscape'
import { Factory } from '../../src/simulation/production'
import { directions, type Building } from '../../src/simulation/world'
import { limits, type Kind } from '../../src/data/catalog'
import { ground } from '../../src/core/terrain-access'
import { createWorldSpec } from '../../src/core/world-spec'
import { WORLD_GENERATOR_VERSION } from '../../src/core/world-terrain'

const asset = () => readFile(new URL('../../public/models/miner-pilot.glb', import.meta.url))
const land = (quality: 'pbr' | 'standard') =>
  ({ quality, shadow: { addShadowCaster: vi.fn(), removeShadowCaster: vi.fn() } }) as unknown as Landscape

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function machine(w: Factory, x: number, z: number, rotation = 0, kind: Kind = 'miner'): Building {
  const b: Building = {
    id: w.nextId++,
    kind,
    x,
    z,
    rotation,
    left: false,
    recipe: null,
    input: {},
    output: {},
    job: null,
    cursor: 0,
    slots: kind === 'belt' ? [null, null] : [],
  }
  w.index(b)
  return b
}

function camera(scene: Scene) {
  const cam = new FreeCamera('Test', new Vector3(110, 8, 100), scene)
  cam.setTarget(new Vector3(110, 0, 130))
  cam.maxZ = 100
  return cam
}

it('lädt den echten lokalen GLB einmal, übernimmt laufende Vorschau und Instanzen und entsorgt sie bei Weltwechsel', async () => {
  const bytes = await asset()
  let release!: () => void
  const delay = new Promise<void>((resolve) => {
    release = resolve
  })
  const fetcher = vi.fn(async () => {
    await delay
    return new Response(new Uint8Array(bytes))
  })
  vi.stubGlobal('fetch', fetcher)
  const engine = new NullEngine()
  try {
    const scene = new Scene(engine),
      view = new FactoryView(scene, land('pbr'), 'concept', true)
    const w = new Factory(),
      cam = camera(scene)
    const miner = machine(w, 27, 31),
      other = machine(w, 28, 31, 1),
      abandoned = machine(w, 29, 31)
    const p = { ...miner, x: 26 }
    view.sync(w, cam)
    view.preview(p, true)
    expect(view.pilotMinerStatus).toBe('loading')
    expect(view.usesPilotMiner(miner.id)).toBe(false)
    const previous = scene.getMeshByName('Maschine ' + miner.id)!
    expect(w.demolish(abandoned.id, 1)).toBe('ok')
    view.sync(w, cam)
    const promise = loadPilotMiner(scene)
    expect(loadPilotMiner(scene)).toBe(promise)
    release()
    const model = await promise
    expect(model).not.toBeNull()
    expect(fetcher).toHaveBeenCalledTimes(1)
    expect(view.pilotMinerStatus).toBe('ready')
    view.sync(w, cam)
    view.preview(p, true)
    expect(previous.isDisposed()).toBe(true)
    const body = scene.getMeshByName('Maschine ' + miner.id)!
    expect(view.usesPilotMiner(miner.id)).toBe(true)
    expect(body.getChildMeshes()).toHaveLength(2)
    expect(view.usesPilotMiner(other.id)).toBe(true)
    expect(view.has(abandoned.id)).toBe(false)
    expect(model!.body.instances).toHaveLength(2)
    expect(scene.getMeshByName('__root__')).toBeNull()
    expect(scene.getMeshByName('Bauvorschau')!.getTotalIndices()).toBe(model!.ghost.getTotalIndices())
    const rotor = body.getChildMeshes().find((m) => m.name.includes('Bohrer'))!
    const rest = rotor.position.clone()
    view.animatePilotMiner(miner.id, Math.PI / 2, 0.02)
    expect(rotor.rotationQuaternion!.equals(Quaternion.Identity())).toBe(false)
    expect(rotor.position.equals(rest)).toBe(true)
    expect(body.getChildMeshes().find((m) => m.name.includes('Gehäuse'))!.position.y).toBeCloseTo(0.02)
    for (const mesh of [body, ...body.getChildMeshes()]) expect(mesh.receiveShadows).toBe(true)
    const animation = new AnimatedFactory(scene)
    animation.draw(w, cam, 0, view)
    expect(scene.getMeshByName('Bohrgestänge')!.isVisible).toBe(false)
    expect(scene.getMeshByName('Getriebegehäuse')!.isVisible).toBe(false)
    view.sync(new Factory(), cam)
    expect(body.isDisposed()).toBe(true)
    expect(rotor.isDisposed()).toBe(true)
    expect(model!.body.instances).toHaveLength(0)
    view.sync(w, cam)
    expect(model!.body.instances).toHaveLength(2)
  } finally {
    engine.dispose()
  }
})

it('der schräge Bohrer folgt Auftrag, Pause, Ausfall und blockierter Ausgabe', async () => {
  const bytes = await asset()
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(new Uint8Array(bytes))),
  )
  const engine = new NullEngine()
  try {
    const scene = new Scene(engine),
      view = new FactoryView(scene, land('pbr'), 'concept', true),
      anim = new AnimatedFactory(scene)
    const w = new Factory(),
      cam = camera(scene)
    const miner = machine(w, 24, 31),
      generator = machine(w, 25, 32, 0, 'generator')
    expect(await loadPilotMiner(scene)).not.toBeNull()
    view.sync(w, cam)
    for (let i = 0; i < 7; i++) w.step()
    expect(w.status(miner)).toBe('Arbeitet')
    const rotor = scene.getMeshByName('Miner Pilot Bohrer ' + miner.id)!
    anim.draw(w, cam, 0.1, view)
    const pose = rotor.rotationQuaternion!.clone()
    expect(pose.equals(Quaternion.Identity())).toBe(false)
    anim.draw(w, cam, 0.1, view)
    expect(rotor.rotationQuaternion!.equals(pose)).toBe(true)
    anim.draw(w, cam, 0.9, view)
    expect(rotor.rotationQuaternion!.equals(pose)).toBe(false)
    expect(w.demolish(generator.id, 1)).toBe('ok')
    w.step()
    view.sync(w, cam)
    expect(w.status(miner)).toBe('Kein Strom')
    anim.draw(w, cam, 0.5, view)
    expect(rotor.rotationQuaternion!.equals(Quaternion.Identity())).toBe(true)
    machine(w, 25, 32, 0, 'generator')
    miner.output.iron_ore = limits.buffer
    for (let i = 0; i < 30 && miner.job; i++) w.step()
    expect(miner.job).toBeNull()
    w.step()
    view.sync(w, cam)
    expect(w.status(miner)).toBe('Ausgang ohne Anschluss')
    anim.draw(w, cam, 0.2, view)
    expect(rotor.rotationQuaternion!.equals(Quaternion.Identity())).toBe(true)
    expect(scene.getMeshByName('Symbol Warnung')!.isVisible).toBe(true)
    expect(scene.getMeshByName('Bohrgestänge')!.isVisible).toBe(false)
    expect(scene.getMeshByName('Getriebegehäuse')!.isVisible).toBe(false)
  } finally {
    engine.dispose()
  }
})

it('Erz bleibt auf der Auslass- und Bandhöhe im neuen Gelände, Arbeitslicht folgt den Bodenpunkten', async () => {
  const bytes = await asset()
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(new Uint8Array(bytes))),
  )
  const engine = new NullEngine()
  try {
    const scene = new Scene(engine),
      view = new FactoryView(scene, land('pbr'), 'concept', true),
      anim = new AnimatedFactory(scene)
    const spec = createWorldSpec({
      width: 128,
      depth: 96,
      seed: 7,
      generator: 'world',
      generatorVersion: WORLD_GENERATOR_VERSION,
      layout: 'testgrid',
    })
    const w = new Factory(false, 'legacy', spec),
      cam = camera(scene)
    const miner = machine(w, 27, 31),
      x = miner.x * 4 + 2,
      z = miner.z * 4 + 2,
      base = ground(spec, x, z)
    expect(Math.abs(base)).toBeGreaterThan(0.1)
    cam.position.set(x, base + 6, z - 10)
    cam.setTarget(new Vector3(x, base, z))
    expect(await loadPilotMiner(scene)).not.toBeNull()
    for (const rotation of [0, 1, 2, 3]) {
      miner.rotation = rotation
      const [dx, dz] = directions[rotation]
      const belt = machine(w, miner.x + dx, miner.z + dz, rotation, 'belt')
      w.handoffs.push({ from: miner, to: belt, direction: rotation, item: 'iron_ore', x: miner.x, z: miner.z })
      w.tick = 2
      view.sync(w, cam)
      anim.draw(w, cam, 0.5, view)
      const ore = scene.getMeshByName('iron_ore') as Mesh
      expect(ore.thinInstanceCount).toBe(1)
      const position = Matrix.FromArray(ore._thinInstanceDataStorage.matrixData!).getTranslation()
      expect(position.x).toBeCloseTo(x + dx * 2)
      expect(position.z).toBeCloseTo(z + dz * 2)
      expect(position.y).toBeCloseTo(1.02 + (base + ground(spec, x + dx * 4, z + dz * 4)) / 2)
      w.handoffs.length = 0
      expect(w.demolish(belt.id, 1)).toBe('ok')
    }
    const glowMaterial = new StandardMaterial('Testlicht', scene)
    view.syncPilotLights(new Set([miner.id]), glowMaterial)
    const glow = scene.getMeshByName('Miner Pilot Arbeitslicht')!
    const positions = glow.getVerticesData(VertexBuffer.PositionKind)!
    for (let i = 0; i < positions.length; i += 3)
      expect(positions[i + 1] + base).toBeCloseTo(ground(spec, x + positions[i], z + positions[i + 2]) + 0.06)
    view.syncPilotLights(new Set(), glowMaterial)
    expect(glow.isEnabled()).toBe(false)
    view.syncPilotLights(new Set([miner.id]), glowMaterial)
    expect(glow.isEnabled()).toBe(true)
    view.sync(new Factory(), cam)
    expect(glow.isDisposed()).toBe(true)
  } finally {
    engine.dispose()
  }
})

it('Ware folgt dem Gelände auch ohne Pilotansicht', () => {
  const engine = new NullEngine()
  try {
    const scene = new Scene(engine),
      view = new FactoryView(scene, land('pbr'), 'concept'),
      anim = new AnimatedFactory(scene),
      spec = createWorldSpec({ width: 128, depth: 96, seed: 7, generator: 'world', generatorVersion: WORLD_GENERATOR_VERSION, layout: 'testgrid' }),
      w = new Factory(false, 'legacy', spec),
      cam = camera(scene),
      belt = machine(w, 27, 31, 0, 'belt'),
      base = ground(spec, 27 * 4 + 2, 31 * 4 + 2)
    expect(Math.abs(base)).toBeGreaterThan(0.1)
    belt.slots[0] = 'iron_ore'
    cam.position.set(110, base + 6, 116)
    cam.setTarget(new Vector3(110, base, 126))
    view.sync(w, cam)
    anim.draw(w, cam, 0.5, view)
    const ore = scene.getMeshByName('iron_ore') as Mesh
    expect(ore.thinInstanceCount).toBe(1)
    expect(Matrix.FromArray(ore._thinInstanceDataStorage.matrixData!).getTranslation().y).toBeCloseTo(base + 1.02)
  } finally {
    engine.dispose()
  }
})
it('behält bei fehlerhafter Datei und ohne aktiviertes Pilotprofil den bisherigen Miner', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  const fetcher = vi.fn(async () => new Response(new Uint8Array([0, 1, 2, 3])))
  vi.stubGlobal('fetch', fetcher)
  const engine = new NullEngine()
  try {
    const scene = new Scene(engine),
      view = new FactoryView(scene, land('pbr'), 'concept', true)
    const w = new Factory(),
      cam = camera(scene),
      b = machine(w, 27, 31)
    expect(await loadPilotMiner(scene)).toBeNull()
    expect(view.pilotMinerStatus).toBe('fallback')
    view.sync(w, cam)
    expect(view.has(b.id)).toBe(true)
    expect(view.usesPilotMiner(b.id)).toBe(false)
    expect(new FactoryView(new Scene(engine), land('standard'), 'concept', true).pilotMinerStatus).toBe('disabled')
    expect(new FactoryView(new Scene(engine), land('pbr'), 'classic', true).pilotMinerStatus).toBe('disabled')
    expect(new FactoryView(new Scene(engine), land('pbr'), 'concept').pilotMinerStatus).toBe('disabled')
    expect(fetcher).toHaveBeenCalledTimes(1)
  } finally {
    engine.dispose()
  }
})

it('der Bodenpivot und die Trefferfläche stimmen in allen vier Orientierungen', async () => {
  const bytes = await asset()
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(new Uint8Array(bytes))),
  )
  const engine = new NullEngine()
  try {
    const scene = new Scene(engine),
      view = new FactoryView(scene, land('pbr'), 'concept', true)
    const w = new Factory(),
      cam = camera(scene)
    const miners = Array.from({ length: 4 }, (_, rotation) => machine(w, 27 + rotation, 31, rotation))
    expect(await loadPilotMiner(scene)).not.toBeNull()
    view.sync(w, cam)
    for (const miner of miners) {
      const body = scene.getMeshByName('Maschine ' + miner.id)!
      const centre = body.position.clone()
      expect(body.rotation.y).toBeCloseTo((miner.rotation * Math.PI) / 2)
      for (const mesh of [body, ...body.getChildMeshes()]) {
        mesh.computeWorldMatrix(true)
        const bounds = mesh.getBoundingInfo().boundingBox
        expect(bounds.minimumWorld.x).toBeGreaterThan(centre.x - 2.06)
        expect(bounds.maximumWorld.x).toBeLessThan(centre.x + 2.06)
        expect(bounds.minimumWorld.z).toBeGreaterThan(centre.z - 2.06)
        expect(bounds.maximumWorld.z).toBeLessThan(centre.z + 2.06)
      }
      for (const direction of [Vector3.Forward(), Vector3.Right(), Vector3.Backward(), Vector3.Left()]) {
        const origin = centre.add(direction.scale(4)).add(new Vector3(0, 1.2, 0))
        const hit = scene.pickWithRay(
          new Ray(origin, direction.negate(), 4),
          (m) => m.metadata?.building === miner.id && m.isPickable,
        )
        expect(hit?.hit, `Rotation ${miner.rotation}, Richtung ${direction}`).toBe(true)
      }
    }
  } finally {
    engine.dispose()
  }
})

it('Zielen trifft offene Bauten als ganzen Körper, den Boden davor nicht', () => {
  const engine = new NullEngine()
  try {
    const scene = new Scene(engine),
      view = new FactoryView(scene, land('pbr'), 'concept', true),
      w = new Factory(),
      cam = camera(scene),
      pole = machine(w, 27, 31, 0, 'power_pole'),
      behind = machine(w, 27, 33, 0, 'constructor'),
      deck = machine(w, 30, 31, 0, 'deck')
    cam.position.set(110, 6, 116)
    cam.setTarget(new Vector3(110, 0, 126))
    view.sync(w, cam)
    for (const id of [pole.id, behind.id, deck.id]) expect(view.has(id)).toBe(true)
    for (const m of scene.meshes) m.computeWorldMatrix(true)
    const ray = (x: number, y: number) => new Ray(new Vector3(x, y, 120), new Vector3(0, 0, 1), 12)
    // Cell 31 begins at z = 124; the core lies 1 m inside.
    expect(view.bodyOnRay(ray(110.3, 3), 12)).toEqual({ id: pole.id, distance: 5 })
    expect(view.bodyOnRay(ray(110.3, 3), 12, behind.id)?.distance).toBe(12)
    expect(view.bodyOnRay(ray(110.3, 3), 4)).toBeNull()
    expect(view.bodyOnRay(ray(108.4, 3), 12)).toBeNull()
    expect(view.bodyOnRay(ray(110.3, 20), 12)).toBeNull()
    expect(view.bodyOnRay(ray(122, 2), 12)).toBeNull()
  } finally {
    engine.dispose()
  }
})
