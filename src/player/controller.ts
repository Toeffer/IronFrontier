import type { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { fordCell, ground, spawnPose, stationCell, waterCell } from '../core/terrain-access'
import { sphereOf } from '../core/planet-ground'
import { atlasPlace, atlasSpot, crossSeam, turnBetween } from '../core/sphere'
import { rockAt } from '../core/world-rocks'
import { inBounds, LEGACY_WORLD, type WorldSpec } from '../core/world-spec'
import type { Pose } from '../core/terrain'
import { regionsFor, type Region, type RegionTable } from '../data/regions'
import type { Landscape } from '../rendering/landscape'
const fieldsOfView = [35, 49, 64.17, 74, 85]
const dragLimit = 96
const dragSpeed = 14
// V0.10 A10: Ankunftspose einer Regionsreise aus der Weltbeschreibung — Zellmitte in Metern, Blick zur Regionsmitte.
// null, wenn die Region unbekannt ist oder ihr Ankunftsfeld nicht zur Welt gehört; die Position bleibt dann unberührt.
export function travelPose(spec: WorldSpec, region: Region): Pose | null {
  const r: RegionTable[Region] | undefined = regionsFor(spec)[region]
  if (!r || !inBounds(spec, r.arrival.x, r.arrival.z)) return null
  const cm = spec.cellMeters,
    x = r.arrival.x * cm + cm / 2,
    z = r.arrival.z * cm + cm / 2,
    cx = ((r.x0 + r.x1 + 1) / 2) * cm,
    cz = ((r.z0 + r.z1 + 1) / 2) * cm
  return { ...spawnPose(spec), x, y: ground(spec, x, z) + 1.75, z, yaw: Math.atan2(cx - x, cz - z) }
}
export class Controller {
  private zoomLevel = 2
  private dragX = 0
  private dragY = 0
  keys = new Set<string>()
  sensitivity = 1
  velocity = 0
  grounded = true
  // V0.10 A10/B06: Zellmaß, Grenzen, Start und Stationszelle kommen aus der Weltbeschreibung; beim Laden eines
  // Stands mit anderer Weltbeschreibung (Testwelt 512 × 512) folgt der Spieler ihr (game.ts setzt spec mit).
  spec: WorldSpec
  constructor(
    readonly camera: FreeCamera,
    readonly decor: Landscape['decor'],
    readonly occupied: (x: number, z: number, storey: number) => boolean,
    // D-73: walkable structure height under (x, z) for the given feet height, or null (see World.surface).
    readonly surface: (x: number, z: number, feet: number) => number | null = () => null,
    // D-80 B: solid parts smaller than a cell (deck posts, stair sides, houses) at the body centre.
    readonly solid: (x: number, z: number, storey: number) => boolean = () => false,
    spec: WorldSpec = LEGACY_WORLD,
  ) {
    this.spec = spec
  }
  get pose(): Pose {
    const p = this.camera.position,
      r = this.camera.rotation
    return { x: p.x, y: p.y, z: p.z, pitch: r.x, yaw: r.y }
  }
  restore(p: Pose = spawnPose(this.spec)) {
    const cm = this.spec.cellMeters,
      origin = spawnPose(this.spec)
    if (this.blocked(p.x, p.z, this.storey(p.x, p.y, p.z))) {
      // A factory can occupy the original spawn after the player leaves it.
      let candidate: Pose | undefined
      for (let radius = 0; radius < 64 && !candidate; radius++)
        for (let dx = -radius; dx <= radius && !candidate; dx++)
          for (let dz = -radius; dz <= radius && !candidate; dz++) {
            if (Math.max(Math.abs(dx), Math.abs(dz)) !== radius) continue
            const x = origin.x + dx * cm,
              z = origin.z + dz * cm
            if (!this.blocked(x, z, 0)) candidate = { ...origin, x, z, y: ground(this.spec, x, z) + 1.75 }
          }
      if (candidate) p = candidate
    }
    this.camera.position.set(p.x, Math.max(p.y, ground(this.spec, p.x, p.z) + 1.75), p.z)
    this.camera.rotation.set(p.pitch, p.yaw, 0)
    this.reset()
  }
  reset() {
    this.keys.clear()
    this.velocity = 0
    this.endDrag()
  }
  drag(dx: number, dy: number) {
    const x = this.dragX + dx * this.sensitivity,
      y = this.dragY + dy * this.sensitivity,
      scale = Math.max(1, Math.hypot(x, y) / dragLimit)
    this.dragX = x / scale
    this.dragY = y / scale
  }
  endDrag() {
    this.dragX = 0
    this.dragY = 0
  }
  look(dx: number, dy: number) {
    const r = this.camera.rotation
    r.y += dx * 0.002 * this.sensitivity
    r.x = Math.max(-1.48, Math.min(1.48, r.x + dy * 0.002 * this.sensitivity))
  }
  get fieldOfView() {
    return Math.round(fieldsOfView[this.zoomLevel])
  }
  zoom(direction: number) {
    const next = Math.max(
      0,
      Math.min(fieldsOfView.length - 1, this.zoomLevel + Math.sign(direction)),
    )
    if (next === this.zoomLevel) return false
    this.zoomLevel = next
    this.camera.fov = (fieldsOfView[next] * Math.PI) / 180
    return true
  }
  jump() {
    if (this.grounded) {
      this.velocity = 6.4
      this.grounded = false
    }
  }
  // D-73: the storey of the feet; storey 1 starts 3.5 m above the ground.
  storey(x: number, y: number, z: number) {
    return y - 1.75 - ground(this.spec, x, z) >= 3.5 ? 1 : 0
  }
  blocked(x: number, z: number, storey = 0) {
    const cm = this.spec.cellMeters,
      site = stationCell(this.spec)
    if (x < 0.4 || z < 0.4 || x > this.spec.width * cm - 0.4 || z > this.spec.depth * cm - 0.4) return true
    if (this.solid(x, z, storey) || rockAt(this.spec, x, z)) return true
    for (const a of [-0.32, 0.32])
      for (const b of [-0.32, 0.32]) {
        const cx = Math.floor((x + a) / cm),
          cz = Math.floor((z + b) / cm)
        if ((site !== null && cx === site.x && cz === site.z && !storey) || this.occupied(cx, cz, storey)) return true
        // V0.10 D02: Wasser ist zu Fuß gesperrt; die Furt des Generators ist flach und darum durchwatbar. Bestand
        // (Generator 'terrain') und Testgitter behalten ihre bisherigen Bewegungsregeln.
        if (!storey && waterCell(this.spec, cx, cz) && !fordCell(this.spec, cx, cz)) return true
      }
    // V0.10 C03: Baum- und Felskörper gehören zur Bestandswelt; auf neuem Gelände (C01) stehen keine Bestandsprops,
    // also blockieren sie dort auch nicht.
    if (storey || this.spec.generator !== 'terrain') return false
    return this.decor.some(
      (p) => (p.x - x) ** 2 + (p.z - z) ** 2 < (p.size * (p.tree ? 0.38 : 1.55) + 0.32) ** 2,
    )
  }
  move(ms: number) {
    const c = this.camera,
      k = this.keys
    const front = Number(k.has('KeyW')) - Number(k.has('KeyS')),
      side = Number(k.has('KeyD')) - Number(k.has('KeyA'))
    const walkSpeed =
      (k.has('ShiftLeft') || k.has('ShiftRight') ? 7 : 4.5) / Math.max(1, Math.hypot(front, side))
    const dragging = this.dragX !== 0 || this.dragY !== 0
    const forwardSpeed = dragging ? -this.dragY * (dragSpeed / dragLimit) : front * walkSpeed
    const sideSpeed = dragging ? this.dragX * (dragSpeed / dragLimit) : side * walkSpeed
    const dx = Math.sin(c.rotation.y) * forwardSpeed + Math.cos(c.rotation.y) * sideSpeed
    const dz = Math.cos(c.rotation.y) * forwardSpeed - Math.sin(c.rotation.y) * sideSpeed
    let time = Math.min(ms, 100) / 1000
    const from = this.spec.generator === 'planet' ? { x: c.position.x, z: c.position.z } : null
    while (time > 0) {
      const dt = Math.min(0.016, time)
      time -= dt
      const p = c.position,
        s = this.storey(p.x, p.y, p.z)
      if (!this.blocked(p.x + dx * dt, p.z, s)) p.x += dx * dt
      if (!this.blocked(p.x, p.z + dz * dt, s)) p.z += dz * dt
      this.velocity -= 18 * dt
      p.y += this.velocity * dt
      const base = ground(this.spec, p.x, p.z),
        floor = base + Math.max(0, this.surface(p.x, p.z, p.y - 1.75 - base) ?? 0) + 1.75
      this.grounded = p.y <= floor
      if (this.grounded) {
        p.y = floor
        this.velocity = 0
      }
    }
    if (from) this.round(from.x, from.z)
  }
  /**
   * D-114: on a planet the way ahead is a great circle, so the look is carried along: a straight walk ends where it began.
   * Behind a seam the map goes on elsewhere; the player steps over and keeps looking the same way.
   */
  private round(x: number, z: number) {
    const planet = sphereOf(this.spec)!,
      { position: p, rotation: r } = this.camera,
      was = atlasSpot(planet.side, x, z),
      at = atlasSpot(planet.side, p.x, p.z)
    if (!was || !at || (p.x === x && p.z === z)) return
    const spot = crossSeam(planet.radius, at)
    if (spot) {
      const to = atlasPlace(planet.side, spot)
      p.x = to.x
      p.z = to.z
    }
    r.y += turnBetween(planet.radius, was, spot ?? at)
  }
}
