import type { Scene } from '@babylonjs/core/scene'
import type { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Mesh, CreateBox, CreateCylinder, CreateIcoSphere, material } from './landscape'
import { items, catalog, type Item } from '../data/catalog'
import type { Factory } from '../simulation/production'
import type { Building } from '../simulation/world'
const palette: Record<Item, string> = {
  iron_ore: '#88898d',
  copper_ore: '#b96941',
  iron_ingot: '#c4cfce',
  copper_ingot: '#db885b',
  iron_plate: '#c3cfda',
  iron_rod: '#a1b7bb',
  copper_wire: '#e79657',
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
function point(b: Building, slot: number) {
  const t = slot === 0 ? 0.25 : 0.75
  let x = 0,
    z = slot === -1 ? 1.62 : 4 * t - 2
  if (b.kind === 'curve') {
    x = (b.left ? -1 : 1) * 2 * t * t
    z = -2 * (1 - t) * (1 - t)
  }
  if (b.kind === 'splitter') {
    x = 0
    z = 0
  }
  const a = (b.rotation * Math.PI) / 2
  return [
    4 * b.x + 2 + x * Math.cos(a) + z * Math.sin(a),
    4 * b.z + 2 + z * Math.cos(a) - x * Math.sin(a),
  ]
}
export class AnimatedFactory {
  private goods = new Map<Item, Pool>()
  private live: Pool
  private off: Pool
  private arm: Pool
  private paths: { item: Item; from: number[]; to: number[]; bend: Building | null }[] = []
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
  draw(w: Factory, cam: FreeCamera, fraction: number) {
    const interval = Math.floor(w.tick / 5)
    if (this.updated !== interval || this.revision !== w.revision) {
      this.paths = []
      this.updated = interval
      this.revision = w.revision
      for (const b of w.sorted())
        b.slots.forEach((item, slot) => {
          if (!item) return
          const src = w.motions.get(b.id + '/' + slot),
            to = point(b, slot)
          this.paths.push({
            item,
            to,
            from: src ? point(src.building, src.slot) : to,
            bend: b.kind === 'curve' && src?.building === b ? b : null,
          })
        })
    }
    const t = Math.min(1, ((w.tick % 5) + fraction) / 5)
    this.visible = 0
    const forward = cam.getForwardRay().direction,
      p = cam.position
    for (const path of this.paths) {
      let x = path.from[0] + (path.to[0] - path.from[0]) * t,
        z = path.from[1] + (path.to[1] - path.from[1]) * t
      if (path.bend) {
        const b = path.bend,
          u = 0.25 + 0.5 * t,
          lx = (b.left ? -1 : 1) * 2 * u * u,
          lz = -2 * (1 - u) ** 2,
          a = (b.rotation * Math.PI) / 2
        x = b.x * 4 + 2 + lx * Math.cos(a) + lz * Math.sin(a)
        z = b.z * 4 + 2 + lz * Math.cos(a) - lx * Math.sin(a)
      }
      const y = 0.91,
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
      this.goods.get(path.item)!.put(x, y, z)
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
