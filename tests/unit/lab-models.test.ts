import { readFile } from 'node:fs/promises'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import type { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Scene } from '@babylonjs/core/scene'
import { afterEach, expect, it, vi } from 'vitest'
import { catalog, portTable, type Kind } from '../../src/data/catalog'
import { fluidPortsOf } from '../../src/data/fluids'
import { AnimatedFactory } from '../../src/rendering/animated'
import { FactoryView } from '../../src/rendering/factory'
import { labModels, labPose, loadLabModel } from '../../src/rendering/lab-models'
import { Mesh, type Landscape } from '../../src/rendering/landscape'
import { Factory } from '../../src/simulation/production'
import { acceptsSide, directions, outputs, type Building } from '../../src/simulation/world'

const labKinds = Object.keys(labModels) as Kind[]
const land = () => ({ quality: 'pbr', shadow: { addShadowCaster: vi.fn(), removeShadowCaster: vi.fn() } }) as unknown as Landscape
const served = () =>
  vi.fn(async (url: string) => new Response(new Uint8Array(await readFile(new URL('../../public/' + url.slice(2), import.meta.url)))))

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function world(kind: Kind) {
  const w = new Factory()
  const b: Building = { id: w.nextId++, kind, x: 27, z: 31, rotation: 1, left: false, recipe: null, input: {}, output: {}, job: null, cursor: 0, slots: [] }
  w.index(b)
  return { w, b }
}
function camera(scene: Scene) {
  const cam = new FreeCamera('Test', new Vector3(110, 8, 100), scene)
  cam.setTarget(new Vector3(110, 0, 130))
  cam.maxZ = 100
  return cam
}

// Every port of the game must have its mouth in the model: at the edge of the cell and centred on its line.
it.each(labKinds)('%s: Größe, Fernmodell und Anschlüsse passen zum Spiel', async (kind) => {
  vi.stubGlobal('fetch', served())
  const engine = new NullEngine()
  try {
    const model = (await loadLabModel(new Scene(engine), kind))!
    expect(model).not.toBeNull()
    const near = model.body
    const size = catalog[kind].size,
      [level] = near.getLODLevels(),
      far = level.mesh as Mesh,
      p = near.getVerticesData(VertexBuffer.PositionKind)!
    expect(near.getTotalIndices() / 3).toBeLessThanOrEqual([0, 17500, 29000, 43000][size])
    expect(far.getTotalIndices() / 3).toBeLessThanOrEqual(5000)
    // Every part returns to its rest position, stays inside the footprint and leaves the picture with the near model.
    for (const { mesh, motion } of model.parts) {
      const [first, last] = [motion.path[0], motion.path.at(-1)!]
      expect([first[0], last[0]]).toEqual([0, 1])
      for (const pose of [first.slice(1), last.slice(1)]) {
        for (const d of pose.slice(0, 3)) expect(d).toBeCloseTo(0, 3)
        // Equal places repeat every 60 degrees on the casting table.
        expect(Math.abs(Math.sin((pose[3] * 6) / 2))).toBeLessThan(0.01)
      }
      expect(motion.path.every((key, i) => !i || key[0] > motion.path[i - 1][0])).toBe(true)
      const { minimum, maximum } = mesh.getBoundingInfo().boundingBox
      for (const at of motion.at)
        for (const key of motion.path) {
          expect(at[0] + key[1] + minimum.x, 'x').toBeGreaterThan(-size * 2 - 0.3)
          expect(at[0] + key[1] + maximum.x, 'x').toBeLessThan(size * 2 + 0.3)
          expect(at[2] + key[3] + minimum.z, 'z').toBeGreaterThan(-size * 2 - 0.3)
          expect(at[2] + key[3] + maximum.z, 'z').toBeLessThan(size * 2 + 0.3)
        }
    }
    expect(model.ghost.getTotalIndices()).toBe(near.getTotalIndices() + model.parts.reduce((n, { mesh, motion }) => n + mesh.getTotalIndices() * motion.at.length, 0))
    const lamp = labModels[kind]!.lamp
    expect(lamp[1]).toBeLessThanOrEqual(near.getBoundingInfo().boundingBox.maximum.y + 0.01)
    const mouth = (u: number, v: number, side: number, low: number, high: number, half: number) => {
      const c = (size - 1) / 2,
        [dx, dz] = directions[side],
        across: number[] = []
      for (let i = 0; i < p.length; i += 3) {
        const x = p[i] - (u - c) * 4,
          z = p[i + 2] - (v - c) * 4,
          out = x * dx + z * dz,
          line = x * dz - z * dx
        if (out > 1.8 && out < 2.25 && Math.abs(line) < 1.0 && p[i + 1] > low && p[i + 1] < high) across.push(line)
      }
      // The frame reaches equally far to both sides; a mouth beside the line (0.55 m in the lab) ends at the line.
      expect(Math.min(...across), `Seite ${side}`).toBeLessThan(-half)
      expect(Math.max(...across), `Seite ${side}`).toBeGreaterThan(half)
    }
    const local = { kind, x: 0, z: 0, rotation: 0, left: false }
    const items = size > 1 ? (portTable[kind] ?? []) : [0, 1, 2, 3].filter((side) => outputs(local).includes(side) || acceptsSide(local, side)).map((side) => ({ u: 0, v: 0, side }))
    for (const { u, v, side } of items) mouth(u, v, side, 0.75, 1.4, 0.4)
    for (const { u, v, side } of fluidPortsOf(kind)) mouth(u, v, side, 0.65, 1.15, 0.17)
  } finally {
    engine.dispose()
  }
})

it('ersetzt das Bausatzmodell erst nach dem Laden und nur mit eingeschaltetem Labor', async () => {
  const fetcher = served()
  vi.stubGlobal('fetch', fetcher)
  const engine = new NullEngine()
  try {
    for (const lab of [false, true]) {
      const scene = new Scene(engine),
        view = new FactoryView(scene, land(), 'concept', true, lab),
        { w, b } = world('constructor'),
        cam = camera(scene)
      view.sync(w, cam)
      const kit = scene.getMeshByName('Maschine ' + b.id)!
      if (!lab) {
        await vi.waitFor(() => expect(view.pilotMinerStatus).toBe('ready'), 20000)
        expect(fetcher.mock.calls.some(([url]) => url.includes('labor/'))).toBe(false)
        continue
      }
      await loadLabModel(scene, 'constructor')
      expect(fetcher.mock.calls.filter(([url]) => url.includes('labor/'))).toHaveLength(1)
      view.sync(w, cam)
      expect(kit.isDisposed()).toBe(true)
      expect(view.labKinds.has('constructor')).toBe(true)
      const model = scene.getMeshByName('Maschine ' + b.id)!
      expect(model.metadata.building).toBe(b.id)
      expect(model.rotation.y).toBeCloseTo(Math.PI / 2)
      expect(view.pilotLamps.get('constructor')).toEqual(labModels.constructor!.lamp)
      // The slide of the press: up at rest, down in the middle of the job, untouched beyond the near model.
      const [slide] = model.getChildMeshes(),
        up = labModels.constructor!.moving[0].at[0][1],
        near = model.position.add(new Vector3(0, 0, -10))
      expect(slide.metadata.building).toBe(b.id)
      view.animateLab(b, near, 0, 0.5)
      expect(slide.position.y).toBeCloseTo(up - 0.55, 3)
      view.animateLab(b, near, null, null)
      expect(slide.position.y).toBeCloseTo(up, 3)
      view.animateLab(b, model.position.add(new Vector3(90, 0, 0)), 0, 0.5)
      expect(slide.position.y).toBeCloseTo(up, 3)
    }
  } finally {
    engine.dispose()
  }
})

// These kinds have no status lamp; the parts must still move while the building is in use, and rest otherwise.
it.each([['fuel_miner', (b: Building) => (b.job = { remaining: 20 } as Building['job'])], ['freight_depot', (b: Building) => (b.input = { iron_plate: 5 })]] as [Kind, (b: Building) => void][])(
  '%s: bewegt sich nur im Betrieb und verschwindet mit dem Nahmodell',
  async (kind, start) => {
    vi.stubGlobal('fetch', served())
    const engine = new NullEngine()
    try {
      const scene = new Scene(engine),
        view = new FactoryView(scene, land(), 'concept', true, true),
        anim = new AnimatedFactory(scene, 'concept', true),
        { w, b } = world(kind),
        cam = camera(scene)
      view.sync(w, cam)
      await loadLabModel(scene, kind)
      view.sync(w, cam)
      const body = scene.getMeshByName('Maschine ' + b.id) as InstancedMesh,
        parts = body.getChildMeshes() as InstancedMesh[],
        poses = () => parts.map((p) => [...p.position.asArray(), ...p.rotationQuaternion!.asArray()].map((n) => n.toFixed(4)).join())
      cam.position.copyFrom(body.position).addInPlaceFromFloats(0, 5, -20)
      anim.draw(w, cam, 0, view)
      const rest = poses()
      w.tick += 37
      anim.draw(w, cam, 0, view)
      expect(poses()).toEqual(rest)
      start(b)
      w.tick += 1
      anim.draw(w, cam, 0, view)
      expect(poses()).not.toEqual(rest)
      // From every side the parts change over together with the building.
      for (const distance of [20, view.labKinds.get(kind)!.reach - 1, view.labKinds.get(kind)!.reach + 1, 90])
        for (const [dx, dz] of directions) {
          cam.position.copyFrom(body.getBoundingInfo().boundingSphere.centerWorld).addInPlaceFromFloats(dx * distance, 0, dz * distance)
          cam.computeWorldMatrix()
          const near = body.getLOD(cam) === view.labKinds.get(kind)!.body
          for (const part of parts) expect(part.getLOD(cam) !== null, distance + ' m').toBe(near)
        }
    } finally {
      engine.dispose()
    }
  },
)

it('läuft gerade zwischen den Stützstellen einer Bewegung', () => {
  const path = [[0, 0, 0, 0, 0], [0.5, 1, 2, 3, 4], [1, 0, 0, 0, 0]] as [number, number, number, number, number][]
  expect(labPose(path, 0)).toEqual([0, 0, 0, 0])
  expect(labPose(path, 0.25)).toEqual([0.5, 1, 1.5, 2])
  expect(labPose(path, 0.5)).toEqual([1, 2, 3, 4])
  expect(labPose(path, 1)).toEqual([0, 0, 0, 0])
})

it('behält das Bausatzmodell, wenn die Datei fehlt', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 404 })))
  const engine = new NullEngine()
  try {
    const scene = new Scene(engine),
      view = new FactoryView(scene, land(), 'concept', true, true),
      { w, b } = world('constructor'),
      cam = camera(scene)
    view.sync(w, cam)
    expect(await loadLabModel(scene, 'constructor')).toBeNull()
    view.sync(w, cam)
    expect(view.labKinds.size).toBe(0)
    expect(view.has(b.id)).toBe(true)
  } finally {
    engine.dispose()
  }
})
