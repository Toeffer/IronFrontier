import type { Kind } from '../data/catalog'
import type { Draw, Rig } from './pilot-kit'

// Design pilot: power supply and nuclear industry.
function insulator(r: Rig, x: number, z: number, y0: number, y1: number, radius = 0.13) {
  r.turn([x, y0, z], [x, y1, z], [[0, radius * 0.7], [0.15, radius], [0.3, radius * 0.6], [0.45, radius], [0.6, radius * 0.6], [0.75, radius], [0.9, radius * 0.6], [1, radius * 0.7]], 'light', 8)
}

const coalGenerator: Draw = (r) => {
  r.pad(1)
  // Boiler house over the coal inlet; the pooled fan turns on its roof at (0.8, 2.02, -1.0).
  r.box(3.1, 1.6, 1.5, 0, 0.96, -0.9, 'graphite', 0.14)
  r.box(3.16, 0.2, 1.56, 0, 1.62, -0.9, 'orange')
  r.turn([0.8, 1.7, -0.95], [0.8, 1.98, -0.95], [[0, 0.68, 'graphite'], [0.7, 0.62, 'steel'], [1, 0.58, 'dark'], [1, 0.1]], 'graphite', 16)
  r.taper(-0.65, -0.95, [[1.74, 1.5, 1.4, 0.14], [2.5, 1.5, 1.4, 0.14, 'orange'], [2.7, 1.6, 1.5, 0.16], [3.05, 1.0, 0.9, 0.12]], 'graphite')
  r.at(-0.65, 2.15, -0.24, 0, () => r.louver(1.1, 0.5))
  r.stack(-0.85, -1.0, 3.0, 5.3, 0.26)
  r.stack(-0.3, -1.1, 3.0, 4.6, 0.2)
  // Steam turbine across the front with casing rings and generator end.
  r.box(3.0, 0.5, 1.5, 0, 0.4, 0.75, 'graphite', 0.1)
  r.turn([-1.6, 1.3, 0.8], [1.6, 1.3, 0.8], [
    [0, 0.3, 'graphite'], [0.05, 0.6, 'graphite'], [0.18, 0.6, 'orange'], [0.182, 0.68, 'orange'], [0.24, 0.68, 'steel'], [0.242, 0.55, 'steel'], [0.46, 0.7, 'orange'], [0.462, 0.76, 'orange'], [0.52, 0.76, 'graphite'],
    [0.522, 0.5, 'copper'], [0.62, 0.5, 'graphite'], [0.622, 0.66, 'graphite'], [0.9, 0.66, 'cyan'], [0.92, 0.6, 'graphite'], [0.98, 0.56, 'graphite'], [1, 0.25],
  ], 'steel', 16)
  r.pipe([[-0.65, 2.0, -0.3], [-0.65, 2.25, 0.3], [-0.65, 1.8, 0.8]], 0.15)
  r.at(0.9, 0.75, 1.46, 0, () => r.hatch(0.8, 0.4))
  r.lamp(1.2, 2.2, -0.2, 0.55)
}
const powerPole: Draw = (r, _left, variant) => {
  r.taper(0, 0, [[0, 1.7, 1.7, 0.2], [0.2, 1.7, 1.7, 0.2], [0.75, 1.0, 1.0, 0.14, 'orange'], [1.0, 1.0, 1.0, 0.14]], 'graphite')
  r.at(0, 0.45, 0.7, 0, () => r.strip(0.4, 0, 0, 0.0))
  // Lattice mast; line height stays 6.3 m on the middle insulator.
  for (const x of [-1, 1]) for (const z of [-1, 1]) r.beam([x * 0.38, 0.9, z * 0.38], [x * 0.14, 6.0, z * 0.14], 0.11, 0.11, 'steel', 0.015)
  for (let i = 0; i < (r.far ? 0 : 6); i++) {
    const y = 1.1 + i * 0.8,
      a = 0.38 - (0.24 * (y - 0.9)) / 5.1,
      b = 0.38 - (0.24 * (y - 0.1)) / 5.1,
      s = i % 2 ? 1 : -1
    for (const side of [0, 1, 2, 3]) r.at(0, 0, 0, side, () => r.beam([-s * a, y, a], [s * b, y + 0.8, b], 0.05, 0.05, 'graphite', 0))
  }
  r.box(2.5, 0.2, 0.26, 0, 5.95, 0, 'orange', 0.04)
  r.box(1.6, 0.14, 0.2, 0, 5.1, 0, 'graphite', 0.03)
  for (const s of [-1, 1]) r.beam([s * 1.1, 5.9, 0], [s * 0.15, 5.2, 0], 0.07, 0.07, 'graphite', 0)
  for (const x of [-1.05, 0, 1.05]) insulator(r, x, 0, 6.03, 6.36)
  if (variant === 'Grid') {
    // Transformer for the buried regional cable.
    r.box(1.1, 0.9, 0.9, 1.25, 0.6, 0, 'plate')
    r.at(1.25, 0.6, 0.46, 0, () => r.louver(0.8, 0.6))
    for (const x of [1.0, 1.5]) insulator(r, x, 0, 1.05, 1.5)
    r.pipe([[1.25, 0.8, -0.6], [1.25, 0.2, -0.8]], 0.1, 'dark')
  }
  r.lamp(0.68, 1.15, 0.0, 0.55)
}
const batteryFactory: Draw = (r) => {
  r.pad(2)
  r.at(0, 0, -1.35, 1, () => r.hall(4.4, 7.0, 3.2, { ribs: 5, cut: 0.9, body: 'light', slope: 'plate' }))
  r.at(0, 0, 0.87, 0, () => {
    r.window(4.6, 0.7, -0.4, 1.95)
    r.strip(1.8, 0, 2.65)
  })
  // Rack of finished cells, pole strips up.
  r.at(-0.9, 0.16, 2.35, 0, () => {
    for (const x of [-2.2, 0, 2.0]) for (const z of [-0.5, 0.5]) r.beam([x, 0, z], [x, 1.7, z], 0.1, 0.1, 'orange', 0)
    for (const y of [0.3, 0.98]) {
      r.box(4.3, 0.07, 1.1, -0.1, y, 0, 'steel', 0)
      for (const x of [-1.7, -0.85, 0, 0.85, 1.6]) {
        r.box(0.62, 0.42, 0.8, x, y + 0.25, 0, 'petrol', 0.04)
        r.box(0.4, 0.05, 0.12, x, y + 0.48, 0.2, 'copper', 0)
        r.box(0.4, 0.06, 0.02, x, y + 0.3, 0.41, 'cyan', 0)
      }
    }
  })
  for (const x of [-2.2, 0, 2.2]) r.vent(x, 3.35, -1.35, 1.5, 1.5, 0.5)
  r.at(3.6, 0, -1.35, 1, () => r.flank('LS', 3.6, 1.5, 1.1))
  r.pipe([[2.9, 0.3, 1.2], [2.9, 1.7, 1.2], [2.9, 1.7, 0.7]], 0.12)
  r.antenna(-3.1, -2.6, 2.9, 1.3)
  r.lamp(1.1, 3.75, -0.6, 0.45)
}
const storageBank: Draw = (r) => {
  r.pad(2)
  r.box(5.4, 0.2, 5.6, -0.6, 0.26, -0.2, 'graphite', 0.05)
  // Two rows of battery cabinets; the charge panel of animated.ts is on the middle one (y 1.75, z 2.14).
  for (const x of [-2.35, -0.55, 1.25])
    for (const z of [-1.7, 1.05]) {
      r.taper(x, z, [[0.36, 1.55, 2.1, 0.12], [2.25, 1.55, 2.1, 0.12, 'orange'], [2.4, 1.6, 2.14, 0.14], [2.65, 1.2, 1.7, 0.14]], z > 0 && x === -0.55 ? 'graphite' : 'plate')
      if (z > 0 && x !== -0.55) r.at(x, 1.35, 2.1, 0, () => {
        r.louver(1.1, 1.1)
        r.strip(0.6, 0, 0.72)
      })
      if (z < 0) r.at(x, 1.35, -2.75, 2, () => r.louver(1.1, 1.2))
      r.turn([x, 2.62, z], [x, 2.82, z], [[0, 0.42, 'graphite'], [0.8, 0.4, 'dark'], [1, 0.1]], 'graphite')
    }
  r.box(1.15, 0.32, 0.06, -0.55, 1.75, 2.1, 'dark', 0.02)
  for (const x of [-0.85, -0.65, -0.45, -0.25]) r.box(0.14, 0.09, 0.02, x, 1.75, 2.14, 'steel', 0)
  r.at(-0.55, 1.0, 2.1, 0, () => r.hatch(1.1, 0.7))
  // Copper bus over the rows to the transformer on the east side.
  for (const z of [-1.7, 1.05]) r.beam([-2.9, 3.05, z], [2.9, 3.05, z], 0.1, 0.16, 'copper', 0)
  for (const x of [-2.35, 1.25]) for (const z of [-1.7, 1.05]) insulator(r, x + 0.4, z, 2.6, 3.0, 0.1)
  r.at(3.0, 0, -0.2, 1, () => {
    r.box(4.4, 1.7, 1.1, 0, 1.0, 0, 'graphite', 0.14)
    for (const x of [-1.4, 0, 1.4]) {
      r.louver(1.1, 1.1, x, 1.05, 0.55)
      insulator(r, x, 0, 1.85, 2.9, 0.18)
    }
    r.beam([-1.6, 2.95, 0], [1.6, 2.95, 0], 0.12, 0.12, 'copper', 0)
  })
  r.lamp(3.0, 2.25, 0.5, 0.45)
}
const fuelPlant: Draw = (r) => {
  r.pad(3)
  r.at(0, 0, -0.7, 1, () => r.hall(7.6, 9.8, 4.0, { ribs: 6, cut: 1.2, body: 'light', slope: 'plate' }))
  r.at(0, 0, 3.12, 0, () => {
    for (const x of [-3.4, 3.4]) {
      r.shutter(2.0, 1.8, x, 1.2)
      r.hazard(2.0, 0.18, x, 2.22)
      r.arch(2.6, 2.7, 0.24, 0.3, 'orange', 0.45, 0.16)
      r.at(x, 0, 0, 0, () => r.arch(2.6, 2.7, 0.24, 0.3, 'orange', 0.45, 0.16))
    }
    r.window(5.6, 0.5, 0, 3.0)
  })
  for (const side of [1, 3]) r.at(side === 1 ? 4.96 : -4.96, 0, -0.7, side, () => {
    r.flank('LSBL', 7.0, 1.7, 1.2)
  })
  // Filter houses, tall stack and shielded flasks.
  for (const x of [-2.6, 0.4]) r.vent(x, 4.15, -0.8, 2.3, 2.4, 0.9)
  r.pipe([[-1.4, 4.6, -0.8], [-0.8, 4.6, -0.8]], 0.25)
  r.pipe([[1.6, 4.6, -0.8], [2.6, 4.6, -0.8], [3.4, 4.6, -2.0], [3.4, 4.2, -2.6]], 0.25)
  r.stack(3.4, -2.8, 3.9, 7.4, 0.36)
  for (const x of [-2.4, -1.75]) r.turn([x, 0.16, 4.4], [x, 1.5, 4.4], [[0, 0.3, 'graphite'], [0.1, 0.3, 'yellow'], [0.35, 0.3, 'dark'], [0.36, 0.26, 'steel'], [0.85, 0.26, 'orange'], [1, 0.15]], 'steel')
  r.rail([[-2.9, 0.16, 5.0], [-1.25, 0.16, 5.0], [-1.25, 0.16, 3.9]])
  r.at(0, 0, -4.52, 2, () => r.louver(3.4, 0.9, 0, 2.6))
  r.lamp(-3.6, 4.6, 1.2, 0.5)
}
const reactor: Draw = (r) => {
  r.pad(3)
  // Concrete containment with buttresses and dome, orange crown.
  r.turn([-1.5, 0.16, -0.5], [-1.5, 6.9, -0.5], [
    [0, 3.45, 'graphite'], [0.08, 3.45, 'concrete'], [0.09, 3.15, 'concrete'], [0.42, 3.15, 'orange'], [0.422, 3.25, 'orange'], [0.47, 3.25, 'concrete'], [0.472, 3.15, 'concrete'], [0.6, 3.15, 'graphite'], [0.602, 3.28, 'graphite'], [0.65, 3.28, 'light'],
    [0.66, 3.0, 'light'], [0.78, 2.6, 'light'], [0.88, 1.9, 'orange'], [0.9, 1.7, 'orange'], [0.96, 1.1, 'graphite'], [1, 0.6],
  ], 'concrete', 24)
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) * Math.PI) / 4,
      p = (radius: number, y: number): [number, number, number] => [-1.5 + Math.cos(a) * radius, y, -0.5 + Math.sin(a) * radius]
    r.beam(p(3.35, 0.2), p(3.2, 4.4), 0.42, 0.42, 'graphite')
  }
  r.at(-1.5, 0, 2.7, 0, () => {
    r.box(2.0, 2.4, 0.7, 0, 1.3, 0.1, 'graphite', 0.14)
    r.turn([0, 1.4, 0.4], [0, 1.4, 0.62], [[0, 0.75, 'orange'], [0.6, 0.75, 'steel'], [0.62, 0.55, 'steel'], [1, 0.5]], 'steel', 16)
    r.strip(0.9, 0, 2.3, 0.45)
  })
  r.at(-1.5, 0, 2.7, 0, () => {
    for (const x of [-1.9, 1.9]) r.window(0.5, 1.1, x, 3.0, -0.65)
  })
  // Turbine hall on the east side with steam lines out of the containment.
  r.at(3.7, 0, -0.4, 0, () => {
    r.hall(3.4, 8.0, 3.6, { ribs: 6, cut: 0.95 })
    for (const z of [-2.4, 0, 2.4]) r.vent(0, 3.75, z, 1.4, 1.4, 0.5)
    r.at(1.72, 0, 0, 1, () => r.flank('LSLS', 7.0, 1.6, 1.2))
    r.at(0, 0, 4.02, 0, () => {
      r.shutter(1.5, 1.5, 0, 1.1)
      r.strip(0.8, 0, 2.3)
    })
  })
  for (const z of [-1.6, 0.4]) r.pipe([[0.9, 4.6, z], [2.2, 4.6, z], [2.9, 3.5, z]], 0.26)
  r.stack(-4.9, -4.3, 0.2, 6.6, 0.3)
  r.pipe([[-4.9, 1.2, -4.3], [-3.6, 1.2, -3.2]], 0.24)
  r.lamp(3.7, 4.6, 1.2, 0.5)
}
const coolingStation: Draw = (r) => {
  r.pad(2)
  // Hyperbolic shell on inclined columns; the pooled fan turns in its mouth (y 5.0).
  r.turn([0, 0.16, 0], [0, 0.55, 0], [[0, 3.1, 'graphite'], [0.7, 3.1, 'petrol'], [1, 2.9]], 'graphite', 24)
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6,
      q = a + (i % 2 ? 0.2 : -0.2)
    r.beam([Math.cos(a) * 2.75, 0.45, Math.sin(a) * 2.75], [Math.cos(q) * 2.4, 1.3, Math.sin(q) * 2.4], 0.16, 0.16, 'graphite')
  }
  r.turn([0, 0.5, 0], [0, 1.6, 0], [[0, 2.1], [1, 2.1]], 'dark', 16)
  r.turn([0, 1.2, 0], [0, 5.35, 0], [
    [0, 2.6, 'graphite'], [0.05, 2.6, 'light'], [0.06, 2.48, 'light'], [0.3, 2.05, 'orange'], [0.302, 2.12, 'orange'], [0.36, 2.03, 'light'], [0.362, 1.96, 'light'], [0.65, 1.68, 'light'], [0.88, 1.72, 'orange'], [0.882, 1.82, 'orange'], [0.97, 1.84, 'graphite'], [1, 1.78, 'dark'], [1, 1.5, 'dark'], [0.92 + 0.09, 0.2],
  ], 'light', 24)
  for (const side of [0, 1, 2, 3]) r.at(0, 0, 0, side, () => r.beam([0, 1.3, 2.5], [0, 5.0, 1.85], 0.2, 0.22, 'graphite'))
  // Pump house on the front right, pipes to the basin.
  r.at(2.6, 0, 2.6, 0, () => {
    r.vent(0, 0.16, 0, 1.6, 1.5, 1.5)
  })
  r.pipe([[1.8, 0.7, 2.7], [0.8, 0.7, 2.9], [0.6, 0.7, 2.4]], 0.2)
  r.at(0, 0, 2.05, 0, () => r.ladder(2.6, 0.45, 1.5))
  r.lamp(2.6, 1.9, 2.6, 0.3)
}
const spentFuelStore: Draw = (r) => {
  r.pad(2)
  // Heavy sloped concrete walls between dark buttresses; fill marks of animated.ts at (0, 2.64, 3.08).
  r.taper(0, -0.1, [[0.16, 7.0, 6.2, 0.4], [2.4, 6.5, 5.9, 0.4, 'orange'], [2.62, 6.6, 6.0, 0.42], [2.9, 6.6, 6.0, 0.42], [3.6, 5.2, 4.6, 0.4]], 'concrete')
  for (const side of [0, 1, 2, 3])
    r.at(0, 0, -0.1, side, () => {
      const e = side % 2 ? 3.42 : 3.05
      for (const x of side % 2 ? [-2.6, 0, 2.6] : [-1.05, 1.05]) r.beam([x, 0.16, e + 0.12], [x, 3.0, e - 0.22], 0.42, 0.4, 'graphite')
    })
  r.at(0, 0, 2.98, 0, () => {
    r.box(1.6, 0.34, 0.12, 0, 2.62, -0.02, 'dark', 0.03)
    r.box(1.7, 2.1, 0.2, 0, 1.25, 0, 'steel', 0.06)
    r.box(1.4, 1.8, 0.2, 0, 1.2, 0.05, 'graphite', 0.06)
    r.hazard(1.4, 0.2, 0, 0.42, 0.14)
    r.turn([0, 1.35, 0.1], [0, 1.35, 0.26], [[0, 0.34, 'yellow'], [0.5, 0.34, 'steel'], [1, 0.2]], 'yellow', 14)
  })
  r.at(-2.3, 0, 2.95, 0, () => r.hatch(1.5, 1.2, 0, 1.3))
  for (const [x, z] of [[-1.4, -0.9], [1.4, -0.9]]) r.vent(x, 3.6, z, 1.6, 1.6, 0.6, 'plate')
  r.stack(0, -1.4, 3.6, 5.6, 0.26)
  for (const side of [1, 3]) r.at(side === 1 ? 3.3 : -3.3, 0, -0.1, side, () => {
    for (const x of [-1.3, 1.3]) r.louver(1.4, 0.7, x, 1.9)
  })
  r.lamp(1.6, 4.0, 1.1, 0.45)
}

export const energy: [Kind, Draw][] = [
  ['coal_generator', coalGenerator],
  ['power_pole', powerPole],
  ['battery_factory', batteryFactory],
  ['storage_bank', storageBank],
  ['fuel_plant', fuelPlant],
  ['reactor', reactor],
  ['cooling_station', coolingStation],
  ['spent_fuel_store', spentFuelStore],
]
