import { groundOf, nextCell, planetCell, seamCell, type Step } from '../../src/core/planet-ground'
import type { WorldSpec } from '../../src/core/world-spec'
import { goal, type Kind, type Tech } from '../../src/data/catalog'
import { techs } from '../../src/data/tech'
import { SessionWorld } from '../../src/simulation/objectives'
import { lineTo } from '../../src/simulation/world'

/** A planet world with everything researched and its opening behind it. */
export function readyWorld(spec: WorldSpec, classic = false) {
  const w = classic ? new SessionWorld(false, 'legacy', spec) : new SessionWorld(true, 'industrial', spec)
  w.work.stage = 3
  w.flags.gathered = w.flags.crafted = true
  Object.assign(w.delivered, goal)
  w.guide.enabled = false
  w.researched.push(...(Object.keys(techs) as Tech[]).filter((t) => !w.researched.includes(t)))
  return w
}
export const tileOf = (spec: WorldSpec, c: { x: number; z: number }) => {
  const { side } = groundOf(spec)
  return Math.floor(c.x / side) + 3 * Math.floor(c.z / side)
}
/** Every row of every chart that meets a seam: the last cell before it and the heading over it. */
export function rows(spec: WorldSpec): Step[] {
  const { side } = groundOf(spec),
    out: Step[] = []
  for (let tile = 0; tile < 6; tile++)
    for (let dir = 0; dir < 4; dir++)
      for (let i = 0; i < side; i++) {
        const x0 = (tile % 3) * side, z0 = Math.floor(tile / 3) * side
        let c: Step | null = null
        for (let j = Math.floor(side / 2); j < side; j++) {
          const k = dir < 2 ? j : side - 1 - j, at = dir % 2 ? { x: x0 + k, z: z0 + i } : { x: x0 + i, z: z0 + k }
          if (!seamCell(spec, at.x, at.z)) break
          c = { ...at, dir }
        }
        if (c) out.push(c)
      }
  return out
}
/** Builds through the normal rules with the material it needs, standing beside the place. */
export function put(w: SessionWorld, kind: Kind, x: number, z: number, rotation: number) {
  const plan = { kind, x, z, rotation, left: false }
  w.inventory = w.buildCost(kind, plan)
  const ok = w.place(plan, { x, z, range: 3, px: x * 4 - 3, pz: z * 4 - 3 }) === 'ok'
  w.inventory = {}
  return ok ? w.at(x, z)! : null
}
/** A line over a seam where the land allows it, with n cells on this side: dragged to a cell on the other chart. */
export function seamLines(spec: WorldSpec, w: SessionWorld, kind: Kind, n = 6, take: (edge: Step) => boolean = () => true) {
  return rows(spec).filter(take).flatMap((edge) => {
    const back = (edge.dir + 2) % 4
    let a: Step = { ...edge, dir: back }, b = nextCell(spec, edge.x, edge.z, edge.dir)
    if (tileOf(spec, b) === tileOf(spec, edge) || !seamCell(spec, b.x, b.z)) return []
    for (let i = 1; i < n; i++) [a, b] = [nextCell(spec, a.x, a.z, a.dir), nextCell(spec, b.x, b.z, b.dir)]
    const line = lineTo(spec, kind, a, b, edge.dir, false)
    w.inventory = { iron_plate: 9999, iron_rod: 9999, steel_plate: 9999, concrete: 9999, limestone: 9999, copper_wire: 9999 }
    const ok = planetCell(spec, a.x, a.z) && planetCell(spec, b.x, b.z) && line.length === 2 * n && w.checkLine(line, { px: a.x * 4 - 3, pz: a.z * 4 - 3 }).every((r) => r === 'ok' || r === 'cost')
    w.inventory = {}
    return ok ? [line] : []
  })
}
