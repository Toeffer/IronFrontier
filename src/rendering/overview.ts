import { Camera } from '@babylonjs/core/Cameras/camera'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { CreateLines } from '@babylonjs/core/Meshes/Builders/linesBuilder'
import type { Scene } from '@babylonjs/core/scene'
import { ground } from '../core/terrain-access'
import { LEGACY_WORLD, type WorldSpec } from '../core/world-spec'
import type { Pose } from '../core/terrain'
import { limits } from '../data/catalog'
import { Color3, Vector3 } from './landscape'

const clamp = (n: number, lower: number, upper: number) => Math.min(upper, Math.max(lower, n))

// V0.10 A12: Zoomstufen bis zur längeren Weltkante. Bestand 96 × 96 mit 4 m → 32, 64, 128, 256, 384 m;
// eine 128 × 96-Welt endet bei 512 m.
export function zoomSpans(spec: WorldSpec = LEGACY_WORLD) {
  const longest = Math.max(spec.width, spec.depth) * spec.cellMeters
  return [...[32, 64, 128, 256].filter((s) => s < longest), longest]
}

export class Overview {
  readonly camera: FreeCamera
  private readonly radius
  private readonly playerArrow
  private readonly fog: boolean
  private readonly spans: number[]
  private readonly mapWidth: number
  private readonly mapDepth: number
  private level = 0

  constructor(private readonly scene: Scene, private readonly spec: WorldSpec = LEGACY_WORLD) {
    this.fog = scene.fogEnabled
    this.spans = zoomSpans(spec)
    this.mapWidth = spec.width * spec.cellMeters
    this.mapDepth = spec.depth * spec.cellMeters
    this.camera = new FreeCamera('Draufsicht', new Vector3(this.mapWidth / 2, 60, this.mapDepth / 2), scene)
    this.camera.mode = Camera.ORTHOGRAPHIC_CAMERA
    this.camera.rotation.x = Math.PI / 2
    this.camera.minZ = 0.1
    this.camera.maxZ = 100
    this.radius = CreateLines(
      'Bauradius',
      {
        points: Array.from({ length: 97 }, (_, i) => {
          const angle = (i / 96) * 2 * Math.PI
          return new Vector3(Math.sin(angle) * limits.build, 0, Math.cos(angle) * limits.build)
        }),
      },
      scene,
    )
    this.playerArrow = CreateLines(
      'Spielerposition',
      {
        points: [
          new Vector3(0, 0, 1.55),
          new Vector3(0.95, 0, -0.85),
          new Vector3(0, 0, -0.48),
          new Vector3(-0.95, 0, -0.85),
          new Vector3(0, 0, 1.55),
        ],
      },
      scene,
    )
    this.radius.color = Color3.FromHexString('#f5ca7a')
    this.playerArrow.color = Color3.FromHexString('#91ffe9')
    this.radius.isPickable = this.playerArrow.isPickable = false
    this.radius.setEnabled(false)
    this.playerArrow.setEnabled(false)
  }

  get span() {
    return this.spans[this.level]
  }

  enter(pose: Pose, fromWheel = false) {
    if (fromWheel) this.level = 0
    this.camera.position.x = pose.x
    this.camera.position.z = pose.z
    this.resize()
    this.scene.activeCamera = this.camera
    this.scene.fogEnabled = false
    const height = ground(this.spec, pose.x, pose.z)
    this.radius.position.set(pose.x, height + 0.16, pose.z)
    this.playerArrow.position.set(pose.x, Math.max(pose.y, height + 0.2), pose.z)
    this.playerArrow.scaling.setAll(Math.max(1, this.span / 96))
    this.playerArrow.rotation.y = pose.yaw
    this.radius.setEnabled(true)
    this.playerArrow.setEnabled(true)
  }

  // 0.9.6-F: Zeigen moves the view to a point; the span stays and pan clamps it to the map.
  centre(x: number, z: number) {
    this.camera.position.x = x
    this.camera.position.z = z
    this.pan(0, 0)
  }

  leave(ego: FreeCamera) {
    this.scene.activeCamera = ego
    this.scene.fogEnabled = this.fog
    this.radius.setEnabled(false)
    this.playerArrow.setEnabled(false)
  }

  resize() {
    const c = this.camera,
      aspect = this.scene.getEngine().getAspectRatio(c),
      x = (this.span / 2) * Math.max(1, aspect),
      z = (this.span / 2) * Math.max(1, 1 / aspect)
    c.orthoLeft = -x
    c.orthoRight = x
    c.orthoBottom = -z
    c.orthoTop = z
    this.pan(0, 0)
  }

  move(ms: number, keys: ReadonlySet<string>) {
    const dx = Number(keys.has('KeyD')) - Number(keys.has('KeyA')),
      dz = Number(keys.has('KeyW')) - Number(keys.has('KeyS')),
      step = (Math.min(ms, 100) / 1000) * (this.span / 2) / Math.max(1, Math.hypot(dx, dz))
    this.pan(dx * step, dz * step)
  }

  drag(dx: number, dy: number, shortestSide: number) {
    const metersPerPixel = this.span / Math.max(1, shortestSide)
    this.pan(-dx * metersPerPixel, dy * metersPerPixel)
  }

  private pan(dx: number, dz: number) {
    const c = this.camera,
      x = Math.min(this.mapWidth / 2, c.orthoRight ?? 0),
      z = Math.min(this.mapDepth / 2, c.orthoTop ?? 0)
    c.position.x = clamp(c.position.x + dx, x, this.mapWidth - x)
    c.position.z = clamp(c.position.z + dz, z, this.mapDepth - z)
  }

  zoom(direction: number) {
    const next = clamp(this.level + Math.sign(direction), 0, this.spans.length - 1)
    if (next === this.level) return false
    this.level = next
    this.resize()
    this.playerArrow.scaling.setAll(Math.max(1, this.span / 96))
    return true
  }
}
