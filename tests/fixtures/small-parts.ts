import { ground } from '../../src/core/terrain-access'
import { createWorldSpec, type WorldSpec } from '../../src/core/world-spec'
import { goal, type Item, type Kind, type Tech } from '../../src/data/catalog'
import { techs } from '../../src/data/tech'
import { encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'
import { newWorldDraft, readNewWorld } from '../../src/ui/new-world'

// Belts, pipes, tracks and storeys joined as in a factory: [kind, x, z, rotation, left, storey].
const layout: [Kind, number, number, number, boolean?, number?][] = [
  ['belt', 0, 0, 1], ['belt', 1, 0, 1], ['splitter', 2, 0, 1], ['belt', 3, 0, 1], ['merger', 4, 0, 1], ['belt_mk2', 5, 0, 1], ['curve_mk2', 6, 0, 1, true], ['belt_mk2', 6, 1, 0],
  ['curve', 6, 2, 0, true], ['lift', 5, 2, 3], ['deck', 4, 2, 0], ['deck', 3, 2, 0], ['belt', 4, 2, 3, false, 1], ['belt', 3, 2, 3, false, 1], ['lift', 2, 2, 3, true], ['belt', 1, 2, 3],
  ['stairs', 4, 1, 0], ['wall', 3, 3, 0], ['wall', 4, 3, 0], ['belt', 2, -1, 2], ['curve', 2, 1, 0, true], ['belt', 1, 1, 3],
  ['pipe', 0, 5, 1], ['valve', 1, 5, 1], ['pipe_tee', 2, 5, 1], ['pipe', 2, 6, 0], ['pipe_riser', 2, 7, 0], ['pipe_curve', 2, 4, 2, true], ['pipe', 3, 4, 1], ['valve', 4, 4, 1], ['pipe_curve', 5, 4, 1, true], ['pipe', 5, 5, 0],
  ['rail_track', 0, 9, 1], ['rail_track', 1, 9, 1], ['rail_signal', 2, 9, 1], ['rail_crossing', 3, 9, 1], ['road', 3, 8, 0], ['road', 3, 10, 0], ['rail_track', 4, 9, 1], ['rail_track', 5, 9, 1], ['rail_track', 5, 10, 0], ['rail_signal', 5, 11, 0],
  ['hand_cart', 0, 11, 0], ['signal_sensor', 1, 11, 0], ['signal_controller', 2, 12, 0],
]
// Eye and target per picture, in cells of the layout; height of the eye above the ground.
const views: Record<string, [number, number, number, number, number]> = {
  band: [1.2, -3.2, 3, 0.5, 2.6], weiche: [4.6, -2, 3.2, 0.6, 2.2], lift: [7.6, -0.4, 4, 2.4, 3.2], treppe: [0.6, -1.2, 3.5, 2.5, 3.6],
  rohr: [-0.6, 2.8, 2.6, 5.8, 2.4], ventil: [5.2, 2.9, 4, 4.6, 2.0], gleis: [0.6, 6.8, 3.4, 9.8, 2.6], signal: [4, 7.2, 2.6, 9.6, 2.4], regler: [2.4, 14.2, 1.7, 11.4, 1.9],
}
export function smallPartsSave(view: string) {
  const read = readNewWorld({ ...newWorldDraft(), seed: '27' })
  if ('error' in read) throw Error(read.error)
  const spec = createWorldSpec({ ...read.spec, generatorVersion: 3 }) // fixed cells: deposits as before D-113
  const found = flat(spec)
  // The first flat spot without ore below any part.
  for (const spot of found) {
    const result = build(spec, spot.x, spot.z, view)
    if (!result.problems.length || spot === found.at(-1)) return result
  }
  throw Error('Kein Platz')
}
function flat(spec: WorldSpec) {
  const spots: { x: number; z: number; slope: number }[] = []
  for (let x = 48; x < 90; x += 2)
    for (let z = 48; z < 86; z += 2) {
      const heights = [-2, 1, 4, 7].flatMap((i) => [-2, 1, 4, 7, 10, 13].map((j) => ground(spec, (x + i) * 4, (z + j) * 4)))
      spots.push({ x, z, slope: Math.max(...heights) - Math.min(...heights) })
    }
  return spots.sort((a, b) => a.slope - b.slope).slice(0, 12)
}
function build(spec: WorldSpec, ox: number, oz: number, view: string) {
  const problems: string[] = [],
    w = new SessionWorld(true, 'industrial', spec)
  w.work.stage = 3
  w.flags.gathered = w.flags.crafted = true
  Object.assign(w.delivered, goal)
  w.guide.enabled = false
  w.researched.push(...(Object.keys(techs) as Tech[]).filter((t) => !w.researched.includes(t)))
  w.exploration.reveal(242, 242)
  for (const [kind, x, z, rotation, left = false, storey] of layout) {
    const plan = { kind, x: ox + x, z: oz + z, rotation, left, ...(storey ? { storey } : {}) }
    w.inventory = w.buildCost(kind, plan)
    const result = w.place(plan, { x: plan.x, z: plan.z, range: 3, px: plan.x * 4 - 3, pz: plan.z * 4 - 3 })
    if (result !== 'ok') problems.push(kind + ' ' + x + ',' + z + ': ' + result)
  }
  w.inventory = {}
  const goods: Item[] = ['iron_ingot', 'steel_plate', 'cable', 'coal', 'gear', 'copper_ingot']
  let n = 0
  for (const b of w.sorted()) for (let i = 0; i < b.slots.length; i++) if (n++ % 3) b.slots[i] = goods[n % goods.length]
  const valves = w.sorted().filter((b) => b.kind === 'valve')
  if (valves[1]) valves[1].open = false
  for (let i = 0; i < 7; i++) w.step()
  const [ex, ez, tx, tz, up] = views[view],
    [x, z, cx, cz] = [ox + ex, oz + ez, ox + tx, oz + tz].map((v) => v * 4 + 2),
    y = ground(spec, x, z) + up
  return { problems, save: encode(w, { x, y, z, yaw: Math.atan2(cx - x, cz - z), pitch: Math.atan2(y - ground(spec, cx, cz) - 0.8, Math.hypot(cx - x, cz - z)) }) }
}
