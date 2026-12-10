import {
  add,
  affords,
  catalog,
  items,
  limits,
  portTable,
  recipes,
  starter,
  total,
  type Bag,
  type Kind,
  type Item,
  type Recipe,
} from '../data/catalog'
import { buildable, ore } from '../core/terrain'
export type Placement = { kind: Kind; x: number; z: number; rotation: number; left: boolean }
export type Aim = { x: number; z: number; range: number; px: number; pz: number }
export type Job = { remaining: number; consumed: Bag }
// D-22: null closed, 'all' the first stocked item, or one filter item. Only storages have one.
export type Outlet = Item | 'all' | null
export type Building = Placement & {
  id: number
  recipe: Recipe | null
  input: Bag
  output: Bag
  job: Job | null
  slots: (Item | null)[]
  cursor: number
  queue?: Item[]
  outlet?: Outlet
}
export const directions = [
  [0, 1],
  [1, 0],
  [0, -1],
  [-1, 0],
] as const
export function mergerInputs(rotation: number) {
  return [(rotation + 2) % 4, (rotation + 3) % 4, (rotation + 1) % 4]
}
export function slotCount(kind: Kind) {
  if (kind === 'belt' || kind === 'curve') return 2
  return kind === 'splitter' || kind === 'merger' ? 1 : 0
}
export function footprint(p: { kind: Kind; x: number; z: number }) {
  const cells = [{ x: p.x, z: p.z }]
  if (catalog[p.kind].size === 2)
    cells.push({ x: p.x + 1, z: p.z }, { x: p.x, z: p.z + 1 }, { x: p.x + 1, z: p.z + 1 })
  return cells
}
// Local cell (u, v) to world cell; the footprint centre is the fixed point of every rotation.
function toWorld(p: Placement, u: number, v: number) {
  const a = u - 0.5,
    b = v - 0.5,
    right = directions[(p.rotation + 1) % 4],
    forward = directions[p.rotation]
  return {
    x: p.x + 0.5 + a * right[0] + b * forward[0],
    z: p.z + 0.5 + a * right[1] + b * forward[1],
  }
}
export type Port = { x: number; z: number; dir: number; item?: Item }
export function outPorts(b: Placement): Port[] {
  if (catalog[b.kind].size === 1) return outputs(b).map((dir) => ({ x: b.x, z: b.z, dir }))
  return (portTable[b.kind] ?? [])
    .filter((port) => port.io === 'out')
    .map((port) => ({
      ...toWorld(b, port.u, port.v),
      dir: (b.rotation + port.side) % 4,
      item: port.item,
    }))
}
export function accepts(b: Placement, x: number, z: number, side: number) {
  if (catalog[b.kind].size === 1) return acceptsSide(b, side)
  return (portTable[b.kind] ?? []).some((port) => {
    if (port.io !== 'in' || (b.rotation + port.side) % 4 !== side) return false
    const cell = toWorld(b, port.u, port.v)
    return cell.x === x && cell.z === z
  })
}
export function outputs(b: Placement & { outlet?: Outlet }) {
  const local =
    b.kind === 'storage'
      ? b.outlet
        ? [0]
        : []
      : b.kind === 'generator' || catalog[b.kind].size === 2
        ? []
        : b.kind === 'splitter'
          ? [0, 3, 1]
          : b.kind === 'curve'
            ? [b.left ? 3 : 1]
            : [0]
  return local.map((d) => (b.rotation + d) % 4)
}
export function acceptsSide(b: Placement, d: number) {
  if (catalog[b.kind].size === 2) return false
  if (b.kind === 'merger') return mergerInputs(b.rotation).includes(d)
  return b.kind !== 'miner' && b.kind !== 'generator' && (b.rotation + 2) % 4 === d
}
export function connectsOutput(from: Placement, to: Placement, direction: number) {
  return outputs(from).includes(direction) && acceptsSide(to, (direction + 2) % 4)
}
export const errors = {
  ok: 'Bereit',
  range: 'Ziel außer Reichweite',
  ground: 'Baugrund ungeeignet',
  occupied: 'Zelle belegt',
  player: 'Du stehst im Bauvolumen',
  cost: 'Baumaterial fehlt',
  locked: 'Gebäude durch einen Folgeauftrag freischalten',
  rotation: 'Drehung ungültig',
  ore: 'Miner benötigen Erz. Andere Gebäude brauchen freien Boden.',
  space: 'Inventar voll',
  missing: 'Ziel fehlt',
  recipe: 'Rezept unzulässig',
  busy: 'Rezeptwechsel mit Warenrückgabe bestätigen',
  input: 'Zutaten fehlen',
  prerequisite: 'Voraussetzungen fehlen',
  researched: 'Bereits erforscht',
  researching: 'Es läuft bereits eine Forschung',
  lab: 'Forschungsstation fehlt',
  materials: 'Material fehlt in Inventar und Lagern',
}
export type Result = keyof typeof errors
export class World {
  tick = 0
  nextId = 1
  inventory: Bag = { ...starter }
  buildings = new Map<number, Building>()
  cells = new Map<number, Building>()
  revision = 0
  private orderedRevision = -1
  private ordered: Building[] = []
  sorted() {
    if (this.orderedRevision !== this.revision) {
      this.ordered = [...this.buildings.values()].sort((a, b) => a.id - b.id)
      this.orderedRevision = this.revision
    }
    return this.ordered
  }
  at(x: number, z: number) {
    return x >= 0 && x < 64 && z >= 0 && z < 64 ? this.cells.get(z * 64 + x) : undefined
  }
  index(b: Building) {
    this.buildings.set(b.id, b)
    for (const c of footprint(b)) this.cells.set(c.z * 64 + c.x, b)
    this.revision++
  }
  check(p: Placement, a: Aim): Result {
    if (
      !Number.isFinite(a.range) ||
      a.range > limits.build ||
      a.range < 0 ||
      p.x !== a.x ||
      p.z !== a.z
    )
      return 'range'
    const cells = footprint(p),
      size = catalog[p.kind].size
    if (!cells.every((c) => buildable(c.x, c.z))) return 'ground'
    if (cells.some((c) => this.at(c.x, c.z))) return 'occupied'
    const near = (cell: number, player: number) =>
      player > cell * 4 - 0.33 && player < (cell + size) * 4 + 0.33
    if (near(p.x, a.px) && near(p.z, a.pz)) return 'player'
    if (!Number.isInteger(p.rotation) || p.rotation < 0 || p.rotation > 3) return 'rotation'
    if (cells.some((c) => ore(c.x, c.z)) !== (p.kind === 'miner')) return 'ore'
    return affords(this.inventory, catalog[p.kind].cost) ? 'ok' : 'cost'
  }
  place(p: Placement, a: Aim): Result {
    const result = this.check(p, a)
    if (result !== 'ok') return result
    add(this.inventory, catalog[p.kind].cost, -1)
    this.index({
      ...p,
      id: this.nextId++,
      recipe: null,
      input: {},
      output: {},
      job: null,
      slots: Array<null>(slotCount(p.kind)).fill(null),
      cursor: 0,
      ...(p.kind === 'buffer' ? { queue: [] } : {}),
      ...(p.kind === 'storage' ? { outlet: null } : {}),
    })
    return 'ok'
  }
  demolitionQuote(id: number, range: number) {
    const b = this.buildings.get(id)
    if (!b) return { result: 'missing' } as const
    if (!Number.isFinite(range) || range > limits.build || range < 0)
      return { result: 'range' } as const
    const refund = this.machineGoods(b)
    add(refund, catalog[b.kind].cost)
    for (const slot of b.slots) if (slot) add(refund, { [slot]: 1 })
    for (const item of b.queue ?? []) add(refund, { [item]: 1 })
    const shortage = Math.max(0, total(refund) + total(this.inventory) - limits.player)
    return { result: shortage ? 'space' : 'ok', refund, shortage, building: b } as const
  }
  demolish(id: number, range: number): Result {
    const quote = this.demolitionQuote(id, range)
    if (quote.result !== 'ok') return quote.result
    const b = quote.building
    add(this.inventory, quote.refund)
    this.buildings.delete(id)
    for (const c of footprint(b)) this.cells.delete(c.z * 64 + c.x)
    this.revision++
    return 'ok'
  }
  gather(x: number, z: number, range: number): Result {
    if (!Number.isFinite(range) || range > limits.interact || range < 0) return 'range'
    const item = ore(x, z)
    if (!item || this.at(x, z)) return 'ore'
    if (total(this.inventory) >= limits.player) return 'space'
    add(this.inventory, { [item]: 1 })
    return 'ok'
  }
  craft(id: Recipe): Result {
    const r = recipes[id]
    if (!affords(this.inventory, r.input)) return 'input'
    if (total(this.inventory) - total(r.input) + total(r.output) > limits.player) return 'space'
    add(this.inventory, r.input, -1)
    add(this.inventory, r.output)
    return 'ok'
  }
  private machineGoods(b: Building) {
    const goods = { ...b.input }
    add(goods, b.output)
    if (b.job) add(goods, b.job.consumed)
    return goods
  }
  recipeChangeQuote(b: Building, id: Recipe) {
    if (this.buildings.get(b.id) !== b) return { result: 'missing' } as const
    if (recipes[id]?.machine !== b.kind) return { result: 'recipe' } as const
    const refund = b.recipe === id ? {} : this.machineGoods(b)
    const shortage = Math.max(0, total(this.inventory) + total(refund) - limits.player)
    return { result: shortage ? 'space' : 'ok', refund, shortage } as const
  }
  setRecipe(b: Building, id: Recipe, clearBuffers = false): Result {
    const quote = this.recipeChangeQuote(b, id)
    if (quote.result !== 'ok') return quote.result
    if (b.recipe === id) return 'ok'
    if (total(quote.refund) && !clearBuffers) return 'busy'
    add(this.inventory, quote.refund)
    b.input = {}
    b.output = {}
    b.job = null
    b.recipe = id
    return 'ok'
  }
  withdraw(b: Building): Result {
    let room = limits.player - total(this.inventory)
    if (!room) return 'space'
    for (const bag of [b.output, b.input])
      for (const k of items) {
        const n = Math.min(room, bag[k] ?? 0)
        if (n) {
          add(this.inventory, { [k]: n })
          add(bag, { [k]: n }, -1)
          room -= n
        }
      }
    return 'ok'
  }
}
