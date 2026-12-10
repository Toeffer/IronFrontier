import { Factory } from './production'
import { directions, outputs, type Aim, type Building, type Placement, type Result } from './world'
import { guideStep, type GuideProgress } from './guide'
import { ore } from '../core/terrain'
import {
  add,
  catalog,
  goal,
  products,
  recipes,
  type Product,
  type Recipe,
  type Bag,
  type Kind,
} from '../data/catalog'
import { followUpAt, followUps, shippingQuantity, type ContractId } from '../data/follow-up'

export type FollowUpProgress = {
  id: ContractId
  delivered: Bag
  qualified: boolean
  // The merger records a bit per input side. The buffer counts individual items.
  activity: Record<number, { received: number; sent: number }>
}

function multipleSides(mask: number) {
  return Boolean(mask & (mask - 1))
}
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
  guide: GuideProgress = { enabled: true, zoomed: false, practiceBand: null, practice: 'build' }
  delivered: Bag = {}
  completedFollowUps: ContractId[] = []
  followUp: FollowUpProgress | null = null
  get guideComplete() {
    return Boolean(this.stored.iron_plate)
  }
  guidance() {
    return guideStep(this, this.guide, this.flags.gathered, this.flags.crafted)
  }
  canBuild(kind: Kind) {
    // Tech unlocks arrive with package D; until then they stay locked.
    if (catalog[kind].unlock) return false
    const reward = followUps.find((order) => 'unlock' in order && order.unlock === kind)
    return !reward || this.completedFollowUps.includes(reward.id)
  }
  canUseRecipe(id: Recipe) {
    return !recipes[id].unlock
  }
  setRecipe(b: Building, id: Recipe, clearBuffers = false) {
    return this.canUseRecipe(id) ? super.setRecipe(b, id, clearBuffers) : ('recipe' as const)
  }
  check(p: Placement, a: Aim): Result {
    return this.canBuild(p.kind) ? super.check(p, a) : 'locked'
  }
  place(p: Placement, a: Aim) {
    const id = this.nextId
    const isPractice = p.kind === 'belt' && this.guidance()?.stage === 'practice-build'
    const result = super.place(p, a)
    if (result === 'ok' && isPractice) this.guide.practiceBand = id
    return result
  }
  demolish(id: number, range: number) {
    const result = super.demolish(id, range)
    if (result === 'ok' && this.followUp) delete this.followUp.activity[id]
    if (result === 'ok' && this.guide.practiceBand === id) {
      this.guide.practiceBand = null
      this.guide.practice = 'exit'
    }
    return result
  }
  leaveDemolition() {
    if (this.guide.practice === 'exit') this.guide.practice = 'done'
  }
  get won() {
    return products.every((k) => (this.delivered[k] ?? 0) === goal[k])
  }
  get nextFollowUp() {
    return this.won ? followUpAt(this.completedFollowUps.length) : undefined
  }
  acceptFollowUp() {
    const order = this.nextFollowUp
    if (!order || this.followUp) return false
    this.followUp = { id: order.id, delivered: {}, qualified: false, activity: {} }
    return true
  }
  step() {
    super.step()
    const active = this.followUp
    if (!active || active.qualified) return
    if (active.id === 'second-iron-line') {
      let plates = false,
        rods = false
      for (const building of this.sorted()) {
        if (!building.job || !this.powered(building)) continue
        if (building.recipe === 'make_plate') plates = true
        if (building.recipe === 'make_rod') rods = true
        if (plates && rods) {
          this.qualifyFollowUp(active)
          break
        }
      }
    } else if (this.tick % 5 === 0) {
      this.recordFollowUpTransfers(active)
    }
  }
  private recordFollowUpTransfers(active: FollowUpProgress) {
    if (!this.handoffs.length) return
    const activity = (b: Building) => (active.activity[b.id] ??= { received: 0, sent: 0 })
    for (const { from, to, direction } of this.handoffs) {
      if (active.id === 'collecting-line') {
        if (to.kind === 'merger') activity(to).received |= 1 << ((direction + 2) % 4)
        if (from.kind === 'merger') activity(from).sent = 1
      } else {
        if (from.kind === 'merger' && to.kind === 'buffer') {
          const entry = activity(to)
          entry.received = Math.min(shippingQuantity, entry.received + 1)
        }
        if (from.kind === 'buffer' && to.kind === 'storage') {
          const entry = activity(from)
          entry.sent = Math.min(shippingQuantity, entry.sent + 1)
        }
      }
    }
    const qualified = Object.values(active.activity).some(({ received, sent }) =>
      active.id === 'collecting-line'
        ? multipleSides(received) && sent > 0
        : received === shippingQuantity && sent === shippingQuantity,
    )
    if (qualified) this.qualifyFollowUp(active)
  }
  followUpActivity() {
    const active = this.followUp
    if (!active) return ''
    if (active.qualified) return 'Ausbauziel erfüllt'
    if (active.id === 'second-iron-line') return 'Wartet auf gleichzeitige Produktion'
    if (active.id === 'collecting-line') {
      let sides = 0,
        sent = 0
      for (const entry of Object.values(active.activity)) {
        const count = multipleSides(entry.received) ? 2 : Number(entry.received > 0)
        if (count > sides || (count === sides && entry.sent > sent)) {
          sides = count
          sent = entry.sent
        }
      }
      return sides + ' / 2 Eingänge benutzt · ' + sent + ' / 1 Ausgang benutzt'
    }
    let best = { received: 0, sent: 0 }
    for (const entry of Object.values(active.activity))
      if (entry.received + entry.sent > best.received + best.sent) best = entry
    return (
      best.received + ' / ' + shippingQuantity + ' Stück übernommen · ' +
      best.sent + ' / ' + shippingQuantity + ' Stück ans Endlager übergeben'
    )
  }
  private qualifyFollowUp(active: FollowUpProgress) {
    active.qualified = true
    active.activity = {}
    this.completeFollowUp()
  }
  private completeFollowUp() {
    const active = this.followUp,
      order = this.nextFollowUp
    if (
      !active?.qualified ||
      !order ||
      !products.every((k) => (active.delivered[k] ?? 0) === (order.goal[k] ?? 0))
    )
      return
    this.completedFollowUps.push(order.id)
    this.followUp = null
  }
  gather(x: number, z: number, range: number) {
    const result = super.gather(x, z, range)
    if (result === 'ok' && ore(x, z) === 'iron_ore') this.flags.gathered = true
    return result
  }
  craft(id: Recipe) {
    if (!this.canUseRecipe(id)) return 'recipe' as const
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
    if (this.won) return 0
    return this.deliverFromStorage(k, quantity, goal, this.delivered)
  }
  deliverFollowUp(k: Product, quantity: number) {
    const active = this.followUp,
      order = this.nextFollowUp
    if (!active || !order) return 0
    const count = this.deliverFromStorage(k, quantity, order.goal, active.delivered)
    if (count) this.completeFollowUp()
    return count
  }
  private deliverFromStorage(k: Product, quantity: number, targetGoal: Bag, delivered: Bag) {
    if (!products.includes(k) || !Number.isSafeInteger(quantity) || quantity < 1) return 0
    const rest = (targetGoal[k] ?? 0) - (delivered[k] ?? 0)
    if (rest <= 0) return 0
    const target = Math.min(quantity, rest, this.available(k))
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
    if (target) add(delivered, { [k]: target })
    return target
  }
}
