import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { AssetContainer } from '@babylonjs/core/assetContainer'
import type { Scene } from '@babylonjs/core/scene'
import { catalog, type Kind } from '../data/catalog'
import { bakeParts, loadModel } from './pilot-miner'
import type { V } from './pilot-kit'
import table from './lab-models.json'

// One moving part, in rotation-0 coordinates around the model centre: it is shown at every place in `at` and runs through
// the keys [t, dx, dy, dz, angle around axis] in a round of `period` ticks; 0 stands for one job of the machine.
// Wheels of vehicles count metres instead of ticks: their period is the circumference.
export type LabMotion = { at: V[]; axis: V; path: [number, number, number, number, number][]; period: number }

// A lit plate of a display, w wide along z and h high, centred on `at`: the part of stock number `of` between `from` and `to`.
// It fills steadily along `grow` or, without it, lights as soon as the stock passes `from`.
export type LabShow = { at: V; w: number; h: number; of: number; from: number; to: number; grow: 'x' | 'y' | null }

// Models of the design lab (D-98): one packed GLB per kind, written by the lab's spiel.py and spiel_paket.py together with the table.
// lamp is the foot of the status lamp, head the three terminals of the overhead line.
// Tracks have files of their own for some axes: the name is the kind and X or C; Grid is the mast that links two grids.
type LabFile = { file: string; lamp: V | null; moving: LabMotion[]; show: LabShow[]; head: V[] }
export const labModels = table as unknown as Partial<Record<Kind, LabFile>>
export type LabAxis = '' | 'X' | 'C' | 'Grid'
export const labVehicles = ['vehicle_truck', 'vehicle_truck_empty', 'vehicle_locomotive', 'vehicle_wagon', 'vehicle_wagon_empty'] as const
type LabThing = Kind | (typeof labVehicles)[number] | 'deck_rail'
export type LabName = `${LabThing}${LabAxis}`
const labFile = (name: LabName) => (table as unknown as Record<string, LabFile>)[name]!

// Centre and size of the lit part of a plate, or null while it is dark. x grows towards -z, from left to right for the viewer.
export function litPlate(s: LabShow, stock: number) {
  const q = Math.min(1, (stock - s.from) / (s.to - s.from))
  if (!(q > 0)) return null
  const w = s.grow === 'x' ? s.w * q : s.w,
    h = s.grow === 'y' ? s.h * q : s.h
  return { x: s.at[0], y: s.at[1] - (s.h - h) / 2, z: s.at[2] + (s.w - w) / 2, w, h }
}

// Place and angle at time t (0 to 1) of a round.
export function labPose(path: LabMotion['path'], t: number) {
  const i = Math.max(1, path.findIndex((key) => key[0] >= t)),
    a = path[i - 1],
    b = path[i],
    q = (t - a[0]) / (b[0] - a[0])
  return [1, 2, 3, 4].map((k) => a[k] + (b[k] - a[k]) * q)
}

export class LabModel {
  private whole: Mesh | null = null
  readonly reach: number
  constructor(
    readonly body: Mesh,
    readonly parts: { mesh: Mesh; motion: LabMotion }[],
    size: number,
    readonly far: Mesh,
    readonly show: LabShow[] = [],
  ) {
    this.reach = 26 + 10 * size
    body.addLODLevel(this.reach, far)
  }
  // The other hand of a bend or the other axis of a track, for models without moving parts.
  variant(change: Matrix) {
    const [body, far] = [this.body, this.far].map((mesh) => {
      const copy = mesh.clone(mesh.name + ' Variante', null)
      copy.makeGeometryUnique()
      copy.bakeTransformIntoVertices(change)
      copy.isVisible = copy.isPickable = false
      return copy
    })
    body.addLODLevel(this.reach, far)
    return body
  }
  // Building preview: everything in one mesh, made when the kind is chosen for the first time.
  get ghost() {
    if (!this.parts.length) return this.body
    if (!this.whole) {
      const parts = this.parts.flatMap(({ mesh, motion }) =>
        motion.at.map((at) => {
          const copy = mesh.clone('', null)
          copy.makeGeometryUnique()
          return copy.bakeTransformIntoVertices(Matrix.Translation(...at))
        }),
      )
      this.whole = Mesh.MergeMeshes([this.body, ...parts], false, true, undefined, false, true)!
      for (const part of parts) part.dispose()
      this.whole.name = this.body.name + ' Vorschau'
      this.whole.isVisible = this.whole.isPickable = false
    }
    return this.whole
  }
  place(body: AbstractMesh) {
    return this.parts.map(({ mesh, motion }) =>
      motion.at.map((at) => {
        const part = mesh.createInstance(mesh.name + ' ' + (body.metadata?.building ?? body.name))
        part.parent = body
        part.position.set(...at)
        part.metadata = body.metadata
        part.isPickable = body.isPickable
        // The far model shows the parts at rest, so they leave the picture exactly when it replaces the building.
        const own = part.getLOD.bind(part)
        // Babylon skips a mesh whose level is null, although its types do not say so.
        part.getLOD = (camera) => (body.getLOD(camera) === this.body ? own(camera) : null) as AbstractMesh
        return part
      }),
    )
  }
  // time in ticks, null for a machine at rest; progress of the current job, if there is one.
  animate(placed: ReturnType<LabModel['place']>, time: number | null, progress: number | null) {
    for (const [i, { motion }] of this.parts.entries()) {
      const round = motion.period || 100,
        t = time === null ? 0 : !motion.period && progress !== null ? progress : (time % round) / round,
        [x, y, z, angle] = labPose(motion.path, t),
        turn = Quaternion.RotationAxis(new Vector3(...motion.axis), angle)
      for (const [k, part] of placed[i].entries()) {
        const at = motion.at[k]
        part.position.set(at[0] + x, at[1] + y, at[2] + z)
        part.rotationQuaternion = turn
      }
    }
  }
}

function prepare(container: AssetContainer, scene: Scene, kind: LabThing, name: LabName) {
  const meshes = container.meshes.filter((m): m is Mesh => m.getTotalIndices() > 0),
    // Vehicles and the handrail are not in the catalogue and stay within one cell.
    { size, label } = catalog[kind as Kind] ?? { size: 1, label: name },
    motions = labFile(name).moving,
    created: Mesh[] = [],
    // -2 far model, -1 building, otherwise the number of the moving part
    group = (m: Mesh) => {
      const name = m.name + ' ' + (m.parent?.name ?? '')
      return name.includes('_Far') ? -2 : Number(/_Move(\d+)/.exec(name)?.[1] ?? -1)
    },
    bake = (i: number, name: string) => {
      const parts = meshes.filter((m) => group(m) === i)
      if (!parts.length) throw Error('fehlt: ' + name)
      const mesh = bakeParts(scene, label + ' Labor' + name, parts, created)
      mesh.isVisible = mesh.isPickable = false
      mesh.receiveShadows = true
      return mesh
    }
  try {
    container.addAllToScene()
    const near = bake(-1, ''),
      far = bake(-2, ' fern'),
      { minimum, maximum } = near.getBoundingInfo().boundingBox,
      edge = size * 2 + 0.2
    // Written so that NaN fails as well.
    if (!(minimum.x > -edge && minimum.z > -edge && maximum.x < edge && maximum.z < edge && minimum.y > -0.2 && maximum.y < 20))
      throw Error('ungültiger Grundriss')
    if (meshes.some((m) => group(m) >= motions.length)) throw Error('Bewegung passt nicht zur Tabelle')
    const parts = motions.map((motion, i) => {
      const mesh = bake(i, ' Teil ' + i),
        [x, y, z] = motion.at[0]
      mesh.bakeTransformIntoVertices(Matrix.Translation(-x, -y, -z))
      return { mesh, motion }
    })
    container.populateRootNodes()
    for (const node of container.rootNodes) node.dispose()
    return new LabModel(near, parts, size, far, labFile(name).show)
  } catch (error) {
    for (const mesh of created) if (!mesh.isDisposed()) mesh.dispose()
    container.dispose()
    throw error
  }
}

const pending = new WeakMap<Scene, Map<LabName, Promise<LabModel | null>>>(),
  queue = new WeakMap<Scene, Promise<unknown>>()

// Loads a kind once per scene, when the first one is shown. Until then, and if it fails, the kit model stays.
// One after the other, so that a factory with many kinds does not stop the picture.
export function loadLabModel(scene: Scene, kind: LabThing, axis: LabAxis = '') {
  const name = `${kind}${axis}` as LabName,
    loads = pending.get(scene) ?? new Map<LabName, Promise<LabModel | null>>()
  pending.set(scene, loads)
  let load = loads.get(name)
  if (!load) {
    load = (queue.get(scene) ?? Promise.resolve()).then(() => loadModel(scene, 'labor/' + labFile(name).file, (container) => prepare(container, scene, kind, name)))
    loads.set(name, load)
    queue.set(scene, load)
  }
  return load
}
