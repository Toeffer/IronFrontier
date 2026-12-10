import type { Scene } from '@babylonjs/core/scene'
import type { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Mesh, CreateBox, CreateCylinder, CreateIcoSphere, material } from './landscape'
import { items, catalog, type Item } from '../data/catalog'
import type { Factory } from '../simulation/production'
import { directions, fastBelt, outputs, type Building } from '../simulation/world'
const palette: Record<Item, string> = {
  iron_ore: '#88898d',
  copper_ore: '#b96941',
  iron_ingot: '#c4cfce',
  copper_ingot: '#db885b',
  iron_plate: '#c3cfda',
  iron_rod: '#a1b7bb',
  copper_wire: '#e79657',
  coal: '#2b2e31',
  limestone: '#d8d2bd',
  coke: '#5c5853',
  concrete: '#a7a59e',
  steel_ingot: '#8e9aa0',
  slag: '#4a4137',
  aggregate: '#9b8f7d',
  steel_plate: '#aab5bb',
  steel_beam: '#7f8c93',
  screw: '#b8b0a0',
  gear: '#6f7a80',
  frame: '#56636a',
  cable: '#3c4a52',
  copper_coil: '#d4753e',
  rotor: '#5d6b73',
  stator: '#8a6a4a',
  electric_motor: '#4f6a6e',
}
class Pool {
  data = new Float32Array(16 * 32)
  count = 0
  constructor(public mesh: Mesh) {
    mesh.alwaysSelectAsActiveMesh = true
    mesh.isPickable = false
    mesh.isVisible = false
    mesh.thinInstanceSetBuffer('matrix', this.data, 16, false)
  }
  put(x: number, y: number, z: number, angle = 0) {
    if (this.count * 16 >= this.data.length) {
      const a = new Float32Array(this.data.length * 2)
      a.set(this.data)
      this.data = a
      this.mesh.thinInstanceSetBuffer('matrix', a, 16, false)
    }
    const i = this.count++ * 16,
      c = Math.cos(angle),
      s = Math.sin(angle)
    this.data[i] = c
    this.data[i + 2] = -s
    this.data[i + 5] = 1
    this.data[i + 8] = s
    this.data[i + 10] = c
    this.data[i + 12] = x
    this.data[i + 13] = y
    this.data[i + 14] = z
    this.data[i + 15] = 1
  }
  flush() {
    this.mesh.isVisible = this.count > 0
    this.mesh.thinInstanceCount = this.count
    if (this.count) this.mesh.thinInstanceBufferUpdated('matrix')
    this.count = 0
  }
}
type Point = { x: number; z: number }
type Path = { item: Item; points: Point[]; fast: boolean }
// Position along a path in [0, 1]. Band Mk2 paths follow the 2- and 3-tick simulation steps.
export function segment(tick: number, fraction: number, fast: boolean) {
  const r = tick % 5
  if (!fast) return Math.min(1, (r + fraction) / 5)
  return Math.min(1, r < 2 ? (r + fraction) / 2 : (r - 2 + fraction) / 3)
}
function track(b: Building, t: number): Point {
  let x = 0,
    z = 4 * t - 2
  if (b.kind === 'curve' || b.kind === 'curve_mk2') {
    x = (b.left ? -1 : 1) * 2 * t * t
    z = -2 * (1 - t) * (1 - t)
  }
  const a = (b.rotation * Math.PI) / 2
  return {
    x: 4 * b.x + 2 + x * Math.cos(a) + z * Math.sin(a),
    z: 4 * b.z + 2 + z * Math.cos(a) - x * Math.sin(a),
  }
}
function port(b: Building, direction: number, distance: number): Point {
  const [dx, dz] = directions[direction]
  return { x: 4 * b.x + 2 + dx * distance, z: 4 * b.z + 2 + dz * distance }
}
function samples(path: (t: number) => Point) {
  return Array.from({ length: 5 }, (_, i) => path(i / 4))
}
function junction(b: Building) {
  return b.kind === 'splitter' || b.kind === 'merger'
}
export class AnimatedFactory {
  private goods = new Map<Item, Pool>()
  private live: Pool
  private off: Pool
  private arm: Pool
  private paths: Path[] = []
  private owner: Factory | null = null
  private updated = -1
  private revision = -1
  visible = 0
  constructor(s: Scene) {
    for (const k of items) {
      const m = k.endsWith('ore')
        ? CreateIcoSphere(k, { subdivisions: 1, flat: true, radius: 0.35 }, s)
        : k === 'copper_wire'
          ? CreateCylinder(k, { height: 0.32, diameter: 0.55, tessellation: 12 }, s)
          : CreateBox(
              k,
              {
                width: k === 'iron_rod' ? 0.18 : 0.57,
                height: k === 'iron_plate' ? 0.09 : 0.21,
                depth: 0.8,
              },
              s,
            )
      m.material = material(s, k, palette[k])
      this.goods.set(k, new Pool(m))
    }
    const lamp = (n: string, c: string) => {
      const m = CreateCylinder(n, { height: 0.18, diameter: 0.32, tessellation: 8 }, s)
      m.material = material(s, n, c, true)
      return new Pool(m)
    }
    this.live = lamp('Betriebsleuchte', '#86efad')
    this.off = lamp('Wartelicht', '#ff8d4a')
    const arm = CreateBox('Antrieb', { width: 0.96, height: 0.18, depth: 0.23 }, s)
    arm.material = material(s, 'Antriebslack', '#e5b34d')
    this.arm = new Pool(arm)
  }
  private updatePaths(w: Factory, interval: number) {
    this.paths = []
    this.owner = w
    this.updated = interval
    this.revision = w.revision
    const receiving = new Set<number>(),
      sending = new Set<number>()
    for (const { from, to, direction, item } of w.handoffs) {
      if (!w.buildings.has(from.id) || !w.buildings.has(to.id)) continue
      receiving.add(to.id)
      sending.add(from.id)
      const entrance = (direction + 2) % 4
      const exit = samples((t) =>
        from.slots.length === 2
          ? track(from, 0.75 + t * 0.25)
          : port(from, direction, junction(from) ? 2 * t : 1.55 + 0.45 * t),
      )
      const entry = samples((t) =>
        to.slots.length === 2
          ? track(to, t * 0.25)
          : port(to, entrance, 2 - (junction(to) ? 2 : 0.78) * t),
      )
      const fast = fastBelt(from.kind) || fastBelt(to.kind)
      this.paths.push({ item, points: [...exit, ...entry.slice(1)], fast })
    }
    for (const b of w.sorted()) {
      b.slots.forEach((item, slot) => {
        if (!item || (slot === 0 && receiving.has(b.id))) return
        const points =
          slot === 1 && w.advanced.has(b.id)
            ? samples((t) => track(b, 0.25 + 0.5 * t))
            : [track(b, junction(b) ? 0.5 : slot === 0 ? 0.25 : 0.75)]
        this.paths.push({ item, points, fast: fastBelt(b.kind) })
      })
      if (b.slots.length || sending.has(b.id)) continue
      const waiting = b.queue
        ? b.queue.length === 1 && receiving.has(b.id) ? undefined : b.queue[0]
        : items.find((k) => b.output[k])
      // 2x2 buildings have no 1x1 exit yet; their waiting goods are not drawn.
      const exit = outputs(b)[0]
      if (waiting && exit !== undefined)
        this.paths.push({ item: waiting, points: [port(b, exit, 1.55)], fast: false })
    }
  }
  draw(w: Factory, cam: FreeCamera, fraction: number) {
    // Extra Mk2 transfer phase at tick % 5 = 2 changes the paths too.
    const interval = Math.floor(w.tick / 5) * 2 + (w.tick % 5 >= 2 ? 1 : 0)
    if (this.owner !== w || this.updated !== interval || this.revision !== w.revision)
      this.updatePaths(w, interval)
    const slow = segment(w.tick, fraction, false),
      quick = segment(w.tick, fraction, true)
    this.visible = 0
    const forward = cam.getForwardRay().direction,
      p = cam.position
    for (const { item, points, fast } of this.paths) {
      const t = fast ? quick : slow,
        progress = t * (points.length - 1),
        index = Math.floor(progress),
        a = points[index],
        b = points[index + 1] ?? a,
        blend = progress - index,
        x = a.x + (b.x - a.x) * blend,
        z = a.z + (b.z - a.z) * blend,
        y = item.endsWith('ore') ? 1.02 : 0.86,
        dx = x - p.x,
        dy = y - p.y,
        dz = z - p.z,
        depth = dx * forward.x + dy * forward.y + dz * forward.z
      if (depth < -0.5 || depth > cam.maxZ) continue
      if (
        cam
          .getScene()
          .frustumPlanes.some(
            (pl) => pl.normal.x * x + pl.normal.y * y + pl.normal.z * z + pl.d < -0.45,
          )
      )
        continue
      this.visible++
      this.goods.get(item)!.put(x, y, z)
    }
    for (const b of w.sorted())
      if (catalog[b.kind].mw || b.kind === 'generator') {
        const x = b.x * 4 + 2,
          z = b.z * 4 + 2,
          active = b.job && w.powered(b),
          lamp =
            active || (b.kind === 'generator' && (w.loads.get(b.id) ?? 0) <= 40)
              ? this.live
              : this.off
        lamp.put(x + 1.25, 1.05, z + 1.25)
        if (active)
          this.arm.put(
            x,
            b.kind === 'miner' ? 2.45 : b.kind === 'constructor' ? 1.68 : 3.37,
            z,
            (w.tick + fraction) * 0.24,
          )
      }
    this.live.flush()
    this.off.flush()
    this.arm.flush()
    for (const p of this.goods.values()) p.flush()
  }
}
