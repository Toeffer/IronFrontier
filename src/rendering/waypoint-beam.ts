import type { Scene } from '@babylonjs/core/scene'
import { CreateCylinder, material } from './landscape'
import { ground } from '../core/terrain'

// D-78 E: the active waypoint is a thin, unlit light column in the world, visible over buildings; no shadow, no pick.
export class WaypointBeam {
  private beam

  constructor(scene: Scene) {
    this.beam = CreateCylinder('Wegpunkt-Lichtsäule', { height: 60, diameterTop: 0.5, diameterBottom: 0.9, tessellation: 12 }, scene)
    const m = material(scene, 'Wegpunkt-Licht', '#ffcb78', true)
    m.disableLighting = true
    m.emissiveColor = m.diffuseColor
    m.alpha = 0.42
    this.beam.material = m
    this.beam.isPickable = false
    this.beam.setEnabled(false)
  }

  show(point: { x: number; z: number } | undefined) {
    this.beam.setEnabled(Boolean(point))
    if (!point) return
    const x = point.x * 4 + 2,
      z = point.z * 4 + 2
    this.beam.position.set(x, ground(x, z) + 30, z)
  }
}
