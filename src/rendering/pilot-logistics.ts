import type { Kind } from '../data/catalog'
import type { Draw, Rig } from './pilot-kit'

// Design pilot: pipes and tanks, storeys, depots and stations.
function pipeBody(r: Rig) {
  r.taper(0, 0, [[0, 1.1, 1.1, 0.14], [0.16, 1.1, 1.1, 0.14, 'orange'], [0.28, 0.7, 0.7, 0.1], [0.5, 0.6, 0.6, 0.1]], 'graphite')
  r.turn([0, 0.38, 0], [0, 1.42, 0], [[0, 0.36], [0.12, 0.48], [0.82, 0.48, 'orange'], [0.83, 0.52, 'orange'], [0.94, 0.52, 'graphite'], [0.95, 0.4, 'graphite'], [1, 0.3]], 'steel')
}
// Upright vessel with ladder and top walkway; the level gauge of animated.ts sits at (1.46, 0.91).
function vessel(fuel: boolean): Draw {
  return (r) => {
    r.pad(1, false)
    for (const x of [-1, 1]) for (const z of [-1, 1]) r.beam([x * 1.3, 0.1, z * 1.3], [x * 1.0, 1.0, z * 1.0], 0.3, 0.3, 'graphite')
    r.turn([0, 0.35, 0], [0, 4.05, 0], [
      [0, 0.9, 'graphite'], [0.1, 1.5, 'graphite'], [0.19, 1.5, fuel ? 'plate' : 'steel'], [0.2, 1.46, fuel ? 'plate' : 'steel'], [0.42, 1.46, 'orange'], [0.421, 1.5, 'orange'], [0.5, 1.5, 'orange'],
      [0.501, 1.46, fuel ? 'plate' : 'steel'], [0.8, 1.46, 'graphite'], [0.801, 1.5, 'graphite'], [0.86, 1.46, 'graphite'], [0.97, 0.75, 'graphite'], [1, 0.4],
    ], 'steel', 18)
    // Gauge housing on the wall.
    const a = Math.atan2(1.46, 0.91)
    for (const y of [0.8, 3.12]) r.box(0.34, 0.1, 0.24, 1.5 * Math.sin(a) + 0.12, y, 1.5 * Math.cos(a) + 0.05, 'graphite', 0.02)
    r.at(-1.42, 0, 0, 3, () => r.ladder(3.5, 0, 0.16))
    if (fuel) {
      r.at(0.5, 0, 0, 0, () => r.vent(0, 3.95, 0, 0.7, 0.7, 0.35))
      for (const s of [-1, 1]) r.at(s * 1.0, 2.25, 1.02, 0, () => r.hatch(0.1, 0.1, 0, 0, 0, 'orange'))
      r.lamp(-0.4, 4.3, 0, 0.35)
    } else r.cyl(0, 0, 4.05, 4.2, 0.2, 'orange')
    r.rail([[-0.9, 3.72, -0.5], [-0.9, 3.72, 0.6], [0.2, 3.72, 1.0]], 0.6)
  }
}
const valve: Draw = (r) => {
  pipeBody(r)
  r.box(1.5, 0.9, 1.3, 0, 0.9, 0, 'graphite', 0.16)
  r.box(1.56, 0.18, 1.36, 0, 1.12, 0, 'orange')
  r.cyl(0, 0, 1.3, 1.66, 0.16, 'steel')
  // Hand wheel under the open/closed bar (animated.ts, y 1.8).
  r.turn([0, 1.6, 0], [0, 1.72, 0], [[0, 0.62], [0.3, 0.7], [0.7, 0.7, 'graphite'], [1, 0.62]], 'orange', 14)
  r.beam([1.2, 0, 1.2], [1.2, 0.6, 1.2], 0.16, 0.16, 'graphite')
  r.lamp(1.2, 0.72, 1.2, 0.18)
}
const riser: Draw = (r) => {
  r.taper(0, -0.6, [[0, 1.2, 1.2, 0.14], [0.2, 1.2, 1.2, 0.14, 'orange'], [0.34, 0.9, 0.9, 0.1], [0.5, 0.8, 0.8, 0.1]], 'graphite')
  r.turn([0, 0.4, -0.6], [0, 5.35, -0.6], [[0, 0.4], [0.03, 0.5], [0.2, 0.5, 'orange'], [0.201, 0.42], [0.45, 0.42, 'orange'], [0.451, 0.5, 'orange'], [0.49, 0.5], [0.491, 0.42], [0.82, 0.42, 'orange'], [0.821, 0.5], [0.97, 0.5], [1, 0.36]], 'steel')
  for (const s of [-1, 1]) r.beam([s * 0.6, 0.1, -0.2], [s * 0.4, 3.6, -0.5], 0.12, 0.12, 'graphite')
}

const deck: Draw = (r) => {
  r.box(4, 0.22, 4, 0, 3.89, 0, 'graphite', 0)
  for (const s of [-1.9, 1.9]) {
    r.box(4, 0.3, 0.16, 0, 3.8, s, 'orange', 0.03)
    r.box(0.16, 0.3, 4, s, 3.8, 0, 'orange', 0.03)
  }
  for (const x of [-1.25, 0, 1.25]) r.box(0.1, 0.2, 3.7, x, 3.7, 0, 'steel', 0)
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      r.taper(x * 1.72, z * 1.72, [[0, 0.52, 0.52, 0.06], [0.2, 0.52, 0.52, 0.06, 'orange'], [0.34, 0.32, 0.32, 0.05]], 'graphite')
      r.box(0.24, 3.6, 0.24, x * 1.74, 1.98, z * 1.74, 'graphite')
      r.beam([x * 1.7, 3.0, z * 1.7], [x * 1.0, 3.72, z * 1.7], 0.12, 0.14, 'graphite', 0)
      r.beam([x * 1.7, 3.0, z * 1.7], [x * 1.7, 3.72, z * 1.0], 0.12, 0.14, 'graphite', 0)
    }
}
// Same steps as before (sixteen of 25 cm toward +z): the player walks on them.
const stairs: Draw = (r) => {
  for (let i = 0; i < 16; i++) {
    r.box(1.6, 0.07, 0.3, 0, 0.215 + i * 0.25, -1.86 + i * 0.25, 'plate', 0)
    if (!r.far) r.box(1.6, 0.05, 0.05, 0, 0.225 + i * 0.25, -2.0 + i * 0.25, 'yellow', 0)
  }
  for (const s of [-1, 1]) {
    r.beam([s * 0.88, 0.12, -1.95], [s * 0.88, 4.0, 1.93], 0.1, 0.34, 'orange', 0.02)
    r.rail([[s * 0.88, 0.2, -1.9], [s * 0.88, 3.95, 1.85]], 1)
    r.beam([s * 0.8, 0, 1.0], [s * 0.8, 2.9, 1.0], 0.14, 0.14, 'graphite')
  }
}
const wall: Draw = (r) => {
  r.box(4, 4, 0.22, 0, 2, 0, 'graphite', 0)
  r.box(4, 0.4, 0.3, 0, 0.2, 0, 'dark', 0.05)
  r.box(4, 0.24, 0.3, 0, 3.88, 0, 'orange', 0.04)
  for (const x of [-1.86, 0, 1.86]) r.box(0.24, 3.6, 0.3, x, 2, 0, x ? 'orange' : 'plate', 0.05)
  for (const side of [0, 2])
    r.at(0, 0, side ? -0.1 : 0.1, side, () => {
      for (const x of [-0.93, 0.93]) {
        r.hatch(1.45, 1.5, x, 1.35)
        r.hatch(1.45, 1.1, x, 2.95)
      }
      r.hazard(1.4, 0.14, -0.93, 0.5)
      r.hazard(1.4, 0.14, 0.93, 0.5)
      r.strip(0.5, 0.93, 3.6)
    })
}
// Closed only toward its two belt stubs; the goods climb behind open flanks (animated.ts).
const lift: Draw = (r, left) => {
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      r.box(0.24, 7.7, 0.24, x * 1.1, 3.95, z * 1.1, 'graphite')
      r.foot(x * 1.22, z * 1.22, 0.7, 0.5)
    }
  for (const z of [-1.08, 1.08])
    r.at(0, 0, z, z > 0 ? 0 : 2, () => {
      r.box(2.0, 7.4, 0.08, 0, 3.95, -0.05, 'plate', 0)
      for (const y of [2.6, 7.3]) r.box(2.1, 0.24, 0.16, 0, y, 0, 'orange')
      r.louver(1.2, 0.7, 0, 3.25)
      r.strip(0.7, 0, 7.3, 0.08)
    })
  for (const s of [-1, 1])
    for (const y of [1.0, 3.0, 5.0, 7.0]) {
      r.box(0.1, 0.14, 2.1, s * 1.12, y, 0, 'orange', 0.02)
      if (y < 7) r.beam([s * 1.12, y, -0.95], [s * 1.12, y + 2, 0.95], 0.07, 0.07, 'steel', 0)
    }
  r.vent(0, 7.8, 0, 1.5, 1.5, 0.5)
  r.at(0, left ? 4 : 0, 0, 0, () => r.port(0, -2, 2, 'in'))
  r.at(0, left ? 0 : 4, 0, 0, () => r.port(0, 2, 0, 'out'))
}

const handCart: Draw = (r) => {
  r.box(2.2, 0.14, 1.6, 0, 0.62, 0, 'graphite')
  r.box(2.2, 0.62, 0.1, 0, 0.98, -0.76, 'orange', 0.03)
  r.box(2.2, 0.62, 0.1, 0, 0.98, 0.76, 'orange', 0.03)
  for (const s of [-1, 1]) {
    r.box(0.1, 0.62, 1.5, s * 1.06, 0.98, 0, 'orange', 0.03)
    r.turn([s * 0.45, 0.5, -1.05], [s * 0.45, 0.5, -0.87], [[0, 0.46, 'dark'], [0.2, 0.5, 'dark'], [0.8, 0.5, 'dark'], [1, 0.3]], 'dark')
    r.turn([s * 0.45, 0.5, 0.87], [s * 0.45, 0.5, 1.05], [[0, 0.3, 'dark'], [0.2, 0.5, 'dark'], [0.8, 0.5, 'dark'], [1, 0.46]], 'dark')
    r.beam([s * 0.45, 0.9, 0.8], [s * 0.45, 1.05, 1.72], 0.07, 0.07, 'steel', 0)
    r.crate(s * 0.5, 0.7, 0, 0.8, 0.6, 1.0, s > 0 ? 'plate' : 'light')
  }
  r.beam([-0.5, 1.05, 1.72], [0.5, 1.05, 1.72], 0.09, 0.09, 'yellow', 0)
}

// Truck bay in the front left quarter stays flat: vehicles drive onto it.
const freightDepot: Draw = (r) => {
  r.pad(2, false)
  r.box(3.5, 0.03, 3.5, -2, 0.175, 2, 'concrete', 0)
  for (const x of [-3.6, -0.4]) r.box(0.12, 0.02, 3.3, x, 0.2, 2, 'yellow', 0)
  for (const x of [-3.35, 3.35]) r.foot(x, -3.35, 1.0)
  r.at(0, 0, -1.95, 1, () => r.hall(3.4, 6.7, 3.3, { ribs: 4 }))
  r.at(0, 0, -0.22, 0, () => {
    r.shutter(2.3, 2.1, -1.95, 1.35)
    r.hazard(2.3, 0.18, -1.95, 2.52)
    r.strip(0.9, -1.95, 2.78)
    r.door(1.0, 0.2)
  })
  // Crane portal over the bay.
  r.at(-2, 0, 3.45, 0, () => r.arch(3.5, 4.05, 0.3, 0.36, 'orange', 0.6, 0.16))
  r.box(0.5, 0.4, 0.5, -2, 3.35, 3.45, 'graphite')
  r.cyl(-2, 3.45, 2.75, 3.2, 0.05, 'steel', 0.05, 6)
  r.box(0.26, 0.2, 0.26, -2, 2.7, 3.45, 'yellow', 0.04)
  for (const x of [-3.5, -0.5]) r.beam([x, 3.75, 3.4], [x, 3.2, -0.2], 0.2, 0.24, 'graphite')
  // Containers beside the bay.
  for (const [x, y, p] of [[1.1, 0.16, 'orange'], [1.1, 1.12, 'plate'], [3.1, 0.16, 'light']] as const) container(r, x + 0.2, y, 1.25, p)
  r.at(1.4, 0, -1.95, 0, () => r.vent(0, 3.45, 0, 1.6, 1.3, 0.55))
  r.stack(-2.6, -2.6, 3.3, 4.6, 0.2)
  r.antenna(-0.6, -2.6, 3.4, 1.2)
  r.lamp(3.0, 3.7, -1.95, 0.4)
}
function container(r: Rig, x: number, y: number, z: number, paint: 'orange' | 'plate' | 'light', len = 1.7) {
  r.box(1.1, 0.94, len, x, y + 0.47, z, paint, 0.05)
  if (r.far) return
  for (const s of [-1, 1]) for (let i = -2; i <= 2; i++) r.box(0.05, 0.76, 0.12, x + s * 0.56, y + 0.47, z + (i * len) / 5.5, 'graphite', 0)
}
const freightTerminal: Draw = (r) => {
  r.pad(3, false)
  for (const x of [-4, 0, 4]) {
    r.box(3.4, 0.03, 3.6, x, 0.175, 4, 'concrete', 0)
    for (const s of [-1.6, 1.6]) r.box(0.12, 0.02, 3.4, x + s, 0.2, 4, 'yellow', 0)
  }
  r.at(0, 0, -1.9, 1, () => r.hall(6.6, 11.2, 4.1, { ribs: 7, cut: 1.0 }))
  r.at(0, 0, 1.44, 0, () => {
    for (const x of [-4, 0, 4]) {
      r.shutter(2.7, 2.5, x, 1.55)
      r.hazard(2.7, 0.2, x, 2.93)
      r.strip(1.0, x, 3.25)
      r.arch(3.1, 3.4, 0.2, 0.2, 'orange', 0.5, 0.16)
    }
  })
  r.at(-5.66, 0, -1.9, 3, () => r.flank('LDL', 5.6, 1.8, 1.2))
  r.at(5.66, 0, -1.9, 1, () => r.flank('LWL', 5.6, 1.8, 1.2))
  // One gantry along the bays with a trolley per bay.
  for (const x of [-5.6, 5.6]) {
    r.box(0.36, 3.6, 0.36, x, 1.95, 5.4, 'orange')
    r.taper(x, 5.4, [[0, 0.7, 0.7, 0.08], [0.3, 0.7, 0.7, 0.08, 'orange'], [0.5, 0.44, 0.44, 0.06]], 'graphite')
  }
  r.box(11.5, 0.4, 0.44, 0, 3.8, 5.4, 'graphite')
  r.at(0, 3.8, 5.63, 0, () => r.hazard(5, 0.24))
  for (const x of [-4, 0, 4]) {
    r.box(0.6, 0.4, 0.62, x, 3.45, 5.4, 'orange')
    r.cyl(x, 5.4, 2.9, 3.3, 0.05, 'steel', 0.05, 6)
    r.box(0.3, 0.2, 0.3, x, 2.85, 5.4, 'yellow', 0.04)
  }
  for (const x of [-3, 0.2]) r.vent(x, 4.2, -2, 2.0, 1.6, 0.6)
  r.stack(3.6, -3, 4.1, 5.8, 0.24)
  for (const [x, h] of [[4.6, 1.6], [4.9, 1.0]]) r.antenna(x, -1.5, 4.2, h)
}
// The siding in the front left keeps its measures: trains stop on it.
const railStation: Draw = (r) => {
  r.box(11.76, 0.3, 11.76, 0, 0.15, 0, 'concrete', 0.05)
  r.box(11.6, 0.02, 0.2, 0, 0.31, 5.7, 'yellow', 0)
  r.box(2.4, 0.06, 4.4, -4, 0.33, 3.8, 'dark', 0)
  for (const z of [2.2, 3, 3.8, 4.6, 5.4]) r.box(2, 0.05, 0.22, -4, 0.385, z, 'soil', 0)
  for (const x of [-4.6, -3.4]) r.box(0.07, 0.05, 4.4, x, 0.44, 3.8, 'steel', 0)
  // Canopy of portal frames over the back half, office at its right end.
  for (const x of [-5.3, -1.8, 1.7]) r.at(x, 0, -3.1, 1, () => r.arch(5.0, 4.5, 0.36, 0.4, 'orange', 1.1, 0.3))
  r.box(7.4, 0.16, 3.0, -1.8, 4.72, -3.1, 'plate', 0.03)
  for (const s of [-1, 1]) r.beam([-5.5, 4.3, -3.1 + s * 1.95], [1.9, 4.3, -3.1 + s * 1.95], 0.1, 1.1, 'graphite', 0)
  for (const x of [-4.2, -2.4, -0.6, 1.0]) r.vent(x, 4.78, -3.1, 0.9, 1.6, 0.36)
  r.at(3.9, 0, -3.2, 0, () => {
    r.hall(3.6, 4.6, 3.6, { y0: 0.3, ribs: 3 })
    r.at(0, 0, 2.35, 0, () => {
      r.door(-0.8, 0.3)
      r.window(1.2, 0.8, 0.7, 1.7)
    })
    r.at(1.82, 0, 0, 1, () => r.flank('WL', 4.2, 2.0, 1.2))
    r.vent(0, 3.9, -0.6, 1.4, 1.4, 0.55)
    r.antenna(0.9, -1.6, 3.9, 1.5)
  })
  // Loading crane from the siding to the stacks.
  for (const x of [-5.4, 1.4]) {
    r.box(0.34, 4.2, 0.34, x, 2.4, 1.0, 'orange')
    r.taper(x, 1.0, [[0.3, 0.8, 0.8, 0.1], [0.6, 0.8, 0.8, 0.1, 'orange'], [0.8, 0.46, 0.46, 0.06]], 'graphite')
  }
  r.box(7.2, 0.42, 0.46, -2, 4.5, 1.0, 'graphite')
  r.at(-2, 4.5, 1.24, 0, () => r.hazard(3.4, 0.24))
  r.box(0.8, 0.5, 0.8, -4, 4.1, 1.0, 'orange')
  r.cyl(-4, 1.0, 3.2, 3.9, 0.06, 'steel', 0.06, 6)
  r.box(1.4, 0.14, 0.5, -4, 3.15, 1.0, 'yellow', 0.03)
  for (const [x, y, p] of [[-0.9, 0.3, 'orange'], [-0.9, 1.24, 'plate'], [0.5, 0.3, 'light'], [0.5, 1.24, 'orange'], [1.9, 0.3, 'plate']] as const) container(r, x, y, 3.3, p, 2.4)
  r.lamp(4.9, 4.15, -2.0, 0.4)
}

const pipe: Draw = (r) => pipeBody(r)
export const logistics: [Kind, Draw][] = [
  ['pipe', pipe],
  ['pipe_curve', pipe],
  ['pipe_tee', pipe],
  ['pipe_riser', riser],
  ['valve', valve],
  ['tank', vessel(false)],
  ['fuel_storage', vessel(true)],
  ['deck', deck],
  ['stairs', stairs],
  ['wall', wall],
  ['lift', lift],
  ['hand_cart', handCart],
  ['freight_depot', freightDepot],
  ['freight_terminal', freightTerminal],
  ['rail_station', railStation],
]
