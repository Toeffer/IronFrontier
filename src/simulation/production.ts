import { World, outputs, directions, connectsOutput, mergerInputs, type Building } from './world'
import {
  add,
  total,
  affords,
  catalog,
  items,
  recipes,
  limits,
  type Bag,
  type Item,
} from '../data/catalog'
import { ore } from '../core/terrain'
export type Handoff = { from: Building; to: Building; direction: number; item: Item }

export class Factory extends World {
  readonly advanced = new Set<number>()
  readonly handoffs: Handoff[] = []
  private powerRevision = -1
  readonly source = new Map<number, number>()
  readonly loads = new Map<number, number>()
  readonly history = new Map<number, { tick: number; count: number }[]>()
  readonly stored: Bag = {}
  readonly produced: Bag = {}
  power() {
    if (this.powerRevision === this.revision) return
    this.powerRevision = this.revision
    this.source.clear()
    this.loads.clear()
    const generators = this.sorted().filter((b) => b.kind === 'generator')
    for (const g of generators) this.loads.set(g.id, 0)
    for (const b of this.sorted()) {
      const load = catalog[b.kind].mw
      if (!load) continue
      let best: Building | undefined,
        distance = Infinity
      for (const g of generators) {
        const d = ((b.x - g.x) ** 2 + (b.z - g.z) ** 2) * 16
        if (d <= limits.radius ** 2 && d < distance) {
          best = g
          distance = d
        }
      }
      if (best) {
        this.source.set(b.id, best.id)
        this.loads.set(best.id, this.loads.get(best.id)! + load)
      }
    }
    for (const id of this.history.keys()) if (!this.buildings.has(id)) this.history.delete(id)
  }
  powered(b: Building) {
    this.power()
    const g = this.source.get(b.id)
    return g !== undefined && this.loads.get(g)! <= limits.power
  }
  process(b: Building) {
    if (b.kind === 'miner') return { input: {}, output: { [ore(b.x, b.z)!]: 1 } as Bag, ticks: 20 }
    return b.recipe ? recipes[b.recipe] : null
  }
  status(b: Building) {
    if (!catalog[b.kind].mw)
      return b.kind === 'generator'
        ? this.loads.get(b.id)! > 40
          ? 'Überlast'
          : 'Liefert Strom'
        : 'Passiv'
    if (!this.powered(b)) return 'Kein Strom'
    const r = this.process(b)
    if (!r) return 'Rezept fehlt'
    if (b.job) return 'Arbeitet'
    if (total(b.output) + total(r.output) > limits.buffer) return 'Output blockiert'
    return affords(b.input, r.input) ? 'Bereit' : 'Wartet auf Input'
  }
  rate(b: Building) {
    return (this.history.get(b.id) ?? []).reduce(
      (s, e) => s + (e.tick > this.tick - 600 ? e.count : 0),
      0,
    )
  }
  protected completed(_b: Building) {
    return
  }
  private produce(b: Building) {
    if (!catalog[b.kind].mw || !this.powered(b)) return
    const r = this.process(b)
    if (!r) return
    if (b.job) {
      if (--b.job.remaining > 0) return
      add(b.output, r.output)
      add(this.produced, r.output)
      b.job = null
      this.completed(b)
      const history = (this.history.get(b.id) ?? []).filter((e) => e.tick > this.tick - 600)
      history.push({ tick: this.tick, count: total(r.output) })
      this.history.set(b.id, history)
    }
    if (affords(b.input, r.input) && total(b.output) + total(r.output) <= limits.buffer) {
      add(b.input, r.input, -1)
      b.job = { consumed: { ...r.input }, remaining: r.ticks }
    }
  }
  step() {
    this.tick++
    this.power()
    for (const b of this.sorted()) this.produce(b)
    if (this.tick % 5 === 0) this.transfer()
  }
  private transfer() {
    this.advanced.clear()
    this.handoffs.length = 0
    const reserved = new Set<number>(),
      moves: (() => void)[] = []
    const mergerOffers = new Map<number, { priority: number; move: () => void }>()
    for (const b of this.sorted()) {
      if (b.slots.length === 2 && b.slots[0] && !b.slots[1]) {
        const item = b.slots[0]
        moves.push(() => {
          b.slots[0] = null
          b.slots[1] = item
          this.advanced.add(b.id)
        })
      }
      const slot = b.slots.length - 1
      const item = slot >= 0 ? b.slots[slot] : b.queue ? b.queue[0] : items.find((k) => b.output[k])
      if (!item) continue
      const ports = outputs(b)
      for (let i = 0; i < ports.length; i++) {
        const index = ((b.kind === 'splitter' ? b.cursor : 0) + i) % ports.length,
          dir = ports[index],
          [dx, dz] = directions[dir],
          dest = this.at(b.x + dx, b.z + dz)
        if (
          !dest ||
          reserved.has(dest.id) ||
          !connectsOutput(b, dest, dir) ||
          !this.canReceive(dest, item)
        )
          continue
        const move = () => {
          if (slot >= 0) b.slots[slot] = null
          else if (b.queue) b.queue.shift()
          else add(b.output, { [item]: 1 }, -1)
          if (dest.slots.length) {
            dest.slots[0] = item
          } else if (dest.queue) {
            dest.queue.push(item)
          } else {
            add(dest.input, { [item]: 1 })
            if (dest.kind === 'storage') add(this.stored, { [item]: 1 })
          }
          this.handoffs.push({ from: b, to: dest, direction: dir, item })
          if (b.kind === 'splitter') b.cursor = (index + 1) % 3
        }
        if (dest.kind === 'merger') {
          // Choose the next occupied input in port order regardless of source ID.
          const entry = mergerInputs(dest.rotation).indexOf((dir + 2) % 4)
          const priority = (entry + 3 - dest.cursor) % 3
          if (priority < (mergerOffers.get(dest.id)?.priority ?? 3))
            mergerOffers.set(dest.id, {
              priority,
              move: () => {
                move()
                dest.cursor = (entry + 1) % 3
              },
            })
        } else {
          reserved.add(dest.id)
          moves.push(move)
        }
        break
      }
    }
    for (const move of moves) move()
    for (const offer of mergerOffers.values()) offer.move()
  }
  bufferBlocked(b: Building) {
    const item = b.queue?.[0]
    if (!item) return false
    const [dx, dz] = directions[b.rotation]
    const dest = this.at(b.x + dx, b.z + dz)
    return !dest || !connectsOutput(b, dest, b.rotation) || !this.canReceive(dest, item)
  }
  private canReceive(b: Building, item: Item) {
    if (b.slots.length) return b.slots[0] === null
    if (b.queue) return b.queue.length < limits.transit
    if (b.kind === 'storage') return total(b.input) < limits.storage
    return b.recipe && recipes[b.recipe].input[item] && total(b.input) < limits.buffer
  }
}
