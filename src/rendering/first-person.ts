import type { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { CreateIcoSphere } from '@babylonjs/core/Meshes/Builders/icoSphereBuilder'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { firstPersonModels } from './first-person-models'

export type FirstPersonTool = 'hands' | 'mining' | 'cable'
export type FirstPersonFrame = {
  active: boolean
  lowerAtRest?: boolean
  tool: FirstPersonTool
  // D-80 A: mining with the hand drill instead of the breaker.
  drill?: boolean
  walkSpeed: number
  target: string | null
}

type Gesture =
  | { kind: 'strike'; target: string; point: Vector3; tint?: Color3; elapsed: number }
  | { kind: 'gather'; elapsed: number }
type ArmPose = [x: number, y: number, z: number, pitch: number, yaw: number, roll: number]

const miningLeft: ArmPose = [-0.375, -0.245, 0.84, 0.26, 0.18, -0.26]
const miningRight: ArmPose = [0.425, -0.255, 0.87, -0.12, -0.22, 0.18]
const handsLeft: ArmPose = [-0.42, -0.333, 0.8, -0.12, 0.15, -0.27]
const handsRight: ArmPose = [0.43, -0.337, 0.8, -0.07, -0.21, 0.29]
const cableLeft: ArmPose = [-0.355, -0.255, 0.85, 0.07, 0.29, -0.14]
const cableRight: ArmPose = [0.41, -0.275, 0.87, -0.13, -0.39, 0.34]
// D-80 A: the drill is pushed forward into the rock instead of swung.
const drillPush: ArmPose = [0.34, -0.2, 0.99, 0.12, -0.3, 0.22]
const brace: ArmPose = [-0.145, -0.055, 0.92, 0.82, 0.39, -0.44]
// The breaker is held with both hands: the left one carries the housing from below.
const breakerRight: ArmPose = [0.35, -0.235, 0.8, 0.02, -0.34, 0.1]
const breakerLeft: ArmPose = [0.13, -0.41, 0.93, -0.3, 0.72, 2.9]
const breakerPush: ArmPose = [0.3, -0.195, 0.9, 0.08, -0.4, 0.1]
const breakerCarry: ArmPose = [0.08, -0.37, 1.03, -0.3, 0.72, 2.9]
const openReach: ArmPose = [0.21, -0.155, 1.03, 0.02, -0.46, 0.45]
const closedReach: ArmPose = [0.15, -0.189, 0.965, 0.11, -0.48, 0.48]
const impactAt = 128
const strikeDuration = 340
const gatherDuration = 365
const pieceLifetime = 0.39
const blowTime = 51
const chiselRest = 0.34
const baseTint = Color3.FromHexString('#877768')

function ease(ratio: number) {
  const t = Math.max(0, Math.min(1, ratio))
  return t * t * (3 - 2 * t)
}

export class FirstPersonView {
  private readonly root: TransformNode
  private readonly model: ReturnType<typeof firstPersonModels>
  private readonly fill: HemisphericLight
  private readonly rock: StandardMaterial
  private readonly pieces
  private readonly impactPoint = new Vector3()
  private readonly forearmDirection = new Vector3()
  private burstTime = pieceLifetime
  private gesture: Gesture | null = null
  private tool: FirstPersonTool = 'mining'
  private drill = false
  private stride = 0
  private sway = 0
  private disposed = false

  constructor(
    private readonly scene: Scene,
    private readonly camera: FreeCamera,
    private readonly onToolSound?: (tool: 'breaker' | 'drill') => void,
    pilot = false,
  ) {
    this.root = new TransformNode('Ego-Werkzeug', scene)
    this.root.parent = camera
    this.root.setEnabled(false)
    this.model = firstPersonModels(this.root, pilot)

    this.fill = new HemisphericLight('Ego-Aufhellung', new Vector3(-0.2, 0.9, -0.3), scene)
    this.fill.intensity = 0.3
    this.fill.specular.set(0, 0, 0)
    this.fill.groundColor.set(0.18, 0.24, 0.27)
    this.fill.includedOnlyMeshes = this.root.getChildMeshes()

    this.rock = new StandardMaterial('Gesteinssplitter', scene)
    this.rock.diffuseColor.copyFrom(baseTint)
    this.rock.specularColor.set(0.16, 0.14, 0.11)
    this.pieces = Array.from({ length: 10 }, (_, index) => {
      const mesh = CreateIcoSphere('Gesteinssplitter', { radius: 1, subdivisions: 1, flat: true }, scene)
      mesh.material = this.rock
      mesh.isPickable = false
      mesh.setEnabled(false)
      return { mesh, velocity: new Vector3(), spin: new Vector3(), size: 0, lifetime: 0, index }
    })
  }

  strike(target: string, point: Vector3, tint?: Color3) {
    if (this.disposed || !Number.isFinite(point.lengthSquared())) return
    this.gesture = { kind: 'strike', target, point: point.clone(), tint: tint?.clone(), elapsed: 0 }
  }

  gather() {
    if (this.disposed) return
    this.gesture = { kind: 'gather', elapsed: 0 }
  }

  cancel() {
    this.gesture = null
    if (this.burstTime >= pieceLifetime) return
    this.burstTime = pieceLifetime
    for (const { mesh } of this.pieces) mesh.setEnabled(false)
  }

  update(dtMs: number, frame: FirstPersonFrame) {
    if (this.disposed) return
    const active = frame.active && this.scene.activeCamera === this.camera
    this.root.setEnabled(active)
    if (!active) {
      this.cancel()
      this.sway = this.stride = 0
      return
    }

    if (this.tool !== frame.tool && (frame.tool === 'cable' || this.tool === 'cable')) this.cancel()
    this.tool = frame.tool
    this.drill = !!frame.drill
    if (this.gesture?.kind === 'strike' && (frame.tool !== 'mining' || this.gesture.target !== frame.target)) {
      this.cancel()
    }

    const dt = Number.isFinite(dtMs) ? Math.min(100, Math.max(0, dtMs)) : 0
    this.updatePieces(dt / 1000)
    if (this.gesture) {
      const g = this.gesture
      const previous = g.elapsed
      g.elapsed += dt
      if (g.kind === 'strike' && !previous && dt) this.onToolSound?.(this.drill ? 'drill' : 'breaker')
      if (g.kind === 'strike' && previous < impactAt && g.elapsed >= impactAt) {
        this.splitRock(g.point, g.tint ?? baseTint)
      }
      if (g.elapsed >= (g.kind === 'strike' ? strikeDuration : gatherDuration)) this.gesture = null
    }

    const speed = Number.isFinite(frame.walkSpeed) ? Math.min(8, Math.max(0, frame.walkSpeed)) : 0
    this.stride = (this.stride + speed * dt * 0.0032) % (2 * Math.PI)
    this.sway += (Math.min(1, speed / 4.5) - this.sway) * (1 - Math.exp(-dt / 90))
    const zoom = Math.tan(this.camera.fov / 2) / Math.tan(0.56)
    const width = Math.min(1, this.scene.getEngine().getAspectRatio(this.camera) / (4 / 3))
    this.root.scaling.set(zoom * width, zoom, 1)
    const rest = frame.lowerAtRest && !this.gesture && !frame.target && this.tool === 'mining' ? 0.46 : 0
    this.root.rotation.x += (rest - this.root.rotation.x) * (1 - Math.exp(-dt / 85))
    this.pose()
  }

  private pose() {
    const { left, right, hammer, chisel, drill, bit, spool, plug } = this.model
    const g = this.gesture
    const tool = g?.kind === 'gather' ? 'hands' : this.tool
    hammer.setEnabled(tool === 'mining' && !this.drill)
    drill.setEnabled(tool === 'mining' && this.drill)
    spool.setEnabled(tool === 'cable')
    plug.setEnabled(tool === 'cable')
    left.fingers.rotation.x = right.fingers.rotation.x = tool === 'hands' ? 0.28 : 0.99
    const bob = Math.sin(this.stride * 2) * this.sway * 0.013
    const shift = Math.sin(this.stride) * this.sway * 0.018

    function place(arm: TransformNode, a: ArmPose, b = a, t = 0, direction = 1) {
      arm.position.set(
        a[0] + (b[0] - a[0]) * t + shift,
        a[1] + (b[1] - a[1]) * t + bob,
        a[2] + (b[2] - a[2]) * t + shift * direction,
      )
      arm.rotation.set(a[3] + (b[3] - a[3]) * t, a[4] + (b[4] - a[4]) * t, a[5] + (b[5] - a[5]) * t)
    }

    if (g?.kind === 'strike' && this.drill) {
      const t = g.elapsed
      place(left.wrist, miningLeft, brace, ease(t / 95) * (1 - ease((t - 180) / 160)), -1)
      place(right.wrist, miningRight, drillPush, ease(t / impactAt) * (1 - ease((t - 220) / (strikeDuration - 220))))
      bit.rotation.z = t * 0.09
    } else if (g?.kind === 'strike') {
      // One strike is a burst of blows: press on, five strokes of the chisel, let go. The housing jumps back in its bellows.
      const t = g.elapsed,
        press = ease(t / 90) * (1 - ease((t - 250) / (strikeDuration - 250))),
        stroke = press * Math.max(0, Math.sin((t / blowTime) * 2 * Math.PI))
      place(right.wrist, breakerRight, breakerPush, press)
      place(left.wrist, breakerLeft, breakerCarry, press)
      right.wrist.position.z -= stroke * 0.012
      left.wrist.position.z -= stroke * 0.007
      right.wrist.position.y += press * Math.sin(t * 0.21) * 0.0025
      chisel.position.z = chiselRest + stroke * 0.03
    } else if (g?.kind === 'gather') {
      const t = g.elapsed
      place(left.wrist, handsLeft, miningLeft, 0.48 * ease(t / 95) * (1 - ease((t - 190) / 175)), -1)
      if (t < 118) place(right.wrist, handsRight, openReach, ease(t / 118))
      else if (t < 175) place(right.wrist, openReach, closedReach, ease((t - 118) / 57))
      else place(right.wrist, closedReach, handsRight, ease((t - 175) / 190))
      right.fingers.rotation.x = 0.19 + 1.02 * ease((t - 107) / 60) * (1 - ease((t - 240) / 125))
    } else if (tool === 'mining' && !this.drill) {
      place(left.wrist, breakerLeft)
      place(right.wrist, breakerRight)
      chisel.position.z = chiselRest
    } else {
      place(left.wrist, tool === 'mining' ? miningLeft : tool === 'cable' ? cableLeft : handsLeft, undefined, 0, -1)
      place(right.wrist, tool === 'mining' ? miningRight : tool === 'cable' ? cableRight : handsRight)
    }
    for (const { sleeve, wrist, elbow, sleeveRotation } of [left, right]) {
      wrist.position.subtractToRef(elbow, this.forearmDirection)
      const length = this.forearmDirection.length()
      sleeve.position.copyFrom(elbow).addInPlaceFromFloats(
        this.forearmDirection.x / 2, this.forearmDirection.y / 2, this.forearmDirection.z / 2,
      )
      sleeve.scaling.y = length
      this.forearmDirection.scaleInPlace(1 / length)
      Quaternion.FromUnitVectorsToRef(Vector3.UpReadOnly, this.forearmDirection, sleeveRotation)
    }
  }

  private splitRock(point: Vector3, tint: Color3) {
    const outward = this.camera.position.subtract(point).normalize()
    const across = Vector3.Cross(Vector3.Up(), outward).normalize()
    this.impactPoint.copyFrom(point).addInPlaceFromFloats(outward.x * 0.046, 0.035 + outward.y * 0.046, outward.z * 0.046)
    this.rock.diffuseColor.copyFrom(tint)
    this.rock.emissiveColor.set(tint.r * 0.12, tint.g * 0.12, tint.b * 0.12)
    this.burstTime = 0
    for (const p of this.pieces) {
      const fan = (p.index - 4.5) / 4.5
      p.velocity.set(outward.x * 0.83 + across.x * fan * 1.8, 0.62 + Math.random() * 1.37, outward.z * 0.83 + across.z * fan * 1.8)
      p.spin.set(8 + Math.random() * 6, 6 + Math.random() * 7, fan * 14)
      p.size = 0.016 + Math.random() * 0.028
      p.lifetime = pieceLifetime - Math.random() * 0.14
      p.mesh.position.copyFrom(this.impactPoint)
      p.mesh.rotation.set(0, p.index, 0)
      p.mesh.scaling.set(p.size * 1.24, p.size, p.size * 0.78)
      p.mesh.setEnabled(true)
    }
  }

  private updatePieces(dt: number) {
    if (this.burstTime >= pieceLifetime) return
    this.burstTime += dt
    const t = this.burstTime
    for (const { mesh, velocity, spin, size, lifetime } of this.pieces) {
      if (t >= lifetime) {
        mesh.setEnabled(false)
        continue
      }
      mesh.position.copyFrom(this.impactPoint).addInPlaceFromFloats(velocity.x * t, velocity.y * t - 4.9 * t * t, velocity.z * t)
      mesh.rotation.addInPlaceFromFloats(spin.x * dt, spin.y * dt, spin.z * dt)
      const scale = size * (1 - 0.85 * ease((t - lifetime * 0.72) / (lifetime * 0.28)))
      mesh.scaling.set(scale * 1.24, scale, scale * 0.78)
    }
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.cancel()
    this.fill.dispose()
    this.root.dispose()
    for (const { mesh } of this.pieces) mesh.dispose()
    for (const material of this.model.materials) material.dispose()
    this.rock.dispose()
  }
}
