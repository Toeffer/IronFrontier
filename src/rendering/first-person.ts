import type { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { CreateIcoSphere } from '@babylonjs/core/Meshes/Builders/icoSphereBuilder'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { firstPersonModels, gripCentre } from './first-person-models'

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

// Poses of the wrist. In two-handed work the left hand has no pose of its own: it follows the side handle.
const handsLeft: ArmPose = [-0.36, -0.33, 0.8, -0.1, 0.3, -0.95]
const handsRight: ArmPose = [0.37, -0.335, 0.8, -0.06, -0.34, 0.95]
const cableLeft: ArmPose = [-0.33, -0.25, 0.78, -0.12, 0.2, 0.08]
const cableRight: ArmPose = [0.34, -0.29, 0.8, -0.12, -0.3, -0.1]
// D-80 A: the drill is pushed forward into the rock instead of swung.
const drillRest: ArmPose = [0.33, -0.33, 0.78, -0.02, -0.3, 0.06]
const drillPush: ArmPose = [0.26, -0.285, 0.93, -0.03, -0.27, 0.04]
const breakerRest: ArmPose = [0.34, -0.27, 0.74, 0.02, -0.32, 0.06]
const breakerPush: ArmPose = [0.29, -0.23, 0.85, 0.06, -0.36, 0.05]
const gatherLeft: ArmPose = [-0.31, -0.29, 0.86, -0.1, 0.36, -0.85]
const openReach: ArmPose = [0.19, -0.19, 1.0, 0.04, -0.42, 0.9]
const closedReach: ArmPose = [0.16, -0.215, 0.95, 0.12, -0.44, 0.98]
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
    const { left, right, grips, hammer, chisel, drill, bit, spool, plug } = this.model
    const g = this.gesture
    const tool = g?.kind === 'gather' ? 'hands' : this.tool
    const twoHanded = this.drill ? grips.drill : grips.hammer
    const held = tool === 'hands' ? null : tool === 'cable' ? grips.cable : twoHanded
    hammer.setEnabled(held === grips.hammer)
    drill.setEnabled(held === grips.drill)
    spool.setEnabled(tool === 'cable')
    plug.setEnabled(tool === 'cable')
    left.hold(held?.left ?? null)
    right.hold(held?.right ?? null)
    const bob = Math.sin(this.stride * 2) * this.sway * 0.013
    const shift = Math.sin(this.stride) * this.sway * 0.018

    function place(arm: TransformNode, a: ArmPose, b = a, t = 0, direction = 1) {
      const mixed = a.map((v, i) => v + (b[i] - v) * t)
      arm.position.set(mixed[0] + shift, mixed[1] + bob, mixed[2] + shift * direction)
      arm.rotationQuaternion = Quaternion.RotationYawPitchRollToRef(mixed[4], mixed[3], mixed[5], arm.rotationQuaternion ?? new Quaternion())
    }
    // Bends the open fingers about the knuckles, towards the palm.
    const bend = (hand: typeof left, amount: number) => {
      hand.fingers.rotation.y = -hand.side * amount * 0.75
      hand.tips.rotation.y = -hand.side * amount
    }
    bend(left, 0.24)
    bend(right, 0.24)

    chisel.position.z = chiselRest
    if (g?.kind === 'strike' && held === grips.drill) {
      const t = g.elapsed
      place(right.wrist, drillRest, drillPush, ease(t / impactAt) * (1 - ease((t - 220) / (strikeDuration - 220))))
      bit.rotation.z = t * 0.09
    } else if (g?.kind === 'strike') {
      // One strike is a burst of blows: press on, five strokes of the chisel, let go. The housing jumps back in its bellows.
      const t = g.elapsed,
        press = ease(t / 90) * (1 - ease((t - 250) / (strikeDuration - 250))),
        stroke = press * Math.max(0, Math.sin((t / blowTime) * 2 * Math.PI))
      place(right.wrist, breakerRest, breakerPush, press)
      right.wrist.position.z -= stroke * 0.012
      right.wrist.position.y += press * Math.sin(t * 0.21) * 0.0025
      chisel.position.z = chiselRest + stroke * 0.03
    } else if (g?.kind === 'gather') {
      const t = g.elapsed
      place(left.wrist, handsLeft, gatherLeft, ease(t / 95) * (1 - ease((t - 190) / 175)), -1)
      if (t < 118) place(right.wrist, handsRight, openReach, ease(t / 118))
      else if (t < 175) place(right.wrist, openReach, closedReach, ease((t - 118) / 57))
      else place(right.wrist, closedReach, handsRight, ease((t - 175) / 190))
      bend(right, 0.3 + 1.05 * ease((t - 107) / 60) * (1 - ease((t - 240) / 125)))
    } else {
      if (!held || held === grips.cable) place(left.wrist, held ? cableLeft : handsLeft, undefined, 0, -1)
      place(right.wrist, !held ? handsRight : held === grips.cable ? cableRight : held === grips.drill ? drillRest : breakerRest)
    }
    if (held === twoHanded) this.followSide(twoHanded.side, twoHanded.radius)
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

  // Puts the left fist round the side handle, wherever the right hand has moved the tool.
  private followSide(side: TransformNode, radius: number) {
    const { left, right } = this.model,
      tool = side.parent as TransformNode,
      turn = right.wrist.rotationQuaternion!,
      wrist = left.wrist
    wrist.rotationQuaternion = turn.multiplyToRef(side.rotationQuaternion!, wrist.rotationQuaternion ?? new Quaternion())
    side.position.multiplyToRef(tool.scaling, wrist.position).addInPlace(tool.position)
    wrist.position.applyRotationQuaternionInPlace(turn).addInPlace(right.wrist.position)
    wrist.position.subtractInPlace(gripCentre(-1, radius).applyRotationQuaternionInPlace(wrist.rotationQuaternion))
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
