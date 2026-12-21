import type { Scene } from '@babylonjs/core/scene'
import { CreateCylinder, material } from './landscape'
import { ground } from '../core/terrain-access'
import { LEGACY_WORLD, type WorldSpec } from '../core/world-spec'

// D-78 E: the active waypoint is a thin, unlit light column in the world, visible over buildings; no shadow, no pick.
// V0.10 A12: Zielpunkt und Bodenhöhe folgen dem Zellmaß der Weltbeschreibung.
export class WaypointBeam {
  private beam
  private mark

  constructor(scene: Scene, private readonly spec: WorldSpec = LEGACY_WORLD) {
    this.beam = CreateCylinder('Wegpunkt-Lichtsäule', { height: 60, diameterTop: 0.5, diameterBottom: 0.9, tessellation: 12 }, scene)
    const m = material(scene, 'Wegpunkt-Licht', '#ffcb78', true)
    m.disableLighting = true
    m.emissiveColor = m.diffuseColor
    m.alpha = 0.42
    this.beam.material = m
    this.beam.isPickable = false
    this.beam.setEnabled(false)
    // V0.10 G03: Marke für die Draufsicht — der dünne Lichtstrahl ist von oben kaum zu sehen, die flache Scheibe schon.
    this.mark = CreateCylinder('Wegpunkt-Marke', { height: 0.3, diameter: 9, tessellation: 20 }, scene)
    this.mark.material = m
    this.mark.isPickable = false
    this.mark.setEnabled(false)
  }

  /** Zeigt den aktiven Wegpunkt: Lichtsäule in der Ich-Ansicht, flache Marke in der Draufsicht (G03). */
  show(point: { x: number; z: number } | undefined, overhead = false) {
    this.beam.setEnabled(Boolean(point) && !overhead)
    this.mark.setEnabled(Boolean(point) && overhead)
    if (!point) return
    const cm = this.spec.cellMeters,
      x = point.x * cm + cm / 2,
      z = point.z * cm + cm / 2,
      y = ground(this.spec, x, z)
    this.beam.position.set(x, y + 30, z)
    this.mark.position.set(x, y + 0.6, z)
  }
}
