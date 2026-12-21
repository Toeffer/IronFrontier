import type { Camera } from '@babylonjs/core/Cameras/camera'
import { BoundingBox } from '@babylonjs/core/Culling/boundingBox'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Frustum } from '@babylonjs/core/Maths/math.frustum'
import { LEGACY_WORLD, type WorldSpec } from '../core/world-spec'
import { regionIds, regionOf, regionsFor, type Region } from '../data/regions'

// Keep neighbouring machines, shadows and wagons across a pass. A second,
// wider margin prevents rebuilding a whole region on tiny camera movements.
// V0.10 A12: Regionsgrenzen und Zellmaß kommen aus der Weltbeschreibung.
export class RegionView {
  readonly planes = Frustum.GetPlanes(Matrix.Identity())
  private readonly last = Matrix.Zero()
  private readonly inverse = Matrix.Identity()
  private readonly point = Vector3.Zero()
  private boxes: { id: Region; enter: BoundingBox; retain: BoundingBox }[] = []
  private readonly active = new Set<Region>()
  private spec: WorldSpec | null = null

  constructor(spec: WorldSpec = LEGACY_WORLD) {
    this.use(spec)
  }

  // V0.10 B05: die sichtbaren Regionen folgen der Weltbeschreibung des geladenen Stands; ein Wechsel setzt die
  // aktive Menge und die letzte Kameramatrix zurück, damit der nächste update die Regionen neu bestimmt.
  use(spec: WorldSpec) {
    if (spec === this.spec) return
    this.spec = spec
    const table = regionsFor(spec),
      cm = spec.cellMeters,
      bounds = (id: Region, margin: number) => {
        const { x0, x1, z0, z1 } = table[id]
        return new BoundingBox(
          new Vector3(x0 * cm - margin, -2, z0 * cm - margin),
          new Vector3((x1 + 1) * cm + margin, 24, (z1 + 1) * cm + margin),
        )
      }
    this.boxes = regionIds.map((id) => ({ id, enter: bounds(id, 20), retain: bounds(id, 32) }))
    this.active.clear()
    this.last.copyFrom(Matrix.Zero())
  }

  update(camera: Camera, reset = false) {
    if (reset) this.active.clear()
    // Called before scene.render(), including immediately after travel and zoom.
    camera.getViewMatrix()
    camera.getProjectionMatrix()
    const transform = camera.getTransformationMatrix()
    if (!reset && transform.equals(this.last)) return false
    this.last.copyFrom(transform)
    Frustum.GetPlanesToRef(transform, this.planes)
    // A long region can meet each plane separately yet lie entirely to the
    // side of the far corners. Also check the camera extent along x and z.
    transform.invertToRef(this.inverse)
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity
    const near = camera.getEngine().isNDCHalfZRange ? 0 : -1
    for (let i = 0; i < 8; i++) {
      Vector3.TransformCoordinatesFromFloatsToRef(i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : near, this.inverse, this.point)
      minX = Math.min(minX, this.point.x)
      maxX = Math.max(maxX, this.point.x)
      minZ = Math.min(minZ, this.point.z)
      maxZ = Math.max(maxZ, this.point.z)
    }
    let changed = false
    for (const { id, enter, retain } of this.boxes) {
      const current = this.active.has(id)
      const box = current ? retain : enter
      const visible = minX <= box.maximum.x && maxX >= box.minimum.x &&
        minZ <= box.maximum.z && maxZ >= box.minimum.z && box.isInFrustum(this.planes)
      if (visible === current) continue
      if (visible) this.active.add(id)
      else this.active.delete(id)
      changed = true
    }
    return changed
  }

  includes(x: number, z: number) {
    return this.active.has(regionOf(Math.floor(x), Math.floor(z), this.spec ?? LEGACY_WORLD))
  }
}
