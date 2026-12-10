import { Factory } from './production'
import { directions, outputs, type Building } from './world'
import { ore } from '../core/terrain'
import { add, goal, products, type Product, type Recipe, type Bag } from '../data/catalog'
export const tutorial = [
  'Eisenerz sammeln (E halten) und an der Werkbank einen Barren schmelzen (Tab).',
  'Generator und Miner auf einem Eisenflöz bauen.',
  'Miner über ein Band mit einem Schmelzer verbinden. Rezept per E wählen.',
  'Platten walzen und die ersten zehn Stück automatisch einlagern.',
  'Kupfer abbauen, schmelzen und Draht ins Lager fördern.',
  'Eisenstangen in einem Konstruktor fertigen.',
  'An der Station 60 Platten, 30 Stangen und 60 Draht liefern.',
]
export class SessionWorld extends Factory {
  toggleHints() {
    this.flags.skip = !this.flags.skip
  }
  flags = { gathered: false, crafted: false, miner: false, beltIngot: false, skip: false }
  delivered: Bag = {}
  get won() {
    return products.every((k) => (this.delivered[k] ?? 0) === goal[k])
  }
  gather(x: number, z: number, range: number) {
    const result = super.gather(x, z, range)
    if (result === 'ok' && ore(x, z) === 'iron_ore') this.flags.gathered = true
    return result
  }
  craft(id: Recipe) {
    const result = super.craft(id)
    if (result === 'ok' && id === 'smelt_iron') this.flags.crafted = true
    return result
  }
  protected completed(b: Building) {
    if (b.kind === 'miner' && ore(b.x, b.z) === 'iron_ore') this.flags.miner = true
    if (b.recipe === 'smelt_iron' && !this.flags.beltIngot) {
      const [dx, dz] = directions[b.rotation],
        prev = this.at(b.x - dx, b.z - dz)
      if (
        prev &&
        (prev.kind === 'belt' || prev.kind === 'curve') &&
        outputs(prev).includes(b.rotation)
      )
        this.flags.beltIngot = true
    }
  }
  checklist() {
    return [
      this.flags.gathered && this.flags.crafted,
      this.flags.miner,
      this.flags.beltIngot,
      (this.stored.iron_plate ?? 0) >= 10,
      Boolean(this.stored.copper_wire),
      Boolean(this.produced.iron_rod),
      this.won,
    ]
  }
  available(k: Product) {
    return this.sorted().reduce((sum, b) => sum + (b.kind === 'storage' ? (b.input[k] ?? 0) : 0), 0)
  }
  deliver(k: Product, quantity: number) {
    if (!Number.isSafeInteger(quantity) || quantity < 1) return 0
    const target = Math.min(quantity, goal[k] - (this.delivered[k] ?? 0), this.available(k))
    let remaining = target
    for (const b of this.sorted()) {
      if (!remaining) break
      if (b.kind !== 'storage') continue
      const n = Math.min(remaining, b.input[k] ?? 0)
      if (n) {
        add(b.input, { [k]: n }, -1)
        remaining -= n
      }
    }
    if (target) add(this.delivered, { [k]: target })
    return target
  }
}
