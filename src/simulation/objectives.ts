import { wayTo } from '../core/planet-ground'
import { natural } from '../core/world-spec'
import { fieldGuide } from './field-guide'
import { advanceWork, fieldWork, startWork } from './fieldwork'
import { Factory } from './production'
import {
  centre,
  directions,
  fastBelt,
  supplyRange,
  footprint,
  outPorts,
  type Aim,
  type Building,
  type Outlet,
  type Placement,
  type Result,
} from './world'
import { guideStep, type GuideProgress } from './guide'
import { phaseStep } from './phase-guide'
import { ore, stationCell } from '../core/terrain-access'
import { ore as legacyOre } from '../core/terrain'
import {
  add,
  goal,
  handCraftable,
  items,
  products,
  total,
  type Item,
  type Product,
  type Recipe,
  type Bag,
  type Kind,
  type Tech,
} from '../data/catalog'
import { followUpAt, followUps, shippingQuantity, type ContractId } from '../data/follow-up'
import { implemented } from '../data/tech'
import { cityOnly, cityPower, civilizationOnly, civilizationSettlement, heatPump } from '../data/civilization'
import { fuelGoal, polymerGoal, type Polymer } from '../data/chemistry'
import { electronicsGoal } from '../data/electronics'
import { addFluid } from '../data/fluids'
import { isDepot } from '../data/vehicles'
import { phases, type PhaseId } from '../data/phases'
import { buildLocked, regionIds, regionOf, regionsFor, type Region } from '../data/regions'
import { advanceSettlement, heatedPeople, hubGoods, newSettlement, skilledWorkers, settlementAllowance, settlementRegions, settlementSpec, type Settlement, type SettlementRegion } from './settlement'
import { finishPlanetaryMinute, recordPlanetaryExchange, startPlanetaryGoal, type PlanetaryGoal } from './planetary-goal'
import type { Route as SettlementRoute } from './world'
import { regionalAllowance } from './regional'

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
// D-29: a window of motorWindow ticks passes with at least motorTarget motors; motorWindows passing in a row complete the test.
export type MotorTest = { start: number | null; count: number; streak: number }
// D-100 (Z1): what a fast travel carries in the civilization profile; more has to go by foot, belt or truck.
export const handLuggage = 50
export const motorWindow = 3000
export const motorTarget = 5
export const motorWindows = 2
export const energyGoal = { advanced_alloy: 50, battery: 20 } as const
export function advanceMotorTest(t: MotorTest, tick: number, motors: number) {
  if (t.streak >= motorWindows) return
  if (t.start !== null && tick - t.start >= motorWindow) {
    const passed = t.count >= motorTarget
    t.count = 0
    if (!passed) {
      t.streak = 0
      t.start = null
    } else if (++t.streak < motorWindows) {
      t.start += motorWindow
    } else {
      // Finished: no open window is kept, so the save stays within the schema's start range.
      t.start = null
      return
    }
  }
  if (motors > 0) {
    if (t.start === null) t.start = tick
    t.count += motors
  }
}
export class SessionWorld extends Factory {
  // V0.10 E01: die Schnittliste gehört zu den Niederwald-Standorten der geladenen Welt (Bestand: feste Liste).
  readonly work = fieldWork(this.spec)
  toggleHints() {
    this.flags.skip = !this.flags.skip
  }
  flags = { gathered: false, crafted: false, miner: false, beltIngot: false, skip: false }
  guide: GuideProgress = { enabled: true, zoomed: false, practiceBand: null, practice: 'build' }
  delivered: Bag = {}
  completedFollowUps: ContractId[] = []
  followUp: FollowUpProgress | null = null
  researched: Tech[] = []
  research: { tech: Tech; remaining: number } | null = null
  completedPhases: PhaseId[] = []
  phaseDelivered: Bag = {}
  chemistry = { polymers: {} as Bag, fuelMl: 0 }
  electronics = { delivered: {} as Bag }
  energy = { delivered: {} as Bag }
  // V0.8 (D-58), D-64: a supply hub founds the settlement of its region; at most one per region, east before north.
  settlements: Settlement[] = []
  planetaryGoal?: PlanetaryGoal
  // V0.9 (D-61, D-62): home and east are open from the start, the Nordregion opens with regional_mapping. Derived from research, so never saved.
  get regionsUnlocked(): Region[] {
    return regionIds.filter((r) => {
      const tech = regionsFor(this.spec)[r].unlock
      return !tech || this.researched.includes(tech)
    })
  }
  freightAllowance(route: SettlementRoute, urgent: boolean) {
    if (route.stockGoal) return regionalAllowance(this, route)
    return settlementAllowance(this, route, urgent)
  }
  recordExchange(source: number, destination: number) {
    recordPlanetaryExchange(this, source, destination)
  }
  motorTest: MotorTest = { start: null, count: 0, streak: 0 }
  private motors = 0
  get guideComplete() {
    return Boolean(this.stored.iron_plate)
  }
  guidance() {
    return (
      fieldGuide(this) ??
      guideStep(this, this.guide, this.flags.gathered, this.flags.crafted) ??
      (this.won && this.guide.enabled ? phaseStep(this) : null)
    )
  }
  canBuild(kind: Kind) {
    if (this.foundations && kind === 'power_pole') return true
    // 0.9.8-B (D-73): storey structure exists only in the Foundations rules.
    if (kind === 'deck' || kind === 'stairs' || kind === 'wall') return this.foundations
    if ((kind === 'lift' || kind === 'pipe_riser') && !this.foundations) return false
    // 0.9.9-A (D-74): the freight terminal exists only in the Foundations rules.
    if ((kind === 'freight_terminal' || kind === 'rail_signal') && !this.foundations) return false
    // D-75: the Kleinminer exists only in the industrial profile and unlocks with the miner.
    if (kind === 'fuel_miner' && this.profile !== 'industrial') return false
    // D-77: the hand cart exists only in the industrial profile.
    if (kind === 'hand_cart') return this.profile === 'industrial'
    if (this.foundations && (kind === 'miner' || kind === 'fuel_miner')) return this.work.stage >= 3 && this.flags.gathered && this.flags.crafted
    if (kind === 'research_lab') return this.won
    const tech = this.unlockOf(kind)
    if (tech) return this.researched.includes(tech)
    const reward = followUps.find((order) => 'unlock' in order && order.unlock === kind)
    if (!reward) return true
    // D-05: a merger is also unlocked by logistics_1.
    return (
      this.completedFollowUps.includes(reward.id) ||
      // D-107: the civilization profile has no follow-up orders, so logistics_1 brings the buffer as well.
      ((kind === 'merger' || (kind === 'buffer' && this.civilization)) && this.researched.includes('logistics_1'))
    )
  }
  // D-111: the civilization profile has no polymer order, so catalog and research do not offer its depot.
  // canBuild stays true: saves that already hold one must keep loading.
  offers(kind: Kind) {
    return !this.civilization || kind !== 'polymer_depot'
  }
  canUseRecipe(id: Recipe) {
    if ((!this.civilization && civilizationOnly.has(id)) || (!this.cityRules && cityOnly.has(id))) return false
    const tech = this.recipes[id].unlock
    return !tech || this.researched.includes(tech)
  }
  // D-100 (Z1): in the civilization profile only stores within 16 m of the site count, and the inventory of the
  // player who stands there. The other profiles keep every store of the world (and, at the station, no inventory).
  near(kind: Kind, site: { kind: Kind; x: number; z: number } | null): Building[] {
    const all = this.sorted().filter((b) => b.kind === kind)
    if (!this.civilization) return all
    if (!site) return []
    const a = centre(site, this.spec.cellMeters)
    return all.filter((b) => {
      const c = centre(b, this.spec.cellMeters)
      const way = wayTo(this.spec, a, c)
      return Math.hypot(way.dx, way.dz) <= supplyRange
    })
  }
  private get stationSite() {
    const cell = stationCell(this.spec)
    return cell && { kind: 'storage' as Kind, ...cell }
  }
  private labSite(lab?: number) {
    const b = lab === undefined ? undefined : this.buildings.get(lab)
    return b?.kind === 'research_lab' ? b : null
  }
  // Missing amount per item: the inventory plus the stores (all of them, or near the lab in the civilization profile).
  researchShortage(tech: Tech, lab?: number): Bag {
    const shortage: Bag = {},
      stores = this.near('storage', this.labSite(lab))
    for (const k of items) {
      const need = this.techs[tech].cost[k] ?? 0
      if (!need) continue
      const have = stores.reduce((sum, b) => sum + (b.input[k] ?? 0), 0) + (this.inventory[k] ?? 0)
      if (need > have) shortage[k] = need - have
    }
    return shortage
  }
  startResearch(tech: Tech, lab?: number): Result {
    if (!implemented.includes(tech)) return 'prerequisite'
    if (this.researched.includes(tech)) return 'researched'
    if (!this.techs[tech].requires.every((t) => this.researched.includes(t))) return 'prerequisite'
    if (this.research) return 'researching'
    if (!this.sorted().some((b) => b.kind === 'research_lab')) return 'lab'
    if (this.civilization && !this.labSite(lab)) return 'lab'
    if (this.techs[tech].people > this.skilled) return 'people'
    if (total(this.researchShortage(tech, lab))) return 'materials'
    // Inventory first, then storages in ascending building ID.
    const stores = this.near('storage', this.labSite(lab))
    for (const k of items) {
      let need = this.techs[tech].cost[k] ?? 0
      const fromInventory = Math.min(need, this.inventory[k] ?? 0)
      if (fromInventory) add(this.inventory, { [k]: fromInventory }, -1)
      need -= fromInventory
      for (const b of stores) {
        if (!need) break
        const n = Math.min(need, b.input[k] ?? 0)
        if (n) {
          add(b.input, { [k]: n }, -1)
          need -= n
        }
      }
    }
    this.research = { tech, remaining: this.techs[tech].ticks }
    return 'ok'
  }
  // D-100 (Z3): supplied inhabitants count as skilled workers; always 0 outside the civilization profile.
  get skilled() {
    return this.civilization ? skilledWorkers(this) : 0
  }
  // Extra research progress per 100 ticks: +1 % per skilled worker, at most +100 % (double speed).
  get researchBonus() {
    return Math.min(civilizationSettlement.speedMax, this.skilled * civilizationSettlement.speedPerPerson)
  }
  // D-100 (Z1): why a fast travel is refused, or null.
  travelBlocked(): string | null {
    if (!this.civilization) return null
    const load = total(this.inventory)
    return load > handLuggage
      ? 'Zu viel Gepäck für die Schnellreise: ' + load + ' Teile, höchstens ' + handLuggage + '. Lagere den Rest ein oder bring ihn per Band oder LKW.'
      : null
  }
  setRecipe(b: Building, id: Recipe, clearBuffers = false) {
    return this.canUseRecipe(id) ? super.setRecipe(b, id, clearBuffers) : ('recipe' as const)
  }
  // V0.9 (D-62): placing in a locked region is refused; walking there is allowed. Shared by click, line and group.
  // Cells past the map edge keep their own error. (A05: the bound comes from the instance spec.)
  gate(p: Placement): Result {
    if (!this.canBuild(p.kind)) return 'locked'
    return footprint(p).some((c) => buildLocked(c.x, c.z, this.spec, this.regionsUnlocked)) ? 'regionLocked' : 'ok'
  }
  checkLine(ps: Placement[], player: { px: number; pz: number }): Result[] {
    return super.checkLine(ps, player).map((r, i) => {
      const gate = this.gate(ps[i])
      return gate === 'ok' ? r : gate
    })
  }
  check(p: Placement, a: Aim): Result {
    const gate = this.gate(p)
    if (gate !== 'ok') return gate
    const result = super.check(p, a)
    // V0.8 (D-58): the supply hub stands in the Ostregion; D-64: in the Nordregion too with interregional_exchange, one per region.
    if (result !== 'ok' || p.kind !== 'supply_hub') return result
    const region = regionOf(p.x, p.z, this.spec)
    // D-100 (Z2): in the civilization profile the settlers come to the factory; one hub per region still applies.
    if (!this.civilization && (region === 'home' || (region === 'north' && !this.researched.includes('interregional_exchange')))) return 'region'
    return [...this.buildings.values()].some((b) => b.kind === 'supply_hub' && regionOf(b.x, b.z, this.spec) === region) ? 'hub' : 'ok'
  }
  place(p: Placement, a: Aim) {
    const id = this.nextId
    const isPractice = p.kind === 'belt' && this.guidance()?.stage === 'practice-build'
    const result = super.place(p, a)
    if (result === 'ok' && isPractice) this.guide.practiceBand = id
    // A new hub re-attaches to the settlement of its region; only the first one in a region founds it.
    if (result === 'ok' && p.kind === 'supply_hub') {
      const region = regionOf(p.x, p.z, this.spec) as SettlementRegion
      const existing = this.settlements.find((s) => s.region === region)
      if (existing) existing.hub = id
      else this.settlements = [...this.settlements, newSettlement(id, region, this.civilization)].sort((a, b) => settlementRegions.indexOf(a.region) - settlementRegions.indexOf(b.region))
    }
    return result
  }
  demolish(id: number, range: number, leaving?: ReadonlySet<number>) {
    const result = super.demolish(id, range, leaving)
    if (result === 'ok') for (const s of this.settlements) if (s.hub === id) s.hub = null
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
  // D-100 (Z3): in the civilization profile the one-time orders after the first delivery give way to the settlers'
  // needs per minute and to buildings that stay (hub, housing); no phases, follow-ups or contracts.
  get phase() {
    return this.won && !this.civilization ? phases.find((p) => !this.completedPhases.includes(p.id)) : undefined
  }
  setOutlet(b: Building, value: Outlet): Result {
    if (this.buildings.get(b.id) !== b || (b.kind !== 'storage' && !isDepot(b.kind))) return 'missing'
    if (!this.researched.includes('logistics_1')) return 'prerequisite'
    if (value !== null && value !== 'all' && !items.includes(value)) return 'recipe'
    b.outlet = value
    this.revision++
    return 'ok'
  }
  get nextFollowUp() {
    return this.won && !this.civilization ? followUpAt(this.completedFollowUps.length) : undefined
  }
  acceptFollowUp() {
    const order = this.nextFollowUp
    if (!order || this.followUp) return false
    this.followUp = { id: order.id, delivered: {}, qualified: false, activity: {} }
    return true
  }
  // D-100 (Z5): the civilization hub draws its own 10 kW plus 1 kW per inhabitant. D-105: heat pumps come on top.
  loadOf(b: { kind: Kind; id: number }) {
    const own = this.powerOf(b.kind)
    if (!this.civilization || b.kind !== 'supply_hub') return own
    const s = this.settlements.find((s) => s.hub === b.id),
      people = s?.population ?? 0
    return own + (this.cityRules ? cityPower(people) + (s ? heatedPeople(s) * heatPump.kwPerPerson : 0) : people * civilizationSettlement.kwPerPerson)
  }
  step() {
    if (this.tick % settlementSpec.minute === 0) startPlanetaryGoal(this)
    super.step()
    if (this.foundations) advanceWork(this)
    const load = (s: Settlement) => s.population + '/' + (s.heatPumps ?? 0)
    const before = this.civilization ? this.settlements.map(load) : []
    advanceSettlement(this)
    // The hub load follows its inhabitants and heat pumps: a change rebuilds the grid plan.
    if (this.civilization && this.settlements.some((s, i) => load(s) !== before[i])) this.revision++
    if (this.tick % settlementSpec.minute === 0) finishPlanetaryMinute(this)
    if (this.phase?.id === 'electromechanics' && this.researched.includes('industrial_mastery'))
      advanceMotorTest(this.motorTest, this.tick, this.motors)
    this.motors = 0
    this.completePhase()
    if (this.research && this.sorted().some((b) => b.kind === 'research_lab' && this.runs(b))) {
      // D-100 (Z3): skilled workers speed research up; the bonus is a share of ticks, so nothing extra is saved.
      if (this.civilization && this.tick % 100 < this.researchBonus) this.research.remaining = Math.max(1, this.research.remaining - 1)
      if (--this.research.remaining <= 0) {
        this.researched.push(this.research.tech)
        this.research = null
      }
    }
    const active = this.followUp
    if (!active || active.qualified) return
    if (active.id === 'second-iron-line') {
      let plates = false,
        rods = false
      for (const building of this.sorted()) {
        if (!building.job || !this.runs(building)) continue
        if (building.recipe === 'make_plate') plates = true
        if (building.recipe === 'make_rod') rods = true
        if (plates && rods) {
          this.qualifyFollowUp(active)
          break
        }
      }
    } else if (this.tick % 5 === 0 || this.tick % 5 === 2) {
      this.recordFollowUpTransfers(active, this.tick % 5 === 2)
    }
  }
  // fast: the extra phase of the Mk2 belts (D-27); the slow handoffs still listed then were counted before.
  private recordFollowUpTransfers(active: FollowUpProgress, fast: boolean) {
    if (!this.handoffs.length) return
    const activity = (b: Building) => (active.activity[b.id] ??= { received: 0, sent: 0 })
    for (const { from, to, direction } of this.handoffs) {
      if (fast && !fastBelt(from.kind) && !fastBelt(to.kind)) continue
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
  // V0.10 E02: der Generator 'world' prüft die Auftragsmerkmale am eigenen Erzlager (Start- und Biome-Felder);
  // Bestand und Testgitter behalten die Bestandsregel, damit der B07-Referenzstand unverändert bleibt.
  private oreAt(x: number, z: number) {
    return natural(this.spec) ? ore(this.spec, x, z) : legacyOre(x, z)
  }
  // D-100 (Z2): settlers take their goods by hand, too: the hub takes what it needs from the inventory, up to its stock.
  // Z4: a storage with a single outlet good takes only that good, so feeding a machine by hand keeps the rest in the inventory.
  stow(b: Building, item?: Item, max = Infinity): Result {
    if (this.civilization && !item && b.kind === 'storage' && b.outlet && b.outlet !== 'all' && this.buildings.get(b.id) === b) {
      const n = Math.min(this.inventory[b.outlet] ?? 0, this.storeCapacity(b) - total(b.input))
      if (n <= 0) return 'storeFull'
      add(this.inventory, { [b.outlet]: n }, -1)
      add(b.input, { [b.outlet]: n })
      return 'ok'
    }
    if (!this.civilization || b.kind !== 'supply_hub') return super.stow(b, item, max)
    if (this.buildings.get(b.id) !== b) return 'missing'
    let moved = 0
    for (const k of hubGoods(this)) {
      if (item && k !== item) continue
      const n = Math.min(max, this.inventory[k] ?? 0, settlementSpec.stock.item - (b.input[k] ?? 0))
      if (n <= 0) continue
      add(this.inventory, { [k]: n }, -1)
      add(b.input, { [k]: n })
      moved += n
    }
    return moved ? 'ok' : 'storeFull'
  }
  gather(x: number, z: number, range: number) {
    const result = super.gather(x, z, range)
    if (result === 'ok' && this.oreAt(x, z) === 'iron_ore') this.flags.gathered = true
    return result
  }
  craft(id: Recipe) {
    if (this.foundations) return startWork(this, id)
    if (!this.canUseRecipe(id) || !handCraftable(id)) return 'recipe' as const
    const result = super.craft(id)
    if (result === 'ok' && id === 'smelt_iron') this.flags.crafted = true
    return result
  }
  protected completed(b: Building) {
    if (b.recipe === 'make_motor') this.motors++
    if ((b.kind === 'miner' || b.kind === 'fuel_miner') && this.oreAt(b.x, b.z) === 'iron_ore') this.flags.miner = true
    if (b.recipe === 'smelt_iron' && !this.flags.beltIngot) {
      const [dx, dz] = directions[b.rotation],
        prev = this.at(b.x - dx, b.z - dz, b.storey)
      if (
        prev &&
        (prev.slots.length || prev.kind === 'buffer') &&
        outPorts(prev).some((p) => p.dir === b.rotation && (p.storey ?? prev.storey ?? 0) === (b.storey ?? 0))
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
  // What the station can take: stores of the kind (near the station in the civilization profile, plus the inventory).
  available(k: Item, kind: 'storage' | 'polymer_depot' = 'storage') {
    const stores = this.near(kind, this.stationSite).reduce((sum, b) => sum + (b.input[k] ?? 0), 0)
    return stores + (this.civilization ? (this.inventory[k] ?? 0) : 0)
  }
  get canDeliverChemistry() {
    return !this.civilization && this.completedPhases.includes('electromechanics') && this.researched.includes('industrial_chemistry')
  }
  get chemistryComplete() {
    return this.chemistry.polymers.plastic === polymerGoal.plastic &&
      this.chemistry.polymers.rubber === polymerGoal.rubber && this.chemistry.fuelMl === fuelGoal
  }
  deliverPolymer(k: Polymer, quantity: number) {
    if (!this.canDeliverChemistry) return 0
    return this.deliverFromStorage(k, quantity, polymerGoal, this.chemistry.polymers, 'polymer_depot')
  }
  availableFuel() {
    return this.near('fuel_storage', this.stationSite).reduce((sum, b) => sum + (b.fluid?.fuel ?? 0), 0)
  }
  deliverFuel(ml: number) {
    if (!this.canDeliverChemistry || !Number.isSafeInteger(ml) || ml < 1) return 0
    const target = Math.min(ml, fuelGoal - this.chemistry.fuelMl, this.availableFuel())
    let remaining = target
    for (const b of this.near('fuel_storage', this.stationSite)) {
      if (!remaining) break
      if (!b.fluid?.fuel) continue
      const taken = Math.min(remaining, b.fluid.fuel)
      addFluid(b.fluid, { fuel: taken }, -1)
      remaining -= taken
    }
    this.chemistry.fuelMl += target
    return target
  }
  get canDeliverElectronics() {
    return this.chemistryComplete
  }
  get electronicsComplete() {
    return Object.entries(electronicsGoal).every(([k, n]) => (this.electronics.delivered[k as Item] ?? 0) === n)
  }
  deliverElectronics(k: Item, quantity: number) {
    if (!this.canDeliverElectronics) return 0
    return this.deliverFromStorage(k, quantity, electronicsGoal, this.electronics.delivered)
  }
  get energyComplete() {
    return Object.entries(energyGoal).every(([k, n]) => (this.energy.delivered[k as Item] ?? 0) === n)
  }
  deliverEnergy(k: Item, quantity: number) {
    if (!this.electronicsComplete) return 0
    return this.deliverFromStorage(k, quantity, energyGoal, this.energy.delivered)
  }
  deliver(k: Product, quantity: number) {
    if (this.won) return 0
    return this.deliverFromStorage(k, quantity, goal, this.delivered)
  }
  deliverPhase(k: Item, quantity: number) {
    const phase = this.phase
    if (!phase || (phase.research && !this.researched.includes(phase.research))) return 0
    const count = this.deliverFromStorage(k, quantity, phase.goal, this.phaseDelivered)
    this.completePhase()
    return count
  }
  private completePhase() {
    const phase = this.phase
    if (!phase || !items.every((k) => (this.phaseDelivered[k] ?? 0) === (phase.goal[k] ?? 0))) return
    if (phase.id === 'electromechanics' && this.motorTest.streak < motorWindows) return
    this.completedPhases.push(phase.id)
    this.phaseDelivered = {}
  }
  deliverFollowUp(k: Product, quantity: number) {
    const active = this.followUp,
      order = this.nextFollowUp
    if (!active || !order) return 0
    const count = this.deliverFromStorage(k, quantity, order.goal, active.delivered)
    if (count) this.completeFollowUp()
    return count
  }
  private deliverFromStorage(k: Item, quantity: number, targetGoal: Bag, delivered: Bag, kind: 'storage' | 'polymer_depot' = 'storage') {
    if (!Object.hasOwn(targetGoal, k) || !Number.isSafeInteger(quantity) || quantity < 1) return 0
    const rest = (targetGoal[k] ?? 0) - (delivered[k] ?? 0)
    if (rest <= 0) return 0
    const target = Math.min(quantity, rest, this.available(k, kind))
    let remaining = target
    // D-100 (Z1): by hand first; the inventory counts only in the civilization profile.
    const hand = this.civilization ? Math.min(remaining, this.inventory[k] ?? 0) : 0
    if (hand) add(this.inventory, { [k]: hand }, -1)
    remaining -= hand
    for (const b of this.near(kind, this.stationSite)) {
      if (!remaining) break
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
