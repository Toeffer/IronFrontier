import { createWorldSpec } from '../../src/core/world-spec'
import { ground } from '../../src/core/terrain-access'
import { add, type Kind } from '../../src/data/catalog'
import { encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'
import { newWorldDraft, readNewWorld } from '../../src/ui/new-world'

// One running line on the real terrain. Coordinates in metres relative to the iron miner.
export const views = {
  A: [-3.6, -4.9, -0.75, 0, 1.75],
  B: [-3.6, 4.8, -1.7, 0, 1.35],
  C: [2, -20.5, 0, 0, 3.2],
  D: [11, -60, 5, 0, 4],
  E: [-3.6, -4.9, -0.75, 0, 1.75],
}
export function pilotValley(view: keyof typeof views = 'A') {
  const read = readNewWorld({ ...newWorldDraft(), seed: '27' })
  if ('error' in read) throw Error(read.error)
  const spec = createWorldSpec({ ...read.spec, generatorVersion: 3 }) // fixed cells: deposits as before D-113
  const w = new SessionWorld(true, 'industrial', spec)
  w.work.stage = 3
  w.flags.gathered = w.flags.crafted = true
  w.guide.enabled = false
  w.inventory = { copper_wire: 20, biomass: 30 }
  w.exploration.reveal(242, 242)
  function check(result: string) {
    if (result !== 'ok') throw Error(result)
  }
  function place(kind: Kind, x: number, z: number) {
    const plan = { kind, x, z, left: false, rotation: 3 }
    add(w.inventory, w.buildCost(kind, plan))
    check(w.place(plan, { x, z, range: 3, px: x * 4 - 1, pz: z * 4 + 2 }))
    return w.at(x, z)!
  }
  const miner = place('miner', 60, 60)
  place('belt', 59, 60)
  place('belt', 58, 60)
  const store = place('storage', 57, 60)
  const generator = place('generator', 57, 62)
  const pole = place('power_pole', 58, 61)
  check(w.refuel(generator))
  for (const b of [generator, miner]) check(w.connect(pole.id, b.id, 3))
  w.tick = view === 'E' ? 6390 : 2800
  for (let i = 0; i < 80; i++) w.step()
  if (!store.input.iron_ore) throw Error('Kein Eisen im Lager')
  const [u, v, tx, tz, h] = views[view]
  const x = 242 + u,
    z = 242 + v,
    y = ground(spec, x, z) + 1.75
  const pose = {
    x,
    y,
    z,
    yaw: Math.atan2(tx - u, tz - v),
    pitch: Math.atan2(y - ground(spec, 242, 242) - h, Math.hypot(tx - u, tz - v)),
  }
  return encode(w, pose)
}
