import type { Kind } from '../data/catalog'
import type { Draw, Rig, V } from './pilot-kit'

// Design pilot: metal, chemistry and electronics. Moving parts of animated.ts keep their places from concept.ts.

// Upright column with ladder ring platforms.
function column(r: Rig, x: number, z: number, y0: number, y1: number, radius: number, rings: number[]) {
  r.turn([x, y0, z], [x, y1, z], [[0, radius * 1.15, 'graphite'], [0.05, radius * 1.15, 'steel'], [0.06, radius, 'steel'], [0.93, radius, 'graphite'], [1, radius * 0.45]], 'steel', 14)
  for (const y of rings) {
    r.turn([x, y - 0.12, z], [x, y + 0.12, z], [[0, radius * 1.02, 'orange'], [0.1, radius * 1.1, 'orange'], [0.9, radius * 1.1, 'orange'], [1, radius * 1.02]], 'orange', 14)
  }
}
// Octagonal walkway with rail around a column.
function ringWalk(r: Rig, x: number, z: number, y: number, radius: number) {
  const points = Array.from({ length: 9 }, (_, i): V => {
    const a = ((i + 0.5) * Math.PI) / 4
    return [x + Math.cos(a) * (radius + 0.42), y, z + Math.sin(a) * (radius + 0.42)]
  })
  r.turn([x, y - 0.12, z], [x, y, z], [[0, radius + 0.3], [0.5, radius + 0.5], [1, radius + 0.5]], 'graphite', 8)
  r.rail(points, 0.9)
}

const fuelMiner: Draw = (r) => {
  r.pad(1, false)
  for (const s of [-1, 1]) {
    r.beam([s * 1.35, 0.1, 0.4], [s * 0.45, 2.75, 0.4], 0.24, 0.3, 'orange')
    r.beam([s * 1.35, 0.1, -0.5], [s * 0.45, 2.75, 0.2], 0.16, 0.18, 'graphite')
    r.taper(s * 1.38, 0.4, [[0, 0.62, 0.62, 0.08], [0.24, 0.62, 0.62, 0.08, 'orange'], [0.4, 0.4, 0.4, 0.06]], 'graphite')
  }
  r.box(1.3, 0.5, 0.8, 0, 2.85, 0.35, 'graphite', 0.1)
  r.box(1.36, 0.16, 0.86, 0, 2.95, 0.35, 'orange')
  // Short auger into the deposit.
  r.turn([0, 2.7, 0.35], [0, 0.2, 0.35], [[0, 0.28, 'graphite'], [0.25, 0.28, 'orange'], [0.3, 0.2, 'steel'], [0.8, 0.16, 'steel'], [1, 0.02]], 'steel')
  for (let i = 0; i < 4; i++) r.turn([0, 1.75 - i * 0.4, 0.35], [0, 1.65 - i * 0.4, 0.35], [[0, 0.2], [0.5, 0.42 - i * 0.05], [1, 0.2]], 'steel')
  // Boiler with firebox and flue.
  r.turn([-0.75, 0.9, -1.0], [0.75, 0.9, -1.0], [[0, 0.3], [0.08, 0.5, 'graphite'], [0.3, 0.5, 'orange'], [0.31, 0.53, 'orange'], [0.4, 0.53, 'graphite'], [0.41, 0.5, 'graphite'], [0.92, 0.5], [1, 0.3]], 'graphite')
  r.box(1.3, 0.4, 0.8, 0, 0.36, -1.0, 'graphite')
  r.stack(0.5, -1.05, 1.3, 2.7, 0.14)
  r.at(-0.78, 0.85, -1.0, 3, () => r.hatch(0.4, 0.35))
  r.lamp(0.4, 3.2, 0.35)
}

const waterPump: Draw = (r) => {
  r.pad(1)
  r.box(2.3, 0.5, 1.9, 0, 0.4, -0.2, 'graphite', 0.1)
  r.taper(0, -0.2, [[0.6, 2.2, 1.8, 0.2], [1.35, 2.2, 1.8, 0.2, 'orange'], [1.6, 2.3, 1.9, 0.24], [1.95, 1.7, 1.5, 0.3]], 'graphite')
  // Open cowl around the pooled impeller (y 2.13).
  r.turn([0, 1.9, -0.1], [0, 2.3, -0.1], [[0, 0.62, 'graphite'], [0.85, 0.62, 'orange'], [1, 0.6, 'dark'], [1, 0.52, 'dark'], [0.2 + 1, 0.05]], 'graphite', 16)
  // Volute and suction pipe on the left.
  r.turn([-1.3, 1.1, 0.2], [-1.3, 1.1, 0.95], [[0, 0.5, 'steel'], [0.1, 0.62, 'steel'], [0.7, 0.62, 'orange'], [0.72, 0.68, 'orange'], [0.9, 0.68, 'graphite'], [1, 0.3]], 'steel', 14)
  r.pipe([[-1.3, 0.1, 0.55], [-1.3, 0.8, 0.55]], 0.2)
  r.pipe([[-1.3, 1.6, 0.5], [-1.3, 2.05, 0.4], [-0.75, 2.05, 0.1]], 0.13)
  r.at(1.12, 1.05, -0.2, 1, () => r.louver(1.2, 0.55))
  r.at(0, 1.05, -1.11, 2, () => r.louver(1.4, 0.55))
  r.at(0.75, 1.15, 0.71, 0, () => r.hatch(0.6, 0.45))
  r.bottle(1.35, 0.8, 0.16, 1.2, 0.2)
  r.lamp(0.85, 1.95, -0.85, 0.35)
}
const oilPump: Draw = (r) => {
  r.pad(1)
  r.box(2.5, 0.8, 1.6, 0, 0.55, -0.5, 'graphite', 0.12)
  // A-frames carry the pooled walking beam (pivot at 3.2 m).
  for (const z of [-0.62, 0.22]) for (const s of [-1, 1]) r.beam([s * 0.85, 0.5, z], [s * 0.08, 3.12, -0.2 + (z + 0.2) * 0.45], 0.2, 0.18, 'graphite')
  r.tube([0, 3.06, -0.55], [0, 3.06, 0.15], 0.14, 'steel')
  r.beam([-0.5, 1.75, -0.6], [0.5, 1.75, -0.6], 0.14, 0.14, 'orange')
  r.beam([-0.5, 1.75, 0.2], [0.5, 1.75, 0.2], 0.14, 0.14, 'orange')
  r.vent(0, 0.95, -0.35, 1.3, 1.0, 0.62)
  // Well head under the left end, crank with counterweight under the right end.
  r.turn([-1.35, 0.16, -0.2], [-1.35, 1.5, -0.2], [[0, 0.34, 'graphite'], [0.2, 0.34, 'orange'], [0.21, 0.4, 'orange'], [0.32, 0.4], [0.33, 0.2], [0.9, 0.2, 'orange'], [0.91, 0.26, 'orange'], [1, 0.2]], 'steel')
  r.cyl(-1.35, -0.2, 1.5, 2.9, 0.045, 'chrome', 0.045, 6)
  r.turn([1.3, 1.15, -0.05], [1.3, 1.15, -0.45], [[0, 0.5], [0.2, 0.66], [0.8, 0.66], [1, 0.5]], 'orange', 14)
  r.box(0.3, 0.95, 0.3, 1.3, 0.6, -0.25, 'graphite')
  r.cyl(1.35, -0.2, 1.4, 2.9, 0.06, 'steel', 0.06, 6)
  r.at(-1.26, 0.6, -0.7, 3, () => r.strip(0.5))
  r.at(0, 0.6, -1.31, 2, () => r.louver(1.6, 0.42))
  r.bottle(0.95, -1.05, 0.95, 0.9, 0.17)
  r.lamp(-0.95, 1.2, -1.0, 0.3)
}

const cokeOven: Draw = (r) => {
  r.pad(1)
  // Battery of three ovens above the outlet; pilotGlow lights the doors.
  r.box(3.0, 1.5, 2.3, 0, 0.9, -0.3, 'graphite', 0.12)
  r.at(0, 0, -0.3, 0, () => r.hall(3.0, 2.2, 1.55, { y0: 1.55, cut: 0.5, ribs: 2 }))
  r.at(0, 2.2, 0.82, 0, () => {
    for (const x of [-0.84, 0, 0.84]) {
      r.box(0.66, 0.92, 0.1, x, 0, 0, 'steel', 0.04)
      r.box(0.5, 0.74, 0.1, x, 0, 0.04, 'brick', 0.02)
    }
    r.box(2.6, 0.12, 0.3, 0, -0.58, 0.08, 'graphite')
    for (const x of [-1.26, -0.42, 0.42, 1.26]) r.box(0.12, 1.1, 0.16, x, 0, 0.04, 'orange', 0.03)
  })
  // Charging car rail and coal hopper on the roof, gas main at the back.
  r.taper(0.45, -0.3, [[3.05, 0.9, 0.9, 0.08], [3.35, 1.4, 1.3, 0.12, 'orange'], [3.55, 1.45, 1.35, 0.12]], 'graphite')
  r.pipe([[-1.2, 1.2, -1.4], [-1.2, 3.35, -1.2], [-0.5, 3.35, -1.1], [0.6, 3.35, -1.1]], 0.16)
  r.stack(-0.85, -0.4, 3.0, 5.6, 0.25)
  for (const side of [1, 3]) r.at(side === 1 ? 1.52 : -1.52, 0, -0.3, side, () => r.flank('LH', 2.0, 0.95, 0.75))
  r.at(1.53, 1.75, -0.3, 1, () => {
    r.balcony(1.9, 0.3)
    r.ladder(1.3, 0.6)
  })
  r.lamp(1.05, 3.4, 0.45, 0.35)
}

const steelworks: Draw = (r) => {
  r.pad(2)
  // Furnace hall back left with the tapping mouth (glow at -1.9, 1.1), casting bay on the right.
  r.at(-1.6, 0, -1.8, 0, () => r.hall(4.0, 3.5, 4.1, { ribs: 3, cut: 1.05 }))
  r.at(-1.9, 0, -0.03, 0, () => {
    r.arch(2.3, 2.1, 0.32, 0.5, 'graphite', 0.5, 0.16)
    r.box(1.7, 1.7, 0.04, 0, 1.0, -0.02, 'brick', 0)
    r.strip(0.9, 0, 2.55, 0.05)
    r.louver(2.4, 0.6, 0, 3.05, 0.02)
  })
  r.box(1.0, 0.24, 1.3, -1.9, 0.36, 0.75, 'graphite')
  r.box(0.6, 0.05, 1.3, -1.9, 0.49, 0.75, 'brick', 0)
  r.at(1.95, 0, -1.2, 0, () => {
    r.hall(3.0, 3.9, 2.5, { ribs: 3, cut: 0.62, slope: 'plate' })
    r.at(1.52, 0, 0, 1, () => r.flank('SL', 3.6, 1.35, 0.9))
    r.vent(0, 2.65, -0.6, 1.5, 1.5, 0.55)
  })
  // Ladle in its crane portal above the casting pit.
  r.at(-0.4, 0, 2.35, 1, () => {
    for (const z of [-2.7, 0.45]) r.at(0, 0, z, 0, () => r.arch(2.1, 3.6, 0.28, 0.32, 'orange', 0.55, 0.16))
    r.box(0.5, 0.34, 3.5, 0, 3.62, -1.12, 'graphite')
  })
  r.turn([-1.6, 1.55, 2.35], [-1.6, 2.65, 2.35], [[0, 0.42, 'graphite'], [0.1, 0.58, 'steel'], [0.6, 0.66, 'orange'], [0.61, 0.72, 'orange'], [0.8, 0.72, 'graphite'], [1, 0.72, 'dark'], [1, 0.5]], 'graphite', 14)
  for (const s of [-1, 1]) r.beam([-1.6 + s * 0.74, 2.3, 2.35], [-1.6 + s * 0.3, 3.5, 2.35], 0.08, 0.08, 'steel', 0)
  r.box(2.0, 0.75, 1.5, -1.6, 0.55, 2.35, 'graphite', 0.14)
  r.box(1.3, 0.06, 0.9, -1.6, 0.94, 2.35, 'brick', 0)
  // Off-gas: thick elbow from the furnace roof into the stacks.
  r.pipe([[-0.9, 4.1, -2.4], [-0.9, 4.9, -2.4], [0.7, 4.9, -2.7], [0.7, 2.4, -2.9]], 0.27)
  r.stack(-2.6, -2.7, 4.1, 6.6, 0.32)
  r.stack(-1.75, -2.9, 4.1, 6.0, 0.27)
  r.at(-3.62, 0, -1.8, 3, () => {
    r.flank('LL', 3.2, 1.4, 1.1)
    r.balcony(3.0, 0.3, 0, 2.45)
  })
  for (const [x, z] of [[3.3, 1.35], [2.8, 1.35]]) r.bottle(x, z, 0.16, 1.4, 0.23)
  r.antenna(-3.0, -0.9, 3.9, 1.2)
  r.lamp(-1.2, 4.65, -0.9, 0.4)
}

const alloyFoundry: Draw = (r) => {
  r.pad(2)
  r.at(-0.8, 0, -0.1, 0, () => r.hall(4.7, 5.3, 3.3, { ribs: 4, cut: 0.95 }))
  // Furnace front: wide mouth, glow at (-0.8, 1.1, 2.9).
  r.at(-0.8, 0, 2.72, 0, () => {
    r.arch(3.0, 2.0, 0.34, 0.5, 'graphite', 0.5, 0.16)
    r.box(2.4, 1.6, 0.04, 0, 0.95, 0.1, 'brick', 0)
    for (const x of [-0.7, 0, 0.7]) r.turn([x, 1.75, 0.24], [x, 1.45, 0.24], [[0, 0.14], [0.6, 0.14], [1, 0.05]], 'graphite', 8)
    r.louver(2.2, 0.45, 0, 2.5, -0.05)
    r.strip(0.9, 0, 2.08, 0.25)
  })
  // Ladle frame in the open east strip.
  for (const z of [-2.0, 1.7]) r.at(2.55, 0, z, 0, () => r.arch(1.9, 3.5, 0.26, 0.3, 'orange', 0.5, 0.16))
  r.box(0.44, 0.3, 3.8, 2.55, 3.5, -0.15, 'graphite')
  r.turn([2.55, 1.75, -0.1], [2.55, 2.75, -0.1], [[0, 0.36, 'graphite'], [0.1, 0.5, 'steel'], [0.6, 0.56, 'orange'], [0.62, 0.62, 'orange'], [1, 0.62, 'dark'], [1, 0.4]], 'graphite', 14)
  r.cyl(2.55, -0.1, 2.7, 3.4, 0.06, 'steel', 0.06, 6)
  r.box(1.4, 1.0, 1.9, 2.5, 0.66, -0.1, 'graphite', 0.14)
  r.box(0.9, 0.06, 1.3, 2.5, 1.18, -0.1, 'brick', 0)
  r.stack(-2.0, -1.6, 3.4, 5.5, 0.3)
  r.stack(-1.2, -1.9, 3.4, 4.9, 0.24)
  r.pipe([[0.3, 3.4, -1.5], [0.3, 4.0, -1.5], [-0.9, 4.0, -1.7]], 0.2)
  r.vent(-0.8, 3.45, 0.9, 2.0, 1.5, 0.55)
  r.at(-3.18, 0, 0.6, 3, () => r.flank('LSL', 3.8, 1.55, 1.0))
  r.at(-0.8, 0, -2.8, 2, () => r.louver(1.6, 0.7, 0, 2.5))
  r.lamp(-2.2, 3.7, 1.9, 0.4)
}

const aluminumPlant: Draw = (r) => {
  r.pad(3)
  // Potline hall across the back, six pots with pooled glow above them (z 1.115, y 1.3).
  r.at(0, 0, -1.55, 1, () => r.hall(4.9, 10.2, 3.7, { ribs: 7, cut: 1.05 }))
  r.at(0, 0, 0.95, 0, () => {
    r.box(9.4, 0.9, 0.1, 0, 1.3, 0, 'brick', 0)
    r.box(9.7, 0.2, 0.3, 0, 1.86, 0.06, 'orange')
    for (let i = 0; i < 7; i++) r.box(0.22, 1.6, 0.24, -4.5 + i * 1.5, 1.0, 0.05, 'graphite', 0.04)
    for (const x of [-3, 0, 3]) r.strip(1.0, x, 2.25, 0.02)
  })
  for (let n = 0; n < 6; n++) {
    const x = -3.75 + n * 1.5
    r.box(1.2, 0.72, 1.25, x, 0.5, 2.15, 'graphite', 0.1)
    r.box(0.95, 0.06, 1.0, x, 0.88, 2.15, 'brick', 0)
    for (const s of [-0.28, 0.28]) r.cyl(x + s, 2.15, 0.85, 1.6, 0.08, 'copper', 0.08, 6)
    r.box(0.9, 0.12, 0.2, x, 1.62, 2.15, 'copper', 0.02)
  }
  r.beam([-4.6, 1.75, 2.15], [4.6, 1.75, 2.15], 0.16, 0.12, 'copper', 0)
  for (const x of [-4.6, 0, 4.6]) r.beam([x, 0.2, 2.85], [x, 1.75, 2.2], 0.16, 0.16, 'graphite')
  // Rectifier row on the front left, alumina silo on the front right.
  for (const x of [-4.4, -3.2, -2.0]) {
    r.box(0.95, 1.3, 1.1, x, 0.8, 4.2, 'plate')
    r.at(x, 0.85, 4.76, 0, () => r.louver(0.7, 0.8))
    for (const s of [-0.25, 0.25]) r.turn([x + s, 1.45, 4.2], [x + s, 1.95, 4.2], [[0, 0.1], [0.2, 0.13], [0.4, 0.08], [0.6, 0.13], [0.8, 0.08], [1, 0.1]], 'light', 8)
  }
  r.turn([3.8, 0.16, 4.0], [3.8, 4.4, 4.0], [[0, 0.95, 'graphite'], [0.12, 0.95, 'steel'], [0.13, 0.88, 'steel'], [0.5, 0.88, 'orange'], [0.505, 0.94, 'orange'], [0.58, 0.94, 'steel'], [0.585, 0.88, 'steel'], [0.85, 0.88, 'graphite'], [1, 0.3]], 'steel', 16)
  r.at(3.8, 0, 4.85, 0, () => r.ladder(3.6))
  r.pipe([[3.8, 4.3, 4.0], [3.8, 4.6, 1.4], [3.8, 3.9, 0.2]], 0.15)
  for (const x of [-3.4, 0, 3.4]) r.vent(x, 3.8, -1.55, 1.8, 1.5, 0.6)
  for (const x of [-1.7, 1.7]) r.stack(x, -2.6, 3.7, 6.0, 0.3)
  r.at(-5.16, 0, -1.55, 3, () => r.flank('SL', 4.2, 1.6, 1.2))
  r.at(5.16, 0, -1.55, 1, () => r.flank('LS', 4.2, 1.6, 1.2))
  r.at(0, 0, -4.05, 2, () => r.flank('LSL', 5.6, 1.6, 1.2))
  r.lamp(-4.4, 4.05, -1.0, 0.4)
}

const refinery: Draw = (r) => {
  r.pad(3)
  r.at(0, 0, -1.2, 1, () => r.hall(5.4, 9.6, 2.6, { ribs: 6, cut: 0.7 }))
  // Distillation columns at the places of the concept model: the pooled flare burns over the middle one.
  column(r, -2.8, -1.4, 2.4, 8.0, 0.95, [3.4, 5.4, 7.2])
  column(r, 0.4, -1.4, 2.4, 10.0, 1.05, [3.4, 5.9, 8.4])
  column(r, 3.2, -1.4, 2.4, 6.5, 0.85, [3.4, 5.2])
  r.cyl(0.4, -1.4, 9.8, 11.0, 0.12, 'steel')
  ringWalk(r, -2.8, -1.4, 6.2, 0.95)
  ringWalk(r, 0.4, -1.4, 7.4, 1.05)
  ringWalk(r, 3.2, -1.4, 4.5, 0.85)
  for (const [x, y, d] of [[-2.8, 3.8, 0.95], [0.4, 4.6, 1.05]]) r.at(x, 0, -1.4 + d, 0, () => {
    r.ladder(2.4, 0, y)
    for (const q of [y + 2.0]) r.strip(0.5, 0.0, q, 0.02)
  })
  r.pipe([[-2.8, 7.9, -1.4], [-2.8, 8.4, -1.4], [-1.2, 8.4, -1.4], [-1.2, 4.0, -1.4], [-0.4, 4.0, -1.4]], 0.2)
  r.pipe([[1.2, 6.6, -1.4], [2.0, 6.6, -1.4], [2.0, 6.9, -1.4], [3.2, 6.9, -1.4], [3.2, 6.4, -1.4]], 0.17)
  r.pipe([[4.4, 0.3, 0.4], [4.4, 3.3, 0.4], [3.6, 3.3, -0.6]], 0.17)
  // Storage drums and a pipe rack in front of the process block.
  for (const x of [-2.1, 2.1])
    r.turn([x, 0.2, 3.35], [x, 2.6, 3.35], [[0, 0.95, 'graphite'], [0.1, 1.05, 'plate'], [0.4, 1.05, 'orange'], [0.405, 1.1, 'orange'], [0.52, 1.1, 'plate'], [0.525, 1.05, 'plate'], [0.85, 1.05, 'graphite'], [1, 0.45]], 'plate', 16)
  for (const [y, p] of [[1.0, 'steel'], [1.35, 'orange'], [1.7, 'steel']] as const) r.tube([-4.8, y, 1.95], [4.8, y, 1.95], 0.12, p, 8)
  for (const x of [-4.6, 0, 4.6]) r.at(x, 0, 1.95, 1, () => r.arch(0.7, 2.1, 0.12, 0.2, 'graphite', 0.14))
  r.at(0, 0, 1.52, 0, () => {
    for (const x of [-3.2, 3.2]) r.strip(1.2, x, 2.0)
  })
  r.at(0, 0, 3.2, 0, () => {
    r.vent(0, 0.16, 0, 1.4, 1.3, 1.5)
  })
  r.at(-4.86, 0, -1.2, 3, () => r.flank('LL', 4.4, 1.3, 1.0))
  r.at(4.86, 0, -1.2, 1, () => r.flank('SL', 4.4, 1.3, 1.0))
  r.at(3.2, 0, -3.95, 2, () => r.flank('LS', 3.0, 1.3, 1.0))
  r.lamp(-4.2, 3.0, -2.6, 0.7)
}

const polymerPlant: Draw = (r) => {
  r.pad(3)
  for (const x of [-2.7, 2.7])
    r.at(x, 0, -0.9, 0, () => r.hall(4.5, 6.2, 3.1, { ribs: 5, cut: 0.85, slope: x < 0 ? 'orange' : 'plate' }))
  // Reactors on the roofs; the pooled stirrers turn on their heads (y 4.96).
  for (const [x, z] of [[-3.6, -1.5], [-1.5, -1.5], [3.4, -1.5]]) {
    r.turn([x, 3.1, z], [x, 4.84, z], [[0, 0.85, 'graphite'], [0.12, 0.72, 'steel'], [0.4, 0.72, 'orange'], [0.41, 0.78, 'orange'], [0.6, 0.78, 'steel'], [0.61, 0.72, 'steel'], [0.85, 0.72, 'graphite'], [0.86, 0.62, 'graphite'], [1, 0.62]], 'steel', 14)
  }
  r.pipe([[-2.9, 4.4, -1.5], [-2.2, 4.4, -1.5]], 0.14)
  r.pipe([[-0.8, 4.2, -1.5], [0.9, 4.2, -1.5], [0.9, 4.2, -0.5], [2.6, 4.2, -0.5], [3.2, 4.2, -1.1]], 0.16)
  // Extruder along the front with hopper and motor.
  r.box(6.6, 0.5, 1.1, 0, 0.42, 3.05, 'graphite')
  r.turn([-2.6, 1.25, 3.05], [2.9, 1.25, 3.05], [[0, 0.4, 'graphite'], [0.05, 0.6, 'graphite'], [0.2, 0.6, 'orange'], [0.21, 0.66, 'orange'], [0.27, 0.66], [0.28, 0.42], [0.45, 0.42, 'copper'], [0.451, 0.47, 'copper'], [0.55, 0.47], [0.551, 0.42], [0.72, 0.42, 'copper'], [0.721, 0.47, 'copper'], [0.8, 0.47], [0.81, 0.42], [0.95, 0.42, 'orange'], [1, 0.25]], 'steel', 14)
  r.taper(-0.9, 3.05, [[1.6, 0.5, 0.5, 0.05], [2.4, 1.3, 1.1, 0.1, 'orange'], [2.6, 1.35, 1.15, 0.1]], 'graphite')
  for (const x of [0.6, 2.2]) r.box(0.3, 0.7, 0.8, x, 0.7, 3.05, 'graphite')
  r.at(-4.98, 0, -0.9, 3, () => {
    r.flank('SLS', 5.6, 1.4, 1.0)
    r.balcony(3.2, 0.35, 0, 2.3)
  })
  r.at(4.98, 0, -0.9, 1, () => r.flank('LSL', 5.6, 1.4, 1.0))
  for (const x of [-2.7, 2.7]) r.at(x, 0, 2.22, 0, () => r.strip(1.4, 0, 2.6, 0.12))
  r.vent(2.4, 3.2, 1.0, 1.6, 1.3, 0.55)
  r.stack(4.2, -3.2, 2.9, 5.2, 0.24)
  r.lamp(-2.7, 3.65, 1.2, 0.5)
}

const chemicalPlant: Draw = (r) => {
  r.pad(3)
  // Two domed vessels in portal frames, stirred tank between them (pooled stirrer at y 3.18).
  for (const x of [-2.6, 2.6]) {
    r.taper(x, -0.6, [[0.16, 3.0, 3.0, 0.7], [0.7, 3.0, 3.0, 0.7, 'orange'], [0.85, 2.6, 2.6, 0.6], [1.1, 2.5, 2.5, 0.6]], 'graphite')
    r.turn([x, 1.0, -0.6], [x, 5.9, -0.6], [[0, 1.2, 'graphite'], [0.06, 1.35, 'steel'], [0.34, 1.35, 'orange'], [0.345, 1.42, 'orange'], [0.42, 1.42, 'steel'], [0.425, 1.35, 'steel'], [0.76, 1.35, 'graphite'], [0.77, 1.42, 'graphite'], [0.82, 1.35, 'steel'], [0.95, 0.7, 'graphite'], [1, 0.4]], 'steel', 18)
    r.at(x, 0, 0.78, 0, () => {
      r.window(0.4, 1.2, 0, 3.6, 0)
      r.strip(0.6, 0, 1.85, 0.06)
    })
    ringWalk(r, x, -0.6, 4.7, 1.35)
  }
  r.at(-3.98, 0, -0.6, 3, () => r.ladder(3.6, 0, 1.0))
  r.pipe([[-2.6, 5.8, -0.6], [-2.6, 6.3, -0.6], [2.6, 6.3, -0.6], [2.6, 5.8, -0.6]], 0.2)
  r.turn([0, 0.16, 1.0], [0, 3.05, 1.0], [[0, 1.0, 'graphite'], [0.12, 1.0, 'graphite'], [0.13, 0.9, 'petrol'], [0.7, 0.9, 'orange'], [0.71, 0.96, 'orange'], [0.8, 0.96, 'graphite'], [0.95, 0.55, 'graphite'], [1, 0.5]], 'petrol', 16)
  for (const s of [-1, 1]) r.pipe([[s * 0.8, 1.2, 1.0], [s * 1.4, 1.2, 1.0], [s * 1.7, 1.2, 0.4]], 0.14)
  // Service hall at the back, dosing skid at the front.
  r.at(0, 0, -3.6, 1, () => r.hall(2.6, 6.2, 2.9, { ribs: 5, cut: 0.7, slope: 'plate' }))
  r.at(0, 0, -4.95, 2, () => r.flank('S.S', 5.6, 1.5, 1.0))
  r.box(4.6, 0.4, 1.4, 0.3, 0.36, 3.5, 'graphite')
  for (const x of [-1.5, -0.9, -0.3]) r.bottle(x, 3.4, 0.56, 1.5, 0.26)
  r.box(1.0, 1.4, 0.9, 1.1, 1.2, 3.5, 'plate')
  r.at(1.1, 1.4, 3.96, 0, () => r.louver(0.7, 0.6))
  r.pipe([[-0.3, 1.2, 3.2], [-0.3, 1.2, 2.4], [0, 1.2, 1.8]], 0.12)
  r.rail([[-2.0, 0.56, 4.15], [2.55, 0.56, 4.15], [2.55, 0.56, 2.85]])
  r.stack(-1.6, -3.7, 2.9, 5.4, 0.24)
  r.vent(1.2, 3.0, -3.6, 1.7, 1.3, 0.5)
  r.lamp(2.7, 3.35, -4.0, 0.5)
}

const polymerDepot: Draw = (r) => {
  r.pad(1)
  r.at(0, 0, -0.35, 0, () => r.hall(3.2, 2.0, 3.0, { ribs: 2, cut: 0.7, slope: 'plate' }))
  r.at(0, 0, 0.78, 0, () => {
    r.arch(3.3, 3.1, 0.34, 0.36, 'orange', 0.75, 0.16)
    r.box(2.6, 2.3, 0.05, 0, 1.35, -0.1, 'dark', 0)
  })
  r.at(0, 0.2, 1.05, 0, () => r.shelf(2.4, [0.12, 0.8, 1.48], 0.62))
  r.at(1.62, 0, -0.35, 1, () => r.flank('S', 1.8, 1.5, 1.1))
  r.at(-1.62, 0, -0.35, 3, () => r.flank('L', 1.8, 1.5, 1.1))
  r.vent(0, 3.1, -0.3, 1.3, 1.0, 0.45)
  r.lamp(1.0, 3.4, -0.9, 0.4)
}

// ---- electronics: light clean-room panels between the same dark frames

const clean = { body: 'light', slope: 'light' } as const
const siliconFurnace: Draw = (r) => {
  r.pad(2)
  // Crystal furnace back left (door glow at -1.6, 1.5), clean cooling hall front right.
  r.at(-1.55, 0, -1.7, 0, () => r.hall(4.0, 3.7, 4.6, { ribs: 3, cut: 1.1 }))
  r.at(-1.6, 0, 0.25, 0, () => {
    r.arch(2.5, 2.5, 0.36, 0.5, 'graphite', 0.6, 0.16)
    r.box(1.9, 1.9, 0.04, 0, 1.3, 0, 'brick', 0)
    r.strip(0.9, 0, 2.95, -0.1)
    r.louver(2.2, 0.6, 0, 3.5, -0.12)
  })
  for (const x of [-2.4, -1.6, -0.8]) {
    r.turn([x, 4.7, -1.7], [x, 6.1, -1.7], [[0, 0.36, 'graphite'], [0.15, 0.24, 'chrome'], [0.6, 0.24, 'orange'], [0.61, 0.3, 'orange'], [0.8, 0.3, 'graphite'], [1, 0.16]], 'chrome')
  }
  r.beam([-2.7, 5.2, -1.7], [-0.5, 5.2, -1.7], 0.2, 0.2, 'graphite')
  r.at(1.95, 0, 0.7, 0, () => {
    r.hall(3.2, 3.6, 2.5, { ribs: 3, cut: 0.6, ...clean })
    r.vent(0, 2.65, 0, 1.6, 1.4, 0.5)
    r.at(1.62, 0, 0, 1, () => r.flank('WL', 3.2, 1.45, 0.9))
  })
  r.stack(2.9, -2.3, 0.3, 5.8, 0.28)
  r.pipe([[0.4, 3.0, -2.3], [1.6, 3.0, -2.3], [2.7, 3.0, -2.3]], 0.2)
  r.box(1.6, 1.3, 1.3, 1.6, 0.8, -2.1, 'graphite', 0.14)
  r.at(-3.58, 0, -1.7, 3, () => {
    r.flank('LH', 3.2, 1.4, 1.2)
    r.balcony(3.0, 0.3, 0, 2.6)
  })
  for (const x of [-3.1, -2.6]) r.bottle(x, 2.2, 0.16, 1.4, 0.22)
  r.lamp(-2.6, 5.0, -0.4, 0.5)
}
const waferStation: Draw = (r) => {
  r.pad(2)
  r.at(0, 0, -1.75, 1, () => r.hall(3.6, 7.0, 3.5, { ribs: 5, cut: 0.95, ...clean, rib: 'orange' }))
  r.at(0, 0, 0.07, 0, () => {
    for (const x of [-1.75, 0, 1.75]) r.window(1.3, 0.7, x, 1.75)
    r.strip(2.6, 0, 2.45)
  })
  // Polishing table under the pooled head (0, 1.1, 1.2) between two robots.
  r.turn([0, 0.16, 1.35], [0, 1.0, 1.35], [[0, 1.35, 'graphite'], [0.3, 1.35, 'orange'], [0.32, 1.15, 'graphite'], [0.75, 1.15, 'steel'], [0.76, 1.3, 'steel'], [1, 1.3, 'chrome'], [1, 0.9, 'cyan'], [1.0, 0.8, 'chrome']], 'graphite', 18)
  r.robot(-2.4, 0.16, 2.6, 1.0)
  r.robot(2.4, 0.16, 1.9, 0.6)
  r.rail([[-1.6, 0.16, 3.3], [0.9, 0.16, 3.3]], 0.95)
  r.at(-3.6, 0, -1.75, 3, () => r.flank('L', 2.6, 1.6, 1.2))
  r.at(3.6, 0, -1.75, 1, () => r.flank('L', 2.6, 1.6, 1.2))
  for (const x of [-1.6, 1.6]) r.vent(x, 3.65, -1.75, 1.9, 1.5, 0.5)
  r.antenna(-3.0, -2.6, 3.4, 1.2)
  r.lamp(0, 3.95, -1.0, 0.4)
}
const semiconductorFab: Draw = (r) => {
  r.pad(2)
  r.at(0, 0, -0.55, 1, () => r.hall(5.2, 7.0, 3.0, { ribs: 5, cut: 0.85, ...clean }))
  // Three round process ports with light rings on the front.
  r.at(0, 0, 2.07, 0, () => {
    for (const x of [-2.6, -0.9]) {
      r.turn([x, 1.55, -0.05], [x, 1.55, 0.3], [[0, 0.72, 'graphite'], [0.6, 0.72, 'orange'], [0.8, 0.64, 'cyan'], [0.82, 0.54, 'cyan'], [0.84, 0.44, 'dark'], [0.9, 0.3]], 'graphite', 18)
    }
    r.strip(1.6, -1.75, 2.6)
  })
  // Exhaust plenum; the pooled fan sits at (-1.8, 3.26, 0.8).
  r.turn([-1.8, 3.0, 0.8], [-1.8, 3.2, 0.8], [[0, 0.72, 'graphite'], [0.8, 0.66, 'orange'], [1, 0.6, 'dark'], [1, 0.1]], 'graphite', 16)
  r.pipe([[2.6, 3.1, -1.6], [2.6, 3.8, -1.6], [-1.6, 3.8, -1.6], [-1.6, 3.1, -1.6]], 0.22)
  for (const x of [-0.4, 0.8]) r.vent(x, 3.15, -0.2, 0.95, 1.6, 0.5)
  r.at(-3.6, 0, -0.55, 3, () => r.flank('WLW', 4.4, 1.6, 1.0))
  r.at(3.6, 0, -0.55, 1, () => r.flank('LWL', 4.4, 1.6, 1.0))
  for (const x of [-1.5, -0.95]) r.bottle(x, 3.1, 0.16, 1.3, 0.22)
  r.box(1.1, 1.0, 0.8, -2.5, 0.65, 3.1, 'plate')
  r.at(-2.5, 0.75, 3.51, 0, () => r.louver(0.8, 0.5))
  r.antenna(2.9, 0.9, 2.8, 1.4)
  r.lamp(2.2, 3.5, 0.9, 0.4)
}
const pcbLine: Draw = (r) => {
  r.pad(2)
  r.at(0, 0, -1.85, 1, () => r.hall(3.0, 7.2, 3.0, { ribs: 6, cut: 0.75, ...clean }))
  r.at(0, 0, -0.33, 0, () => {
    for (const x of [-2.15, -0.72, 0.72, 2.15]) r.window(0.95, 0.55, x, 1.75)
    r.strip(3.2, 0, 2.3)
  })
  // Open transfer line with boards and pick-and-place heads.
  r.box(6.6, 0.5, 1.5, -0.1, 0.42, 1.35, 'graphite')
  r.box(6.5, 0.08, 1.2, -0.1, 0.72, 1.35, 'steel', 0)
  for (let x = -2.8; x < 3; x += 0.95) r.box(0.68, 0.05, 0.8, x, 0.79, 1.35, 'board', 0)
  for (const x of [-2.35, 0, 2.35]) {
    r.at(x, 0, 1.35, 1, () => r.arch(1.95, 2.3, 0.2, 0.3, 'orange', 0.42, 0.16))
    r.box(0.5, 0.42, 0.6, x, 1.95, 1.35, 'graphite')
    r.cyl(x, 1.35, 1.15, 1.8, 0.07, 'chrome', 0.05, 8)
    r.at(x + 0.16, 1.95, 1.35, 1, () => r.strip(0.4, 0, 0, 0.1))
  }
  for (const x of [-2.4, 0.2]) r.vent(x, 3.15, -1.85, 1.7, 1.3, 0.5)
  r.at(3.7, 0, -1.85, 1, () => r.flank('L', 2.2, 1.5, 1.1))
  for (const x of [-3.1, -2.4]) r.crate(x, 0.16, 2.95, 0.6, 0.5, 0.7)
  r.crate(-2.75, 0.66, 2.95, 0.6, 0.45, 0.7, 'light')
  r.stack(2.8, -2.5, 2.9, 4.4, 0.2)
  r.lamp(1.5, 3.45, -1.3, 0.4)
}
const electronicsAssembler: Draw = (r) => {
  r.pad(2)
  r.at(0, 0, -1.85, 1, () => r.hall(3.4, 7.0, 3.3, { ribs: 5, cut: 0.9, ...clean }))
  r.at(0, 0, -0.13, 0, () => {
    r.window(5.2, 0.9, 0, 1.75)
    r.strip(2.4, 0, 2.55)
  })
  // Work cells under the pooled gripper path (from -0.8, 2.8 to 1.4, 2.4).
  r.box(6.8, 0.24, 3.2, 0, 0.28, 1.9, 'graphite', 0.05)
  for (const [x, z] of [[-0.8, 2.75], [1.2, 2.2]]) {
    r.taper(x, z, [[0.4, 1.2, 0.9, 0.1], [0.75, 1.0, 0.75, 0.08, 'orange'], [0.85, 1.25, 0.95, 0.08], [1.0, 1.25, 0.95, 0.08]], 'graphite')
    r.box(0.85, 0.06, 0.6, x, 1.03, z, 'board', 0)
  }
  for (const x of [-2.6, 3.05]) r.robot(x, 0.4, x < 0 ? 2.2 : 1.7, 0.8)
  r.at(-2.6, 0.4, 0.75, 0, () => r.shelf(1.2, [0.1, 0.7], 0.5))
  r.at(3.6, 0, -1.85, 1, () => r.flank('L', 2.4, 1.6, 1.2))
  for (const x of [-1.6, 1.6]) r.vent(x, 3.45, -1.85, 2.0, 1.4, 0.5)
  for (const [z, h] of [[-2.5, 1.4], [-2.2, 0.9]]) r.antenna(-3.0, z, 3.1, h)
  r.lamp(0, 3.75, -1.2, 0.4)
}
const signalSensor: Draw = (r) => {
  r.pad(1)
  r.taper(0, 0, [[0.16, 2.0, 2.0, 0.3], [0.9, 1.7, 1.7, 0.28, 'orange'], [1.1, 1.75, 1.75, 0.3], [1.45, 1.0, 1.0, 0.2]], 'graphite')
  r.at(0, 0.6, 0.93, 0, () => r.hatch(0.8, 0.5))
  r.turn([0, 1.4, 0], [0, 2.6, 0], [[0, 0.3, 'graphite'], [0.2, 0.18, 'steel'], [0.8, 0.18, 'orange'], [0.81, 0.3, 'orange'], [1, 0.3]], 'steel')
  // Sensor head with lens and side vanes.
  r.box(1.3, 0.8, 1.2, 0, 2.95, 0, 'graphite', 0.16)
  r.box(1.36, 0.16, 1.26, 0, 3.28, 0, 'orange', 0.05)
  r.turn([0, 2.95, 0.55], [0, 2.95, 0.95], [[0, 0.36, 'graphite'], [0.6, 0.36, 'orange'], [0.8, 0.32, 'cyan'], [0.82, 0.24, 'cyan'], [1, 0.05]], 'graphite', 16)
  for (const s of [-1, 1]) {
    r.beam([s * 0.65, 2.95, 0], [s * 1.0, 3.0, 0], 0.14, 0.14, 'steel')
    r.box(0.08, 0.9, 1.0, s * 1.06, 3.0, 0, 'petrol', 0.02)
  }
  for (const [x, h] of [[-0.4, 1.3], [-0.2, 0.8]]) r.antenna(x, -0.4, 3.36, h)
  r.box(0.8, 0.7, 0.7, 1.15, 0.5, -0.2, 'plate')
  r.lamp(1.15, 1.05, -0.2)
}
const signalController: Draw = (r) => {
  r.pad(1)
  r.taper(0, -0.1, [[0.16, 2.5, 2.1, 0.24], [0.55, 2.5, 2.1, 0.24, 'orange'], [0.7, 2.1, 1.7, 0.2], [2.5, 2.1, 1.7, 0.2, 'orange'], [2.75, 2.2, 1.8, 0.24], [3.0, 1.7, 1.3, 0.22]], 'graphite')
  r.at(0, 0, 0.77, 0, () => {
    r.window(1.4, 0.75, 0, 1.95)
    for (const x of [-0.45, -0.15, 0.15, 0.45]) r.box(0.14, 0.2 + 0.3 * Math.abs(Math.sin(x * 9)), 0.02, x, 1.9, 0.1, 'cyan', 0)
    for (const x of [-0.4, 0, 0.4]) r.box(0.2, 0.14, 0.1, x, 1.25, 0.03, x ? 'orange' : 'yellow', 0.03)
  })
  for (const side of [1, 3]) r.at(side === 1 ? 1.06 : -1.06, 1.6, -0.1, side, () => r.louver(1.0, 1.3))
  r.at(0, 1.6, -0.96, 2, () => r.hatch(1.2, 1.3))
  r.pipe([[-1.4, 0.2, -0.9], [-1.4, 1.2, -0.9], [-1.0, 1.2, -0.6]], 0.08, 'dark')
  for (const [x, h] of [[0.5, 1.4], [0.72, 0.9]]) r.antenna(x, -0.4, 3.0, h)
  r.lamp(-0.4, 3.2, -0.2)
}
const assembler: Draw = (r) => {
  r.pad(2)
  r.box(7.0, 0.2, 6.6, 0, 0.26, -0.1, 'graphite', 0.05)
  // Portal bay: the pooled bridge runs on the side beams at 3.4 m between z -0.4 and 1.5.
  for (const z of [-1.15, 2.6]) r.at(0, 0, z, 0, () => r.arch(7.3, 4.3, 0.5, 0.5, 'orange', 0.9, 0.16))
  for (const s of [-1, 1]) {
    r.box(0.4, 0.36, 3.9, s * 3.2, 3.2, 0.7, 'graphite')
    r.beam([s * 3.45, 0.6, 1.9], [s * 3.3, 3.0, 0.7], 0.24, 0.24, 'graphite')
  }
  // Closed supply hall at the back.
  r.at(0, 0, -2.25, 1, () => r.hall(2.4, 6.8, 3.9, { ribs: 4, cut: 0.8 }))
  r.at(0, 0, -1.02, 0, () => {
    for (const x of [-1.9, 1.9]) r.at(x, 0.36, 0.3, 0, () => r.shelf(1.7, [0.1, 0.75, 1.4], 0.45))
    r.strip(1.6, 0, 2.9)
    r.louver(1.4, 1.2, 0, 1.7)
  })
  // Fixtures at the ends of the gripper path and the frame under assembly.
  for (const x of [-2.4, 2.4]) {
    r.taper(x, 1.5, [[0.36, 1.3, 1.3, 0.14], [0.7, 1.0, 1.0, 0.12, 'orange'], [0.85, 1.2, 1.2, 0.12], [0.98, 1.2, 1.2, 0.12]], 'graphite')
    r.box(0.8, 0.14, 0.8, x, 1.05, 1.5, 'steel')
  }
  r.taper(0, 0.7, [[0.36, 2.2, 1.9, 0.3], [0.75, 1.8, 1.5, 0.24, 'orange'], [0.88, 2.1, 1.8, 0.26], [1.0, 2.1, 1.8, 0.26]], 'graphite')
  r.turn([-0.65, 1.4, 0.7], [0.65, 1.4, 0.7], [[0, 0.28], [0.1, 0.4], [0.4, 0.4, 'copper'], [0.41, 0.34, 'copper'], [0.7, 0.34], [0.71, 0.4], [0.9, 0.4], [1, 0.15]], 'steel', 14)
  r.robot(-1.3, 0.36, 2.0, 0.6)
  r.robot(1.3, 0.36, 2.0, 0.6)
  for (const x of [-1.9, 1.9]) r.vent(x, 4.05, -2.25, 1.8, 1.2, 0.5)
  r.stack(0, -2.5, 4.0, 5.4, 0.22)
  r.at(0, 4.2, 2.86, 0, () => r.strip(1.2, 0, 0.0))
  r.lamp(3.0, 4.75, -1.15, 0.35)
}
const researchLab: Draw = (r) => {
  r.pad(1)
  r.at(0, 0, -0.1, 0, () => r.hall(3.3, 3.0, 2.7, { ribs: 2, cut: 0.7, ...clean }))
  r.at(0, 0, 1.42, 0, () => {
    r.window(1.5, 0.75, -0.45, 1.6)
    r.door(0.9, 0.16)
    r.strip(0.9, -0.45, 2.3)
  })
  for (const side of [1, 3]) r.at(side === 1 ? 1.67 : -1.67, 0, -0.1, side, () => r.flank(side === 1 ? 'W' : 'L', 2.0, 1.35, 0.9))
  // Observatory drum and dish on the roof.
  r.turn([0.35, 2.75, -0.4], [0.35, 3.85, -0.4], [[0, 0.95, 'graphite'], [0.25, 0.95, 'orange'], [0.27, 0.85, 'light'], [0.6, 0.85, 'light'], [0.9, 0.45, 'graphite'], [1, 0.2]], 'light', 16)
  r.tube([-0.95, 2.8, 0.4], [-0.95, 3.7, 0.4], 0.07, 'steel', 8)
  r.turn([-0.95, 3.72, 0.4], [-1.05, 3.84, 0.56], [[0, 0.08, 'steel'], [0.4, 0.34, 'light'], [1, 0.52, 'graphite'], [1, 0.1]], 'light', 14)
  for (const [x, h] of [[-0.9, 1.6], [-0.65, 1.0]]) r.antenna(x, -1.0, 2.8, h)
  r.lamp(1.1, 3.0, 0.8, 0.5)
}

export const industry: [Kind, Draw][] = [
  ['fuel_miner', fuelMiner],
  ['water_pump', waterPump],
  ['oil_pump', oilPump],
  ['coke_oven', cokeOven],
  ['steelworks', steelworks],
  ['alloy_foundry', alloyFoundry],
  ['aluminum_plant', aluminumPlant],
  ['refinery', refinery],
  ['polymer_plant', polymerPlant],
  ['chemical_plant', chemicalPlant],
  ['polymer_depot', polymerDepot],
  ['silicon_furnace', siliconFurnace],
  ['wafer_station', waferStation],
  ['semiconductor_fab', semiconductorFab],
  ['pcb_line', pcbLine],
  ['electronics_assembler', electronicsAssembler],
  ['signal_sensor', signalSensor],
  ['signal_controller', signalController],
  ['assembler', assembler],
  ['research_lab', researchLab],
]
