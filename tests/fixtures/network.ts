import { ground } from '../../src/core/terrain-access'
import { createWorldSpec, type WorldSpec } from '../../src/core/world-spec'
import { catalog, goal, type Kind, type Tech } from '../../src/data/catalog'
import { regionOf } from '../../src/data/regions'
import { techs } from '../../src/data/tech'
import { depotSpec, truck } from '../../src/data/vehicles'
import { encode } from '../../src/persistence/schema'
import { addRoute, addVehicle, vehicleCost } from '../../src/simulation/freight'
import { installGridLink } from '../../src/simulation/grid-links'
import { SessionWorld } from '../../src/simulation/objectives'
import { anchor } from '../../src/simulation/roads'
import { truckPose } from '../../src/simulation/truck-pose'
import type { Building } from '../../src/simulation/world'
import { newWorldDraft, readNewWorld } from '../../src/ui/new-world'

// Masts with overhead lines, a road with trucks and a track with trains on the flattest ground.
// Views: mast, leitung (the lines at the roofs), kupplung (transformer of a grid link), lkw, zug; lkw-leer and zug-leer park empty at the start.
export function networkSave(view: string) {
  const read = readNewWorld({ ...newWorldDraft(), seed: '27' })
  if ('error' in read) throw Error(read.error)
  const spec = createWorldSpec({ ...read.spec, generatorVersion: 3 }) // fixed cells: deposits as before D-113
  let last: ReturnType<typeof build> | undefined
  for (const spot of flat(spec)) {
    last = build(spec, spot.x, spot.z, view)
    if (!last.problems.length) return last
  }
  return last!
}
function flat(spec: WorldSpec) {
  const spots: { x: number; z: number; slope: number }[] = []
  for (let x = 48; x < 84; x += 2)
    for (let z = 48; z < 84; z += 2) {
      const heights = [-1, 4, 9, 14, 18].flatMap((i) => [-1, 4, 9, 14].map((j) => ground(spec, (x + i) * 4, (z + j) * 4)))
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
  const check = (what: string, result: string) => {
      if (result !== 'ok') problems.push(what + ': ' + result)
    },
    put = (kind: Kind, x: number, z: number, rotation = 0) => {
      const plan = { kind, x: ox + x, z: oz + z, rotation, left: false }
      w.inventory = w.buildCost(kind, plan)
      check(kind + ' ' + x + ',' + z, w.place(plan, { x: plan.x, z: plan.z, range: 3, px: plan.x * 4 - 3, pz: plan.z * 4 - 3 }))
      return w.at(plan.x, plan.z) as Building
    },
    wire = (a: Building, b: Building) => {
      w.inventory = { copper_wire: 60 }
      check('Leitung ' + b?.kind, a && b ? w.connect(a.id, b.id, 3) : 'missing')
    }
  // Line of masts with a building on every side.
  const poles = [put('power_pole', 2, 2, 1), put('power_pole', 7, 2, 1), put('power_pole', 12, 2, 0)]
  wire(poles[0], poles[1])
  wire(poles[1], poles[2])
  wire(poles[0], put('generator', 0, 0))
  wire(poles[0], put('smelter', 3, 0))
  wire(poles[1], put('constructor', 6, 0, 2))
  wire(poles[1], put('assembler', 9, 0))
  wire(poles[2], put('coal_generator', 14, 0, 1))
  // The first mast in another region takes the other end of the link between two grids.
  const home = regionOf(poles[2]?.x ?? ox, poles[2]?.z ?? oz, spec)
  search: for (let x = 8; x < spec.width - 8; x += 3)
    for (let z = 8; z < spec.width - 8; z += 3) {
      if (!poles[2] || regionOf(x, z, spec) === home) continue
      const plan = { kind: 'power_pole' as const, x, z, rotation: 0, left: false }
      w.inventory = { ...catalog.power_pole.cost }
      if (w.place(plan, { x, z, range: 3, px: x * 4 - 3, pz: z * 4 - 3 }) !== 'ok') continue
      w.inventory = { grid_module: 2, cable: 60 }
      check('Netzkupplung', installGridLink(w, poles[2].id, w.at(x, z)!.id))
      break search
    }
  const traffic = (kind: 'freight_depot' | 'rail_station', way: 'road' | 'rail_track', z: number, span: number) => {
    const [a, b] = [put(kind, 0, z), put(kind, span, z)]
    if (!a || !b) return
    for (let x = anchor(a).x; x <= anchor(b).x; x++) put(way, x - ox, anchor(a).z - oz)
    // A full destination keeps the loaded vehicle at its end of the way; without goods it waits empty at the start.
    a.input = view.endsWith('leer') ? { battery_cell: 10 } : { steel_plate: 1000, battery_cell: 10 }
    b.input = { steel_plate: depotSpec[kind].capacity }
    check('Strecke', addRoute(w, a.id, b.id, null, null))
    for (let i = 0; i < 2; i++) {
      w.inventory = way === 'road' ? { ...truck.cost } : { ...vehicleCost(2) }
      check('Fahrzeug', addVehicle(w, w.routes.at(-1)!.id, way === 'road' ? 0 : 2))
    }
  }
  traffic('freight_depot', 'road', 4, 14)
  traffic('rail_station', 'rail_track', 8, 14)
  w.inventory = {}
  if (problems.length) return { problems, save: '' }
  for (let i = 0; i < (view === 'zug' ? 3000 : 900); i++) w.step()
  const v = w.vehicles.filter((v) => Boolean(v.wagons) === view.startsWith('zug')).map((v) => truckPose(w, v, w.tick)).filter((p) => p.loaded !== view.endsWith('leer')).sort((p, q) => q.x - p.x)[0],
    far = view.startsWith('zug') ? 1 : 0,
    [ex, ez, tx, tz, up, high] =
      /^(lkw|zug)/.test(view) && v ? [v.x + 1.3 - ox, v.z + 1.1 + far * 0.4 - oz, v.x - ox - 0.2 - far * 0.8, v.z - oz, 2.1, 1.1]
      : view === 'leitung' ? [3.6, 5.6, 6.6, 1, 2.6, 3.8]
      : view === 'kupplung' ? [10.6, 4.6, 12.5, 2.5, 2.2, 3.8]
      : [4.6, 3.4, 1.4, 1, 2.6, 3.4],
    [x, z, cx, cz] = [ox + ex, oz + ez, ox + tx, oz + tz].map((c) => c * 4),
    y = ground(spec, x, z) + up
  return { problems, save: encode(w, { x, y, z, yaw: Math.atan2(cx - x, cz - z), pitch: Math.atan2(y - ground(spec, cx, cz) - high, Math.hypot(cx - x, cz - z)) }) }
}
