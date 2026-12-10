import { SessionWorld } from '../simulation/objectives'
import { directions, type Building } from '../simulation/world'
import { ore, buildable } from '../core/terrain'
import type { Kind, Recipe } from '../data/catalog'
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
      slots: kind === 'belt' || kind === 'curve' ? ['iron_ore', null] : [],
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
      const path = Array.from({ length: 2 * width }, (_, i) =>
        i < width ? [x + i, z] : [x + 2 * width - 1 - i, z + 1],
      )
      path.forEach(([a, b], i) => {
        const prev = path[(i + path.length - 1) % path.length],
          next = path[(i + 1) % path.length]
        const dir = directions.findIndex(([dx, dz]) => prev[0] + dx === a && prev[1] + dz === b)
        const out = directions.findIndex(([dx, dz]) => a + dx === next[0] && b + dz === next[1])
        unit(dir === out ? 'belt' : 'curve', a, b, dir, out === (dir + 3) % 4)
      })
      rest -= 2 * width
    }
  if (rest) throw Error('Benchmark-Geometrie unvollständig')
  for (let z = 12; z <= 56 && w.buildings.size < count; z++)
    for (let x = 10; x <= 55 && w.buildings.size < count; x++) if (free(x, z)) unit('storage', x, z)
  for (let i = 0; i < 200; i++) w.step()
  return w
}
