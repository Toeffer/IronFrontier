import { createWorldSpec } from '../../src/core/world-spec'
import { ground } from '../../src/core/terrain-access'
import { catalog, goal, kinds, recipes, type Item, type Kind, type Recipe, type Tech } from '../../src/data/catalog'
import { encode } from '../../src/persistence/schema'
import { followUps } from '../../src/data/follow-up'
import { techs } from '../../src/data/tech'
import { SessionWorld } from '../../src/simulation/objectives'
import type { Building, Placement } from '../../src/simulation/world'
import { newWorldDraft, readNewWorld } from '../../src/ui/new-world'

// The poles come first; the others need ore or oil.
const skipped = new Set<Kind>(['power_pole', 'miner', 'fuel_miner', 'oil_pump'])
// Every kit building once on the real terrain, powered and at work where its recipe needs only solids.
export function pilotWorks() {
  const read = readNewWorld({ ...newWorldDraft(), seed: '27' })
  if ('error' in read) throw Error(read.error)
  const spec = createWorldSpec({ ...read.spec, generatorVersion: 3 }) // fixed cells: deposits as before D-113
  const w = new SessionWorld(true, 'industrial', spec)
  w.work.stage = 3
  w.flags.gathered = w.flags.crafted = true
  Object.assign(w.delivered, goal)
  w.completedFollowUps.push(...followUps.slice(0, followUps.findIndex((f) => f.id === 'collecting-line') + 1).map((f) => f.id))
  w.guide.enabled = false
  w.researched.push(...(Object.keys(techs) as Tech[]).filter((t) => !w.researched.includes(t)))
  w.exploration.reveal(242, 242)
  const spots = new Map<Kind, { x: number; y: number; z: number }>(),
    failed: Kind[] = []
  const put = (kind: Kind, x: number, z: number, rotation = 0) => {
    const plan: Placement = { kind, x, z, left: false, rotation }
    w.inventory = w.buildCost(kind, plan)
    return w.place(plan, { x, z, range: 3, px: x * 4 - 3, pz: z * 4 - 3 }) === 'ok' ? [...w.buildings.values()].at(-1)! : null
  }
  const poles: Building[] = []
  for (let z = 47; z < 92; z += 5) for (let x = 47; x < 92; x += 5) {
    const pole = put('power_pole', x, z)
    if (pole) poles.push(pole)
  }
  const free = (kind: Kind, x: number, z: number) => {
    const n = catalog[kind].size
    for (let i = -1; i <= n; i++) for (let j = -1; j <= n; j++) if (w.at(x + i, z + j)) return false
    return true
  }
  const wire = (b: Building) => {
    w.inventory = { copper_wire: 60 }
    return [...grid].sort((p, q) => gap(p, b) - gap(q, b)).some((p) => w.connect(p.id, b.id, 3) === 'ok')
  }
  // One connected grid: each pole joins its nearest neighbour already in it; poles out of reach are left out.
  const gap = (p: { x: number; z: number }, q: { x: number; z: number }) => Math.hypot(p.x - q.x, p.z - q.z)
  const grid = [poles.sort((p, q) => gap(p, { x: 65, z: 65 }) - gap(q, { x: 65, z: 65 }))[0]]
  for (const pole of poles.slice(1)) {
    const near = [...grid].sort((p, q) => gap(p, pole) - gap(q, pole))[0]
    w.inventory = { copper_wire: 60 }
    if (w.connect(pole.id, near.id, 3) === 'ok') grid.push(pole)
  }
  const extra: Kind[] = Array<Kind>(18).fill('coal_generator')
  const order = [...kinds.filter((k) => !skipped.has(k)), ...extra].sort((a, b) => catalog[b].size - catalog[a].size)
  for (const kind of order) {
    let b = null
    for (let z = 46; z < 96 && !b; z++) for (let x = 46; x < 96 && !b; x++) if (free(kind, x, z) && grid.some((p) => gap(p, { x, z }) < 5)) b = put(kind, x, z)
    if (!b) {
      failed.push(kind)
      continue
    }
    const half = catalog[kind].size * 2
    spots.set(kind, { x: b.x * 4 + half, y: ground(spec, b.x * 4 + half, b.z * 4 + half), z: b.z * 4 + half })
    if (kind !== 'signal_sensor') wire(b)
    const fuel = w.fuelItem(b)
    if (fuel) b.input[fuel] = 30
    const id = (Object.keys(recipes) as Recipe[]).find((r) => recipes[r].machine === kind)
    if (id && w.setRecipe(b, id) === 'ok')
      for (const [item, n] of Object.entries(recipes[id].input)) b.input[item as Item] = Math.min(20, n * 4)
    if (id) for (const [fluid, n] of Object.entries(recipes[id].fluidIn)) b.fluid = { ...b.fluid, [fluid]: n * 2 }
  }
  w.inventory = {}
  for (let i = 0; i < 40; i++) w.step()
  return { w, spots, failed }
}
export function worksSave(kind: Kind, view = '') {
  const { w, spots } = pilotWorks(),
    spot = spots.get(kind)
  if (!spot) throw Error('Kein Platz für ' + kind)
  // The first direction around the wanted side with a free line of sight.
  const size = catalog[kind].size,
    far = 5 + size * 3.6,
    cell = (t: number, turn: number) => w.at(Math.floor((spot.x + Math.sin(turn) * t) / 4), Math.floor((spot.z + Math.cos(turn) * t) / 4)),
    turns = [0.35, -0.35, 0, 0.7, -0.7, 1.1, -1.1, 1.6, -1.6].map((t) => t + (view === 'back' ? Math.PI : 0)),
    clear = (turn: number) => [0, 1, 2, 3, 4, 5].every((i) => !cell(size * 2.9 + ((far + 1 - size * 2.9) * i) / 5, turn)),
    turn = turns.find(clear) ?? turns[0],
    x = spot.x + Math.sin(turn) * far,
    z = spot.z + Math.cos(turn) * far,
    y = ground(w.spec, x, z) + 1.75
  if (view === 'night') w.tick = 6390
  return encode(w, { x, y, z, yaw: Math.atan2(spot.x - x, spot.z - z), pitch: Math.atan2(y - spot.y - size * 1.2, far) })
}
