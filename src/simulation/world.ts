import {
  add,
  affords,
  catalog,
  items,
  limits,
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
export type Building = Placement & {
  id: number
  recipe: Recipe | null
  input: Bag
  output: Bag
  job: Job | null
  slots: (Item | null)[]
  cursor: number
  queue?: Item[]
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
export function outputs(b: Placement) {
  const local =
    b.kind === 'storage' || b.kind === 'generator'
      ? []
      : b.kind === 'splitter'
        ? [0, 3, 1]
        : b.kind === 'curve'
          ? [b.left ? 3 : 1]
          : [0]
  return local.map((d) => (b.rotation + d) % 4)
}
export function acceptsSide(b: Placement, d: number) {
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
    this.cells.set(b.z * 64 + b.x, b)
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
    if (!buildable(p.x, p.z)) return 'ground'
    if (this.at(p.x, p.z)) return 'occupied'
    if (Math.abs(p.x * 4 + 2 - a.px) < 2.33 && Math.abs(p.z * 4 + 2 - a.pz) < 2.33) return 'player'
    if (!Number.isInteger(p.rotation) || p.rotation < 0 || p.rotation > 3) return 'rotation'
    if (Boolean(ore(p.x, p.z)) !== (p.kind === 'miner')) return 'ore'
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
    this.cells.delete(b.z * 64 + b.x)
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
