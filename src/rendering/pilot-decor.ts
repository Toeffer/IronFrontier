import { Matrix } from '@babylonjs/core/Maths/math.vector'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import { pilotMaterials, Rig, type V } from './pilot-kit'

// Design pilot: the pieces that are no buildings of the catalog. Same kit, same coordinates (metres, y up, front = +z).

// Distant model of the Blender miner (art/blender/buildings/miner.py): same outline, drill and head at rest.
export function minerFarRig() {
  const r = new Rig(true),
    along = (t: number): V => [-0.32 - 0.36 * t, 3.12 - 0.933 * t, 0]
  r.box(1.82, 0.25, 2.38, 0.76, 0.125, -0.04, 'graphite')
  r.box(1.47, 1.26, 2.1, 0.99, 0.85, -0.2, 'graphite')
  r.box(1.79, 1.33, 2.4, 0.76, 2.1, -0.04, 'graphite')
  r.taper(0.81, -0.06, [[2.5, 1.74, 2.42, 0.09, 'orange'], [2.62, 1.8, 2.42, 0.12, 'orange'], [3.04, 1.4, 1.86, 0.13], [3.15, 1.22, 1.7, 0.12]], 'graphite')
  for (const s of [-1, 1]) {
    r.taper(-1.42, s * 1.2, [[0, 1.1, 1.0, 0.1], [0.34, 0.75, 0.72, 0.08, 'orange'], [0.44, 0.72, 0.7, 0.08]], 'graphite')
    r.beam([-1.39, 0.4, s * 1.2], [-0.13, 2.95, s * 0.97], 0.44, 0.43, 'graphite')
    r.beam([-1.5, 0.67, s * 0.96], [-0.98, 1.8, s * 0.96], 0.28, 0.28, 'orange')
    r.beam([1.28, 0.53, s * 1.2], [0.68, 2.7, s * 1.06], 0.34, 0.33, 'graphite')
    r.box(0.72, 0.66, 0.43, -0.17, 2.98, s * 0.98, 'orange')
    r.box(0.24, 0.8, 0.52, s * 0.89, 1.0, 1.49, 'orange')
  }
  r.box(1.96, 0.29, 0.6, 0, 1.53, 1.49, 'orange')
  r.box(1.5, 0.9, 0.13, 0, 0.98, 0.9, 'dark')
  r.box(1.48, 0.3, 1.1, 0, 0.45, 1.39, 'dark')
  r.box(0.5, 0.4, 2.1, -0.29, 3.1, 0, 'graphite')
  r.beam(along(-0.49), along(0.19), 1.18, 1.26, 'orange')
  r.tube(along(0.15), along(1.17), 0.46, 'graphite', 10)
  r.tube(along(0.95), along(1.03), 0.49, 'cyan', 10)
  r.tube(along(1.2), along(3.2), 0.44, 'steel', 9, 0.05)
  r.cyl(1.35, -0.7, 2.7, 3.58, 0.19, 'steel')
  return r
}
// Supply station at the start: a manned hall with an open counter under its sign on +x, mast behind it.
// The name board itself is a texture (landscape.ts) on the frame at x = 1.62, y = 3.05.
export function stationRig() {
  const r = new Rig()
  r.pad(1)
  r.at(-0.2, 0, 0, 0, () => {
    r.hall(2.5, 2.9, 2.5, { ribs: 3, body: 'light', cut: 0.55 })
    r.at(1.25, 0, 0, 1, () => {
      for (const s of [-1, 1]) r.at(s * 0.72, 0, 0, 0, () => r.shutter(1.0, 1.05, 0, 1.2, 0.02))
      r.box(2.7, 0.14, 0.5, 0, 0.62, 0.3, 'steel', 0.04)
      r.hazard(2.5, 0.2, 0, 0.44, 0.24)
      // Awning that carries the name board.
      r.box(2.8, 0.1, 0.62, 0, 1.98, 0.32, 'orange', 0.03)
      for (const s of [-1.3, 1.3]) r.beam([s, 1.4, 0.06], [s, 1.95, 0.55], 0.08, 0.08, 'graphite', 0)
      r.strip(1.4, 0, 1.86, 0.52)
      r.box(2.5, 0.92, 0.1, 0, 3.05, 0.52, 'graphite', 0.04)
      for (const s of [-0.9, 0.9]) r.beam([s, 2.55, -0.25], [s, 2.7, 0.5], 0.09, 0.09, 'graphite', 0)
    })
    r.at(0, 0, 1.47, 0, () => {
      r.door(-0.35, 0.2, 0, 1.75)
      r.window(0.5, 0.5, 0.62, 1.5)
    })
    r.at(0, 0, -1.47, 2, () => {
      r.louver(1.1, 0.8, 0, 1.3)
      r.strip(0.8, 0, 1.95)
    })
    r.at(-1.25, 0, 0, 3, () => r.flank('WL', 2.6, 1.35, 0.8))
    r.vent(-0.35, 2.62, -0.7, 0.9, 0.8, 0.42)
    r.antenna(-0.7, 0.7, 2.62, 1.9)
    r.cyl(-0.7, 0.7, 4.5, 4.72, 0.11, 'hot', 0.08, 8)
  })
  r.crate(1.35, 0.16, -1.2, 0.5, 0.42, 0.5)
  r.crate(1.35, 0.58, -1.2, 0.44, 0.36, 0.44, 'light')
  return r
}
// Field workshop: 1 folding bench, 2 with kiln and charcoal mound, 3 metal bench. Origin = middle of the bench.
export function workshopRig(stage: number) {
  const r = new Rig(),
    metal = stage >= 3,
    top = metal ? 0.94 : 0.83
  if (metal) {
    r.box(1.44, 0.09, 0.72, 0, 0.9, 0, 'steel', 0.025)
    for (const x of [-0.6, 0.6]) r.box(0.12, 0.86, 0.6, x, 0.43, 0, 'graphite', 0.03)
    r.box(1.1, 0.05, 0.52, 0, 0.3, 0, 'plate', 0)
    r.at(0, 0.72, 0.3, 0, () => r.hatch(0.9, 0.2, 0, 0, 0, 'orange'))
    r.crate(-0.2, 0.32, 0, 0.45, 0.28, 0.36)
    r.beam([-0.62, 0.94, -0.3], [-0.62, 1.55, -0.3], 0.05, 0.05, 'graphite', 0)
    r.beam([0.62, 0.94, -0.3], [0.62, 1.55, -0.3], 0.05, 0.05, 'graphite', 0)
    r.box(1.3, 0.45, 0.04, 0, 1.3, -0.3, 'plate', 0)
    r.strip(0.7, 0, 1.6, -0.3)
  } else {
    r.box(1.24, 0.06, 0.64, 0, 0.8, 0, 'petrol', 0.02)
    for (const z of [-0.31, 0.31]) r.box(1.26, 0.09, 0.03, 0, 0.79, z, 'orange', 0)
    for (const z of [-0.24, 0.24]) for (const s of [-1, 1]) r.beam([s * 0.52, 0, z], [-s * 0.34, 0.77, z], 0.045, 0.045, 'steel', 0)
  }
  // Vice, hammer and a bar left on the top.
  r.box(0.16, 0.16, 0.24, 0.45, top + 0.08, 0.12, 'graphite', 0.03)
  r.tube([0.45, top + 0.1, 0.2], [0.45, top + 0.1, 0.36], 0.025, 'steel', 6)
  r.beam([-0.4, top + 0.03, 0.1], [-0.12, top + 0.03, 0.2], 0.035, 0.035, 'brick', 0)
  r.box(0.07, 0.07, 0.17, -0.42, top + 0.04, 0.1, 'steel', 0.01)
  if (stage < 2) return r
  r.turn([1.5, 0, 0], [1.5, 1.35, 0], [[0, 0.56, 'concrete'], [0.2, 0.52, 'graphite'], [0.26, 0.52, 'concrete'], [0.58, 0.42, 'orange'], [0.62, 0.4, 'concrete'], [0.72, 0.2, 'steel'], [1, 0.17]], 'concrete', 12)
  r.box(0.46, 0.42, 0.24, 1.5, 0.34, 0.44, 'graphite', 0.05)
  r.box(0.28, 0.24, 0.04, 1.5, 0.35, 0.56, 'hot', 0)
  r.turn([1.5, 0, 1.15], [1.5, 0.52, 1.15], [[0, 0.46], [0.5, 0.36], [0.9, 0.14], [1, 0.08]], 'dark', 9)
  for (const [x, z] of [[1.05, 1.0], [1.85, 0.9], [1.72, 1.5]]) r.box(0.12, 0.09, 0.1, x, 0.045, z, 'dark', 0.02)
  return r
}
// Dwelling next to a supply hub: walls 2.6 m, roof 3 m, 3 m high (the collision body of settlement-decor.ts).
export function houseRig() {
  const r = new Rig()
  r.box(2.9, 0.16, 2.9, 0, 0.08, 0, 'dark', 0.05)
  r.hall(2.5, 2.5, 2.4, { ribs: 2, body: 'light', slope: 'orange', roof: 'plate', cut: 0.6 })
  r.at(0, 0, 1.27, 0, () => {
    r.door(-0.42, 0.16, 0, 1.75)
    r.window(0.62, 0.6, 0.6, 1.45)
    r.box(0.8, 0.2, 0.2, 0.6, 0.85, 0.08, 'graphite', 0.03)
    for (const x of [0.38, 0.6, 0.82]) r.box(0.17, 0.15, 0.15, x, 1.0, 0.09, 'leaf', 0.04)
  })
  for (const side of [1, 3]) r.at(side === 1 ? 1.26 : -1.26, 0, 0, side, () => {
    r.window(1.3, 0.55, 0, 1.4)
    r.box(1.1, 0.1, 0.02, 0, 1.4, 0.1, 'hot', 0)
  })
  r.at(0, 0, -1.27, 2, () => r.louver(0.8, 0.5, 0, 1.4))
  r.vent(0.3, 2.52, -0.4, 0.7, 0.6, 0.35)
  r.cyl(-0.5, -0.5, 2.5, 3.05, 0.09, 'steel', 0.09, 8)
  return r
}
// Guard rail on one 4 m deck edge, along x; y = 0 is the deck top.
export function deckRailRig() {
  const r = new Rig()
  for (const y of [1.1, 0.55]) r.beam([-2, y, 0], [2, y, 0], 0.06, 0.06, 'yellow', 0)
  for (const x of [-1.94, 0, 1.94]) {
    r.beam([x, 0, 0], [x, 1.1, 0], 0.07, 0.07, 'yellow', 0)
    r.box(0.16, 0.12, 0.14, x, 0.06, 0, 'graphite', 0.02)
  }
  r.box(3.9, 0.12, 0.04, 0, 0.06, 0, 'graphite', 0)
  return r
}
// One mesh for all copies of a rig: [x, y, z, yaw].
export function scatter(s: Scene, rig: Rig, name: string, spots: number[][]): Mesh {
  return spread(rig.build(s, name, pilotMaterials(s)), spots)
}
export function spread(mesh: Mesh, spots: number[][]): Mesh {
  const data = new Float32Array(spots.length * 16)
  spots.forEach(([x, y, z, yaw], i) => Matrix.RotationY(yaw).setTranslationFromFloats(x, y, z).copyToArray(data, i * 16))
  mesh.thinInstanceSetBuffer('matrix', data)
  mesh.isVisible = true
  return mesh
}
