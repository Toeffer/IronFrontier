import { SessionWorld } from '../simulation/objectives'
import { directions, slotCount, type Building } from '../simulation/world'
import { ore, buildable } from '../core/terrain'
import { catalog, type Kind, type Recipe } from '../data/catalog'
export function benchmarkWorld(count: 300 | 1000) {
  const w = new SessionWorld()
  function unit(
    kind: Kind,
    x: number,
    z: number,
    rotation = 0,
    left = false,
    recipe: Recipe | null = null,
  ) {
    const b: Building = {
      id: w.nextId++,
      kind,
      x,
      z,
      rotation,
      left,
      recipe,
      input: {},
      output: {},
      job: null,
      cursor: 0,
      slots: slotCount(kind) === 2 ? ['iron_ore', null] : [],
    }
    w.index(b)
    return b
  }
  unit('generator', 31, 34)
  for (const x of [24, 38]) {
    unit('miner', x, 31)
    unit('belt', x, 32).slots = [null, null]
    unit('smelter', x, 33, 0, false, x === 24 ? 'smelt_iron' : 'smelt_copper')
    unit('belt', x, 34).slots = [null, null]
    unit('constructor', x, 35, 0, false, x === 24 ? 'make_plate' : 'make_wire')
    unit('belt', x, 36).slots = [null, null]
    unit('storage', x, 37)
  }
  let rest = (count === 300 ? 220 : 800) - 6
  const free = (x: number, z: number) => buildable(x, z) && !ore(x, z) && !w.at(x, z)
  // V0.3 block in view of the benchmark camera; placed before the loops so they route around it.
  const block = (kind: Kind, x: number, z: number, recipe: Recipe | null = null) => {
    const size = catalog[kind].size
    for (let dz = 0; dz < size; dz++)
      for (let dx = 0; dx < size; dx++)
        if (!free(x + dx, z + dz)) throw Error('Benchmark-V0.3-Block belegt')
    return unit(kind, x, z, 0, false, recipe)
  }
  // Each power line joins a pole with one consumer or coal generator (D-24).
  const link = (a: Building, b: Building) => {
    if (w.linkable(a.id, b.id) !== 'ok') throw Error('Benchmark-Leitung ungültig')
    w.lines.push([Math.min(a.id, b.id), Math.max(a.id, b.id)])
  }
  const steel = [
    block('steelworks', 26, 24, 'make_steel'),
    block('steelworks', 28, 24, 'make_steel'),
  ]
  const assemblers = [
    block('assembler', 30, 24, 'make_coil'),
    block('assembler', 32, 24, 'make_coil'),
    block('assembler', 26, 27, 'make_coil'),
    block('assembler', 28, 27, 'make_coil'),
  ]
  const coke = block('coke_oven', 30, 27, 'make_coke')
  const lab = block('research_lab', 31, 27)
  const pole = block('power_pole', 30, 26)
  const coal = [block('coal_generator', 28, 26), block('coal_generator', 33, 26)]
  // Input buffers stay within limits.buffer (20) and limits.fuel (30).
  for (const s of steel) Object.assign(s.input, { iron_ingot: 20, coke: 10 })
  for (const a of assemblers) Object.assign(a.input, { copper_wire: 20, iron_rod: 10 })
  coke.input.coal = 20
  for (const g of coal) g.input.coal = 30
  for (const b of [...steel, ...assemblers, coke, lab, ...coal]) link(pole, b)
  let loops = 0
  for (let z = 18; z < 55 && rest; z += 2)
    for (let x = 10; x < 56 && rest; x++) {
      const width = Math.min(20, rest / 2)
      if (
        x + width > 57 ||
        !Array.from({ length: width }, (_, i) => free(x + i, z) && free(x + i, z + 1)).every(
          Boolean,
        )
      )
        continue
      // Every second loop is Mk2 (kinds belt_mk2 and curve_mk2 with the same slots).
      const [belt, curve]: Kind[] =
        loops++ % 2 ? ['belt_mk2', 'curve_mk2'] : ['belt', 'curve']
      const path = Array.from({ length: 2 * width }, (_, i) =>
        i < width ? [x + i, z] : [x + 2 * width - 1 - i, z + 1],
      )
      path.forEach(([a, b], i) => {
        const prev = path[(i + path.length - 1) % path.length],
          next = path[(i + 1) % path.length]
        const dir = directions.findIndex(([dx, dz]) => prev[0] + dx === a && prev[1] + dz === b)
        const out = directions.findIndex(([dx, dz]) => a + dx === next[0] && b + dz === next[1])
        unit(dir === out ? belt : curve, a, b, dir, out === (dir + 3) % 4)
      })
      rest -= 2 * width
    }
  if (rest) throw Error('Benchmark-Geometrie unvollständig')
  for (let z = 12; z <= 56 && w.buildings.size < count; z++)
    for (let x = 10; x <= 55 && w.buildings.size < count; x++) if (free(x, z)) unit('storage', x, z)
  for (let i = 0; i < 200; i++) w.step()
  return w
}
