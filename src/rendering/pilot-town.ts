import type { Kind } from '../data/catalog'
import type { Draw, V } from './pilot-kit'

// Design pilot: settlement. The same frames, with lighter walls and more glass.
const farm: Draw = (r) => {
  r.pad(3)
  for (const x of [-3.2, 0, 3.2]) {
    r.box(2.5, 0.4, 7.2, x, 0.36, -0.3, 'graphite')
    r.box(2.25, 0.06, 6.95, x, 0.58, -0.3, 'soil', 0)
    for (const q of [-0.65, 0, 0.65])
      for (let z = -3.4; z < 3; z += r.far ? 1.6 : 0.8) {
        const h = 0.34 + 0.12 * Math.abs(Math.sin(z * 5 + x + q * 7))
        r.taper(x + q, z, [[0.58, 0.14, 0.14, 0.04], [0.6 + h * 0.6, 0.46, 0.46, 0.14], [0.6 + h, 0.12, 0.12, 0.04]], 'leaf')
      }
    r.beam([x, 2.2, -4.0], [x, 2.2, 3.4], 0.1, 0.1, 'steel', 0)
    if (!r.far) for (let z = -3.2; z < 3.4; z += 1.6) r.cyl(x, z, 1.95, 2.15, 0.06, 'cyan', 0.03, 6)
  }
  // Glasshouse: portal frames with glazed slopes, open sides.
  const frames = [-4.1, -1.5, 1.1, 3.6]
  for (const z of frames) r.at(0, 0, z, 0, () => r.arch(10.4, 4.1, 0.24, 0.26, 'orange', 1.7, 0.16))
  for (const s of [-1, 1]) {
    r.beam([s * 5.1, 2.5, -4.1], [s * 5.1, 2.5, 3.6], 0.14, 0.14, 'graphite')
    r.beam([s * 3.5, 4.12, -4.1], [s * 3.5, 4.12, 3.6], 0.14, 0.14, 'graphite')
    for (let i = 0; i < 3; i++) {
      const pane = (z: number): V[] => [[s * 5.08, 2.62, z], [s * 3.58, 4.12, z], [s * 3.55, 4.09, z], [s * 5.05, 2.59, z]]
      r.loft([pane(frames[i] + 0.15), pane(frames[i + 1] - 0.15)], 'glass')
    }
  }
  for (let i = 0; i < 3; i++) for (const x of [-1.7, 1.7]) r.box(3.2, 0.04, frames[i + 1] - frames[i] - 0.3, x, 4.14, (frames[i] + frames[i + 1]) / 2, 'glass', 0)
  // Pump skid with the pooled sprinkler head at (-0.4, 1.29, 4.75).
  r.box(1.5, 0.95, 0.9, -1.9, 0.64, 4.7, 'graphite', 0.1)
  r.at(-1.9, 0.75, 5.16, 0, () => r.louver(1.0, 0.5))
  r.turn([-1.9, 1.1, 4.75], [-1.9, 1.24, 4.75], [[0, 0.5, 'orange'], [1, 0.46]], 'orange')
  r.bottle(-3.0, 4.75, 0.16, 1.5, 0.3)
  r.bottle(-3.7, 4.75, 0.16, 1.5, 0.3)
  r.pipe([[-1.2, 0.7, 4.7], [2.6, 0.7, 4.7], [3.2, 0.7, 3.6]], 0.12)
  r.lamp(2.2, 1.25, 4.75, 1.08)
}
const waterTreatment: Draw = (r) => {
  r.pad(2)
  for (const x of [-1.72, 1.72]) {
    r.turn([x, 0.16, 0], [x, 1.55, 0], [[0, 1.75, 'graphite'], [0.15, 1.75, 'concrete'], [0.16, 1.62, 'concrete'], [0.6, 1.62, 'orange'], [0.61, 1.68, 'orange'], [0.75, 1.68, 'concrete'], [0.76, 1.62, 'concrete'], [1, 1.62, 'concrete'], [1, 1.42, 'petrol'], [0.9, 1.4]], 'concrete', 24)
    r.turn([x, 1.38, 0], [x, 1.52, 0], [[0, 1.42, 'glass'], [1, 1.42]], 'glass', 24)
    r.cyl(x, 0, 1.0, 1.75, 0.16, 'steel')
    r.rail([[x - 1.1, 1.55, 1.2], [x, 1.55, 1.62], [x + 1.1, 1.55, 1.2]], 0.7)
  }
  // Control house behind, filter bottles in front.
  r.at(0, 0, -2.65, 1, () => r.hall(1.7, 4.0, 2.6, { ribs: 3, cut: 0.5, body: 'light', slope: 'plate' }))
  r.vent(0, 2.75, -2.65, 1.4, 1.0, 0.4)
  for (const x of [-1.9, -1.3, -0.7]) r.bottle(x, 2.75, 0.16, 1.7, 0.27)
  r.pipe([[-1.9, 1.1, 2.4], [-0.7, 1.1, 2.4], [0.3, 1.1, 2.4], [0.6, 0.9, 1.4]], 0.13)
  r.box(1.0, 1.1, 0.8, 0.45, 0.7, 2.9, 'graphite', 0.12)
  r.at(0.45, 0.8, 3.31, 0, () => r.louver(0.7, 0.5))
  r.lamp(0.45, 1.5, 2.9, 0.25)
}
const foodFactory: Draw = (r) => {
  r.pad(2)
  r.at(0.9, 0, -0.3, 0, () => {
    r.hall(4.9, 5.4, 3.3, { ribs: 4, cut: 0.9, body: 'light' })
    r.at(2.47, 0, 0, 1, () => r.flank('WSW', 4.6, 1.6, 1.1))
    r.at(-0.9, 0, 2.72, 0, () => {
      r.window(1.4, 0.8, 0, 1.75)
      r.strip(1.0, 0, 2.5)
    })
    for (const z of [-1.5, 0.6]) r.vent(0, 3.45, z, 2.0, 1.4, 0.55)
  })
  for (const z of [-1.55, 1.2]) {
    r.turn([-2.6, 0.16, z], [-2.6, 4.6, z], [[0, 0.95, 'graphite'], [0.1, 0.95, 'steel'], [0.11, 0.85, 'steel'], [0.45, 0.85, 'orange'], [0.452, 0.9, 'orange'], [0.54, 0.9, 'steel'], [0.542, 0.85, 'steel'], [0.84, 0.85, 'graphite'], [0.97, 0.3, 'orange'], [1, 0.2]], 'steel', 16)
    r.at(-3.46, 0, z, 3, () => r.ladder(3.4, 0, 0.4))
  }
  r.pipe([[-2.6, 4.5, -1.55], [-2.6, 4.95, -1.55], [-2.6, 4.95, 1.2], [-2.6, 4.5, 1.2]], 0.13)
  r.pipe([[-2.6, 4.95, -0.2], [-0.9, 4.95, -0.2], [-0.9, 3.3, -0.2]], 0.16)
  r.stack(2.2, -2.0, 3.3, 4.9, 0.24)
  for (const x of [-1.9, -1.2]) r.crate(x, 0.16, 3.0, 0.62, 0.55, 0.7, x < -1.5 ? 'plate' : 'light')
  r.lamp(0.9, 3.85, 1.9, 0.5)
}
const housing: Draw = (r) => {
  r.pad(2, false)
  // Three stacked living decks, each a frame with glazed bays; pilotGlow lights the middle floor.
  const floor = (y: number, w: number, d: number, bays: number) => {
    r.box(w, 1.5, d, 0, y + 0.75, -0.2, 'light', 0.08)
    r.box(w + 0.3, 0.2, d + 0.3, 0, y + 1.55, -0.2, 'graphite', 0.05)
    for (const side of [0, 2])
      r.at(0, y + 0.8, -0.2 + (side ? -d / 2 : d / 2), side, () => {
        for (let i = 0; i < bays; i++) {
          const x = ((i - (bays - 1) / 2) * (w - 0.6)) / bays
          r.window((w - 0.6) / bays - 0.5, 0.75, x)
        }
        for (let i = 0; i <= bays; i++) r.box(0.2, 1.5, 0.22, ((i - bays / 2) * (w - 0.6)) / bays, -0.05, 0, 'orange', 0.04)
      })
  }
  r.box(6.9, 0.3, 6.2, 0, 0.3, -0.1, 'graphite', 0.08)
  floor(0.45, 6.2, 5.0, 3)
  floor(2.1, 6.2, 5.0, 3)
  floor(3.75, 4.6, 4.0, 2)
  for (const s of [-1, 1]) {
    r.at(s * 3.1, 0, -0.2, s > 0 ? 1 : 3, () => {
      r.balcony(2.6, 0.55, 0, 2.15)
      r.door(0, 2.15, 0, 1.3)
      r.louver(1.6, 0.7, 0, 1.3)
    })
  }
  r.at(0, 0, 2.3, 0, () => {
    r.balcony(5.6, 0.9, 0, 2.12)
    r.at(0, 0, 0.35, 0, () => {
      r.arch(1.9, 2.0, 0.2, 0.7, 'orange', 0.4, 0.3)
      r.door(0, 0.4, 0.02, 1.45)
    })
  })
  for (const s of [-1, 1]) {
    r.box(1.1, 0.4, 0.6, s * 2.1, 0.62, 3.2, 'graphite')
    for (const q of [-0.3, 0, 0.3]) r.taper(s * 2.1 + q, 3.2, [[0.8, 0.16, 0.16, 0.04], [1.05, 0.44, 0.44, 0.12], [1.3, 0.1, 0.1, 0.03]], 'leaf')
  }
  // Roof garden rail, water tank and solar panels.
  r.rail([[-2.9, 3.75, 2.1], [2.9, 3.75, 2.1]], 0.8)
  r.turn([-1.2, 5.4, -0.9], [-1.2, 6.4, -0.9], [[0, 0.55, 'graphite'], [0.15, 0.55, 'steel'], [0.6, 0.55, 'orange'], [0.75, 0.55, 'steel'], [1, 0.2]], 'steel', 14)
  for (const z of [-1.3, 0.1]) {
    r.beam([0.8, 5.75, z], [0.8, 5.95, z + 0.9], 2.0, 0.06, 'petrol', 0)
    r.beam([0.8, 5.4, z + 0.6], [0.8, 5.85, z + 0.6], 0.1, 0.1, 'graphite', 0)
  }
  r.lamp(-1.6, 5.7, 1.0, 0.35)
}
const supplyHub: Draw = (r) => {
  r.pad(3)
  r.at(0, 0, -0.2, 1, () => r.hall(6.4, 9.4, 3.4, { ribs: 6, cut: 1.0, body: 'light' }))
  // Control deck with glass band on the roof.
  r.taper(0, -0.4, [[3.4, 5.4, 3.2, 0.4], [3.9, 5.4, 3.2, 0.4], [4.6, 5.4, 3.2, 0.4, 'orange'], [4.85, 5.6, 3.4, 0.44], [5.15, 4.6, 2.6, 0.4]], 'graphite')
  for (const side of [0, 1, 2, 3]) r.at(0, 4.25, -0.4, side, () => r.window(side % 2 ? 2.0 : 4.2, 0.5, 0, 0, side % 2 ? 2.7 : 1.6))
  // Stock panels for food, water and goods: animated.ts draws their fill marks at y 1.64, z 3.35.
  r.at(0, 0, 3.2, 0, () => {
    for (const x of [-2.05, 0, 2.05]) {
      r.box(1.8, 0.9, 0.12, x, 1.64, 0.02, 'steel', 0.04)
      r.box(1.56, 0.5, 0.06, x, 1.64, 0.07, 'dark', 0)
    }
    r.balcony(6.6, 0.9, 0, 0.85)
    r.strip(3.0, 0, 2.5)
  })
  for (const s of [-1, 1]) {
    r.at(s * 4.0, 0, 3.05, 0, () => r.door(0, 0.2, 0.1))
    r.at(s * 4.2, 0, 4.6, 0, () => {
      r.box(1.4, 0.4, 0.7, 0, 0.36, 0, 'graphite')
      for (const q of [-0.4, 0, 0.4]) r.taper(q, 0, [[0.55, 0.16, 0.16, 0.04], [0.85, 0.5, 0.5, 0.12], [1.15, 0.1, 0.1, 0.03]], 'leaf')
    })
  }
  r.at(-4.76, 0, -0.2, 3, () => r.flank('SLS', 5.6, 1.6, 1.2))
  for (const [x, h] of [[-1.6, 2.2], [-1.3, 1.5], [-1.9, 1.3]]) r.antenna(x, -1.2, 5.1, h)
  r.turn([1.2, 5.15, -0.8], [1.2, 5.6, -0.5], [[0, 0.1, 'steel'], [0.5, 0.6, 'light'], [1, 0.8, 'graphite'], [1, 0.1]], 'light', 16)
  r.lamp(0, 5.45, 0.4, 0.4)
}
const consumerGoods: Draw = (r) => {
  r.pad(2)
  r.at(0, 0, -0.35, 1, () => r.hall(5.4, 6.8, 2.9, { ribs: 5, cut: 0.8, body: 'light' }))
  // Saw-tooth roof lights.
  for (const x of [-2.1, -0.4, 1.3]) {
    r.taper(x, -0.35, [[3.0, 1.4, 3.2, 0.06], [3.35, 1.4, 3.2, 0.06, 'orange'], [3.5, 1.5, 3.3, 0.06], [3.75, 0.5, 2.9, 0.06]], 'graphite')
    r.at(x + 0.71, 3.2, -0.35, 1, () => r.window(2.4, 0.2))
  }
  r.at(0, 0, 2.37, 0, () => {
    r.window(2.6, 0.9, -1.6, 1.6)
    r.strip(1.4, -1.6, 2.35)
  })
  r.at(3.5, 0, -0.35, 1, () => r.flank('LSL', 4.6, 1.5, 1.0))
  r.at(-1.6, 0.16, 3.1, 0, () => r.shelf(2.6, [0.1, 0.75], 0.6))
  r.stack(2.8, -2.2, 2.7, 4.7, 0.22)
  r.bottle(3.2, 2.0, 0.16, 1.5, 0.24)
  r.antenna(-2.9, 1.4, 2.5, 1.3)
  r.lamp(2.6, 3.35, 1.1, 0.5)
}

export const town: [Kind, Draw][] = [
  ['farm', farm],
  ['water_treatment', waterTreatment],
  ['food_factory', foodFactory],
  ['housing_module', housing],
  ['supply_hub', supplyHub],
  ['consumer_goods_factory', consumerGoods],
]
