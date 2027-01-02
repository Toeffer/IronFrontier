import { nextCell, wayTo } from '../core/planet-ground'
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
  type Placement,
  type Job,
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
  kitContents,
  limits,
  type Bag,
  type Item,
  type Kind,
  type Recipe,
  recipes,
} from '../data/catalog'
import { addFluid, fluidLimits, fluids, pumpFluid, recipeFluidAt, type Fluid, type FluidBag } from '../data/fluids'
import { depositAt, fluid, ore } from '../core/terrain-access'
import { flatIndex } from '../core/world-spec'
import { regionOf, type Region } from '../data/regions'
import { polymerGoal } from '../data/chemistry'
import { applyChanges, bagOf, buildNetworks, flowNetwork, type Change, type FluidNetwork } from './fluids'
import { causeOf, effective, facing, measureOf, readingOf, routeOf, sensedBy, stepRule, switchOf, validRule } from './signals'
import { stepFreight, trainConflict } from './freight'
import { stepTrip } from './exploration-trip'
import { hubGoods, settlementSpec } from './settlement'
import { roadPath } from './roads'
import { planTransfers } from './grid-links'
import { civilizationTruck } from '../data/civilization'
import { depotSpec, isDepot } from '../data/vehicles'
import { bankSpec, coolingPerTick, fuelBurnTicks, KJ_PER_MW_TICK, spentOutputLimit, spentStoreLimit, type EnergySpec } from './energy'
// x, z: the sending port's own cell (2x2 buildings send from a cell other than the anchor).
export type Handoff = { from: Building; to: Building; direction: number; item: Item; x: number; z: number }
const historyTicks = 3000
// V0.7 (D-52): a bank stores 90 kJ per MW·tick when charging and gives 100 kJ when discharging.
const chargeKJ = (KJ_PER_MW_TICK * bankSpec.chargeEfficiency) / 100
// A shed class is switched back on only when the banks can carry it for a minute (600 ticks, D-52).
const admitKJ = KJ_PER_MW_TICK * 600
// V0.7 (D-57): consumers are served in the order [priority, id]; a network keeps the key of its last served consumer.
export type GridKey = [number, number]
// Per network and tick: MW served, the key of the last served consumer, and bank charge moved (MW).
// ready: the reactors that are cooled and can burn this tick (D-54).
type GridPlan = { served: number; servedKey: GridKey | null; charged: number; discharged: number; ready: Building[]; transfer: number; capacity: number }
// Foundations meters fuel in kJ. Legacy generators supply their full capacity while fuelled.
function generatorEnergy(g: Building, foundations: boolean, spec: EnergySpec) {
  if (g.kind !== 'generator' && g.kind !== 'coal_generator') return 0
  if (!foundations) {
    const fuelled = g.kind === 'generator' || g.burn || g.input.coal
    return fuelled ? limits.power * KJ_PER_MW_TICK : 0
  }
  const { fuel, tickLimit } = storedFuel(g, spec)
  return Math.min(tickLimit, (g.burn ?? 0) + fuel)
}
// Energy in the fuel buffer of a foundations generator, and what it burns per tick at full output.
function storedFuel(g: Building, spec: EnergySpec) {
  const biomass = g.kind === 'generator'
  return {
    fuel: biomass ? (g.input.biomass ?? 0) * spec.biomassFuel : (g.input.coal ?? 0) * spec.coalFuel + (g.input.fuel_canister ?? 0) * spec.canisterFuel,
    tickLimit: (biomass ? spec.biomass : spec.coal) * KJ_PER_MW_TICK,
  }
}
function conveyor(b: Building) {
  return b.slots.length > 0 || b.kind === 'buffer'
}
// Consumers are served in this order; the shed ones are the last ones.
function gridOrder(x: Building, y: Building) {
  return (x.gridPriority ?? 5) - (y.gridPriority ?? 5) || x.id - y.id
}
// True when consumer b comes at or before the key in the order.
function atMost(b: Building, key: GridKey) {
  const p = b.gridPriority ?? 5
  return p < key[0] || (p === key[0] && b.id <= key[1])
}
type PumpHistory = { kind: Kind; fluid: Fluid; region: Region; first: number; last: number; samples: Uint16Array }

const heaped = { ...recipes.make_steel, output: { steel_ingot: recipes.make_steel.output.steel_ingot } as Bag }
const fuelRoom = 100
// D-102: fluid outputs that burn in the flare as long as another product of the same recipe still has room.
const flares: Partial<Record<Recipe, Fluid[]>> = { make_plastic: ['residue'], refine_crude: ['light_oil', 'heavy_oil'] }
export function flareable(recipe: Recipe | null, fluid: Fluid) {
  return Boolean(recipe && flares[recipe]?.includes(fluid))
}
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
  private beltRevision = -1
  private readonly beltMotors = new Map<Building, Building[]>()
  private powerRevision = -1
  private powerSignal = -1
  // Bumped when a controller switches and by every signal command (D-46).
  signalRevision = 0
  private signalCache = -1
  private sensorList: Building[] = []
  private controllerList: Building[] = []
  private gateKey = [-1, -1]
  private gateMap = new Map<number, { route: number; controller: Building; open: boolean }[]>()
  // Networks (D-24 wired, D-57 local): building id to network id, the smallest member id (local: the smallest generator id).
  readonly network = new Map<number, number>()
  // 0.7.2 (D-57, N2): area member building id to the pole whose area it lies in. Derived by power(), not saved.
  readonly areaPole = new Map<number, number>()
  readonly gridLoad = new Map<number, number>()
  readonly gridGenerators = new Map<number, Building[]>()
  // V0.7 (D-52): unblocked consumers and storage banks per network, and the plan of the last dispatch.
  readonly gridConsumers = new Map<number, Building[]>()
  readonly gridBanks = new Map<number, Building[]>()
  readonly gridPlan = new Map<number, GridPlan>()
  // D-100 (Z5): power the grids served last tick, in the grid unit (kW in the industrial profile). Idle plants count nothing.
  get usedPower() {
    let sum = 0
    for (const plan of this.gridPlan.values()) sum += plan.served
    return sum
  }
  private readonly generating = new Set<number>()
  // Signed MW per lower pole id. Positive means a → b.
  readonly linkFlow = new Map<number, number>()
  // V0.7 (D-54): reactors and cooling stations per network, in id order.
  readonly gridReactors = new Map<number, Building[]>()
  readonly gridCooling = new Map<number, Building[]>()
  private reactors: Building[] = []
  readonly running = new Set<number>()
  // V0.7 (D-52, D-57): the key of the last consumer each network served. Saved, so a reload dispatches like the run it came from.
  lastServed = new Map<number, GridKey>()
  readonly history = new Map<number, { tick: number; count: number; fluid?: FluidBag }[]>()
  readonly stored: Bag = {}
  readonly produced: Bag = {}
  // Completed jobs of the last 3000 ticks for the statistics (D-28). Not saved.
  readonly ledger: {
    tick: number; id: number; kind: Kind; recipe: Recipe | null; region: Region
    output: Bag; consumed: Bag; fluidOut?: FluidBag; fluidIn?: FluidBag
  }[] = []
  ledgerStart: number | null = null
  private fluidRevision = -1
  private fluidList: FluidNetwork[] = []
  private pumpList: Building[] = []
  private readonly pumpHistory = new Map<number, PumpHistory>()
  // V0.8 (D-59): housing modules, cached per revision like fluidNetworks(); the settlement reads them every tick.
  private housingRevision = -1
  private housingList: Building[] = []
  housingModules(): readonly Building[] {
    if (this.housingRevision !== this.revision) {
      this.housingRevision = this.revision
      this.housingList = this.sorted().filter((b) => b.kind === 'housing_module')
    }
    return this.housingList
  }
  // Cached per revision like power(); medium, mixed and moved are set by the last tick.
  fluidNetworks(): readonly FluidNetwork[] {
    if (this.fluidRevision !== this.revision) {
      this.fluidRevision = this.revision
      const sorted = this.sorted()
      this.fluidList = buildNetworks(sorted, this.spec)
      this.pumpList = sorted.filter((b) => b.kind === 'water_pump' || b.kind === 'oil_pump')
    }
    return this.fluidList
  }
  power() {
    if (this.powerRevision === this.revision && this.powerSignal === this.signalRevision) return
    this.powerRevision = this.revision
    this.powerSignal = this.signalRevision
    this.network.clear()
    this.areaPole.clear()
    this.gridLoad.clear()
    this.gridGenerators.clear()
    this.gridConsumers.clear()
    this.gridBanks.clear()
    this.gridReactors.clear()
    this.gridCooling.clear()
    this.reactors = this.sorted().filter((b) => b.kind === 'reactor')
    const adjacent = new Map<number, number[]>()
    for (const [a, b] of this.lines) {
      adjacent.set(a, [...(adjacent.get(a) ?? []), b])
      adjacent.set(b, [...(adjacent.get(b) ?? []), a])
    }
    const register = (id: number, parts: Building[]) => {
      const consumers = parts.filter((m) => catalog[m.kind].mw > 0 && !this.blocked(m)).sort((x, y) => x.id - y.id)
      this.gridLoad.set(
        id,
        consumers.reduce((sum, m) => sum + this.loadOf(m), 0),
      )
      this.gridConsumers.set(id, consumers)
      this.gridBanks.set(
        id,
        parts.filter((m) => m.kind === 'storage_bank').sort((x, y) => x.id - y.id),
      )
      this.gridGenerators.set(
        id,
        parts.filter((m) => m.kind === 'coal_generator' || m.kind === 'generator').sort((x, y) => x.id - y.id),
      )
      this.gridReactors.set(
        id,
        parts.filter((m) => m.kind === 'reactor').sort((x, y) => x.id - y.id),
      )
      this.gridCooling.set(
        id,
        parts.filter((m) => m.kind === 'cooling_station').sort((x, y) => x.id - y.id),
      )
    }
    // Wired networks (D-24). Pole areas below add members, so registration waits until they are known.
    const parts = new Map<number, Building[]>()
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
      parts.set(b.id, members.map((id) => this.buildings.get(id)!))
    }
    // 0.7.2 (D-57, N2): an unwired usable building in a pole's 5 × 5 area joins the network of the smallest such pole.
    // Area members add no links, so they never merge pole networks. A pole without lines is its own network.
    if (!this.foundations) {
      const poles = this.sorted().filter((b) => b.kind === 'power_pole')
      for (const b of this.sorted()) {
        const usable = b.kind === 'coal_generator' || b.kind === 'storage_bank' || b.kind === 'reactor' || catalog[b.kind].mw > 0
        if (!usable || this.network.has(b.id)) continue
        const size = catalog[b.kind].size,
          pole = poles.find((p) => b.x < p.x + 3 && b.x + size > p.x - 2 && b.z < p.z + 3 && b.z + size > p.z - 2)
        if (!pole) continue
        const id = this.network.get(pole.id) ?? pole.id
        if (!parts.has(id)) parts.set(id, [pole])
        this.network.set(pole.id, id)
        this.network.set(b.id, id)
        this.areaPole.set(b.id, pole.id)
        parts.get(id)!.push(b)
      }
    }
    for (const [id, members] of parts) register(id, members)
    if (!this.foundations) this.localNetworks(register)
    for (const id of this.history.keys()) if (!this.buildings.has(id)) this.history.delete(id)
    // Fresh network state for the UI right after a load or a line change, without burning fuel.
    this.fuel(false)
  }
  private localNetworks(register: (id: number, parts: Building[]) => void) {
    // 0.7.2 (D-57): radius generators and the unwired consumers in their range form local networks, one per group.
    // A group's id is its smallest generator id, which no wired network has, because generators are never wired.
    const generators = this.sorted().filter((b) => b.kind === 'generator'),
      near = new Map<number, Building[]>()
    for (const g of generators) near.set(g.id, [])
    for (const b of this.sorted()) {
      const load = this.loadOf(b)
      if (!load || this.network.has(b.id)) continue
      // Half-cell centres in metres: (x + size/2) * cellMeters; the squared distance is then already in metres².
      const cm = this.spec.cellMeters,
        cx = (b.x + catalog[b.kind].size / 2) * cm,
        cz = (b.z + catalog[b.kind].size / 2) * cm
      for (const g of generators) {
        const gx = (g.x + catalog[g.kind].size / 2) * cm,
          gz = (g.z + catalog[g.kind].size / 2) * cm,
          way = wayTo(this.spec, { x: gx, z: gz }, { x: cx, z: cz }),
          d = way.dx ** 2 + way.dz ** 2
        if (d > limits.radius ** 2) continue
        near.get(g.id)!.push(b)
        near.set(b.id, [...(near.get(b.id) ?? []), g])
      }
    }
    const claimed = new Set<number>()
    for (const g of generators) {
      if (claimed.has(g.id)) continue
      const members = [g]
      claimed.add(g.id)
      for (let i = 0; i < members.length; i++)
        for (const next of near.get(members[i].id)!)
          if (!claimed.has(next.id)) {
            claimed.add(next.id)
            members.push(next)
          }
      for (const m of members) this.network.set(m.id, g.id)
      register(g.id, members)
    }
  }
  powered(b: Building) {
    this.power()
    const network = this.network.get(b.id),
      key = network === undefined ? null : this.gridPlan.get(network)!.servedKey
    return key !== null && atMost(b, key)
  }
  // Members with mw > 0 and the capacity of the generators that are burning or hold coal.
  grid(b: Building) {
    this.power()
    const id = this.network.get(b.id)
    if (id === undefined) return null
    // Status texts ask every frame for every generator: the two lists over the whole network are built only on demand.
    const generators = this.gridGenerators.get(id)!,
      consumers = () => [...this.network]
        .filter(([, n]) => n === id)
        .map(([member]) => this.buildings.get(member)!)
        .filter((m) => catalog[m.kind].mw > 0)
        .sort((x, y) => x.id - y.id),
      fuelled = () => generators.filter((g) => generatorEnergy(g, this.foundations, this.energySpec) > 0).length
    const plan = this.gridPlan.get(id)!,
      load = this.gridLoad.get(id)!,
      banks = this.gridBanks.get(id)!
    return {
      id,
      load,
      capacity: this.foundations || plan.transfer ? plan.capacity : limits.power * fuelled() + this.energySpec.reactor * plan.ready.length,
      transfer: plan.transfer,
      running: this.running.has(id),
      generators,
      get fuelled() {
        return fuelled()
      },
      reactors: this.gridReactors.get(id)!,
      ready: plan.ready,
      get consumers() {
        return consumers()
      },
      served: plan.served,
      shed: load - plan.served,
      charged: plan.charged,
      discharged: plan.discharged,
      stored: banks.reduce((sum, bank) => sum + bank.charge!, 0),
      storedMax: banks.length * this.energySpec.bank.capacity,
      banks,
    }
  }
  // Z6: ticks a generator still runs at full output on its ember and buffer; Infinity for everything else.
  fuelTicks(b: Building) {
    if (!this.foundations || (b.kind !== 'generator' && b.kind !== 'coal_generator')) return Infinity
    const { fuel, tickLimit } = storedFuel(b, this.energySpec)
    return ((b.burn ?? 0) + fuel) / tickLimit
  }
  generationCapacity(b: Building) {
    this.power()
    if (this.foundations && !this.network.has(b.id)) return 0
    if (b.kind === 'reactor') return this.grid(b)?.ready.includes(b) ? this.energySpec.reactor : 0
    return generatorEnergy(b, this.foundations, this.energySpec) / KJ_PER_MW_TICK
  }
  // V0.7 (D-52): read on every tick by fuel(), so no network rebuild is needed. 5 is the default and is not stored.
  setGridPriority(b: Building, priority: number): Result {
    if (this.buildings.get(b.id) !== b || !catalog[b.kind].mw || !this.grid(b)) return 'missing'
    if (priority === 5) delete b.gridPriority
    else b.gridPriority = priority
    return 'ok'
  }
  // V0.7.1 (D-56): a building off the grid draws nothing and does no work; buffers, recipe and job stay.
  setOff(b: Building, off: boolean): Result {
    if (this.buildings.get(b.id) !== b || !catalog[b.kind].mw) return 'missing'
    if (off) b.off = true
    else delete b.off
    this.revision++
    return 'ok'
  }
  // V0.7 (D-54): a cooling station is ready when its network served its class last tick and it holds 100 mL water.
  // Only saved state decides, so a reload gives the same readiness as the run it came from.
  private coolingReady(s: Building) {
    const network = this.network.get(s.id)
    return (
      network !== undefined &&
      this.lastServed.has(network) &&
      atMost(s, this.lastServed.get(network)!) &&
      !this.blocked(s) &&
      (s.fluid?.water ?? 0) >= coolingPerTick
    )
  }
  // Ready stations cover reactors one each in id order; a reactor without a station is not cooled.
  private coolingCover(id: number) {
    const stations = (this.gridCooling.get(id) ?? []).filter((s) => this.coolingReady(s))
    return new Map((this.gridReactors.get(id) ?? []).slice(0, stations.length).map((r, i) => [r, stations[i]]))
  }
  // The cooling station that cools reactor b now, or null.
  coolingOf(b: Building): Building | null {
    this.power()
    const network = this.network.get(b.id)
    return network === undefined ? null : (this.coolingCover(network).get(b) ?? null)
  }
  // The reactor that cooling station s cools now, or null.
  coveredBy(s: Building): Building | null {
    this.power()
    const network = this.network.get(s.id)
    if (network === undefined) return null
    for (const [reactor, station] of this.coolingCover(network)) if (station === s) return reactor
    return null
  }
  // V0.7 (D-54): the player restarts a tripped reactor once cooling is back; nothing restarts on its own.
  restartReactor(b: Building): Result {
    this.power()
    if (this.buildings.get(b.id) !== b || b.kind !== 'reactor') return 'missing'
    if (!b.tripped) return 'running'
    if (!this.coolingOf(b)) return 'cooling'
    delete b.tripped
    this.revision++
    return 'ok'
  }
  process(b: Building) {
    // D-75: Miner I mines 60 ore/min in the industrial profile, 30 elsewhere.
    // D-101: with the city rules a richer deposit is mined faster: 60/min at 50 %, 86 at 70 %, 100 at 80 %.
    if (b.kind === 'miner') {
      const conc = this.cityRules ? (depositAt(this.spec, b.x, b.z)?.conc ?? 50) : 50
      return { input: {}, output: { [ore(this.spec, b.x, b.z)!]: 1 } as Bag, ticks: this.profile === 'industrial' ? Math.round(500 / conc) : 20, fluidIn: {}, fluidOut: {} }
    }
    // D-75: the Kleinminer burns one biomass for five ore in 10 s (30/min).
    if (b.kind === 'fuel_miner')
      return { input: { biomass: 1 } as Bag, output: { [ore(this.spec, b.x, b.z)!]: 5 } as Bag, ticks: 100, fluidIn: {}, fluidOut: {} }
    // D-102: by-products nobody collects never stop the product: slag goes to the heap, residue and spare oil burn in the flare.
    if (this.cityRules && b.recipe === 'make_steel' && (b.output.slag ?? 0) >= limits.buffer) return heaped
    if (this.cityRules && b.recipe && flares[b.recipe]) {
      const r = this.recipes[b.recipe],
        room = Object.entries(r.fluidOut).filter(([f, ml]) => !flareable(b.recipe, f as Fluid) || (b.fluid?.[f as Fluid] ?? 0) <= ml!)
      if (total(r.output) + room.length && room.length < Object.keys(r.fluidOut).length) return { ...r, fluidOut: Object.fromEntries(room) as FluidBag }
    }
    return b.recipe ? this.recipes[b.recipe] : null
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
    if (this.foundations && conveyor(b)) return this.beltDriven(b) ? 'Bandantrieb läuft' : 'Kein Bandantrieb'
    if (isDepot(b.kind)) return total(b.input) >= depotSpec[b.kind].capacity ? 'Voll' : 'Bereit'
    if (b.kind === 'valve') return b.open ? 'Offen' : 'Geschlossen'
    if (b.kind === 'tank' || b.kind === 'fuel_storage') return b.drain ? 'Ablassmodus' : 'Bereit'
    if (this.foundations && this.fuelItem(b)) {
      const grid = this.grid(b)
      if (!grid) return 'Ohne Leitung'
      if (!this.generationCapacity(b)) return 'Kein Brennstoff'
      if (this.generating.has(b.id)) return grid.shed ? 'Überlast' : 'Liefert Strom'
      return grid.load > grid.capacity ? 'Überlast' : 'Bereit'
    }
    if (b.kind === 'coal_generator') {
      const grid = this.grid(b)
      if (!grid) return 'Ohne Leitung'
      if (!b.burn && !b.input.coal) return 'Kein Brennstoff'
      // D-57 rule 6: a running generator overloads while its network sheds anything.
      if (grid.running) return grid.shed ? 'Überlast' : 'Liefert Strom'
      if (grid.load > grid.capacity) return 'Überlast'
      return 'Ohne Verbraucher'
    }
    // V0.7.1 (D-57): a radius generator feeds its local network and overloads while that network sheds.
    if (b.kind === 'generator') {
      const grid = this.grid(b)
      if (!grid) return 'Ohne Leitung'
      return grid.shed ? 'Überlast' : 'Liefert Strom'
    }
    // V0.7 (D-54): a reactor is a source; its status names the first missing condition.
    if (b.kind === 'reactor') {
      const grid = this.grid(b)
      if (!grid) return 'Ohne Leitung'
      if (b.tripped) return 'Abgeschaltet – Kühlung fehlte'
      if (!this.coolingOf(b)) return 'Kühlung fehlt'
      if (!b.burn && !b.input.nuclear_fuel) return 'Kein Brennstoff'
      if (!b.burn && (b.output.spent_fuel ?? 0) >= spentOutputLimit) return 'Ausgang voll'
      const active = this.foundations ? this.generating.has(b.id) : grid.ready.includes(b) && grid.running
      return active ? 'Liefert Strom' : 'Bereit'
    }
    if (!catalog[b.kind].mw && b.kind !== 'fuel_miner') return 'Passiv'
    if (b.off) return 'Vom Netz genommen'
    if (this.blocked(b)) return 'Durch Regler gesperrt'
    if (!this.powered(b) && b.kind !== 'fuel_miner') {
      // V0.7 (D-52): a consumer on a running network is shed by its class, not cut off by an overload.
      const network = this.network.get(b.id)
      return network !== undefined && this.running.has(network) ? 'Abgeworfen (Priorität ' + (b.gridPriority ?? 5) + ')' : 'Kein Strom'
    }
    if (b.kind === 'research_lab') return 'Forschungsstation'
    if (b.kind === 'supply_hub') return 'Versorgt die Siedlung'
    if (b.kind === 'housing_module') return 'Wohnmodul'
    if (b.kind === 'cooling_station') {
      if ((b.fluid?.water ?? 0) < coolingPerTick) return 'Kein Wasser'
      const reactor = this.coveredBy(b)
      return reactor ? 'Kühlt Reaktor ' + reactor.id : 'Bereit'
    }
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
    // V0.10 F05/F06: der Miner nennt die Lagerstätte als begrenzenden Faktor (nur Generator 'world').
    if (b.kind === 'miner' || b.kind === 'fuel_miner') {
      const probe = this.stock.probe(b.x, b.z, total(r.output))
      if (!probe.ok && probe.reason !== 'space') return probe.reason === 'limit' ? 'Fördergrenze erreicht' : 'Lagerstätte erschöpft'
    }
    return fluidInFed(b, r) ? 'Bereit' : 'Wartet auf Fluid'
  }
  // The fluid under a pump if it matches the pump (D-38, D-39).
  protected pumpFluid(b: Building): Fluid | null {
    const f = pumpFluid[b.kind]
    return f && fluid(this.spec, b.x, b.z) === f ? f : null
  }
  // An out port that may emit k leads into a building that accepts from it.
  private connected(b: Building, k: Item) {
    return outPorts(b).some((port) => {
      if (port.item && port.item !== k) return false
      const to = nextCell(this.spec, port.x, port.z, port.dir)
      const dest = this.receiver(to.x, to.z, port.storey ?? b.storey)
      return Boolean(dest && accepts(dest, to.x, to.z, (to.dir + 2) % 4, this.foundations))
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
    if (b.kind === 'fuel_miner' ? b.off : !catalog[b.kind].mw || !this.powered(b)) return
    if (this.blocked(b)) return
    const r = this.process(b)
    if (!r) return
    const mining = b.kind === 'miner' || b.kind === 'fuel_miner'
    if (b.job) {
      if (--b.job.remaining > 0) return
      // V0.10 F05: ein Förderauftrag liefert seinen gebuchten Ertrag (Teilladung möglich); andere Aufträge wie bisher.
      let output = r.output
      if (b.job.deposit) {
        const booked = this.stock.commit(b.job.deposit)
        output = booked.ok && booked.yield ? { [b.job.deposit.item]: booked.yield } : {}
      }
      if (Object.keys(output).length) add(b.output, output)
      if (Object.keys(r.fluidOut).length) addFluid(bagOf(b), r.fluidOut)
      if (Object.keys(output).length) add(this.produced, output)
      this.ledger.push({
        tick: this.tick,
        id: b.id,
        kind: b.kind,
        recipe: b.recipe,
        region: regionOf(b.x, b.z, this.spec),
        output,
        consumed: b.job.consumed,
        fluidIn: b.job.fluid,
        fluidOut: r.fluidOut,
      })
      b.job = null
      this.completed(b)
      const history = (this.history.get(b.id) ?? []).filter((e) => e.tick > this.tick - 600)
      history.push({ tick: this.tick, count: total(output), fluid: r.fluidOut })
      this.history.set(b.id, history)
    }
    if (affords(b.input, r.input) && !outputFull(b, r) && fluidOutRoom(b, r) && fluidInFed(b, r)) {
      // V0.10 F05: Miner und Kleinminer merken ihren Förderertrag vor dem Auftragsbeginn vor (F02): Vorrat,
      // Fördergrenze und Speicherbudget (Platz im Ausgang) werden geprüft; scheitert das, startet kein Auftrag und
      // der Brennstoff bleibt unangetastet.
      // Only finite deposits (generator 'world') need a reservation; old unlimited sites keep their plain job.
      let deposit: Job['deposit']
      if (mining && depositAt(this.spec, b.x, b.z)) {
        const want = total(r.output),
          item = Object.keys(r.output)[0] as Item,
          room = limits.buffer - (b.output[item] ?? 0),
          got = this.stock.reserve(b.x, b.z, item, want, 'building:' + b.id, Math.min(want, room))
        if (!got.ok) return
        deposit = got.res
      }
      add(b.input, r.input, -1)
      b.job = { consumed: { ...r.input }, remaining: r.ticks, ...(deposit ? { deposit } : {}) }
      if (Object.keys(r.fluidIn).length) {
        addFluid(bagOf(b), r.fluidIn, -1)
        b.job.fluid = { ...r.fluidIn }
      }
    }
  }
  private gridSupply(id: number, burn: boolean) {
    const sources = this.gridGenerators.get(id)!.map((g) => ({ g, kJ: generatorEnergy(g, this.foundations, this.energySpec) })),
      generation = Math.floor(sources.reduce((sum, source) => sum + source.kJ, 0) / KJ_PER_MW_TICK)
    const cover = this.coolingCover(id),
      ready: Building[] = []
    for (const r of this.gridReactors.get(id)!) {
      // V0.7 (D-54): a reactor that burns uncooled trips at the start of the tick; a dry run only plans the trip.
      const trips = Boolean(r.tripped) || ((r.burn ?? 0) > 0 && !cover.has(r))
      if (burn && trips) r.tripped = true
      if (trips || !cover.has(r)) continue
      if ((r.burn ?? 0) > 0 || ((r.input.nuclear_fuel ?? 0) > 0 && (r.output.spent_fuel ?? 0) < spentOutputLimit))
        ready.push(r)
    }
    return { cover, sources, ready, generation: generation + this.energySpec.reactor * ready.length }
  }
  private dispatchFuel(sources: { g: Building; kJ: number }[], neededKJ: number, burn: boolean) {
    for (const { g, kJ } of sources) {
      if (!neededKJ) break
      const used = Math.min(neededKJ, kJ)
      if (!used) continue
      neededKJ -= used
      this.generating.add(g.id)
      if (!burn) continue
      let remaining = g.burn ?? 0
      if (remaining < used) {
        const item = this.fuelItem(g)!
        remaining += this.fuelEnergy(item)
        add(g.input, { [item]: 1 }, -1)
      }
      g.burn = remaining - used
    }
  }
  private gridDemand(id: number, capacity: number) {
    const banks = this.gridBanks.get(id)!
    const consumers = [...this.gridConsumers.get(id)!].sort(gridOrder)
    // A consumer at or before the last served one stays on while the banks carry it now (keep); a later one needs a minute of storage (admit).
    const kept = this.lastServed.get(id),
      rate = this.energySpec.bank.rate,
      keep = banks.reduce((sum, bank) => sum + Math.min(rate, Math.floor(bank.charge! / KJ_PER_MW_TICK)), 0),
      admit = banks.reduce((sum, bank) => sum + Math.min(rate, Math.floor(bank.charge! / admitKJ)), 0)
    // The served consumers are a prefix of the order: the first one that does not fit sheds itself and every later one (D-57).
    let served = 0,
      servedKey: GridKey | null = null
    for (const m of consumers) {
      const mw = this.loadOf(m)
      if (mw > capacity - served + (kept !== undefined && atMost(m, kept) ? keep : admit)) break
      served += mw
      servedKey = [m.gridPriority ?? 5, m.id]
    }
    return { served, servedKey }
  }
  // V0.7 (D-52): per network the generators serve load classes first, then the banks cover a deficit.
  // Classes come in ascending priority number; the first class that does not fit sheds itself and every later one.
  // Legacy coal burns one per 100 ticks in every available generator. Foundations meters delivered kJ.
  // A dry run (burn = false) only sets the plan; it changes no charge and no burn counter.
  private fuel(burn = true) {
    this.running.clear()
    this.gridPlan.clear()
    this.generating.clear()
    if (burn) {
      for (const reactor of this.reactors)
        if (reactor.burn && !this.network.has(reactor.id)) reactor.tripped = true
    }
    const nextServed = new Map<number, GridKey>()
    this.linkFlow.clear()
    // D-66: determine all exchanges on the same tick snapshot before booking fuel and bank movements.
    const sources = this.gridLinks.length ? new Map<number, ReturnType<Factory['gridSupply']>>() : null
    const exchange = sources ? planTransfers(this.gridLinks, this.network, this.gridLoad, (id) => {
      const supply = this.gridSupply(id, burn)
      sources.set(id, supply)
      return supply.generation
    }, (id, mw) => this.gridDemand(id, mw).served, this.linkFlow, this.energySpec.link) : null
    for (const id of this.gridLoad.keys()) {
      const { cover, sources: localSources, ready, generation } = sources?.get(id) ?? this.gridSupply(id, burn)
      const transfer = exchange?.get(id) ?? 0
      const capacity = generation + transfer
      const banks = this.gridBanks.get(id)!
      const { served, servedKey } = this.gridDemand(id, capacity)
      const moves: { bank: Building; kJ: number }[] = []
      let charged = 0,
        discharged = 0
      if (served <= capacity) {
        let surplus = capacity - served
        for (const bank of banks) {
          const take = Math.min(this.energySpec.bank.rate, surplus, Math.floor((this.energySpec.bank.capacity - bank.charge!) / chargeKJ))
          if (take <= 0) continue
          surplus -= take
          charged += take
          moves.push({ bank, kJ: take * chargeKJ })
        }
      } else {
        let deficit = served - capacity
        for (const bank of banks) {
          const give = Math.min(this.energySpec.bank.rate, Math.floor(bank.charge! / KJ_PER_MW_TICK), deficit)
          if (give <= 0) continue
          deficit -= give
          discharged += give
          moves.push({ bank, kJ: -give * KJ_PER_MW_TICK })
        }
      }
      if (served || transfer < 0 || (this.foundations && charged)) this.running.add(id)
      this.gridPlan.set(id, { served, servedKey, charged, discharged, ready, transfer, capacity })
      if (servedKey) nextServed.set(id, servedKey)
      // Imported energy and bank discharge do not burn local fuel. Charging and export do.
      const used = served + charged - discharged - transfer,
        reactors = this.foundations ? ready.slice(0, Math.ceil(used / this.energySpec.reactor)) : ready
      if (this.foundations) {
        for (const reactor of reactors) this.generating.add(reactor.id)
        this.dispatchFuel(localSources, Math.max(0, used - reactors.length * this.energySpec.reactor) * KJ_PER_MW_TICK, burn)
      }
      if (!burn) continue
      for (const m of moves) m.bank.charge! += m.kJ
      if (!served && !charged && transfer >= 0) continue
      if (!this.foundations)
        for (const { g, kJ } of localSources) {
          if (g.kind !== 'coal_generator' || !kJ) continue
          if (!g.burn) {
            add(g.input, { coal: 1 }, -1)
            g.burn = limits.burn
          }
          g.burn--
        }
      // V0.7 (D-54): a ready reactor takes an element when it has none, and every burning tick uses 100 mL of cooling water.
      for (const r of reactors) {
        if (!r.burn) {
          add(r.input, { nuclear_fuel: 1 }, -1)
          r.burn = fuelBurnTicks
          this.ledger.push({ tick: this.tick, id: r.id, kind: r.kind, recipe: null, region: regionOf(r.x, r.z, this.spec), consumed: { nuclear_fuel: 1 }, output: {} })
        }
        addFluid(bagOf(cover.get(r)!), { water: coolingPerTick }, -1)
        const station = cover.get(r)!
        this.ledger.push({ tick: this.tick, id: station.id, kind: station.kind, recipe: null, region: regionOf(station.x, station.z, this.spec), consumed: {}, output: {}, fluidIn: { water: coolingPerTick } })
      }
      for (const r of reactors)
        if (--r.burn! === 0) {
          delete r.burn
          add(r.output, { spent_fuel: 1 })
          this.ledger.push({ tick: this.tick, id: r.id, kind: r.kind, recipe: null, region: regionOf(r.x, r.z, this.spec), consumed: {}, output: { spent_fuel: 1 } })
        }
    }
    if (burn) this.lastServed = nextServed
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
    // Capture booked power before a later network refresh can replace it with a preview.
    if (this.linkFlow.size)
      for (const { a, b } of this.gridLinks)
        if (this.linkFlow.get(a)) this.recordExchange?.(a, b)
    for (const b of this.sorted()) this.produce(b)
    this.moveFluid()
    if (this.tick % 5 === 0) this.transfer(false)
    else if (this.tick % 5 === 2) this.transfer(true)
    // D-48: freight phase after the belts, before the controllers.
    stepFreight(this)
    // V0.10 G05: Erkundungsfahrt (eigener Zustand, unabhängig von der Fracht).
    stepTrip(this)
    this.signals()
  }
  pumpProduction(window: 600 | 3000, kind?: Kind) {
    const result: { id: number; fluid: Fluid; ml: number; region: Region }[] = []
    for (const [id, history] of this.pumpHistory) {
      if (kind && kind !== history.kind) continue
      let ml = 0
      const from = Math.max(history.first, this.tick - window + 1)
      for (let tick = from; tick <= history.last; tick++) ml += history.samples[tick % historyTicks]
      if (ml) result.push({ id, fluid: history.fluid, ml, region: history.region })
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
        history = { kind: b.kind, fluid, region: regionOf(b.x, b.z, this.spec), first: this.tick, last: this.tick, samples: new Uint16Array(historyTicks) }
        this.pumpHistory.set(b.id, history)
      }
      if (history) {
        history.samples[this.tick % historyTicks] = ml
        history.last = this.tick
      }
    }
    applyChanges(networks.flatMap((net) => flowNetwork(net, this.foundations, this.recipes, this.spec)))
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
    const recipe = b.recipe && this.recipes[b.recipe]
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
      ? buildNetworks(this.sorted().filter((t) => t !== b), this.spec)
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
        const key = flatIndex(this.spec, 0, c.x, c.z)
        if (key === null) return
        const bag = this.spills.get(key) ?? {}
        addFluid(bag, { [f]: part })
        this.spills.set(key, bag)
      })
    }
    this.revision++
  }
  // D-49/D-50: a road cell under a moving truck, or a track cell under an active train, stays until the vehicle is parked.
  protected override blockedByTraffic(b: Building) {
    const road = b.kind === 'road' || b.kind === 'rail_crossing',
      rail = b.kind === 'rail_track' || b.kind === 'rail_crossing' || b.kind === 'rail_signal'
    return this.vehicles.some((v) => (v.wagons === 0 ? road && this.truckMoving(v) : rail && this.trainActive(v)) && this.onRoute(b, v.route))
  }
  // D-96: a rail piece that would put two running trains into one block, or onto one line without signals, has to wait.
  protected override trafficAllows(build: readonly Placement[], remove: ReadonlySet<number> = new Set()) {
    const rail = (kind?: Kind) => kind === 'rail_track' || kind === 'rail_crossing' || kind === 'rail_signal'
    if (this.vehicles.filter((v) => v.wagons && this.trainActive(v)).length < 2) return true
    const pieces = build.filter((p) => rail(p.kind)),
      gone = new Set([...remove].filter((id) => rail(this.buildings.get(id)?.kind)))
    return (!pieces.length && !gone.size) || this.trial(pieces, gone, () => trainConflict(this) === null)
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
  override demolitionQuote(id: number, range: number, leaving?: ReadonlySet<number>) {
    const quote = super.demolitionQuote(id, range, leaving)
    if (!quote.building) return quote
    const plan = this.drainPlan(quote.building, true)
    return { ...quote, toTanks: plan.toTanks, spilled: plan.spilled }
  }
  override demolish(id: number, range: number, leaving?: ReadonlySet<number>): Result {
    const b = this.buildings.get(id),
      plan = b && this.drainPlan(b, true)
    const result = super.demolish(id, range, leaving)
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
  // Belts, junctions and buffers form a section at matching ports. Endpoints share their existing electrical supply.
  private conveyorMotors() {
    if (this.beltRevision === this.revision) return this.beltMotors
    this.beltRevision = this.revision
    this.beltMotors.clear()
    const members = this.sorted().filter((b) => conveyor(b) || catalog[b.kind].mw > 0 || b.kind === 'reactor' || this.fuelItem(b))
    const adjacent = new Map<Building, Building[]>(members.map((b) => [b, []]))
    for (const b of members) {
      for (const port of outPorts(b)) {
        const { x, z, dir } = nextCell(this.spec, port.x, port.z, port.dir), dest = this.receiver(x, z, port.storey ?? b.storey)
        if (!dest || !adjacent.has(dest) || (!conveyor(b) && !conveyor(dest)) ||
          !accepts(dest, x, z, (dir + 2) % 4, true)) continue
        adjacent.get(b)!.push(dest)
        adjacent.get(dest)!.push(b)
      }
    }
    for (const b of members) {
      if (!conveyor(b) || this.beltMotors.has(b)) continue
      const motors = new Set<Building>(), section = [b], shared: Building[] = []
      this.beltMotors.set(b, shared)
      for (let i = 0; i < section.length; i++) {
        for (const part of adjacent.get(section[i])!) {
          if (!conveyor(part)) motors.add(part)
          else if (!this.beltMotors.has(part)) {
            this.beltMotors.set(part, shared)
            section.push(part)
          }
        }
      }
      shared.push(...motors)
    }
    return this.beltMotors
  }
  private motorPowered(b: Building) {
    if (catalog[b.kind].mw > 0) return !this.blocked(b) && this.powered(b)
    this.power()
    const id = this.network.get(b.id)
    return id !== undefined && this.gridPlan.get(id)!.served > 0
  }
  beltDriven(b: Building) {
    return !this.foundations || (this.conveyorMotors().get(b)?.some((m) => this.motorPowered(m)) ?? false)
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
    const motors = this.foundations ? this.conveyorMotors() : null,
      driven = motors ? new Map<Building[], boolean>() : null
    const stalled = (b: Building) => {
      const shared = motors?.get(b)
      if (!shared || !driven) return false
      if (!driven.has(shared)) driven.set(shared, shared.some((m) => this.motorPowered(m)))
      return !driven.get(shared)
    }
    for (const b of this.sorted()) {
      if ((fast && (b.kind === 'belt' || b.kind === 'curve')) || stalled(b)) continue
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
          to = nextCell(this.spec, port.x, port.z, dir),
          entrance = (to.dir + 2) % 4,
          dest = this.receiver(to.x, to.z, port.storey ?? b.storey),
          item = this.offered(b, port, dest)
        if (
          !item ||
          !dest ||
          stalled(dest) ||
          reserved.has(dest.id) ||
          (fast && !fastBelt(b.kind) && !fastBelt(dest.kind)) ||
          (b.kind === 'splitter' && this.routeBlocked(b, index)) ||
          (dest.kind === 'merger' && this.routeBlocked(dest, mergerInputs(dest.rotation).indexOf(entrance))) ||
          !accepts(dest, to.x, to.z, entrance, this.foundations) ||
          !this.canReceive(dest, item)
        )
          continue
        const move = () => {
          if (slot >= 0) b.slots[slot] = null
          else if (b.queue) b.queue.shift()
          else if (b.kind === 'storage' || b.kind === 'spent_fuel_store' || isDepot(b.kind)) add(b.input, { [item]: 1 }, -1)
          else add(b.output, { [item]: 1 }, -1)
          if (dest.slots.length) {
            dest.slots[0] = item
          } else if (dest.queue) {
            dest.queue.push(item)
          } else if (dest.kind === 'supply_hub' && item === 'regional_supply_kit') {
            add(dest.input, kitContents)
            this.ledger.push({ tick: this.tick, id: dest.id, kind: dest.kind, recipe: null,
              region: regionOf(dest.x, dest.z, this.spec), consumed: { regional_supply_kit: 1 }, output: kitContents })
          } else {
            add(dest.input, { [item]: 1 })
            if (dest.kind === 'storage' || dest.kind === 'polymer_depot') add(this.stored, { [item]: 1 })
          }
          this.handoffs.push({ from: b, to: dest, direction: dir, item, x: port.x, z: port.z })
          if (b.kind === 'splitter') b.cursor = (index + 1) % 3
        }
        if (dest.kind === 'merger') {
          // Choose the next occupied input in port order regardless of source ID.
          const entry = mergerInputs(dest.rotation).indexOf(entrance)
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
    // V0.7.1 (D-56): a building taken off the grid is blocked before any regulator is read.
    if (b.off) return true
    const first = this.gates().get(b.id)?.[0]
    return first !== undefined && !first.open && switchOf(b) === 'machine'
  }
  // Served by its grid and neither switched off nor held by a controller.
  runs(b: Building) {
    return this.powered(b) && !this.blocked(b)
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
      if (t && measureOf(t) === 'load' && t.job && (t.kind === 'fuel_miner' || this.powered(t)) && !this.blocked(t)) s.busy = (s.busy ?? 0) + 1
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
    const dest = this.receiver(b.x + dx, b.z + dz, b.storey)
    return !dest || !connectsOutput(b, dest, b.rotation, this.foundations) || !this.canReceive(dest, item)
  }
  portItem(b: Building, port: Port): Item | null {
    const slot = b.slots.length - 1
    if (slot >= 0) return b.slots[slot]
    if (b.queue) return b.queue[0] ?? null
    if (b.kind === 'storage' || b.kind === 'spent_fuel_store' || isDepot(b.kind)) return this.outletItem(b)
    if (port.item) return b.output[port.item] ? port.item : null
    return items.find((k) => b.output[k]) ?? null
  }
  // D-101 (G2): with the city rules a storage that gives out all goods offers the first one the next building takes, so one
  // store feeds a machine with several ingredients. Before, the first good in the list blocked the outlet.
  private offered(b: Building, port: Port, dest: Building | undefined | null) {
    if (this.cityRules && dest && b.kind === 'storage' && b.outlet === 'all') return items.find((k) => b.input[k] && this.canReceive(dest, k)) ?? null
    return this.portItem(b, port)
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
    // D-102: belts leave room for the trucks' fuel; a depot full of goods could never send one of them away.
    if (isDepot(b.kind)) return (b.item == null || b.item === item) && total(b.input) < depotSpec[b.kind].capacity - (this.cityRules && item !== civilizationTruck.fuel ? fuelRoom : 0)
    if (b.kind === 'polymer_depot') return Object.hasOwn(polymerGoal, item) && total(b.input) < limits.storage
    const fuels = b.kind === 'fuel_miner' ? ['biomass'] : this.fuelsOf(b)
    if (fuels.length) return fuels.includes(item) && (b.input[item] ?? 0) < limits.fuel
    if (b.kind === 'reactor') return item === 'nuclear_fuel' && (b.input.nuclear_fuel ?? 0) < limits.fuel
    if (b.kind === 'spent_fuel_store') return item === 'spent_fuel' && (b.input.spent_fuel ?? 0) < spentStoreLimit
    // Unpack atomically. A blocked package stays with the sender.
    if (b.kind === 'supply_hub' && item === 'regional_supply_kit')
      return (b.input.food ?? 0) + kitContents.food <= settlementSpec.stock.item &&
        (b.input.consumer_goods ?? 0) + kitContents.consumer_goods <= settlementSpec.stock.item
    if (b.kind === 'supply_hub') return hubGoods(this).includes(item) && (b.input[item] ?? 0) < settlementSpec.stock.item
    return Boolean(
      b.recipe && this.recipes[b.recipe].input[item] && (b.input[item] ?? 0) < limits.buffer,
    )
  }
}
