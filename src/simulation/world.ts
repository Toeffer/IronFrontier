import { groundOf, nextCell, planetCell, seamCell, sphereOf, wayTo, type Step } from '../core/planet-ground'
import {
  add,
  affords,
  catalog,
  cityLimits,
  items,
  limits,
  portTable,
  recipes,
  starter,
  total,
  type Bag,
  type Kind,
  type Item,
  type Recipe,
  type Tech,
} from '../data/catalog'
import { cityCosts, civilizationCosts, civilizationTable, civilizationTechs, civilizationTruck, civilizationUnlock, cityTechs, plainTechs, type CivTech } from '../data/civilization'
import { buildable, depositAt, fluid, fordCell, footprintRise, foundationCells, ore } from '../core/terrain-access'
import { richDeposits, SLOPE_LIMIT } from '../core/world-terrain'
import { natural, flatIndex, LEGACY_WORLD, type WorldSpec } from '../core/world-spec'
import { addFluid, fluidPortsOf, fluids, holdsFluid, pumpFluid, type Fluid, type FluidBag } from '../data/fluids'
import { industrialPower, recipesFor, type RulesProfile } from '../data/industrial'
import { isDepot, depotSpec } from '../data/vehicles'
import { cityEnergy, industrialEnergy, legacyEnergy, wireSpec } from './energy'
import { StockBook, type Reservation } from './deposits'
import { Exploration } from './exploration'
import type { Trip } from './exploration-trip'
// D-48: loading → transit → unloading; an abort turns into returning → restoring.
export type FreightStatus = 'loading' | 'transit' | 'unloading' | 'returning' | 'restoring'
export type Order = {
  id: number
  route: number | null
  source: number
  destination: number
  reservation: Bag
  cargo: Bag
  travel: number
  departureTick: number | null
  arrivalTick: number | null
  status: FreightStatus
  urgent?: true
}
// D-49: a route connects two depots by road; wait null = load full, else ticks to leave with what is free.
// D-51: target in pieces per minute (null = kein Soll), priority 1 (highest) to 9, and the deliveries of the last 16 minutes.
export type Route = {
  id: number; source: number; destination: number; item: Item | null; wait: number | null; locked: boolean; every: number | null
  target: number | null; priority: number; created: number; log: number[]; logMinute: number
  stockGoal?: number
}
// D-49: order set = busy with it; order null and arrivalTick set = empty return; both null = waiting at the source since `since`.
// D-50: wagons 0 = truck, 1 to 4 = train.
export type Vehicle = { id: number; route: number; order: number | null; since: number; departureTick: number | null; arrivalTick: number | null; wagons: number }
export type Placement = { kind: Kind; x: number; z: number; rotation: number; left: boolean; storey?: number }
// D-77: in the industrial profile, building and demolition use stores (Lager, Handwagen) within 16 m of the site.
export const supplyRange = 16
export const handCartCapacity = 100
export const centre = (p: { kind: Kind; x: number; z: number }, cellMeters: number) => ({ x: p.x * cellMeters + (catalog[p.kind].size * cellMeters) / 2, z: p.z * cellMeters + (catalog[p.kind].size * cellMeters) / 2 })
export type Aim = { x: number; z: number; range: number; px: number; pz: number }
// V0.10 F05: laufende Förderaufträge halten ihre Lagerstätten-Reservierung (F02) im Auftrag; sie wird mit dem
// Auftrag gespeichert und beim Laden neu vorgemerkt.
export type Job = { remaining: number; consumed: Bag; fluid?: FluidBag; deposit?: Reservation }
// D-22: null closed, 'all' the first stocked item, or one filter item. Only storages have one.
export type Outlet = Item | 'all' | null
// D-46: manual override of a controller; 'auto' lets its rule decide.
export type SignalMode = 'auto' | 'on' | 'off'
export type Rule = { sensor: number | null; low: number; high: number; inverse: boolean; priority: number; mode: SignalMode; route: 0 | 1 | 2 }
export type Building = Placement & {
  id: number
  recipe: Recipe | null
  input: Bag
  output: Bag
  job: Job | null
  slots: (Item | null)[]
  cursor: number
  queue?: Item[]
  outlet?: Outlet
  // Remaining kJ in Foundations biomass and coal generators. Legacy coal and reactors count ticks.
  burn?: number
  // V0.7 (D-54): reactors only; a reactor that burned uncooled stays off until it is restarted.
  tripped?: boolean
  // V0.7 (D-52): load priority 1 (first served) to 9; absent means 5. Storage banks: stored energy in kJ.
  gridPriority?: number
  // V0.7.1 (D-56): taken off the grid by the player; set only on buildings that draw power.
  off?: true
  charge?: number
  // V0.4 (D-38): fluid content in mL; valve state and filter; tank drain mode.
  fluid?: FluidBag
  open?: boolean
  filter?: Fluid | null
  drain?: boolean
  // D-46: sensor filter (null = all goods), busy ticks and last block's utilisation in %.
  item?: Item | null
  // D-48: freight depot minimum buffer per item; the depot filter is item, its exit outlet.
  reserve?: number
  busy?: number
  level?: number
  // 0.9.8-A (D-73): storey 1 sits 4 m above the ground; absent means storey 0. Foundations rules only.
  storey?: number
  // D-46: controller rule and its automatic state (true = frei).
  rule?: Rule
  on?: boolean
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
// Band Mk2 moves twice per 5 ticks (D-27).
export function fastBelt(kind: Kind) {
  return kind === 'belt_mk2' || kind === 'curve_mk2'
}
export function slotCount(kind: Kind) {
  if (kind === 'belt' || kind === 'curve' || fastBelt(kind) || kind === 'lift') return 2
  return kind === 'splitter' || kind === 'merger' ? 1 : 0
}
// D-81 A: the most bytes one building can take in a save, whatever its buffers, queue and job hold later, so that a
// world the build check accepts always saves and loads again. Buildings may use limits.saveBytes minus saveReserve; the
// reserve covers spills, lines, networks, freight and the rest (estimate in docs/IMPLEMENTATION_STATUS.md, D-81).
const pairBytes = Math.max(...items.map((k) => k.length)) + 10 // "item":1234,
const fluidPair = Math.max(...fluids.map((f) => f.length)) + 14 // "fluid":12345678,
// Items one recipe of this machine moves at most (input or output); a recipe's job reserves its input once more.
const recipeItems = new Map<string, number>()
for (const table of [recipes, recipesFor('industrial')])
  for (const r of Object.values(table))
    recipeItems.set(r.machine, Math.max(recipeItems.get(r.machine) ?? 0, Object.keys(r.input).length, Object.keys(r.output).length))
export const saveReserve = 1024 * 1024
export function entryBytes(kind: Kind) {
  // 400: id, kind, place, recipe and every optional field (rule, outlet, charge, ...); 2 pairs: fuel, ore or spent fuel.
  const bags = kind === 'storage' || kind === 'hand_cart' || isDepot(kind) ? items.length : 3 * (recipeItems.get(kind) ?? 0) + 2
  return 400 + (slotCount(kind) + bags) * pairBytes + (holdsFluid(kind) ? 6 * fluidPair : 0) +
    (kind === 'buffer' ? limits.transit * pairBytes : 0)
}
// 0.9.8-B (D-73): storey 0 under a deck holds only these flat kinds; these kinds never leave the ground.
// Deck, stairs and wall carry no goods: no item ports (D-73).
const structure = new Set<Kind>(['deck', 'stairs', 'wall'])
// These kinds stand on the ground and fill the cell on both storeys.
const spans = new Set<Kind>(['stairs', 'lift', 'pipe_riser'])
// 0.9.8-C (D-73): a lift takes goods in on one storey and hands them on on the other; C (left) turns it downward.
export function liftStoreys(b: { left: boolean }) {
  return b.left ? { in: 1, out: 0 } : { in: 0, out: 1 }
}
export const underDeck = new Set<Kind>(['belt', 'belt_mk2', 'curve', 'curve_mk2', 'splitter', 'merger', 'pipe', 'valve', 'signal_sensor', 'wall'])
const groundOnly = new Set<Kind>(['deck', 'stairs', 'lift', 'pipe_riser', 'miner', 'fuel_miner', 'road', 'rail_track', 'rail_crossing', 'rail_signal', 'rail_station', 'freight_depot', 'freight_terminal',
  'farm', 'water_treatment', 'food_factory', 'housing_module', 'supply_hub', 'consumer_goods_factory'])
export function footprint(p: { kind: Kind; x: number; z: number }) {
  const n = catalog[p.kind].size,
    cells: { x: number; z: number }[] = []
  for (let dz = 0; dz < n; dz++) for (let dx = 0; dx < n; dx++) cells.push({ x: p.x + dx, z: p.z + dz })
  return cells
}
// 0.9.6-C: the 1×1 kinds that can be dragged into a line; all others stay single-click.
export const lineKinds: Kind[] = ['belt', 'belt_mk2', 'pipe', 'rail_track', 'road']
// V0.10 H04: pumps need their fluid, everything else dry ground. Lines may cross the shallow ford of a new world;
// without it the river would cut every road, track and belt. Shared by check() and the save loader.
const fordKinds: Kind[] = [...lineKinds, 'curve', 'curve_mk2', 'pipe_curve']
export function fluidFits(spec: WorldSpec, kind: Kind, x: number, z: number) {
  return fluid(spec, x, z) === (pumpFluid[kind] ?? null) || (fordKinds.includes(kind) && fordCell(spec, x, z))
}
/** Baugrund für dieses Gebäude: Was in Linien gebaut wird, reicht auf dem Planeten bis an die Naht (D-115), alles andere hält zwei Zellen Abstand. */
export const buildsOn = (spec: WorldSpec, kind: Kind, x: number, z: number) =>
  buildable(spec, x, z) || (spec.generator === 'planet' && lineKinds.includes(kind) && !planetCell(spec, x, z) && seamCell(spec, x, z))
export const lineCells = 32
// Straight line from start to end along the dominant axis, at most lineCells long. Belts and rail tracks face along
// the line (a rail's rotation picks its axis model); pipes and roads are symmetric and keep the given rotation.
// D-78 D: with corner set, a belt line that ends off the axis turns once: straight, one curve, straight, lineCells in all.
export function linePlacements(kind: Kind, start: { x: number; z: number }, end: { x: number; z: number }, rotation: number, left: boolean, corner = false): Placement[] {
  const curve: Kind | null = !corner ? null : kind === 'belt' ? 'curve' : kind === 'belt_mk2' ? 'curve_mk2' : null
  if (curve && end.x !== start.x && end.z !== start.z) {
    const first = linePlacements(kind, start, end, rotation, left),
      bend = first.at(-1)!,
      d1 = bend.rotation,
      d2 = Math.abs(end.x - bend.x) > 0 ? (end.x > bend.x ? 1 : 3) : end.z > bend.z ? 0 : 2,
      [ux, uz] = directions[d2]
    const rest = Math.min(Math.abs(end.x - bend.x) + Math.abs(end.z - bend.z), lineCells - first.length)
    // A first leg cut at lineCells never reaches the bend: no curve into a dead end.
    if (rest === 0 || d2 === d1) return first
    return [
      ...first.slice(0, -1),
      { kind: curve, x: bend.x, z: bend.z, rotation: d1, left: d2 === (d1 + 3) % 4 },
      ...Array.from({ length: rest }, (_, i) => ({ kind, x: bend.x + ux * (i + 1), z: bend.z + uz * (i + 1), rotation: d2, left })),
    ]
  }
  const dx = end.x - start.x,
    dz = end.z - start.z,
    alongX = Math.abs(dx) >= Math.abs(dz),
    steps = Math.min(Math.abs(alongX ? dx : dz), lineCells - 1),
    dir = alongX ? (dx >= 0 ? 1 : 3) : dz >= 0 ? 0 : 2,
    [ux, uz] = directions[dir],
    turn = kind === 'pipe' || kind === 'road' ? rotation : dir
  return Array.from({ length: steps + 1 }, (_, i) => ({ kind, x: start.x + ux * i, z: start.z + uz * i, rotation: turn, left }))
}
// D-115: a line dragged to a cell beyond a seam follows its first row over it and ends as close to that cell as it gets.
export function lineTo(spec: WorldSpec, kind: Kind, start: { x: number; z: number }, end: { x: number; z: number }, rotation: number, left: boolean, corner = false): Placement[] {
  const side = sphereOf(spec) && groundOf(spec).side,
    tile = (c: { x: number; z: number }) => Math.floor(c.x / side!) + 3 * Math.floor(c.z / side!)
  if (!side || tile(start) === tile(end)) return linePlacements(kind, start, end, rotation, left, corner)
  let best: Step[] = [],
    near = Infinity
  for (let dir = 0; dir < 4; dir++) {
    const way: Step[] = [{ x: start.x, z: start.z, dir }]
    while (way.length < lineCells) {
      const last = way.at(-1)!,
        next = nextCell(spec, last.x, last.z, last.dir)
      if (!seamCell(spec, next.x, next.z)) break
      way.push(next)
      const d = Math.hypot(next.x - end.x, next.z - end.z)
      if (tile(next) === tile(end) && d < near) [best, near] = [[...way], d]
    }
  }
  if (!best.length) return linePlacements(kind, start, start, rotation, left)
  // The axes of the next chart may be turned: pipes and roads, which keep the rotation they were given, turn with them.
  return best.map(({ x, z, dir }) => ({ kind, x, z, rotation: kind === 'pipe' || kind === 'road' ? (rotation + dir - best[0].dir + 4) % 4 : dir, left }))
}
// Local cell (u, v) to world cell; the footprint centre is the fixed point of every rotation.
export function toWorld(p: Placement, u: number, v: number) {
  const c = (catalog[p.kind].size - 1) / 2,
    a = u - c,
    b = v - c,
    right = directions[(p.rotation + 1) % 4],
    forward = directions[p.rotation]
  return {
    x: p.x + c + a * right[0] + b * forward[0],
    z: p.z + c + a * right[1] + b * forward[1],
  }
}
// storey: the storey the port hands into when it differs from the building's own (a lift, D-73).
export type Port = { x: number; z: number; dir: number; item?: Item; storey?: number }
export function outPorts(b: Placement): Port[] {
  if (catalog[b.kind].size === 1)
    return outputs(b).map((dir) => ({ x: b.x, z: b.z, dir, ...(b.kind === 'lift' ? { storey: liftStoreys(b).out } : {}) }))
  return (portTable[b.kind] ?? [])
    .filter((port) => port.io === 'out')
    .map((port) => ({
      ...toWorld(b, port.u, port.v),
      dir: (b.rotation + port.side) % 4,
      item: port.item,
    }))
}
export function accepts(b: Placement, x: number, z: number, side: number, foundations = false) {
  if (catalog[b.kind].size === 1) return acceptsSide(b, side, foundations)
  return (portTable[b.kind] ?? []).some((port) => {
    if (port.io !== 'in' || (b.rotation + port.side) % 4 !== side) return false
    const cell = toWorld(b, port.u, port.v)
    return cell.x === x && cell.z === z
  })
}
export function outputs(b: Placement & { outlet?: Outlet }) {
  // Fluid kinds take no part in item logistics (D-37).
  if (fluidPortsOf(b.kind).length || b.kind === 'road' || b.kind === 'rail_track' || b.kind === 'rail_crossing' || b.kind === 'rail_signal' || structure.has(b.kind)) return []
  const local =
    b.kind === 'storage'
      ? b.outlet
        ? [0]
        : []
      : b.kind === 'generator' ||
      b.kind === 'polymer_depot' ||
      b.kind === 'coal_generator' ||
      b.kind === 'power_pole' ||
      b.kind === 'research_lab' ||
      catalog[b.kind].size > 1
        ? []
        : b.kind === 'splitter'
          ? [0, 3, 1]
          : b.kind === 'curve' || b.kind === 'curve_mk2'
            ? [b.left ? 3 : 1]
            : [0]
  return local.map((d) => (b.rotation + d) % 4)
}
export function acceptsSide(b: Placement, d: number, foundations = false) {
  if (catalog[b.kind].size > 1 || fluidPortsOf(b.kind).length || b.kind === 'road' || b.kind === 'rail_track' || b.kind === 'rail_crossing' || b.kind === 'rail_signal' || structure.has(b.kind)) return false
  if (b.kind === 'merger') return mergerInputs(b.rotation).includes(d)
  return (
    b.kind !== 'miner' &&
    b.kind !== 'hand_cart' &&
    (b.kind !== 'generator' || foundations) &&
    b.kind !== 'power_pole' &&
    b.kind !== 'research_lab' &&
    (b.rotation + 2) % 4 === d
  )
}
export function connectsOutput(from: Placement, to: Placement, direction: number, foundations = false) {
  return outputs(from).includes(direction) && acceptsSide(to, (direction + 2) % 4, foundations)
}
export const errors = {
  ok: 'Bereit',
  full: `Höchstens ${limits.buildings} Bauwerke je Spielstand. Abriss schafft Platz`,
  saveSize: `Kein Platz mehr im Spielstand (${limits.saveBytes / 1048576} MiB, mit vollen Lagern und Puffern gerechnet). Abriss schafft Platz`,
  lineLimit: `Höchstens ${limits.lines} Stromleitungen je Spielstand. Eine Leitung trennen schafft Platz`,
  range: 'Ziel außer Reichweite',
  ground: 'Baugrund ungeeignet',
  seam: 'Zu nah an der Kartennaht: Hinüber führen nur gerade Bänder, Rohre, Straßen und Gleise',
  occupied: 'Zelle belegt',
  player: 'Du stehst im Bauvolumen',
  cost: 'Baumaterial fehlt',
  locked: 'Gebäude durch einen Folgeauftrag freischalten',
  rotation: 'Drehung ungültig',
  ore: 'Miner benötigen Erz, Pumpen ein passendes Vorkommen. Andere Gebäude brauchen freien Boden.',
  space: 'Inventar voll',
  storeFull: 'Lager voll',
  orders: 'Depot hat offene Frachtaufträge oder Strecken',
  freight: 'Ware im Depot nicht frei verfügbar',
  filter: 'Zieldepot nimmt diese Ware nicht an',
  route: 'Herkunft und Ziel müssen zwei verschiedene Frachtdepots sein',
  returning: 'Auftrag kehrt bereits zurück',
  block: 'Die Rückfahrt kreuzt einen belegten Blockabschnitt',
  backlog: 'Höchstens 128 offene Frachtaufträge',
  reserve: 'Mindestpuffer ganzzahlig von 0 bis zur Kapazität des Depots',
  missing: 'Ziel fehlt',
  recipe: 'Rezept unzulässig',
  busy: 'Rezeptwechsel mit Warenrückgabe bestätigen',
  input: 'Zutaten fehlen',
  prerequisite: 'Voraussetzungen fehlen',
  researched: 'Bereits erforscht',
  researching: 'Es läuft bereits eine Forschung',
  lab: 'Forschungsstation fehlt',
  // D-100 (Z3): skilled workers are supplied inhabitants.
  people: 'Zu wenige versorgte Einwohner',
  materials: 'Material fehlt in Inventar und Lagern',
  line: 'Leitungen verbinden einen Strommast mit einem Mast, Verbraucher oder Kohlegenerator',
  reach: 'Leitung länger als 32 m',
  linked: 'Leitung besteht bereits',
  wired: 'Anschlusslimit erreicht',
  fuel: 'Keine Kohle im Inventar',
  tank: 'Brennstoffpuffer voll',
  spill: 'Verschmutzte Fläche: erst reinigen.',
  drain: 'Fluid zuerst ablassen: Im angeschlossenen Netz fehlt ein passender Tank mit Platz.',
  valve: 'Das Ventil enthält noch ein anderes Fluid.',
  binder: 'Kalkstein als Bindemittel fehlt.',
  controllers: 'Höchstens 64 Regler je Spielstand',
  rule: 'Grenzen ganzzahlig von −999999 bis 999999, die untere unter der oberen; Priorität 1 bis 9',
  sensor: 'Messstelle nicht gefunden',
  path: 'Kein Fahrweg zwischen den Depotanschlüssen',
  traffic: 'Hier ist gerade ein LKW oder Zug unterwegs, bitte kurz warten',
  routes: 'Höchstens 32 Strecken',
  fleet: 'Höchstens 64 LKW',
  vehicle: 'Nur ein wartender LKW lässt sich abziehen',
  assigned: 'Die Strecke hat noch LKW',
  wait: 'Wartezeit ganzzahlig von 1 bis 3600 s',
  every: 'Takt ganzzahlig von 6 bis 3600 s, nicht zusammen mit einer Wartezeit',
  wagons: 'Züge haben 1 bis 4 Waggons, LKW keine',
  dispatch: 'Erst Regionale Disposition erforschen',
  target: 'Sollbedarf 1 bis 2400 Stück/min',
  priority: 'Priorität 1 bis 9',
  cooling: 'Kühlung fehlt – die Kühlstation braucht Wasser und Strom',
  running: 'Der Reaktor ist nicht abgeschaltet',
  region: 'Der Versorgungshub steht in der Ostregion oder, mit Interregionalem Austausch, in der Nordregion',
  regionLocked: 'Nordregion noch gesperrt · Forschung: Regionale Kartierung',
  hub: 'Nur ein Versorgungshub je Region',
  terminal: 'Regionalterminal prüfen. Nur eine feste Ware je Ziel, ohne Hubauftrag und innerhalb der Depotkapazität.',
  installed: 'Zuerst das Regionalterminal auf der Planetenkarte abbauen',
  gridLink: 'Zwei freie Strommasten in verschiedenen Regionen wählen',
  gridLinked: 'Zuerst die Überlandleitung auf der Planetenkarte abbauen',
  storey: 'Geschoss 1 nur auf einer Stahlbühne; diese Art bleibt am Boden',
  deck: 'Unter einer Stahlbühne nur Bänder, Rohre, Ventile, Messstellen und Wände',
  loaded: 'Auf der Stahlbühne steht noch etwas',
  gridLocked: 'Zuerst Planetares Netz erforschen',
  // V0.10 F04: endliche Lagerstätten (Generator 'world'); der Bestand kennt diese Antworten nicht.
  empty: 'Lagerstätte erschöpft – hier ist nichts mehr förderbar',
  quota: 'Fördergrenze der Lagerstätte erreicht – der Rest bleibt im Boden',
  // V0.10 G02: lokale Probe (G00) — nur eine entdeckte Lagerstätte lässt sich beproben, nichts wird abgebucht.
  probe: 'Hier ist keine Lagerstätte zum Beproben',
  probed: 'Lagerstätte ist bereits beprobt',
  // V0.10 G05: Erkundungsfahrt mit dem Wagen (Wegpunkt auf der Karte).
  trip: 'Es läuft bereits eine Erkundungsfahrt',
  blocked: 'Kein Fahrweg zum Ziel – Hindernis im Weg oder Ziel nicht erreichbar',
  battery: 'Keine Batteriezelle im Inventar für die Erkundungsfahrt',
  // Paketprüfung G: Bestandskarten und Testgitter sind vollständig entdeckt (G00); die Fahrt würde nur Batterien kosten.
  explored: 'Diese Karte ist vollständig erkundet – keine Erkundungsfahrt nötig',
}
export type Result = keyof typeof errors
type RecipeChangeQuote =
  | { result: 'missing' | 'recipe' | 'drain' }
  | { result: 'ok' | 'space'; refund: Bag; shortage: number; toTanks?: FluidBag }
export type Waypoint = { x: number; z: number; label: string }
export class World {
  freightAllowance?(route: Route, urgent: boolean): number | null
  recordExchange?(source: number, destination: number): void
  tick = 0
  nextId = 1
  inventory: Bag
  buildings = new Map<number, Building>()
  cells = new Map<number, Building>()
  // 0.9.8-B (D-73): decks by ground cell; a deck is the floor of storey 1 and occupies no cell itself.
  floors = new Map<number, Building>()
  // D-78 D: deck cells of a group under check, so the storey-1 buildings after the deck find their floor.
  #lentFloors = new Set<number>()
  // D-48: open freight orders in id order.
  orders: Order[] = []
  nextOrderId = 1
  // D-49: truck routes and trucks in id order.
  routes: Route[] = []
  nextRouteId = 1
  vehicles: Vehicle[] = []
  nextVehicleId = 1
  // Each pair is stored with the smaller building id first.
  lines: [number, number][] = []
  gridLinks: { a: number; b: number; enabled: boolean }[] = []
  // 0.9.9-C (D-74): map waypoints in cells, at most eight; the first one is shown in the HUD.
  waypoints: Waypoint[] = []
  // Fluid on the ground, keyed by cell index (D-40). Not part of any network.
  spills = new Map<number, FluidBag>()
  revision = 0
  #trial = 0
  private orderedRevision = -1
  private ordered: Building[] = []
  readonly #profile: RulesProfile
  // V0.10 F02: die eine Bestandsverwaltung der Welt für Lagerstätten (Handabbau und Maschinen buchen hier).
  readonly stock: StockBook
  // V0.10 G00: Erkundungszustand je Welt (unentdeckt/entdeckt/beprobt); nur die Spielerposition deckt auf.
  readonly exploration: Exploration
  // V0.10 G05: laufende Erkundungsfahrt des Wagens (eigener Zustand, unabhängig von Fracht und Fahrzeugen).
  trip: Trip | null = null
  // D-100: the civilization profile builds on the industrial one (content 25, new worlds only).
  constructor(readonly foundations = false, profile: RulesProfile = 'legacy', readonly spec: WorldSpec = LEGACY_WORLD, readonly civilization = false) {
    if (!foundations && profile !== 'legacy') throw Error('Klassik erfordert das Regelprofil legacy')
    if (civilization && profile !== 'industrial') throw Error('Zivilisation erfordert das Industrieprofil')
    this.#profile = profile
    this.stock = new StockBook(this.spec)
    this.exploration = new Exploration(this.spec)
    this.inventory = foundations ? {} : { ...starter }
  }
  // D-101: rules of round 2 (large deposits, growing needs) hold only in civilization worlds begun with them; worlds from
  // the first preview keep their stocks and their needs.
  get cityRules() {
    return this.civilization && natural(this.spec) && richDeposits(this.spec)
  }
  get bounds() {
    return this.cityRules ? cityLimits : limits
  }
  get profile(): RulesProfile {
    return this.#profile
  }
  get recipes() {
    return this.civilization ? civilizationTable : recipesFor(this.#profile)
  }
  get techs(): Record<Tech, CivTech> {
    return this.cityRules ? cityTechs : this.civilization ? civilizationTechs : plainTechs
  }
  unlockOf(kind: Kind): Tech | undefined {
    return this.civilization ? civilizationUnlock(kind) : catalog[kind].unlock
  }
  // Power demand of a kind in the grid unit of the profile (MW or kW, D-76).
  powerOf(kind: Kind) {
    return this.#profile === 'industrial' ? industrialPower[kind]?.kw ?? 0 : catalog[kind].mw
  }
  // Power demand of one building; the civilization hub adds its inhabitants (Z5, SessionWorld).
  loadOf(b: { kind: Kind; id: number }) {
    return this.powerOf(b.kind)
  }
  get energySpec() {
    return this.cityRules ? cityEnergy : this.#profile === 'industrial' ? industrialEnergy : legacyEnergy
  }
  // Planner inputs that depend on the profile: power per kind, generator size and miner output per minute (D-75, D-76).
  get planning() {
    return { power: (kind: Kind) => this.powerOf(kind), generator: this.energySpec.coal, minerPerMin: this.#profile === 'industrial' ? 60 : 30 }
  }
  sorted() {
    if (this.orderedRevision !== this.revision) {
      this.ordered = [...this.buildings.values()].sort((a, b) => a.id - b.id)
      this.orderedRevision = this.revision
    }
    return this.ordered
  }
  at(x: number, z: number, storey = 0) {
    // A05: der flache Schlüssel folgt dem Weltmaß, nicht globalen Konstanten.
    const i = flatIndex(this.spec, storey, x, z)
    return i === null ? undefined : this.cells.get(i)
  }
  // D-73: the building that takes goods handed into (x, z) on storey s; a lift takes them only on its input storey.
  receiver(x: number, z: number, s = 0) {
    const b = this.at(x, z, s)
    return b?.kind === 'lift' && liftStoreys(b).in !== s ? undefined : b
  }
  // D-48: goods held back in the depot for open orders, by item.
  reserved(id: number): Bag {
    const bag: Bag = {}
    for (const o of this.orders) if (o.source === id) add(bag, o.reservation)
    return bag
  }
  index(b: Building) {
    this.buildings.set(b.id, b)
    for (const c of footprint(b)) {
      const floor = flatIndex(this.spec, 0, c.x, c.z),
        cell = flatIndex(this.spec, b.storey ?? 0, c.x, c.z),
        upper = flatIndex(this.spec, 1, c.x, c.z)
      if (b.kind === 'deck') {
        if (floor !== null) this.floors.set(floor, b)
      } else if (cell !== null) this.cells.set(cell, b)
      if (spans.has(b.kind) && upper !== null) this.cells.set(upper, b)
    }
    this.revision++
  }
  // V0.10 C02: ohne Standort gilt der bisherige Grundpreis (Bestand: Betonfundament ab Größe 3 im Foundations-Profil).
  // Mit Standort kommt der Fundamentbedarf aus der gesamten Grundfläche hinzu: Zellen, deren Höhenunterschied über
  // FOUNDATION_RISE liegt, brauchen ein Betonfundament (je Zelle ein Beton); Bestand und Testwelt sind eben → 0.
  buildCost(kind: Kind, at?: { x: number; z: number }): Bag {
    const { size, cost } = catalog[kind],
      out = { ...((this.civilization && (this.cityRules ? cityCosts : civilizationCosts).get(kind)) || cost) },
      flat = this.foundations && size >= 3 ? size ** 2 : 0,
      terrain = at ? foundationCells(this.spec, footprint({ kind, x: at.x, z: at.z })) : 0,
      concrete = Math.max(flat, terrain)
    if (concrete > 0) add(out, { concrete })
    return out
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
    const cell = this.cellResult(p, a.px, a.pz)
    if (cell !== 'ok') return cell
    const room = this.room(1, this.saveBytes() + entryBytes(p.kind))
    if (room !== 'ok') return room
    if (!this.trafficAllows([p])) return 'traffic'
    return affords(this.supply([p]), this.buildCost(p.kind, p)) ? 'ok' : 'cost'
  }
  storeCapacity(b: Building) {
    return b.kind === 'hand_cart' ? handCartCapacity : limits.storage
  }
  // Stores within supplyRange of any site, oldest first; empty outside the industrial profile.
  supplyStores(sites: { kind: Kind; x: number; z: number }[], except = -1): Building[] {
    if (this.#profile !== 'industrial') return []
    return this.sorted().filter((b) => (b.kind === 'storage' || b.kind === 'hand_cart') && b.id !== except &&
      sites.some((p) => {
        const a = centre(p, this.spec.cellMeters), c = centre(b, this.spec.cellMeters)
        const way = wayTo(this.spec, a, c)
        return Math.hypot(way.dx, way.dz) <= supplyRange
      }))
  }
  // Inventory plus the stores in range: what a build at these sites can use.
  supply(sites: { kind: Kind; x: number; z: number }[]): Bag {
    const pool = { ...this.inventory }
    for (const s of this.supplyStores(sites)) add(pool, s.input)
    return pool
  }
  // D-77: the player puts the whole inventory into a store, as far as it has room.
  // D-101 (G2): with an item only that good moves, up to n pieces.
  stow(b: Building, item?: Item, max = Infinity): Result {
    if (this.buildings.get(b.id) !== b || this.#profile !== 'industrial' || (b.kind !== 'storage' && b.kind !== 'hand_cart')) return 'missing'
    let room = this.storeCapacity(b) - total(b.input)
    if (room <= 0) return 'storeFull'
    for (const k of item ? [item] : items) {
      const n = Math.min(room, max, this.inventory[k] ?? 0)
      if (n <= 0) continue
      add(this.inventory, { [k]: n }, -1)
      add(b.input, { [k]: n })
      room -= n
    }
    return 'ok'
  }
  // 0.9.6-C: the cell rules of check(), without range and cost. Shared with checkLine().
  private cellResult(p: Placement, px: number, pz: number): Result {
    const cells = footprint(p),
      size = catalog[p.kind].size
    if (!cells.every((c) => buildsOn(this.spec, p.kind, c.x, c.z))) return sphereOf(this.spec) && cells.some((c) => !planetCell(this.spec, c.x, c.z)) ? 'seam' : 'ground'
    // V0.10 C02: die Neigung über der ganzen Grundfläche entscheidet mit; über SLOPE_LIMIT (1,2 m auf 4 m) 'ground'.
    // Vorschau (check) und Ausführung (place) laufen durch dieselbe Prüfung.
    if (footprintRise(this.spec, cells) > SLOPE_LIMIT) return 'ground'
    const structure = this.structure(p)
    if (structure !== 'ok') return structure
    if (cells.some((c) => this.spills.has(flatIndex(this.spec, 0, c.x, c.z)!))) return 'spill'
    const cm = this.spec.cellMeters,
      near = (cell: number, player: number) =>
        player > cell * cm - 0.33 && player < (cell + size) * cm + 0.33
    if (near(p.x, px) && near(p.z, pz)) return 'player'
    if (!Number.isInteger(p.rotation) || p.rotation < 0 || p.rotation > 3) return 'rotation'
    if (cells.some((c) => ore(this.spec, c.x, c.z)) !== (p.kind === 'miner' || p.kind === 'fuel_miner')) return 'ore'
    if (!cells.every((c) => fluidFits(this.spec, p.kind, c.x, c.z))) return 'ore'
    if (
      p.kind === 'signal_controller' &&
      this.controllerCount() >= limits.controllers
    )
      return 'controllers'
    return 'ok'
  }
  private controllerCount() {
    let n = 0
    for (const b of this.buildings.values()) if (b.kind === 'signal_controller') n++
    return n
  }
  // 0.9.8-B (D-73): occupancy across storeys and the deck rules. Also used when a save is loaded.
  structure(p: Placement): Result {
    const s = p.storey ?? 0,
      cells = footprint(p),
      floor = (c: { x: number; z: number }) => {
        const i = flatIndex(this.spec, 0, c.x, c.z)
        return i !== null && (this.floors.has(i) || this.#lentFloors.has(i))
      }
    if (s !== 0 && (s !== 1 || !this.foundations || groundOnly.has(p.kind) || !cells.every(floor))) return 'storey'
    if (p.kind === 'deck') {
      if (cells.some((c) => floor(c) || this.at(c.x, c.z, 1))) return 'occupied'
      return cells.some((c) => { const below = this.at(c.x, c.z); return below && !underDeck.has(below.kind) }) ? 'deck' : 'ok'
    }
    if (cells.some((c) => this.at(c.x, c.z, s) || (spans.has(p.kind) && this.at(c.x, c.z, 1)))) return 'occupied'
    return s === 0 && !underDeck.has(p.kind) && cells.some(floor) ? 'deck' : 'ok'
  }
  // 0.9.8-B (D-73): height of the walkable structure at world point (x, z) for feet at height feet, or null. Stairs rise
  // 4 m across their cell toward their rotation; a deck carries feet that are at most 0.5 m below its top.
  surface(x: number, z: number, feet: number): number | null {
    const cm = this.spec.cellMeters,
      cx = Math.floor(x / cm),
      cz = Math.floor(z / cm),
      stairs = this.at(cx, cz)
    if (stairs?.kind === 'stairs') {
      const [dx, dz] = directions[stairs.rotation],
        t = 0.5 + (x / cm - cx - 0.5) * dx + (z / cm - cz - 0.5) * dz,
        h = 4 * Math.max(0, Math.min(1, t))
      return feet >= h - 0.6 ? h : null
    }
    const floor = flatIndex(this.spec, 0, cx, cz)
    return floor !== null && this.floors.has(floor) && feet >= 3.5 ? 4 : null
  }
  // D-80 B: thin solid parts inside cells that are otherwise walkable. The stairs are walkable only along their
  // treads (1.6 m wide minus the body radius), so they cannot be entered from the side; the four posts of a deck stop
  // the body on storey 0. (x, z) is the body centre in metres.
  obstacle(x: number, z: number, storey: number) {
    const cm = this.spec.cellMeters,
      cx = Math.floor(x / cm),
      cz = Math.floor(z / cm),
      stairs = this.at(cx, cz, storey)
    if (stairs?.kind === 'stairs') {
      const [dx, dz] = directions[stairs.rotation]
      if (Math.abs((x - cx * cm - cm / 2) * dz - (z - cz * cm - cm / 2) * dx) > 0.5) return true
    }
    if (storey) return false
    for (const ox of [-0.44, 0.44])
      for (const oz of [-0.44, 0.44]) {
        const px = Math.floor((x + ox) / cm),
          pz = Math.floor((z + oz) / cm)
        const floor = flatIndex(this.spec, 0, px, pz)
        if (floor === null || !this.floors.has(floor)) continue
        if (Math.abs(Math.abs(x - px * cm - cm / 2) - 1.8) < 0.44 && Math.abs(Math.abs(z - pz * cm - cm / 2) - 1.8) < 0.44) return true
      }
    return false
  }
  // D-81 A: save bytes the buildings may grow to (entryBytes); summed on demand, at most limits.buildings entries.
  // D-103: city worlds count what the buildings really take, measured once per game minute; the file limit leaves as
  // much again for buffers and stores that fill up later.
  #entrySize = { at: -1, bytes: 0 }
  saveBytes() {
    if (this.cityRules) {
      const at = Math.floor(this.tick / 600)
      if (this.#entrySize.at !== at && this.buildings.size)
        this.#entrySize = { at, bytes: JSON.stringify([...this.buildings.values()]).length / this.buildings.size }
      return Math.ceil(this.#entrySize.bytes * this.buildings.size)
    }
    let n = 0
    for (const b of this.buildings.values()) n += entryBytes(b.kind)
    return n
  }
  get saveRoom() {
    return this.cityRules ? cityLimits.saveBytes / 2 : limits.saveBytes - saveReserve
  }
  // D-81 A: whether count new buildings still fit, with bytes the save bound of all buildings after the build.
  room(count: number, bytes: number): Result {
    if (this.buildings.size + count > this.bounds.buildings) return 'full'
    return bytes > this.saveRoom ? 'saveSize' : 'ok'
  }
  // D-81 A: how many more buildings of this kind fit; shown with 'full' and 'saveSize'.
  free(kind: Kind) {
    const bytes = Math.floor((this.saveRoom - this.saveBytes()) / entryBytes(kind))
    return Math.max(0, Math.min(this.bounds.buildings - this.buildings.size, bytes))
  }
  private beyondReach(p: Placement, player: { px: number; pz: number }) {
    const size = catalog[p.kind].size,
      cm = this.spec.cellMeters,
      cx = (p.x + size / 2) * cm,
      cz = (p.z + size / 2) * cm
    return this.tooFar(cx, cz, player)
  }
  private tooFar(x: number, z: number, player: { px: number; pz: number }) {
    const way = wayTo(this.spec, { x: player.px, z: player.pz }, { x, z })
    return Math.hypot(way.dx, way.dz) > limits.build
  }
  // 0.9.6-C: every cell of a line, checked as check() checks one; nothing is changed. Only the start cell must be
  // within build range of the player; cost is summed, and the first cell where the sum no longer fits is 'cost'.
  checkLine(ps: Placement[], player: { px: number; pz: number }): Result[] {
    // Only the start cell is checked against build range; the overview draws the long lines.
    return this.checkCells(ps, player, (i) => i === 0 && this.beyondReach(ps[i], player))
  }
  // 0.9.6-E: a group is checked like a line, but only its aimed anchor cell must be in build range.
  checkGroup(ps: Placement[], anchor: { x: number; z: number }, player: { px: number; pz: number }): Result[] {
    if (this.tooFar((anchor.x + 0.5) * this.spec.cellMeters, (anchor.z + 0.5) * this.spec.cellMeters, player))
      return ps.map(() => 'range')
    return this.checkCells(ps, player, () => false)
  }
  // 0.9.6-E: all cells or none; the first failing cell is named by index. Buildings get ids in list order from nextId.
  placeGroup(ps: Placement[], anchor: { x: number; z: number }, player: { px: number; pz: number }): { result: Result; index: number } {
    const results = this.checkGroup(ps, anchor, player)
    const index = results.findIndex((r) => r !== 'ok')
    if (index >= 0) return { result: results[index], index }
    const stores = this.supplyStores(ps)
    for (const p of ps) this.build(p, stores)
    return { result: 'ok', index: -1 }
  }
  private checkCells(ps: Placement[], player: { px: number; pz: number }, reach: (i: number) => boolean): Result[] {
    const total: Bag = {}
    const pool = this.supply(ps)
    let added = 0,
      bytes = this.saveBytes(),
      controllers = this.controllerCount()
    let short = false
    // D-78 D: a deck earlier in the list carries storey-1 placements after it; its cells count as floor only during the check.
    try {
      const results = ps.map((p, i): Result => {
        if (reach(i)) return 'range'
        const cell = this.cellResult(p, player.px, player.pz)
        if (cell !== 'ok') return cell
        if (p.kind === 'signal_controller' && ++controllers > limits.controllers) return 'controllers'
        bytes += entryBytes(p.kind)
        const room = this.room(++added, bytes)
        if (room !== 'ok') return room
        if (p.kind === 'deck') for (const c of footprint(p)) this.#lentFloors.add(flatIndex(this.spec, 0, c.x, c.z)!)
        add(total, this.buildCost(p.kind, p))
        if (!short && !affords(pool, total)) {
          short = true
          return 'cost'
        }
        return 'ok'
      })
      return results.every((r) => r === 'ok') && !this.trafficAllows(ps) ? results.map(() => 'traffic') : results
    } finally {
      this.#lentFloors.clear()
    }
  }
  // 0.9.6-C: all cells or none. Returns the first failing cell (index) and its result; index -1 on success.
  placeLine(ps: Placement[], player: { px: number; pz: number }): { result: Result; index: number } {
    const results = this.checkLine(ps, player)
    const index = results.findIndex((r) => r !== 'ok')
    if (index >= 0) return { result: results[index], index }
    const stores = this.supplyStores(ps)
    for (const p of ps) this.build(p, stores)
    return { result: 'ok', index: -1 }
  }
  place(p: Placement, a: Aim): Result {
    const result = this.check(p, a)
    if (result !== 'ok') return result
    this.build(p)
    return 'ok'
  }
  // The cost comes from the inventory first, then from the stores in order (D-77).
  private spend(cost: Bag, stores: Building[]) {
    for (const k of Object.keys(cost) as Item[]) {
      let need = cost[k]!
      for (const bag of [this.inventory, ...stores.map((s) => s.input)]) {
        const n = Math.min(need, bag[k] ?? 0)
        if (n > 0) add(bag, { [k]: n }, -1)
        need -= n
        if (!need) break
      }
    }
  }
  private build({ storey, ...p }: Placement, stores = this.supplyStores([p])) {
    this.spend(this.buildCost(p.kind, p), stores)
    // D-103: the base fields in one fixed order, as the save loader lists them; a leading spread made every field slow to read.
    this.index({
      id: this.nextId++,
      kind: p.kind,
      x: p.x,
      z: p.z,
      rotation: p.rotation,
      left: p.left,
      ...(storey ? { storey } : {}),
      recipe: null,
      input: {},
      output: {},
      job: null,
      slots: Array<null>(slotCount(p.kind)).fill(null),
      cursor: 0,
      ...(p.kind === 'buffer' ? { queue: [] } : {}),
      ...(p.kind === 'storage' ? { outlet: null } : {}),
      ...(isDepot(p.kind) ? { outlet: null, item: null, reserve: 0 } : {}),
      ...(this.fuelItem(p) ? { burn: 0 } : {}),
      ...(p.kind === 'spent_fuel_store' ? { outlet: 'spent_fuel' as const } : {}),
      ...(p.kind === 'storage_bank' ? { charge: 0 } : {}),
      ...(holdsFluid(p.kind) ? { fluid: {} } : {}),
      ...(p.kind === 'valve' ? { open: true, filter: null } : {}),
      ...(p.kind === 'tank' || p.kind === 'fuel_storage' ? { drain: false } : {}),
      ...(p.kind === 'signal_sensor' ? { item: null, busy: 0, level: 0 } : {}),
      ...(p.kind === 'signal_controller'
        ? { rule: { sensor: null, low: 50, high: 100, inverse: false, priority: 5, mode: 'auto' as const, route: 0 as const }, on: true }
        : {}),
    })
  }
  // D-49: routes live in Factory, which overrides this to keep roads under moving trucks.
  protected blockedByTraffic(_b: Building): boolean {
    return false
  }
  // D-96: whether every running train keeps its way after these pieces are built or removed; Factory decides.
  protected trafficAllows(_build: readonly Placement[], _remove: ReadonlySet<number> = new Set()): boolean {
    return true
  }
  // D-96: evaluates `test` as if the rail pieces were already built or removed. The trial revision is never used by a
  // real state, so the caches keyed by revision cannot keep a trial result.
  protected trial<T>(build: readonly Placement[], remove: ReadonlySet<number>, test: () => T): T {
    const revision = this.revision,
      gone = [...remove].flatMap((id) => { const b = this.buildings.get(id); return b ? [{ b, kind: b.kind }] : [] }),
      cells: number[] = []
    try {
      this.revision = --this.#trial
      for (const { b } of gone) b.kind = 'storage'
      build.forEach((p, i) => {
        const cell = flatIndex(this.spec, 0, p.x, p.z)!,
          b = { ...p, id: -1 - i } as Building
        this.buildings.set(b.id, b)
        this.cells.set(cell, b)
        cells.push(cell)
      })
      return test()
    } finally {
      for (const { b, kind } of gone) b.kind = kind
      cells.forEach((cell, i) => { this.cells.delete(cell); this.buildings.delete(-1 - i) })
      this.revision = revision
    }
  }
  // leaving: buildings of the same removal. They neither stand in the way nor take goods.
  demolitionQuote(id: number, range: number, leaving: ReadonlySet<number> = new Set()) {
    const b = this.buildings.get(id)
    if (!b) return { result: 'missing' } as const
    if (!Number.isFinite(range) || range > limits.build || range < 0)
      return { result: 'range' } as const
    if (
      isDepot(b.kind) &&
      (this.orders.some((o) => o.source === id || o.destination === id) ||
        this.routes.some((r) => r.source === id || r.destination === id))
    )
      return { result: 'orders' } as const
    if (this.blockedByTraffic(b) || !this.trafficAllows([], new Set([...leaving, id]))) return { result: 'traffic' } as const
    if (b.kind === 'power_pole' && this.gridLinks.some(({ a, b }) => a === id || b === id))
      return { result: 'gridLinked' } as const
    const above = b.kind === 'deck' ? this.at(b.x, b.z, 1) : undefined
    if (above && !leaving.has(above.id)) return { result: 'loaded' } as const
    const refund = this.machineGoods(b)
    if (b.kind === 'reactor' && b.burn) add(refund, { spent_fuel: 1 })
    add(refund, this.buildCost(b.kind, b))
    for (const slot of b.slots) if (slot) add(refund, { [slot]: 1 })
    for (const item of b.queue ?? []) add(refund, { [item]: 1 })
    const wire = this.lines.reduce((sum, [a, b]) => sum + (a === id || b === id ? this.wireCost(a, b) : 0), 0)
    add(refund, { copper_wire: wire })
    // D-77: what the inventory cannot hold goes to stores in range; nothing is dropped.
    const stores = this.supplyStores([b], id).filter((s) => !leaving.has(s.id)),
      room = limits.player - total(this.inventory) + stores.reduce((sum, s) => sum + Math.max(0, this.storeCapacity(s) - total(s.input)), 0)
    const shortage = Math.max(0, total(refund) - room)
    return { result: shortage ? 'space' : 'ok', refund, shortage, building: b, stores } as const
  }
  demolish(id: number, range: number, leaving?: ReadonlySet<number>): Result {
    const quote = this.demolitionQuote(id, range, leaving)
    if (quote.result !== 'ok') return quote.result
    const b = quote.building
    let room = limits.player - total(this.inventory)
    const rooms = quote.stores.map((s) => Math.max(0, this.storeCapacity(s) - total(s.input)))
    for (const k of items) {
      let left = quote.refund[k] ?? 0
      const n = Math.min(left, room)
      if (n > 0) add(this.inventory, { [k]: n })
      room -= n
      left -= n
      quote.stores.forEach((s, i) => {
        const m = Math.min(left, rooms[i])
        if (m <= 0) return
        add(s.input, { [k]: m })
        rooms[i] -= m
        left -= m
      })
    }
    // V0.10 F05: Abriss mitten im Auftrag gibt die Lagerstätten-Reservierung frei.
    this.stock.releaseOwner('building:' + id)
    this.buildings.delete(id)
    this.lines = this.lines.filter(([x, z]) => x !== id && z !== id)
    for (const c of footprint(b)) {
      const floor = flatIndex(this.spec, 0, c.x, c.z),
        cell = flatIndex(this.spec, b.storey ?? 0, c.x, c.z),
        upper = flatIndex(this.spec, 1, c.x, c.z)
      if (b.kind === 'deck') {
        if (floor !== null) this.floors.delete(floor)
      } else if (cell !== null) this.cells.delete(cell)
      if (spans.has(b.kind) && upper !== null) this.cells.delete(upper)
    }
    this.revision++
    return 'ok'
  }
  gather(x: number, z: number, range: number): Result {
    if (!Number.isFinite(range) || range > limits.interact || range < 0) return 'range'
    const item = ore(this.spec, x, z)
    if (!item || this.at(x, z)) return 'ore'
    // V0.10 F04: Handabbau bucht über die Bestandsverwaltung (F02): erst Reservierung mit Speicherbudget, dann
    // Buchung; nur der gebuchte Ertrag erhöht das Inventar. Unbegrenzte Vorkommen (Bestand) liefern wie bisher 1 Stück.
    const budget = limits.player - total(this.inventory)
    if (budget <= 0) return 'space'
    const reserved = this.stock.reserve(x, z, item, 1, 'hand', 1)
    if (!reserved.ok) return reserved.reason === 'limit' ? 'quota' : reserved.reason
    const booked = this.stock.commit(reserved.res)
    if (!booked.ok) return 'missing'
    if (booked.yield) add(this.inventory, { [item]: booked.yield })
    return 'ok'
  }
  // V0.10 G02: lokale Probe — beprobt die entdeckte Lagerstätte der Zelle in Reichweite (G00). Nichts wird gebucht:
  // kein Vorrat, keine Reservierung, kein Material; unbekannt oder ohne Lagerstätte ergibt 'probe', bereits beprobt
  // 'probed'. Erst danach gelten Konzentration und Tiefe als bekannt (Inspektor, Planer, Scanner).
  sample(x: number, z: number, range: number): Result {
    if (!Number.isFinite(range) || range > limits.interact || range < 0) return 'range'
    const d = depositAt(this.spec, x, z)
    if (!d) return 'probe'
    if (this.exploration.depositState(d.id) === 'sampled') return 'probed'
    return this.exploration.sample(d.id) ? 'ok' : 'probe'
  }
  // Binder: 1 limestone per 20 L (D-40). Cleans as much as the limestone allows.
  clean(x: number, z: number, range: number): Result {
    if (!Number.isFinite(range) || range > limits.interact || range < 0) return 'range'
    const key = flatIndex(this.spec, 0, x, z)
    if (key === null) return 'missing'
    const bag = this.spills.get(key)
    if (!bag) return 'missing'
    const ml = Object.values(bag).reduce((n, v) => n + v!, 0),
      use = Math.min(Math.ceil(ml / 20000), this.inventory.limestone ?? 0)
    if (!use) return 'binder'
    let left = Math.min(ml, use * 20000)
    for (const f of fluids) {
      const n = Math.min(left, bag[f] ?? 0)
      if (n) addFluid(bag, { [f]: n }, -1)
      left -= n
    }
    if (!Object.keys(bag).length) this.spills.delete(key)
    add(this.inventory, { limestone: use }, -1)
    this.revision++
    return 'ok'
  }
  // The valve and tank flags are read on every tick, so the cached networks need no rebuild (D-38).
  setValve(b: Building, open: boolean): Result {
    if (this.buildings.get(b.id) !== b || b.kind !== 'valve') return 'missing'
    b.open = open
    return 'ok'
  }
  setFilter(b: Building, fluid: Fluid | null): Result {
    if (this.buildings.get(b.id) !== b || b.kind !== 'valve') return 'missing'
    if (fluid && Object.keys(b.fluid ?? {}).some((f) => f !== fluid)) return 'valve'
    b.filter = fluid
    return 'ok'
  }
  setDrain(b: Building, on: boolean): Result {
    if (this.buildings.get(b.id) !== b || (b.kind !== 'tank' && b.kind !== 'fuel_storage')) return 'missing'
    b.drain = on
    return 'ok'
  }
  craft(id: Recipe): Result {
    const r = this.recipes[id]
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
  recipeChangeQuote(b: Building, id: Recipe): RecipeChangeQuote {
    if (this.buildings.get(b.id) !== b) return { result: 'missing' } as const
    if (this.recipes[id]?.machine !== b.kind) return { result: 'recipe' } as const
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
    // V0.10 F05: ein abgebrochener Auftrag gibt seine Lagerstätten-Reservierung frei (nichts wurde gebucht).
    this.stock.releaseOwner('building:' + b.id)
    b.recipe = id
    return 'ok'
  }
  // Rule check shared by connect and save loading (D-24).
  linkable(a: number, b: number): Result {
    const x = this.buildings.get(a),
      y = this.buildings.get(b)
    if (!x || !y || a === b) return 'missing'
    const usable = (e: Building) => e.kind === 'power_pole' || e.kind === 'storage_bank' || e.kind === 'reactor' ||
      this.fuelItem(e) !== null || catalog[e.kind].mw > 0
    if (x.kind !== 'power_pole' && y.kind !== 'power_pole') return 'line'
    if (!usable(x) || !usable(y)) return 'line'
    const [lo, hi] = a < b ? [a, b] : [b, a]
    if (this.lines.some(([p, q]) => p === lo && q === hi)) return 'linked'
    if (this.lines.length >= this.bounds.lines) return 'lineLimit'
    const wired = [x, y].some((e) => {
      if (e.kind === 'power_pole' && !this.foundations) return false
      const max = e.kind === 'power_pole' ? wireSpec.poleConnections : 1
      return this.lines.filter(([p, q]) => p === e.id || q === e.id).length >= max
    })
    if (wired) return 'wired'
    if (this.wireLength(x, y) > limits.line) return 'reach'
    return 'ok'
  }
  private wireLength(a: Building, b: Building) {
    const way = wayTo(this.spec, centre(a, this.spec.cellMeters), centre(b, this.spec.cellMeters))
    return Math.hypot(way.dx, way.dz)
  }
  wireCost(a: number, b: number): number {
    const x = this.buildings.get(a), y = this.buildings.get(b)
    if (!x || !y || a === b) return 0
    return this.foundations ? Math.ceil(this.wireLength(x, y) / wireSpec.metresPerWire) : 1
  }
  connect(a: number, b: number, range: number): Result {
    if (!Number.isFinite(range) || range > limits.build || range < 0) return 'range'
    const result = this.linkable(a, b)
    if (result !== 'ok') return result
    const wire = { copper_wire: this.wireCost(a, b) },
      ends = [this.buildings.get(a)!, this.buildings.get(b)!]
    if (!affords(this.supply(ends), wire)) return 'cost'
    this.spend(wire, this.supplyStores(ends))
    this.lines.push([Math.min(a, b), Math.max(a, b)])
    this.revision++
    return 'ok'
  }
  disconnect(a: number, b: number, range: number): Result {
    if (!Number.isFinite(range) || range > limits.build || range < 0) return 'range'
    const lo = Math.min(a, b),
      hi = Math.max(a, b),
      index = this.lines.findIndex(([p, q]) => p === lo && q === hi)
    if (index < 0) return 'missing'
    const wire = this.wireCost(a, b)
    if (total(this.inventory) + wire > limits.player) return 'space'
    this.lines.splice(index, 1)
    add(this.inventory, { copper_wire: wire })
    this.revision++
    return 'ok'
  }
  // D-100 (Z5): the civilization coal generator also burns fuel canisters; coal goes first.
  fuelsOf(b: { kind: Kind }): Item[] {
    if (this.civilization && b.kind === 'coal_generator') return ['coal', civilizationTruck.fuel]
    const item = this.fuelItem(b)
    return item ? [item] : []
  }
  // Energy of one piece of fuel, in the store unit of the profile (100 per power unit and tick).
  fuelEnergy(k: Item) {
    return k === 'biomass' ? this.energySpec.biomassFuel : k === civilizationTruck.fuel ? this.energySpec.canisterFuel : this.energySpec.coalFuel
  }
  fuelItem(b: { kind: Kind; input?: Bag }): Item | null {
    if (b.kind === 'coal_generator')
      return this.civilization && !b.input?.coal && b.input?.[civilizationTruck.fuel] ? civilizationTruck.fuel : 'coal'
    if (this.foundations && b.kind === 'generator') return 'biomass'
    return null
  }
  // Manual emergency start: fills the fuel buffer from the inventory, then from the stores in range (D-77).
  refuel(b: Building): Result {
    const pool = this.supply([b])
    const item = this.fuelsOf(b).find((k) => pool[k]) ?? this.fuelItem(b) ?? (b.kind === 'fuel_miner' ? 'biomass' : null)
    if (this.buildings.get(b.id) !== b || !item) return 'missing'
    const available = this.supply([b])[item] ?? 0
    if (!available) return 'fuel'
    const room = limits.fuel - (b.input[item] ?? 0)
    if (room <= 0) return 'tank'
    const n = Math.min(available, room)
    this.spend({ [item]: n }, this.supplyStores([b]))
    add(b.input, { [item]: n })
    if (this.foundations) this.revision++
    return 'ok'
  }
  // D-101 (G2): with an item only that good moves, up to n pieces.
  withdraw(b: Building, item?: Item, n = Infinity): Result {
    let room = limits.player - total(this.inventory)
    if (!room) return 'space'
    if (item && !b.output[item] && !b.input[item]) return 'missing'
    room = Math.min(room, n)
    const reserved = this.reserved(b.id)
    for (const bag of [b.output, b.input])
      for (const k of item ? [item] : items) {
        const keep = bag === b.input ? (reserved[k] ?? 0) : 0
        const n = Math.min(room, (bag[k] ?? 0) - keep)
        if (n > 0) {
          add(this.inventory, { [k]: n })
          add(bag, { [k]: n }, -1)
          room -= n
        }
      }
    return 'ok'
  }
  setDepot(b: Building, patch: { item?: Item | null; reserve?: number }): Result {
    if (this.buildings.get(b.id) !== b || !isDepot(b.kind)) return 'missing'
    const item = patch.item === undefined ? b.item : patch.item
    if (item && !items.includes(item)) return 'missing'
    const reserve = patch.reserve ?? b.reserve ?? 0
    if (!Number.isInteger(reserve) || reserve < 0 || reserve > depotSpec[b.kind].capacity) return 'reserve'
    b.item = item
    b.reserve = reserve
    return 'ok'
  }
}
