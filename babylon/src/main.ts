// Babylon lab entry. URL parameters (mirror godot/scripts/main.gd):
//   ?mode=play                     free camera (WASD + mouse after click), world + running line
//   ?mode=shot&shot=01_miner_mittag  frozen time + camera preset; sets window.__labDone for the runner's screenshot
//   ?mode=bench&scene=S300&run=1   10 s warm-up + 60 s flight; report in window.__labReport
//   &engine=webgpu|webgl2          default webgpu
import {
  Engine, Scene, SceneInstrumentation, UniversalCamera, Vector3, WebGPUEngine,
} from '@babylonjs/core'
import { LabSim } from './sim'
import { Field, LIGHT_SCALE, LineView, Rig, buildTerrain, buildVegetation, buildWater, type World } from './world'

const q = new URLSearchParams(location.search)
const mode = q.get('mode') ?? 'play'
const w = window as any
for (const k of Object.keys(LIGHT_SCALE) as (keyof typeof LIGHT_SCALE)[]) if (q.get('ls_' + k)) LIGHT_SCALE[k] = Number(q.get('ls_' + k)) // calibration probe

async function createEngine(canvas: HTMLCanvasElement): Promise<{ engine: Engine; backend: string; adapter: any }> {
  if ((q.get('engine') ?? 'webgpu') === 'webgpu' && (await WebGPUEngine.IsSupportedAsync)) {
    const engine = new WebGPUEngine(canvas, { antialias: true, powerPreference: 'high-performance', adaptToDeviceRatio: false })
    await engine.initAsync()
    const info = (engine as any)._adapter?.info ?? {}
    return { engine: engine as unknown as Engine, backend: 'webgpu', adapter: { vendor: info.vendor, architecture: info.architecture, device: info.device, description: info.description } }
  }
  const engine = new Engine(canvas, true, { powerPreference: 'high-performance', adaptToDeviceRatio: false })
  return { engine, backend: 'webgl2', adapter: engine.getGlInfo() }
}

function camera(scene: Scene, world: World): UniversalCamera {
  const cam = new UniversalCamera('cam', new Vector3(0, 10, 0), scene)
  cam.fov = (world.render.fov_v_deg * Math.PI) / 180
  cam.minZ = world.render.near
  cam.maxZ = world.render.far
  return cam
}

function pose(cam: UniversalCamera, pos: number[], target: number[]): void {
  cam.position.set(pos[0], pos[1], pos[2])
  cam.setTarget(new Vector3(target[0], target[1], target[2]))
}

function flightAt(keys: any[], t: number): [number[], number[]] {
  for (let i = 0; i < keys.length - 1; i++)
    if (t >= keys[i].t && t <= keys[i + 1].t) {
      const u = (t - keys[i].t) / Math.max(1e-6, keys[i + 1].t - keys[i].t)
      const l = (a: number[], b: number[]) => a.map((v, n) => v + (b[n] - v) * u)
      return [l(keys[i].pos, keys[i + 1].pos), l(keys[i].target, keys[i + 1].target)]
    }
  const last = keys[keys.length - 1]
  return [last.pos, last.target]
}

async function buildWorld(scene: Scene, world: World, withLine: boolean) {
  const rig = new Rig(scene, world, withLine ? world.work_lights : [])
  const terrain = buildTerrain(scene, world)
  buildWater(scene, world)
  const veg = await buildVegetation(scene, world)
  veg.meshes.forEach((m) => rig.shadows.addShadowCaster(m))
  rig.shadows.addShadowCaster(terrain)
  if (q.get('noshadow')) terrain.receiveShadows = false // calibration probe
  let line: LineView | undefined
  let sim: LabSim | undefined
  if (withLine) {
    sim = new LabSim()
    line = new LineView(scene, sim)
    await line.setup(world.line, rig.shadows)
  }
  return { rig, line, sim, instances: veg.instances }
}

async function main(): Promise<void> {
  const canvas = document.getElementById('c') as HTMLCanvasElement
  const { engine, backend, adapter } = await createEngine(canvas)
  const scene = new Scene(engine)
  const world: World = await (await fetch('./world/world.json')).json()
  const cam = camera(scene, world)
  addEventListener('resize', () => engine.resize())

  if (mode === 'bench') {
    const name = q.get('scene') ?? 'S300'
    const spec = world.scenes[name]
    let field: Field | undefined
    let line: LineView | undefined
    let rig: Rig
    if (spec.field) {
      rig = new Rig(scene, world, [])
      field = new Field()
      await field.setup(scene, spec.field[0], spec.field[1], world.field.spacing)
      field.casters(scene).forEach((m) => rig.shadows.addShadowCaster(m))
    } else ({ rig, line } = await buildWorld(scene, world, spec.line))
    rig.setTime(12)
    const keys = world.flights[spec.flight]
    const p0 = flightAt(keys, 0)
    pose(cam, p0[0], p0[1])
    await scene.whenReadyAsync()
    scene.render()
    const loadMs = performance.now()
    const instr = new SceneInstrumentation(scene)
    instr.captureFrameTime = false
    const frames: number[] = []
    const samples: any[] = []
    let phase = 0
    let start = performance.now()
    let nextSample = 1
    engine.runRenderLoop(() => {
      const t = (performance.now() - start) / 1000
      if (phase === 0 && t >= 10) {
        phase = 1
        start = performance.now()
        return
      }
      if (phase === 1 && t >= 60) {
        engine.stopRenderLoop()
        w.__labReport = {
          app: 'babylon', scene: name, run: q.get('run') ?? '1', engine: `Babylon.js ${Engine.Version}`, backend, adapter,
          viewport: [engine.getRenderWidth(), engine.getRenderHeight()], load_ms_to_first_frame: Math.round(loadMs),
          created_instances: field ? field.created : line ? world.line.length : 0, frame_timestamps_us: frames, samples,
        }
        return
      }
      const [pos, target] = flightAt(keys, t)
      pose(cam, pos, target)
      if (field) field.animate(t)
      else line?.animate(t)
      scene.render()
      if (phase === 1) {
        frames.push(Math.round(performance.now() * 1000))
        if (t >= nextSample) {
          nextSample += 1
          samples.push({
            t: +t.toFixed(2), draw_calls: instr.drawCallsCounter.current, active_meshes: scene.getActiveMeshes().length,
            active_indices: scene.getActiveIndices(), js_heap_mb: +(((performance as any).memory?.usedJSHeapSize ?? 0) / 1048576).toFixed(1),
          })
        }
      }
    })
    return
  }

  const { rig, line, sim } = await buildWorld(scene, world, true)
  if (mode === 'shot') {
    const name = q.get('shot')!
    const c = world.cameras[name]
    rig.setTime(Number(q.get('time') ?? c.time))
    for (let i = 0; i < (name.startsWith('03') ? 400 : 60); i++) sim!.step()
    line!.onTick()
    line!.update(0.016)
    pose(cam, c.pos, c.target)
    await scene.whenReadyAsync()
    let n = 0
    engine.runRenderLoop(() => {
      line!.update(0)
      scene.render()
      if (++n === 90) {
        engine.stopRenderLoop()
        w.__labDone = { backend, adapter, size: [engine.getRenderWidth(), engine.getRenderHeight()] }
      }
    })
    return
  }

  // play: free camera at the start point, line simulation in real time, accelerated day.
  const s = world.start
  pose(cam, [s[0], 14, s[1]], [182, 13, 258])
  cam.keysUp = [87]
  cam.keysDown = [83]
  cam.keysLeft = [65]
  cam.keysRight = [68]
  cam.speed = 0.5
  cam.attachControl(canvas, true)
  canvas.addEventListener('click', () => canvas.requestPointerLock())
  engine.runRenderLoop(() => {
    const dt = engine.getDeltaTime() / 1000
    line!.acc += dt
    while (line!.acc >= 1 / LabSim.TPS) {
      line!.acc -= 1 / LabSim.TPS
      sim!.step()
      line!.prev = line!.cur
      line!.cur = sim!.itemSlots()
    }
    line!.update(dt)
    rig.setTime(rig.hours + (dt * 24) / 240)
    scene.render()
  })
}

main().catch((e) => {
  console.error(e)
  w.__labError = String(e?.stack ?? e)
})
