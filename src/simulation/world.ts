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
}
export const directions = [
  [0, 1],
  [1, 0],
  [0, -1],
  [-1, 0],
] as const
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
  return b.kind !== 'miner' && b.kind !== 'generator' && (b.rotation + 2) % 4 === d
}
export const errors = {
  ok: 'Bereit',
  range: 'Ziel außer Reichweite',
  ground: 'Baugrund ungeeignet',
  occupied: 'Zelle belegt',
  player: 'Du stehst im Bauvolumen',
  cost: 'Baumaterial fehlt',
  rotation: 'Drehung ungültig',
  ore: 'Miner benötigen Erz. Andere Gebäude brauchen freien Boden.',
  space: 'Inventar voll',
  missing: 'Ziel fehlt',
  recipe: 'Rezept unzulässig',
  busy: 'Zuerst Auftrag beenden und Puffer leeren',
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
    const slots =
      p.kind === 'curve' || p.kind === 'belt' ? [null, null] : p.kind === 'splitter' ? [null] : []
    this.index({
      ...p,
      id: this.nextId++,
      recipe: null,
      input: {},
      output: {},
      job: null,
      slots,
      cursor: 0,
    })
    return 'ok'
  }
  demolish(id: number, range: number): Result {
    const b = this.buildings.get(id)
    if (!b) return 'missing'
    if (!Number.isFinite(range) || range > 12 || range < 0) return 'range'
    const refund = { ...catalog[b.kind].cost }
    for (const bag of [b.input, b.output, b.job?.consumed ?? {}]) add(refund, bag)
    for (const slot of b.slots) if (slot) add(refund, { [slot]: 1 })
    if (total(refund) + total(this.inventory) > limits.player) return 'space'
    add(this.inventory, refund)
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
  setRecipe(b: Building, id: Recipe): Result {
    if (recipes[id].machine !== b.kind) return 'recipe'
    if (b.recipe === id) return 'ok'
    if (b.job || total(b.input) || total(b.output)) return 'busy'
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
