import { createWorldSpec } from '../../src/core/world-spec'
import { ground, waterCell } from '../../src/core/terrain-access'
import { catalog, goal, portTable, recipes, type Item, type Kind, type Recipe, type Tech } from '../../src/data/catalog'
import { fluidLimits, fluidPortsOf } from '../../src/data/fluids'
import { techs } from '../../src/data/tech'
import { encode } from '../../src/persistence/schema'
import { spentStoreLimit } from '../../src/simulation/energy'
import { SessionWorld } from '../../src/simulation/objectives'
import { settlementSpec } from '../../src/simulation/settlement'
import { acceptsSide, directions, outputs, toWorld, type Placement } from '../../src/simulation/world'
import { newWorldDraft, readNewWorld } from '../../src/ui/new-world'

// One building with two belts or pipes at every port, seen from the inlet or the outlet side.
export function portLineSave(kind: Kind, rotation: number, view: string) {
  const read = readNewWorld({ ...newWorldDraft(), seed: '27' })
  if ('error' in read) throw Error(read.error)
  const spec = createWorldSpec({ ...read.spec, generatorVersion: 3 }),
    w = new SessionWorld(true, 'industrial', spec)
  w.work.stage = 3
  w.flags.gathered = w.flags.crafted = true
  Object.assign(w.delivered, goal)
  w.guide.enabled = false
  w.researched.push(...(Object.keys(techs) as Tech[]).filter((t) => !w.researched.includes(t)))
  w.exploration.reveal(242, 242)
  const size = catalog[kind].size,
    put = (plan: Placement) => {
      w.inventory = w.buildCost(plan.kind, plan)
      return w.place(plan, { x: plan.x, z: plan.z, range: 3, px: plan.x * 4 - 3, pz: plan.z * 4 - 3 })
    },
    local = { kind, x: 0, z: 0, rotation: 0, left: false },
    items = size > 1 ? (portTable[kind] ?? []) : [0, 1, 2, 3].flatMap((side) => (outputs(local).includes(side) ? [{ u: 0, v: 0, side, io: 'out' }] : acceptsSide(local, side, true) ? [{ u: 0, v: 0, side, io: 'in' }] : []))
  // The flattest free spot, so that the pictures show the height of the ports and not the slope.
  const spots: { x: number; z: number; slope: number }[] = []
  // Pumps and miners need their deposit or shore, which may lie anywhere.
  const bound = ['oil_pump', 'water_pump', 'fuel_miner', 'miner'].includes(kind),
    [from, to] = bound ? [8, spec.width - 8] : [50, 90]
  for (let x = from; x < to; x++)
    for (let z = from; z < to; z++) {
      const heights = [-2, 0, size, size + 2].flatMap((i) => [-2, 0, size, size + 2].map((j) => ground(spec, (x + i) * 4, (z + j) * 4)))
      spots.push({ x, z, slope: Math.max(...heights) - Math.min(...heights) })
    }
  // The outlet of the water pump faces the shore, so that its pipe can go on there.
  const [ox, oz] = directions[rotation],
    ashore = ({ x, z }: { x: number; z: number }) => kind !== 'water_pump' || [1, 2].every((i) => !waterCell(spec, x + ox * i, z + oz * i))
  const best = spots.sort((a, b) => a.slope - b.slope).find(({ x, z }) => ashore({ x, z }) && put({ kind, x, z, rotation, left: false }) === 'ok')
  if (!best) throw Error('Kein Platz für ' + kind)
  const main: Placement = { kind, x: best.x, z: best.z, rotation, left: false }
  const problems: string[] = []
  for (const [list, line] of [[items, 'belt'], [fluidPortsOf(kind), 'pipe']] as const)
    for (const port of list) {
      const cell = toWorld(main, port.u, port.v),
        dir = (rotation + port.side) % 4,
        [dx, dz] = directions[dir]
      for (const i of [1, 2]) {
        const result = put({ kind: line, x: cell.x + dx * i, z: cell.z + dz * i, rotation: port.io === 'in' ? (dir + 2) % 4 : dir, left: false })
        if (result !== 'ok') problems.push(line + ' ' + port.side + ': ' + result)
      }
    }
  // Power and material, so that the moving parts run: a pole and generators behind the building, out of the picture.
  const near = (kind: Kind) => {
      for (let d = size + 1; d < size + 9; d++)
        for (const [dx, dz] of directions) {
          const plan: Placement = { kind, x: best.x + dx * d + (dx ? 0 : 1), z: best.z + dz * d + (dz ? 0 : 1), rotation: 0, left: false }
          if (put(plan) === 'ok') return [...w.buildings.values()].at(-1)!
        }
      throw Error('Kein Platz für ' + kind)
    },
    building = [...w.buildings.values()].find((b) => b.kind === kind && b.x === best.x && b.z === best.z)!,
    pole = near('power_pole')
  for (const b of [building, ...Array.from({ length: 4 }, () => near('coal_generator'))]) {
    w.inventory = { copper_wire: 60 }
    if (w.connect(pole.id, b.id, 3) !== 'ok') problems.push('Strom ' + b.kind)
    const fuel = w.fuelItem(b)
    if (fuel) b.input[fuel] = 30
  }
  const id = (Object.keys(recipes) as Recipe[]).find((r) => recipes[r].machine === kind)
  if (id && w.setRecipe(building, id) === 'ok') for (const [item, n] of Object.entries(recipes[id].input)) building.input[item as Item] = Math.min(20, n * 4)
  if (id) for (const [fluid, n] of Object.entries(recipes[id].fluidIn)) building.fluid = { ...building.fluid, [fluid]: n * 2 }
  // Displays at 60 percent, those of the hub at different heights.
  if (kind === 'tank' || kind === 'fuel_storage') building.fluid = { fuel: 0.6 * fluidLimits.tank }
  if (kind === 'storage_bank') building.charge = 0.6 * w.energySpec.bank.capacity
  if (kind === 'spent_fuel_store') building.input.spent_fuel = Math.floor(0.6 * spentStoreLimit)
  if (kind === 'supply_hub') {
    building.input = { food: settlementSpec.stock.item, consumer_goods: settlementSpec.stock.item / 4 }
    building.fluid = { potable_water: settlementSpec.stock.potable_water / 2 }
  }
  w.inventory = {}
  for (let i = 0; i < 10; i++) w.step()
  problems.push(w.status(building))
  const half = size * 2,
    cx = best.x * 4 + half,
    cz = best.z * 4 + half,
    turn = (rotation * Math.PI) / 2 + { in: Math.PI + 0.6, out: -0.6, side: -Math.PI / 2 - 0.35 }[view as 'in' | 'out' | 'side'],
    far = 5 + size * 2.6,
    x = cx + Math.sin(turn) * far,
    z = cz + Math.cos(turn) * far,
    y = ground(spec, x, z) + 1.75
  return { problems, save: encode(w, { x, y, z, yaw: Math.atan2(cx - x, cz - z), pitch: 0.06 }) }
}
