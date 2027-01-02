import { flareable } from '../simulation/production'
import { cargoFits, trainConflict } from '../simulation/freight'
import { lastStage, operations, regrowth, standsOf } from '../simulation/fieldwork'
import { energyGoal, motorWindow, motorWindows, SessionWorld, type MotorTest } from '../simulation/objectives'
import { followUps, shippingQuantity } from '../data/follow-up'
import { implemented, techs } from '../data/tech'
import { phases } from '../data/phases'
import { fuelGoal, polymerGoal, type Polymer } from '../data/chemistry'
import { electronicsGoal } from '../data/electronics'
import { SEED, TERRAIN_VERSION, type Pose } from '../core/terrain'
import { buildable, depositOf, ore } from '../core/terrain-access'
import { natural, cellOf, flatIndex, LEGACY_WORLD } from '../core/world-spec'
import {
  decodeWorld,
  decodeWorldSave,
  DEPOSIT_SCHEMA_VERSION,
  EXPLORATION_SCHEMA_VERSION,
  TRIP_SCHEMA_VERSION,
  encodeWorld,
  INDUSTRIAL_CONTENT,
  CIVILIZATION_CONTENT,
  LEGACY_FOUNDATIONS_CONTENT,
  needsWorldHeader,
  WORLD_SCHEMA_VERSION,
} from './world-codec'
import type { Reservation } from '../simulation/deposits'
import { fluidLimits, fluids, holdsFluid, pumpFluid, type Fluid, type FluidBag } from '../data/fluids'
import {
  catalog,
  CONTENT_VERSION,
  kinds,
  items,
  goal,
  cityLimits,
  limits,
  products,
  total,
  type Bag,
  type Kind,
  type Recipe,
  type Item,
  type Tech,
} from '../data/catalog'
import {
  footprint,
  handCartCapacity,
  mergerInputs,
  slotCount,
  type Building,
  type FreightStatus,
  type Order,
  type Outlet,
  type Rule,
  buildsOn,
  fluidFits,
  underDeck,
} from '../simulation/world'
import { validRule } from '../simulation/signals'
import { canInstall } from '../simulation/regional'
import { freeGridLink } from '../simulation/grid-links'
import { fullySupplied, planetaryGoalMinutes, planetaryPairs, type PlanetaryGoal } from '../simulation/planetary-goal'
import { fuelBurnTicks, spentOutputLimit, spentStoreLimit } from '../simulation/energy'
import { hubGoods, settlementFloor, settlementGoal, settlementGoods, settlementRegions, settlementSpec, type Quota, type Settlement, type SettlementRegion } from '../simulation/settlement'
import { Exploration } from '../simulation/exploration'
import { cityNeeds } from '../data/civilization'
import { regionIds, regionOf } from '../data/regions'
import { depotSpec, isDepot, train } from '../data/vehicles'
export const MAX_BYTES = limits.saveBytes
const legacyFoundationsContent = LEGACY_FOUNDATIONS_CONTENT
const industrialContent = INDUSTRIAL_CONTENT
const freightStatuses: FreightStatus[] = ['loading', 'transit', 'unloading', 'returning', 'restoring']
export function encode(w: SessionWorld, pose: Pose) {
  const spec = w.spec,
    worldSave = needsWorldHeader(spec),
    // V0.10 A17: kein Stand, den der Import ablehnen würde — der Weltkopf wird wie beim Laden geprüft.
    world = worldSave ? encodeWorld(spec) : null,
    // V0.10 F03: nur Abweichungen der Lagerstätten ([ID, Rest]); ohne Abweichung bleibt Schema 26 ohne Objekt.
    stock = worldSave ? w.stock.snapshot() : [],
    // V0.10 G04: Kenntnisstand neuer Welten (Aufdeckung als Zellenläufe, beprobte IDs); die Startfläche allein ist der
    // Standard und wird nicht geschrieben — sie entsteht beim Laden aus der Weltbeschreibung (G00).
    learned = worldSave && natural(spec) ? w.exploration.snapshot() : null,
    exploration =
      learned && (learned.probed.length || JSON.stringify(learned.seen) !== JSON.stringify(new Exploration(spec).snapshot().seen))
        ? learned
        : null,
    // V0.10 G05: laufende Erkundungsfahrt (Ziel, Fahrtweg, Phase, Stand, Tick) — nur solange sie läuft.
    trip =
      worldSave && w.trip
        ? { x: w.trip.x, z: w.trip.z, path: w.trip.path.map((c) => [c.x, c.z]), phase: w.trip.phase, at: w.trip.at, since: w.trip.since }
        : null
  if (world) decodeWorld(world, w.civilization)
  return JSON.stringify({
    // D-73: Foundations writes 25 so that older versions reject storeys instead of dropping them.
    // V0.10 A15 (D-82): Welten außerhalb der Bestandskarte schreiben Schema 26 mit Weltkopf;
    // V0.10 F03: mit Lagerstätten-Abweichungen Schema 27 (D-82: `deposits`).
    schemaVersion: worldSave ? (trip ? TRIP_SCHEMA_VERSION : exploration ? EXPLORATION_SCHEMA_VERSION : stock.length ? DEPOSIT_SCHEMA_VERSION : WORLD_SCHEMA_VERSION) : w.foundations ? 25 : 23,
    contentVersion: w.civilization ? CIVILIZATION_CONTENT : w.profile === 'industrial' ? industrialContent : w.foundations ? legacyFoundationsContent : CONTENT_VERSION,
    work: w.foundations ? w.work : undefined,
    ...(world ? { world } : { terrainVersion: TERRAIN_VERSION, seed: SEED }),
    ...(stock.length ? { deposits: stock } : {}),
    ...(exploration ? { exploration } : {}),
    ...(trip ? { trip } : {}),
    tick: w.tick,
    nextBuildingId: w.nextId,
    // Priority 5 is the default and is not written (D-52).
    buildings: w.sorted().map((b) => (b.gridPriority === 5 ? { ...b, gridPriority: undefined } : b)),
    lines: w.lines,
    gridLinks: w.gridLinks.length ? w.gridLinks : undefined,
    // 0.9.9-C (D-74): waypoints are written only when there are some; older versions drop them.
    waypoints: w.waypoints.length ? w.waypoints : undefined,
    inventory: w.inventory,
    delivered: w.delivered,
    completedFollowUps: w.completedFollowUps,
    followUp: w.followUp,
    researched: w.researched,
    research: w.research,
    phases: { completed: w.completedPhases, delivered: w.phaseDelivered, motorTest: w.motorTest },
    chemistry: w.chemistry,
    electronics: w.electronics,
    energy: w.energy,
    // Absent until a hub is placed, like grid below (V0.8, D-58); one settlement per region (D-64).
    settlements: w.settlements.length ? w.settlements : undefined,
    planetaryGoal: w.planetaryGoal,
    freight: {
      nextOrderId: w.nextOrderId,
      orders: w.orders,
      nextRouteId: w.nextRouteId,
      routes: w.routes,
      nextVehicleId: w.nextVehicleId,
      vehicles: w.vehicles,
    },
    tutorial: w.flags,
    guide: w.guide,
    produced: w.produced,
    stored: w.stored,
    spills: [...w.spills].sort(([a], [b]) => a - b).map(([key, held]) => {
      const cell = cellOf(spec, key)!
      return { x: cell.x, z: cell.z, fluid: held }
    }),
    // Networks and the last consumer each served, [networkId, priority, id] (D-52, D-57); absent when none did.
    grid: w.lastServed.size ? [...w.lastServed].sort(([a], [b]) => a - b).map(([id, [priority, last]]) => [id, priority, last]) : undefined,
    player: pose,
  })
}
function check(ok: unknown, field: string): asserts ok {
  if (!ok) throw Error('Ungültiger Spielstand · ' + field)
}
function record(v: unknown, field: string): Record<string, unknown> {
  check(v !== null && typeof v === 'object' && !Array.isArray(v), field)
  return v as Record<string, unknown>
}
function integer(v: unknown, field: string, max = Number.MAX_SAFE_INTEGER, min = 0) {
  check(typeof v === 'number' && Number.isSafeInteger(v) && v >= min && v <= max, field)
  return v
}
function number(v: unknown, field: string, min: number, max: number) {
  check(typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max, field)
  return v
}
function bag(v: unknown, cap: number, field: string, each = cap): Bag {
  const obj = record(v, field),
    result: Bag = {}
  for (const [k, n] of Object.entries(obj)) {
    check(items.includes(k as Item), field)
    const count = integer(n, field, each)
    if (count) result[k as Item] = count
  }
  check(total(result) <= cap, field)
  return result
}
function sameBag(a: Bag, b: Bag) {
  return items.every((k) => (a[k] ?? 0) === (b[k] ?? 0))
}
function fluidBag(v: unknown, field: string, cap: (f: Fluid) => number = () => Number.MAX_SAFE_INTEGER): FluidBag {
  const obj = record(v, field),
    result: FluidBag = {}
  for (const [k, n] of Object.entries(obj)) {
    check(fluids.includes(k as Fluid), field)
    result[k as Fluid] = integer(n, field, cap(k as Fluid), 1)
  }
  return result
}
function sameFluid(a: FluidBag, b: FluidBag) {
  return fluids.every((k) => (a[k] ?? 0) === (b[k] ?? 0))
}
function building(v: unknown, world: SessionWorld): Building {
  const o = record(v, 'Gebäude'),
    kind = o.kind as Kind,
    recipes = world.recipes,
    spec = world.spec
  check(kinds.includes(kind) && world.canBuild(kind), 'Gebäudetyp oder Freischaltung')
  const x = integer(o.x, 'Raster', spec.width - 1),
    z = integer(o.z, 'Raster', spec.depth - 1)
  const cells = footprint({ kind, x, z })
  check(
    cells.every((c) => buildsOn(spec, kind, c.x, c.z) && fluidFits(spec, kind, c.x, c.z)) &&
      (kind === 'miner' || kind === 'fuel_miner'
        ? Boolean(ore(spec, x, z))
        : cells.every((c) => !ore(spec, c.x, c.z, 1))),
    'Baugrund',
  )
  check(typeof o.left === 'boolean', 'Kurve')
  const recipe = o.recipe as Recipe | null
  check(
    recipe === null ||
      (typeof recipe === 'string' &&
        Object.hasOwn(recipes, recipe) &&
        world.recipes[recipe].machine === kind &&
        world.canUseRecipe(recipe)),
    'Rezept',
  )
  const machine = Object.values(recipes).some((r) => r.machine === kind)
  const input = bag(
      o.input,
      kind === 'storage' || kind === 'polymer_depot'
        ? limits.storage
        : kind === 'hand_cart'
          ? handCartCapacity
        : isDepot(kind)
          ? depotSpec[kind].capacity
        : kind === 'supply_hub'
          ? settlementSpec.stock.item * items.length
        : machine
          ? limits.buffer * items.length
          : world.fuelItem({ kind }) || kind === 'reactor' || kind === 'fuel_miner'
            ? limits.fuel * Math.max(1, world.fuelsOf({ kind }).length)
            : kind === 'spent_fuel_store'
              ? spentStoreLimit
              : 0,
      'Eingang',
      machine ? limits.buffer : isDepot(kind) ? depotSpec[kind].capacity : kind === 'supply_hub' ? settlementSpec.stock.item : limits.storage,
    ),
    output = bag(
      o.output,
      machine || kind === 'miner' || kind === 'fuel_miner' ? limits.buffer * items.length : kind === 'reactor' ? spentOutputLimit : 0,
      'Ausgang',
      machine || kind === 'miner' || kind === 'fuel_miner' ? limits.buffer : kind === 'reactor' ? spentOutputLimit : 0,
    )
  const r = recipe
    ? world.recipes[recipe]
    : kind === 'miner' || kind === 'fuel_miner'
      ? world.process({ kind, x, z, recipe: null } as unknown as Building)!
      : null
  if (kind === 'polymer_depot')
    check(Object.keys(input).every((k) => Object.hasOwn(polymerGoal, k)), 'Depotware')
  else if (kind === 'supply_hub')
    check(Object.keys(input).every((k) => hubGoods(world).includes(k as Item)), 'Eingangsware')
  else if (kind === 'spent_fuel_store')
    check(Object.keys(input).every((k) => k === 'spent_fuel'), 'Eingangsware')
  else if (kind === 'reactor')
    check(Object.keys(output).every((k) => k === 'spent_fuel'), 'Ausgangsware')
  else if (kind !== 'storage' && kind !== 'hand_cart' && !isDepot(kind) && !world.fuelItem({ kind }))
    for (const k of items) {
      check(!input[k] || r?.input[k], 'Eingangsware')
      check(!output[k] || r?.output[k], 'Ausgangsware')
    }
  const fluidRecipe = recipe ? world.recipes[recipe] : null
  let fluid: FluidBag | undefined
  if (holdsFluid(kind)) {
    const pump = pumpFluid[kind]
    fluid = fluidBag(o.fluid, 'Flüssigkeit', (f) =>
      pump
        ? f === pump
          ? fluidLimits.pumpBuffer
          : 0
        : kind === 'cooling_station'
          ? f === 'water' ? fluidLimits.pumpBuffer : 0
          : kind === 'fuel_storage'
          ? f === 'fuel' ? fluidLimits.tank : 0
          : kind === 'supply_hub'
            ? f === 'potable_water' ? settlementSpec.stock.potable_water : 0
          : kind === 'tank'
          ? fluidLimits.tank
          : kind === 'valve'
            ? fluidLimits.valve
            : 2 * Math.max(fluidRecipe?.fluidIn[f] ?? 0, fluidRecipe?.fluidOut[f] ?? 0),
    )
    // Tanks, valves and pumps hold one fluid; a machine holds what its recipe moves.
    check(fluidRecipe || Object.keys(fluid).length <= 1, 'Flüssigkeit')
  } else check(o.fluid === undefined, 'Flüssigkeit')
  const [held] = Object.keys(fluid ?? {}) as Fluid[]
  if (kind === 'valve')
    check(
      typeof o.open === 'boolean' &&
        (o.filter === null || fluids.includes(o.filter as Fluid)) &&
        (!o.filter || !held || held === o.filter),
      'Ventil',
    )
  else check(o.open === undefined && o.filter === undefined, 'Ventil')
  if (kind === 'tank' || kind === 'fuel_storage') check(typeof o.drain === 'boolean', 'Tank')
  else check(o.drain === undefined, 'Tank')
  let job: Building['job'] = null
  if (o.job !== null) {
    const j = record(o.job, 'Auftrag')
    check(r, 'Auftragsrezept')
    const consumed = bag(j.consumed, limits.buffer * items.length, 'Auftragsmaterial', limits.buffer)
    const takes = fluidRecipe?.fluidIn ?? {}
    const jobFluid = Object.keys(takes).length ? fluidBag(j.fluid, 'Auftragsflüssigkeit') : undefined
    check(jobFluid ? sameFluid(jobFluid, takes) : j.fluid === undefined, 'Auftragsflüssigkeit')
    const content: FluidBag = fluid ?? {},
      makes: FluidBag = fluidRecipe?.fluidOut ?? {}
    check(
      sameBag(consumed, r.input) &&
        // D-102: with the city rules full slag goes to the heap and full residue to the flare; neither stops the job.
        items.every((k) => (output[k] ?? 0) + (r.output[k] ?? 0) <= limits.buffer || (k === 'slag' && kind === 'steelworks' && world.cityRules)) &&
        fluids.every((f) => !makes[f] || (content[f] ?? 0) + makes[f] <= 2 * makes[f] || (flareable(recipe, f) && world.cityRules)),
      'Reservierung',
    )
    // V0.10 F05: ein laufender Förderauftrag trägt seine Lagerstätten-Reservierung; Menge und Eigentümer werden gegen
    // die rekonstruierte Welt geprüft, die Buchung selbst wird nach dem Laden neu vorgemerkt.
    let depositRes: Reservation | undefined
    if (j.deposit !== undefined) {
      check(kind === 'miner' || kind === 'fuel_miner', 'Reservierung')
      const d = record(j.deposit, 'Reservierung'),
        dep = depositOf(spec, integer(d.deposit, 'Reservierung')),
        want = total(r!.output)
      check(
        dep !== null && dep.item === ore(spec, x, z) && d.item === dep.item && d.state === 'held' &&
          d.owner === 'building:' + String(o.id),
        'Reservierung',
      )
      const units = integer(d.units, 'Reservierung', 100, 1),
        planned = integer(d.planned, 'Reservierung', want, 1)
      // D-96: the units depend on what was taken before; a job costs at most the rounded-up need of its pieces.
      check(units * dep.conc > (planned - 1) * 100 && units <= Math.ceil((planned * 100) / dep.conc), 'Reservierung')
      depositRes = {
        id: integer(d.id, 'Reservierung', Number.MAX_SAFE_INTEGER, 1),
        deposit: dep.id,
        item: dep.item,
        units,
        planned,
        owner: d.owner,
        state: 'held',
      }
    }
    job = {
      remaining: integer(j.remaining, 'Restzeit', r.ticks, 1),
      consumed,
      ...(jobFluid ? { fluid: jobFluid } : {}),
      ...(depositRes ? { deposit: depositRes } : {}),
    }
  }
  const count = slotCount(kind)
  check(
    Array.isArray(o.slots) &&
      o.slots.length === count &&
      o.slots.every((k) => k === null || items.includes(k)),
    'Bandplätze',
  )
  const fields: Building = {
    id: integer(o.id, 'Gebäude-ID', Number.MAX_SAFE_INTEGER - 1, 1),
    kind,
    x,
    z,
    rotation: integer(o.rotation, 'Drehung', 3),
    left: o.left,
    recipe,
    input,
    output,
    job,
    slots: [...o.slots],
    cursor: integer(o.cursor, 'Förderrichtung', kind === 'splitter' || kind === 'merger' ? 2 : 0),
  }
  // D-73: only Foundations saves from schema 25 on carry storeys; storey 0 is never written.
  if (o.storey !== undefined) {
    check(world.foundations && o.storey === 1, 'Geschoss')
    fields.storey = 1
  }
  if (kind === 'buffer') {
    check(
      Array.isArray(o.queue) &&
        o.queue.length <= limits.transit &&
        o.queue.every((k) => items.includes(k)),
      'Durchgangslager',
    )
    fields.queue = [...o.queue]
  } else check(o.queue === undefined, 'Durchgangslager')
  if (kind === 'storage' || isDepot(kind)) {
    check(
      o.outlet === null || o.outlet === 'all' || items.includes(o.outlet as Item),
      'Lagerausgang',
    )
    check(!o.outlet || world.researched.includes('logistics_1'), 'Lagerausgang')
    fields.outlet = o.outlet as Outlet
  } else if (kind === 'spent_fuel_store') {
    // V0.7 (D-54): the spent fuel store has a fixed outlet for its only good.
    check(o.outlet === 'spent_fuel', 'Lagerausgang')
    fields.outlet = 'spent_fuel'
  } else check(o.outlet === undefined, 'Lagerausgang')
  if (kind !== 'reactor') check(o.tripped === undefined, 'Abschaltung')
  const fuel = world.fuelItem({ kind })
  if (world.foundations && fuel) {
    // D-100 (Z5): the civilization coal generator also holds canisters; their ember lasts longer than that of coal.
    const fuels = world.fuelsOf({ kind })
    check(Object.keys(input).every((k) => fuels.includes(k as Item)), 'Eingangsware')
    if (o.burn !== undefined) {
      fields.burn = integer(o.burn, 'Restenergie', Math.max(...fuels.map((k) => world.fuelEnergy(k))) - 1)
    }
  } else if (kind === 'coal_generator') {
    check(Object.keys(input).every((k) => k === 'coal'), 'Eingangsware')
    fields.burn = integer(o.burn, 'Brennzähler', limits.burn)
  } else if (kind === 'reactor') {
    // V0.7 (D-54): burn counts the ticks of the element; a reactor element burns 3000 ticks. Written only when above zero.
    check(Object.keys(input).every((k) => k === 'nuclear_fuel'), 'Eingangsware')
    if (o.burn !== undefined) fields.burn = integer(o.burn, 'Brennzähler', fuelBurnTicks)
    if (o.tripped !== undefined) check(o.tripped === true, 'Abschaltung')
    if (o.tripped) fields.tripped = true
  } else {
    check(o.burn === undefined, 'Brennzähler')
    check(o.tripped === undefined, 'Abschaltung')
  }
  // V0.7 (D-52): load priority only on buildings that draw power; storage banks hold charge in kJ.
  if (o.gridPriority !== undefined) {
    check(catalog[kind].mw > 0, 'Lastpriorität')
    fields.gridPriority = integer(o.gridPriority, 'Lastpriorität', 9, 1)
  }
  // V0.7.1 (D-56): written only when the player took the building off the grid; only on buildings that draw power.
  if (o.off !== undefined) {
    check(o.off === true && catalog[kind].mw > 0, 'Vom Netz')
    fields.off = true
  }
  if (kind === 'storage_bank') fields.charge = integer(o.charge, 'Speicherladung', world.energySpec.bank.capacity)
  else check(o.charge === undefined, 'Speicherladung')
  if (fluid) fields.fluid = fluid
  if (kind === 'valve') {
    fields.open = o.open as boolean
    fields.filter = o.filter as Fluid | null
  }
  if (kind === 'tank' || kind === 'fuel_storage') fields.drain = o.drain as boolean
  if (kind === 'signal_sensor') {
    check(o.item === null || items.includes(o.item as Item), 'Messstelle')
    fields.item = o.item as Item | null
    fields.busy = integer(o.busy, 'Messstelle', 100)
    fields.level = integer(o.level, 'Messstelle', 100)
  } else check(o.busy === undefined && o.level === undefined && (o.item === undefined || isDepot(kind)), 'Messstelle')
  if (isDepot(kind)) {
    check(o.item === null || items.includes(o.item as Item), 'Depotfilter')
    fields.item = o.item as Item | null
    fields.reserve = integer(o.reserve, 'Mindestpuffer', depotSpec[kind].capacity)
  } else check(o.reserve === undefined, 'Mindestpuffer')
  if (kind === 'signal_controller') {
    const rule = record(o.rule, 'Regel')
    check(Object.keys(rule).length === 7 && validRule(rule as Rule), 'Regel')
    check(rule.sensor === null || (Number.isSafeInteger(rule.sensor) && (rule.sensor as number) >= 1), 'Regel')
    check(typeof o.on === 'boolean', 'Regler')
    fields.rule = rule as Rule
    fields.on = o.on
  } else check(o.rule === undefined && o.on === undefined, 'Regler')
  return fields
}
// D-48: open freight orders; every stored state must be one the simulation can reach.
// D-49: routes and trucks come first, so orders can name their route and trucks their order.
function restoreFreight(w: SessionWorld, value: unknown) {
  const freight = record(value, 'Fracht')
  w.nextOrderId = integer(freight.nextOrderId, 'Fracht', Number.MAX_SAFE_INTEGER - 1, 1)
  w.nextRouteId = integer(freight.nextRouteId, 'Strecke', Number.MAX_SAFE_INTEGER - 1, 1)
  w.nextVehicleId = integer(freight.nextVehicleId, 'LKW', Number.MAX_SAFE_INTEGER - 1, 1)
  // D-50: a train's order may carry up to its full load, more than a truck-sized one.
  const orderLimit = train.maxWagons * train.wagonCapacity
  const depot = (v: unknown, field: string) => {
    const b = w.buildings.get(v as number)
    check(b !== undefined && isDepot(b.kind), field)
    return b.id
  }
  check(Array.isArray(freight.routes) && freight.routes.length <= limits.routes, 'Strecke')
  let lastRoute = 0
  for (const entry of freight.routes) {
    const r = record(entry, 'Strecke')
    check(Object.keys(r).length === (r.stockGoal === undefined ? 12 : 13), 'Strecke')
    const id = integer(r.id, 'Strecke', w.nextRouteId - 1, 1)
    check(id > lastRoute, 'Strecke')
    lastRoute = id
    const source = depot(r.source, 'Strecke'),
      destination = depot(r.destination, 'Strecke')
    // 0.9.9-A (D-74): both ends on one network: rail stations by rail, freight depots and terminals by road.
    const rail = (id: number) => w.buildings.get(id)!.kind === 'rail_station'
    check(source !== destination && rail(source) === rail(destination), 'Strecke')
    check(r.item === null || items.includes(r.item as Item), 'Strecke')
    const wait = r.wait === null ? null : integer(r.wait, 'Strecke', 36000, 10),
      every = r.every === null ? null : integer(r.every, 'Strecke', 36000, 60)
    check(wait === null || every === null, 'Strecke')
    check(typeof r.locked === 'boolean', 'Strecke')
    // D-51: target, priority, creation tick and the delivery log of the last 16 minutes.
    const target = r.target === null ? null : integer(r.target, 'Strecke', 2400, 1),
      priority = integer(r.priority, 'Strecke', 9, 1),
      created = integer(r.created, 'Strecke', w.tick)
    check(Array.isArray(r.log) && r.log.length === 16, 'Strecke')
    const log = r.log.map((n) => integer(n, 'Strecke')),
      logMinute = integer(r.logMinute, 'Strecke', Math.floor(w.tick / 600))
    const terminal = r.stockGoal === undefined ? {} : { stockGoal: integer(r.stockGoal, 'Regionalterminal', depotSpec.freight_terminal.capacity, 1) }
    w.routes.push({ id, source, destination, item: r.item as Item | null, wait, locked: r.locked, every, target, priority, created, log, logMinute, ...terminal })
  }
  check(Array.isArray(freight.orders) && freight.orders.length <= limits.orders, 'Frachtauftrag')
  let last = 0
  for (const entry of freight.orders) {
    const o = record(entry, 'Frachtauftrag')
    check(Object.keys(o).length === (o.urgent === undefined ? 10 : 11), 'Frachtauftrag')
    const id = integer(o.id, 'Frachtauftrag', w.nextOrderId - 1, 1)
    check(id > last, 'Frachtauftrag')
    last = id
    const source = depot(o.source, 'Frachtauftrag'),
      destination = depot(o.destination, 'Frachtauftrag')
    check(source !== destination, 'Frachtauftrag')
    const route = o.route === null ? null : integer(o.route, 'Frachtauftrag', w.nextRouteId - 1, 1)
    check(
      route === null || w.routes.some((r) => r.id === route && r.source === source && r.destination === destination),
      'Frachtauftrag',
    )
    const reservation = bag(o.reservation, orderLimit, 'Frachtauftrag'),
      cargo = bag(o.cargo, orderLimit, 'Frachtauftrag'),
      travel = integer(o.travel, 'Frachtauftrag', limits.travel, 1),
      status = o.status as FreightStatus
    check(freightStatuses.includes(status), 'Frachtauftrag')
    const departureTick = o.departureTick === null ? null : integer(o.departureTick, 'Frachtauftrag'),
      arrivalTick = o.arrivalTick === null ? null : integer(o.arrivalTick, 'Frachtauftrag')
    const idle = total(reservation) === 0 && total(cargo) >= 1
    const valid: Record<FreightStatus, boolean> = {
      // 0.9.9-B (D-74): with signals a loaded train may wait at the platform, and an unloaded one at the destination.
      loading: departureTick === null && arrivalTick === null && (total(reservation) >= 1 || (w.foundations && idle)),
      transit:
        idle && departureTick !== null && arrivalTick !== null && departureTick <= w.tick && w.tick < arrivalTick && arrivalTick - departureTick === travel,
      unloading:
        (idle || (w.foundations && total(reservation) === 0 && total(cargo) === 0)) && departureTick !== null && arrivalTick !== null && arrivalTick - departureTick === travel && arrivalTick <= w.tick,
      returning:
        idle && departureTick !== null && arrivalTick !== null && departureTick <= w.tick && w.tick < arrivalTick && arrivalTick - departureTick >= 1 && arrivalTick - departureTick <= travel,
      restoring: idle && (departureTick === null ? arrivalTick === null : arrivalTick !== null && arrivalTick <= w.tick),
    }
    check(valid[status], 'Frachtauftrag')
    check(o.urgent === undefined || (o.urgent === true && route !== null), 'Notversorgung')
    const order: Order = {
      id,
      route,
      source,
      destination,
      reservation,
      cargo,
      travel,
      departureTick,
      arrivalTick,
      status,
      ...(o.urgent === true ? { urgent: true } : {}),
    }
    w.orders.push(order)
  }
  check(Array.isArray(freight.vehicles) && freight.vehicles.length <= limits.vehicles, 'LKW')
  let lastVehicle = 0
  const assigned = new Set<number>()
  for (const entry of freight.vehicles) {
    const v = record(entry, 'LKW')
    check(Object.keys(v).length === 7, 'LKW')
    const id = integer(v.id, 'LKW', w.nextVehicleId - 1, 1)
    check(id > lastVehicle, 'LKW')
    lastVehicle = id
    const route = integer(v.route, 'LKW', w.nextRouteId - 1, 1)
    check(w.routes.some((r) => r.id === route), 'LKW')
    // D-50: trucks only on road routes, trains of 1 to 4 wagons only on rail routes.
    const wagons = integer(v.wagons, 'LKW', train.maxWagons)
    check(w.buildings.get(w.routes.find((r) => r.id === route)!.source)!.kind === 'rail_station' ? wagons >= 1 : wagons === 0, 'LKW')
    const order = v.order === null ? null : integer(v.order, 'LKW', w.nextOrderId - 1, 1)
    check(order === null || (!assigned.has(order) && w.orders.some((o) => o.id === order && o.route === route)), 'LKW')
    if (order !== null) assigned.add(order)
    const since = integer(v.since, 'LKW', w.tick),
      departureTick = v.departureTick === null ? null : integer(v.departureTick, 'LKW'),
      arrivalTick = v.arrivalTick === null ? null : integer(v.arrivalTick, 'LKW')
    check(
      (departureTick === null && arrivalTick === null) ||
        (order === null && departureTick !== null && arrivalTick !== null && departureTick <= w.tick && w.tick < arrivalTick),
      'LKW',
    )
    w.vehicles.push({ id, route, order, since, departureTick, arrivalTick, wagons })
  }
  // D-50/D-74: no two running trains on one line without signals or in one block.
  const conflict = trainConflict(w)
  check(conflict === null, conflict ?? '')
  // Every order on a route belongs to exactly one truck of that route.
  for (const o of w.orders) {
    check(o.route === null || assigned.has(o.id), 'Frachtauftrag')
    if (w.foundations) {
      const wagons = w.vehicles.find((v) => v.order === o.id)?.wagons ??
        (w.buildings.get(o.source)!.kind === 'rail_station' ? train.maxWagons : 0)
      check(cargoFits(o.cargo, wagons, o.reservation, w.profile), 'Nutzlast')
    }
  }
  for (const d of w.buildings.values()) {
    if (!isDepot(d.kind)) continue
    const reserved = w.reserved(d.id)
    check(items.every((k) => (reserved[k] ?? 0) <= (d.input[k] ?? 0)), 'Reservierung')
  }
}
function restoreFollowUp(world: SessionWorld, value: unknown) {
  if (value === null) return
  const active = record(value, 'Folgeauftrag')
  const order = world.nextFollowUp
  check(order && active.id === order.id && typeof active.qualified === 'boolean', 'Folgeauftrag')
  const delivered = bag(active.delivered, total(order.goal), 'Folgelieferungen')
  check(items.every((k) => (delivered[k] ?? 0) <= (order.goal[k] ?? 0)), 'Folgelieferungen')
  check(!active.qualified || total(delivered) < total(order.goal), 'Auftragsabschluss')
  const progress: NonNullable<SessionWorld['followUp']> = {
    id: order.id,
    delivered,
    qualified: active.qualified,
    activity: {},
  }
  for (const [k, v] of Object.entries(record(active.activity, 'Ausbauziel'))) {
    const id = integer(Number(k), 'Gebäude-ID', world.nextId - 1, 1)
    const b = world.buildings.get(id)
    const entry = record(v, 'Ausbauziel')
    check(String(id) === k && b && !progress.qualified, 'Ausbauziel')
    if (order.id === 'collecting-line') {
      check(b.kind === 'merger', 'Ausbauziel')
      const received = integer(entry.received, 'Eingangsseiten', 15)
      const sent = integer(entry.sent, 'Ausgang', 1)
      const ports = mergerInputs(b.rotation).reduce((mask, side) => mask | (1 << side), 0)
      check((received & ports) === received && (!sent || !(received & (received - 1))), 'Ausbauziel')
      progress.activity[id] = { received, sent }
    } else {
      check(order.id === 'shipping-buffer' && b.kind === 'buffer', 'Ausbauziel')
      const received = integer(entry.received, 'Übernommene Waren', shippingQuantity)
      const sent = integer(entry.sent, 'Weitergegebene Waren', shippingQuantity)
      check(received + sent < shippingQuantity * 2, 'Ausbauziel')
      progress.activity[id] = { received, sent }
    }
  }
  world.followUp = progress
}
// Pure migrations: each returns a new object and never mutates its input.
function from1(o: Record<string, unknown>): Record<string, unknown> {
  return { ...o, schemaVersion: 2, completedFollowUps: [], followUp: null }
}
function from2(o: Record<string, unknown>): Record<string, unknown> {
  // Same guide that decode() produced for a missing guide in V0.2.
  const guide =
    o.guide === undefined
      ? { enabled: false, zoomed: false, practiceBand: null, practice: 'build' }
      : o.guide
  return { ...o, schemaVersion: 3, contentVersion: 1, guide }
}
function from3(o: Record<string, unknown>): Record<string, unknown> {
  const buildings = Array.isArray(o.buildings)
    ? o.buildings.map((b) => (b?.kind === 'storage' ? { ...b, outlet: null } : b))
    : o.buildings
  return {
    ...o,
    schemaVersion: 4,
    researched: [],
    research: null,
    phases: { completed: [], delivered: {} },
    buildings,
  }
}
function from4(o: Record<string, unknown>): Record<string, unknown> {
  return { ...o, schemaVersion: 5, lines: [] }
}
function from5(o: Record<string, unknown>): Record<string, unknown> {
  const phases = record(o.phases, 'Phasen')
  return {
    ...o,
    schemaVersion: 6,
    phases: { ...phases, motorTest: { start: null, count: 0, streak: 0 } },
  }
}
function from6(o: Record<string, unknown>): Record<string, unknown> {
  return { ...o, schemaVersion: 7, spills: [] }
}
function from7(o: Record<string, unknown>): Record<string, unknown> {
  return { ...o, schemaVersion: 8 }
}
function from8(o: Record<string, unknown>): Record<string, unknown> {
  return { ...o, schemaVersion: 9, freight: { nextOrderId: 1, orders: [] } }
}
function from10(o: Record<string, unknown>): Record<string, unknown> {
  const freight = record(o.freight, 'Fracht')
  // D-50: routes get no timetable, trucks no wagons.
  const routes = Array.isArray(freight.routes) ? freight.routes.map((r) => ({ ...record(r, 'Strecke'), every: null })) : freight.routes
  const vehicles = Array.isArray(freight.vehicles) ? freight.vehicles.map((v) => ({ ...record(v, 'LKW'), wagons: 0 })) : freight.vehicles
  return { ...o, schemaVersion: 11, freight: { ...freight, routes, vehicles } }
}
// D-51: routes get no target, priority 5 and an empty delivery log that starts at the save's tick.
function from11(o: Record<string, unknown>): Record<string, unknown> {
  const freight = record(o.freight, 'Fracht')
  const routes = Array.isArray(freight.routes)
    ? freight.routes.map((r) => ({
        ...record(r, 'Strecke'),
        target: null,
        priority: 5,
        created: o.tick,
        log: new Array(16).fill(0),
        logMinute: Math.floor(Number(o.tick) / 600),
      }))
    : freight.routes
  return { ...o, schemaVersion: 12, freight: { ...freight, routes } }
}
// V0.7 (D-52): priorities and bank charges are new fields; absent means priority 5 and an empty bank.
function from12(o: Record<string, unknown>): Record<string, unknown> {
  return { ...o, schemaVersion: 13 }
}
// V0.7 (D-54): reactor burn, trips and cooling water are new fields; nothing in a version 13 save converts.
function from13(o: Record<string, unknown>): Record<string, unknown> {
  return { ...o, schemaVersion: 14 }
}
// V0.7.1 (D-56): the off switch is a new optional building field; nothing in a version 14 save converts.
function from14(o: Record<string, unknown>): Record<string, unknown> {
  return { ...o, schemaVersion: 15 }
}
// V0.7.1 (D-57): a network record [id, class] meant the whole class was served. It becomes [id, class, last id]:
// every consumer of that class and below has an id up to the newest building, so all of them stay served.
function from15(o: Record<string, unknown>): Record<string, unknown> {
  const grid = o.grid ?? []
  check(Array.isArray(grid) && grid.every((entry) => Array.isArray(entry) && entry.length === 2), 'Netz')
  const last = integer(o.nextBuildingId, 'Nächste ID', Number.MAX_SAFE_INTEGER - 1, 1) - 1
  return { ...o, schemaVersion: 16, grid: grid.map((entry) => [...entry, last]) }
}
// V0.8 (D-58): the settlement is a new field; a version 16 save has no hub and no settlement.
function from16(o: Record<string, unknown>): Record<string, unknown> {
  return { ...o, schemaVersion: 17, settlement: null }
}
function from17(o: Record<string, unknown>) {
  return { ...o, schemaVersion: 18 }
}
// V0.9 (D-61): the unlocked regions are a new optional field; a version 18 save has the default.
function from18(o: Record<string, unknown>) {
  return { ...o, schemaVersion: 19 }
}
// V0.9 (D-64): settlements replace the single settlement; an old one becomes the east settlement. Absent or null stays absent.
function from19(o: Record<string, unknown>): Record<string, unknown> {
  const { settlement, ...rest } = o
  if (settlement === undefined || settlement === null) return { ...rest, schemaVersion: 20 }
  return { ...rest, schemaVersion: 20, settlements: [{ ...record(settlement, 'Siedlung'), region: 'east' }] }
}
function from9(o: Record<string, unknown>): Record<string, unknown> {
  const freight = record(o.freight, 'Fracht')
  return { ...o, schemaVersion: 10, freight: { ...freight, nextRouteId: 1, routes: [], nextVehicleId: 1, vehicles: [] } }
}
function isTech(v: unknown): v is Tech {
  return typeof v === 'string' && Object.hasOwn(techs, v)
}
function restoreResearch(w: SessionWorld, researched: unknown, research: unknown) {
  check(Array.isArray(researched) && researched.every(isTech), 'Forschung')
  const done: Tech[] = []
  for (const tech of researched) {
    check(
      !done.includes(tech) && w.techs[tech].requires.every((p) => done.includes(p)),
      'Forschung',
    )
    done.push(tech)
  }
  w.researched = done
  if (research === null) return
  const active = record(research, 'Laufende Forschung')
  check(
    isTech(active.tech) &&
      implemented.includes(active.tech) &&
      !done.includes(active.tech) &&
      w.techs[active.tech].requires.every((p) => done.includes(p)),
    'Laufende Forschung',
  )
  w.research = {
    tech: active.tech,
    remaining: integer(active.remaining, 'Laufende Forschung', w.techs[active.tech].ticks, 1),
  }
}
// V0.9 (D-61, D-62): the unlocked regions follow research and are no longer written. A schema 19 field is still checked:
// known ids without duplicates, home and east always, the north only with regional_mapping researched.
function restoreRegions(w: SessionWorld, value: unknown) {
  const north = w.researched.includes('regional_mapping')
  if (value !== undefined) {
    check(Array.isArray(value) && value.every((r) => regionIds.includes(r)) && new Set(value).size === value.length, 'Regionen')
    check(value.includes('home') && value.includes('east') && (north || !value.includes('north')), 'Regionen')
  }
}
// V0.8 (D-58), D-64: at most one supply hub per region; a hub lies in the Ostregion, or in the Nordregion with interregional_exchange.
// Settlements are one per region, east before north. Absent means none (schema 16, 19 and encode).
function restoreSettlements(w: SessionWorld, value: unknown) {
  const hubs = [...w.buildings.values()].filter((b) => b.kind === 'supply_hub')
  const hubRegions = hubs.map((b) => regionOf(b.x, b.z, w.spec))
  check(
    new Set(hubRegions).size === hubs.length &&
      (w.civilization || hubRegions.every((r) => r === 'east' || (r === 'north' && w.researched.includes('interregional_exchange')))),
    'Versorgungshub',
  )
  const entries = value === undefined ? [] : value
  check(Array.isArray(entries) && entries.length <= settlementRegions.length, 'Siedlung')
  const settlements: Settlement[] = []
  for (const entry of entries) settlements.push(restoreSettlement(w, entry, hubs, settlements))
  const assigned = settlements.flatMap((s) => Object.values(s.routes ?? {}))
  check(new Set(assigned).size === assigned.length, 'Siedlungsrouten')
  // A hub always belongs to the settlement of its region (D-58).
  check(hubRegions.every((r) => settlements.some((s) => s.region === r)), 'Siedlung')
  w.settlements = settlements
}
function restoreSettlement(w: SessionWorld, value: unknown, hubs: Building[], before: Settlement[]): Settlement {
  const s = record(value, 'Siedlung')
  const region = s.region as SettlementRegion
  check(
    settlementRegions.includes(region) &&
      before.every((o) => settlementRegions.indexOf(o.region) < settlementRegions.indexOf(region)) &&
      (w.civilization || (region !== 'home' && (region !== 'north' || w.researched.includes('interregional_exchange')))),
    'Siedlung',
  )
  const hub = s.hub === null ? null : integer(s.hub, 'Siedlung')
  check(hub === (hubs.find((b) => regionOf(b.x, b.z, w.spec) === region)?.id ?? null), 'Siedlung')
  const acc = record(s.acc, 'Siedlung')
  let last: Quota | null = null
  if (s.last !== null) {
    const q = record(s.last, 'Siedlung')
    last = {
      food: integer(q.food, 'Siedlung', 100),
      potable_water: integer(q.potable_water, 'Siedlung', 100),
      consumer_goods: q.consumer_goods === null ? null : integer(q.consumer_goods, 'Siedlung', 100),
      power: integer(q.power, 'Siedlung', 100),
    }
    // D-100: the early needs of the civilization profile.
    if (w.civilization) Object.assign(last, { coal: integer(q.coal, 'Siedlung', 100), iron_rod: integer(q.iron_rod, 'Siedlung', 100) })
    // D-101: goods of the growing town, present once the settlement has asked for them.
    if (w.cityRules) for (const { good } of cityNeeds) if (typeof q[good] === 'number') last[good] = integer(q[good], 'Siedlung', 100)
  }
  const settlement: Settlement = {
    region,
    hub,
    population: integer(s.population, 'Siedlung', 100000, settlementFloor(w)),
    attractiveness: integer(s.attractiveness, 'Siedlung', 100),
    full: integer(s.full, 'Siedlung'),
    short: integer(s.short, 'Siedlung'),
    acc: {
      food: integer(acc.food, 'Siedlung', 99),
      potable_water: integer(acc.potable_water, 'Siedlung', 99),
      consumer_goods: integer(acc.consumer_goods, 'Siedlung', 99),
      ...(w.civilization ? { coal: integer(acc.coal, 'Siedlung', 99), iron_rod: integer(acc.iron_rod, 'Siedlung', 99) } : {}),
      ...(w.cityRules ? Object.fromEntries(cityNeeds.filter((n) => acc[n.good] !== undefined).map((n) => [n.good, integer(acc[n.good], 'Siedlung', 99)])) : {}),
    },
    powered: integer(s.powered, 'Siedlung', settlementSpec.minute),
    last,
  }
  // D-105: only cities have heat pumps, and never more than one per minute played.
  if (s.heatPumps !== undefined) {
    check(w.cityRules, 'Siedlung')
    settlement.heatPumps = integer(s.heatPumps, 'Siedlung', Math.floor(w.tick / settlementSpec.minute), 1)
  }
  if (s.routes !== undefined) {
    const routes = record(s.routes, 'Siedlungsrouten')
    check(w.researched.includes('urban_planning') && Object.keys(routes).every((key) => settlementGoods.some((item) => item === key)), 'Siedlungsrouten')
    settlement.routes = {}
    for (const item of settlementGoods)
      if (routes[item] !== undefined) settlement.routes[item] = integer(routes[item], 'Siedlungsroute', w.nextRouteId - 1, 1)
  }
  if (s.goal !== undefined) {
    const goal = record(s.goal, 'Siedlungsziel')
    // D-64: the goal belongs to the east settlement only.
    check(region === 'east' && w.researched.includes('civic_industry') && w.energyComplete && typeof goal.eligible === 'boolean', 'Siedlungsziel')
    settlement.goal = { minutes: integer(goal.minutes, 'Siedlungsziel', settlementGoal.minutes), eligible: goal.eligible }
  }
  return settlement
}
function planetaryEvidence(value: unknown, label: string, first: number, last: number) {
  const entries = record(value, label)
  const evidence: NonNullable<PlanetaryGoal['last']> = {}
  for (const [key, minute] of Object.entries(entries)) {
    const pair = planetaryPairs.find((pair) => pair === key)
    check(pair, label)
    evidence[pair] = integer(minute, label, last, first)
  }
  return evidence
}
function restorePlanetaryGoal(w: SessionWorld, value: unknown, schemaVersion: unknown, contentVersion: number) {
  if (value === undefined) return
  const label = 'Planetarer Auftrag'
  const [east, north] = w.settlements
  check((w.foundations || ((schemaVersion === 23 || schemaVersion === WORLD_SCHEMA_VERSION || (schemaVersion === DEPOSIT_SCHEMA_VERSION || (schemaVersion === EXPLORATION_SCHEMA_VERSION || schemaVersion === TRIP_SCHEMA_VERSION))) && contentVersion === 22)) && north && east?.goal?.minutes === settlementGoal.minutes &&
    w.researched.includes('planetary_coordination'), label)
  const state = record(value, label)
  check(Object.keys(state).every((key) => key === 'minutes' || key === 'last' || key === 'completedAt'), label)
  const minutes = integer(state.minutes, label, planetaryGoalMinutes)
  const elapsed = Math.floor(w.tick / settlementSpec.minute)
  const supplied = () => minutes <= Math.min(east.full, north.full) && fullySupplied(east) && fullySupplied(north)
  if (minutes === planetaryGoalMinutes) {
    const earliest = settlementGoal.minutes + planetaryGoalMinutes
    const completedAt = integer(state.completedAt, label, elapsed, earliest)
    const last = planetaryEvidence(state.last, label, completedAt - planetaryGoalMinutes + 1, completedAt)
    const sinceCompletion = elapsed - completedAt
    for (const settlement of [east, north]) {
      // A current short streak cannot overlap the completion minute. A full streak that
      // reaches it must also cover the entire qualifying window.
      check(settlement.short <= sinceCompletion && (settlement.full < sinceCompletion ||
        (settlement.full >= planetaryGoalMinutes + sinceCompletion && fullySupplied(settlement))), label)
    }
    check(Object.keys(last).length >= 2, label)
    w.planetaryGoal = { minutes, completedAt, last }
    return
  }
  check(state.completedAt === undefined && elapsed >= settlementGoal.minutes + minutes && (minutes === 0 || supplied()), label)
  check(Math.max(east.powered, north.powered) <= w.tick % settlementSpec.minute, label)
  const goal: PlanetaryGoal = { minutes }
  if (state.last !== undefined)
    goal.last = planetaryEvidence(state.last, label, elapsed - minutes + 1, Math.ceil(w.tick / settlementSpec.minute))
  w.planetaryGoal = goal
}
function motorTest(v: unknown, tick: number): MotorTest {
  const t = record(v, 'Motortest')
  const start = t.start === null ? null : integer(t.start, 'Motortest', tick)
  check(start === null || start >= tick - motorWindow, 'Motortest')
  const count = integer(t.count, 'Motortest', 100000)
  const streak = integer(t.streak, 'Motortest', motorWindows)
  // States advanceMotorTest can reach: waiting (null, 0, 0), open window (start, n, < windows), passed (null, 0, windows).
  check(
    start === null ? count === 0 && (streak === 0 || streak === motorWindows) : streak < motorWindows,
    'Motortest',
  )
  return { start, count, streak }
}
export function decode(text: string) {
  check(typeof text === 'string' && text.length <= cityLimits.saveBytes, 'Dateigröße')
  const size = new TextEncoder().encode(text).length
  let o = record(JSON.parse(text), 'Format')
  check(
    o.schemaVersion === 1 ||
      o.schemaVersion === 2 ||
      o.schemaVersion === 3 ||
      o.schemaVersion === 4 ||
      o.schemaVersion === 5 ||
      o.schemaVersion === 6 ||
      o.schemaVersion === 7 ||
      o.schemaVersion === 8 ||
      o.schemaVersion === 9 ||
      o.schemaVersion === 10 ||
      o.schemaVersion === 11 ||
      o.schemaVersion === 12 ||
      o.schemaVersion === 13 ||
      o.schemaVersion === 14 ||
      o.schemaVersion === 15 ||
      o.schemaVersion === 16 ||
      o.schemaVersion === 17 ||
      o.schemaVersion === 18 ||
      o.schemaVersion === 19 ||
      o.schemaVersion === 20 ||
      o.schemaVersion === 21 ||
      o.schemaVersion === 22 ||
      o.schemaVersion === 23 || o.schemaVersion === 24 || o.schemaVersion === 25 || o.schemaVersion === WORLD_SCHEMA_VERSION ||
      (o.schemaVersion === DEPOSIT_SCHEMA_VERSION || (o.schemaVersion === EXPLORATION_SCHEMA_VERSION || o.schemaVersion === TRIP_SCHEMA_VERSION)),
    'Schemaversion ' + String(o.schemaVersion),
  )
  const schemaVersion = o.schemaVersion
  // V0.10 A15 (D-82): Schema 26 trägt einen Weltkopf. Erst werden Versionspaar, Profil und Welt geprüft und die
  // Welt gebaut, dann wird der Zustand gegen genau diese Welt geprüft. Ein beschädigter Kopf fällt nie aufs Altformat zurück.
  // V0.10 F03 (D-82): Schema 27 ist Schema 26 plus optionales Objekt `deposits`.
  const worldSave = schemaVersion === WORLD_SCHEMA_VERSION || (schemaVersion === DEPOSIT_SCHEMA_VERSION || (schemaVersion === EXPLORATION_SCHEMA_VERSION || schemaVersion === TRIP_SCHEMA_VERSION))
  const legacyFoundations = schemaVersion === 24 || schemaVersion === 25
  const implicitContent = schemaVersion === 1 || schemaVersion === 2
  let minimum = 1, maximum = CONTENT_VERSION
  if (legacyFoundations) {
    minimum = legacyFoundationsContent
    maximum = schemaVersion === 25 ? industrialContent : legacyFoundationsContent
  } else if (schemaVersion === 23) {
    minimum = CONTENT_VERSION
  } else if (implicitContent) {
    maximum = 1
  } else if (worldSave) {
    minimum = CONTENT_VERSION
    maximum = CIVILIZATION_CONTENT
  }
  const contentVersion = integer(
    implicitContent && o.contentVersion === undefined ? 1 : o.contentVersion,
    'Inhaltsversion', maximum, minimum,
  )
  const save = worldSave ? decodeWorldSave(o.world, contentVersion) : null
  check(!save || (o.seed === undefined && o.terrainVersion === undefined), 'Weltbeschreibung')
  const foundations = save ? save.foundations : legacyFoundations
  if (!worldSave) {
    if (o.schemaVersion === 1) o = from1(o)
    if (o.schemaVersion === 2) o = from2(o)
    if (o.schemaVersion === 3) o = from3(o)
    if (o.schemaVersion === 4) o = from4(o)
    if (o.schemaVersion === 5) o = from5(o)
    if (o.schemaVersion === 6) o = from6(o)
    if (o.schemaVersion === 7) o = from7(o)
    if (o.schemaVersion === 8) o = from8(o)
    if (o.schemaVersion === 9) o = from9(o)
    if (o.schemaVersion === 10) o = from10(o)
    if (o.schemaVersion === 11) o = from11(o)
    if (o.schemaVersion === 12) o = from12(o)
    if (o.schemaVersion === 13) o = from13(o)
    if (o.schemaVersion === 14) o = from14(o)
    if (o.schemaVersion === 15) o = from15(o)
    if (o.schemaVersion === 16) o = from16(o)
    if (o.schemaVersion === 17) o = from17(o)
    if (o.schemaVersion === 18) o = from18(o)
    if (o.schemaVersion === 19) o = from19(o)
    check(foundations ? o.terrainVersion === TERRAIN_VERSION : o.work === undefined, 'Feldwerkstatt')
    check(o.seed === SEED, 'Geländeversion')
    integer(o.terrainVersion, 'Geländeversion', TERRAIN_VERSION, 1)
  }
  const w = new SessionWorld(foundations, save ? save.profile : contentVersion === industrialContent ? 'industrial' : 'legacy', save ? save.spec : LEGACY_WORLD, Boolean(save?.civilization))
  check(size <= w.bounds.saveBytes, 'Dateigröße')
  // V0.10 F03: Lagerstätten nur als Abweichung (Schema 27, [ID, Rest]); fehlt das Objekt, gilt der volle Vorrat des
  // Generators. IDs, Doppelungen und Restmengen werden gegen die rekonstruierte Welt geprüft.
  if (o.deposits !== undefined) {
    check((schemaVersion === DEPOSIT_SCHEMA_VERSION || (schemaVersion === EXPLORATION_SCHEMA_VERSION || schemaVersion === TRIP_SCHEMA_VERSION)) && Array.isArray(o.deposits) && o.deposits.length <= 4096, 'Lagerstätten')
    const seen = new Set<number>(),
      entries: [number, number][] = []
    for (const entry of o.deposits as unknown[]) {
      check(
        Array.isArray(entry) && entry.length === 2 && Number.isSafeInteger(entry[0]) && Number.isSafeInteger(entry[1]),
        'Lagerstätten',
      )
      const [id, left] = entry as [number, number],
        deposit = depositOf(w.spec, id)
      // Rest nie negativ, nie über dem Vorrat und nie unter stock − Fördergrenze (mehr lässt sich nicht abbauen).
      check(!seen.has(id) && deposit !== null && left >= deposit.stock - deposit.limit && left <= deposit.stock, 'Lagerstätten')
      seen.add(id)
      entries.push([id, left])
    }
    w.stock.restore(entries)
  }
  // V0.10 G04: Erkundung (nur Generator 'world', nur Schema 28): Zellenläufe [z, x0, x1] aufsteigend und ohne
  // Überlappung, beprobte Lagerstätten-IDs aufsteigend und bekannt; jede Probe muss in der Aufdeckung liegen.
  if (o.exploration !== undefined) {
    const label = 'Erkundung'
    check((schemaVersion === EXPLORATION_SCHEMA_VERSION || schemaVersion === TRIP_SCHEMA_VERSION) && save !== null && natural(w.spec), label)
    const x = record(o.exploration, label)
    check(
      Object.keys(x).length === 2 &&
        Array.isArray(x.seen) &&
        Array.isArray(x.probed) &&
        x.seen.length <= w.spec.width * w.spec.depth &&
        x.probed.length <= 4096,
      label,
    )
    const seen: [number, number, number][] = []
    let lastZ = -1,
      lastX = -1
    for (const entry of x.seen as unknown[]) {
      check(Array.isArray(entry) && entry.length === 3 && entry.every((n) => Number.isSafeInteger(n)), label)
      const [z, x0, x1] = entry as [number, number, number]
      check(z >= 0 && z < w.spec.depth && x0 >= 0 && x0 <= x1 && x1 < w.spec.width, label)
      check(z > lastZ || (z === lastZ && x0 > lastX), label)
      lastZ = z
      lastX = x1
      seen.push([z, x0, x1])
    }
    const probed: number[] = []
    let previous = -1
    for (const value of x.probed as unknown[]) {
      check(Number.isSafeInteger(value), label)
      const id = value as number
      check(depositOf(w.spec, id) !== null && id > previous, label)
      previous = id
      probed.push(id)
    }
    let restored = true
    try {
      w.exploration.restore({ seen, probed })
    } catch {
      restored = false
    }
    check(restored, label)
  }
  w.tick = integer(o.tick, 'Zeit')
  // V0.10 G05: laufende Erkundungsfahrt (nur Schema 29, mit Weltkopf): Ziel, Fahrtweg in Schritten benachbarter
  // Zellen, Phase, Stand im Weg und Tick; der Stand darf nicht in der Zukunft liegen (Neustart setzt fort).
  if (o.trip !== undefined) {
    const label = 'Erkundungsfahrt'
    check(schemaVersion === TRIP_SCHEMA_VERSION && save !== null, label)
    const t = record(o.trip, label)
    check(Object.keys(t).length === 6, label)
    const x = integer(t.x, label, w.spec.width - 1),
      z = integer(t.z, label, w.spec.depth - 1)
    check(Array.isArray(t.path) && t.path.length >= 2 && t.path.length <= w.spec.width * w.spec.depth, label)
    const path: { x: number; z: number }[] = []
    for (const entry of t.path as unknown[]) {
      check(Array.isArray(entry) && entry.length === 2, label)
      const c = { x: integer(entry[0], label, w.spec.width - 1), z: integer(entry[1], label, w.spec.depth - 1) },
        prev = path[path.length - 1]
      check(!prev || Math.abs(prev.x - c.x) + Math.abs(prev.z - c.z) === 1, label)
      path.push(c)
    }
    check(path[path.length - 1].x === x && path[path.length - 1].z === z, label)
    check(t.phase === 'out' || t.phase === 'back', label)
    w.trip = { x, z, path, phase: t.phase, at: integer(t.at, label, path.length - 1), since: integer(t.since, label, w.tick) }
  }
  w.nextId = integer(o.nextBuildingId, 'Nächste ID', Number.MAX_SAFE_INTEGER - 1, 1)
  w.inventory = bag(o.inventory, 500, 'Inventar')
  w.delivered = bag(o.delivered, 150, 'Lieferungen')
  check(
    Object.keys(w.delivered).every((k) => Object.hasOwn(goal, k)) &&
      products.every((k) => (w.delivered[k] ?? 0) <= goal[k]),
    'Lieferziel',
  )
  Object.assign(w.produced, bag(o.produced, Number.MAX_SAFE_INTEGER, 'Produktion'))
  Object.assign(w.stored, bag(o.stored, Number.MAX_SAFE_INTEGER, 'Einlagerung'))
  const flags = record(o.tutorial, 'Schichtbuch')
  for (const k of Object.keys(w.flags) as (keyof typeof w.flags)[]) {
    const value = flags[k]
    check(typeof value === 'boolean', 'Schichtbuch')
    w.flags[k] = value
  }
  const completed = o.completedFollowUps
  check(
    Array.isArray(completed) &&
      completed.length <= followUps.length &&
      (!completed.length || w.won) &&
      completed.every((id, i) => id === followUps[i].id),
    'Auftragsabschlüsse',
  )
  w.completedFollowUps = [...completed]
  const phaseState = record(o.phases, 'Phasen')
  const completedPhases = phaseState.completed
  check(
    Array.isArray(completedPhases) &&
      completedPhases.length <= phases.length &&
      (!completedPhases.length || w.won) &&
      completedPhases.every((id, i) => id === phases[i].id),
    'Phase',
  )
  w.completedPhases = [...completedPhases]
  const phase = w.phase
  w.phaseDelivered = bag(phaseState.delivered, total(phase?.goal ?? {}), 'Phasenlieferung')
  w.motorTest = motorTest(phaseState.motorTest, w.tick)
  check(
    phase
      ? items.every((k) => (w.phaseDelivered[k] ?? 0) <= (phase.goal[k] ?? 0)) &&
          (!items.every((k) => (w.phaseDelivered[k] ?? 0) === (phase.goal[k] ?? 0)) ||
            (phase.id === 'electromechanics' && w.motorTest.streak < motorWindows))
      : total(w.phaseDelivered) === 0,
    'Phasenlieferung',
  )
  // Before the buildings: tech-unlocked kinds and recipes are validated against it.
  restoreResearch(w, o.researched, o.research)
  if (foundations) {
    const label = 'Feldwerkstatt'
    const work = record(o.work, label)
    w.work.stage = integer(work.stage, label, lastStage(w))
    w.work.charcoal = integer(work.charcoal, label, 100)
    check(w.work.stage >= 2 || (!w.work.charcoal && !w.flags.crafted), label)
    // V0.10 E01: die Schnittliste gehört zu den Niederwald-Standorten der geladenen Welt (Bestand: feste Liste,
    // 'world': aus dem Biom, stabile Reihenfolge nach Zelle).
    check(Array.isArray(work.cuts) && work.cuts.length === standsOf(w.spec).length, label)
    w.work.cuts = work.cuts.map((t) => integer(t, label, w.tick + regrowth))
    if (work.job !== null) {
      const job = record(work.job, label)
      const op = operations(w).find((candidate) => candidate.id === job.id)
      check(op, label)
      w.work.job = { id: op.id, ticks: integer(job.ticks, label, op.ticks, 1), count: integer(job.count, label, op.upgrade ? 1 : 10, 1) }
    }
  }
  // Content 6 and earlier did not have a chemistry delivery.
  if (contentVersion >= 7 || o.chemistry !== undefined) {
    const cargo = record(o.chemistry, 'Chemielieferung')
    const polymers = bag(cargo.polymers, total(polymerGoal), 'Polymerlieferung')
    check(Object.keys(polymers).every((k) =>
      Object.hasOwn(polymerGoal, k) && polymers[k as Polymer]! <= polymerGoal[k as Polymer]), 'Polymerlieferung')
    const fuelMl = integer(cargo.fuelMl, 'Brennstofflieferung', fuelGoal)
    check(w.canDeliverChemistry || (!total(polymers) && !fuelMl), 'Chemielieferung')
    w.chemistry = { polymers, fuelMl }
  }
  // Content 8 and earlier did not have an electronics delivery.
  if (contentVersion >= 9 || o.electronics !== undefined) {
    const cargo = record(o.electronics, 'Elektroniklieferung')
    const delivered = bag(cargo.delivered, total(electronicsGoal), 'Elektroniklieferung')
    check(Object.keys(delivered).every((k) =>
      Object.hasOwn(electronicsGoal, k) && delivered[k as keyof typeof electronicsGoal]! <= electronicsGoal[k as keyof typeof electronicsGoal]), 'Elektroniklieferung')
    check(w.canDeliverElectronics || total(delivered) === 0, 'Elektroniklieferung')
    w.electronics = { delivered }
  }
  if (contentVersion >= 16 || o.energy !== undefined) {
    const cargo = record(o.energy, 'Energielieferung')
    const delivered = bag(cargo.delivered, total(energyGoal), 'Energielieferung')
    check(Object.keys(delivered).every((k) =>
      Object.hasOwn(energyGoal, k) && delivered[k as keyof typeof energyGoal]! <= energyGoal[k as keyof typeof energyGoal]), 'Energielieferung')
    check(w.electronicsComplete || total(delivered) === 0, 'Energielieferung')
    w.energy = { delivered }
  }
  // Imported saves: delivery and the motor test only where research and phase allow them (D-29).
  const testing = phase?.id === 'electromechanics' && w.researched.includes('industrial_mastery')
  check(!phase?.research || w.researched.includes(phase.research) || total(w.phaseDelivered) === 0, 'Phasenlieferung')
  check(
    w.completedPhases.includes('electromechanics')
      ? w.motorTest.streak === motorWindows
      : testing || (w.motorTest.start === null && w.motorTest.streak === 0),
    'Motortest',
  )
  check(
    Array.isArray(o.buildings) && o.buildings.length <= w.bounds.buildings,
    Array.isArray(o.buildings) ? `Gebäudeliste · ${o.buildings.length} von höchstens ${w.bounds.buildings} Gebäuden` : 'Gebäudeliste',
  )
  for (const entry of o.buildings) {
    const b = building(entry, w)
    check(
      !w.buildings.has(b.id) && w.nextId > b.id &&
        // D-73: Foundations uses the storey and deck rules; classic keeps the plain cell check.
        (w.foundations ? w.structure(b) === 'ok' : footprint(b).every((c) => !w.at(c.x, c.z))),
      'Doppelte ID, Zelle oder ID-Folge',
    )
    w.index(b)
  }
  // V0.10 F05: Reservierungen laufender Förderaufträge neu vormerken (in ID-Reihenfolge, also stabile laufende
  // Nummern); scheitert das, ist der Stand unmöglich und wird abgelehnt.
  for (const b of w.sorted()) {
    const held = b.job?.deposit
    if (!held) continue
    const res = w.stock.rebook(held)
    check(res !== null, 'Reservierung')
    b.job!.deposit = res!
  }
  const controllers = [...w.buildings.values()].filter((b) => b.kind === 'signal_controller')
  check(controllers.length <= limits.controllers, 'Regler')
  for (const c of controllers)
    check(c.rule!.sensor === null || w.buildings.get(c.rule!.sensor)?.kind === 'signal_sensor', 'Messstelle')
  restoreFreight(w, o.freight)
  restoreSettlements(w, o.settlements)
  restorePlanetaryGoal(w, o.planetaryGoal, o.schemaVersion, contentVersion)
  // Schema 20 and earlier have no regional terminals. Preserve routes, dispatch logs and cargo as-is.
  for (const route of w.routes)
    if (route.stockGoal !== undefined)
      check((o.schemaVersion === 21 || o.schemaVersion === 22 || o.schemaVersion === 23 || o.schemaVersion === 24 || o.schemaVersion === 25 || o.schemaVersion === WORLD_SCHEMA_VERSION || (o.schemaVersion === DEPOSIT_SCHEMA_VERSION || (o.schemaVersion === EXPLORATION_SCHEMA_VERSION || o.schemaVersion === TRIP_SCHEMA_VERSION))) &&
        contentVersion >= 20 && canInstall(w, route, route.stockGoal), 'Regionalterminal')
  restoreRegions(w, o.regionsUnlocked)
  // Spills sit on buildable ground and never hold water (D-40). A machine on a deck spills onto the ground below, where
  // a belt or valve may stand; the valve can add its own content to a full tank's, hence twice the tank.
  // V0.10 A15: Rastergrenzen, Bauregel und Schlüssel folgen der Welt des Spielstands.
  const spec = w.spec
  const spills = o.spills ?? []
  check(Array.isArray(spills) && spills.length <= spec.width * spec.depth, 'Lache')
  for (const entry of spills) {
    const s = record(entry, 'Lache'),
      x = integer(s.x, 'Lache', spec.width - 1),
      z = integer(s.z, 'Lache', spec.depth - 1),
      held = fluidBag(s.fluid, 'Lache', () => fluidLimits.tank * 2),
      below = w.at(x, z),
      key = flatIndex(spec, 0, x, z)!
    check(
      buildable(spec, x, z) && (!below || (w.foundations && underDeck.has(below.kind))) && !w.spills.has(key) && !held.water && Object.keys(held).length > 0,
      'Lache',
    )
    w.spills.set(key, held)
  }
  check(Array.isArray(o.lines) && o.lines.length <= w.bounds.lines, 'Leitung')
  for (const line of o.lines) {
    check(
      Array.isArray(line) &&
        line.length === 2 &&
        line.every((id) => Number.isSafeInteger(id)) &&
        line[0] < line[1],
      'Leitung',
    )
    const [a, b] = line
    check(w.linkable(a, b) === 'ok', 'Leitung')
    w.lines.push([a, b])
  }
  // S22: older saves start without links. The actual MW flow is computed from the local networks on load.
  if (o.gridLinks !== undefined) {
    const label = 'Überlandleitung'
    check((o.schemaVersion === 22 || o.schemaVersion === 23 || o.schemaVersion === 24 || o.schemaVersion === 25 || o.schemaVersion === WORLD_SCHEMA_VERSION || (o.schemaVersion === DEPOSIT_SCHEMA_VERSION || (o.schemaVersion === EXPLORATION_SCHEMA_VERSION || o.schemaVersion === TRIP_SCHEMA_VERSION))) && contentVersion >= 21 && w.researched.includes('planetary_grid'), label)
    check(Array.isArray(o.gridLinks) && o.gridLinks.length <= w.buildings.size / 2, label)
    let previous = 0
    for (const entry of o.gridLinks) {
      const link = record(entry, label)
      const a = integer(link.a, label), b = integer(link.b, label)
      check(a > previous && a < b && typeof link.enabled === 'boolean' && Boolean(freeGridLink(w, a, b)), label)
      w.gridLinks.push({ a, b, enabled: link.enabled })
      previous = a
    }
  }
  if (o.waypoints !== undefined) {
    check(Array.isArray(o.waypoints) && o.waypoints.length >= 1 && o.waypoints.length <= 8, 'Wegpunkt')
    for (const entry of o.waypoints) {
      const p = record(entry, 'Wegpunkt')
      check(Object.keys(p).length === 3 && typeof p.label === 'string' && p.label.length >= 1 && p.label.length <= 24, 'Wegpunkt')
      w.waypoints.push({ x: integer(p.x, 'Wegpunkt', spec.width - 1), z: integer(p.z, 'Wegpunkt', spec.depth - 1), label: p.label })
    }
  }
  restoreFollowUp(w, o.followUp)
  const guide = record(o.guide, 'Einführung')
  check(typeof guide.enabled === 'boolean' && typeof guide.zoomed === 'boolean', 'Einführung')
  const { practice } = guide
  check(practice === 'build' || practice === 'exit' || practice === 'done', 'Abrissübung')
  const practiceBand =
    guide.practiceBand === null ? null : integer(guide.practiceBand, 'Übungsband', w.nextId - 1, 1)
  check(
    practiceBand === null ||
      (practice === 'build' && w.buildings.get(practiceBand)?.kind === 'belt'),
    'Übungsband',
  )
  w.guide = { enabled: guide.enabled, zoomed: guide.zoomed, practice, practiceBand }
  const p = record(o.player, 'Spieler'),
    pose = {
      x: number(p.x, 'Position', 0.3, spec.width * spec.cellMeters - 0.3),
      // V0.10 F03: das neue Gelände reicht bis −2,8 m (Täler, Flussbett); der Bestand liegt weiter bei 0..50 m.
      // D-114: Berge eines Planeten reichen so hoch, wie seine Höhen in Zentimetern mit 16 Bit gehen.
      y: number(p.y, 'Höhe', spec.generator === 'terrain' ? 0 : -10, spec.generator === 'planet' ? 380 : 50),
      z: number(p.z, 'Position', 0.3, spec.depth * spec.cellMeters - 0.3),
      yaw: number(p.yaw, 'Blickwinkel', -1e9, 1e9),
      pitch: number(p.pitch, 'Blickhöhe', -1.48, 1.48),
    }
  // Networks and the last consumer each served (D-52, D-57); absent in older saves.
  const grid = o.grid ?? []
  check(Array.isArray(grid) && grid.length <= w.bounds.networks, 'Netz')
  for (const entry of grid) {
    check(Array.isArray(entry) && entry.length === 3, 'Netz')
    const id = integer(entry[0], 'Netz'),
      priority = integer(entry[1], 'Netz', 9, 1),
      last = integer(entry[2], 'Netz')
    check(!w.lastServed.has(id), 'Netz')
    w.lastServed.set(id, [priority, last])
  }
  w.power()
  // V0.10 G04: alte Spielstände ohne Erkundung (Schema 27 und früher) starten mit der Startfläche; steht der Spieler
  // woanders, deckt seine gespeicherte Position die Umgebung auf (wie im laufenden Spiel, G00).
  if (save !== null && natural(w.spec) && o.exploration === undefined) w.exploration.reveal(pose.x, pose.z)
  return { world: w, pose }
}
