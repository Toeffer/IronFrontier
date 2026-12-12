import {
  World,
  accepts,
  directions,
  connectsOutput,
  fastBelt,
  mergerInputs,
  footprint,
  outPorts,
  type Building,
  type Port,
  type Result,
  type Rule,
  type Vehicle,
} from './world'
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
  type Kind,
  type Recipe,
} from '../data/catalog'
import { addFluid, fluidLimits, fluids, pumpFluid, recipeFluidAt, type Fluid, type FluidBag } from '../data/fluids'
import { fluidAt, ore, WIDTH } from '../core/terrain'
import { polymerGoal } from '../data/chemistry'
import { applyChanges, bagOf, buildNetworks, flowNetwork, type Change, type FluidNetwork } from './fluids'
import { causeOf, effective, facing, measureOf, readingOf, routeOf, sensedBy, stepRule, switchOf, validRule } from './signals'
import { stepFreight } from './freight'
import { roadPath } from './roads'
import { depotSpec, isDepot } from '../data/vehicles'
// x, z: the sending port's own cell (2x2 buildings send from a cell other than the anchor).
export type Handoff = { from: Building; to: Building; direction: number; item: Item; x: number; z: number }
const historyTicks = 3000
type PumpHistory = { kind: Kind; fluid: Fluid; first: number; last: number; samples: Uint16Array }

// Per item type (D-13): one full output type blocks the job start.
function outputFull(b: Building, r: { output: Bag }) {
  return items.some((k) => (b.output[k] ?? 0) + (r.output[k] ?? 0) > limits.buffer)
}

// A full fluid output blocks the start: one more batch must still fit in two batches (D-38).
function fluidOutRoom(b: Building, r: { fluidOut: FluidBag }) {
  return Object.entries(r.fluidOut).every(([f, ml]) => (b.fluid?.[f as Fluid] ?? 0) + ml! <= 2 * ml!)
}

function fluidInFed(b: Building, r: { fluidIn: FluidBag }) {
  return Object.entries(r.fluidIn).every(([f, ml]) => (b.fluid?.[f as Fluid] ?? 0) >= ml!)
}

// Manual modes decide before automatic ones, then the smaller priority number, then the smaller id (D-46).
function decisionOrder(x: Building, y: Building) {
  return (
    Number(x.rule!.mode === 'auto') - Number(y.rule!.mode === 'auto') ||
    x.rule!.priority - y.rule!.priority ||
    x.id - y.id
  )
}

export class Factory extends World {
  readonly advanced = new Set<number>()
  readonly handoffs: Handoff[] = []
  private powerRevision = -1
  private powerSignal = -1
  // Bumped when a controller switches and by every signal command (D-46).
  signalRevision = 0
  private signalCache = -1
  private sensorList: Building[] = []
  private controllerList: Building[] = []
  private gateKey = [-1, -1]
  private gateMap = new Map<number, { route: number; controller: Building; open: boolean }[]>()
  readonly source = new Map<number, number>()
  readonly loads = new Map<number, number>()
  // Wired networks (D-24): building id to network id, which is the smallest member id.
  readonly network = new Map<number, number>()
  readonly gridLoad = new Map<number, number>()
  readonly gridGenerators = new Map<number, Building[]>()
  readonly running = new Set<number>()
  readonly history = new Map<number, { tick: number; count: number; fluid?: FluidBag }[]>()
  readonly stored: Bag = {}
  readonly produced: Bag = {}
  // Completed jobs of the last 3000 ticks for the statistics (D-28). Not saved.
  readonly ledger: {
    tick: number; id: number; kind: Kind; recipe: Recipe | null
    output: Bag; consumed: Bag; fluidOut?: FluidBag; fluidIn?: FluidBag
  }[] = []
  ledgerStart: number | null = null
  private fluidRevision = -1
  private fluidList: FluidNetwork[] = []
  private pumpList: Building[] = []
  private readonly pumpHistory = new Map<number, PumpHistory>()
  // Cached per revision like power(); medium, mixed and moved are set by the last tick.
  fluidNetworks(): readonly FluidNetwork[] {
    if (this.fluidRevision !== this.revision) {
      this.fluidRevision = this.revision
      const sorted = this.sorted()
      this.fluidList = buildNetworks(sorted)
      this.pumpList = sorted.filter((b) => b.kind === 'water_pump' || b.kind === 'oil_pump')
    }
    return this.fluidList
  }
  power() {
    if (this.powerRevision === this.revision && this.powerSignal === this.signalRevision) return
    this.powerRevision = this.revision
    this.powerSignal = this.signalRevision
    this.source.clear()
    this.loads.clear()
    this.network.clear()
    this.gridLoad.clear()
    this.gridGenerators.clear()
    const adjacent = new Map<number, number[]>()
    for (const [a, b] of this.lines) {
      adjacent.set(a, [...(adjacent.get(a) ?? []), b])
      adjacent.set(b, [...(adjacent.get(b) ?? []), a])
    }
    for (const b of this.sorted()) {
      if (!adjacent.has(b.id) || this.network.has(b.id)) continue
      const members = [b.id]
      this.network.set(b.id, b.id)
      for (let i = 0; i < members.length; i++)
        for (const next of adjacent.get(members[i])!)
          if (!this.network.has(next)) {
            this.network.set(next, b.id)
            members.push(next)
          }
      const parts = members.map((id) => this.buildings.get(id)!)
      this.gridLoad.set(
        b.id,
        parts.reduce((sum, m) => sum + (this.blocked(m) ? 0 : catalog[m.kind].mw), 0),
      )
      this.gridGenerators.set(
        b.id,
        parts.filter((m) => m.kind === 'coal_generator').sort((x, y) => x.id - y.id),
      )
    }
    const generators = this.sorted().filter((b) => b.kind === 'generator')
    for (const g of generators) this.loads.set(g.id, 0)
    for (const b of this.sorted()) {
      const load = catalog[b.kind].mw
      if (!load || this.network.has(b.id)) continue
      let best: Building | undefined,
        distance = Infinity
      // Half-cell centres: 2x + size. Times 4 keeps 1x1 distances identical to the V0.2 metric.
      const cx = 2 * b.x + catalog[b.kind].size,
        cz = 2 * b.z + catalog[b.kind].size
      for (const g of generators) {
        const gx = 2 * g.x + catalog[g.kind].size,
          gz = 2 * g.z + catalog[g.kind].size,
          d = ((cx - gx) ** 2 + (cz - gz) ** 2) * 4
        if (d <= limits.radius ** 2 && d < distance) {
          best = g
          distance = d
        }
      }
      if (best) {
        this.source.set(b.id, best.id)
        this.loads.set(best.id, this.loads.get(best.id)! + (this.blocked(b) ? 0 : load))
      }
    }
    for (const id of this.history.keys()) if (!this.buildings.has(id)) this.history.delete(id)
    // Fresh network state for the UI right after a load or a line change, without burning coal.
    this.fuel(false)
  }
  powered(b: Building) {
    this.power()
    const network = this.network.get(b.id)
    if (network !== undefined) return this.running.has(network)
    const g = this.source.get(b.id)
    return g !== undefined && this.loads.get(g)! <= limits.power
  }
  // Members with mw > 0 and the capacity of the generators that are burning or hold coal.
  grid(b: Building) {
    this.power()
    const id = this.network.get(b.id)
    if (id === undefined) return null
    const generators = this.gridGenerators.get(id)!,
      consumers = [...this.network]
        .filter(([, n]) => n === id)
        .map(([member]) => this.buildings.get(member)!)
        .filter((m) => catalog[m.kind].mw > 0)
        .sort((x, y) => x.id - y.id),
      fuelled = generators.filter((g) => (g.burn ?? 0) > 0 || (g.input.coal ?? 0) > 0)
    return {
      id,
      load: this.gridLoad.get(id)!,
      capacity: limits.power * fuelled.length,
      running: this.running.has(id),
      generators,
      consumers,
    }
  }
  process(b: Building) {
    if (b.kind === 'miner')
      return { input: {}, output: { [ore(b.x, b.z)!]: 1 } as Bag, ticks: 20, fluidIn: {}, fluidOut: {} }
    return b.recipe ? recipes[b.recipe] : null
  }
  status(b: Building) {
    if (b.kind === 'signal_sensor') return readingOf(this, b).value === null ? 'Kein Messziel' : 'Misst'
    if (b.kind === 'signal_controller') {
      const target = facing(this, b)
      if (!target || !switchOf(target)) return 'Kein Ziel'
      if (b.rule!.mode === 'auto' && (sensedBy(this, b)?.value ?? null) === null) return 'Messwert fehlt'
      return effective(b) ? 'Frei' : 'Gesperrt'
    }
    if (b.kind === 'power_pole') return 'Strommast'
    if (isDepot(b.kind)) return total(b.input) >= depotSpec[b.kind].capacity ? 'Voll' : 'Bereit'
    if (b.kind === 'valve') return b.open ? 'Offen' : 'Geschlossen'
    if (b.kind === 'tank' || b.kind === 'fuel_storage') return b.drain ? 'Ablassmodus' : 'Bereit'
    if (b.kind === 'coal_generator') {
      const grid = this.grid(b)
      if (!grid) return 'Ohne Leitung'
      if (!b.burn && !b.input.coal) return 'Kein Brennstoff'
      if (grid.running) return 'Liefert Strom'
      if (grid.load > grid.capacity) return 'Überlast'
      return 'Ohne Verbraucher'
    }
    if (!catalog[b.kind].mw)
      return b.kind === 'generator'
        ? this.loads.get(b.id)! > 40
          ? 'Überlast'
          : 'Liefert Strom'
        : 'Passiv'
    if (this.blocked(b)) return 'Durch Regler gesperrt'
    if (!this.powered(b)) return 'Kein Strom'
    if (b.kind === 'research_lab') return 'Forschungsstation'
    if (b.kind === 'water_pump' || b.kind === 'oil_pump') {
      const fluid = this.pumpFluid(b)
      if (!fluid) return 'Kein Vorkommen'
      return (b.fluid?.[fluid] ?? 0) >= fluidLimits.pumpBuffer ? 'Puffer voll' : 'Fördert'
    }
    const r = this.process(b)
    if (!r) return 'Rezept fehlt'
    if (b.job) return 'Arbeitet'
    if (outputFull(b, r)) {
      const blocked = items.filter((k) => (b.output[k] ?? 0) + (r.output[k] ?? 0) > limits.buffer)
      return blocked.some((k) => !this.connected(b, k)) ? 'Ausgang ohne Anschluss' : 'Output blockiert'
    }
    if (!fluidOutRoom(b, r)) return 'Fluidausgang blockiert'
    if (!affords(b.input, r.input)) return 'Wartet auf Input'
    return fluidInFed(b, r) ? 'Bereit' : 'Wartet auf Fluid'
  }
  // The fluid under a pump if it matches the pump (D-38, D-39).
  protected pumpFluid(b: Building): Fluid | null {
    const f = pumpFluid[b.kind]
    return f && fluidAt(b.x, b.z) === f ? f : null
  }
  // An out port that may emit k leads into a building that accepts from it.
  private connected(b: Building, k: Item) {
    return outPorts(b).some((port) => {
      if (port.item && port.item !== k) return false
      const [dx, dz] = directions[port.dir]
      const dest = this.at(port.x + dx, port.z + dz)
      return Boolean(dest && accepts(dest, port.x + dx, port.z + dz, (port.dir + 2) % 4))
    })
  }
  rate(b: Building) {
    return (this.history.get(b.id) ?? []).reduce(
      (s, e) => s + (e.tick > this.tick - 600 ? e.count : 0),
      0,
    )
  }
  fluidRate(b: Building, fluid: Fluid) {
    return (this.history.get(b.id) ?? []).reduce(
      (ml, e) => ml + (e.tick > this.tick - 600 ? (e.fluid?.[fluid] ?? 0) : 0),
      0,
    ) / 1000
  }
  protected completed(_b: Building) {
    return
  }
  private produce(b: Building) {
    if (!catalog[b.kind].mw || !this.powered(b) || this.blocked(b)) return
    const r = this.process(b)
    if (!r) return
    if (b.job) {
      if (--b.job.remaining > 0) return
      add(b.output, r.output)
      if (Object.keys(r.fluidOut).length) addFluid(bagOf(b), r.fluidOut)
      add(this.produced, r.output)
      this.ledger.push({
        tick: this.tick,
        id: b.id,
        kind: b.kind,
        recipe: b.recipe,
        output: r.output,
        consumed: b.job.consumed,
        fluidIn: b.job.fluid,
        fluidOut: r.fluidOut,
      })
      b.job = null
      this.completed(b)
      const history = (this.history.get(b.id) ?? []).filter((e) => e.tick > this.tick - 600)
      history.push({ tick: this.tick, count: total(r.output), fluid: r.fluidOut })
      this.history.set(b.id, history)
    }
    if (affords(b.input, r.input) && !outputFull(b, r) && fluidOutRoom(b, r) && fluidInFed(b, r)) {
      add(b.input, r.input, -1)
      b.job = { consumed: { ...r.input }, remaining: r.ticks }
      if (Object.keys(r.fluidIn).length) {
        addFluid(bagOf(b), r.fluidIn, -1)
        b.job.fluid = { ...r.fluidIn }
      }
    }
  }
  // Burns one coal per 100 ticks in each generator of a running network (D-24).
  private fuel(burn = true) {
    this.running.clear()
    for (const [id, load] of this.gridLoad) {
      const gens = this.gridGenerators
        .get(id)!
        .filter((g) => (g.burn ?? 0) > 0 || (g.input.coal ?? 0) > 0)
      if (!load || load > limits.power * gens.length) continue
      this.running.add(id)
      if (!burn) continue
      for (const g of gens)
        if (!g.burn) {
          add(g.input, { coal: 1 }, -1)
          g.burn = limits.burn
        }
      for (const g of gens) g.burn!--
    }
  }
  step() {
    if (this.ledgerStart === null) this.ledgerStart = this.tick
    this.tick++
    if (this.tick % 600 === 0) {
      const cutoff = this.tick - historyTicks
      this.ledger.splice(0, this.ledger.filter((e) => e.tick <= cutoff).length)
      for (const [id, history] of this.pumpHistory)
        if (history.last <= cutoff) this.pumpHistory.delete(id)
    }
    this.power()
    this.fuel()
    for (const b of this.sorted()) this.produce(b)
    this.moveFluid()
    if (this.tick % 5 === 0) this.transfer(false)
    else if (this.tick % 5 === 2) this.transfer(true)
    // D-48: freight phase after the belts, before the controllers.
    stepFreight(this)
    this.signals()
  }
  pumpProduction(window: 600 | 3000, kind?: Kind) {
    const result: { id: number; fluid: Fluid; ml: number }[] = []
    for (const [id, history] of this.pumpHistory) {
      if (kind && kind !== history.kind) continue
      let ml = 0
      const from = Math.max(history.first, this.tick - window + 1)
      for (let tick = from; tick <= history.last; tick++) ml += history.samples[tick % historyTicks]
      if (ml) result.push({ id, fluid: history.fluid, ml })
    }
    return result
  }
  // Pumps fill first, then every network is planned on the same snapshot and only then booked (D-38).
  private moveFluid() {
    const networks = this.fluidNetworks()
    if (!this.pumpList.length && !networks.length) return
    for (const b of this.pumpList) {
      const fluid = this.pumpFluid(b)
      if (!fluid) continue
      const bag = bagOf(b)
      const ml = this.powered(b) && !this.blocked(b) && !Object.keys(bag).some((f) => f !== fluid)
        ? Math.min(fluidLimits.pump, fluidLimits.pumpBuffer - (bag[fluid] ?? 0))
        : 0
      if (ml) addFluid(bag, { [fluid]: ml })
      let history = this.pumpHistory.get(b.id)
      if (!history && ml) {
        history = { kind: b.kind, fluid, first: this.tick, last: this.tick, samples: new Uint16Array(historyTicks) }
        this.pumpHistory.set(b.id, history)
      }
      if (history) {
        history.samples[this.tick % historyTicks] = ml
        history.last = this.tick
      }
    }
    applyChanges(networks.flatMap((net) => flowNetwork(net)))
  }
  // Fluid of a building goes to tanks of its networks first, same fluid before empty tanks (D-40).
  // The rest is the spill. Plans on the cached networks; nothing is booked here.
  private drainPlan(b: Building, removing = false) {
    const content: FluidBag = { ...(b.fluid ?? {}) }
    if (b.job?.fluid) addFluid(content, b.job.fluid)
    const moves: Change[] = []
    const toTanks: FluidBag = {}
    if (!Object.keys(content).length) return { moves, toTanks, spilled: content }
    const found = new Map<number, Building>()
    const portTanks = new Map<Fluid, Set<number>>()
    const touched: FluidNetwork[] = []
    const recipe = b.recipe && recipes[b.recipe]
    for (const net of this.fluidNetworks()) {
      const endpoints = net.endpoints.filter((e) => e.b === b)
      if (!endpoints.length) continue
      touched.push(net)
      for (const tank of net.tanks) if (tank !== b) found.set(tank.id, tank)
      if (recipe)
        for (const e of endpoints) {
          if (e.io === 'both') continue
          const medium = recipeFluidAt(recipe, e.io, e.k)
          if (!medium) continue
          const matching = portTanks.get(medium) ?? new Set<number>()
          for (const tank of net.tanks) matching.add(tank.id)
          portTanks.set(medium, matching)
        }
    }
    const tanks = [...found.values()].sort((x, y) => x.id - y.id)
    const work = new Map(tanks.map((t) => [t, { ...t.fluid }]))
    const allowed = new Map<Building, Set<Fluid>>()
    // Removing a tank may split its network. Judge each surviving part independently.
    const groups = removing && b.kind === 'tank' && tanks.length > 1
      ? buildNetworks(this.sorted().filter((t) => t !== b))
      : touched
    for (const group of groups) {
      const members = group.tanks.filter((t) => work.has(t))
      const media = new Set(members.flatMap((t) => Object.keys(work.get(t)!) as Fluid[]))
      for (const tank of members) allowed.set(tank, media)
    }
    function book(fluid: Fluid, matches: (t: Building, bag: FluidBag) => boolean) {
      for (const t of tanks) {
        const left = content[fluid] ?? 0
        if (!left) break
        const bag = work.get(t)!
        if (!matches(t, bag)) continue
        const media = allowed.get(t)
        if (media?.size && (media.size !== 1 || !media.has(fluid))) continue
        const ml = Math.min(left, fluidLimits.tank - (bag[fluid] ?? 0))
        if (!ml) continue
        addFluid(bag, { [fluid]: ml })
        media?.add(fluid)
        moves.push({ b: t, fluid, ml })
        addFluid(toTanks, { [fluid]: ml })
        addFluid(content, { [fluid]: ml }, -1)
      }
    }
    // Reserve compatible tanks first, then empty ones on the recipe port before off-port spare tanks.
    for (const f of fluids) book(f, (_, bag) => Boolean(bag[f]))
    for (const f of fluids) book(f, (t, bag) => !Object.keys(bag).length && Boolean(portTanks.get(f)?.has(t.id)))
    for (const f of fluids) book(f, (_, bag) => !Object.keys(bag).length)
    return { moves, toTanks, spilled: content }
  }
  // The former footprint takes the spill evenly; the remainder goes to the first cells. Water seeps away.
  private spillOn(b: Building, spilled: FluidBag) {
    const cells = footprint(b)
    for (const f of fluids) {
      const ml = spilled[f] ?? 0
      if (!ml || f === 'water') continue
      cells.forEach((c, i) => {
        const part = Math.floor(ml / cells.length) + (i < ml % cells.length ? 1 : 0)
        if (!part) return
        const key = c.z * WIDTH + c.x,
          bag = this.spills.get(key) ?? {}
        addFluid(bag, { [f]: part })
        this.spills.set(key, bag)
      })
    }
    this.revision++
  }
  // D-49/D-50: a road cell under a moving truck, or a track cell under an active train, stays until the vehicle is parked.
  protected override blockedByTraffic(b: Building) {
    const road = b.kind === 'road' || b.kind === 'rail_crossing',
      rail = b.kind === 'rail_track' || b.kind === 'rail_crossing'
    return this.vehicles.some((v) => (v.wagons === 0 ? road && this.truckMoving(v) : rail && this.trainActive(v)) && this.onRoute(b, v.route))
  }
  private truckMoving(v: Vehicle) {
    if (v.order === null) return v.arrivalTick !== null
    const o = this.orders.find((x) => x.id === v.order)!
    return o.status === 'transit' || o.status === 'returning'
  }
  // A train holds its block from its order until it is back at the source (D-50).
  private trainActive(v: Vehicle) {
    return v.order !== null || v.arrivalTick !== null
  }
  private onRoute(b: Building, routeId: number) {
    const r = this.routes.find((x) => x.id === routeId)!,
      path = roadPath(this, this.buildings.get(r.source)!, this.buildings.get(r.destination)!)
    return Boolean(path?.some((c) => c.x === b.x && c.z === b.z))
  }
  override demolitionQuote(id: number, range: number) {
    const quote = super.demolitionQuote(id, range)
    if (quote.result === 'missing' || quote.result === 'range' || quote.result === 'orders' || quote.result === 'traffic') return quote
    const plan = this.drainPlan(quote.building, true)
    return { ...quote, toTanks: plan.toTanks, spilled: plan.spilled }
  }
  override demolish(id: number, range: number): Result {
    const b = this.buildings.get(id),
      plan = b && this.drainPlan(b, true)
    const result = super.demolish(id, range)
    if (result === 'ok' && b?.kind === 'signal_sensor') {
      for (const c of this.sorted()) if (c.kind === 'signal_controller' && c.rule!.sensor === id) c.rule!.sensor = null
      this.signalRevision++
    }
    if (result !== 'ok' || !b || !plan) return result
    applyChanges(plan.moves)
    this.spillOn(b, plan.spilled)
    return 'ok'
  }
  // A machine that holds fluid can only change its recipe if the fluid fits into tanks (D-40).
  override recipeChangeQuote(b: Building, id: Recipe) {
    const quote = super.recipeChangeQuote(b, id)
    if (quote.result !== 'ok' || b.recipe === id || (!b.job?.fluid && !Object.keys(b.fluid ?? {}).length))
      return quote
    const { toTanks, spilled } = this.drainPlan(b)
    if (Object.keys(spilled).length) return { result: 'drain' } as const
    return { ...quote, toTanks }
  }
  override setRecipe(b: Building, id: Recipe, clearBuffers = false): Result {
    if (b.recipe === id || (!b.job?.fluid && !Object.keys(b.fluid ?? {}).length))
      return super.setRecipe(b, id, clearBuffers)
    const quote = this.recipeChangeQuote(b, id)
    if (quote.result !== 'ok') return quote.result
    const { moves } = this.drainPlan(b)
    const result = super.setRecipe(b, id, clearBuffers)
    if (result !== 'ok') return result
    applyChanges(moves)
    b.fluid = {}
    return 'ok'
  }
  // Each network the building touches with another building: its medium, whether it is mixed and the flow in L/min (600 ticks, mL).
  fluidStatus(b: Building) {
    return this.fluidNetworks()
      .filter((net) => net.endpoints.some((e) => e.b === b) && net.endpoints.some((e) => e.b !== b))
      .map((net) => ({
        medium: net.medium, mixed: net.mixed, perMinute: net.moved * 0.6,
        ports: net.endpoints.filter((e) => e.b === b).map((e) => e.port),
      }))
  }
  // The main phase moves every belt. The extra phase (tick mod 5 = 2) moves only Mk2 belts and
  // deliveries into Mk2 belts, so a Mk2 link moves twice per 5 ticks (D-27).
  private transfer(fast: boolean) {
    if (fast) {
      for (const id of this.advanced) {
        const kind = this.buildings.get(id)?.kind
        if (kind && fastBelt(kind)) this.advanced.delete(id)
      }
      const kept = this.handoffs.filter((h) => !fastBelt(h.from.kind) && !fastBelt(h.to.kind))
      this.handoffs.length = 0
      this.handoffs.push(...kept)
    } else {
      this.advanced.clear()
      this.handoffs.length = 0
    }
    const reserved = new Set<number>(),
      moves: (() => void)[] = []
    const mergerOffers = new Map<number, { priority: number; move: () => void }>()
    for (const b of this.sorted()) {
      if (fast && (b.kind === 'belt' || b.kind === 'curve')) continue
      if (b.slots.length === 2 && b.slots[0] && !b.slots[1]) {
        const item = b.slots[0]
        moves.push(() => {
          b.slots[0] = null
          b.slots[1] = item
          this.advanced.add(b.id)
        })
      }
      const slot = b.slots.length - 1
      const ports = outPorts(b)
      for (let i = 0; i < ports.length; i++) {
        const index = ((b.kind === 'splitter' ? b.cursor : 0) + i) % ports.length,
          port = ports[index],
          dir = port.dir,
          [dx, dz] = directions[dir],
          item = this.portItem(b, port),
          dest = this.at(port.x + dx, port.z + dz)
        if (
          !item ||
          !dest ||
          reserved.has(dest.id) ||
          (fast && !fastBelt(b.kind) && !fastBelt(dest.kind)) ||
          (b.kind === 'splitter' && this.routeBlocked(b, index)) ||
          (dest.kind === 'merger' && this.routeBlocked(dest, mergerInputs(dest.rotation).indexOf((dir + 2) % 4))) ||
          !accepts(dest, port.x + dx, port.z + dz, (dir + 2) % 4) ||
          !this.canReceive(dest, item)
        )
          continue
        const move = () => {
          if (slot >= 0) b.slots[slot] = null
          else if (b.queue) b.queue.shift()
          else if (b.kind === 'storage' || isDepot(b.kind)) add(b.input, { [item]: 1 }, -1)
          else add(b.output, { [item]: 1 }, -1)
          if (dest.slots.length) {
            dest.slots[0] = item
          } else if (dest.queue) {
            dest.queue.push(item)
          } else {
            add(dest.input, { [item]: 1 })
            if (dest.kind === 'storage' || dest.kind === 'polymer_depot') add(this.stored, { [item]: 1 })
          }
          this.handoffs.push({ from: b, to: dest, direction: dir, item, x: port.x, z: port.z })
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
  private signalLists() {
    if (this.signalCache === this.revision) return
    this.signalCache = this.revision
    const sorted = this.sorted()
    this.sensorList = sorted.filter((b) => b.kind === 'signal_sensor')
    this.controllerList = sorted.filter((b) => b.kind === 'signal_controller')
  }
  // Candidates per switched building, by route and then decision order (D-46).
  gates() {
    if (this.gateKey[0] !== this.revision || this.gateKey[1] !== this.signalRevision) {
      this.gateKey = [this.revision, this.signalRevision]
      this.gateMap.clear()
      this.signalLists()
      for (const c of this.controllerList) {
        const target = facing(this, c)
        if (!target || !switchOf(target)) continue
        const list = this.gateMap.get(target.id) ?? []
        list.push({ route: routeOf(c, target), controller: c, open: effective(c) })
        this.gateMap.set(target.id, list)
      }
      for (const list of this.gateMap.values())
        list.sort((p, q) => p.route - q.route || decisionOrder(p.controller, q.controller))
    }
    return this.gateMap
  }
  blocked(b: Building) {
    const first = this.gates().get(b.id)?.[0]
    return first !== undefined && !first.open && switchOf(b) === 'machine'
  }
  routeBlocked(b: Building, route: number) {
    const first = this.gates().get(b.id)?.find((g) => g.route === route)
    return first !== undefined && !first.open
  }
  gateOf(b: Building) {
    return this.gates().get(b.id) ?? []
  }
  // Sensors read first, then controllers decide on that snapshot (D-46).
  private signals() {
    this.signalLists()
    if (!this.sensorList.length && !this.controllerList.length) return
    for (const s of this.sensorList) {
      const t = facing(this, s)
      if (t && measureOf(t) === 'load' && t.job && this.powered(t) && !this.blocked(t)) s.busy = (s.busy ?? 0) + 1
      if (this.tick % 100 === 0) {
        s.level = s.busy ?? 0
        s.busy = 0
      }
    }
    const snapshot = new Map<number, number | null>()
    for (const s of this.sensorList) snapshot.set(s.id, readingOf(this, s).value)
    let changed = false
    for (const c of this.controllerList) {
      const rule = c.rule!,
        value = rule.sensor === null ? null : (snapshot.get(rule.sensor) ?? null)
      const on = stepRule(rule, value, c.on!)
      if (on !== c.on) {
        c.on = on
        changed = true
      }
    }
    if (changed) this.signalRevision++
  }
  setRule(b: Building, patch: Partial<Rule>): Result {
    if (this.buildings.get(b.id) !== b || b.kind !== 'signal_controller') return 'missing'
    if (typeof patch.sensor === 'number' && this.buildings.get(patch.sensor)?.kind !== 'signal_sensor') return 'sensor'
    const rule = { ...b.rule!, ...patch }
    if (!validRule(rule)) return 'rule'
    b.rule = rule
    this.signalRevision++
    return 'ok'
  }
  setSensorItem(b: Building, item: Item | null): Result {
    if (this.buildings.get(b.id) !== b || b.kind !== 'signal_sensor') return 'missing'
    if (item !== null && !items.includes(item)) return 'recipe'
    b.item = item
    this.signalRevision++
    return 'ok'
  }
  signalInfo(b: Building) {
    if (b.kind === 'signal_sensor')
      return {
        ...readingOf(this, b),
        readers: this.sorted().filter((c) => c.kind === 'signal_controller' && c.rule?.sensor === b.id),
      }
    if (b.kind !== 'signal_controller') return null
    const target = facing(this, b),
      sensed = sensedBy(this, b)
    let decider: Building | null = null
    if (target) decider = this.gates().get(target.id)?.find((g) => g.route === routeOf(b, target))?.controller ?? null
    const decides = decider === b
    return {
      target,
      switch: target ? switchOf(target) : null,
      sensor: sensed?.sensor ?? null,
      value: sensed?.value ?? null,
      unit: sensed?.unit ?? null,
      effective: effective(b),
      decides,
      overruledBy: decides ? null : decider,
      cause: causeOf(b, target, sensed),
    }
  }
  bufferBlocked(b: Building) {
    const item = b.queue?.[0]
    if (!item) return false
    const [dx, dz] = directions[b.rotation]
    const dest = this.at(b.x + dx, b.z + dz)
    return !dest || !connectsOutput(b, dest, b.rotation) || !this.canReceive(dest, item)
  }
  portItem(b: Building, port: Port): Item | null {
    const slot = b.slots.length - 1
    if (slot >= 0) return b.slots[slot]
    if (b.queue) return b.queue[0] ?? null
    if (b.kind === 'storage' || isDepot(b.kind)) return this.outletItem(b)
    if (port.item) return b.output[port.item] ? port.item : null
    return items.find((k) => b.output[k]) ?? null
  }
  private outletItem(b: Building): Item | null {
    // D-48: reserved goods of a freight depot never leave by belt.
    const kept: Bag = isDepot(b.kind) ? this.reserved(b.id) : {}
    const free = (k: Item) => (b.input[k] ?? 0) - (kept[k] ?? 0)
    if (b.outlet === 'all') return items.find((k) => free(k) > 0) ?? null
    if (b.outlet && free(b.outlet) > 0) return b.outlet
    return null
  }
  private canReceive(b: Building, item: Item) {
    if (b.slots.length) return b.slots[0] === null
    if (b.queue) return b.queue.length < limits.transit
    if (b.kind === 'storage') return total(b.input) < limits.storage
    if (isDepot(b.kind)) return (b.item == null || b.item === item) && total(b.input) < depotSpec[b.kind].capacity
    if (b.kind === 'polymer_depot') return Object.hasOwn(polymerGoal, item) && total(b.input) < limits.storage
    if (b.kind === 'coal_generator') return item === 'coal' && (b.input.coal ?? 0) < limits.fuel
    return Boolean(
      b.recipe && recipes[b.recipe].input[item] && (b.input[item] ?? 0) < limits.buffer,
    )
  }
}
