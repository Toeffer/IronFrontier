import { bendLine } from './bend'
import { wayTo } from '../core/planet-ground'
import type { Scene } from '@babylonjs/core/scene'
import { CreateLineSystem } from '@babylonjs/core/Meshes/Builders/linesBuilder'
import { Color3, Vector3 } from './landscape'
import { ground, stationCell } from '../core/terrain-access'
import { LEGACY_WORLD, type WorldSpec } from '../core/world-spec'
import type { Pose } from '../core/terrain'
import type { GuideStep } from '../simulation/guide'

const compass = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖']

export class GuideView {
  private marker
  private arrow

  constructor(scene: Scene) {
    this.marker = bendLine(CreateLineSystem(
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
    ))
    this.arrow = bendLine(CreateLineSystem(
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
    ))
    this.marker.color = this.arrow.color = Color3.FromHexString('#79ffe3')
    this.marker.isPickable = this.arrow.isPickable = false
    this.hide()
  }

  hide() {
    this.marker.setEnabled(false)
    this.arrow.setEnabled(false)
  }

  // V0.10 H00: Ziel, Bodenhöhe und der Umweg um die Versorgungsstation folgen der geladenen Welt; die Station gibt
  // es nur auf Bestandskarten (A10).
  show(step: GuideStep | null, pose: Pose, overhead = false, spec: WorldSpec = LEGACY_WORLD) {
    const target = step?.target
    if (!target) {
      this.hide()
      return ''
    }
    const cm = spec.cellMeters
    const x = target.x * cm + cm / 2
    const z = target.z * cm + cm / 2
    this.marker.position.set(x, ground(spec, x, z), z)
    this.marker.setEnabled(true)
    this.arrow.setEnabled(target.rotation !== undefined)
    if (target.rotation !== undefined) {
      this.arrow.position.copyFrom(this.marker.position)
      this.arrow.rotation.y = (target.rotation * Math.PI) / 2
    }

    let { dx, dz } = wayTo(spec, pose, { x, z })
    let label = target.label
    const site = stationCell(spec)
    if (site) {
      const stationCenter = { x: site.x * cm + cm / 2, z: site.z * cm + cm / 2 }
      if (!overhead && target.label === 'Eisenflöz' && pose.x > stationCenter.x + 2.5) {
        // The starting ray toward the deposit crosses the solid station. Guide around either side.
        const distanceX = stationCenter.x - pose.x
        const part = distanceX / dx
        const crossingZ = pose.z + dz * part
        if (part > 0 && part < 1 && Math.abs(crossingZ - stationCenter.z) < 3.2) {
          const waypointZ = stationCenter.z + (pose.z < stationCenter.z ? -5 : 5)
          dx = stationCenter.x + 3.5 - pose.x
          dz = waypointZ - pose.z
          label = 'Um die Station zum Eisenflöz'
        }
      }
    }
    const distance = Math.hypot(dx, dz)
    if (distance < 1) return '● ' + label + ' · hier'
    const angle = Math.atan2(dx, dz) - (overhead ? 0 : pose.yaw)
    const sector = Math.round(angle / (Math.PI / 4))
    return compass[((sector % 8) + 8) % 8] + ' ' + label + ' · ' + Math.round(distance) + ' m'
  }
}
