import type { Camera } from '@babylonjs/core/Cameras/camera'
import { Ray } from '@babylonjs/core/Culling/ray'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import { groundOf, planetGround, type PlanetGround } from '../core/planet-ground'
import { atlasPlace, atlasSpot, placeSeen, type Vec } from '../core/sphere'
import { cellOf, type WorldSpec } from '../core/world-spec'
import { depositCells, deposits, stationCell } from '../core/terrain-access'
import { applyDaylight, type Landscape } from './landscape'
import { dayTicks, daylight, type Daylight } from './daylight'
import type { PlanetWelt } from './planet/welt'

/** The round planet as the game uses it (D-114): loads it once, lights the scene by its sun and says where a ray meets its ground. */
export class PlanetView {
  /** Shown to the player while the files are read and the first surroundings are built. */
  state: 'off' | 'loading' | 'ready' | 'failed' = 'off'
  /** How hard it rains at the eye, 0 to 1. */
  rain = 0
  private welt: PlanetWelt | null = null
  private ground: PlanetGround | null = null
  private cells = ''
  private world: object | null = null
  private shown = false
  private since = 0
  constructor(
    private readonly scene: Scene,
    private readonly land: Landscape,
  ) {}
  /** True if the world is this planet; it then draws the ground, the plants and the sky instead of the flat views. */
  use(spec: WorldSpec): boolean {
    const on = (this.shown = spec.generator === 'planet')
    this.welt?.zeige(on)
    this.land.dome.setEnabled(!on)
    if (!on) this.rain = 0
    if (on && this.state === 'off') void this.load(groundOf(spec))
    return on
  }
  private async load(ground: PlanetGround) {
    this.state = 'loading'
    this.ground = ground
    let welt: PlanetWelt | null = null
    try {
      // The shaders of the planet are written for WebGL 2 only.
      if (this.scene.getEngine().isWebGPU) throw Error('Der Planet braucht WebGL 2.')
      const { PlanetWelt } = await import('./planet/welt')
      welt = new PlanetWelt(this.scene, ground, this.land.shadow)
      this.welt = await welt.load()
    } catch (error) {
      console.error(error)
      welt?.zeige(false)
      this.state = 'failed'
    }
  }
  /** One picture. phase: time of day at the start place, or null for noon everywhere. Returns the light for the lamps. */
  update(spec: WorldSpec, eye: Vector3, tick: number, phase: number | null, dt: number, taken: { revision: number; cells: { keys(): Iterable<number> } }): Daylight | null {
    const w = this.welt
    if (!w) return null
    const sky = w.update(eye, phase, tick / dayTicks, Math.min(dt, 200) / 1000)
    const key = spec.seed + '/' + taken.revision
    // Another save of the same planet may have the same number of changes.
    if (key !== this.cells || taken.cells !== this.world) {
      this.cells = key
      this.world = taken.cells
      w.belege(this.taken(spec, taken.cells.keys()))
    }
    if (!this.since) {
      this.since = performance.now()
      void w.alles()
    } else w.nach()
    // A graphics driver that never reports its shaders ready must not lock the player out.
    if (this.state === 'loading' && (w.bereit() || performance.now() - this.since > 120_000)) this.state = 'ready'
    // The lights of the game follow the height of this sun, not the clock of the start place.
    const light = daylight(0.25 + Math.asin(Math.min(1, Math.max(-1, sky.height * 1.06))) / (2 * Math.PI)),
      haze = this.scene.fogColor.clone()
    applyDaylight(this.scene, this.land, light)
    this.scene.fogColor.copyFrom(haze)
    this.land.sun.direction.copyFrom(sky.sun).scaleInPlace(-1)
    this.rain = sky.rain
    return light
  }
  /** Trunks and large rocks stop the player. */
  blocks(x: number, z: number): boolean {
    return this.shown && Boolean(this.welt?.stoss(x, z))
  }
  private *taken(spec: WorldSpec, cells: Iterable<number>): Generator<[number, number]> {
    for (const index of cells) {
      const c = cellOf(spec, index)!
      yield [c.x, c.z]
    }
    for (const d of deposits(spec)) for (const c of depositCells(d)) yield [c.x, c.z]
    const s = stationCell(spec)
    if (s) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) yield [s.x + i, s.z + j]
  }
  /** Atlas place of a point of the picture. */
  private place(eye: Vector3, p: Vector3) {
    const g = this.ground!,
      side = g.side * 4,
      at = atlasSpot(side, eye.x, eye.z)!,
      spot = placeSeen(g.radius, at, [p.x - eye.x, p.y, p.z - eye.z] as Vec)
    return new Vector3(atlasPlace(side, spot).x, spot.h, atlasPlace(side, spot).z)
  }
  private above(eye: Vector3, p: Vector3) {
    const q = this.place(eye, p)
    return q.y - planetGround(this.ground!, q.x / 4, q.z / 4)
  }
  /**
   * Where a ray of the camera meets the ground, and the ray as it runs over the flat map there, so that the buildings are
   * hit where they are seen. Null if it meets no ground.
   */
  aim(camera: Camera, ray: Ray): { ray: Ray; point: Vector3; distance: number } | null {
    const eye = camera.globalPosition,
      at = (t: number) => ray.origin.add(ray.direction.scale(t))
    let a = 0,
      b = 0
    for (;;) {
      const over = this.above(eye, at(b))
      if (over <= 0) break
      a = b
      b += Math.max(0.1, over * 0.5)
      if (b > ray.length) return null
    }
    for (let i = 0; i < 24; i++) {
      const m = (a + b) / 2
      if (this.above(eye, at(m)) > 0) a = m
      else b = m
    }
    const point = this.place(eye, at(b)),
      from = this.place(eye, at(Math.max(0, b - 30))),
      way = point.subtract(from),
      length = way.length()
    return { ray: new Ray(from, way.scaleInPlace(1 / (length || 1)), length), point, distance: b }
  }
}
