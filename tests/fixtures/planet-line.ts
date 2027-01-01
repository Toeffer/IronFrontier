import { depositCells, deposits, ground, stationCell } from '../../src/core/terrain-access'
import type { WorldSpec } from '../../src/core/world-spec'
import { goal, type Kind, type Recipe, type Tech } from '../../src/data/catalog'
import { techs } from '../../src/data/tech'
import { SessionWorld } from '../../src/simulation/objectives'
import { directions } from '../../src/simulation/world'

/**
 * An iron line on a planet, built through the normal rules: miner on the seam nearest to the station, smelter,
 * constructor, store and power. Material and research are given; where it may stand, the world decides.
 */
export function planetLine(spec: WorldSpec) {
  const w = new SessionWorld(true, 'industrial', spec)
  w.work.stage = 3
  w.flags.gathered = w.flags.crafted = true
  Object.assign(w.delivered, goal)
  w.guide.enabled = false
  w.researched.push(...(Object.keys(techs) as Tech[]).filter((t) => !w.researched.includes(t)))
  const put = (kind: Kind, x: number, z: number, rotation: number, recipe?: Recipe) => {
    const plan = { kind, x, z, rotation, left: false }
    w.inventory = w.buildCost(kind, plan)
    if (w.place(plan, { x, z, range: 3, px: x * 4 - 3, pz: z * 4 - 3 }) !== 'ok') return null
    const b = w.at(x, z)!
    if (recipe) w.setRecipe(b, recipe)
    return b
  }
  const home = stationCell(spec)!,
    ore = deposits(spec).filter((d) => d.item === 'iron_ore' && w.exploration.depositState(d.id) !== 'unknown').flatMap(depositCells)
      .sort((a, b) => Math.hypot(a.x - home.x, a.z - home.z) - Math.hypot(b.x - home.x, b.z - home.z)),
    parts: [Kind, number, Recipe?][] = []
  // Along the line: every part with its distance from the miner.
  let at = 1
  for (const [kind, recipe] of [['smelter', 'smelt_iron'], ['constructor', 'make_plate'], ['storage']] as [Kind, Recipe?][]) {
    for (let i = 0; i < 2; i++) parts.push(['belt', at++])
    parts.push([kind, at, recipe])
    at++
  }
  for (const c of ore)
    for (const r of [0, 1, 2, 3]) {
      const [dx, dz] = directions[r],
        before = w.buildings.size,
        cell = (d: number) => ({ x: c.x + dx * d, z: c.z + dz * d }),
        made = [put('miner', c.x, c.z, r), ...parts.map(([kind, d, recipe]) => { const p = cell(d); return put(kind, p.x, p.z, r, recipe) })],
        side = (d: number) => ({ x: cell(d).x - dz * 2, z: cell(d).z + dx * 2 }),
        pole = put('power_pole', side(1).x, side(1).z, 0),
        plants = [4, 6].map((d) => put('coal_generator', side(d).x, side(d).z, 0))
      if (made.every(Boolean) && pole && plants.every(Boolean)) {
        for (const b of [...made.filter((b) => b && w.loadOf(b)), ...plants]) {
          w.inventory = { copper_wire: 60 }
          w.connect(pole.id, b!.id, 3)
        }
        for (const b of plants) b!.input.coal = 30
        w.inventory = {}
        const middle = cell(5),
          x = (middle.x - dz * 3.5) * 4 + 2,
          z = (middle.z + dx * 3.5) * 4 + 2,
          y = ground(spec, x, z) + 1.75
        return { w, store: made.at(-1)!, pose: { x, y, z, yaw: Math.atan2(dz, -dx), pitch: 0.12 } }
      }
      for (const b of [...w.buildings.values()].slice(before)) w.demolish(b.id, 0)
    }
  throw Error('Kein Platz für die Eisenlinie')
}
