import { catalog, type Kind } from '../data/catalog'
import { fluidPortsOf } from '../data/fluids'
import { acceptsSide, directions, outputs } from '../simulation/world'
import { portMarkers } from './ports'
import { Rig, type Draw, type Paint, type V } from './pilot-kit'
import { beltTop } from './concept'
import { industry } from './pilot-industry'
import { transport } from './pilot-transport'
import { energy } from './pilot-energy'
import { town } from './pilot-town'
import { logistics } from './pilot-logistics'

// ---- shared assemblies

// Belt module along local z from z0 to z1: rollers, side rails with hazard marks, a stand under it.
function beltRun(r: Rig, z0: number, z1: number, mk2: boolean, stand = true) {
  const len = z1 - z0,
    mid = (z0 + z1) / 2
  r.box(1.42, 0.12, len, 0, 0.43, mid, 'dark', 0)
  if (r.far) r.box(1.36, 0.05, len, 0, beltTop - 0.025, mid, 'dark', 0)
  else for (let z = z0 + 0.2; z < z1; z += 0.4) r.tube([-0.72, beltTop - 0.075, z], [0.72, beltTop - 0.075, z], 0.075, 'steel', 8)
  for (const s of [-1, 1]) {
    r.box(0.14, 0.34, len, s * 0.79, 0.56, mid, mk2 ? 'plate' : 'graphite', 0.035)
    r.box(0.17, 0.06, len, s * 0.79, 0.76, mid, mk2 ? 'light' : 'orange', 0)
    if (!r.far && len > 2) for (const z of [-1, 1]) r.at(s * 0.865, 0.55, mid + z * len * 0.26, s > 0 ? 1 : 3, () => r.hazard(0.8, 0.15))
    if (mk2) r.at(s * 0.865, 0.55, mid, s > 0 ? 1 : 3, () => r.strip(0.34))
  }
  if (!stand) return
  for (const s of [-1, 1]) {
    r.taper(s * 0.72, mid, [[0, 0.52, 0.62, 0.06], [0.14, 0.52, 0.62, 0.06, 'orange'], [0.24, 0.34, 0.42, 0.05], [0.42, 0.24, 0.3, 0.04]], 'graphite')
    r.box(0.24, 0.5, 0.34, s * 0.86, 0.56, mid, 'orange', 0.05)
  }
  r.beam([-0.6, 0.22, mid], [0.6, 0.22, mid], 0.14, 0.12, 'graphite')
}
function belt(mk2: boolean): Draw {
  return (r) => beltRun(r, -2, 2, mk2)
}
// Quarter turn around the corner (2s, -2), as in concept.ts.
function curve(mk2: boolean): Draw {
  return (r, left) =>
    r.at(0, 0, 0, 0, () => {
      const quarter = Math.PI / 2,
        n = r.far ? 4 : 8,
        at = (radius: number, phi: number, y: number): V => [2 - radius * Math.cos(phi), y, -2 + radius * Math.sin(phi)]
      const bow = (r0: number, r1: number, y0: number, y1: number, paint: Paint) =>
        r.loft(
          Array.from({ length: n + 1 }, (_, i) => {
            const phi = (i * quarter) / n
            return [at(r0, phi, y0), at(r1, phi, y0), at(r1, phi, y1), at(r0, phi, y1)]
          }),
          paint,
        )
      bow(1.29, 2.71, 0.37, r.far ? beltTop : 0.5, 'dark')
      for (const radius of [1.21, 2.79]) {
        bow(radius - 0.07, radius + 0.07, 0.39, 0.73, mk2 ? 'plate' : 'graphite')
        bow(radius - 0.085, radius + 0.085, 0.73, 0.79, mk2 ? 'light' : 'orange')
      }
      if (!r.far)
        for (let i = 0; i < 9; i++) {
          const phi = ((i + 0.5) * quarter) / 9
          r.tube(at(1.29, phi, beltTop - 0.075), at(2.71, phi, beltTop - 0.075), 0.075, 'steel', 8)
        }
      for (const radius of [1.25, 2.72]) {
        const [x, , z] = at(radius, quarter / 2, 0)
        r.taper(x, z, [[0, 0.56, 0.56, 0.08], [0.14, 0.56, 0.56, 0.08, 'orange'], [0.24, 0.38, 0.38, 0.06], [0.42, 0.28, 0.28, 0.05]], 'graphite')
      }
    }, left ? -1 : 1)
}
// Crossing of four belt stubs under a machine head; the mark on top tells splitter (cyan) and merger (orange) apart.
function junction(merger: boolean): Draw {
  return (r) => {
    for (const side of [0, 1, 2, 3]) r.at(0, 0, 0, side, () => beltRun(r, 0.8, 2, false, false))
    for (const x of [-1, 1]) for (const z of [-1, 1]) r.foot(x * 1.12, z * 1.12, 0.62, 0.42)
    for (const side of [0, 1, 2, 3])
      r.at(0, 0, 0.86, side, () => {
        r.arch(1.96, 1.24, 0.2, 0.24, 'orange', 0.4, 0.38)
        r.box(1.5, 1.0, 0.04, 0, 0.95, -0.14, 'dark', 0)
        r.strip(0.6, 0, 1.51, 0.12)
      })
    r.taper(0, 0, [[1.35, 1.7, 1.7, 0.3], [1.62, 1.78, 1.78, 0.32], [1.85, 1.4, 1.4, 0.28], [1.95, 1.3, 1.3, 0.26]], 'graphite')
    r.cyl(0, 0, 1.95, 2.12, 0.42, merger ? 'orange' : 'cyan')
    for (const a of merger ? [0.42, 0.7] : [0.7]) r.box(a, 0.06, 0.12, 0, 2.15, 0, 'dark', 0)
    for (const x of [-0.55, 0.55]) r.box(0.12, 0.1, 0.7, x, 1.99, 0, 'steel')
  }
}
// ---- machines with a reference picture

const smelter: Draw = (r) => {
  r.pad(1)
  // Furnace body over the outlet; the pooled glow plates (pilotGlow) light its mouth and the slope vents.
  r.box(3.0, 1.5, 2.1, 0, 0.9, -0.25, 'graphite', 0.12)
  r.at(0, 0, -0.2, 0, () => r.hall(2.9, 2.1, 2.05, { y0: 0.75, cut: 0.72, ribs: 2 }))
  r.at(0, 0, 0.86, 0, () => {
    r.arch(2.3, 1.62, 0.22, 0.34, 'graphite', 0.44, 0.75)
    r.box(1.86, 1.4, 0.05, 0, 1.4, -0.02, 'brick', 0)
    for (const x of [-0.5, 0, 0.5]) r.turn([x, 2.15, 0.06], [x, 1.78, 0.06], [[0, 0.13], [0.6, 0.13], [0.65, 0.09], [1, 0.05]], 'graphite', 8)
    r.box(1.5, 0.16, 0.34, 0, 0.84, 0.12, 'graphite')
    // Casting spout above the belt.
    for (const s of [-1, 1]) r.beam([s * 0.58, 1.12, 0.02], [s * 0.5, 0.74, 0.62], 0.16, 0.3, 'graphite')
    r.beam([0, 0.96, 0.05], [0, 0.72, 0.58], 0.9, 0.06, 'brick', 0)
  })
  // Ore intake tower over the inlet.
  r.taper(0, -1.28, [[1.75, 1.5, 0.95, 0.1], [2.5, 1.7, 1.15, 0.14, 'orange'], [2.75, 1.7, 1.15, 0.14, 'orange'], [3.35, 0.95, 0.72, 0.12], [3.42, 0.8, 0.6, 0.1]], 'graphite')
  r.at(0, 2.32, -1.86, 2, () => r.strip(0.8))
  r.at(-0.62, 3.02, -1.28, 3, () => r.louver(0.5, 0.3))
  // Off-gas duct from the tower into the furnace roof, two stacks on the other side.
  r.pipe([[0.55, 3.0, -1.2], [0.95, 3.3, -0.9], [0.95, 3.3, -0.25], [0.95, 2.6, 0.05]], 0.17)
  r.stack(-0.85, -0.35, 2.6, 4.25, 0.21)
  r.stack(-0.85, 0.32, 2.6, 3.75, 0.19)
  r.vent(0.2, 2.78, -0.15, 0.8, 0.9, 0.42)
  // Service side with bottles and walkway.
  r.at(1.5, 1.62, -0.25, 1, () => {
    r.balcony(1.5, 0.36)
    r.bottle(-0.35, 0.18, 0, 0.75, 0.16)
    r.bottle(0.05, 0.18, 0, 0.75, 0.16)
  })
  r.at(1.5, 0.95, -0.25, 1, () => r.hatch(0.9, 0.7))
  r.at(-1.5, 1.35, -0.25, 3, () => r.louver(1.3, 0.8))
  r.antenna(0.5, 0.25, 2.8, 0.8)
  r.lamp(-0.1, 3.42 + 0.2, -1.28)
}

const constructor: Draw = (r) => {
  r.pad(1)
  // Back wall and roof of the press bay; two heavy portals carry the crosshead.
  r.box(2.9, 2.75, 0.5, 0, 1.55, -1.0, 'graphite', 0.1)
  r.at(0, 0, -0.68, 0, () => {
    for (const x of [-0.9, 0.9]) r.strip(0.45, x, 2.1, -0.03)
    for (const x of [-1, -0.55, 0.55, 1]) r.box(0.12, 1.5, 0.08, x, 1.5, 0, 'steel', 0.02)
  })
  for (const z of [-0.75, 0.86]) r.at(0, 0, z, 0, () => r.arch(3.3, 3.1, 0.4, 0.42, 'orange', 0.8, 0.16))
  for (const s of [-1, 1]) {
    r.box(0.34, 0.34, 1.5, s * 1.42, 2.3, 0.05, 'graphite')
    r.box(0.3, 0.8, 1.5, s * 1.42, 0.75, 0.05, 'graphite')
    r.at(s * 1.58, 0.8, 0.05, s > 0 ? 1 : 3, () => r.hatch(0.9, 0.55))
    r.beam([s * 1.55, 0.55, 1.25], [s * 1.25, 2.2, 0.95], 0.22, 0.24, 'graphite')
    // Chrome guide columns.
    r.turn([s * 0.72, 0.95, 0.25], [s * 0.72, 3.0, 0.25], [[0, 0.17, 'orange'], [0.14, 0.17, 'orange'], [0.15, 0.1, 'chrome'], [0.8, 0.1, 'chrome'], [0.81, 0.18, 'orange'], [1, 0.18]], 'chrome')
  }
  // Crosshead with motor, vents and hoses; the pooled ram hangs under it.
  r.box(2.7, 0.52, 1.9, 0, 3.05, 0.02, 'graphite', 0.12)
  r.taper(0, -0.1, [[3.3, 2.2, 1.5, 0.2], [3.5, 2.2, 1.5, 0.2, 'orange'], [3.85, 1.4, 1.0, 0.16], [3.92, 1.2, 0.8, 0.14]], 'graphite')
  r.at(0, 3.05, 1.08, 0, () => r.hazard(1.5, 0.24))
  r.at(0, 3.62, 0.62, 0, () => r.strip(0.7))
  r.tube([0, 2.4, 0.3], [0, 2.85, 0.3], 0.3, 'steel')
  r.pipe([[-0.95, 3.2, -0.5], [-0.95, 3.75, -0.5], [-0.4, 3.75, -0.4]], 0.12)
  r.stack(1.1, -0.85, 3.2, 4.15, 0.17)
  for (const [x, h] of [[-1.15, 0.9], [-1.0, 0.6]]) r.antenna(x, -0.95, 3.25, h)
  // Work table with the die; keeps the bay solid at aim height.
  r.box(1.7, 0.7, 1.1, 0, 0.6, 0.25, 'graphite', 0.08)
  r.box(1.2, 0.3, 0.85, 0, 1.08, 0.3, 'steel', 0.05)
  r.at(0, 1.0, 0.86, 0, () => r.strip(0.8))
  r.at(-1.25, 1.9, -1.25, 2, () => r.louver(0.9, 0.7, -0.4))
  r.lamp(0.35, 4.08, -0.1)
}

const storage: Draw = (r) => {
  r.pad(1)
  // Hall with a deep, open front bay: shelves behind the raised shutter.
  r.at(0, 0, -0.27, 0, () => r.hall(3.3, 2.06, 2.9, { ribs: 2, cut: 0.72 }))
  r.at(0, 0, 0.86, 0, () => {
    r.arch(3.4, 3.0, 0.42, 0.42, 'orange', 0.82, 0.16)
    r.box(2.5, 2.4, 0.05, 0, 1.4, -0.12, 'dark', 0)
    r.shutter(2.2, 0.55, 0, 2.3, 0.02)
    r.at(0, 1.98, 0.08, 0, () => r.hazard(2.2, 0.15))
    r.strip(0.7, 0, 2.78, 0.2)
    for (const s of [-1, 1]) {
      r.crate(s * 0.86, 0.95, 0.1, 0.62, 0.45, 0.4, s > 0 ? 'plate' : 'light')
      r.crate(s * 0.86, 1.42, 0.1, 0.62, 0.45, 0.4, s > 0 ? 'light' : 'plate')
    }
    r.box(2.4, 0.08, 0.5, 0, 0.92, 0.05, 'steel', 0.02)
    r.crate(0, 0.98, 0.1, 0.7, 0.6, 0.45)
  })
  for (const side of [1, 3])
    r.at(side === 1 ? 1.66 : -1.66, 0, -0.45, side, () => {
      r.shutter(1.3, 0.95, 0, 1.55)
      r.strip(0.5, 0, 2.18)
      r.balcony(1.55, 0.22, 0, 1.0)
    })
  r.vent(0.35, 3.0, -0.5, 1.1, 1.1, 0.6)
  r.bottle(-0.75, -1.05, 3.0, 0.75, 0.17)
  r.bottle(-0.35, -1.2, 3.0, 0.6, 0.14)
  r.pipe([[-0.75, 3.15, -0.8], [-0.75, 3.15, 0.35], [-0.75, 2.95, 0.5]], 0.08)
  r.antenna(-1.0, -0.4, 3.0, 0.95)
  r.lamp(0.75, 3.24, 0.6)
}

const generator: Draw = (r, _left, variant) => {
  const bio = variant === 'Bio'
  r.pad(1)
  // Horizontal turbine on x: casing rings, copper windings around the glowing core, intake wheel on the left.
  r.box(3.0, 0.7, 1.7, 0, 0.5, bio ? -0.1 : 0, 'graphite', 0.12)
  r.at(0, 0, bio ? -0.1 : 0, 0, () => {
    const y = 1.62
    r.turn([-1.62, y, 0], [1.62, y, 0], [
      [0, 0.5, 'dark'], [0.02, 0.84, 'steel'], [0.07, 0.88, 'graphite'], [0.27, 0.88, 'graphite'], [0.28, 0.66, 'copper'], [0.38, 0.66, 'copper'],
      [0.39, 0.52, 'cyan'], [0.61, 0.52, 'cyan'], [0.62, 0.66, 'copper'], [0.72, 0.66, 'copper'], [0.73, 0.88, 'graphite'], [0.93, 0.88, 'steel'], [0.98, 0.84, 'dark'], [1, 0.5],
    ], 'graphite', 16)
    r.turn([-1.75, y, 0], [-1.55, y, 0], [[0, 0.16], [0.5, 0.24], [1, 0.24]], 'steel')
    if (!r.far)
      for (let i = 0; i < 9; i++) {
        const a = (i * 2 * Math.PI) / 9
        r.beam([-1.66, y + 0.2 * Math.cos(a), 0.2 * Math.sin(a)], [-1.64, y + 0.72 * Math.cos(a), 0.72 * Math.sin(a)], 0.05, 0.13, 'steel', 0)
      }
    // Orange saddle frames around the casing.
    for (const x of [-1.05, -0.5, 0.5, 1.05]) r.at(x, 0, 0, 1, () => r.arch(2.1, 2.42, 0.2, 0.22, Math.abs(x) > 0.8 ? 'orange' : 'graphite', 0.66, 0.2))
    for (const z of [-0.62, 0.62]) r.beam([-1.1, 2.32, z], [1.1, 2.32, z], 0.14, 0.14, 'graphite')
    // Roof housing; the pooled fan turns in its cowl.
    r.taper(0, 0, [[2.55, 1.6, 1.1, 0.16], [2.75, 1.7, 1.2, 0.18, 'orange'], [3.0, 1.3, 1.05, 0.2], [3.05, 1.2, 1.0, 0.2]], 'graphite')
    r.turn([0, 3.02, 0], [0, 3.24, 0], [[0, 0.56, 'graphite'], [0.8, 0.56, 'steel'], [1, 0.52, 'dark'], [1, 0.05]], 'graphite')
  })
  // Three cable hoses to the terminal box.
  for (const z of bio ? [] : [-0.32, 0, 0.32]) {
    r.pipe([[0.15 + z, 1.15, 0.6], [0.2 + z, 0.95, 1.15], [0.5 + z * 0.7, 0.4, 1.4]], 0.09, 'dark')
  }
  if (!bio) r.box(1.3, 0.55, 0.5, 0.55, 0.42, 1.5, 'graphite')
  for (const [x, y] of [[-0.55, 4.1], [-0.05, 3.75]]) r.stack(x + 0.2, -1.2, 0.8, y, 0.15)
  if (bio) {
    // Feed hopper with inspection hatch for the biomass over the inlet.
    r.taper(0, -1.3, [[1.7, 0.8, 0.5, 0.06], [2.5, 1.7, 1.0, 0.12, 'orange'], [2.7, 1.75, 1.05, 0.12]], 'graphite')
    r.at(0.75, 0, 1.05, 0, () => r.hatch(0.9, 0.7, 0, 0.75))
    r.bottle(-0.9, 1.15, 0.16, 1.1, 0.2)
    r.bottle(-0.45, 1.15, 0.16, 1.1, 0.2)
  } else r.bottle(-0.95, 1.35, 0.16, 1.15, 0.2)
  r.at(1.63, 0.55, 0, 1, () => r.strip(0.7))
  r.antenna(0.8, -1.1, 2.4, 1.3)
  r.lamp(-0.95, 2.9, bio ? -0.1 : 0, 0.3)
}

const buffer: Draw = (r) => {
  r.pad(1)
  // Pass-through store: tunnel portals at both belt ends, open shelves in the flanks.
  r.box(3.1, 0.35, 2.3, 0, 0.35, 0, 'graphite')
  r.at(0, 0, 0, 0, () => r.hall(2.9, 2.2, 1.35, { y0: 1.75, cut: 0.6, ribs: 3 }))
  for (const s of [-1, 1]) r.at(s * 1.12, 0.45, 0, 1, () => r.shelf(2.0, [0.1, 0.68], 0.55))
  r.box(1.0, 1.4, 2.0, 0, 1.1, 0, 'graphite')
  r.vent(0, 3.1, 0, 1.0, 1.0, 0.45)
}

const models = new Map<Kind, Draw>([
  ...industry,
  ...energy,
  ...town,
  ...logistics,
  ...transport,
  ['smelter', smelter],
  ['constructor', constructor],
  ['storage', storage],
  ['generator', generator],
  ['buffer', buffer],
  ['belt', belt(false)],
  ['belt_mk2', belt(true)],
  ['curve', curve(false)],
  ['curve_mk2', curve(true)],
  ['splitter', junction(false)],
  ['merger', junction(true)],
])
// No portal: belts carry their own ends, and cart, sensor and controller take no goods from belts.
const openBelts: Kind[] = ['hand_cart', 'signal_sensor', 'signal_controller', 'belt', 'belt_mk2', 'curve', 'curve_mk2', 'splitter', 'merger', 'lift']

// Furnace mouths of the kit models that differ from furnaceGlow in animated.ts (same fields).
export const pilotGlow = new Map<Kind, { x: number; y: number; z: number; h: number; w: number; turn?: number }[]>([
  ['smelter', [{ x: 0, y: 1.42, z: 0.9, h: 1.05, w: 1.76 }]],
  ['coke_oven', [-0.84, 0, 0.84].map((x) => ({ x, y: 2.2, z: 0.93, h: 0.7, w: 0.46 }))],
  ['steelworks', [{ x: -1.9, y: 1.02, z: -0.015, h: 1.5, w: 1.6 }]],
  ['alloy_foundry', [{ x: -0.8, y: 0.95, z: 2.86, h: 1.4, w: 2.2 }]],
  ['silicon_furnace', [{ x: -1.6, y: 1.25, z: 0.3, h: 1.7, w: 1.7 }]],
  ['housing_module', [-2.81, 2.41].flatMap((z) => [-1.87, 0, 1.87].map((x) => ({ x, y: 2.9, z, h: 0.72, w: 1.3 })))],
])
export const pilotKinds = [...models.keys()]
// Model of a kind with its belt mouths and fluid flanges, or null while the kind has none.
export function pilotRig(kind: Kind, left = false, variant = '', far = false) {
  const draw = models.get(kind)
  if (!draw) return null
  const r = new Rig(far),
    size = catalog[kind].size,
    centre = (size - 1) / 2
  draw(r, left, variant)
  if (size > 1)
    for (const m of portMarkers(kind, left)) {
      const [dx, dz] = directions[m.dir]
      r.port(m.x + dx * 0.38, m.z + dz * 0.38, m.dir, m.io, true, 0.9)
    }
  else if (!openBelts.includes(kind))
    for (const side of [0, 2]) {
      const at = { kind, left, rotation: 0, x: 0, z: 0 },
        out = outputs(at).includes(side)
      if (out || acceptsSide(at, side, variant === 'Bio')) r.port(0, side ? -2 : 2, side, out ? 'out' : 'in', kind !== 'smelter' || !out)
    }
  for (const { u, v, side, storey = 0 } of fluidPortsOf(kind, left)) {
    const [dx, dz] = directions[side]
    r.at(0, storey * 4, 0, 0, () => r.flange((u - centre) * 4 + dx * 2, (v - centre) * 4 + dz * 2, side, kind.startsWith('pipe') ? 1.7 : 1.2))
  }
  return r
}
