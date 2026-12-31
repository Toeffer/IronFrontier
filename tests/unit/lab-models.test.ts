import { readFile } from 'node:fs/promises'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Ray } from '@babylonjs/core/Culling/ray'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Scene } from '@babylonjs/core/scene'
import { afterEach, expect, it, vi } from 'vitest'
import { catalog, portTable, type Kind } from '../../src/data/catalog'
import { fluidLimits, fluidPortsOf } from '../../src/data/fluids'
import { AnimatedFactory } from '../../src/rendering/animated'
import { DeckRails } from '../../src/rendering/deck-rails'
import { FactoryView } from '../../src/rendering/factory'
import { castsShadow, labModels, labPose, labVehicles, litPlate, loadLabModel, runOn } from '../../src/rendering/lab-models'
import { Mesh, type Landscape } from '../../src/rendering/landscape'
import { workshopTile } from '../../src/rendering/nature'
import { SupplyStation, WorkshopDecor } from '../../src/rendering/workshop'
import { homeOf, houseCells, SettlementDecor } from '../../src/rendering/settlement-decor'
import { newSettlement } from '../../src/simulation/settlement'
import { SessionWorld } from '../../src/simulation/objectives'
import { Factory } from '../../src/simulation/production'
import { acceptsSide, directions, outputs, type Building } from '../../src/simulation/world'

// The name board draws on a canvas, which the test engine does not have.
vi.mock('../../src/rendering/surfaces', async (original) => ({ ...(await original<object>()), sign: (scene: Scene) => new Mesh('Schild', scene) }))

const names = Object.keys(labModels) as Kind[],
  // Belts, pipes, tracks and storeys have open ends instead of mouths and are checked on their own.
  small = new Set<Kind>(['belt', 'belt_mk2', 'curve', 'curve_mk2', 'splitter', 'merger', 'lift', 'pipe', 'pipe_curve', 'pipe_tee', 'pipe_riser', 'valve', 'deck', 'stairs', 'wall', 'hand_cart', 'signal_sensor', 'signal_controller', 'road', 'rail_track', 'rail_crossing', 'rail_signal']),
  // The mast has no ports, lamp or footprint to check; its lines are.
  labKinds = names.filter((name) => catalog[name] && !small.has(name) && name !== 'power_pole')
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

// The game takes a hit above 3.95 m for the floor of storey 1; through a joint the player would aim at the cell below.
it('Stahlbühne: Der Boden ist ohne Lücke', async () => {
  vi.stubGlobal('fetch', served())
  const engine = new NullEngine()
  try {
    const { body } = (await loadLabModel(new Scene(engine), 'deck'))!,
      low: string[] = []
    for (let s = -1.95; s < 1.96; s += 0.05)
      for (const [x, z] of [[0, s], [s, 0], [s, s], [s, -1.99], [1.99, s]]) {
        const hit = body.intersects(new Ray(new Vector3(x, 6, z), Vector3.Down(), 12), false)
        if (!((hit.pickedPoint?.y ?? 0) > 3.95)) low.push(x.toFixed(2) + ' ' + z.toFixed(2))
      }
    expect(low).toEqual([])
  } finally {
    engine.dispose()
  }
})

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
    // Every material is a draw call of its own: the far model is one body and at most its glass, and lamps and glass cast no shadow.
    expect(far.subMeshes.length).toBeLessThanOrEqual(2)
    expect(near.subMeshes.filter(castsShadow)).toHaveLength(1)
    // Every part returns to its rest position, stays inside the footprint and leaves the picture with the near model.
    for (const { mesh, motion } of model.parts) {
      if (mesh.getBoundingInfo().boundingSphere.radius < 0.4) expect(mesh.subMeshes.filter(castsShadow)).toEqual([])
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
    const lamp = labModels[kind]!.lamp!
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

it('Maschinen laufen an und aus, halten an Ort und Stelle und stehen bei Pause', () => {
  let run = runOn(undefined, 100, false, 7)
  expect(run).toEqual({ clock: 0, speed: 0, now: 100 })
  for (let now = 101; now <= 105; now++) run = runOn(run, now, true)
  expect(run.speed).toBeCloseTo(1 / 3)
  expect(run.clock).toBeCloseTo(5 / 6) // five ticks at a sixth of the speed on average
  expect(runOn(run, 105, true)).toEqual(run)
  for (let now = 106; now <= 130; now++) run = runOn(run, now, true)
  expect(run.speed).toBe(1)
  const before = run.clock
  for (let now = 131; now <= 170; now++) run = runOn(run, now, false)
  expect(run.speed).toBe(0)
  expect(run.clock - before).toBeCloseTo(12.5) // 25 ticks at half the speed
  // Out of sight for a while: neither a run-up nor a jump backwards.
  expect(runOn(run, 400, true)).toEqual({ clock: run.clock + 230, speed: 1, now: 400 })
  expect(runOn(run, 400, false).clock).toBe(run.clock)
  expect(runOn(undefined, 100, true, 7).clock).toBe(107)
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
      await vi.waitFor(() => expect(view.labKinds.has('constructor')).toBe(true), 20000)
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
      view.animateLab(b, near, 0, true, 0.5)
      expect(slide.position.y).toBeCloseTo(up - 0.55, 3)
      view.animateLab(b, near, 0, false, null)
      expect(slide.position.y).toBeCloseTo(up, 3)
      view.animateLab(b, model.position.add(new Vector3(90, 0, 0)), 0, true, 0.5)
      expect(slide.position.y).toBeCloseTo(up, 3)
    }
  } finally {
    engine.dispose()
  }
})

it('auf der Stahlbühne: nichts hängt unter dem Boden, die Teile bleiben zu sehen', async () => {
  vi.stubGlobal('fetch', served())
  const engine = new NullEngine()
  try {
    const scene = new Scene(engine),
      view = new FactoryView(scene, land(), 'concept', true, true),
      { w, b } = world('constructor'),
      cam = camera(scene)
    b.storey = 1
    view.sync(w, cam)
    await vi.waitFor(() => expect(view.labKinds.has('constructor')).toBe(true), 20000)
    view.sync(w, cam)
    const body = scene.getMeshByName('Maschine ' + b.id) as InstancedMesh,
      low = (mesh: AbstractMesh) => Array.from(mesh.getVerticesData(VertexBuffer.PositionKind)!).reduce((min, v, i) => (i % 3 === 1 ? Math.min(min, v) : min), Infinity)
    expect(low(view.labKinds.get('constructor')!.body)).toBeLessThan(-1)
    for (const mesh of [body.sourceMesh, body.sourceMesh.getLODLevels()[0].mesh!, view['model'](b)]) expect(low(mesh)).toBeGreaterThanOrEqual(0)
    cam.position.copyFrom(body.getBoundingInfo().boundingSphere.centerWorld).addInPlaceFromFloats(0, 0, -15)
    cam.computeWorldMatrix()
    expect(body.getChildMeshes().map((part) => part.getLOD(cam) !== null)).toEqual(labModels.constructor!.moving.flatMap((m) => m.at.map(() => true)))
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
      await vi.waitFor(() => expect(view.labKinds.has(kind)).toBe(true), 20000)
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
      // They run up from rest and begin with a pause; within three seconds something has moved.
      for (let i = 0; i < 30; i++) {
        w.tick += 1
        anim.draw(w, cam, 0, view)
      }
      expect(poses()).not.toEqual(rest)
      // Without its job the miner returns to rest; the depot never has one and stops where it is.
      const stand = () => {
        w.tick += 30
        anim.draw(w, cam, 0, view)
        return poses()
      }
      b.job = null
      b.input = {}
      for (let i = 0; i < 30; i++) {
        w.tick += 1
        anim.draw(w, cam, 0, view)
      }
      const stopped = poses()
      expect(stand()).toEqual(stopped)
      if (kind === 'freight_depot') expect(stopped).not.toEqual(rest)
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

// The templates as the game shows them, with every hand and axis: belts and pipes must reach the edge exactly at their ports.
it.each([...small])('%s: Bauteil passt zu Anschlüssen, Höhen und Achsen des Spiels', async (kind) => {
  vi.stubGlobal('fetch', served())
  const engine = new NullEngine()
  try {
    const scene = new Scene(engine),
      view = new FactoryView(scene, land(), 'concept', true, true),
      { w, b } = world(kind),
      cam = camera(scene)
    view.sync(w, cam)
    await vi.waitFor(() => expect(view.labKinds.has(kind)).toBe(true), 20000)
    const rail = kind.startsWith('rail_'),
      bend = ['curve', 'curve_mk2', 'pipe_curve', 'lift'].includes(kind)
    for (const variant of rail ? ['', 'X', 'C'] : bend ? ['', 'L'] : ['']) {
      const mesh = (view as unknown as { templates: Map<string, Mesh> }).templates.get('lab:' + kind + variant)!,
        left = variant === 'L',
        p = mesh.getVerticesData(VertexBuffer.PositionKind)!,
        { minimum, maximum } = mesh.getBoundingInfo().boundingBox
      expect(mesh.getTotalIndices() / 3).toBeLessThanOrEqual(8000)
      expect(mesh.getLODLevels()).toHaveLength(1)
      expect((mesh.getLODLevels()[0].mesh as Mesh).getTotalIndices() / 3).toBeLessThanOrEqual(900)
      expect(Math.max(-minimum.x, -minimum.z, maximum.x, maximum.z)).toBeLessThan(2.15)
      expect(minimum.y).toBeGreaterThan(-0.1)
      // Highest point of the belt or the middle of the pipe at a side.
      const edge = (side: number, low: number, high: number) => {
          const [dx, dz] = directions[side],
            ys: number[] = [],
            across: number[] = []
          for (let i = 0; i < p.length; i += 3)
            if (p[i] * dx + p[i + 2] * dz > 1.9 && p[i + 1] > low && p[i + 1] < high) {
              ys.push(p[i + 1])
              across.push(p[i] * dz - p[i + 2] * dx)
            }
          expect(ys.length, variant + ' Seite ' + side).toBeGreaterThan(0)
          expect((Math.min(...across) + Math.max(...across)) / 2, variant + ' Seite ' + side).toBeCloseTo(0, 1)
          return [Math.min(...ys), Math.max(...ys)]
        },
        plan = { kind, x: 0, z: 0, rotation: 0, left },
        items = [0, 1, 2, 3].filter((side) => outputs(plan).includes(side) || acceptsSide(plan, side))
      if (!['hand_cart', 'signal_sensor', 'signal_controller'].includes(kind))
        for (const side of items) {
          const up = kind === 'lift' && (left ? side === 2 : side === 0) ? 4 : 0
          expect(edge(side, up + 0.3, up + 0.9)[1]).toBeCloseTo(0.7 + up, 1)
        }
      for (const { side, storey = 0 } of fluidPortsOf(kind, left)) {
        const [low, high] = edge(side, storey * 4 + 0.4, storey * 4 + 1.4)
        expect((low + high) / 2).toBeCloseTo(0.9 + storey * 4, 1)
      }
      // Vehicles stand on the ground, so nothing on their way may be higher than a hand.
      if (rail || kind === 'road')
        for (let i = 0; i < p.length; i += 3) if (Math.max(Math.abs(p[i]), Math.abs(p[i + 2])) < 0.95) expect(p[i + 1]).toBeLessThan(0.2)
      if (kind === 'deck') expect(maximum.y).toBeCloseTo(4, 1)
      // Rails run along z, along x or both; a bent hand turns the winding with the shape.
      if (kind === 'rail_track') {
        const top = (axis: 0 | 2) => p.some((v, i) => i % 3 === 1 && v > 0.17 && Math.abs(p[i - 1 + axis]) > 1.95)
        expect([top(2), top(0)]).toEqual({ '': [true, false], X: [false, true], C: [true, true] }[variant])
      }
      if (left) {
        const area = (m: Mesh) => {
          const v = m.getVerticesData(VertexBuffer.PositionKind)!,
            n = m.getVerticesData(VertexBuffer.NormalKind)!,
            t = m.getIndices()!
          let sum = 0
          for (let i = 0; i < t.length; i += 3) {
            const [a, b, c] = [t[i], t[i + 1], t[i + 2]].map((k) => Vector3.FromArray(v, k * 3))
            sum += Math.sign(Vector3.Dot(Vector3.Cross(b.subtract(a), c.subtract(a)), Vector3.FromArray(n, t[i] * 3)))
          }
          return Math.sign(sum)
        }
        expect(area(mesh)).toBe(area(view.labKinds.get(kind)!.body))
      }
    }
    view.sync(w, cam)
    expect((scene.getMeshByName('Maschine ' + b.id) as InstancedMesh).sourceMesh.name).toContain('Labor')
  } finally {
    engine.dispose()
  }
})

it('Anzeigen: Füllstand wächst vom Boden, Felder leuchten nach Vorrat', () => {
  expect(litPlate(labModels.tank!.show[0], NaN)).toBeNull()
  // Tank and storage bank: every plate grows from its lower edge, on each side together exactly as far as the stock.
  for (const kind of ['tank', 'fuel_storage', 'storage_bank'] as const)
    for (const turn of [0, 2]) {
      const plates = labModels[kind]!.show.filter((s) => (s.turn ?? 0) === turn),
        whole = plates.reduce((sum, s) => sum + s.to - s.from, 0)
      if (kind !== 'fuel_storage' || !turn) expect(plates.length).toBeGreaterThan(0)
      for (const fill of [0, 0.25, 0.7, 1, 1.2]) {
        let share = 0
        for (const s of plates) {
          const lit = litPlate(s, fill)
          if (!lit) continue
          expect(lit.y - lit.h / 2).toBeCloseTo(s.at[1] - s.h / 2)
          share += (lit.h / s.h) * (s.to - s.from)
        }
        if (whole) expect(share / whole).toBeCloseTo(Math.min(1, fill))
      }
    }
  const count = (kind: Kind, stock: number, of = 0) => labModels[kind]!.show.filter((s) => s.of === of && litPlate(s, stock)).length
  // Four windows; three columns of four fields.
  expect([0, 0.01, 0.6, 1].map((s) => count('spent_fuel_store', s))).toEqual([0, 1, 3, 4])
  for (const of of [0, 1, 2]) expect(count('supply_hub', 0.5, of)).toBe(2)
})

it('zeichnet den Vorrat am Labormodell statt an der alten Stelle', async () => {
  vi.stubGlobal('fetch', served())
  const engine = new NullEngine()
  try {
    const scene = new Scene(engine),
      view = new FactoryView(scene, land(), 'concept', true, true),
      anim = new AnimatedFactory(scene, 'concept', true),
      { w, b } = world('tank'),
      cam = camera(scene),
      drawn = (name: string) => (scene.getMeshByName(name) as Mesh).isVisible
    b.fluid = { water: fluidLimits.tank / 2 }
    view.sync(w, cam)
    anim.draw(w, cam, 0, view)
    expect([drawn('Tankfüllstand'), drawn('Labor-Füllstand')]).toEqual([true, false])
    await loadLabModel(scene, 'tank')
    await vi.waitFor(() => expect(view.labKinds.has('tank')).toBe(true))
    view.sync(w, cam)
    anim.draw(w, cam, 0, view)
    expect([drawn('Tankfüllstand'), drawn('Labor-Füllstand')]).toEqual([false, true])
    // Rotation 1 turns the left side (-x), where the window is, to +z.
    const m = (scene.getMeshByName('Labor-Füllstand') as Mesh).thinInstanceGetWorldMatrices()[0].getTranslation()
    expect(m.x).toBeCloseTo(27 * 4 + 2, 1)
    expect(m.z).toBeGreaterThan(31 * 4 + 2.2)
  } finally {
    engine.dispose()
  }
})

it('führt drei Leiter von den Klemmen des Mastes zu denen des Gebäudes', async () => {
  vi.stubGlobal('fetch', served())
  const engine = new NullEngine()
  try {
    const scene = new Scene(engine),
      view = new FactoryView(scene, land(), 'concept', true, true),
      { w, b } = world('smelter'),
      cam = camera(scene),
      ends = () => {
        const p = scene.getMeshByName('Leitungen')!.getVerticesData(VertexBuffer.PositionKind)!
        return Array.from({ length: p.length / 15 }, (_, i) => [Vector3.FromArray(p, i * 15), Vector3.FromArray(p, i * 15 + 12)])
      }
    for (const [x, rotation] of [[31, 1], [35, 3]]) w.index({ ...b, id: w.nextId++, kind: 'power_pole', x, rotation })
    const poles = w.sorted().filter((q) => q.kind === 'power_pole')
    w.lines.push([b.id, poles[0].id], [poles[0].id, poles[1].id])
    view.sync(w, cam)
    expect(ends()).toHaveLength(2)
    await vi.waitFor(() => expect(view.labKinds.has('power_pole') && view.labKinds.has('smelter')).toBe(true), 20000)
    view.sync(w, cam)
    const lines = ends()
    expect(lines).toHaveLength(6)
    // The rotated smelter: head [x, y, z] of the table lies at (z, -x) from its centre.
    const head = labModels.smelter!.head.map(([x, y, z]) => [27 * 4 + 2 + z, y, 31 * 4 + 2 - x])
    for (const [from] of lines.slice(0, 3)) expect(head.some((h) => Vector3.Distance(from, Vector3.FromArray(h)) < 0.01)).toBe(true)
    // Between the masts, which look in opposite directions, every conductor keeps its side.
    for (const [from, to] of lines.slice(3)) {
      expect([from.y, to.y]).toEqual([expect.closeTo(6.3, 3), expect.closeTo(6.3, 3)])
      expect(from.z).toBeCloseTo(to.z, 3)
    }
    expect(new Set(lines.slice(3).map(([from]) => from.z.toFixed(2))).size).toBe(3)
    // The mast of a link between two grids carries the transformer.
    w.gridLinks.push({ a: poles[0].id, b: poles[1].id, enabled: true })
    w.revision++
    view.sync(w, cam)
    expect((scene.getMeshByName('Maschine ' + poles[0].id) as InstancedMesh).sourceMesh.getBoundingInfo().boundingBox.maximum.z).toBeGreaterThan(0.9)
  } finally {
    engine.dispose()
  }
})

it('kreuzt die Leiter bei keiner Lage und Drehung von Mast und Generator', async () => {
  vi.stubGlobal('fetch', served())
  const engine = new NullEngine()
  try {
    const scene = new Scene(engine),
      view = new FactoryView(scene, land(), 'concept', true, true),
      { w, b } = world('generator'),
      cam = camera(scene),
      pole: Building = { ...b, id: w.nextId++, kind: 'power_pole', x: 31 }
    w.index(pole)
    view.sync(w, cam)
    await vi.waitFor(() => expect(view.labKinds.has('power_pole') && view.labKinds.has('generator')).toBe(true), 20000)
    const { attach, syncLines } = view as unknown as { attach(b: Building): Vector3[]; syncLines(w: Factory): void },
      turn = (a: Vector3, c: Vector3, d: Vector3) => (c.x - a.x) * (d.z - a.z) - (c.z - a.z) * (d.x - a.x)
    expect(attach.call(view, pole)).toHaveLength(3)
    view.sync(w, cam)
    w.lines.push([b.id, pole.id])
    for (const [dx, dz] of [[4, 0], [4, 4], [0, 4], [-4, 4], [-3, -5], [2, -6]])
      for (let turns = 0; turns < 16; turns++) {
        Object.assign(pole, { x: b.x + dx, z: b.z + dz, rotation: turns % 4 })
        b.rotation = turns >> 2
        ;(view as unknown as { lineKey: string }).lineKey = ''
        syncLines.call(view, w)
        const p = scene.getMeshByName('Leitungen')!.getVerticesData(VertexBuffer.PositionKind)!,
          lines = [0, 1, 2].map((i) => [Vector3.FromArray(p, i * 15), Vector3.FromArray(p, i * 15 + 12)])
        for (const [i, k] of [[0, 1], [0, 2], [1, 2]]) {
          const [[a, c], [d, e]] = [lines[i], lines[k]]
          expect(turn(a, c, d) * turn(a, c, e) < -0.01 && turn(d, e, a) * turn(d, e, c) < -0.01, [dx, dz, turns, i, k].join()).toBe(false)
        }
      }
  } finally {
    engine.dispose()
  }
})

it('kennt für jedes Gebäude mit Stromverbrauch die Klemmen am Dach', () => {
  for (const kind of [...names, 'generator', 'coal_generator', 'storage_bank', 'reactor'] as Kind[])
    if (catalog[kind] && (catalog[kind].mw > 0 || ['generator', 'coal_generator', 'storage_bank', 'reactor'].includes(kind))) expect(labModels[kind]!.head, kind).toHaveLength(3)
})

it.each([...labVehicles])('%s: steht auf dem Boden und passt in Länge und Spur', async (name) => {
  vi.stubGlobal('fetch', served())
  const engine = new NullEngine()
  try {
    const { body, parts } = (await loadLabModel(new Scene(engine), name))!,
      { minimum, maximum } = body.getBoundingInfo().boundingBox,
      train = !name.includes('truck')
    // The far model shows its own wheels at rest.
    const far = (body.getLODLevels()[0].mesh as Mesh).getVerticesData(VertexBuffer.PositionKind)!
    expect(Math.min(...far.filter((_, i) => i % 3 === 1))).toBeLessThan(0.19)
    // One wheel per side, shown at every axle.
    expect(parts).toHaveLength(2)
    expect(body.getTotalIndices() / 3).toBeLessThanOrEqual(6500)
    for (const { mesh } of parts) expect(mesh.getTotalIndices() / 3).toBeLessThanOrEqual(1500)
    // Trains roll on the rails (0.19 m), the flanges reach a little lower; trucks stand on the road (0.105 m), not in it.
    for (const { mesh, motion } of parts) {
      const box = mesh.getBoundingInfo().boundingBox,
        low = motion.at[0][1] + box.minimum.y
      expect(low).toBeGreaterThan(train ? 0.14 : 0.085)
      expect(low).toBeLessThan(train ? 0.19 : 0.115)
      expect(motion.at).toHaveLength(train ? 4 : 3)
      expect(motion.axis).toEqual([1, 0, 0])
      // Round, and one turn is as long as its circumference.
      expect(box.maximum.y - box.minimum.y).toBeCloseTo(box.maximum.z - box.minimum.z, 1)
      expect(motion.period / Math.PI).toBeCloseTo(train ? 0.64 : 0.7, 1)
    }
    // Wagons follow each other every 3.6 m; couplers may touch.
    expect(maximum.z - minimum.z).toBeLessThan(name.includes('wagon') ? 3.75 : 3.9)
    expect(Math.max(maximum.x, -minimum.x)).toBeLessThan(1)
    // Without its containers a wagon is flat; the truck keeps its cab.
    if (name === 'vehicle_wagon_empty') expect(maximum.y).toBeLessThan(1.3)
  } finally {
    engine.dispose()
  }
})

it('tauscht fahrende LKW nach dem Laden aus und zeigt die Ladung', async () => {
  vi.stubGlobal('fetch', served())
  const engine = new NullEngine()
  try {
    const { decode } = await import('../../src/persistence/schema'),
      { networkSave } = await import('../fixtures/network'),
      { w } = { w: decode(networkSave('lkw').save).world },
      scene = new Scene(engine),
      view = new FactoryView(scene, land(), 'concept', true, true),
      cam = camera(scene),
      sources = () => w.vehicles.flatMap((v) => scene.getMeshesById((v.wagons ? 'Waggon ' : 'LKW ') + v.id)).map((m) => (m as InstancedMesh).sourceMesh.name)
    cam.position.set(w.sorted()[0].x * 4, 8, w.sorted()[0].z * 4)
    view.sync(w, cam)
    view.moveTrucks(w, 0)
    expect(view.vehicleMeshes).toBe(4)
    expect(sources().some((name) => name.includes('Labor'))).toBe(false)
    await Promise.all(labVehicles.map((name) => loadLabModel(scene, name)))
    await vi.waitFor(() => {
      view.moveTrucks(w, 0)
      expect(sources().every((name) => name.includes('Labor'))).toBe(true)
    })
    expect(view.vehicleMeshes).toBe(4)
    expect(sources()).toContain('vehicle_truck Labor')
    // A step forward turns the wheels forward: the top of the wheel moves ahead.
    const truck = w.vehicles.find((v) => !v.wagons)!,
      mesh = scene.getMeshByName('LKW ' + truck.id)!,
      wheel = mesh.getChildMeshes()[0],
      { drive } = view as unknown as { drive(m: unknown, x: number, y: number, z: number): void },
      top = () => new Vector3(0, 1, 0).applyRotationQuaternion(wheel.rotationQuaternion!)
    expect(mesh.getChildMeshes()).toHaveLength(6)
    // Stop at a whole turn first, so that the next step starts with the wheel upright.
    const rolling = (view as unknown as { wheels: WeakMap<object, { way: number }> }).wheels.get(mesh)!
    rolling.way = 0
    drive.call(view, mesh, mesh.position.x + 0.2, mesh.position.y, mesh.position.z)
    expect(top().z).toBeGreaterThan(0.4)
    expect(top().y).toBeGreaterThan(0.7)
    // Wagons standing in their locomotive stay hidden until they trail it.
    const shown = () => w.vehicles.flatMap((v) => scene.getMeshesById('Waggon ' + v.id)).map((m) => m.isEnabled())
    expect(shown()).toHaveLength(4)
    expect(shown()).toContain(false)
    for (let i = 0; i < 4000 && !shown().includes(true); i++) {
      w.step()
      view.moveTrucks(w, 0)
    }
    expect(shown()).toContain(true)
  } finally {
    engine.dispose()
  }
})

it('Bühnengeländer: das Labormodell ersetzt den Bausatz und bleibt bei fehlender Datei aus', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  const engine = new NullEngine()
  try {
    for (const found of [true, false]) {
      vi.stubGlobal('fetch', found ? served() : vi.fn(async () => new Response('', { status: 404 })))
      const scene = new Scene(engine),
        rails = new DeckRails(scene, true, true),
        { w } = world('deck'),
        kit = () => scene.getMeshByName('Deckgeländer') as Mesh
      const deck = w.sorted()[0]
      w.floors.set(deck.z * w.spec.width + deck.x, deck)
      rails.update(w)
      const old = kit()
      expect(old.thinInstanceCount).toBe(4)
      await loadLabModel(scene, 'deck_rail')
      await Promise.resolve()
      rails.update(w)
      expect(old.isDisposed()).toBe(found)
      expect(kit().thinInstanceCount).toBe(4)
      if (!found) continue
      const { minimum, maximum } = kit().getRawBoundingInfo().boundingBox
      expect(maximum.x - minimum.x).toBeCloseTo(4, 0)
      expect(maximum.y).toBeCloseTo(1.1, 1)
      expect(minimum.y).toBeCloseTo(0, 1)
      // Nothing stays behind when the last deck goes in the moment the file arrives.
      const late = new DeckRails(scene, true, true)
      kit().dispose()
      late.update(w)
      await loadLabModel(scene, 'deck_rail')
      await Promise.resolve()
      late.update(null)
      expect(scene.getMeshByName('Deckgeländer')).toBeNull()
    }
  } finally {
    engine.dispose()
  }
})

// The station at the start and the workshop beside it: the lab models take over from the kit, on the same cells.
it('Versorgungsstation und Feldwerkstatt wechseln ins neue Aussehen', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  const engine = new NullEngine()
  try {
    for (const found of [true, false]) {
      vi.stubGlobal('fetch', found ? served() : vi.fn(async () => new Response('', { status: 404 })))
      const scene = new Scene(engine),
        hall = new Mesh('Kit', scene),
        board = new Mesh('Schild', scene)
      hall.position.set(100, 3, 60)
      hall.metadata = { station: true }
      const view = new SupplyStation(scene, { station: { hall, board }, shadow: land().shadow } as unknown as Landscape)
      await loadLabModel(scene, 'station')
      await Promise.resolve()
      expect(hall.isVisible).toBe(!found)
      expect(board.isEnabled()).toBe(!found)
      if (found) {
        const body = scene.getMeshByName('Station')!,
          antenna = () => body.getChildMeshes().map((m) => m.computeWorldMatrix(true).asArray().join())
        body.computeWorldMatrix(true)
        const { minimumWorld: lo, maximumWorld: hi } = body.getBoundingInfo().boundingBox
        expect(body.metadata).toEqual({ station: true })
        expect(body.isPickable).toBe(true)
        expect(Math.min(lo.x - 98, lo.z - 58, 102 - hi.x, 62 - hi.z)).toBeGreaterThan(-0.4)
        expect(hi.y).toBeGreaterThan(6)
        view.update(0)
        const before = antenna()
        view.update(40)
        expect(antenna()).not.toEqual(before)
      }
      for (const stage of [1, 2, 3, 4]) {
        const decor = new WorkshopDecor(scene, true, true)
        decor.update(stage)
        await loadLabModel(scene, `workshop${Math.min(3, stage) as 1 | 2 | 3}`)
        await Promise.resolve()
        decor.update(stage)
        const shown = scene.getMeshByName('Feldwerkstatt') as Mesh,
          tile = workshopTile()!
        expect(shown.thinInstanceCount).toBe(found ? 0 : 1)
        if (found) {
          shown.computeWorldMatrix(true)
          const { minimumWorld: lo, maximumWorld: hi } = shown.getBoundingInfo().boundingBox
          expect(Math.min(lo.x - tile.x * 4, lo.z - tile.z * 4, tile.x * 4 + 4 - hi.x, tile.z * 4 + 4 - hi.z)).toBeGreaterThan(0)
          expect(Math.abs(lo.y)).toBeLessThan(0.1)
          expect(shown.getLODLevels()).toEqual([])
        }
        decor.update(-1)
        expect(scene.getMeshByName('Feldwerkstatt')).toBeNull()
      }
    }
  } finally {
    engine.dispose()
  }
})

// D-109: three homes around a supply hub, inside the body that stops the player; without their files the kit house stays.
it('Wohnhäuser der Siedler wechseln ins neue Aussehen', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  const engine = new NullEngine()
  try {
    const w = new SessionWorld(false),
      hub: Building = { id: w.nextId++, kind: 'supply_hub', x: 30, z: 30, rotation: 0, left: false, recipe: null, input: {}, output: {}, job: null, slots: [], cursor: 0 }
    w.index(hub)
    w.settlements = [{ ...newSettlement(hub.id, 'east'), population: 250 }]
    const cells = houseCells(w)
    expect(new Set(cells.map(homeOf)).size).toBe(3)
    for (const found of [true, false]) {
      vi.stubGlobal('fetch', found ? served() : vi.fn(async () => new Response('', { status: 404 })))
      const scene = new Scene(engine),
        decor = new SettlementDecor(scene, true, true),
        shown = (name: string) => scene.meshes.filter((m) => m.name === name)
      decor.update(w)
      expect(shown('Wohnhäuser')).toHaveLength(1)
      await Promise.all((['house1', 'house2', 'house3'] as const).map((k) => loadLabModel(scene, k)))
      await Promise.resolve()
      decor.update(w)
      expect(shown('Wohnhäuser')).toHaveLength(found ? 0 : 1)
      expect(shown('Wohnhaus')).toHaveLength(found ? cells.length : 0)
      for (const [i, house] of shown('Wohnhaus').entries()) {
        house.computeWorldMatrix(true)
        const x = cells[i].x * 4 + 2,
          z = cells[i].z * 4 + 2,
          { minimumWorld: lo, maximumWorld: hi } = house.getBoundingInfo().boundingBox
        expect(house.isPickable).toBe(false)
        // Rock, step and planters stay inside the cell.
        expect(Math.min(lo.x - x, lo.z - z, x - hi.x, z - hi.z)).toBeGreaterThan(-2.4)
        expect(hi.y - house.position.y).toBeGreaterThan(2.6)
        expect(decor.blocks(x, z)).toBe(true)
      }
      decor.update(null)
      expect(shown('Wohnhaus').length + shown('Wohnhäuser').length).toBe(0)
    }
  } finally {
    engine.dispose()
  }
})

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
