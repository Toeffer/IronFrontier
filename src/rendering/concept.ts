import type { Scene } from '@babylonjs/core/scene'
import type { Material } from '@babylonjs/core/Materials/material'
import { material, type Mesh } from './landscape'
import { pbrMaterial, type MaterialQuality } from './pbr'
import type { Kind } from '../data/catalog'
import { fluidPortsOf } from '../data/fluids'
import { directions } from '../simulation/world'

// D-69: 'concept' draws the Concept Atlas models, 'classic' keeps the procedural models of earlier versions.
export type ModelStyle = 'concept' | 'classic'

// Belt surface: the height the items ride on (animated.ts draws rocks from it). Classic belts top out here too.
export const beltTop = 0.61

export type ConceptMaterials = {
  orange: Material
  graphite: Material
  steel: Material
  petrol: Material
  cyan: Material
  hot: Material
  ceramic: Material
  board: Material
  // 0.9.7-B (D-72): used by the referenced machines only.
  rubber: Material
  concrete: Material
  glass: Material
}

// Parts are added through the factory's box() and cyl(), so every kind still merges into one template.
export type ConceptKit = {
  box: (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    m: Material,
    angle?: number,
  ) => Mesh
  cyl: (w: number, h: number, x: number, y: number, z: number, m: Material, top?: number) => Mesh
  m: ConceptMaterials
}

export function conceptMaterials(s: Scene, quality: MaterialQuality): ConceptMaterials {
  if (quality === 'pbr')
    return {
      orange: pbrMaterial(s, 'Konzept Industrieorange', '#D88A2D', 'orange'),
      // Lighter than the standard kit: under PBR the shaded faces of #29343A read black (0.9.7-F).
      graphite: pbrMaterial(s, 'Konzept Graphit', '#3B4850', 'graphite'),
      steel: pbrMaterial(s, 'Konzept Stahl', '#849398', 'steel'),
      petrol: pbrMaterial(s, 'Konzept Petrol', '#32666A', 'petrol'),
      cyan: pbrMaterial(s, 'Konzept Betriebslicht', '#53CFD0', 'cyan', true),
      hot: pbrMaterial(s, 'Konzept Prozesshitze', '#FF9B42', 'hot', true),
      ceramic: pbrMaterial(s, 'Konzept Keramik', '#CFD3CC', 'ceramic'),
      board: pbrMaterial(s, 'Konzept Leiterplatte', '#2E7D4F', 'board'),
      rubber: pbrMaterial(s, 'Konzept Gummi', '#252B2E', 'rubber'),
      concrete: pbrMaterial(s, 'Konzept Beton', '#8E9290', 'concrete'),
      glass: translucent(pbrMaterial(s, 'Konzept Glas', '#6FA7B8', 'glass')),
    }
  return {
    orange: material(s, 'Konzept Industrieorange', '#D88A2D'),
    graphite: material(s, 'Konzept Graphit', '#29343A'),
    steel: material(s, 'Konzept Stahl', '#849398'),
    petrol: material(s, 'Konzept Petrol', '#32666A'),
    cyan: material(s, 'Konzept Betriebslicht', '#53CFD0', true),
    hot: material(s, 'Konzept Prozesshitze', '#FF9B42', true),
    ceramic: material(s, 'Konzept Keramik', '#CFD3CC'),
    board: material(s, 'Konzept Leiterplatte', '#2E7D4F'),
    rubber: material(s, 'Konzept Gummi', '#252B2E'),
    concrete: material(s, 'Konzept Beton', '#8E9290'),
    glass: translucent(material(s, 'Konzept Glas', '#6FA7B8')),
  }
}
// 0.9.7-B (D-72): glass is see-through. D-80 D: lighter tint and 65 % opacity, it was hardly visible.
function translucent(m: Material): Material {
  m.alpha = 0.65
  return m
}

// Bausatz: graphite plate with steel edge band and four orange corner pads. plate is 3.7 m (1x1) or 7.6 m (2x2).
function base(k: ConceptKit, plate: number) {
  const { box, m } = k,
    edge = plate / 2 - 0.05,
    pad = plate / 2 - 0.5
  box(plate, 0.3, plate, 0, 0.15, 0, m.graphite)
  for (const e of [-1, 1]) {
    box(plate, 0.06, 0.1, 0, 0.33, e * edge, m.steel)
    box(0.1, 0.06, plate, e * edge, 0.33, 0, m.steel)
  }
  for (const x of [-pad, pad]) for (const z of [-pad, pad]) box(0.9, 0.42, 0.9, x, 0.51, z, m.orange)
}

// Ceramic roof on a thin graphite rim; the ceramic cap overhangs so it reads light from low angles. The top lies at y0 + 0.3.
function slab(k: ConceptKit, w: number, d: number, x: number, y0: number, z: number) {
  k.box(w + 0.1, 0.1, d + 0.1, x, y0 + 0.05, z, k.m.graphite)
  k.box(w + 0.2, 0.2, d + 0.2, x, y0 + 0.2, z, k.m.ceramic)
}

// Stacked thin steel slats, n of them from y0. side = true puts them on an x face (x), otherwise on a z face (z).
function louvres(k: ConceptKit, n: number, span: number, x: number, y0: number, z: number, side = false) {
  for (let i = 0; i < n; i++)
    if (side) k.box(0.12, 0.05, span, x, y0 + i * 0.12, z, k.m.steel)
    else k.box(span, 0.05, 0.12, x, y0 + i * 0.12, z, k.m.steel)
}

// Simple robot: orange base, two orange links, steel tool; the arm reaches `reach` m towards -z.
function arm(k: ConceptKit, x: number, y0: number, z: number, reach: number) {
  const { box, cyl, m } = k
  cyl(0.6, 0.4, x, y0 + 0.2, z, m.orange)
  box(0.26, 1.1, 0.26, x, y0 + 0.95, z, m.orange)
  box(0.22, 0.22, reach, x, y0 + 1.6, z - reach / 2, m.orange)
  cyl(0.18, 0.5, x, y0 + 1.25, z - reach, m.steel)
}

// Roller run of length len along x or z, centred on (x, z). The rollers' tops lie on beltTop.
function run(k: ConceptKit, along: 'x' | 'z', len: number, x: number, z: number, guard: Material) {
  const { box, cyl, m } = k
  if (along === 'z') box(1.5, 0.1, len, x, 0.47, z, m.graphite)
  else box(len, 0.1, 1.5, x, 0.47, z, m.graphite)
  for (let p = -len / 2 + 0.2; p < len / 2; p += 0.4) {
    const r = along === 'z' ? cyl(0.14, 1.4, x, beltTop - 0.07, z + p, m.graphite) : cyl(0.14, 1.4, x + p, beltTop - 0.07, z, m.graphite)
    r.rotation[along === 'z' ? 'z' : 'x'] = Math.PI / 2
  }
  for (const e of [-0.8, 0.8])
    if (along === 'z') box(0.12, 0.18, len, x + e, 0.62, z, guard)
    else box(len, 0.18, 0.12, x, 0.62, z + e, guard)
}

// Straight roller belt on two legs with a small orange foot plate; Mk2 has steel guards and a light top rail.
function belt(k: ConceptKit, mk2: boolean) {
  const { box, m } = k
  run(k, 'z', 4, 0, 0, mk2 ? m.steel : m.orange)
  for (const z of [-1.5, 1.5]) box(0.3, 0.12, 0.3, 0, 0.36, z, m.graphite)
  box(0.8, 0.05, 0.5, 0, 0.325, 0, m.orange)
  if (mk2) for (const x of [-0.8, 0.8]) box(0.14, 0.04, 4, x, 0.73, 0, m.ceramic)
}

// 90-degree bend of seven box segments along the arc (radius 2 about the corner at (2s, -2), s = -1 for left), guards on both sides.
function curve(k: ConceptKit, mk2: boolean, left: boolean) {
  const { box, m } = k,
    s = left ? -1 : 1,
    guard = mk2 ? m.steel : m.orange,
    quarter = Math.PI / 2,
    n = 7
  const at = (r: number, phi: number) => ({ x: 2 * s - r * s * Math.cos(phi), z: -2 + r * Math.sin(phi) })
  for (let i = 0; i < n; i++) {
    const phi = ((i + 0.5) * quarter) / n,
      angle = Math.atan2(s * Math.sin(phi), Math.cos(phi)),
      len = (2 * quarter) / n + 0.08,
      c = at(2, phi)
    box(1.46, 0.19, len, c.x, beltTop - 0.095, c.z, m.graphite, angle)
    for (const r of [1.21, 2.79]) {
      const g = at(r, phi)
      box(0.12, 0.18, len, g.x, 0.62, g.z, guard, angle)
    }
  }
  for (const phi of [0, quarter]) {
    const c = at(2, phi)
    box(0.3, 0.12, 0.3, c.x, 0.36, c.z, m.graphite)
  }
}

// Splitter or merger: a cross of roller stubs with orange guards around a raised graphite box with a petrol top.
function junction(k: ConceptKit, merger: boolean) {
  const { box, cyl, m } = k
  run(k, 'z', 3.6, 0, 0, m.orange)
  run(k, 'x', 3.6, 0, 0, m.orange)
  for (const [x, z] of [[0, -1.4], [0, 1.4], [-1.4, 0], [1.4, 0]]) box(0.3, 0.12, 0.3, x, 0.36, z, m.graphite)
  box(1.7, 0.38, 1.7, 0, 0.61, 0, m.graphite)
  box(1.78, 0.08, 1.78, 0, 0.84, 0, m.orange)
  box(1.5, 0.04, 1.5, 0, 0.9, 0, m.petrol)
  box(1.1, 0.06, 0.04, 0, 0.6, 0.87, m.cyan)
  // Orange marks the merger (hot until 0.9.7-G5), cyan the splitter.
  cyl(0.36, 0.12, 0, 0.98, 0, merger ? m.orange : m.cyan)
  cyl(0.16, 0.7, 1.1, 0.65, -1.1, m.steel)
  cyl(0.22, 0.08, 1.1, 1.04, -1.1, m.cyan)
}

// Storage block: graphite back and orange upper body with a ceramic roof; the front bay is open with stacked crates.
function buffer(k: ConceptKit) {
  const { box, m } = k
  box(3.0, 1.0, 1.4, 0, 0.8, -0.6, m.graphite)
  box(3.0, 0.9, 2.6, 0, 1.75, -0.1, m.orange)
  slab(k, 3.0, 2.6, 0, 2.2, -0.1)
  box(2.6, 0.04, 1.0, 0, 0.32, 0.6, m.steel)
  for (const [x, y] of [[-0.6, 0.6], [0.6, 0.6], [0, 1.2]]) {
    box(0.9, 0.6, 0.7, x, y, 0.6, m.ceramic)
    box(0.5, 0.1, 0.03, x, y, 0.97, m.cyan)
  }
  // Graphite side cheeks close the bay so the upper body does not read as a table.
  for (const x of [-1.43, 1.43]) box(0.14, 1.0, 1.2, x, 0.8, 0.6, m.graphite)
  for (const x of [-1.4, 1.4]) box(0.18, 1.9, 0.18, x, 1.25, 1.1, m.orange)
  box(2.8, 0.2, 0.2, 0, 1.3, 1.1, m.orange)
}

// Fluid body: steel arms from the centre to every port side, orange collars at their ends, on a saddle and a foot plate.
// The stubs and flanges stay as the factory draws them.
function pipeBody(k: ConceptKit, sides: number[]) {
  const { box, cyl, m } = k
  base(k, 3.7)
  box(0.8, 0.18, 0.8, 0, 0.39, 0, m.graphite)
  cyl(0.84, 0.84, 0, 0.9, 0, m.steel)
  for (const side of sides) {
    const [dx, dz] = directions[side],
      pipe = cyl(0.84, 1.6, (dx * 1.6) / 2, 0.9, (dz * 1.6) / 2, m.steel),
      collar = cyl(1.0, 0.14, dx * 1.66, 0.9, dz * 1.66, m.orange)
    for (const part of [pipe, collar])
      if (side % 2 === 0) part.rotation.x = Math.PI / 2
      else part.rotation.z = Math.PI / 2
  }
}

// Genset: graphite housing on rubber mounts under a pooled flywheel, orange exhaust collar, cyan strip. The Bio variant
// (Foundations) has a concrete fuel bunker and an orange hopper instead; it has no rubber, so it keeps five materials.
function genset(k: ConceptKit, bio: boolean) {
  const { box, cyl, m } = k
  base(k, 3.7)
  // D-80 D: graphite plinth, petrol housing and a steel access door, so the set does not read black in shade.
  box(2.6, 0.5, 2.4, 0, 0.55, -0.2, m.graphite)
  box(2.6, 1.1, 2.4, 0, 1.35, -0.2, m.petrol)
  box(0.9, 0.6, 0.05, -0.6, 1.0, 1.02, m.steel)
  // Five materials at most (D-72): the petrol housing takes the place of rubber caps and the concrete bunker.
  for (const x of [-0.8, 0.8]) box(0.5, 0.3, 0.5, x, 2.05, 0, m.graphite)
  cyl(0.4, 1.4, 0.9, 2.6, -1.0, m.graphite)
  cyl(0.6, 0.25, 0.9, 2.0, -1.0, m.orange)
  box(1.8, 0.07, 0.07, 0, 1.45, 1.03, m.cyan)
  if (bio) {
    box(1.0, 2.0, 1.0, -1.1, 1.3, 0.9, m.steel)
    box(0.8, 0.8, 0.8, 0.9, 1.0, 1.2, m.orange)
  }
}

// Concept models, drawn in metres around the footprint centre at rotation 0; front = +z.
// Returns false for kinds without a concept model, which keep their classic look. variant is the template variant ('Bio' for generators).
export function conceptModel(kind: Kind, k: ConceptKit, left = false, variant = ''): boolean {
  const { box, cyl, m } = k
  switch (kind) {
    case 'silicon_furnace':
      base(k, 7.6)
      box(3.6, 1.4, 3.4, -1.6, 1.0, -1.6, m.graphite)
      box(3.6, 2.8, 3.4, -1.6, 3.1, -1.6, m.orange)
      box(2.2, 2.4, 0.1, -1.6, 1.8, 0.15, m.graphite)
      // Steel door; the pooled glow covers it while the furnace works (0.9.7-G3).
      box(1.2, 1.2, 0.12, -1.6, 1.5, 0.27, m.steel)
      slab(k, 3.6, 3.4, -1.6, 4.5, -1.6)
      for (const x of [-2.4, -1.6, -0.8]) cyl(0.4, 1.2, x, 5.4, -1.6, m.steel)
      box(2.4, 1.6, 2.2, 2.0, 1.1, 1.6, m.ceramic)
      slab(k, 2.4, 2.2, 2.0, 1.9, 1.6)
      louvres(k, 5, 1.8, 2.0, 0.6, 2.72)
      box(2.0, 0.07, 0.07, 2.0, 1.55, 2.75, m.cyan)
      cyl(0.5, 5.5, 3.1, 3.05, -2.6, m.steel)
      cyl(0.66, 0.25, 3.1, 4.8, -2.6, m.orange)
      return true
    case 'wafer_station':
      base(k, 7.6)
      box(7.0, 2.2, 3.6, 0, 1.4, -2.0, m.graphite)
      box(7.0, 0.8, 3.6, 0, 2.9, -2.0, m.ceramic)
      slab(k, 7.0, 3.6, 0, 3.3, -2.0)
      for (const x of [-3.56, 3.56]) louvres(k, 6, 2.4, x, 1.0, -2.0, true)
      box(5.0, 0.07, 0.07, 0, 2.3, -0.18, m.cyan)
      cyl(1.4, 0.6, 0, 0.6, 1.2, m.steel)
      cyl(3.0, 0.14, 0, 0.97, 1.2, m.cyan)
      arm(k, -2.6, 0.3, 2.6, 1.2)
      arm(k, 2.6, 0.3, 2.6, 1.2)
      return true
    case 'semiconductor_fab':
      base(k, 7.6)
      box(7.0, 1.7, 6.0, 0, 1.15, -0.8, m.graphite)
      box(7.0, 0.9, 6.0, 0, 2.45, -0.8, m.ceramic)
      slab(k, 7.0, 6.0, 0, 2.9, -0.8)
      for (const x of [-2.2, 0, 2.2]) {
        cyl(1.3, 0.12, x, 1.5, 2.26, m.steel).rotation.x = Math.PI / 2
        cyl(1.0, 0.14, x, 1.5, 2.3, m.cyan).rotation.x = Math.PI / 2
      }
      cyl(0.4, 4.6, 0.3, 3.5, -1.8, m.steel).rotation.z = Math.PI / 2
      cyl(0.5, 0.5, 2.8, 3.5, -1.8, m.orange)
      cyl(0.4, 2.4, 2.8, 2.3, -1.8, m.steel)
      cyl(0.8, 0.3, 2.6, 0.5, 2.25, m.orange).rotation.x = Math.PI / 2
      return true
    case 'pcb_line':
      base(k, 7.6)
      box(7.4, 1.7, 2.8, 0, 1.15, -2.2, m.graphite)
      box(7.4, 0.7, 2.8, 0, 2.35, -2.2, m.ceramic)
      box(7.4, 0.3, 0.14, 0, 1.9, -0.78, m.orange)
      slab(k, 7.4, 2.8, 0, 2.7, -2.2)
      box(7.0, 0.3, 2.4, 0, 0.45, 1.2, m.graphite)
      box(6.8, 0.1, 1.6, 0, 0.65, 1.2, m.steel)
      for (const x of [-3, -2, -1, 0, 1, 2, 3]) box(0.7, 0.06, 0.8, x, 0.76, 1.2, m.board)
      for (const x of [-2.4, 0, 2.4]) arm(k, x, 0.3, 2.8, 1.6)
      return true
    case 'electronics_assembler':
      base(k, 7.6)
      box(7.0, 2.0, 3.4, 0, 1.3, -2.0, m.graphite)
      box(7.0, 0.6, 3.4, 0, 2.6, -2.0, m.ceramic)
      box(6.2, 1.8, 0.14, 0, 1.6, -0.27, m.petrol)
      box(7.1, 0.25, 0.16, 0, 2.6, -0.27, m.orange)
      slab(k, 7.0, 3.4, 0, 2.9, -2.0)
      box(7.0, 0.25, 3.6, 0, 0.425, 2.0, m.steel)
      box(1.4, 0.5, 1.0, -0.8, 0.8, 2.8, m.graphite)
      box(1.0, 0.06, 0.6, -0.8, 1.08, 2.8, m.steel)
      box(1.4, 0.5, 1.0, 1.4, 0.8, 2.4, m.graphite)
      box(1.0, 0.06, 0.6, 1.4, 1.08, 2.4, m.steel)
      for (const x of [-2.6, 2.6]) arm(k, x, 0.55, 2.0, 1.0)
      return true
    case 'signal_sensor':
      base(k, 3.7)
      box(1.8, 0.9, 1.8, 0, 0.75, 0, m.orange)
      cyl(0.22, 1.2, 0, 1.8, 0, m.steel)
      box(1.6, 0.8, 1.0, 0, 2.8, 0, m.graphite)
      box(1.7, 0.12, 1.1, 0, 2.38, 0, m.orange)
      box(1.7, 0.12, 1.1, 0, 3.26, 0, m.ceramic)
      cyl(0.5, 0.14, 0, 2.8, 0.55, m.cyan).rotation.x = Math.PI / 2
      box(0.9, 0.5, 0.9, 1.1, 0.55, 1.0, m.graphite)
      return true
    case 'signal_controller':
      base(k, 3.7)
      box(2.2, 0.5, 1.9, 0, 0.55, 0, m.orange)
      box(2.0, 2.0, 1.8, 0, 1.8, -0.1, m.graphite)
      slab(k, 2.0, 1.8, 0, 2.8, -0.1)
      box(1.4, 0.9, 0.06, 0, 1.9, 0.83, m.petrol)
      for (const x of [-0.45, -0.15, 0.15, 0.45]) box(0.14, 0.6, 0.04, x, 1.9, 0.88, m.cyan)
      for (const x of [-0.4, 0, 0.4]) cyl(0.14, 0.1, x, 1.3, 0.86, m.orange).rotation.x = Math.PI / 2
      cyl(0.24, 0.3, 0.5, 3.25, -0.4, m.cyan)
      return true
    case 'coke_oven':
      base(k, 3.7)
      box(2.9, 1.0, 2.9, 0, 0.8, 0, m.graphite)
      box(3.0, 0.9, 3.0, 0, 1.75, 0, m.orange)
      box(2.6, 1.0, 0.1, 0, 0.85, 1.5, m.graphite)
      box(2.3, 0.08, 0.14, 0, 1.3, 1.56, m.steel)
      box(2.3, 0.08, 0.14, 0, 0.6, 1.56, m.steel)
      for (const x of [-1.15, 1.15]) box(0.08, 0.78, 0.14, x, 0.95, 1.56, m.steel)
      // Dark doors: the pooled glow in front of them shows only while the oven works (0.9.7 heavy industry).
      for (const x of [-0.7, 0, 0.7]) box(0.5, 0.62, 0.1, x, 0.95, 1.58, m.graphite)
      box(2.5, 0.22, 0.14, 0, 0.42, 1.56, m.orange)
      box(2.4, 0.06, 0.08, 0, 1.9, 1.52, m.cyan)
      slab(k, 3.0, 3.0, 0, 2.2, 0)
      cyl(0.5, 3.0, -0.7, 4.2, -0.7, m.graphite)
      for (const y of [3.2, 4.6]) cyl(0.62, 0.18, -0.7, y, -0.7, m.orange)
      cyl(0.7, 0.3, -0.7, 5.85, -0.7, m.orange)
      cyl(0.24, 0.2, 1.0, 2.8, 0.5, m.cyan)
      return true
    case 'steelworks':
      base(k, 7.6)
      // Main hall back left: graphite lower body, orange upper body, ceramic roof with two stacks.
      box(3.6, 1.4, 3.6, -1.9, 1.0, -1.9, m.graphite)
      box(3.6, 2.0, 3.6, -1.9, 2.7, -1.9, m.orange)
      slab(k, 3.6, 3.6, -1.9, 3.7, -1.9)
      box(2.2, 1.3, 0.1, -1.9, 1.0, -0.15, m.graphite)
      box(1.2, 1.0, 0.1, -1.9, 1.1, -0.08, m.steel)
      box(3.0, 0.07, 0.08, -1.9, 3.2, -0.12, m.cyan)
      for (const x of [-2.7, -1.2]) {
        cyl(0.6, 2.6, x, 5.3, -2.4, m.graphite)
        cyl(0.76, 0.3, x, 6.75, -2.4, m.orange)
      }
      // Smaller front-right annex in ceramic with louvres, a steel ladle on its roof and a pouring arm.
      box(2.4, 1.4, 2.6, 1.7, 1.0, 1.3, m.ceramic)
      slab(k, 2.4, 2.6, 1.7, 1.7, 1.3)
      louvres(k, 5, 1.6, 1.7, 0.5, 2.62)
      box(2.0, 0.07, 0.08, 1.7, 1.6, 2.62, m.cyan)
      cyl(1.1, 0.8, 1.7, 2.4, 1.0, m.steel, 0.9)
      cyl(1.2, 0.14, 1.7, 2.87, 1.0, m.orange)
      box(1.2, 0.2, 0.2, 2.2, 2.95, 1.0, m.steel)
      return true
    case 'aluminum_plant':
      base(k, 11.6)
      // Potline hall over the back two thirds: graphite lower body, orange upper body, ceramic roof.
      box(9.6, 1.3, 4.6, 0, 0.95, -1.2, m.graphite)
      box(9.6, 1.1, 4.6, 0, 2.15, -1.2, m.orange)
      slab(k, 9.6, 4.6, 0, 2.7, -1.2)
      box(9.0, 0.07, 0.08, 0, 2.4, 1.14, m.cyan)
      // Six pots in front of the hall; the pooled glow lights the hall windows above them while it works.
      for (let n = 0; n < 6; n++) {
        const x = -3.75 + n * 1.5
        box(1.1, 0.8, 1.0, x, 0.7, 2.4, m.steel)
        box(0.8, 0.06, 0.8, x, 1.13, 2.4, m.graphite)
      }
      // Bus bar behind the hall on steel posts, alumina silo in the free front strip.
      box(10.4, 0.22, 0.22, 0, 1.25, -4.2, m.orange)
      for (const x of [-4.5, -1.5, 1.5, 4.5]) box(0.12, 1, 0.12, x, 0.75, -4.2, m.steel)
      cyl(1.6, 2.4, 3.6, 1.5, 4.2, m.steel, 1.4)
      cyl(1.7, 0.2, 3.6, 2.7, 4.2, m.orange)
      return true
    case 'alloy_foundry':
      base(k, 7.6)
      // Furnace hall on the west side, ladle frame in the open east strip as in the classic model.
      box(4.4, 1.3, 5.6, -0.8, 0.95, 0, m.graphite)
      box(4.4, 1.2, 5.6, -0.8, 2.2, 0, m.orange)
      slab(k, 4.4, 5.6, -0.8, 2.8, 0)
      // Steel furnace door; the pooled glow covers it while the foundry works.
      box(2.3, 1.2, 0.08, -0.8, 1.1, 2.84, m.steel)
      box(3.8, 0.07, 0.08, -0.8, 2.5, 2.84, m.cyan)
      cyl(0.6, 2.2, -2.0, 4.2, -1.6, m.graphite)
      cyl(0.76, 0.3, -2.0, 5.3, -1.6, m.orange)
      for (const z of [-2.2, 2.2]) box(0.16, 2.8, 0.16, 3.0, 1.7, z, m.steel)
      box(0.16, 0.16, 4.6, 3.0, 3.0, 0, m.orange)
      cyl(0.8, 1, 2.45, 2.2, 0, m.steel, 0.6).rotation.z = 0.4
      cyl(0.9, 0.14, 2.45, 2.7, 0, m.orange).rotation.z = 0.4
      // Casting mould under the ladle: the east strip stays pickable at aim height.
      box(1.2, 1.1, 1.6, 2.45, 0.85, 0, m.steel)
      return true
    // 0.9.7-G6 settlement: the six settlement buildings in the kit, laid out like the classic models.
    case 'farm':
      base(k, 11.6)
      // Three dark soil beds with green plant rows under open steel greenhouse frames.
      for (const x of [-3.1, 0, 3.1]) {
        box(2.55, 0.32, 8.4, x, 0.46, 0, m.graphite)
        for (let z = -3; z <= 3; z += 1.5) box(1.95, 0.3, 0.62, x, 0.77, z, m.board)
        box(0.1, 0.12, 8.5, x, 1.05, 0, m.orange)
      }
      for (const z of [-4.3, -1.45, 1.45, 4.3]) {
        for (const x of [-4.75, 4.75]) box(0.18, 2.45, 0.18, x, 1.52, z, m.steel)
        box(5.1, 0.12, 0.23, -2.37, 3.22, z, m.steel).rotation.z = 0.28
        box(5.1, 0.12, 0.23, 2.37, 3.22, z, m.steel).rotation.z = -0.28
      }
      box(9.7, 0.18, 0.25, 0, 1.18, -4.55, m.orange)
      // Irrigation pump on the front edge; its sprinkler head turns while the farm works (animated.ts).
      box(1.8, 0.8, 0.6, 0, 0.83, 4.75, m.orange)
      return true
    case 'water_treatment':
      base(k, 7.6)
      // Two concrete clarifiers with water and a centre shaft; the scraper bridges turn while the plant works (animated.ts).
      for (const x of [-1.72, 1.72]) {
        cyl(2.75, 1.2, x, 0.9, 0, m.concrete)
        cyl(2.4, 0.1, x, 1.48, 0, m.cyan)
        cyl(0.17, 0.5, x, 1.7, 0, m.steel)
        box(0.62, 1.18, 0.64, x, 0.9, 2.5, m.orange)
      }
      box(5.7, 0.24, 0.24, 0, 1.13, -2.55, m.steel)
      return true
    case 'food_factory':
      base(k, 7.6)
      box(4.5, 1.2, 5.2, 0.76, 0.9, 0, m.graphite)
      box(4.5, 1.1, 5.2, 0.76, 2.05, 0, m.ceramic)
      slab(k, 4.5, 5.2, 0.76, 2.6, 0)
      box(3.55, 0.5, 0.06, 0.73, 1.9, 2.63, m.glass)
      // Two steel silos with orange caps on the west side.
      for (const z of [-1.55, 1.4]) {
        cyl(1.43, 3.4, -2.42, 2.0, z, m.steel)
        cyl(1.47, 0.42, -2.42, 3.91, z, m.orange, 0.55)
      }
      return true
    case 'housing_module':
      base(k, 7.6)
      // Graphite ground floor, two ceramic upper floors, ceramic roof. The middle-floor windows light up while the
      // module is inhabited (furnace glow pool in animated.ts).
      box(5.8, 1.4, 4.7, 0, 1.0, 0, m.graphite)
      box(5.8, 2.7, 4.7, 0, 3.05, 0, m.ceramic)
      slab(k, 5.8, 4.7, 0, 4.4, 0)
      for (const y of [1.32, 2.55, 3.77]) {
        for (const x of [-1.88, 0, 1.88]) for (const z of [-2.38, 2.38]) box(1.04, 0.61, 0.08, x, y, z, m.glass)
        box(6, 0.13, 0.51, 0, y - 0.46, 2.53, m.steel)
      }
      box(1.15, 2.05, 0.65, 0, 1.28, 2.42, m.orange)
      box(2.25, 0.18, 1.04, 0, 2.38, 2.75, m.orange)
      return true
    case 'supply_hub':
      base(k, 11.6)
      box(9.2, 1.2, 6.4, 0, 0.9, 0, m.graphite)
      box(9.2, 1.2, 6.4, 0, 2.1, 0, m.orange)
      slab(k, 9.2, 6.4, 0, 2.7, 0)
      box(5.6, 1.0, 3.45, 0, 3.5, -0.5, m.ceramic)
      box(5.17, 0.49, 0.14, 0, 3.51, 1.26, m.glass)
      // Three loading doors on the back.
      for (const x of [-4, 0, 4]) {
        box(1.8, 1.55, 0.12, x, 1.17, -3.25, m.steel)
        box(1.84, 0.16, 0.17, x, 2.09, -3.28, m.orange)
      }
      // Stock panels on the front: animated.ts draws the fill marks for food, water and goods in front of them.
      for (const x of [-2.05, 0, 2.05]) box(1.66, 0.6, 0.13, x, 1.64, 3.27, m.steel)
      return true
    case 'consumer_goods_factory':
      base(k, 7.6)
      box(5.4, 1.1, 5.7, 0.3, 0.85, 0, m.graphite)
      box(5.4, 1.1, 5.7, 0.3, 1.95, 0, m.orange)
      slab(k, 5.4, 5.7, 0.3, 2.5, 0)
      for (const x of [-1.72, 0.35, 2.42]) {
        box(1.22, 0.72, 1.31, x, 0.66, -3.2, m.steel)
        box(1.1, 0.6, 0.06, x, 1.95, 2.88, m.glass)
        box(1.4, 0.42, 1.95, x, 3.01, -0.4, m.steel)
      }
      box(0.85, 0.72, 1.1, -2.91, 1.05, -2, m.steel)
      return true
    // 0.9.7-G5 logistics: freight depot and freight station. Roads, tracks and crossings stay flat surfaces as before.
    case 'freight_depot': {
      // Plate without the corner blocks: the truck bay in the front-left quarter must stay clear.
      box(7.6, 0.3, 7.6, 0, 0.15, 0, m.graphite)
      for (const e of [-1, 1]) {
        box(7.6, 0.06, 0.1, 0, 0.33, e * 3.75, m.steel)
        box(0.1, 0.06, 7.6, e * 3.75, 0.33, 0, m.steel)
      }
      // Truck bay: concrete pad with an orange centre line under the crane gantry.
      box(3.4, 0.03, 3.4, -2, 0.315, 2, m.concrete)
      box(0.12, 0.03, 2.2, -2, 0.335, 2, m.orange)
      // Hall over the back half: graphite lower body, orange upper body, ceramic roof, two steel doors.
      box(6.6, 1.3, 3.6, 0, 0.95, -2, m.graphite)
      box(6.6, 1.3, 3.6, 0, 2.25, -2, m.orange)
      slab(k, 6.6, 3.6, 0, 2.9, -2)
      // 0.9.12-E scale check: 2.1 m doors from the plate (were 1.8 m).
      for (const x of [-2, 1.2]) box(1.6, 2.1, 0.06, x, 1.35, -0.17, m.steel)
      // Crane gantry over the truck bay with its hook block.
      // The beam tops out at 3.8 m: at 3.6 m the depot had the same bounding box as the wafer station.
      for (const x of [-3.4, -0.6]) box(0.22, 3.4, 0.22, x, 1.9, 3.4, m.steel)
      box(3.2, 0.25, 0.3, -2, 3.7, 3.4, m.steel)
      box(0.4, 0.5, 0.4, -2, 2.85, 3.4, m.orange)
      // Container stack in the front-right quarter.
      box(2.4, 1, 1.6, 2.3, 0.8, 2.3, m.orange)
      box(2.4, 1, 1.6, 2.3, 1.8, 2.3, m.ceramic)
      box(2.4, 1, 1.2, 2.3, 0.8, 0.6, m.graphite)
      return true
    }
    case 'rail_station':
      // Concrete platform with an orange edge; the siding in the front-left keeps the classic geometry so trains fit.
      box(11.6, 0.3, 11.6, 0, 0.15, 0, m.concrete)
      box(11.6, 0.02, 0.2, 0, 0.31, 5.7, m.orange)
      box(2.4, 0.06, 4.4, -4, 0.33, 3.8, m.graphite)
      for (const z of [2.2, 3, 3.8, 4.6, 5.4]) box(2, 0.05, 0.22, -4, 0.385, z, m.concrete)
      for (const x of [-4.6, -3.4]) box(0.07, 0.05, 4.4, x, 0.44, 3.8, m.steel)
      // Ceramic canopy over the back half on steel posts, two loading gantries with orange hook blocks.
      for (const x of [-5.4, 5.4]) for (const z of [-5.4, -1.2]) box(0.3, 4, 0.3, x, 2.3, z, m.steel)
      box(11.6, 0.25, 5, 0, 4.42, -3.3, m.ceramic)
      for (const x of [-4, 4]) {
        for (const z of [-2.6, 0.8]) box(0.22, 3.4, 0.22, x, 2, z, m.steel)
        box(0.3, 0.3, 3.6, x, 3.7, -0.9, m.steel)
        box(0.7, 0.5, 0.7, x, 3.1, -0.9, m.orange)
      }
      // Office in the back-right corner, container stacks on the front.
      box(2.8, 1.2, 2.6, 3.6, 0.9, -4.4, m.graphite)
      box(2.8, 1.2, 2.6, 3.6, 2.1, -4.4, m.orange)
      box(2.2, 1, 2.4, 0.6, 0.8, 2.8, m.orange)
      box(2.2, 1, 2.4, 0.6, 1.8, 2.8, m.graphite)
      box(2.2, 1, 2.4, 3, 0.8, 2.8, m.ceramic)
      return true
    // 0.9.7-G4 energy: the six energy buildings that the concept style still drew classic.
    case 'battery_factory':
      base(k, 7.6)
      // Clean hall over the back half: graphite lower body, ceramic upper body, glass band on the front.
      box(7.0, 1.3, 4.4, 0, 0.95, -1.4, m.graphite)
      box(7.0, 1.0, 4.4, 0, 2.1, -1.4, m.ceramic)
      slab(k, 7.0, 4.4, 0, 2.6, -1.4)
      box(5.6, 0.5, 0.06, 0, 2.1, 0.83, m.glass)
      // Open rack of orange cell modules in front of the hall; it fills the aim height.
      for (const y of [0.6, 1.1, 1.6]) box(5.0, 0.07, 1.0, 0, y, 2.2, m.steel)
      for (const y of [0.6, 1.1]) for (const x of [-1.6, 0, 1.6]) box(0.9, 0.36, 0.6, x, y + 0.22, 2.2, m.orange)
      for (const x of [-2.5, 2.5]) for (const z of [1.75, 2.65]) box(0.1, 1.7, 0.1, x, 1.15, z, m.steel)
      return true
    case 'storage_bank':
      base(k, 7.6)
      // Two rows of graphite cabinets with orange caps under a ceramic canopy, transformer on the east side.
      for (const x of [-2, -0.55, 0.9])
        for (const z of [-1.7, 1.1]) {
          box(1.3, 2.0, 2, x, 1.3, z, m.graphite)
          box(1.32, 0.12, 2.02, x, 2.36, z, m.orange)
        }
      box(5.4, 0.15, 5.4, -0.2, 2.6, -0.3, m.ceramic)
      box(1.3, 1.3, 5, 2.4, 0.95, 0, m.steel)
      box(1.4, 0.1, 5.1, 2.4, 1.65, 0, m.orange)
      // Charge panel on the middle front cabinet: animated.ts lights its four segments (bankSegmentX/Y/Z in factory.ts).
      box(1, 0.24, 0.02, -0.55, 1.75, 2.11, m.rubber)
      for (const x of [-0.85, -0.65, -0.45, -0.25]) box(0.14, 0.09, 0.02, x, 1.75, 2.14, m.steel)
      return true
    case 'fuel_plant':
      base(k, 11.6)
      box(9.4, 1.4, 8.0, 0, 1.0, -0.4, m.graphite)
      box(9.4, 1.4, 8.0, 0, 2.4, -0.4, m.ceramic)
      slab(k, 9.4, 8.0, 0, 3.1, -0.4)
      box(6.6, 0.6, 0.06, 0, 2.4, 3.63, m.glass)
      // Three loading docks on the front, a stack on the back right.
      for (const x of [-3, 0, 3]) {
        box(2.2, 1.2, 0.4, x, 0.95, 3.8, m.steel)
        box(1.6, 0.12, 0.08, x, 1.4, 4.04, m.orange)
      }
      cyl(0.7, 2.5, 3.8, 4.6, -2.8, m.steel)
      cyl(0.86, 0.2, 3.8, 5.7, -2.8, m.orange)
      return true
    case 'reactor':
      base(k, 11.6)
      // Ceramic containment with a steel dome and an orange cap, turbine hall on the east, vent stack on the back left.
      cyl(6.4, 4.1, -1.5, 2.35, -0.5, m.ceramic)
      cyl(6.5, 0.3, -1.5, 4.55, -0.5, m.steel, 5.3)
      cyl(2.6, 1.1, -1.5, 5.25, -0.5, m.orange, 1.6)
      box(3.1, 1.3, 7.8, 3.2, 0.95, 0, m.graphite)
      box(3.1, 1.3, 7.8, 3.2, 2.25, 0, m.orange)
      slab(k, 3.1, 7.8, 3.2, 2.9, 0)
      box(2.6, 0.07, 0.08, 3.2, 2.0, 3.94, m.cyan)
      cyl(0.4, 5.0, -4.6, 2.8, -4.0, m.steel)
      cyl(0.56, 0.2, -4.6, 5.2, -4.0, m.orange)
      return true
    case 'cooling_station':
      base(k, 7.6)
      // Ceramic cooling tower on a graphite basin; the fan in its mouth turns while the station works (animated.ts).
      cyl(4.9, 0.3, 0, 0.45, 0, m.graphite)
      cyl(4.5, 4.7, 0, 2.65, 0, m.ceramic, 3.2)
      cyl(3.45, 0.24, 0, 5.1, 0, m.orange)
      for (const x of [-2.3, 2.3]) box(0.2, 2.1, 0.2, x, 1.35, 2.3, m.steel)
      box(4.8, 0.18, 0.2, 0, 2.45, 2.3, m.orange)
      return true
    case 'spent_fuel_store':
      base(k, 7.6)
      // Concrete store under a ceramic roof; three graphite doors with orange lintels. The fill marks (animated.ts) sit above the middle door.
      box(6.2, 2.6, 5.8, 0, 1.55, 0, m.concrete)
      slab(k, 6.2, 5.8, 0, 2.85, 0)
      for (const x of [-2, 0, 2]) {
        // 0.9.12-E scale check: doors stand on the plate, 2.0 m high, lintel above them (were 1.7 m from 0.5 m).
        box(1.5, 2.0, 0.12, x, 1.3, 2.96, m.graphite)
        box(1.5, 0.15, 0.16, x, 2.45, 3.05, m.orange)
      }
      return true
    case 'assembler':
      base(k, 7.6)
      box(7.0, 0.3, 7.0, 0, 0.45, 0, m.graphite)
      // Portal: orange end posts at the front and a front beam, graphite posts behind, louvred back wall, ceramic roof over the back half.
      for (const x of [-3.0, 3.0]) {
        box(0.45, 2.8, 0.45, x, 2.0, 2.4, m.orange)
        box(0.35, 0.35, 5.0, x, 3.4, -0.1, m.orange)
      }
      box(6.4, 0.4, 0.5, 0, 3.4, 2.4, m.orange)
      for (const x of [-3.0, 3.0]) box(0.3, 2.8, 0.3, x, 2.0, -2.6, m.graphite)
      box(5.6, 1.7, 0.06, 0, 1.55, -2.95, m.graphite)
      louvres(k, 14, 5.6, 0, 0.7, -2.85)
      slab(k, 6.0, 3.0, 0, 3.4, -1.1)
      for (const x of [-1.6, 1.6]) arm(k, x, 0.6, 0.6, 1.8)
      box(0.8, 0.06, 0.8, -2.4, 0.63, 1.5, m.ceramic)
      box(0.8, 0.06, 0.8, 2.4, 0.63, 1.5, m.ceramic)
      box(0.8, 0.06, 0.8, 0, 0.63, -0.4, m.ceramic)
      return true
    case 'research_lab':
      base(k, 3.7)
      box(3.2, 0.5, 3.2, 0, 0.55, 0, m.graphite)
      box(3.2, 1.4, 3.2, 0, 1.5, 0, m.ceramic)
      box(2.8, 0.8, 0.08, 0, 1.6, 1.62, m.petrol)
      box(2.8, 0.06, 0.09, 0, 1.12, 1.63, m.cyan)
      box(0.1, 0.8, 0.1, 0, 1.6, 1.66, m.steel)
      slab(k, 3.2, 3.2, 0, 2.2, 0)
      box(1.2, 0.5, 1.0, 0.6, 2.75, -0.5, m.orange)
      cyl(0.1, 2.2, -0.9, 3.6, 0.6, m.steel)
      cyl(0.34, 0.34, -0.9, 4.87, 0.6, m.cyan)
      return true
    case 'coal_generator':
      base(k, 3.7)
      // Boiler house at the back with orange band and ceramic roof; the turbine drum and coal hopper on the front.
      box(3.0, 1.0, 2.0, 0, 0.8, -1.0, m.graphite)
      box(3.0, 0.6, 2.0, 0, 1.6, -1.0, m.orange)
      slab(k, 3.0, 2.0, 0, 1.9, -1.0)
      cyl(0.5, 2.8, -0.9, 3.6, -1.3, m.graphite)
      for (const y of [3.0, 4.4]) cyl(0.62, 0.2, -0.9, y, -1.3, m.orange)
      cyl(0.72, 0.3, -0.9, 5.15, -1.3, m.orange)
      box(1.0, 0.4, 1.8, 0, 0.5, 0.95, m.steel)
      cyl(1.5, 1.8, 0, 1.25, 0.95, m.graphite).rotation.x = Math.PI / 2
      cyl(1.56, 0.16, 0, 1.25, 0.95, m.orange).rotation.x = Math.PI / 2
      cyl(1.0, 0.12, 0, 1.25, 1.9, m.petrol).rotation.x = Math.PI / 2
      box(1.0, 1.0, 1.0, -1.25, 0.8, 1.2, m.orange)
      box(0.6, 0.5, 0.06, -1.25, 0.6, 1.73, m.graphite)
      return true
    case 'power_pole':
      base(k, 3.7)
      box(1.0, 0.8, 1.0, 0, 0.7, 0, m.orange)
      // Two tapered legs that lean together; the cross arm top (6.05 m) and the middle insulator carry the line at 6.3 m.
      for (const x of [-0.45, 0.45]) cyl(0.26, 5.0, x, 3.6, 0, m.steel, 0.14).rotation.z = Math.sign(x) * 0.1
      box(2.4, 0.2, 0.22, 0, 5.95, 0, m.orange)
      for (const x of [-1.0, 0, 1.0]) {
        cyl(0.34, 0.16, x, 6.13, 0, m.ceramic)
        cyl(0.22, 0.16, x, 6.29, 0, m.ceramic)
      }
      box(0.3, 0.14, 0.06, 0, 0.9, 0.53, m.cyan)
      return true
    case 'water_pump':
      base(k, 3.7)
      // Graphite housing with an orange band and a ceramic roof; the cyan water disc sits on the roof.
      box(2.2, 0.7, 1.8, 0, 1.07, -0.1, m.graphite)
      box(2.3, 0.2, 1.9, 0, 1.52, -0.1, m.orange)
      slab(k, 2.2, 1.8, 0, 1.62, -0.1)
      cyl(1.4, 0.14, 0, 2.0, -0.1, m.cyan)
      // Steel volute on the front-left, its rim facing front; the suction pipe drops from it to a foot ring on the pad.
      cyl(1.2, 0.6, -1.3, 1.1, 1.0, m.steel).rotation.x = Math.PI / 2
      cyl(1.3, 0.12, -1.3, 1.1, 1.32, m.orange).rotation.x = Math.PI / 2
      cyl(0.36, 0.5, -1.3, 0.47, 1.0, m.steel)
      cyl(0.6, 0.1, -1.3, 0.77, 1.0, m.orange)
      return true
    case 'oil_pump':
      base(k, 3.7)
      box(2.4, 0.8, 2.0, 0, 1.12, -0.2, m.graphite)
      box(2.5, 0.2, 2.1, 0, 1.62, -0.2, m.orange)
      slab(k, 2.4, 2.0, 0, 1.72, -0.2)
      // Pump jack: two steel legs meet at an apex over the roof; the orange walking beam spans them.
      box(0.14, 1.5, 0.14, -0.4, 2.61, -0.2, m.steel).rotation.z = -0.6
      box(0.14, 1.5, 0.14, 0.4, 2.61, -0.2, m.steel).rotation.z = 0.6
      // The orange walking beam across the apex is pooled in animated.ts and rocks while the pump works (0.9.7-G2).
      // Large orange flywheel on the front-left with a steel hub.
      cyl(1.2, 0.5, -1.25, 1.25, 1.1, m.orange).rotation.x = Math.PI / 2
      cyl(0.4, 0.6, -1.25, 1.25, 1.1, m.steel).rotation.x = Math.PI / 2
      cyl(1.0, 0.14, -1.25, 0.2, 1.0, m.steel)
      return true
    case 'refinery':
      base(k, 11.6)
      // Low process block: graphite body, orange band, ceramic roof and a cyan strip on the front.
      box(9.0, 0.8, 6.0, 0, 1.12, -0.4, m.graphite)
      box(9.0, 0.8, 6.0, 0, 1.92, -0.4, m.ceramic)
      box(9.2, 0.22, 6.2, 0, 2.43, -0.4, m.orange)
      slab(k, 9.0, 6.0, 0, 2.6, -0.4)
      box(8.4, 0.07, 0.07, 0, 1.4, 2.66, m.cyan)
      // Three steel distillation towers of different heights, with orange rings and cyan light strips.
      for (const [x, z, r, top] of [
        [-2.8, -1.4, 1.0, 8.0],
        [0.4, -1.4, 1.1, 10.0],
        [3.2, -1.4, 0.9, 6.5],
      ]) {
        cyl(2 * r, top - 2.9, x, (top + 2.9) / 2, z, m.steel)
        for (let y = 4.2; y < top - 0.5; y += 2.2) cyl(2 * r + 0.2, 0.2, x, y, z, m.orange)
        box(0.1, top - 4.2, 0.1, x, (top + 3.6) / 2, z + r + 0.02, m.cyan)
      }
      // Flare pipe on the tallest tower; the pooled flame burns on it while the refinery works (0.9.7-G2).
      cyl(0.24, 1.0, 0.4, 10.5, -1.4, m.steel)
      // Steel pipe bridge between the two left towers.
      cyl(0.4, 3.2, -1.2, 7.0, -1.4, m.steel).rotation.z = Math.PI / 2
      // Two dark round storage drums at the front corners, clear of the front port stubs.
      for (const x of [-4.2, 4.2]) {
        cyl(2.4, 2.2, x, 1.82, 2.2, m.graphite)
        for (const y of [1.0, 2.6]) cyl(2.5, 0.15, x, y, 2.2, m.orange)
      }
      return true
    case 'polymer_plant':
      base(k, 11.6)
      // Two halls side by side: graphite lower bodies, orange bands, light ceramic upper bodies and roofs, louvres on the flanks.
      for (const x of [-2.7, 2.7]) {
        box(4.6, 1.2, 6.2, x, 1.32, -0.5, m.graphite)
        box(4.8, 0.2, 6.4, x, 2.0, -0.5, m.orange)
        box(4.6, 0.8, 6.2, x, 2.6, -0.5, m.ceramic)
        slab(k, 4.6, 6.2, x, 3.0, -0.5)
      }
      louvres(k, 5, 4.0, 5.02, 0.9, -0.5, true)
      louvres(k, 5, 4.0, -5.02, 0.9, -0.5, true)
      // Three short steel silos with orange rings on the roofs.
      for (const [x, z] of [
        [-3.6, -1.5],
        [-1.5, -1.5],
        [3.4, -1.5],
      ]) {
        cyl(1.4, 1.6, x, 4.1, z, m.steel, 1.2)
        for (const y of [3.7, 4.5]) cyl(1.5, 0.18, x, y, z, m.orange)
      }
      // Horizontal steel extruder at the front with an orange feed hopper.
      cyl(1.1, 6.0, 0, 1.2, 3.3, m.steel).rotation.z = Math.PI / 2
      cyl(1.3, 0.25, -2.4, 1.2, 3.3, m.orange).rotation.z = Math.PI / 2
      box(1.0, 1.0, 0.9, -2.4, 2.25, 3.3, m.orange)
      return true
    case 'chemical_plant':
      base(k, 11.6)
      // Two steel reaction vessels with domed caps, orange rings and cyan sight strips, joined by a pipe over the top.
      for (const x of [-2.4, 2.4]) {
        cyl(2.6, 4.2, x, 2.82, -0.6, m.steel)
        cyl(2.6, 0.8, x, 5.32, -0.6, m.steel, 1.2)
        for (const y of [2.0, 3.6]) cyl(2.7, 0.2, x, y, -0.6, m.orange)
        box(0.1, 2.2, 0.1, x, 3.0, 0.74, m.cyan)
      }
      cyl(0.4, 4.8, 0, 5.95, -0.6, m.steel).rotation.z = Math.PI / 2
      // Small graphite tank between the vessels (petrol until 0.9.7-G2: five materials); its stirrer is pooled in animated.ts.
      cyl(1.8, 2.0, 0, 1.72, 1.0, m.graphite)
      cyl(1.8, 0.4, 0, 2.92, 1.0, m.graphite, 1.0)
      // Low ceramic-roofed hall at the back, kept between the back-left port stub and the back-right corner.
      box(6.0, 1.0, 2.4, 0, 1.22, -3.9, m.graphite)
      box(6.0, 0.7, 2.4, 0, 2.2, -3.9, m.ceramic)
      slab(k, 6.0, 2.4, 0, 2.55, -3.9)
      louvres(k, 5, 4.2, 0, 0.8, -5.15)
      // Orange safety rails on the right and front-right edges, clear of the port stubs.
      // 0.9.12-E scale check: top rail 1.1 m and knee rail 0.55 m above the plate (was 0.69 m, no knee rail).
      for (const y of [1.4, 0.85]) {
        box(0.07, 0.07, 6.0, 5.3, y, -0.5, m.orange)
        box(4.0, 0.07, 0.07, 3.0, y, 5.3, m.orange)
      }
      for (const z of [-3.5, -0.5, 2.5]) box(0.07, 1.1, 0.07, 5.3, 0.85, z, m.orange)
      for (const x of [1.0, 5.0]) box(0.07, 1.1, 0.07, x, 0.85, 5.3, m.orange)
      return true
    case 'polymer_depot':
      base(k, 3.7)
      // Shed: graphite lower body, light ceramic upper body and roof, cyan strip on the right flank.
      box(3.0, 1.2, 1.9, 0, 1.32, -0.75, m.graphite)
      box(3.0, 0.98, 1.9, 0, 2.41, -0.75, m.ceramic)
      slab(k, 3.0, 1.9, 0, 2.9, -0.75)
      box(0.07, 0.07, 1.7, 1.52, 2.2, -0.75, m.cyan)
      // Open front bay with an orange frame, a steel floor and stacked white containers with cyan marks.
      box(2.6, 0.1, 1.0, 0, 0.77, 0.7, m.steel)
      for (const [x, y] of [
        [-0.55, 1.2],
        [0.55, 1.2],
        [0, 2.0],
      ]) {
        box(0.95, 0.75, 0.8, x, y, 0.7, m.ceramic)
        box(0.5, 0.12, 0.02, x, y, 1.11, m.cyan)
      }
      box(2.4, 0.2, 0.2, 0, 2.55, 1.2, m.orange)
      for (const x of [-1.2, 1.2]) box(0.18, 1.8, 0.18, x, 1.62, 1.2, m.orange)
      return true
    case 'fuel_storage':
      base(k, 3.7)
      // Large dark graphite tank with a domed top, two orange bands, a cyan level gauge and a valve wheel at the base.
      cyl(3.2, 2.8, 0, 2.12, 0, m.graphite)
      cyl(3.2, 0.5, 0, 3.77, 0, m.graphite, 2.4)
      cyl(2.4, 0.4, 0, 4.22, 0, m.graphite, 1.2)
      for (const y of [1.3, 3.0]) cyl(3.3, 0.16, 0, y, 0, m.orange)
      box(0.12, 2.3, 0.12, 1.46, 2.0, 0.91, m.cyan)
      cyl(0.7, 0.16, -1.1, 1.0, 1.25, m.orange).rotation.x = Math.PI / 2
      return true
    // 0.9.7-B (D-72): the moving parts (miner housing and drill, smelter glow plate, press ram, flywheel) are pooled in animated.ts.
    case 'miner':
      base(k, 3.7)
      for (const x of [-1.2, 1.2]) for (const z of [-1.2, 1.2]) box(0.14, 3.2, 0.14, x, 2.2, z, m.steel)
      for (const z of [-1.2, 1.2]) box(2.5, 0.12, 0.12, 0, 3.7, z, m.steel)
      for (const x of [-1.2, 1.2]) box(0.12, 0.12, 2.5, x, 3.7, 0, m.steel)
      // Drill head collar around the pooled drill string, so the centre of the tower stays pickable.
      box(1.0, 0.8, 1.0, 0, 1.1, 0, m.graphite)
      box(0.9, 0.3, 1.0, 0, 0.9, 1.2, m.rubber)
      box(0.7, 0.06, 0.06, 0, 0.9, 1.72, m.cyan)
      return true
    case 'smelter':
      base(k, 3.7)
      box(2.6, 0.5, 2.6, 0, 0.55, 0, m.graphite)
      cyl(2.4, 1.9, 0, 1.75, 0, m.ceramic)
      cyl(2.5, 0.25, 0, 2.0, 0, m.orange)
      box(0.9, 0.7, 0.12, 0, 1.3, 1.22, m.graphite)
      cyl(0.9, 0.2, 0, 2.8, 0, m.orange)
      cyl(0.7, 1.4, 0, 3.4, 0, m.steel)
      return true
    case 'constructor':
      base(k, 3.7)
      // Four narrow posts: the press frame and ram stay visible from the sides.
      for (const x of [-1.0, 1.0]) for (const z of [-0.9, 0.9]) box(0.4, 2.4, 0.6, x, 1.9, z, m.graphite)
      // Side rails at aim height: E from the flank reaches the press at the old slab distance.
      for (const x of [-1.0, 1.0]) box(0.3, 0.5, 1.2, x, 1.2, 0, m.graphite)
      // Back panel between the posts: the centre of the press must stay pickable.
      box(1.8, 2.4, 0.12, 0, 1.9, -1.1, m.graphite)
      box(2.4, 0.5, 2.4, 0, 3.1, 0, m.orange)
      box(1.6, 0.15, 1.0, 0, 0.9, 0.4, m.graphite)
      // Die block under the ram; it holds the centre at 1.2 m, so the press stays pickable through the open sides.
      box(0.6, 0.35, 0.8, 0, 1.15, 0.3, m.steel)
      box(1.5, 0.8, 0.04, 0, 1.6, 1.2, m.glass)
      box(0.7, 1.0, 0.7, 1.4, 1.3, -0.8, m.orange)
      return true
    case 'storage':
      base(k, 3.7)
      box(3.2, 2.2, 0.3, 0, 1.82, -1.45, m.petrol)
      // Closed sides, open front: the hall stays pickable from the flanks.
      for (const x of [-1.55, 1.55]) box(0.1, 2.2, 2.9, x, 1.82, 0, m.petrol)
      for (const x of [-1.45, 1.45]) box(0.14, 2.4, 0.14, x, 1.92, 1.45, m.steel)
      slab(k, 3.2, 3.2, 0, 2.92, 0)
      box(1.0, 0.7, 0.8, -0.7, 0.65, 0.4, m.ceramic)
      box(1.0, 0.7, 0.8, 0.7, 0.65, 0.4, m.orange)
      box(1.0, 0.6, 0.8, -0.7, 1.3, 0.4, m.orange)
      box(1.0, 0.6, 0.8, 0.7, 1.3, 0.4, m.ceramic)
      return true
    case 'generator':
      genset(k, variant === 'Bio')
      return true
    case 'belt':
    case 'belt_mk2':
      belt(k, kind === 'belt_mk2')
      return true
    case 'curve':
    case 'curve_mk2':
      curve(k, kind === 'curve_mk2', left)
      return true
    case 'splitter':
    case 'merger':
      junction(k, kind === 'merger')
      return true
    case 'buffer':
      buffer(k)
      return true
    case 'pipe':
    case 'pipe_curve':
    case 'pipe_tee':
      pipeBody(k, fluidPortsOf(kind, left).map((port) => port.side))
      return true
    case 'valve':
      pipeBody(k, fluidPortsOf(kind, left).map((port) => port.side))
      cyl(1.5, 1.0, 0, 0.9, 0, m.orange)
      cyl(0.28, 0.55, 0, 1.67, 0, m.steel)
      cyl(1.3, 0.14, 0, 2.1, 0, m.graphite)
      box(1.3, 0.1, 0.14, 0, 2.22, 0, m.orange, Math.PI / 4)
      box(1.3, 0.1, 0.14, 0, 2.22, 0, m.orange, -Math.PI / 4)
      return true
    case 'tank': {
      // Vertical vessel on the plate; the cyan gauge housing sits on the wall where the level bar of animated.ts is drawn.
      base(k, 3.7)
      cyl(3.1, 2.8, 0, 1.7, 0, m.steel)
      cyl(3.1, 0.5, 0, 3.35, 0, m.steel, 1.8)
      cyl(1.8, 0.3, 0, 3.75, 0, m.steel, 0.6)
      cyl(0.24, 0.2, 0, 4.0, 0, m.cyan)
      cyl(3.16, 0.14, 0, 1.1, 0, m.orange)
      cyl(3.16, 0.14, 0, 2.6, 0, m.orange)
      const a = Math.atan2(1.46, 0.91)
      box(0.36, 1.8, 0.1, 1.52 * Math.sin(a), 1.9, 1.52 * Math.cos(a), m.ceramic, a)
      cyl(0.7, 0.4, -1.6, 0.7, 0, m.orange).rotation.z = Math.PI / 2
      return true
    }
    default:
      return false
  }
}

// Status lamp per concept kind: one column on the roof (or cabinet top) at the given footprint-local point.
// Concept roofs cover one half of the footprint, so a mirrored second lamp would float; one lamp per building.
export const conceptLampSpot = new Map<Kind, { x: number; y: number; z: number }>([
  ['silicon_furnace', { x: -2.95, y: 4.8, z: -2.95 }],
  ['wafer_station', { x: -3.0, y: 3.6, z: -3.1 }],
  ['semiconductor_fab', { x: -3.0, y: 3.2, z: -3.0 }],
  ['pcb_line', { x: -3.2, y: 3.0, z: -3.1 }],
  ['electronics_assembler', { x: -3.0, y: 3.2, z: -3.0 }],
  ['signal_sensor', { x: 1.1, y: 0.8, z: 1.0 }],
  ['signal_controller', { x: -0.7, y: 3.1, z: -0.5 }],
  ['coke_oven', { x: 1.1, y: 2.7, z: -1.1 }],
  ['steelworks', { x: -3.2, y: 4.0, z: -3.2 }],
  ['assembler', { x: 2.6, y: 3.7, z: -2.4 }],
  ['research_lab', { x: -1.2, y: 2.5, z: -1.2 }],
  ['coal_generator', { x: 1.1, y: 2.2, z: -1.5 }],
  ['power_pole', { x: 0.7, y: 1.1, z: 0.7 }],
  ['water_pump', { x: 0.9, y: 1.92, z: -0.6 }],
  ['oil_pump', { x: 1.0, y: 2.02, z: -0.7 }],
  ['refinery', { x: -4.2, y: 2.9, z: -2.6 }],
  ['polymer_plant', { x: 4.2, y: 3.3, z: -3.1 }],
  ['chemical_plant', { x: 2.6, y: 2.85, z: -4.6 }],
  ['polymer_depot', { x: 1.2, y: 3.2, z: -1.2 }],
  ['fuel_storage', { x: 0, y: 4.42, z: 0 }],
  ['valve', { x: 1.35, y: 0.72, z: 1.35 }],
  // 0.9.7-B (D-72): on the top of each referenced machine, on a corner clear of the moving parts.
  ['miner', { x: -1.2, y: 3.8, z: -1.2 }],
  ['smelter', { x: -0.7, y: 2.7, z: -0.7 }],
  ['constructor', { x: -0.8, y: 3.35, z: -0.8 }],
  ['storage', { x: -1.2, y: 3.22, z: -1.2 }],
  ['generator', { x: -1.1, y: 1.9, z: -0.9 }],
  // 0.9.7 heavy industry: on the roof corner, clear of stack and silo.
  ['aluminum_plant', { x: -4.4, y: 3.0, z: -3.2 }],
  ['alloy_foundry', { x: -2.6, y: 3.1, z: -2.4 }],
  // 0.9.7-G4 energy.
  ['battery_factory', { x: -3.0, y: 2.9, z: -3.2 }],
  ['storage_bank', { x: 2.4, y: 1.7, z: -2.0 }],
  ['fuel_plant', { x: -4.2, y: 3.4, z: -4.0 }],
  ['reactor', { x: 3.2, y: 3.2, z: -3.4 }],
  ['cooling_station', { x: 2.3, y: 2.54, z: 2.3 }],
  ['spent_fuel_store', { x: -2.6, y: 3.15, z: -2.4 }],
  // 0.9.7-G5 logistics.
  ['freight_depot', { x: 3.0, y: 3.2, z: -3.4 }],
  ['rail_station', { x: 5.0, y: 4.55, z: -5.0 }],
  // 0.9.7-G6 settlement.
  ['farm', { x: 0.6, y: 1.23, z: 4.75 }],
  ['water_treatment', { x: 1.72, y: 1.49, z: 2.5 }],
  ['food_factory', { x: 2.6, y: 2.9, z: -2.2 }],
  ['housing_module', { x: -2.4, y: 4.7, z: -1.9 }],
  ['supply_hub', { x: 4.2, y: 3.0, z: -2.8 }],
  ['consumer_goods_factory', { x: -2.2, y: 2.8, z: 2.2 }],
])

// Drive bar height per concept kind, following the new geometry.
export const conceptArmHeight = new Map<Kind, number>([
  ['silicon_furnace', 2.4],
  ['wafer_station', 1.2],
  ['semiconductor_fab', 2.4],
  ['pcb_line', 1.4],
  ['electronics_assembler', 1.6],
  ['signal_sensor', 2.6],
  ['signal_controller', 2.0],
  ['coke_oven', 1.6],
  ['steelworks', 2.0],
  ['assembler', 2.0],
  ['research_lab', 1.4],
  ['coal_generator', 1.3],
  ['power_pole', 1.6],
  ['water_pump', 1.9],
  ['oil_pump', 3.2],
  ['refinery', 3.2],
  ['polymer_plant', 3.6],
  ['chemical_plant', 2.4],
  ['polymer_depot', 2.0],
  ['fuel_storage', 2.0],
  // A valve never draws a drive bar; the entry keeps both tables on the same kinds.
  ['valve', 1.0],
  ['miner', 3.9],
  ['smelter', 4.1],
  ['constructor', 3.35],
  ['storage', 3.2],
  ['generator', 2.9],
  // The footprint centre lies under the hall roof: the drive bar runs on top of it.
  ['aluminum_plant', 3.2],
  ['alloy_foundry', 3.3],
  ['battery_factory', 3.0],
  ['storage_bank', 1.6],
  ['fuel_plant', 3.5],
  ['reactor', 3.3],
  ['cooling_station', 2.0],
  ['spent_fuel_store', 3.2],
  ['freight_depot', 3.3],
  ['rail_station', 4.0],
  ['farm', 1.6],
  ['water_treatment', 1.6],
  ['food_factory', 3.0],
  ['housing_module', 2.0],
  ['supply_hub', 3.2],
  ['consumer_goods_factory', 2.9],
])
