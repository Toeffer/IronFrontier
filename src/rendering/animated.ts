import { bendPoint } from './bend'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import { Constants } from '@babylonjs/core/Engines/constants'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { CreateDisc } from '@babylonjs/core/Meshes/Builders/discBuilder'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import type { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Mesh, CreateBox, CreateCylinder, CreateIcoSphere, CreateTorus, material } from './landscape'
import { items, catalog, total, type Item, type Kind } from '../data/catalog'
import { fluidLimits } from '../data/fluids'
import type { Factory } from '../simulation/production'
import { redSignals } from '../simulation/freight'
import { directions, fastBelt, liftStoreys, outPorts, type Building } from '../simulation/world'
import { bankSpec, spentStoreLimit } from '../simulation/energy'
import { bankSegmentX, bankSegmentY, bankSegmentZ, type FactoryView } from './factory'
import { settlementSpec } from '../simulation/settlement'
import { beltTop, conceptArmHeight, conceptLampSpot, type ModelStyle } from './concept'
import { pilotMinerLamp } from './pilot-miner'
import { oreLump } from './valley-shapes'
import { litPlate, type LabShow } from './lab-models'
import { PilotSmoke, type Chimney } from './pilot-smoke'
import { pilotGlow } from './pilot-models'
import { nextCell, placeBetween } from '../core/planet-ground'
import { ground } from '../core/terrain-access'
const palette: Record<Item, string> = {
  iron_ore: '#88898d',
  copper_ore: '#b96941',
  iron_ingot: '#c4cfce',
  copper_ingot: '#db885b',
  iron_plate: '#c3cfda',
  iron_rod: '#a1b7bb',
  copper_wire: '#e79657',
  coal: '#2b2e31',
  limestone: '#d8d2bd',
  coke: '#5c5853',
  concrete: '#a7a59e',
  steel_ingot: '#8e9aa0',
  slag: '#4a4137',
  aggregate: '#9b8f7d',
  steel_plate: '#aab5bb',
  steel_beam: '#7f8c93',
  screw: '#b8b0a0',
  gear: '#6f7a80',
  frame: '#56636a',
  cable: '#3c4a52',
  copper_coil: '#d4753e',
  rotor: '#5d6b73',
  stator: '#8a6a4a',
  electric_motor: '#4f6a6e',
  sulfur: '#d8c44a',
  salt: '#ece8dc',
  plastic: '#c9d6e0',
  rubber: '#3b3a37',
  quartz: '#e6edf0',
  rare_earth_ore: '#8e6a88',
  silicon: '#6b7780',
  silicon_wafer: '#9fb3bd',
  semiconductor: '#2f3b44',
  pcb: '#2c6b3e',
  processor: '#1f2a33',
  computer: '#3e4a52',
  sensor: '#c9a6c4',
  controller: '#5a6c7a',
  bearing: '#b7c2c8',
  vehicle_chassis: '#4b5a62',
  battery_cell: '#7fb08a',
  freight_container: '#2f6e8c',
  rail: '#8c949a',
  locomotive: '#3a4650',
  bauxite: '#a8634a',
  lithium_ore: '#b8c4c9',
  uranium_ore: '#5b7050',
  aluminum_ingot: '#d5dde2',
  advanced_alloy: '#9aa7b0',
  battery: '#3f7a5a',
  turbine_component: '#6b5a48',
  shielding: '#5e5a55',
  nuclear_fuel: '#c7b43a',
  spent_fuel: '#7d7f4a',
  biomass: '#6f8f3a',
  food: '#c9a24a',
  construction_kit: '#8a8f96',
  consumer_goods: '#5f7fb0',
  infrastructure_module: '#e19148',
  grid_module: '#5bd7c8',
  regional_supply_kit: '#edb955',
  fuel_canister: '#b0412e',
  household_goods: '#c98f5a',
  appliance: '#dfe5e6',
  clothing: '#7a5c9e',
  refrigerant: '#8fd0e6',
  heat_exchanger: '#c77b4a',
  heat_pump: '#e9eef0',
}
// Raw chunks: radius and icosphere subdivisions. They rest on the belt top at 0.61 m.
const rocks: Partial<Record<Item, [radius: number, subdivisions: number]>> = {
  coal: [0.19, 2],
  limestone: [0.23, 1],
  coke: [0.21, 2],
  slag: [0.2, 1],
  aggregate: [0.17, 2],
}
// Each item stays under 150 triangles and 0.3 to 0.55 m across, except the V0.2 shapes, which are unchanged.
function shape(k: Item, s: Scene): Mesh {
  if (k.endsWith('ore')) return CreateIcoSphere(k, { subdivisions: 1, flat: true, radius: 0.35 }, s)
  // Babylon reads subdivisions 0 as 4, so 1 is the coarsest sphere (20 faces).
  const rock = rocks[k]
  if (rock) return CreateIcoSphere(k, { subdivisions: rock[1], flat: true, radius: rock[0] }, s)
  switch (k) {
    case 'infrastructure_module':
      return CreateCylinder(k, { diameterTop: 0.39, diameterBottom: 0.52, height: 0.32, tessellation: 6 }, s)
    case 'grid_module':
      return CreateCylinder(k, { diameter: 0.46, height: 0.39, tessellation: 8 }, s)
    case 'regional_supply_kit':
      return CreateBox(k, { width: 0.65, height: 0.38, depth: 0.53 }, s)
    case 'copper_wire':
    case 'cable':
      return CreateCylinder(k, { height: 0.32, diameter: 0.55, tessellation: 12 }, s)
    case 'screw':
      return CreateCylinder(k, { height: 0.36, diameter: 0.14, tessellation: 6 }, s)
    case 'gear':
      return CreateCylinder(k, { height: 0.1, diameter: 0.48, tessellation: 12 }, s)
    case 'copper_coil':
      return CreateCylinder(k, { height: 0.22, diameter: 0.5, tessellation: 12 }, s)
    case 'rotor':
      return CreateCylinder(k, { height: 0.14, diameter: 0.46, tessellation: 12 }, s)
    case 'electric_motor':
      return CreateCylinder(k, { height: 0.3, diameter: 0.5, tessellation: 12 }, s)
    case 'stator':
      return CreateTorus(k, { diameter: 0.5, thickness: 0.14, tessellation: 7 }, s)
    case 'concrete':
      return CreateBox(k, { size: 0.42 }, s)
    case 'steel_beam':
      return CreateBox(k, { width: 0.16, height: 0.16, depth: 0.8 }, s)
    case 'frame':
      return CreateBox(k, { width: 0.5, height: 0.12, depth: 0.5 }, s)
    default:
      return CreateBox(
        k,
        {
          width: k === 'iron_rod' ? 0.18 : 0.57,
          height: k === 'iron_plate' || k === 'steel_plate' ? 0.09 : 0.21,
          depth: 0.8,
        },
        s,
      )
  }
}
class Pool {
  data = new Float32Array(16 * 32)
  count = 0
  constructor(public mesh: Mesh) {
    mesh.alwaysSelectAsActiveMesh = true
    mesh.isPickable = false
    mesh.isVisible = false
    mesh.thinInstanceSetBuffer('matrix', this.data, 16, false)
  }
  // roll tilts the part about its own z axis before it turns with the building (the oil pump beam rocks this way).
  put(x: number, y: number, z: number, angle = 0, height = 1, width = 1, roll = 0) {
    if (this.count * 16 >= this.data.length) {
      const a = new Float32Array(this.data.length * 2)
      a.set(this.data)
      this.data = a
      this.mesh.thinInstanceSetBuffer('matrix', a, 16, false)
    }
    const i = this.count++ * 16,
      c = Math.cos(angle),
      s = Math.sin(angle),
      cr = Math.cos(roll),
      sr = Math.sin(roll)
    this.data[i] = cr * c * width
    this.data[i + 1] = sr * width
    this.data[i + 2] = -cr * s * width
    this.data[i + 4] = -sr * c * height
    this.data[i + 5] = cr * height
    this.data[i + 6] = sr * s * height
    this.data[i + 8] = s
    this.data[i + 10] = c
    this.data[i + 12] = x
    this.data[i + 13] = y + lift
    this.data[i + 14] = z
    this.data[i + 15] = 1
  }
  flush() {
    this.mesh.isVisible = this.count > 0
    this.mesh.thinInstanceCount = this.count
    if (this.count) this.mesh.thinInstanceBufferUpdated('matrix')
    this.count = 0
  }
}
type Point = { x: number; z: number }
// D-73: height of the storey whose parts are being put; Pool.put adds it. Reset to 0 for the goods on belts.
let lift = 0
type Path = { item: Item; points: Point[]; fast: boolean; lift: number; rise?: number }
export type Signal = 'work' | 'warn' | 'error' | 'idle'
const signalColor: Record<Signal, string> = {
  work: '#53CFD0',
  warn: '#F2C34D',
  error: '#E65C58',
  idle: '#8A969B',
}
// 0.9.7-B (D-72): a shape code next to the lamp colour, so a status reads without colour.
export type SignalSymbol = 'dot' | 'triangle' | 'cross' | 'dash'
// D-79 A: a jam pulses the yellow lamp slowly (1.2 s on, 0.4 s off), a power failure blinks the red lamp fast (0.25 s);
// the shape code on top stays lit, so the state reads without colour. Time is in ticks, a paused game holds the lamp.
export function lampLit(sig: Signal, time: number) {
  if (sig === 'warn') return time % 16 < 12
  if (sig === 'error') return time % 5 < 2.5
  return true
}
// D-79 A: progress of the running job in [0, 1] and the cycle length, or null without a job (power plants, idle machines).
export function jobCycle(w: Factory, b: Building, fraction: number) {
  const r = b.job ? w.process(b) : null
  if (!b.job || !r) return null
  return { progress: Math.min(1, Math.max(0, 1 - (b.job.remaining - fraction) / r.ticks)), ticks: r.ticks }
}
// A part that turns at about `speed` rad per tick makes whole turns per job cycle, so it is back at rest when the cycle ends.
export function cycleAngle(cycle: { progress: number; ticks: number } | null, time: number, speed: number) {
  if (!cycle) return time * speed
  return 2 * Math.PI * Math.max(1, Math.round((cycle.ticks * speed) / (2 * Math.PI))) * cycle.progress
}
export function signalSymbol(sig: Signal): SignalSymbol {
  return sig === 'work' ? 'dot' : sig === 'warn' ? 'triangle' : sig === 'error' ? 'cross' : 'dash'
}
// Referenced machines whose parts move while they work (concept style only); the heavy industry shows its furnace glow.
const motorKinds = new Set<Kind>([
  'miner',
  'smelter',
  'constructor',
  'generator',
  'coke_oven',
  'steelworks',
  'aluminum_plant',
  'alloy_foundry',
  'oil_pump',
  'water_pump',
  'refinery',
  'polymer_plant',
  'chemical_plant',
  'silicon_furnace',
  'wafer_station',
  'semiconductor_fab',
  'cooling_station',
  'farm',
  'water_treatment',
  'housing_module',
  // D-79 A: gantry grippers and the boiler-house fan.
  'assembler',
  'electronics_assembler',
  'coal_generator',
])
// Furnace glow of the heavy industry and the refinery flare while they work: footprint-local centre, height, width and
// turn of each glowing face. The pooled glow plate is 0.8 m wide and 0.6 m tall; each face sits 0.015 m in front of its
// door or window. The flare is two crossed faces.
export const furnaceGlow = new Map<Kind, { x: number; y: number; z: number; h: number; w: number; turn?: number }[]>([
  ['refinery', [0, Math.PI / 2].map((turn) => ({ x: 0.4, y: 11.35, z: -1.4, h: 0.7, w: 0.4, turn }))],
  ['coke_oven', [-0.7, 0, 0.7].map((x) => ({ x, y: 0.95, z: 1.645, h: 0.62, w: 0.5 }))],
  ['steelworks', [{ x: -1.9, y: 1.1, z: -0.015, h: 1.0, w: 1.2 }]],
  ['aluminum_plant', [0, 1, 2, 3, 4, 5].map((n) => ({ x: -3.75 + n * 1.5, y: 1.3, z: 1.115, h: 0.4, w: 0.8 }))],
  ['alloy_foundry', [{ x: -0.8, y: 1.1, z: 2.895, h: 0.9, w: 2.0 }]],
  ['silicon_furnace', [{ x: -1.6, y: 1.5, z: 0.345, h: 1.2, w: 1.2 }]],
  // 0.9.7-G6: the middle-floor windows of an inhabited housing module, front and back.
  ['housing_module', [-2.435, 2.435].flatMap((z) => [-1.88, 0, 1.88].map((x) => ({ x, y: 2.55, z, h: 0.61, w: 1.04 })))],
])
// Chemistry (0.9.7-G2): stirrers on the roofs and vessel tops that turn while the building works. Electronics (G3)
// uses the same part as the polishing head of the wafer station and the exhaust fan on the fab roof.
export const stirrers = new Map<Kind, { x: number; y: number; z: number }[]>([
  ['water_pump', [{ x: 0, y: 2.13, z: -0.1 }]],
  ['chemical_plant', [{ x: 0, y: 3.18, z: 1.0 }]],
  ['wafer_station', [{ x: 0, y: 1.1, z: 1.2 }]],
  ['semiconductor_fab', [{ x: -1.8, y: 3.26, z: 0.8 }]],
  // 0.9.7-G4: the fan in the mouth of the cooling tower.
  ['cooling_station', [{ x: 0, y: 5.0, z: 0 }]],
  // 0.9.7-G6: the sprinkler head on the farm's irrigation pump.
  ['farm', [{ x: -0.4, y: 1.29, z: 4.75 }]],
  [
    'polymer_plant',
    [
      { x: -3.6, y: 4.96, z: -1.5 },
      { x: -1.5, y: 4.96, z: -1.5 },
      { x: 3.4, y: 4.96, z: -1.5 },
    ],
  ],
])
// Scraper bridges of the water treatment, one over the centre of each clarifier (0.9.7-G6).
export const clarifiers = [-1.72, 1.72]
// Oil pump walking beam: pivot on the apex of the legs, footprint-local.
export const pumpBeam = { x: 0, y: 3.2, z: -0.2 }
// D-79 A: gripper paths, footprint-local: from `from` over `via` to `to` and back within one job cycle, lowered at the
// ends. The assembler's head hangs from a bridge that runs on the side beams of its portal (y 3.4).
export const gripperPaths = new Map<Kind, { from: number[]; via: number[]; to: number[]; bridge?: number }>([
  ['assembler', { from: [-2.4, 2.75, 1.5], via: [0, 2.95, -0.4], to: [2.4, 2.75, 1.5], bridge: 3.4 }],
  ['electronics_assembler', { from: [-0.8, 1.7, 2.8], via: [0.3, 2.1, 2.6], to: [1.4, 1.7, 2.4] }],
])
// Position on a gripper path at progress p: out to `to` in the first half, back in the second.
export function gripperAt(path: { from: number[]; via: number[]; to: number[] }, p: number) {
  const t = p < 0.5 ? p * 2 : 2 - p * 2,
    u = 1 - t
  return path.from.map((a, i) => u * u * a + 2 * u * t * path.via[i]! + t * t * path.to[i]!)
}
export const coalFan = { x: 0.8, y: 2.02, z: -1.0 }
// Drive bar height per kind, taken from the model geometry; other kinds use 3.37.
const armHeight: Partial<Record<Kind, number>> = {
  miner: 2.45,
  fuel_miner: 2.95,
  constructor: 1.68,
  coke_oven: 1.5,
  steelworks: 2.0,
  assembler: 2.0,
  research_lab: 1.2,
  coal_generator: 1.3,
  refinery: 1.83,
  polymer_plant: 3.15,
  chemical_plant: 2.47,
  silicon_furnace: 2.4,
  wafer_station: 2.0,
  semiconductor_fab: 2.6,
  pcb_line: 2.1,
  electronics_assembler: 3.35,
}
// Lit charge segments of a storage bank: none when empty, one above zero, one more at each quarter of the capacity.
export function chargeSegments(charge: number, capacity = bankSpec.capacity) {
  if (charge <= 0) return 0
  const share = charge / capacity
  return share >= 0.75 ? 4 : share >= 0.5 ? 3 : share >= 0.25 ? 2 : 1
}
// Centre-relative spots of the lit charge segments, turned with the bank (the panel faces +z at rotation 0).
export function segmentSpots(charge: number, rotation: number, capacity = bankSpec.capacity) {
  return bankSegmentX.slice(0, chargeSegments(charge, capacity)).map((x) => spin(x, bankSegmentZ, rotation))
}
// Lamp class of a building, or null for buildings without a lamp.
const lampKinds = new Set<Kind>(['generator', 'coal_generator', 'reactor', 'valve', 'signal_sensor', 'signal_controller', 'fuel_miner'])
export function signal(w: Factory, b: Building): Signal | null {
  // A bank draws no power: its lamp runs while the network charges or discharges it, idle otherwise.
  if (b.kind === 'storage_bank') {
    const grid = w.grid(b)
    return grid?.charged || grid?.discharged ? 'work' : 'idle'
  }
  if (!catalog[b.kind].mw && !lampKinds.has(b.kind)) return null
  const status = w.status(b)
  if (status.startsWith('Abgeworfen')) return 'error'
  if (status.startsWith('Kühlt Reaktor')) return 'work'
  switch (status) {
    case 'Arbeitet':
    case 'Liefert Strom':
    case 'Fördert':
    case 'Frei':
    case 'Misst':
    case 'Versorgt die Siedlung':
    case 'Wohnmodul':
      return 'work'
    case 'Offen':
    case 'Gesperrt':
    case 'Durch Regler gesperrt':
    case 'Vom Netz genommen':
      return 'idle'
    case 'Geschlossen':
    case 'Kein Ziel':
    case 'Messwert fehlt':
    case 'Kein Messziel':
      return 'warn'
    case 'Forschungsstation':
      return 'research' in w && w.research !== null ? 'work' : 'idle'
    case 'Kein Strom':
    case 'Überlast':
    case 'Kühlung fehlt':
    case 'Abgeschaltet – Kühlung fehlte':
      return 'error'
    case 'Wartet auf Input':
    case 'Ausgang voll':
    case 'Kein Wasser':
    case 'Output blockiert':
    case 'Ausgang ohne Anschluss':
    case 'Kein Brennstoff':
    case 'Ohne Leitung':
    case 'Ohne Verbraucher':
    case 'Puffer voll':
    case 'Kein Vorkommen':
    case 'Wartet auf Fluid':
    case 'Fluidausgang blockiert':
    case 'Lagerstätte erschöpft':
    case 'Fördergrenze erreicht':
      return 'warn'
    case 'Rezept fehlt':
    case 'Bereit':
      return 'idle'
    default:
      return null
  }
}
// Roof lamps: a corner and its diagonal opposite, local to the footprint centre at rotation 0, y = roof
// top. The old 1x1 corner (1.25, 1.05, 1.25) lies inside these bodies, and one flat lamp hides behind
// the roof edge seen from the ground, so these are 0.54 m columns on two corners clear of chimneys and posts.
// A Map, not an object literal: lampSpot['constructor'] would be Object.prototype.constructor.
export const lampSpot = new Map<Kind, { x: number; y: number; z: number }>([
  // On the base slab: the open frame has no roof.
  ['fuel_miner', { x: 1, y: 0.25, z: 1 }],
  ['farm', { x: 5.12, y: 1.8, z: 5.12 }],
  ['water_treatment', { x: 2.7, y: 1.61, z: 2.65 }],
  ['food_factory', { x: 0.7, y: 3.06, z: 2.5 }],
  ['housing_module', { x: 2.85, y: 4.505, z: 2.25 }],
  ['supply_hub', { x: 4.5, y: 2.95, z: 3.1 }],
  ['consumer_goods_factory', { x: 2.38, y: 2.73, z: 2.7 }],
  ['coke_oven', { x: -1.3, y: 2.21, z: 1.3 }],
  ['research_lab', { x: -1.2, y: 1.8, z: 1.2 }],
  ['steelworks', { x: -2.6, y: 2.93, z: 2.5 }],
  ['storage_bank', { x: 2.1, y: 2.55, z: 0.4 }],
  // V0.7 (B2): on the roof, front-left; the fallback corner lies inside these full-size halls.
  ['alloy_foundry', { x: -1.5, y: 3.05, z: 2.75 }],
  ['battery_factory', { x: -2.75, y: 2.65, z: 2.75 }],
  ['fuel_plant', { x: -4.4, y: 3.31, z: 4 }],
  ['reactor', { x: 4.5, y: 3.13, z: 3.5 }],
  ['cooling_station', { x: 2.3, y: 2.55, z: 2.3 }],
  ['assembler', { x: -2.75, y: 2.59, z: 2.75 }],
  ['refinery', { x: -4.43, y: 1.77, z: 3.5 }],
  ['polymer_plant', { x: -4.72, y: 3.11, z: 3.48 }],
  ['chemical_plant', { x: -4.65, y: 1.74, z: 4.05 }],
  ['silicon_furnace', { x: -2.6, y: 2.4, z: 2.6 }],
  ['wafer_station', { x: -2.6, y: 2.0, z: 2.6 }],
  ['semiconductor_fab', { x: 2.6, y: 2.6, z: 2.6 }],
  ['pcb_line', { x: 2.6, y: 2.1, z: 2.6 }],
  ['electronics_assembler', { x: 2.7, y: 1.0, z: 2.7 }],
  ['signal_sensor', { x: 0.16, y: 2.7, z: 0.16 }],
  ['signal_controller', { x: 0.4, y: 1.98, z: 0.2 }],
])
export const roofLamp = 3 // height scale of the 0.18 m lamp cylinder
// Rotates a footprint-local offset with the model instance (rotation.y = turn).
function spin(x: number, z: number, rotation: number) {
  const a = (rotation * Math.PI) / 2
  return { x: x * Math.cos(a) + z * Math.sin(a), z: -x * Math.sin(a) + z * Math.cos(a) }
}
// Position along a path in [0, 1]. Band Mk2 paths follow the 2- and 3-tick simulation steps.
export function segment(tick: number, fraction: number, fast: boolean) {
  const r = tick % 5
  if (!fast) return Math.min(1, (r + fraction) / 5)
  return Math.min(1, r < 2 ? (r + fraction) / 2 : (r - 2 + fraction) / 3)
}
function track(b: Building, t: number): Point {
  let x = 0,
    z = 4 * t - 2
  if (b.kind === 'curve' || b.kind === 'curve_mk2') {
    x = (b.left ? -1 : 1) * 2 * t * t
    z = -2 * (1 - t) * (1 - t)
  }
  const a = (b.rotation * Math.PI) / 2
  return {
    x: 4 * b.x + 2 + x * Math.cos(a) + z * Math.sin(a),
    z: 4 * b.z + 2 + z * Math.cos(a) - x * Math.sin(a),
  }
}
// Point at a distance from the centre of cell (x, z) in a direction.
function at(x: number, z: number, direction: number, distance: number): Point {
  const [dx, dz] = directions[direction]
  return { x: 4 * x + 2 + dx * distance, z: 4 * z + 2 + dz * distance }
}
function samples(path: (t: number) => Point) {
  return Array.from({ length: 5 }, (_, i) => path(i / 4))
}
function junction(b: Building) {
  return b.kind === 'splitter' || b.kind === 'merger'
}
function portKey(x: number, z: number, direction: number) {
  return `${x},${z},${direction}`
}
export class AnimatedFactory {
  private goods = new Map<Item, Pool>()
  private lamps: Record<Signal, Pool>
  private arm: Pool
  private paths: Path[] = []
  private owner: Factory | null = null
  private updated = -1
  private revision = -1
  private signals: { b: Building; sig: Signal }[] = []
  private signalOwner: Factory | null = null
  private signalKey = ''
  private readonly tankLevel: Pool
  private readonly valveOpen: Pool
  private readonly valveClosed: Pool
  private readonly bankCharge: Pool
  // D-98: lit plate of the displays in lab models, one metre square; the fluid behind a tank window glows less.
  private readonly plate: Pool
  private readonly fluidPlate: Pool
  private readonly glyphs: Record<SignalSymbol, Pool>
  // 0.9.7-B: pooled moving parts, one pool per part; they stay in their rest pose unless the building works.
  private readonly housing: Pool
  private readonly drill: Pool
  private readonly glow: Pool
  private readonly ram: Pool
  private readonly flywheel: Pool
  private readonly stirrer: Pool
  private readonly beam: Pool
  private readonly bridge: Pool
  private readonly gripper: Pool
  private readonly gantry: Pool
  private motors: Building[] = []
  private working = new Set<Building>()
  // Kinds without a status lamp whose lab models move: stores and depots that hold goods.
  private busy = new Set<Building>()
  private vessels: Building[] = []
  private banks: Building[] = []
  private bankCapacity = bankSpec.capacity
  private spentStores: Building[] = []
  private railSignals: Building[] = []
  private red = new Set<number>()
  private readonly signalRed: Pool
  private readonly signalGreen: Pool
  private hubs: Building[] = []
  visible = 0
  // D-79 B: 0 by day, 1 at midnight; working machines cast a warm work light on the ground at night.
  night = 0
  private readonly workLights = new Map<number, Pool>()
  private readonly pilotLights = new Set<number>()
  private readonly workLight: StandardMaterial
  private readonly smoke: PilotSmoke | null
  // 0.9.7-B: status symbols drawn in the last frame, for the e2e checks.
  symbolCount = 0
  // D-81 E: work lights drawn in the last frame, for the day and night measurement.
  get workLightCount() {
    let n = this.pilotLights.size
    for (const p of this.workLights.values()) if (p.mesh.isVisible) n += p.mesh.thinInstanceCount
    return n
  }
  constructor(
    private readonly s: Scene,
    private readonly style: ModelStyle = 'concept',
    pilot = false,
  ) {
    this.smoke = pilot ? new PilotSmoke(s) : null
    // The light texture is drawn with the first night light (lightPool), so a scene without a canvas never needs one.
    this.workLight = material(s, 'Arbeitslicht', '#000000')
    this.workLight.disableLighting = true
    // The emissive colour adds to the texture, so it stays black.
    this.workLight.emissiveColor = Color3.Black()
    this.workLight.alphaMode = Constants.ALPHA_ADD
    // Fog would add its own colour on top of the light.
    this.workLight.fogEnabled = false
    this.workLight.backFaceCulling = false
    this.workLight.disableDepthWrite = true
    this.workLight.zOffset = -2
    for (const k of items) {
      const size = k.endsWith('ore') ? 0.35 : k === 'bauxite' ? 0.25 : rocks[k]?.[0],
        m = pilot && size ? oreLump(s, k, size) : shape(k, s)
      m.material = material(s, k, palette[k])
      this.goods.set(k, new Pool(m))
    }
    const lamp = (n: string, c: string) => {
      const m = CreateCylinder(n, { height: 0.18, diameter: 0.32, tessellation: 8 }, s)
      m.material = material(s, n, c, true)
      return new Pool(m)
    }
    this.lamps = {
      work: lamp('Betriebsleuchte', signalColor.work),
      warn: lamp('Warnleuchte', signalColor.warn),
      error: lamp('Störungsleuchte', signalColor.error),
      idle: lamp('Ruheleuchte', signalColor.idle),
    }
    const arm = CreateBox('Antrieb', { width: 0.96, height: 0.18, depth: 0.23 }, s)
    arm.material = material(s, 'Antriebslack', '#e5b34d')
    this.arm = new Pool(arm)
    const indicator = (label: string, width: number, height: number, depth: number, colour: string) => {
      const mesh = CreateBox(label, { width, height, depth }, s)
      mesh.material = material(s, label, colour, true)
      return new Pool(mesh)
    }
    this.tankLevel = indicator('Tankfüllstand', 0.18, 2.2, 0.09, '#61d8e1')
    this.valveOpen = indicator('Ventil offen', 0.2, 0.13, 1.05, '#4bd9bd')
    this.valveClosed = indicator('Ventil geschlossen', 0.2, 0.13, 1.05, '#ff6755')
    this.bankCharge = indicator('Ladeanzeige', 0.14, 0.09, 0.02, '#53CFD0')
    this.plate = indicator('Labor-Anzeige', 1, 1, 0.02, '#53CFD0')
    this.fluidPlate = indicator('Labor-Füllstand', 1, 1, 0.02, '#24708C')
    this.signalRed = indicator('Signal Halt', 0.24, 0.24, 0.04, '#ff5a4a')
    this.signalGreen = indicator('Signal Fahrt', 0.24, 0.24, 0.04, '#5ee08a')
    // Symbols and parts are concept-only; their colours follow the lamp they belong to.
    const piece = (name: string, mesh: Mesh, colour: string, glow = false) => {
      mesh.name = name
      mesh.material = material(s, name, colour, glow)
      mesh.isPickable = false
      return new Pool(mesh)
    }
    const bar = (angle: number) => {
      const b = CreateBox('Symbolbalken', { width: 0.4, height: 0.07, depth: 0.07 }, s)
      b.rotation.z = angle
      return b
    }
    const prism = CreateCylinder('Symbol Warnung', { height: 0.06, diameter: 0.36, tessellation: 3 }, s)
    prism.rotation.x = Math.PI / 2
    this.glyphs = {
      dot: piece('Symbol Betrieb', CreateIcoSphere('Symbol Betrieb', { subdivisions: 1, radius: 0.1 }, s), signalColor.work, true),
      triangle: piece('Symbol Warnung', prism, signalColor.warn, true),
      cross: piece('Symbol Störung', Mesh.MergeMeshes([bar(Math.PI / 4), bar(-Math.PI / 4)], true, true, undefined, false, true)!, signalColor.error, true),
      dash: piece('Symbol Ruhe', CreateBox('Symbol Ruhe', { width: 0.36, height: 0.07, depth: 0.07 }, s), signalColor.idle, true),
    }
    this.housing = piece('Getriebegehäuse', CreateBox('Getriebegehäuse', { width: 2.3, height: 0.6, depth: 2.2 }, s), '#D88A2D')
    const shaft = (w: number, d: number) => CreateBox('Bohrgestänge', { width: w, height: 2.6, depth: d }, s)
    this.drill = piece('Bohrgestänge', Mesh.MergeMeshes([shaft(0.5, 0.12), shaft(0.12, 0.5)], true, true, undefined, false, true)!, '#849398')
    this.glow = piece('Schmelzglut', CreateBox('Schmelzglut', { width: 0.8, height: 0.6, depth: 0.02 }, s), '#FF9B42', true)
    this.ram = piece('Pressstempel', CreateBox('Pressstempel', { width: 0.8, height: 0.5, depth: 0.8 }, s), '#849398')
    const disc = CreateCylinder('Schwungrad', { diameter: 1.8, height: 0.5, tessellation: 16 }, s),
      spokes = [CreateBox('Speiche', { width: 1.7, height: 0.6, depth: 0.14 }, s), CreateBox('Speiche', { width: 0.14, height: 0.6, depth: 1.7 }, s)]
    this.flywheel = piece('Schwungrad', Mesh.MergeMeshes([disc, ...spokes], true, true, undefined, false, true)!, '#849398')
    const blade = (w: number, d: number) => CreateBox('Rührwerk', { width: w, height: 0.1, depth: d }, s)
    this.stirrer = piece(
      'Rührwerk',
      Mesh.MergeMeshes([blade(0.9, 0.12), blade(0.12, 0.9), CreateCylinder('Rührwerk', { diameter: 0.3, height: 0.24, tessellation: 12 }, s)], true, true, undefined, false, true)!,
      '#849398',
    )
    this.beam = piece('Schwengel', CreateBox('Schwengel', { width: 3.0, height: 0.22, depth: 0.28 }, s), '#D88A2D')
    this.bridge = piece('Räumerbrücke', CreateBox('Räumerbrücke', { width: 2.3, height: 0.11, depth: 0.15 }, s), '#849398')
    this.gripper = piece('Greifer', Mesh.MergeMeshes([
      CreateBox('Greifer', { width: 0.42, height: 0.5, depth: 0.42 }, s),
      ...[-0.14, 0.14].map((x) => { const f = CreateBox('Greiferfinger', { width: 0.08, height: 0.3, depth: 0.2 }, s); f.position.set(x, -0.38, 0); return f }),
    ], true, true, undefined, false, true)!, '#D88A2D')
    this.gantry = piece('Portalbrücke', CreateBox('Portalbrücke', { width: 6.0, height: 0.3, depth: 0.35 }, s), '#849398')
  }
  private ensureWorkLight() {
    if (!this.workLight.emissiveTexture) {
      // Added light that fades from a warm centre to nothing at the rim (black adds nothing).
      const glow = new DynamicTexture('Arbeitslicht', { width: 128, height: 128 }, this.s, false),
        ctx = glow.getContext() as CanvasRenderingContext2D,
        fade = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
      fade.addColorStop(0, '#FFC46E')
      fade.addColorStop(0.62, '#D89A52')
      fade.addColorStop(1, '#000000')
      ctx.fillStyle = fade
      ctx.fillRect(0, 0, 128, 128)
      glow.update(false)
      this.workLight.emissiveTexture = glow
    }
  }
  // One flat disc per footprint size, reaching 4 m past the footprint (the bright core lies under the base plate).
  private lightPool(size: number) {
    let pool = this.workLights.get(size)
    if (!pool) {
      this.ensureWorkLight()
      const disc = CreateDisc('Arbeitslicht', { radius: size * 2 + 4, tessellation: 32 }, this.s)
      disc.rotation.x = Math.PI / 2
      disc.bakeCurrentTransformIntoVertices()
      disc.material = this.workLight
      this.workLights.set(size, (pool = new Pool(disc)))
    }
    return pool
  }
  private shown?: readonly Building[]
  // Height a building stands on: its storey above the ground of its footprint (0 on the flat maps).
  private readonly bases = new WeakMap<Building, number>()
  private base(w: Factory, b: Building) {
    let y = this.bases.get(b)
    if (y === undefined) {
      const half = catalog[b.kind].size * 2
      y = (b.storey ?? 0) * 4 + ground(w.spec, b.x * 4 + half, b.z * 4 + half)
      this.bases.set(b, y)
    }
    return y
  }
  private updatePaths(w: Factory, interval: number, view?: FactoryView) {
    this.paths = []
    this.owner = w
    this.updated = interval
    this.revision = w.revision
    const receiving = new Set<number>(),
      sent = new Set<string>()
    const base = (b: Building) => this.base(w, b)
    for (const { from, to, direction, item, x, z } of w.handoffs) {
      if (!w.buildings.has(from.id) || !w.buildings.has(to.id)) continue
      if (view && (!view.has(from.id) || !view.has(to.id))) continue
      receiving.add(to.id)
      sent.add(portKey(x, z, direction))
      const next = nextCell(w.spec, x, z, direction)
      const exit = samples((t) =>
        from.slots.length === 2
          ? track(from, 0.75 + t * 0.25)
          : at(x, z, direction, junction(from) ? 2 * t : 1.55 + 0.45 * t),
      )
      const entry = samples((t) =>
        to.slots.length === 2
          ? track(to, t * 0.25)
          : at(
              next.x,
              next.z,
              (next.dir + 2) % 4,
              2 - (junction(to) ? 2 : 0.78) * t,
            ),
      )
      const fast = fastBelt(from.kind) || fastBelt(to.kind)
      // A lift hands over on the storey of its partner; the goods follow the ground between the two.
      const up = Math.max(from.storey ?? 0, to.storey ?? 0) * 4,
        foot = (b: Building) => base(b) - (b.storey ?? 0) * 4
      this.paths.push({ item, points: [...exit, ...entry.slice(1)], fast, lift: up + foot(from), rise: foot(to) - foot(from) })
    }
    for (const b of view?.buildings ?? w.sorted()) {
      b.slots.forEach((item, slot) => {
        // D-80 B: goods in a lift shaft show through its open flanks: the first slot low, the second high on the way.
        if (b.kind === 'lift') {
          if (!item) return
          const s = liftStoreys(b)
          this.paths.push({ item, points: [{ x: 4 * b.x + 2, z: 4 * b.z + 2 }], fast: false, lift: base(b) + 4 * (s.in + (s.out - s.in) * (slot ? 0.7 : 0.3)) })
          return
        }
        if (!item || (slot === 0 && receiving.has(b.id))) return
        const points =
          slot === 1 && w.advanced.has(b.id)
            ? samples((t) => track(b, 0.25 + 0.5 * t))
            : [track(b, junction(b) ? 0.5 : slot === 0 ? 0.25 : 0.75)]
        this.paths.push({ item, points, fast: fastBelt(b.kind), lift: base(b) })
      })
      if (b.slots.length) continue
      for (const port of outPorts(b)) {
        // A port that sent this interval already draws the moving item.
        if (sent.has(portKey(port.x, port.z, port.dir))) continue
        // A buffer with one queued item that is being received is not drawn.
        if (b.queue?.length === 1 && receiving.has(b.id)) continue
        const item = w.portItem(b, port)
        if (item)
          this.paths.push({ item, points: [at(port.x, port.z, port.dir, 1.55)], fast: false, lift: base(b) })
      }
    }
  }
  // Displays of a lab model; its plates face the left side of the building.
  private showStock(b: Building, show: LabShow[], stock: number[]) {
    const half = catalog[b.kind].size * 2
    for (const s of show) {
      const lit = litPlate(s, stock[s.of])
      if (!lit) continue
      const o = spin(lit.x, lit.z, b.rotation)
      ;(s.grow === 'y' ? this.fluidPlate : this.plate).put(b.x * 4 + half + o.x, lit.y, b.z * 4 + half + o.z, ((b.rotation + 1 + (s.turn ?? 0)) * Math.PI) / 2, lit.h, lit.w)
    }
  }
  draw(w: Factory, cam: FreeCamera, fraction: number, view?: FactoryView) {
    const buildings = view?.buildings ?? w.sorted()
    const changed = this.shown !== buildings
    this.shown = buildings
    // Extra Mk2 transfer phase at tick % 5 = 2 changes the paths too.
    const interval = Math.floor(w.tick / 5) * 2 + (w.tick % 5 >= 2 ? 1 : 0)
    if (changed || this.owner !== w || this.updated !== interval || this.revision !== w.revision)
      this.updatePaths(w, interval, view)
    const slow = segment(w.tick, fraction, false),
      quick = segment(w.tick, fraction, true)
    this.visible = 0
    lift = 0
    const planes = view?.frustumPlanes ?? cam.getScene().frustumPlanes
    const forward = cam.getForwardRay().direction,
      p = cam.position,
      scene = cam.getScene(),
      spot = new Vector3()
    for (const { item, points, fast, lift: up, rise = 0 } of this.paths) {
      const t = fast ? quick : slow,
        progress = t * (points.length - 1),
        index = Math.floor(progress),
        a = points[index],
        b = points[index + 1] ?? a,
        blend = progress - index,
        // Cells next to each other lie far apart on the map when a seam runs between them (D-115).
        { x, z } = Math.abs(b.x - a.x) + Math.abs(b.z - a.z) > 8 ? placeBetween(this.owner!.spec, a, b, blend) : { x: a.x + (b.x - a.x) * blend, z: a.z + (b.z - a.z) * blend },
        rock = rocks[item],
        y = (item.endsWith('ore') ? 1.02 : rock ? beltTop + 0.03 + rock[0] : 0.86) + up + rise * t,
        seen = bendPoint(scene, spot.set(x, y, z)),
        dx = seen.x - p.x,
        dy = seen.y - p.y,
        dz = seen.z - p.z,
        depth = dx * forward.x + dy * forward.y + dz * forward.z
      if (depth < -0.5 || depth > cam.maxZ) continue
      if (planes?.some((pl) => pl.normal.x * seen.x + pl.normal.y * seen.y + pl.normal.z * seen.z + pl.d < -0.45))
        continue
      this.visible++
      this.goods.get(item)!.put(x, y, z)
    }
    // status() is not free: the lamp classes are recomputed once per tick or rebuild, not per frame.
    const key = w.tick + ':' + w.revision
    if (changed || this.signalOwner !== w || this.signalKey !== key) {
      this.signalOwner = w
      this.signalKey = key
      this.signals = buildings.flatMap((b) => {
        const sig = signal(w, b)
        return sig ? [{ b, sig }] : []
      })
      this.motors = buildings.filter((b) => motorKinds.has(b.kind))
      this.working = new Set(this.signals.filter((s) => s.sig === 'work').map((s) => s.b))
      this.busy = new Set(
        view?.labKinds.size
          ? buildings.filter((b) => view.labKinds.get(b.kind)?.parts.length && !signal(w, b) && total(b.input) > 0)
          : [],
      )
      this.vessels = buildings.filter((b) => b.kind === 'tank' || b.kind === 'fuel_storage' || b.kind === 'valve')
      this.banks = buildings.filter((b) => b.kind === 'storage_bank')
      this.bankCapacity = w.energySpec.bank.capacity
      this.spentStores = buildings.filter((b) => b.kind === 'spent_fuel_store')
      this.railSignals = buildings.filter((b) => b.kind === 'rail_signal')
      this.red = this.railSignals.length ? redSignals(w) : new Set()
      this.hubs = buildings.filter((b) => b.kind === 'supply_hub')
    }
    this.pilotLights.clear()
    const chimneys: Chimney[] = []
    for (const { b, sig } of this.signals) {
      lift = this.base(w, b)
      const size = catalog[b.kind].size,
        cx = b.x * 4 + size * 2,
        cz = b.z * 4 + size * 2,
        pilot = view?.usesPilotMiner(b.id),
        kit = view?.pilotLamps.get(b.kind),
        concept = pilot ? pilotMinerLamp : kit ? { x: kit[0], y: kit[1], z: kit[2] } : this.style === 'concept' ? conceptLampSpot.get(b.kind) : undefined,
        spot = concept ?? lampSpot.get(b.kind)
      const lit = lampLit(sig, w.tick + fraction)
      if (spot)
        for (const side of concept ? [1] : [1, -1]) {
          const o = spin(side * spot.x, side * spot.z, b.rotation)
          if (lit) this.lamps[sig].put(cx + o.x, spot.y + 0.09 * roofLamp, cz + o.z, 0, roofLamp)
          // The shape code sits on top of the lamp column (0.54 m tall).
          if (concept) this.glyphs[signalSymbol(sig)].put(cx + o.x, spot.y + 0.74, cz + o.z)
        }
      // V0.2 machines keep their fixed world corner.
      else if (lit) this.lamps[sig].put(cx + 1.25, 1.05, cz + 1.25)
      if (sig === 'work' && this.smoke)
        for (const [x, y, z] of view?.pilotStacks.get(b.kind) ?? []) {
          const o = spin(x, z, b.rotation)
          chimneys.push({ x: cx + o.x, y: y + lift, z: cz + o.z })
        }
      if (sig === 'work' && this.night > 0.05) {
        // The lab's drilling tower stands on open ground as well, so its light follows the terrain too.
        if (pilot || (kit && b.kind === 'miner')) this.pilotLights.add(b.id)
        else this.lightPool(catalog[b.kind].size).put(cx, 0.05, cz)
      }
      if (sig === 'work' && b.job && !pilot && !kit)
        this.arm.put(
          cx,
          (this.style === 'concept' ? conceptArmHeight.get(b.kind) : undefined) ?? armHeight[b.kind] ?? 3.37,
          cz,
          cycleAngle(jobCycle(w, b, fraction), w.tick + fraction, 0.24),
        )
    }
    this.smoke?.update(chimneys, cam, w.tick + fraction, this.night)
    // 0.9.7-B: drive the moving parts from the tick, so a paused game is still; only working machines move.
    const time = w.tick + fraction
    for (const b of this.style === 'concept' ? this.motors : []) {
      if (view?.labKinds.has(b.kind)) continue
      lift = this.base(w, b)
      const working = this.working.has(b),
        kit = view?.pilotLamps.has(b.kind),
        cycle = working ? jobCycle(w, b, fraction) : null,
        half = catalog[b.kind].size * 2,
        cx = b.x * 4 + half,
        cz = b.z * 4 + half,
        angle = (b.rotation * Math.PI) / 2,
        at = (x: number, y: number, z: number, pool: Pool, turn = 0, height = 1, width = 1, roll = 0) => {
          const o = spin(x, z, b.rotation)
          pool.put(cx + o.x, y, cz + o.z, angle + turn, height, width, roll)
        }
      if (b.kind === 'miner') {
        const drillAngle = working ? cycleAngle(cycle, time, 0.6) : 0
        const vibration = working ? 0.03 * Math.sin(time * 0.6) : 0
        if (view?.usesPilotMiner(b.id)) view.animatePilotMiner(b.id, drillAngle, vibration)
        else {
          at(0, 2.25, 0, this.drill, drillAngle)
          at(0, 3.95 + vibration, 0, this.housing)
        }
      } else if (b.kind === 'smelter') {
        if (working && !kit) at(0, 1.3, 1.3, this.glow)
        else if (working) for (const g of pilotGlow.get(b.kind)!) at(g.x, g.y, g.z, this.glow, 0, g.h / 0.6, g.w / 0.8)
      } else if (b.kind === 'constructor') {
        // One stroke of 0.25 m per job cycle; without a job one per second (ten ticks).
        const stroke = working ? (0.25 * (1 - Math.cos(cycle ? 2 * Math.PI * cycle.progress : (2 * Math.PI * time) / 10))) / 2 : 0
        if (kit) at(0, 2.3 - 2 * stroke, 0.3, this.ram, 0, 1, 1.6)
        else at(0, 2.2 - stroke, 0.3, this.ram)
      } else if (b.kind === 'generator') {
        // The kit model hides its turbine wheel; the roof fan shows that it runs.
        if (kit) at(0, 3.18, w.foundations ? -0.1 : 0, this.stirrer, working ? time * 0.6 : 0)
        else at(0, 2.45, 0, this.flywheel, working ? time * 0.6 : 0)
      } else if (b.kind === 'water_treatment') {
        // One turn every 20 s while the plant works.
        for (const x of clarifiers) at(x, 1.6, 0, this.bridge, working ? (time * Math.PI) / 100 : 0)
      } else if (b.kind === 'oil_pump') {
        // The beam is always drawn; it rocks once every two seconds while the pump works.
        at(pumpBeam.x, pumpBeam.y, pumpBeam.z, this.beam, 0, 1, 1, working ? 0.22 * Math.sin((2 * Math.PI * time) / 20) : 0)
      } else if (gripperPaths.has(b.kind)) {
        // D-79 A: the gripper rests over its first pad unless a job runs.
        const path = gripperPaths.get(b.kind)!,
          [x, y, z] = gripperAt(path, cycle?.progress ?? 0)
        at(x!, y!, z!, this.gripper)
        if (path.bridge) at(0, path.bridge, z!, this.gantry)
      } else if (b.kind === 'coal_generator') {
        at(coalFan.x, coalFan.y, coalFan.z, this.stirrer, working ? time * 0.6 : 0)
      } else {
        if (working) for (const g of (kit && pilotGlow.get(b.kind)) || furnaceGlow.get(b.kind) || []) at(g.x, g.y, g.z, this.glow, g.turn ?? 0, g.h / 0.6, g.w / 0.8)
        for (const p of stirrers.get(b.kind) ?? []) at(p.x, p.y, p.z, this.stirrer, working ? cycleAngle(cycle, time, 0.6) : 0)
      }
    }
    // D-98: the lab models bring their own moving parts; the number of the building keeps neighbours out of step.
    for (const b of view?.labKinds.size ? this.shown ?? [] : [])
      if (view!.labKinds.get(b.kind)?.parts.length) {
        const working = this.working.has(b) || this.busy.has(b)
        view!.animateLab(b, cam.position, time, working, jobCycle(w, b, working ? fraction : 0)?.progress ?? null)
      }
    // The pilot scene keeps the ground readable at dusk; its machines carry their own lamps.
    this.workLight.alpha = (view?.pilotLamps.size ? 0.22 : 0.7) * this.night
    if (this.pilotLights.size) this.ensureWorkLight()
    view?.syncPilotLights(this.pilotLights, this.workLight)
    for (const p of this.workLights.values()) p.flush()
    this.symbolCount = Object.values(this.glyphs).reduce((n, p) => n + p.count, 0)
    for (const p of [...Object.values(this.lamps), ...Object.values(this.glyphs), this.housing, this.drill, this.glow, this.ram, this.flywheel, this.stirrer, this.beam, this.bridge, this.gripper, this.gantry]) p.flush()
    const labShow = (b: Building) => view?.labKinds.get(b.kind)?.show
    for (const b of this.vessels) {
      lift = this.base(w, b)
      const x = b.x * 4 + 2, z = b.z * 4 + 2
      const angle = b.rotation * Math.PI / 2
      if (b.kind === 'valve') {
        const indicator = b.open ? this.valveOpen : this.valveClosed
        indicator.put(x, labShow(b)?.[0].at[1] ?? 1.8, z, angle + (b.open ? 0 : Math.PI / 2))
      } else {
        const fill = Object.values(b.fluid ?? {}).reduce((sum, ml) => sum + ml, 0) / fluidLimits.tank
        const offset = spin(1.46, 0.91, b.rotation),
          show = labShow(b)
        if (show) this.showStock(b, show, [fill])
        else if (fill) this.tankLevel.put(x + offset.x, 0.87 + fill * 1.1, z + offset.z, angle, fill)
      }
    }
    // Charge panel: the lit segments follow the charge of each bank, turned with it.
    for (const b of this.banks) {
      lift = this.base(w, b)
      const cx = b.x * 4 + 4,
        cz = b.z * 4 + 4,
        angle = (b.rotation * Math.PI) / 2,
        show = labShow(b)
      if (show) this.showStock(b, show, [(b.charge ?? 0) / this.bankCapacity])
      else for (const o of segmentSpots(b.charge ?? 0, b.rotation, this.bankCapacity)) this.bankCharge.put(cx + o.x, bankSegmentY, cz + o.z, angle)
    }
    // D-80 C: one lit lamp per block signal, in front of its dark head (rail pieces are not turned).
    for (const b of this.railSignals) {
      lift = this.base(w, b)
      const red = this.red.has(b.id),
        lamp = red ? this.signalRed : this.signalGreen,
        [x, y, z] = labShow(b)?.[red ? 0 : 1].at ?? [1.6, red ? 3.65 : 3.2, 1.39]
      lamp.put(b.x * 4 + 2 + x, y, b.z * 4 + 2 + z, 0)
    }
    for (const b of this.spentStores) {
      lift = this.base(w, b)
      const show = labShow(b)
      if (show) {
        this.showStock(b, show, [(b.input.spent_fuel ?? 0) / spentStoreLimit])
        continue
      }
      const count = Math.ceil(((b.input.spent_fuel ?? 0) * 4) / spentStoreLimit)
      for (let i = 0; i < count; i++) {
        const o = spin(-0.45 + i * 0.3, 3.08, b.rotation)
        // Above the lintel of the middle door (0.9.12-E raised the doors to 2.0 m).
        this.bankCharge.put(b.x * 4 + 4 + o.x, 2.64, b.z * 4 + 4 + o.z, b.rotation * Math.PI / 2)
      }
    }
    for (const b of this.hubs) {
      lift = this.base(w, b)
      const fills = [
        (b.input.food ?? 0) / settlementSpec.stock.item,
        (b.fluid?.potable_water ?? 0) / settlementSpec.stock.potable_water,
        (b.input.consumer_goods ?? 0) / settlementSpec.stock.item,
      ]
      const show = labShow(b)
      if (show) {
        this.showStock(b, show, fills)
        continue
      }
      for (const [index, fill] of fills.entries()) {
        for (let i = 0; i < Math.ceil(fill * 4); i++) {
          const o = spin((index - 1) * 2.05 - 0.48 + i * 0.32, 3.35, b.rotation)
          this.bankCharge.put(b.x * 4 + 6 + o.x, 1.64, b.z * 4 + 6 + o.z, b.rotation * Math.PI / 2)
        }
      }
    }
    this.valveOpen.flush()
    this.valveClosed.flush()
    this.tankLevel.flush()
    this.plate.flush()
    this.fluidPlate.flush()
    this.bankCharge.flush()
    this.signalRed.flush()
    this.signalGreen.flush()
    this.arm.flush()
    lift = 0
    for (const p of this.goods.values()) p.flush()
  }
}
