import type { Scene } from '@babylonjs/core/scene'
import { CreateLineSystem } from '@babylonjs/core/Meshes/Builders/linesBuilder'
import { Color3, Vector3 } from './landscape'
import { ground, station, type Pose } from '../core/terrain'
import type { GuideStep } from '../simulation/guide'

const compass = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖']
const stationCenter = { x: station.x * 4 + 2, z: station.z * 4 + 2 }

export class GuideView {
  private marker
  private arrow

  constructor(scene: Scene) {
    this.marker = CreateLineSystem(
      'Lernziel',
      {
        lines: [
          [
            new Vector3(-1.85, 0.12, -1.85),
            new Vector3(1.85, 0.12, -1.85),
            new Vector3(1.85, 0.12, 1.85),
            new Vector3(-1.85, 0.12, 1.85),
            new Vector3(-1.85, 0.12, -1.85),
          ],
          [
            new Vector3(0, 3.05, 0),
            new Vector3(0.38, 2.67, 0),
            new Vector3(0, 2.29, 0),
            new Vector3(-0.38, 2.67, 0),
            new Vector3(0, 3.05, 0),
          ],
          [
            new Vector3(0, 2.67, -0.38),
            new Vector3(0, 2.29, 0),
            new Vector3(0, 2.67, 0.38),
            new Vector3(0, 3.05, 0),
            new Vector3(0, 2.67, -0.38),
          ],
        ],
      },
      scene,
    )
    this.arrow = CreateLineSystem(
      'Förderrichtung am Lernziel',
      {
        lines: [
          [
            new Vector3(-0.58, 0.26, 0.48),
            new Vector3(0, 0.26, 1.38),
            new Vector3(0.58, 0.26, 0.48),
          ],
          [new Vector3(0, 0.26, -1.38), new Vector3(0, 0.26, 1.38)],
        ],
      },
      scene,
    )
    this.marker.color = this.arrow.color = Color3.FromHexString('#79ffe3')
    this.marker.isPickable = this.arrow.isPickable = false
    this.hide()
  }

  hide() {
    this.marker.setEnabled(false)
    this.arrow.setEnabled(false)
  }

  show(step: GuideStep | null, pose: Pose, overhead = false) {
    const target = step?.target
    if (!target) {
      this.hide()
      return ''
    }
    const x = target.x * 4 + 2
    const z = target.z * 4 + 2
    this.marker.position.set(x, ground(x, z), z)
    this.marker.setEnabled(true)
    this.arrow.setEnabled(target.rotation !== undefined)
    if (target.rotation !== undefined) {
      this.arrow.position.copyFrom(this.marker.position)
      this.arrow.rotation.y = (target.rotation * Math.PI) / 2
    }

    let dx = x - pose.x
    let dz = z - pose.z
    let label = target.label
    if (!overhead && target.label === 'Eisenflöz' && pose.x > stationCenter.x + 2.5) {
      // The starting ray toward the deposit crosses the solid station. Guide around either side.
      const distanceX = stationCenter.x - pose.x
      const crossingZ = pose.z + dz * (distanceX / dx)
      if (Math.abs(crossingZ - stationCenter.z) < 3.2) {
        const waypointZ = stationCenter.z + (pose.z < stationCenter.z ? -5 : 5)
        dx = stationCenter.x + 3.5 - pose.x
        dz = waypointZ - pose.z
        label = 'Um die Station zum Eisenflöz'
      }
    }
    const distance = Math.hypot(dx, dz)
    if (distance < 1) return '● ' + label + ' · hier'
    const angle = Math.atan2(dx, dz) - (overhead ? 0 : pose.yaw)
    const sector = Math.round(angle / (Math.PI / 4))
    return compass[((sector % 8) + 8) % 8] + ' ' + label + ' · ' + Math.round(distance) + ' m'
  }
}
