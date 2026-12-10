import { World, outputs, directions, acceptsSide, type Building } from './world'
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
export class Factory extends World {
  readonly motions = new Map<string, { building: Building; slot: number }>()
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
    this.motions.clear()
    const reserved = new Set<number>(),
      moves: (() => void)[] = []
    for (const b of this.sorted()) {
      if (b.slots.length === 2 && b.slots[0] && !b.slots[1]) {
        const item = b.slots[0]
        moves.push(() => {
          b.slots[0] = null
          b.slots[1] = item
          this.motions.set(b.id + '/1', { building: b, slot: 0 })
        })
      }
      const slot = b.slots.length - 1,
        item = slot >= 0 ? b.slots[slot] : items.find((k) => b.output[k])
      if (!item) continue
      const ports = outputs(b)
      for (let i = 0; i < ports.length; i++) {
        const index = (b.cursor + i) % ports.length,
          dir = ports[index],
          [dx, dz] = directions[dir],
          dest = this.at(b.x + dx, b.z + dz)
        if (
          !dest ||
          reserved.has(dest.id) ||
          !acceptsSide(dest, (dir + 2) % 4) ||
          !this.canReceive(dest, item)
        )
          continue
        reserved.add(dest.id)
        moves.push(() => {
          if (slot >= 0) b.slots[slot] = null
          else add(b.output, { [item]: 1 }, -1)
          if (dest.slots.length) {
            dest.slots[0] = item
            this.motions.set(dest.id + '/0', { building: b, slot })
          } else {
            add(dest.input, { [item]: 1 })
            if (dest.kind === 'storage') add(this.stored, { [item]: 1 })
          }
          if (b.kind === 'splitter') b.cursor = (index + 1) % 3
        })
        break
      }
    }
    for (const move of moves) move()
  }
  private canReceive(b: Building, item: Item) {
    if (b.slots.length) return b.slots[0] === null
    if (b.kind === 'storage') return total(b.input) < limits.storage
    return b.recipe && recipes[b.recipe].input[item] && total(b.input) < limits.buffer
  }
}
