import type { Ray } from '@babylonjs/core/Culling/ray'
import type { Scene } from '@babylonjs/core/scene'
import type { Camera } from '@babylonjs/core/Cameras/camera'
import { RegionView } from './region-view'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { LinesMesh } from '@babylonjs/core/Meshes/linesMesh'
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import type { Material } from '@babylonjs/core/Materials/material'
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import { bendLine } from './bend'
import { CreateLines, CreateLineSystem } from '@babylonjs/core/Meshes/Builders/linesBuilder'
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder'
import '@babylonjs/core/Meshes/instancedMesh'
import { Matrix } from '@babylonjs/core/Maths/math.vector'
import { Mesh, CreateBox, CreateCylinder, Color3, Vector3, material } from './landscape'
import type { Landscape } from './landscape'
import { catalog, kinds, type Kind } from '../data/catalog'
import { fluidPortsOf, type Fluid } from '../data/fluids'
import {
  acceptsSide,
  directions,
  fastBelt,
  lineKinds,
  outPorts,
  outputs,
  type Building,
  type Placement,
  type World,
} from '../simulation/world'
import { truckPose } from '../simulation/truck-pose'
// V0.10 C03: Bauhöhe und Fahrzeughöhe kommen aus der Bodenkollision der geladenen Welt.
import { nextCell, placeBetween, planetCell, seamGap } from '../core/planet-ground'
import { ground } from '../core/terrain-access'
import { Connections } from './connections'
import { SupplyStation, WorkshopDecor } from './workshop'
import { portMarkers } from './ports'
import { conceptMaterials, conceptModel, type ConceptKit, type ModelStyle } from './concept'
import { boxFaceUV, cylinderFaceUV } from './pbr'
import { minerFarRig } from './pilot-decor'
import { pilotMaterials, type V } from './pilot-kit'
import { pilotKinds, pilotRig } from './pilot-models'
import { vehicleRig } from './pilot-transport'
import { labModels, labVehicles, loadLabModel, runOn, type LabAxis, type LabModel, type LabRun } from './lab-models'
import { loadPilotMiner, pilotWorkLight, type PilotMinerModel, type PilotMinerStatus } from './pilot-miner'
// One-cell fluid infrastructure retains its functional models (D-40).
const fluidModels = ['pipe', 'pipe_curve', 'pipe_tee', 'valve', 'tank', 'fuel_storage', 'water_pump', 'oil_pump']
// Curves and fluid bends come in a left and a right variant.
const bends = (kind: Kind) => kind === 'curve' || kind === 'curve_mk2' || kind === 'pipe_curve' || kind === 'lift'
// D-50: rail tiles take a rail axis (z, x or both) from their rail neighbours; the axis is part of the template name.
const railKinds: string[] = ['rail_track', 'rail_crossing', 'rail_signal']
// What goes on into each other over a seam
const family = (kind: Kind) => (fastBelt(kind) || kind === 'belt' ? 'belt' : railKinds.includes(kind) ? 'rail' : kind)
const railLinks: string[] = ['rail_track', 'rail_crossing', 'rail_signal', 'rail_station']
// [left, variant] per template of a kind: bends come in two hands, rail tiles in three axes.
const variants = (kind: Kind): [boolean, string][] =>
  kind === 'generator' ? [[false, ''], [false, 'Bio']] :
  kind === 'power_pole' ? [[false, ''], [false, 'Grid']] :
  bends(kind) ? [[false, ''], [true, '']] : railKinds.includes(kind) ? [[false, ''], [false, 'X'], [false, 'C']] : [[false, '']]
// D-50: a wagon is 3.6 m long, so the next car trails 0.9 cells (4 m each) behind it.
const wagonSpacing = 0.9
// V0.7 (B2): the four charge segments on a storage bank's front, from the model centre; animated.ts lights them.
export const bankSegmentX = [-0.85, -0.65, -0.45, -0.25]
export const bankSegmentY = 1.75
// Lit segments sit just in front of the dark ones (z 2.14).
export const bankSegmentZ = 2.18
function fluidMarkers(kind: Kind, left: boolean) {
  const c = (catalog[kind].size - 1) / 2
  return fluidPortsOf(kind, left).map(({ u, v, side, io }) => {
    const [dx, dz] = directions[side]
    return { x: (u - c) * 4 + dx * 1.95, z: (v - c) * 4 + dz * 1.95, side, io }
  })
}
function layPipe(mesh: Mesh, side: number) {
  if (side % 2 === 0) mesh.rotation.x = Math.PI / 2
  else mesh.rotation.z = Math.PI / 2
}
const puddleColour: Partial<Record<Fluid, string>> = {
  crude_oil: '#17130f',
  heavy_oil: '#2b1d12',
  light_oil: '#8a6a2a',
  fuel: '#b07a1f',
  residue: '#4a3b2a',
  acid: '#b8c43a',
}
// Walkable frames: aiming past their posts means the floor behind.
const frames = new Set<Kind>(['deck', 'stairs', 'wall'])

export class FactoryView {
  private readonly regions = new RegionView()
  get frustumPlanes() {
    return this.regions.planes
  }
  private shown: Building[] = []
  // 0.9.8-C (D-73): hides decks and storey 1 in the overview; hidden buildings leave the shown list (and their parts).
  upperHidden = false
  private upperShownAs = false
  get buildings(): readonly Building[] {
    return this.shown
  }
  has(id: number) {
    return this.units.has(id)
  }
  private templates = new Map<string, Mesh>()
  private units = new Map<number, { mesh: AbstractMesh; building: Building; key: string; moving?: ReturnType<PilotMinerModel['movingParts']>; lab?: ReturnType<LabModel['place']>; run?: LabRun; jobs?: boolean }>()
  private pilotMiner: PilotMinerModel | null = null
  // Design pilot: status lamp foot per kind drawn with a kit model; empty outside the pilot.
  readonly pilotLamps = new Map<Kind, V | null>()
  readonly pilotStacks = new Map<Kind, V[]>()
  private readonly pilotLights = new Map<number, Mesh>()
  pilotMinerStatus: PilotMinerStatus = 'disabled'
  // D-98: kinds whose lab model is loaded; their GLB holds all parts, so animated.ts draws none of its own.
  readonly labKinds = new Map<Kind, LabModel>()
  usesPilotMiner(id: number) {
    return this.pilotMiner !== null && Boolean(this.units.get(id)?.moving)
  }
  animatePilotMiner(id: number, angle: number, vibration: number) {
    const moving = this.units.get(id)?.moving
    if (moving) this.pilotMiner?.animate(moving, angle, vibration)
  }
  // Parts further away than the near model are not drawn.
  // progress of the job, null without one; a machine that is cut off in the middle of a job waits there.
  // Stores and the like never have a job: they come to rest wherever their parts are.
  animateLab(b: Building, eye: Vector3, time: number, working: boolean, progress: number | null) {
    const unit = this.units.get(b.id),
      model = this.labKinds.get(b.kind)
    if (!unit?.lab || !model || Vector3.DistanceSquared(unit.mesh.position, eye) > (model.reach + 10) ** 2) return
    unit.run = runOn(unit.run, time, working, b.id * 7)
    if (progress !== null) unit.jobs = true
    model.animate(unit.lab, unit.run.clock, progress ?? (working || !unit.jobs ? null : 0))
  }
  syncPilotLights(ids: ReadonlySet<number>, material: Material) {
    for (const [id, mesh] of this.pilotLights) mesh.setEnabled(ids.has(id))
    for (const id of ids) {
      if (this.pilotLights.has(id)) continue
      const body = this.units.get(id)?.mesh
      if (body && this.owner)
        this.pilotLights.set(id, pilotWorkLight(this.scene, this.owner.spec, body.position.x, body.position.z, material))
    }
  }
  private connections: Connections
  private readonly decor: WorkshopDecor
  private readonly station: SupplyStation | null
  private seams: AbstractMesh[] = []
  private powerLines: LinesMesh | null = null
  private lineKey = ''
  private revision = -1
  private owner: World | null = null
  // 0.9.6-C: one ghost per previewed cell, reused by index; arrows and X markers are in world space.
  private ghosts: Mesh[] = []
  private ghostKinds: string[] = []
  private arrows: Mesh[] = []
  private crosses: Mesh[] = []
  private arrowShape: Mesh
  private crossShape: Mesh
  private previewKey = ''
  private ring
  private area
  private removalOutline
  private removalOutlines: LinesMesh[] = []
  private removalColor = Color3.FromHexString('#ffbd69')
  private blockedColor = Color3.FromHexString('#ff7366')
  private green
  private red
  private flange
  private puddles: Mesh[] = []
  private puddleMaterials = new Map<Fluid, StandardMaterial>()
  // D-49: one truck model named 'LKW', shown as one instance per vehicle and posed from the simulation.
  private labVehiclesAsked = false
  private labVehicleModels: LabModel[] = []
  // Wheels of the lab vehicles with the way they have rolled, by the mesh of the vehicle.
  private wheels = new WeakMap<AbstractMesh, { model: LabModel; placed: ReturnType<LabModel['place']>; way: number }>()
  private truck: Mesh
  private truckEmpty: Mesh
  private trucks = new Map<number, AbstractMesh>()
  // 0.9.9-A (D-74): drawn load state per vehicle; a change re-clones the vehicle's meshes.
  private drawnLoaded = new Map<number, boolean>()
  private truckOwner: World | null = null
  // D-50: one locomotive and one wagon model, instanced per train; the cars are posed behind one another.
  private locomotive: Mesh
  private wagon: Mesh
  private wagonEmpty: Mesh
  private trains = new Map<number, AbstractMesh[]>()
  // 0.9.7-A (D-72): class name of the concept kit material, shown in the body data for the e2e checks.
  readonly kit: string
  // 0.9.7-B: templates drawn with a concept model, for the e2e checks (body data).
  readonly conceptTemplates: string[] = []
  constructor(
    readonly scene: Scene,
    readonly land: Landscape,
    style: ModelStyle = 'concept',
    pilot = false,
    private readonly lab = false,
  ) {
    this.connections = new Connections(scene, pilot, lab && pilot && style === 'concept' && land.quality === 'pbr')
    const kit = pilot && style === 'concept' && land.quality === 'pbr'
    this.decor = new WorkshopDecor(scene, kit, lab)
    this.station = lab && kit ? new SupplyStation(scene, land) : null
    this.flange = material(scene, 'Fluidanschluss', '#3aa0c8')
    const steel = material(scene, 'Chassis', '#34474a'),
      ochre = material(scene, 'Schutzlack', '#e1a044'),
      // The stronger sun of the pilot valley would burn the pale markings out.
      light = material(scene, 'Kantenschutz', pilot ? '#a2967a' : '#d9ceaa'),
      hot = material(scene, 'Ofen', '#ff8441', true),
      rubber = material(scene, 'Gurt', '#273239'),
      teal = material(scene, 'Gehäuse', '#437476'),
      brick = material(scene, 'Ziegel', '#9c3d2b'),
      rail = material(scene, 'Schiene Mk2', '#3d8ea8'),
      cleanroom = material(scene, 'Reinraum', '#cfd8da'),
      glass = material(scene, 'Sichtfenster', '#3f6f80'),
      concrete = material(scene, 'Beton', '#8a9294'),
      gravel = material(scene, 'Schotter', '#6f6a60'),
      wood = material(scene, 'Holzschwelle', '#6b4a2b'),
      railSteel = material(scene, 'Schienenstahl', '#a9b2b8'),
      warning = material(scene, 'Warnmarke', '#c8372d'),
      copper = material(scene, 'Kupfer', '#c8733f'),
      cell = material(scene, 'Batteriezelle', '#7fb08a')
    this.green = material(scene, 'Freigabe', '#53ffc6', true)
    this.red = material(scene, 'Gesperrt', '#ff6959', true)
    this.green.alpha = this.red.alpha = 0.48
    // 0.9.6-C: flat arrow pointing +z (rotation 0), and an upright X for invalid cells.
    const shaft = CreateBox('Pfeilschaft', { width: 0.22, height: 0.06, depth: 0.9 }, scene),
      head = CreateBox('Pfeilspitze', { width: 0.56, height: 0.06, depth: 0.56 }, scene),
      strokeA = CreateBox('Sperrstrich', { width: 0.28, height: 1.8, depth: 0.28 }, scene),
      strokeB = strokeA.clone('Sperrstrich')!
    shaft.position.z = 0.3
    head.position.z = 0.85
    head.rotation.y = Math.PI / 4
    strokeA.rotation.z = Math.PI / 4
    strokeB.rotation.z = -Math.PI / 4
    this.arrowShape = Mesh.MergeMeshes([shaft, head], true, true, undefined, false, true)!
    this.arrowShape.name = 'Vorschaupfeil'
    this.arrowShape.material = material(scene, 'Vorschaupfeil', '#e9fff8', true)
    this.crossShape = Mesh.MergeMeshes([strokeA, strokeB], true, true, undefined, false, true)!
    this.crossShape.name = 'Sperrkreuz'
    this.crossShape.material = material(scene, 'Sperrkreuz', '#ff4d3d', true)
    for (const m of [this.arrowShape, this.crossShape]) {
      m.isPickable = false
      m.setEnabled(false)
    }
    const concept = style === 'concept' ? conceptMaterials(scene, land.quality) : null
    this.kit = concept?.graphite.getClassName() ?? 'StandardMaterial'
    const pilotKit = pilot && concept && land.quality === 'pbr' ? pilotMaterials(scene) : null
    for (const kind of kinds)
      for (const [left, variant] of variants(kind)) {
        if (pilotKit && pilotKinds.includes(kind)) {
          const near = pilotRig(kind, left, variant)!,
            label = catalog[kind].label + (variant ? ' ' + variant : ''),
            mesh = near.build(scene, label, pilotKit)
          // The distant model drops small parts; halls keep theirs longer than belts.
          mesh.addLODLevel(26 + 10 * catalog[kind].size, pilotRig(kind, left, variant, true)!.build(scene, label + ' fern', pilotKit))
          this.templates.set(kind + (left ? 'L' : '') + variant, mesh)
          this.pilotLamps.set(kind, near.lampAt)
          this.pilotStacks.set(kind, near.stacks)
          this.conceptTemplates.push(kind + (variant ? '/' + variant : ''))
          continue
        }
        const parts: Mesh[] = []
        function box(
          w: number,
          h: number,
          d: number,
          x: number,
          y: number,
          z: number,
          m: Material,
          angle = 0,
        ) {
          const b = CreateBox(
            kind,
            { width: w, height: h, depth: d, ...(m instanceof PBRMaterial ? { faceUV: boxFaceUV(w, h, d) } : {}) },
            scene,
          )
          b.position.set(x, y, z)
          b.rotation.y = angle
          b.material = m
          parts.push(b)
          return b
        }
        function cyl(
          w: number,
          h: number,
          x: number,
          y: number,
          z: number,
          m: Material,
          top = w,
        ) {
          const b = CreateCylinder(
            kind,
            {
              diameterBottom: w,
              diameterTop: top,
              height: h,
              tessellation: 12,
              ...(m instanceof PBRMaterial ? { faceUV: cylinderFaceUV(w, h) } : {}),
            },
            scene,
          )
          b.position.set(x, y, z)
          b.material = m
          parts.push(b)
          return b
        }
        // D-69: a concept model replaces the classic body of its kind; ports and flanges are added as before.
        const kit: ConceptKit | null = concept && { box, cyl, m: concept }
        const classic = !(kit && conceptModel(kind, kit, left, variant))
        if (!classic) this.conceptTemplates.push(kind + (variant ? '/' + variant : ''))
        // 0.9.8-B (D-73): storey structure, the same in both styles. Deck floor top at 4 m on four posts; the stairs
        // rise 4 m toward local +z in sixteen 25 cm steps (0.9.12-E scale check, was eight 50 cm steps) with 1 m handrails;
        // the wall is a 4 m panel across the cell.
        if (kind === 'deck') {
          box(4, 0.2, 4, 0, 3.9, 0, steel)
          for (const x of [-1.8, 1.8]) for (const z of [-1.8, 1.8]) box(0.24, 3.8, 0.24, x, 1.9, z, ochre)
        }
        if (kind === 'stairs') {
          for (let i = 0; i < 16; i++) box(1.6, 0.1, 0.28, 0, 0.2 + i * 0.25, -1.86 + i * 0.25, steel)
          for (const x of [-0.86, 0.86]) {
            box(0.1, 0.3, 5.66, x, 2, 0, ochre).rotation.x = -Math.PI / 4
            box(0.06, 0.06, 5.66, x, 3, 0, ochre).rotation.x = -Math.PI / 4
            for (const z of [-1.4, 0, 1.4]) box(0.05, 1, 0.05, x, z + 2.5, z, ochre)
          }
        }
        if (kind === 'wall') box(4, 4, 0.3, 0, 2, 0, concrete)
        // 0.9.8-C: the lift is a closed shaft over both storeys with a belt stub at its entry and exit (C turns it
        // downward: entry on top at the back, exit below at the front). The riser climbs at the back of its cell.
        if (kind === 'lift') {
          // D-80 B: walls only toward the belt stubs; the two flanks are open behind steel bands, so the goods
          // inside the shaft (animated.ts) can be seen.
          for (const z of [-1.05, 1.05]) box(2.2, 7.8, 0.1, 0, 3.9, z, teal)
          for (const x of [-1.1, 1.1]) for (const y of [0.9, 2.9, 4.9, 6.9]) box(0.06, 0.08, 2.2, x, y, 0, ochre)
          for (const x of [-1.15, 1.15]) for (const z of [-1.15, 1.15]) box(0.18, 7.8, 0.18, x, 3.9, z, ochre)
          box(1.5, 0.35, 0.9, 0, (left ? 4 : 0) + 0.43, -1.55, rubber)
          box(1.5, 0.35, 0.9, 0, (left ? 0 : 4) + 0.43, 1.55, rubber)
        }
        if (kind === 'pipe_riser') {
          cyl(0.5, 4.8, 0, 2.4, -1.2, steel)
          for (const y of [0.6, 4.6]) {
            box(0.5, 0.5, 0.8, 0, y, -1.6, steel)
            box(0.8, 0.8, 0.12, 0, y, -1.94, ochre)
          }
        }
        const conveyor =
          kind === 'belt' || kind === 'curve' || kind === 'splitter' || kind === 'merger' || fastBelt(kind)
        if (conveyor && classic) {
          const sign = left ? -1 : 1,
            // Band Mk2: steel-blue side rails and a second cross stripe.
            edge = fastBelt(kind) ? rail : ochre
          if (kind === 'curve' || kind === 'curve_mk2') {
            box(1.46, 0.36, 2.1, 0, 0.42, -0.95, rubber)
            box(2.07, 0.36, 1.46, sign * 0.97, 0.42, 0, rubber)
            for (const d of [-1, 1]) {
              box(0.12, 0.18, 1.5, d * 0.77, 0.62, -1.23, edge)
              box(1.5, 0.18, 0.12, sign * 1.23, 0.62, d * 0.77, edge)
            }
          } else {
            box(1.55, 0.38, 4, 0, 0.42, 0, rubber)
            for (const x of [-0.84, 0.84]) {
              if (kind === 'merger')
                for (const z of [-1.4, 1.4]) box(0.13, 0.22, 1.2, x, 0.61, z, ochre)
              else box(0.13, 0.22, 4, x, 0.61, 0, edge)
            }
          }
          for (const z of [-1.4, -0.78]) box(1.35, 0.025, 0.1, 0, 0.625, z, steel)
          if (fastBelt(kind)) for (const z of [-0.2, 0.2]) box(1.35, 0.025, 0.1, 0, 0.625, z, rail)
          if (kind === 'splitter') {
            box(4, 0.35, 1.45, 0, 0.43, 0, rubber)
            box(1.7, 0.2, 1.65, 0, 0.53, 0, teal)
          }
          if (kind === 'merger') {
            box(4, 0.35, 1.45, 0, 0.43, 0, rubber)
            box(1.48, 0.07, 1.48, 0, 0.63, 0, teal)
            for (const z of [-0.78, 0.78])
              for (const x of [-1.38, 1.38]) box(1.18, 0.19, 0.13, x, 0.64, z, ochre)
          }
        } else if (fluidModels.includes(kind)) {
          for (const { x, z, side, io } of fluidMarkers(kind, left)) {
            const [dx, dz] = directions[side]
            layPipe(cyl(0.66, 2, x - dx * 0.95, 0.9, z - dz * 0.95, rail), side)
            layPipe(cyl(0.79, 0.17, x - dx * 0.39, 0.9, z - dz * 0.39, steel), side)
            layPipe(cyl(0.98, 0.19, x - dx * 0.045, 0.9, z - dz * 0.045, this.flange), side)
            if (classic && kind.startsWith('pipe')) {
              box(0.82, 0.38, 0.54, x - dx * 0.73, 0.37, z - dz * 0.73, steel, Math.PI / 2 * (side % 2))
              box(0.91, 0.12, 0.68, x - dx * 0.73, 0.08, z - dz * 0.73, ochre, Math.PI / 2 * (side % 2))
            }
            if (io !== 'both')
              box(0.46, 0.055, 0.13, x - dx * 0.47, 1.27, z - dz * 0.47,
                io === 'in' ? light : ochre, Math.PI / 2 * (side % 2))
          }
          if (classic && kind.startsWith('pipe')) {
            cyl(0.84, 0.64, 0, 0.9, 0, steel)
            cyl(0.62, 0.09, 0, 1.25, 0, light)
          }
          if (classic && kind === 'valve') {
            box(2.2, 0.15, 2.4, 0, 0.12, 0, steel)
            cyl(1.6, 0.8, 0, 0.79, 0, teal)
            cyl(0.29, 0.63, 0, 1.36, 0, steel)
            cyl(1.25, 0.14, 0, 1.68, 0, steel)
          }
          if (classic && (kind === 'tank' || kind === 'fuel_storage')) {
            const fuel = kind === 'fuel_storage'
            box(3.6, 0.2, 3.5, 0, 0.11, 0, steel)
            for (const x of [-1.12, 1.12])
              for (const z of [-1, 1]) box(0.41, 0.39, 0.51, x, 0.32, z, steel)
            cyl(2.92, 0.32, 0, 0.6, 0, steel, 3.26)
            cyl(3.26, 2.48, 0, 1.96, 0, fuel ? teal : light)
            cyl(3.29, 0.31, 0, 3.34, 0, steel, 2.68)
            for (const y of [0.83, 2.9]) cyl(3.34, 0.14, 0, y, 0, fuel ? ochre : rail)
            cyl(0.74, 0.34, 0.5, 3.55, -0.5, steel)
            for (const x of [1.32, 1.59]) box(0.09, 2.28, 0.17, x, 1.95, 0.91, steel)
            for (const y of [0.82, 3.07]) box(0.36, 0.07, 0.19, 1.46, y, 0.91, steel)
          }
          if (classic && kind === 'water_pump') {
            box(2, 1.3, 1.6, 0, 0.89, 0, teal)
            cyl(0.9, 0.9, 0, 1.75, 0, steel)
            cyl(0.6, 1.8, 0, 0.9, -1.1, steel)
          }
          if (classic && kind === 'oil_pump') {
            box(3, 0.3, 2.4, 0, 0.15, 0, steel)
            for (const x of [-0.7, 0.7]) box(0.18, 2.9, 0.18, x, 1.6, 0, ochre)
            box(3.6, 0.2, 0.3, 0, 3.1, 0, steel)
            box(0.9, 0.7, 0.6, 1.6, 3.1, 0, ochre)
            box(0.9, 0.9, 0.6, -1.5, 3, 0, steel)
          }
        } else {
          if (classic && catalog[kind].size > 1 && kind !== 'rail_station') {
            // Plate and posts scale with the footprint: 4 m per cell, 0.5 m short of each edge.
            const span = 4 * catalog[kind].size - 1,
              half = span / 2
            box(span, 0.24, span, 0, 0.13, 0, steel)
            for (const x of [-half + 0.3, half - 0.3])
              for (const z of [-half + 0.3, half - 0.3]) box(0.37, 0.45, 0.37, x, 0.34, z, ochre)
            for (const s of [-half + 0.02, half - 0.02]) {
              box(0.13, 0.12, span - 0.04, s, 0.5, 0, light)
              box(span - 0.04, 0.12, 0.13, 0, 0.5, s, light)
            }
          } else if (classic && kind === 'power_pole') {
            box(1.2, 0.3, 1.2, 0, 0.15, 0, steel)
          } else if (classic && kind !== 'road' && kind !== 'rail_track' && kind !== 'rail_crossing' && kind !== 'rail_signal' && kind !== 'rail_station') {
            box(3.55, 0.24, 3.55, 0, 0.13, 0, steel)
            for (const x of [-1.35, 1.35])
              for (const z of [-1.35, 1.35]) box(0.37, 0.45, 0.37, x, 0.34, z, ochre)
          }
          if (classic && kind === 'miner') {
            box(2.6, 0.64, 2.75, 0, 0.76, 0, teal)
            for (const x of [-1.03, 1.03]) box(0.29, 3.1, 0.38, x, 2.04, -0.2, ochre)
            box(2.55, 0.46, 0.91, 0, 3.6, -0.2, ochre)
            cyl(0.24, 2.65, 0, 2.15, -0.2, light)
            for (let n = 0; n < 4; n++) cyl(0.85, 0.28, 0, 1.35 + n * 0.39, -0.2, steel, 0.26)
          }
          if (classic && kind === 'smelter') {
            cyl(2.65, 1.8, 0, 1.35, 0, teal)
            cyl(2.45, 0.29, 0, 2.32, 0, ochre)
            cyl(2.3, 0.8, 0, 2.84, 0, steel, 1.15)
            cyl(0.9, 1.23, 0, 3.8, 0, steel)
            cyl(1.13, 0.14, 0, 4.45, 0, ochre)
            for (const z of [-1.31, 1.31]) box(1.22, 0.55, 0.18, 0, 1.2, z, hot)
          }
          if (classic && kind === 'constructor') {
            box(2.88, 1.1, 2.6, 0, 0.89, 0, teal)
            for (const x of [-1.1, 1.1]) box(0.34, 1.73, 0.65, x, 2.15, 0, light)
            box(2.77, 0.56, 1.05, 0, 3, 0, ochre)
            cyl(0.58, 0.85, 0, 2.4, 0, steel)
            box(1.16, 0.22, 0.96, 0, 1.91, 0, ochre)
          }
          // D-77: Handwagen, a crate bed on two wheels with a pull handle. Both styles draw it.
          if (kind === 'hand_cart') {
            box(2.2, 0.8, 1.6, 0, 1.0, 0, ochre)
            box(2.3, 0.1, 1.7, 0, 0.58, 0, steel)
            for (const z of [-0.95, 0.95]) {
              const wheel = cyl(1.0, 0.18, 0, 0.5, z, rubber)
              wheel.rotation.x = Math.PI / 2
            }
            box(0.1, 0.1, 1.4, 0, 0.9, 1.45, steel)
          }
          // D-75: Kleinminer, drill rod in a frame over the seam, engine block with exhaust at the back. Both styles draw it.
          if (kind === 'fuel_miner') {
            for (const x of [-0.9, 0.9]) box(0.22, 2.4, 0.3, x, 1.45, 0.4, ochre)
            box(2.1, 0.3, 0.5, 0, 2.7, 0.4, ochre)
            cyl(0.18, 2.3, 0, 1.4, 0.4, light)
            box(1.5, 0.9, 1.1, 0, 0.7, -1.0, teal)
            cyl(0.16, 1.5, 0.5, 1.6, -1.2, rubber)
          }
          // 0.9.9-A (D-74): terminal, hall over the back two rows, three truck bays along the front row under one gantry.
          // Both model styles draw it: it has no concept model.
          if (kind === 'freight_terminal') {
            box(11.4, 0.12, 11.4, 0, 0.31, 0, concrete)
            for (const x of [-4, 0, 4]) {
              box(3.4, 0.03, 3.4, x, 0.385, 4, light)
              box(3.2, 0.03, 3.2, x, 0.4, 4, concrete)
              box(0.12, 0.03, 2.2, x, 0.42, 4, ochre)
              box(2.4, 2.4, 0.06, x, 1.6, 1.53, rubber)
            }
            box(11, 3.2, 7, 0, 1.97, -2, teal)
            box(11.2, 0.2, 7.2, 0, 3.67, -2, steel)
            for (const x of [-2, 2]) box(0.2, 3.2, 0.2, x, 1.97, 1.6, ochre)
            for (const x of [-5.6, 5.6]) box(0.22, 3.3, 0.22, x, 1.95, 5.4, steel)
            box(11.6, 0.25, 0.3, 0, 3.6, 5.4, steel)
            for (const x of [-4, 0, 4]) box(0.4, 0.5, 0.4, x, 3.2, 5.4, ochre)
          }
          // D-48: the back half is the hall, the front left bay is the vehicle connection, the front right holds the containers.
          if (classic && kind === 'freight_depot') {
            box(7, 0.12, 7, 0, 0.31, 0, concrete)
            for (const x of [-3.7, -0.3]) box(0.12, 0.03, 3.4, x, 0.385, 2, light)
            for (const z of [0.3, 3.7]) box(3.4, 0.03, 0.12, -2, 0.385, z, light)
            box(0.12, 0.03, 2.2, -2, 0.385, 2, ochre)
            box(6.6, 2.6, 3.6, 0, 1.67, -2, teal)
            box(6.8, 0.2, 3.8, 0, 3.07, -2, steel)
            for (const x of [-0.8, 0.8, 2.4]) box(0.16, 2.6, 0.16, x, 1.67, -0.12, ochre)
            for (const x of [-2, 2]) box(1.2, 1.26, 0.06, x, 1, -3.83, rubber)
            box(2, 0.5, 0.8, -2.2, 0.62, -0.3, concrete)
            box(1.6, 1.5, 0.06, -2.2, 1.6, -0.2, light)
            for (const x of [-3, -1.4]) box(0.25, 0.28, 0.2, x, 0.72, 0.2, rubber)
            box(3.2, 0.25, 0.3, -2, 3.5, 3.4, steel)
            for (const x of [-3.4, -0.6]) box(0.22, 3.1, 0.22, x, 1.92, 3.4, steel)
            box(0.4, 0.5, 0.4, -2, 2.85, 3.4, ochre)
            cyl(0.05, 0.5, -2, 2.35, 3.4, steel)
            box(2.4, 1, 1.6, 2.3, 0.87, 2.3, ochre)
            box(2.4, 1, 1.6, 2.3, 1.87, 2.3, teal)
            box(2.4, 1, 1.2, 2.3, 0.87, 0.6, rubber)
            for (const x of [-0.8, 0, 0.8]) box(0.1, 0.9, 0.06, 2.3 + x, 1.87, 3.16, light)
          }
          // D-49: asphalt slab on a concrete base; the low kerbs keep neighbouring cells reading as one road.
          if (kind === 'road') {
            box(3.96, 0.06, 3.96, 0, 0.03, 0, concrete)
            box(3.9, 0.04, 3.9, 0, 0.08, 0, rubber)
            for (const x of [-1.93, 1.93]) box(0.06, 0.03, 3.96, x, 0.1, 0, light)
            for (const z of [-1.93, 1.93]) box(3.96, 0.03, 0.06, 0, 0.1, z, light)
          }
          // D-50: a track is a gravel bed with wooden sleepers and two steel rails, all below 0.2 m. The variant
          // gives the rail axis: along z (''), along x ('X') or both ('C').
          if (kind === 'rail_track' || kind === 'rail_signal') {
            box(3.96, 0.06, 3.96, 0, 0.03, 0, gravel)
            for (const alongZ of variant === 'C' ? [true, false] : [variant === '']) {
              for (const s of [-0.6, 0.6]) {
                if (alongZ) box(0.07, 0.05, 3.96, s, 0.14, 0, railSteel)
                else box(3.96, 0.05, 0.07, 0, 0.14, s, railSteel)
              }
              for (const t of [-1.6, -0.8, 0, 0.8, 1.6]) {
                if (alongZ) box(2, 0.05, 0.22, 0, 0.09, t, wood)
                else box(0.22, 0.05, 2, t, 0.09, 0, wood)
              }
            }
          }
          // 0.9.9-B (D-74): the block signal is a track with a mast in one corner: a dark head with a red and a green lamp.
          if (kind === 'rail_signal') {
            box(0.5, 0.2, 0.5, 1.6, 0.1, 1.6, concrete)
            box(0.14, 3, 0.14, 1.6, 1.6, 1.6, steel)
            box(0.5, 1, 0.3, 1.6, 3.4, 1.6, rubber)
            // D-80 C: the lamps are dark here; animated.ts lights the red or the green one from the block state.
            box(0.26, 0.26, 0.06, 1.6, 3.65, 1.44, rubber)
            box(0.26, 0.26, 0.06, 1.6, 3.2, 1.44, rubber)
          }
          // D-50: an asphalt slab like the road with flush rails of its axis and red-and-white marks at two corners.
          if (kind === 'rail_crossing') {
            box(3.96, 0.06, 3.96, 0, 0.03, 0, concrete)
            box(3.9, 0.04, 3.9, 0, 0.08, 0, rubber)
            for (const alongZ of variant === 'C' ? [true, false] : [variant === '']) {
              for (const s of [-0.6, 0.6]) {
                if (alongZ) box(0.07, 0.03, 3.9, s, 0.105, 0, railSteel)
                else box(3.9, 0.03, 0.07, 0, 0.105, s, railSteel)
              }
            }
            for (const c of [{ x: -1.4, z: -1.4 }, { x: 1.4, z: 1.4 }]) {
              box(0.9, 0.02, 0.9, c.x, 0.11, c.z, light)
              box(0.45, 0.03, 0.45, c.x, 0.12, c.z, warning)
            }
          }
          // D-50: 3 × 3 station: concrete platform, a siding from the front left into the anchor cell, a canopy over
          // the back half, two loading gantries with hook blocks, an office and container stacks.
          if (classic && kind === 'rail_station') {
            box(11.6, 0.3, 11.6, 0, 0.15, 0, concrete)
            box(11.6, 0.02, 0.2, 0, 0.31, 5.7, ochre)
            box(2.4, 0.06, 4.4, -4, 0.33, 3.8, gravel)
            for (const z of [2.2, 3, 3.8, 4.6, 5.4]) box(2, 0.05, 0.22, -4, 0.385, z, wood)
            for (const x of [-4.6, -3.4]) box(0.07, 0.05, 4.4, x, 0.44, 3.8, railSteel)
            for (const x of [-5.4, 5.4]) for (const z of [-5.4, -1.2]) box(0.3, 4, 0.3, x, 2.3, z, steel)
            box(11.6, 0.25, 5, 0, 4.42, -3.3, steel)
            for (const x of [-4, 4]) {
              for (const z of [-2.6, 0.8]) box(0.22, 3.4, 0.22, x, 2, z, steel)
              box(0.3, 0.3, 3.6, x, 3.7, -0.9, steel)
              cyl(0.06, 0.2, x, 3.45, -0.9, steel)
              box(0.7, 0.5, 0.7, x, 3.1, -0.9, ochre)
            }
            box(2.8, 2.4, 2.6, 3.6, 1.5, -4.4, teal)
            box(3, 0.2, 2.8, 3.6, 2.8, -4.4, steel)
            box(2, 0.8, 0.06, 3.6, 1.6, -3.12, glass)
            box(2.2, 1, 2.4, 0.6, 0.8, 2.8, ochre)
            box(2.2, 1, 2.4, 0.6, 1.8, 2.8, teal)
            box(2.2, 1, 2.4, 3, 0.8, 2.8, ochre)
          }
          if (classic && kind === 'storage') {
            box(2.95, 2.27, 2.94, 0, 1.52, 0, teal)
            for (const z of [-1.12, -0.38, 0.38, 1.12]) box(3.04, 2.39, 0.14, 0, 1.52, z, ochre)
            box(3.15, 0.22, 3.18, 0, 2.76, 0, steel)
          }
          if (classic && kind === 'polymer_depot') {
            box(2.99, 2.15, 3.02, 0, 1.48, 0, teal)
            box(3.29, 0.22, 3.26, 0, 2.61, 0, steel)
            for (const x of [-1.31, 1.31])
              for (const z of [-1.53, 1.53]) box(0.16, 2.25, 0.15, x, 1.47, z, ochre)
            box(1.63, 1.17, 0.14, 0, 1.01, -1.55, rubber)
            box(1.8, 0.21, 0.18, 0, 1.72, -1.58, ochre)
            for (const x of [-0.73, 0, 0.73]) box(0.43, 0.54, 0.17, x, 2.01, 1.53, light)
          }
          if (classic && kind === 'buffer') {
            box(1.44, 0.27, 3.18, 0, 0.49, 0, rubber)
            for (const x of [-1.19, 1.19]) {
              box(0.54, 2.26, 2.94, x, 1.52, 0, teal)
              for (const z of [-1.32, 1.32]) box(0.63, 2.32, 0.17, x, 1.51, z, ochre)
            }
            box(3.13, 0.25, 3.14, 0, 2.77, 0, teal)
            for (const z of [-1.35, 1.35]) box(3.17, 0.24, 0.13, 0, 2.64, z, ochre)
            box(1.43, 0.17, 0.11, 0, 2.6, 1.43, light)
          }
          if (classic && kind === 'generator') {
            for (const x of [-0.77, 0.77]) {
              cyl(1.26, 2.25, x, 1.62, 0, teal)
              for (const y of [0.8, 1.2, 1.6, 2]) cyl(1.4, 0.15, x, y, 0, light)
              cyl(1.37, 0.35, x, 2.87, 0, ochre)
            }
            box(0.9, 0.65, 0.82, 0, 0.85, 1.13, ochre)
          }
          if (classic && kind === 'coke_oven') {
            box(2.9, 1.9, 2.9, 0, 1.1, 0, brick)
            box(3.1, 0.22, 3.1, 0, 2.1, 0, steel)
            box(1.6, 0.9, 0.12, 0, 0.9, 1.46, hot)
            cyl(0.5, 2.4, 1, 3.3, -0.9, brick, 0.42)
          }
          if (classic && kind === 'research_lab') {
            box(2.7, 1.5, 2.7, 0, 0.9, 0, teal)
            box(2.85, 0.2, 2.85, 0, 1.7, 0, steel)
            cyl(0.1, 2, 0, 2.8, 0, light)
            cyl(1.2, 0.18, 0, 3.8, 0, ochre, 0.4)
          }
          if (classic && kind === 'steelworks') {
            box(5.8, 2.6, 5.4, 0, 1.4, 0, brick)
            box(6, 0.26, 5.6, 0, 2.8, 0, steel)
            cyl(1.6, 4.6, 1.9, 3, -1, steel, 1.1).rotation.z = 0.12
            cyl(0.7, 5.2, -2.1, 3.3, -1.6, steel, 0.5)
            cyl(0.8, 0.2, -2.1, 5.95, -1.6, ochre)
            box(1, 0.8, 0.14, -2, 1, 2.73, hot)
            box(1.1, 0.14, 1.6, 2, 1.3, 3.2, steel)
            box(0.12, 1.3, 0.12, 2.5, 0.65, 2.6, steel)
          }
          if (classic && kind === 'assembler') {
            box(5.8, 2.4, 5.8, 0, 1.3, 0, teal)
            box(6, 0.18, 6, 0, 2.5, 0, light)
            for (const z of [-2.92, 2.92]) box(5.9, 0.14, 0.12, 0, 1.9, z, light)
            box(2.6, 0.5, 1.4, 0, 0.9, 0, steel)
            box(2.7, 0.08, 1.5, 0, 1.19, 0, light)
            for (const x of [-2.3, 2.3]) {
              box(0.3, 0.3, 5.4, x, 3.4, 0, ochre)
              for (const z of [-2.5, 2.5]) box(0.3, 3, 0.3, x, 1.75, z, ochre)
            }
            box(4.9, 0.36, 0.5, 0, 3.4, 0, ochre)
            box(0.6, 0.45, 0.6, 0, 2.9, 0, steel)
          }
          if (classic && kind === 'silicon_furnace') {
            box(5.8, 2.4, 5.8, 0, 1.2, 0, teal)
            box(3.4, 0.7, 0.12, 0, 1.6, 2.93, glass)
            box(1, 0.6, 0.12, -1.8, 0.7, 2.93, hot)
            for (const x of [-1.6, 0, 1.6]) cyl(0.42, 3.6, x, 4.2, -1.6, steel, 0.36)
            box(4, 0.25, 0.25, 0, 5.88, -1.6, steel)
            box(2.2, 0.4, 2.2, 1.8, 2.6, 1.4, steel)
            cyl(0.6, 2.8, 1.8, 4.2, 1.4, steel, 0.5)
            cyl(0.7, 0.15, 1.8, 5.6, 1.4, ochre)
          }
          if (classic && kind === 'wafer_station') {
            box(5.8, 2, 5.8, 0, 1, 0, cleanroom)
            box(3.4, 0.8, 0.12, 0, 1.1, 2.93, glass)
            cyl(2, 0.14, -1.2, 3, -0.8, steel).rotation.x = Math.PI / 2
            cyl(0.3, 0.6, 1.6, 2.3, -1, steel)
            cyl(2.2, 0.16, 1.6, 2.68, -1, rail)
            cyl(1.7, 0.08, 1.6, 2.8, -1, light)
          }
          if (classic && kind === 'semiconductor_fab') {
            box(5.8, 2.6, 3.2, 0, 1.3, 1.3, cleanroom)
            box(4.1, 2.6, 2.6, -0.85, 1.3, -1.6, cleanroom)
            box(4.2, 0.7, 0.12, -0.6, 1.5, 2.93, glass)
            box(1.6, 0.12, 1.6, 2.1, 0.06, -2.1, ochre)
          }
          if (classic && kind === 'pcb_line') {
            box(5.8, 0.3, 5.8, 0, 0.15, 0, steel)
            box(1.1, 0.3, 8, 0, 0.45, 0, rubber)
            for (const x of [-1.3, 1.3]) box(0.4, 1.5, 5.8, x, 1.05, 0, cleanroom)
            box(0.12, 0.7, 3.2, 1.53, 1.05, 0, glass)
            box(5.8, 0.3, 5.8, 0, 1.95, 0, cleanroom)
          }
          if (classic && kind === 'electronics_assembler') {
            box(5.8, 1, 5.8, 0, 0.5, 0, cleanroom)
            box(4, 0.4, 0.12, 0, 0.6, 2.93, glass)
            for (const x of [-2.3, 2.3]) {
              for (const z of [-2.5, 2.5]) box(0.3, 0.8, 0.3, x, 1.4, z, steel)
              box(0.3, 0.3, 5.4, x, 2, 0, ochre)
            }
            box(5, 0.4, 0.5, 0, 2.35, 0, light)
            box(1, 0.8, 0.9, 0, 2.95, 0, teal)
            cyl(0.3, 1.3, 0, 1.9, 0, steel)
            box(0.6, 0.2, 0.6, 0, 1.2, 0, steel)
            for (const x of [-0.25, 0.25]) box(0.14, 0.5, 0.14, x, 0.85, 0, ochre)
          }
          // V0.7 (D-53, B2): 3 × 3 potline hall under a ridge roof, six pots with glow strips in front, a copper bus bar behind.
          if (classic && kind === 'aluminum_plant') {
            box(9, 1.7, 4.2, 0, 1.1, -0.4, teal)
            box(9.2, 0.3, 4.6, 0, 2.2, -0.4, steel)
            box(9, 0.5, 1.4, 0, 2.6, -0.4, ochre)
            for (let n = 0; n < 6; n++) {
              const x = -3.75 + n * 1.5
              box(1.1, 0.8, 1, x, 0.65, 2.25, steel)
              box(0.8, 0.06, 0.8, x, 1.08, 2.25, hot)
            }
            box(9.6, 0.22, 0.22, 0, 1.25, -3.6, copper)
            for (const x of [-4.5, -1.5, 1.5, 4.5]) box(0.12, 1, 0.12, x, 0.75, -3.6, steel)
            cyl(0.9, 2.4, 3.7, 1.45, -1.3, steel, 0.8)
            cyl(1, 0.2, 3.7, 2.65, -1.3, ochre)
          }
          // V0.7 (D-53, B2): furnace hall filling the 2 × 2 footprint, a glowing slot on the front, and a ladle on a
          // frame in the east strip beside the hall.
          if (classic && kind === 'alloy_foundry') {
            // Furnace hall on the west 4.6 m; the ladle frame stands in the open east strip so the ladle stays visible.
            box(4.6, 2.6, 5.8, -0.6, 1.55, 0, teal)
            box(4.8, 0.2, 6, -0.6, 2.95, 0, steel)
            box(2, 0.9, 0.06, -0.6, 1.1, 2.93, hot)
            for (const z of [-2.2, 2.2]) box(0.16, 2.8, 0.16, 3, 1.65, z, steel)
            box(0.16, 0.16, 4.6, 3, 2.9, 0, ochre)
            cyl(0.8, 1, 2.45, 2.4, 0, steel, 0.6).rotation.z = 0.4
            cyl(0.9, 0.14, 2.45, 2.9, 0, ochre).rotation.z = 0.4
          }
          // V0.7 (D-53, B2): clean hall filling the 2 × 2 footprint. Glass band and rack of cell modules on the front,
          // back wall with vents, side walls with a glass band and vents, a small conveyor on the roof.
          if (classic && kind === 'battery_factory') {
            box(5.8, 2.2, 5.8, 0, 1.35, 0, cleanroom)
            box(6, 0.2, 6, 0, 2.55, 0, steel)
            box(4.4, 0.5, 0.08, 0, 2, 2.95, glass)
            for (const y of [0.4, 0.9, 1.4, 1.9]) box(4.2, 0.07, 1, 0, y, 1.2, steel)
            for (const x of [-1.4, 0, 1.4]) for (const y of [0.6, 1.1, 1.6]) box(0.9, 0.36, 0.6, x, y, 1.2, cell)
            for (const x of [-1.2, 0, 1.2]) box(0.6, 0.06, 0.06, x, 1, -2.95, light)
            for (const x of [-2.95, 2.95]) {
              box(0.06, 0.5, 4, x, 2, 0, glass)
              for (const z of [-1.2, 0, 1.2]) box(0.06, 0.06, 0.8, x, 0.9, z, light)
            }
            box(1, 0.16, 4.2, 0, 2.73, -0.2, rubber)
            for (const x of [-0.5, 0.5]) box(0.1, 0.24, 4.2, x, 2.77, -0.2, ochre)
          }
          // V0.7 (D-53, B2): two rows of battery cabinets under one canopy fill the 2 × 2 footprint; a transformer
          // runs along the east side and a grounded cable entry stands on its back. The charge panel sits on the
          // front of the front row's middle cabinet and shows four segments (driven in animated.ts).
          if (classic && kind === 'storage_bank') {
            for (const x of [-2, -0.55, 0.9])
              for (const z of [-1.7, 1.1]) {
                box(1.3, 2.1, 2, x, 1.3, z, teal)
                if (z > 0) for (const y of [0.7, 1]) box(1, 0.05, 0.04, x, y, 2.12, light)
              }
            box(5.4, 0.2, 5.4, 0, 2.45, 0, steel)
            box(1.3, 1.3, 5, 2.4, 0.9, 0, steel)
            box(1.4, 0.1, 5.1, 2.4, 1.6, 0, ochre)
            box(0.5, 0.5, 0.3, 2.4, 0.5, -2.65, steel)
            box(1, 0.24, 0.02, -0.55, 1.75, 2.11, rubber)
            for (const x of bankSegmentX) box(0.14, 0.09, 0.02, x, bankSegmentY, 2.14, steel)
          }
          if (classic && kind === 'fuel_plant') {
            box(9.4, 2.8, 8.6, 0, 1.65, 0, teal)
            box(9.6, 0.25, 8.8, 0, 3.18, 0, steel)
            box(6.6, 0.75, 0.1, 0, 2.2, 4.35, glass)
            for (const x of [-3, 0, 3]) {
              box(2.2, 1.4, 0.35, x, 1.15, 4.45, steel)
              box(1.6, 0.12, 0.08, x, 1.55, 4.65, ochre)
            }
            cyl(0.7, 2.5, 3.8, 4.5, -2.8, steel)
          }
          if (classic && kind === 'reactor') {
            box(10.2, 0.45, 10.2, 0, 0.3, 0, concrete)
            cyl(6.4, 4.1, -1.5, 2.5, -0.5, light)
            cyl(6.5, 0.3, -1.5, 4.7, -0.5, steel, 5.3)
            cyl(2.6, 1.1, -1.5, 5.3, -0.5, ochre, 1.6)
            box(3.1, 2.6, 7.8, 3.2, 1.6, 0, teal)
            box(3.3, 0.24, 8, 3.2, 3, 0, steel)
            box(0.5, 0.24, 0.5, -4.5, 3.01, -3.5, steel)
            box(0.35, 2.6, 0.35, -4.5, 1.6, -3.5, steel)
            for (const z of [-2.4, 0, 2.4]) box(2.5, 0.16, 0.24, 3.2, 2.35, z, ochre)
          }
          if (classic && kind === 'cooling_station') {
            box(6.3, 0.35, 6.3, 0, 0.2, 0, concrete)
            cyl(4.5, 4.7, 0, 2.7, 0, light, 3.2)
            cyl(3.45, 0.24, 0, 5.15, 0, steel)
            for (const x of [-2.3, 2.3]) box(0.2, 2.1, 0.2, x, 1.35, 2.3, steel)
            box(4.8, 0.18, 0.2, 0, 2.45, 2.3, ochre)
            box(0.3, 2.25, 0.3, -2.3, 1.415, -2.3, steel)
          }
          if (classic && kind === 'spent_fuel_store') {
            box(6.2, 2.6, 5.8, 0, 1.55, 0, concrete)
            box(6.4, 0.3, 6, 0, 3, 0, steel)
            for (const x of [-2, 0, 2]) {
              box(1.5, 1.7, 0.12, x, 1.35, 2.98, teal)
              box(1.2, 0.15, 0.16, x, 2, 3.05, ochre)
            }
          }
          if (classic && kind === 'farm') {
            for (const x of [-3.1, 0, 3.1]) {
              box(2.55, 0.32, 8.4, x, 0.42, 0, wood)
              for (let z = -3; z <= 3; z += 1.5) box(1.95, 0.3, 0.62, x, 0.72, z, cell)
              box(0.1, 0.12, 8.5, x, 1.05, 0, rail)
            }
            for (const z of [-4.3, -1.45, 1.45, 4.3]) {
              for (const x of [-4.75, 4.75]) box(0.18, 2.45, 0.18, x, 1.47, z, steel)
              box(5.1, 0.12, 0.23, -2.37, 3.22, z, steel).rotation.z = 0.28
              box(5.1, 0.12, 0.23, 2.37, 3.22, z, steel).rotation.z = -0.28
            }
            box(9.7, 0.18, 0.25, 0, 1.18, -4.55, rail)
            box(1.8, 0.8, 0.6, 0, 0.83, 4.75, teal)
            for (const sign of [-1, 1]) box(0.39, 1.54, 0.39, sign * 5.12, 1.03, sign * 5.12, steel)
          }
          if (classic && kind === 'water_treatment') {
            for (const x of [-1.72, 1.72]) {
              cyl(2.75, 1.2, x, 0.92, 0, concrete)
              cyl(2.4, 0.1, x, 1.56, 0, rail)
              cyl(0.17, 0.5, x, 1.82, 0, steel)
              box(1.9, 0.11, 0.15, x, 1.82, 0, railSteel)
              box(0.62, 1.18, 0.64, x, 0.9, 2.5, teal)
            }
            box(5.7, 0.24, 0.24, 0, 1.13, -2.55, rail)
            for (const x of [-2.7, 2.7]) for (const z of [-2.65, 2.65])
              box(0.36, 1.34, 0.36, x, 0.94, z, steel)
          }
          if (classic && kind === 'food_factory') {
            box(4.5, 2.48, 5.2, 0.76, 1.52, 0, light)
            box(4.7, 0.3, 5.4, 0.76, 2.91, 0, steel)
            box(3.55, 0.58, 0.14, 0.73, 1.78, 2.64, glass)
            for (const z of [-1.55, 1.4]) {
              cyl(1.43, 3.4, -2.42, 2.05, z, teal)
              cyl(1.47, 0.42, -2.42, 3.94, z, steel, 0.55)
              cyl(1.48, 0.12, -2.42, 1.45, z, light)
            }
          }
          if (classic && kind === 'housing_module') {
            box(5.8, 4, 4.7, 0, 2.26, 0, light)
            box(6.1, 0.23, 5, 0, 4.39, 0, teal)
            for (const y of [1.32, 2.55, 3.77]) {
              for (const x of [-1.88, 0, 1.88]) for (const z of [-2.38, 2.38])
                box(1.04, 0.61, 0.08, x, y, z, y === 2.55 ? hot : glass)
              box(6, 0.13, 0.51, 0, y - 0.46, 2.53, steel)
            }
            box(1.15, 2.05, 0.65, 0, 1.28, 2.42, teal)
            box(2.25, 0.18, 1.04, 0, 2.38, 2.75, ochre)
          }
          if (classic && kind === 'supply_hub') {
            box(9.2, 2.42, 6.4, 0, 1.48, 0, teal)
            box(9.65, 0.26, 6.8, 0, 2.82, 0, steel)
            box(5.6, 1.03, 3.45, 0, 3.48, -0.5, light)
            box(5.17, 0.49, 0.14, 0, 3.51, 1.26, glass)
            for (const x of [-4, 0, 4]) {
              box(2.14, 0.21, 1.83, x, 0.41, -4.23, concrete)
              box(1.8, 1.55, 0.12, x, 1.17, -3.25, steel)
              box(1.84, 0.16, 0.17, x, 2.09, -3.28, ochre)
            }
            for (const x of [-2.05, 0, 2.05]) {
              box(1.66, 0.6, 0.13, x, 1.64, 3.27, steel)
            }
          }
          if (classic && kind === 'consumer_goods_factory') {
            box(5.4, 2.2, 5.7, 0.3, 1.37, 0, teal)
            box(5.6, 0.26, 5.9, 0.3, 2.6, 0, light)
            for (const x of [-1.72, 0.35, 2.42]) {
              box(1.22, 0.72, 1.31, x, 1.04, -3, steel)
              box(1.1, 0.6, 0.12, x, 1.82, 2.88, glass)
              box(1.4, 0.42, 1.95, x, 2.96, -0.4, ochre)
            }
            box(0.85, 0.72, 1.1, -2.91, 1.05, -2, steel)
          }
          if (classic && kind === 'refinery') {
            box(9.25, 1.35, 7.6, 0, 0.94, 0, teal)
            box(9.4, 0.2, 7.8, 0, 1.67, 0, steel)
            for (const [x, height] of [[-2.7, 7.6], [1.35, 5.9]]) {
              cyl(2.2, height, x, height / 2 + 0.45, -1, light, 1.8)
              for (let y = 2.2; y < height; y += 1.2) cyl(2.32, 0.13, x, y, -1, steel)
              cyl(1.05, 0.7, x, height + 0.75, -1, ochre, 0.74)
            }
            box(0.44, 0.48, 5.8, 4, 2.7, 0, ochre)
            box(5.3, 0.32, 1.1, -0.65, 4.7, -1, steel)
            for (const x of [-4, 4]) cyl(1.2, 2.5, x, 1.7, 2.75, teal)
          }
          if (classic && kind === 'polymer_plant') {
            box(9.8, 2.65, 7.5, 0, 1.58, 0, teal)
            box(10, 0.22, 7.72, 0, 3, 0, steel)
            for (const x of [-2.7, 0, 2.7]) {
              layPipe(cyl(1.75, 4.8, x, 3.65, -0.35, light), 0)
              for (const z of [-2.15, 1.35]) layPipe(cyl(1.83, 0.18, x, 3.65, z, ochre), 0)
            }
            box(1.95, 0.23, 2.3, -4, 0.58, 4.42, rubber)
            box(2, 0.5, 0.38, -4, 1.26, 3.83, ochre)
            box(6.7, 0.52, 0.12, 0.92, 1.95, 3.77, light)
          }
          if (classic && kind === 'chemical_plant') {
            box(9.8, 1.25, 8.6, 0, 0.92, 0, teal)
            box(10.03, 0.21, 8.8, 0, 1.62, 0, steel)
            for (const x of [-2.8, 2.8]) {
              cyl(3.35, 2.6, x, 2.62, -1, teal)
              cyl(3.37, 0.66, x, 4.24, -1, light, 1.6)
              cyl(3.5, 0.18, x, 3.45, -1, ochre)
              cyl(0.48, 1.02, x, 4.66, -1, steel)
            }
            box(1.62, 0.54, 6.4, 0, 3, -0.6, light, Math.PI / 2)
            box(5.8, 1.16, 1.5, 0, 1.87, 2.9, teal)
            for (const x of [-1.6, 0, 1.6]) box(0.93, 0.36, 0.11, x, 1.91, 3.66, ochre)
          }
          if (classic && kind === 'signal_sensor') {
            box(1.6, 0.3, 1.6, 0, 0.15, 0, concrete)
            cyl(0.22, 2.3, 0, 1.45, 0, steel)
            box(0.5, 0.1, 0.5, 0, 2.65, 0, steel)
            box(0.08, 0.08, 0.3, 0, 2.05, -0.12, steel)
            box(1.2, 0.8, 0.08, 0, 2.05, -0.25, steel)
            box(1, 0.6, 0.02, 0, 2.05, -0.31, glass)
            box(0.12, 0.12, 1.8, 0, 2.3, 0.9, steel)
            box(0.22, 0.22, 0.22, 0, 2.3, 1.9, light)
          }
          if (classic && kind === 'signal_controller') {
            box(1.3, 1.9, 0.7, 0, 0.95, 0, teal)
            box(1.36, 0.08, 0.76, 0, 1.94, 0, steel)
            box(0.8, 0.5, 0.04, 0, 1.25, -0.37, light)
            for (const x of [-0.26, 0, 0.26]) box(0.14, 0.14, 0.03, x, 1.25, -0.4, ochre)
            box(0.44, 0.16, 1.65, 0, 0.08, 1.175, steel)
            box(0.5, 0.03, 1.65, 0, 0.175, 1.175, light)
          }
          for (const { x, z, side, io } of fluidMarkers(kind, left)) {
            const [dx, dz] = directions[side]
            layPipe(cyl(0.66, 2.12, x - dx * 0.97, 0.9, z - dz * 0.97, steel), side)
            layPipe(cyl(io === 'in' ? 1 : 1.12, 0.24, x - dx * 0.24, 0.9, z - dz * 0.24, light), side)
            layPipe(cyl(1, 0.16, x, 0.9, z, this.flange), side)
          }
          if (classic && kind === 'coal_generator') {
            cyl(1.5, 2.6, 0, 1.3, 0.1, teal).rotation.x = Math.PI / 2
            for (const z of [-0.9, 0.9]) cyl(1.56, 0.14, 0, 1.3, 0.1 + z, light).rotation.x = Math.PI / 2
            cyl(0.42, 2, 0.6, 3, -0.5, steel, 0.34)
            cyl(0.52, 0.16, 0.6, 4.05, -0.5, ochre)
            box(1.5, 0.9, 0.8, 0, 1.25, -1.4, teal)
            box(1.6, 0.14, 0.9, 0, 1.75, -1.4, ochre)
            box(0.9, 0.6, 0.1, 0, 0.85, 1.42, hot)
          }
          if (classic && kind === 'power_pole') {
            cyl(0.3, 6.2, 0, 3.4, 0, steel, 0.2)
            box(2.6, 0.2, 0.22, 0, 6.1, 0, ochre)
            for (const x of [-1.1, 1.1]) cyl(0.2, 0.36, x, 6.28, 0, light)
            if (variant === 'Grid') {
              // Transformer cabinet with cooling fins and two risers for the buried regional cable.
              box(2.55, 0.26, 1.85, 0, 0.14, 0, concrete)
              box(1.9, 1.25, 1.22, 0, 0.9, 0, teal)
              box(2.08, 0.12, 1.42, 0, 1.56, 0, ochre)
              for (const x of [-0.66, 0.66]) {
                cyl(0.18, 0.54, x, 1.85, 0, copper)
                for (const y of [1.73, 1.86, 1.99]) cyl(0.31, 0.06, x, y, 0, light)
              }
              for (const z of [-0.65, 0.65])
                for (let i = -4; i <= 4; i++) box(0.09, 0.91, 0.18, i * 0.19, 0.9, z, steel)
              for (const x of [-1.06, 1.06]) cyl(0.13, 1.42, x, 0.72, 0, rubber)
            }
          }
          if (variant === 'Bio') {
            // Rear feed hopper, inspection hatch, flue with insulated bands and rain cap.
            cyl(0.7, 0.9, 0, 1.25, -1.12, steel, 1.48)
            cyl(1.48, 0.08, 0, 1.7, -1.12, ochre)
            cyl(1.32, 0.09, 0, 1.71, -1.12, rubber)
            box(1.14, 0.95, 0.4, 0, 1.03, 1.43, brick)
            box(0.91, 0.72, 0.12, 0, 1.04, 1.68, steel)
            for (const y of [0.87, 1.04, 1.21]) box(0.64, 0.07, 0.04, 0, y, 1.76, rubber)
            cyl(0.36, 3.6, 1.31, 2.4, -0.95, steel)
            for (const y of [2.78, 3.64, 4.12]) cyl(0.42, 0.12, 1.31, y, -0.95, ochre)
            cyl(0.62, 0.16, 1.31, 4.28, -0.95, rubber, 0.23)
          }
          const port = { kind, left, rotation: 0, x: 0, z: 0 }
          for (const d of [0, 2]) {
            if (!outputs(port).includes(d) && !acceptsSide(port, d, variant === 'Bio')) continue
            const sign = d === 0 ? 1 : -1
            box(1.46, 0.31, 0.69, 0, 0.49, sign * 1.62, rubber)
            for (const x of [-0.74, 0.74])
              box(0.11, 0.19, 0.68, x, 0.66, sign * 1.61, ochre)
          }
          // Stubs are drawn at rotation 0; the instance rotation turns them with the model.
          for (const m of catalog[kind].size > 1 ? portMarkers(kind, left) : []) {
            const [dx, dz] = directions[m.dir],
              turn = (m.dir % 2) * (Math.PI / 2),
              lateral = m.dir % 2 ? [0, 1] : [1, 0]
            box(1.46, 0.31, 0.69, m.x, 0.49, m.z, rubber, turn)
            for (const l of [-0.74, 0.74])
              box(0.11, 0.19, 0.68, m.x + lateral[0] * l, 0.66, m.z + lateral[1] * l, ochre, turn)
            if (m.io === 'out')
              for (const side of [-1, 1])
                box(
                  0.105,
                  0.055,
                  0.58,
                  m.x + side * dz * 0.16,
                  0.69,
                  m.z - side * dx * 0.16,
                  light,
                  (m.dir * Math.PI) / 2 - side * 0.64,
                )
          }
          for (const side of classic && catalog[kind].size === 1 && kind !== 'power_pole' && kind !== 'road' && kind !== 'rail_track' && kind !== 'rail_crossing' && kind !== 'rail_signal' ? [-1, 1] : []) {
            const x = side * 1.48
            box(0.13, 0.12, 2.66, x, 0.5, 0, light)
            for (const z of [-1.12, -0.87, -0.62]) box(0.15, 0.16, 0.12, x, 0.65, z, ochre)
            if (kind === 'storage' || kind === 'constructor') {
              box(0.09, 0.6, 1.23, x, 1.09, 0, steel)
              for (let j = 0; j < 5; j++) box(0.12, 0.055, 0.87, x, 0.89 + j * 0.1, 0, light)
            }
          }
        }
        for (const m of catalog[kind].size === 1 ? portMarkers(kind, left) : []) {
          const portAngle = (m.dir * Math.PI) / 2,
            angle = portAngle + (m.io === 'in' ? Math.PI : 0),
            sz = Math.cos(portAngle),
            sx = Math.sin(portAngle)
          for (const side of [-1, 1])
            box(
              0.105,
              0.055,
              0.58,
              m.x + side * sz * 0.16,
              conveyor || kind === 'buffer' ? 0.69 : 1.02,
              m.z - side * sx * 0.16,
              light,
              angle - side * 0.64,
            )
        }
        const groups = new Map<Material, Mesh[]>()
        for (const part of parts) {
          const m = part.material as Material
          if (!groups.has(m)) groups.set(m, [])
          groups.get(m)!.push(part)
        }
        const batches = Array.from(groups.values(), (group) => Mesh.MergeMeshes(group, true, true)!)
        const merged = Mesh.MergeMeshes(batches, true, true, undefined, false, true)!
        merged.name = catalog[kind].label + (variant ? ' ' + variant : '')
        merged.isVisible = false
        merged.isPickable = false
        merged.receiveShadows = true
        this.templates.set(kind + (left ? 'L' : '') + variant, merged)
      }
    // D-49: truck, nose towards +z, about 1.7 × 3.6 × 2.4 m. 0.9.9-A (D-74): the empty truck has no container.
    const makeTruck = (loaded: boolean) => {
      const truckParts: Mesh[] = []
      const truckBox = (w: number, h: number, d: number, x: number, y: number, z: number, m: StandardMaterial) => {
        const b = CreateBox('LKW', { width: w, height: h, depth: d }, scene)
        b.position.set(x, y, z)
        b.material = m
        truckParts.push(b)
      }
      truckBox(1.5, 0.3, 3.6, 0, 0.6, 0, steel)
      truckBox(1.7, 1.2, 1.1, 0, 1.4, 1.1, teal)
      truckBox(1.5, 0.6, 0.06, 0, 1.5, 1.66, glass)
      for (const x of [-0.6, 0.6]) truckBox(0.2, 0.14, 0.06, x, 0.95, 1.67, light)
      if (loaded) {
        truckBox(1.7, 1.6, 2.2, 0, 1.6, -0.9, ochre)
        for (const x of [-0.85, 0.85]) for (const z of [-1.9, -1.3, -0.7, -0.1]) truckBox(0.06, 1.6, 0.08, x, 1.6, z, steel)
      }
      for (const x of [-0.85, 0.85])
        for (const z of [1.1, -0.9, -1.8]) {
          const wheel = CreateCylinder('LKW', { diameter: 0.9, height: 0.3, tessellation: 12 }, scene)
          wheel.rotation.z = Math.PI / 2
          wheel.position.set(x, 0.45, z)
          wheel.material = rubber
          truckParts.push(wheel)
        }
      const m = Mesh.MergeMeshes(truckParts, true, true, undefined, false, true)!
      m.name = loaded ? 'LKW' : 'LKW leer'
      m.isVisible = false
      m.isPickable = false
      return m
    }
    const kitVehicle = (name: Parameters<typeof vehicleRig>[0]) => pilotKit && vehicleRig(name).build(scene, name, pilotKit)
    this.truck = kitVehicle('LKW') ?? makeTruck(true)
    this.truckEmpty = kitVehicle('LKW leer') ?? makeTruck(false)
    // D-50: parts of one train car; every part is merged into one mesh named after the car.
    const carParts = (name: string) => {
      const parts: Mesh[] = []
      const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: StandardMaterial) => {
        const b = CreateBox(name, { width: w, height: h, depth: d }, scene)
        b.position.set(x, y, z)
        b.material = m
        parts.push(b)
      }
      const wheel = (x: number, z: number) => {
        const c = CreateCylinder(name, { diameter: 0.8, height: 0.2, tessellation: 10 }, scene)
        c.rotation.z = Math.PI / 2
        c.position.set(x, 0.4, z)
        c.material = rubber
        parts.push(c)
      }
      return { box, wheel, parts }
    }
    // D-50: locomotive, nose towards +z, about 2.2 × 3.8 × 3.4 m: teal body, ochre stripe, steel bogies, glass front.
    const makeLocomotive = () => {
      const loco = carParts('Lokomotive')
      for (const z of [-1.2, 1.2]) {
        loco.box(2, 0.2, 1, 0, 0.35, z, steel)
        for (const x of [-0.75, 0.75]) for (const dz of [-0.35, 0.35]) loco.wheel(x, z + dz)
      }
      loco.box(1.9, 0.3, 3.8, 0, 0.6, 0, steel)
      loco.box(2.1, 1.6, 3.4, 0, 1.55, 0, teal)
      loco.box(2.14, 0.3, 3.42, 0, 1.2, 0, ochre)
      loco.box(1.7, 0.8, 0.06, 0, 2, 1.72, glass)
      loco.box(0.3, 0.2, 0.06, 0, 1.3, 1.72, light)
      loco.box(0.9, 0.06, 0.6, 0, 2.4, -0.6, steel)
      for (const x of [-0.3, 0.3]) loco.box(0.04, 0.5, 0.04, x, 2.6, -0.6, steel)
      loco.box(1, 0.05, 0.3, 0, 2.9, -0.6, steel)
      const m = Mesh.MergeMeshes(loco.parts, true, true, undefined, false, true)!
      m.name = 'Lokomotive'
      m.isVisible = false
      m.isPickable = false
      return m
    }
    this.locomotive = kitVehicle('Lokomotive') ?? makeLocomotive()
    // D-50: flat wagon, about 2 × 3.8 × 3.6 m, with steel bogies and two ribbed ochre containers.
    // 0.9.9-A (D-74): the empty wagon is the flat car without containers.
    const makeWagon = (loaded: boolean) => {
      const wagon = carParts(loaded ? 'Waggon' : 'Waggon leer')
      for (const z of [-1.2, 1.2]) {
        wagon.box(1.8, 0.2, 0.9, 0, 0.35, z, steel)
        for (const x of [-0.7, 0.7]) for (const dz of [-0.35, 0.35]) wagon.wheel(x, z + dz)
      }
      wagon.box(2, 0.2, 3.6, 0, 0.8, 0, steel)
      for (const x of [-0.95, 0.95]) wagon.box(0.1, 0.25, 3.6, x, 0.95, 0, steel)
      if (loaded) for (const zc of [-0.9, 0.9]) {
        wagon.box(1.8, 1.3, 1.6, 0, 1.6, zc, ochre)
        for (const x of [-0.92, 0.92]) for (const k of [-0.6, -0.2, 0.2, 0.6]) wagon.box(0.06, 1.3, 0.06, x, 1.6, zc + k, light)
      }
      const m = Mesh.MergeMeshes(wagon.parts, true, true, undefined, false, true)!
      m.name = loaded ? 'Waggon' : 'Waggon leer'
      m.isVisible = false
      m.isPickable = false
      return m
    }
    this.wagon = kitVehicle('Waggon') ?? makeWagon(true)
    this.wagonEmpty = kitVehicle('Waggon leer') ?? makeWagon(false)
    const points = Array.from(
      { length: 97 },
      (_, i) =>
        new Vector3(Math.sin((i * Math.PI) / 48) * 64, 0.12, Math.cos((i * Math.PI) / 48) * 64),
    )
    this.ring = bendLine(CreateLines('64 m', { points }, scene))
    this.ring.isPickable = false
    this.ring.setEnabled(false)
    // 0.7.2 (D-57, N2): the 5 × 5 supply area of a pole (pole cell ± 2 cells) as a light ground tint.
    this.area = CreatePlane('Mastfläche', { size: 20 }, scene)
    this.area.rotation.x = Math.PI / 2
    const tint = material(scene, 'Mastfläche', '#f5ca7a', true)
    tint.alpha = 0.4
    tint.backFaceCulling = false
    this.area.material = tint
    this.area.isPickable = false
    this.area.setEnabled(false)
    // Border in the plane's own space (local -z is up after the rotation), so it follows the plane.
    const edge = CreateLines('Mastfläche Rand', {
      points: [[-10, -10], [10, -10], [10, 10], [-10, 10], [-10, -10]].map(([x, y]) => new Vector3(x, y, -0.03)),
    }, scene)
    bendLine(edge).color = Color3.FromHexString('#ffd98a')
    edge.isPickable = false
    edge.parent = this.area
    const ringAt = (y: number) => [
      new Vector3(-0.5, y, -0.5),
      new Vector3(0.5, y, -0.5),
      new Vector3(0.5, y, 0.5),
      new Vector3(-0.5, y, 0.5),
      new Vector3(-0.5, y, -0.5),
    ]
    const bottom = ringAt(-0.5)
    const top = ringAt(0.5)
    this.removalOutline = bendLine(CreateLineSystem(
      'Abrissziel',
      {
        lines: [bottom, top, ...bottom.slice(0, 4).map((point, i) => [point, top[i]])],
      },
      scene,
    ))
    this.removalOutline.isPickable = false
    this.removalOutline.setEnabled(false)
    if (pilot && style === 'concept' && land.quality === 'pbr') {
      this.pilotMinerStatus = 'loading'
      void loadPilotMiner(scene).then((model) => {
        if (scene.isDisposed) return
        this.pilotMinerStatus = model ? 'ready' : 'fallback'
        if (model) {
          this.pilotMiner = model
          model.far(minerFarRig().build(scene, 'Miner fern', pilotMaterials(scene)))
          this.templates.set('minerPilot', model.body)
          // Revisit already visible miners in the current world, also if its revision
          // did not change while the GLB was loading. Preview keys change likewise.
          this.revision = -1
        }
      })
    }
  }
  // Template name of a placement. A rail tile's axis comes from its rail neighbours (world given), else from its rotation.
  private modelKey(w: World | null, p: Placement) {
    const base = p.kind + (bends(p.kind) && p.left ? 'L' : '')
    const lab = this.labKinds.has(p.kind) ? 'lab:' : ''
    if (lab && p.kind !== 'power_pole' && !railKinds.includes(p.kind)) {
      const model = this.labKinds.get(p.kind)!
      if (!p.storey || !model.rooted) return lab + base
      if (!this.templates.has(lab + base + 'Oben')) this.templates.set(lab + base + 'Oben', model.raised)
      return lab + base + 'Oben'
    }
    if (p.kind === 'miner' && this.pilotMiner) return 'minerPilot'
    if (p.kind === 'generator' && (w ?? this.owner)?.foundations) return base + 'Bio'
    if (w && p.kind === 'power_pole') {
      const id = w.at(p.x, p.z)?.id
      return w.gridLinks.some(({ a, b }) => a === id || b === id) ? lab + base + 'Grid' : lab + base
    }
    if (!railKinds.includes(p.kind)) return lab + base
    const near = (dx: number, dz: number) => railLinks.includes(w?.at(p.x + dx, p.z + dz)?.kind ?? '')
    const alongX = near(1, 0) || near(-1, 0),
      alongZ = near(0, 1) || near(0, -1)
    return lab + base + (alongX && alongZ ? 'C' : alongX || (!alongZ && p.rotation % 2) ? 'X' : '')
  }
  // The kit model stands until the file is there; then the shown buildings and the preview change over.
  private requestLab(kind: Kind) {
    if (!this.lab || !labModels[kind] || !this.pilotLamps.size || this.labKinds.has(kind)) return
    // Crossing tracks, the signal, which never turns with its track, and the mast between two grids have files of their own.
    const axes: LabAxis[] = kind === 'rail_signal' ? ['', 'X', 'C'] : railKinds.includes(kind) ? ['', 'C'] : kind === 'power_pole' ? ['', 'Grid'] : ['']
    void Promise.all(axes.map((axis) => loadLabModel(this.scene, kind, axis))).then((models) => {
      const model = models[0]
      if (!model || models.includes(null) || this.scene.isDisposed || this.labKinds.has(kind)) return
      const add = (variant: string, body: Mesh) => this.templates.set('lab:' + kind + variant, body)
      axes.forEach((axis, i) => add(axis, models[i]!.body))
      // A lift the other way round goes down: its low end is at the front.
      if (bends(kind)) add('L', model.variant(kind === 'lift' ? Matrix.RotationY(Math.PI) : Matrix.Scaling(-1, 1, 1)))
      else if (axes[1] === 'C') add('X', model.variant(Matrix.RotationY(Math.PI / 2)))
      this.pilotLamps.set(kind, labModels[kind]!.lamp)
      this.pilotStacks.set(kind, [])
      this.labKinds.set(kind, model)
      this.revision = -1
    })
  }
  // While the start menu is open: the kinds in the save that „Fortsetzen“ will open.
  preloadLab(save: string) {
    for (const kind of Object.keys(labModels) as Kind[]) if (save.includes('"kind":"' + kind + '"')) this.requestLab(kind)
    if (save.includes('"vehicles":[{')) this.requestLabVehicles()
  }
  private requestLabVehicles() {
    if (!this.lab || !this.pilotLamps.size || this.labVehiclesAsked) return
    this.labVehiclesAsked = true
    void Promise.all(labVehicles.map((name) => loadLabModel(this.scene, name))).then((models) => {
      if (models.includes(null) || this.scene.isDisposed) return
      ;[this.truck, this.truckEmpty, this.locomotive, this.wagon, this.wagonEmpty] = models.map((model) => model!.body)
      this.labVehicleModels = models.map((model) => model!)
      // Forgetting the drawn load makes moveTrucks replace every vehicle.
      this.drawnLoaded.clear()
    })
  }
  private model(p: Placement) {
    this.requestLab(p.kind)
    const lab = this.labKinds.get(p.kind)
    if (lab?.parts.length && !(p.storey && lab.rooted)) return lab.ghost
    if (p.kind === 'miner' && this.pilotMiner) return this.pilotMiner.ghost
    return this.templates.get(this.modelKey(null, p))!
  }
  private centre(p: Placement) {
    const size = catalog[p.kind].size
    return { x: p.x * 4 + size * 2, z: p.z * 4 + size * 2 }
  }
  // V0.10 C03: Bauhöhe aus dem Gelände der geladenen Welt. Bestand und Testwelt sind eben (0, unverändert); auf
  // neuem Gelände setzt jede Anlage auf der Bodenhöhe ihrer Grundfläche auf (Darstellung = Bodenkollision = Bauhöhe).
  private base(x: number, z: number): number {
    const spec = this.owner?.spec
    return spec ? ground(spec, x, z) : 0
  }
  private position(mesh: AbstractMesh, p: Placement) {
    const c = this.centre(p)
    mesh.position.set(c.x, this.base(c.x, c.z) + (p.storey ?? 0) * 4, c.z)
    // Rail templates already carry their axis, so they are not turned again.
    mesh.rotation.y = railKinds.includes(p.kind) ? 0 : (p.rotation * Math.PI) / 2
  }
  // Power lines run between attach points: pole crossarm height, or footprint centre for other buildings.
  // Lab models have three terminals, so three conductors run between them (D-98).
  // D-115: between the last cells of two charts lies a strip that belongs to neither. Belts, pipes, roads and rails close it
  // with a piece of their own model, each side as far as the seam.
  private syncSeams(w: World) {
    for (const m of this.seams) {
      this.land.shadow.removeShadowCaster(m)
      m.dispose()
    }
    this.seams = []
    if (w.spec.generator !== 'planet') return
    const along = (b: Building, dir: number) => b.kind === 'road' || railKinds.includes(b.kind) || b.rotation % 2 === dir % 2
    for (const b of this.shown) {
      if (!lineKinds.includes(b.kind) || planetCell(w.spec, b.x, b.z)) continue
      for (let dir = 0; dir < 4; dir++) {
        const to = nextCell(w.spec, b.x, b.z, dir),
          other = Math.abs(to.x - b.x) + Math.abs(to.z - b.z) > 1 ? w.at(to.x, to.z) : undefined
        if (!other || family(other.kind) !== family(b.kind) || !along(b, dir) || !along(other, to.dir)) continue
        const [dx, dz] = directions[dir],
          // A little more than the gap, so that no wedge opens where the two meet at an angle.
          length = seamGap(w.spec, b.x, b.z, dir) + 0.12,
          m = this.templates.get(this.modelKey(w, b))!.createInstance('Nahtstück ' + b.id)
        this.position(m, b)
        m.position.x += dx * 2 * (1 + length)
        m.position.z += dz * 2 * (1 + length)
        m.position.y = this.base(m.position.x, m.position.z)
        m.scaling[(railKinds.includes(b.kind) ? 0 : b.rotation) % 2 === dir % 2 ? 'z' : 'x'] = length
        m.isPickable = false
        m.freezeWorldMatrix()
        this.land.shadow.addShadowCaster(m)
        this.seams.push(m)
      }
    }
  }
  private syncLines(w: World) {
    const lines = w.lines.filter(([a, b]) => this.has(a) && this.has(b))
    const key = lines.map((pair) => pair.join('-')).join(',') + '|' + this.labKinds.size
    if (key === this.lineKey) return
    this.lineKey = key
    this.powerLines?.dispose()
    this.powerLines = null
    const paths = lines.flatMap(([a, b]) => {
      const from = w.buildings.get(a),
        to = w.buildings.get(b)
      if (!from || !to) return []
      const p = this.attach(from),
        q = this.attach(to)
      // Both rows must start on the same side of the span, otherwise the conductors would cross.
      const side = (row: Vector3[]) => Vector3.Cross(row[2].subtract(row[0]), q[1].subtract(p[1])).y
      if (p.length > 1 && q.length > 1 && side(p) * side(q) < 0) q.reverse()
      return Array.from({ length: Math.max(p.length, q.length) }, (_, n) => {
        const start = p[n] ?? p[0],
          end = q[n] ?? q[0]
        return Array.from({ length: 5 }, (_, i) => {
          const { x, z } = placeBetween(w.spec, start, end, i / 4)
          return new Vector3(x, start.y + ((end.y - start.y) * i) / 4 - 0.6 * Math.sin((Math.PI * i) / 4), z)
        })
      })
    })
    if (!paths.length) return
    this.powerLines = CreateLineSystem('Leitungen', { lines: paths }, this.scene)
    bendLine(this.powerLines).color = Color3.FromHexString('#2a2f33')
    this.powerLines.isPickable = false
  }
  private attach(b: Building) {
    const c = this.centre(b),
      head = this.labKinds.has(b.kind) ? labModels[b.kind]!.head : [],
      place = Matrix.RotationY((b.rotation * Math.PI) / 2).setTranslationFromFloats(c.x, this.base(c.x, c.z) + (b.storey ?? 0) * 4, c.z)
    return (head.length ? head : [[0, b.kind === 'power_pole' ? 6.3 : 3, 0]]).map(([x, y, z]) => Vector3.TransformCoordinates(new Vector3(x, y, z), place))
  }
  // Trucks follow the road by the simulation's pose; fraction is the part of the current tick already drawn.
  get vehicleMeshes() {
    return this.trucks.size + this.trains.size
  }
  moveTrucks(w: World, fraction: number) {
    if (this.truckOwner !== w) {
      for (const m of [...this.trucks.values(), ...this.trains.values()].flat()) {
        this.land.shadow.removeShadowCaster(m)
        m.dispose()
      }
      this.trucks.clear()
      this.trains.clear()
      this.drawnLoaded.clear()
      this.truckOwner = w
    }
    const visible = w.vehicles.map((v) => ({ v, p: truckPose(w, v, w.tick + fraction) }))
      .filter(({ p }) => this.regions.includes(p.x, p.z))
    // V0.10 C03: Fahrzeuge fahren auf der Bodenhöhe der Welt (Bestand 0, unverändert).
    const base = (x: number, z: number) => ground(w.spec, x, z)
    const ids = new Set(visible.map(({ v }) => v.id))
    for (const { v, p } of visible)
      if (this.drawnLoaded.get(v.id) !== p.loaded) {
        ids.delete(v.id)
        this.drawnLoaded.set(v.id, p.loaded)
      }
    for (const [id, m] of this.trucks)
      if (!ids.has(id)) {
        this.land.shadow.removeShadowCaster(m)
        m.dispose()
        this.trucks.delete(id)
      }
    for (const [id, cars] of this.trains)
      if (!ids.has(id)) {
        for (const m of cars) {
          this.land.shadow.removeShadowCaster(m)
          m.dispose()
        }
        this.trains.delete(id)
      }
    for (const id of this.drawnLoaded.keys()) if (!w.vehicles.some((v) => v.id === id)) this.drawnLoaded.delete(id)
    if (visible.length) this.requestLabVehicles()
    // D-50: each train car is posed behind the one before it; the locomotive leads.
    for (const { v, p: engine } of visible) {
      if (!v.wagons) continue
      let cars = this.trains.get(v.id)
      if (!cars) {
        cars = [this.addVehicle(this.locomotive, 'Lokomotive ' + v.id)]
        for (let k = 0; k < v.wagons; k++) cars.push(this.addVehicle(engine.loaded ? this.wagon : this.wagonEmpty, 'Waggon ' + v.id))
        this.trains.set(v.id, cars)
      }
      cars.forEach((m, k) => {
        const p = k ? truckPose(w, v, w.tick + fraction, k * wagonSpacing) : engine,
          ahead = cars[k - 1]?.position
        this.drive(m, p.x * 4, base(p.x * 4, p.z * 4), p.z * 4)
        m.rotation.y = Math.atan2(p.dx, p.dz)
        // Parked trains bunch at the station end; the containers of the lab would show through the car ahead (D-98).
        if (this.labVehicleModels.length && ahead) m.setEnabled(Vector3.DistanceSquared(m.position, ahead) > 4)
      })
    }
    for (const { v, p } of visible) {
      if (v.wagons) continue
      let m = this.trucks.get(v.id)
      if (!m) {
        m = this.addVehicle(p.loaded ? this.truck : this.truckEmpty, 'LKW ' + v.id)
        this.trucks.set(v.id, m)
      }
      this.drive(m, p.x * 4, base(p.x * 4, p.z * 4), p.z * 4)
      m.rotation.y = Math.atan2(p.dx, p.dz)
    }
  }
  private addVehicle(template: Mesh, name: string) {
    const m = template.createInstance(name),
      model = this.labVehicleModels.find(({ body }) => body === template)
    m.isVisible = true
    m.isPickable = false
    if (model) this.wheels.set(m, { model, placed: model.place(m), way: 0 })
    this.land.shadow.addShadowCaster(m)
    return m
  }
  // Vehicles always drive nose first, so the wheels turn forward by the way since the last picture.
  private drive(m: AbstractMesh, x: number, y: number, z: number) {
    const wheels = this.wheels.get(m),
      step = Math.hypot(x - m.position.x, z - m.position.z)
    m.position.set(x, y, z)
    if (!wheels || !step) return
    wheels.way += step
    wheels.model.animate(wheels.placed, wheels.way, null)
  }
  // 0.9.7-B (D-72): stage -1 hides the field workshop decor; the decor rebuilds only when the stage changes.
  setWorkshopStage(stage: number, spec: World['spec'], ticks = 0) {
    this.decor.update(stage, spec)
    this.station?.update(ticks)
  }
  // D-91: open frames and lattice masts count as solid when the player aims at them. With an id: where the ray enters the
  // footprint of that building. Without: the nearest building whose core (1 m inside the footprint) it crosses.
  bodyOnRay(ray: Ray, limit: number, id?: number) {
    let best: { id: number; distance: number } | null = null
    const inset = id === undefined ? 1 : 0,
      units = id === undefined ? this.units : new Map([[id, this.units.get(id)]])
    for (const [key, unit] of units) {
      if (!unit || (id === undefined && frames.has(unit.building.kind))) continue
      const { x, z, kind } = unit.building,
        size = catalog[kind].size * 4
      if (Math.abs(x * 4 - ray.origin.x) > limit + size || Math.abs(z * 4 - ray.origin.z) > limit + size) continue
      const { minimumWorld, maximumWorld } = unit.mesh.getBoundingInfo().boundingBox
      let near = 0,
        far = Math.min(limit, best?.distance ?? Infinity)
      for (const [from, along, lo, hi] of [
        [ray.origin.x, ray.direction.x, x * 4 + inset, x * 4 + size - inset],
        [ray.origin.y, ray.direction.y, minimumWorld.y, maximumWorld.y],
        [ray.origin.z, ray.direction.z, z * 4 + inset, z * 4 + size - inset],
      ]) {
        const a = (lo - from) / (along || 1e-9),
          b = (hi - from) / (along || 1e-9)
        near = Math.max(near, Math.min(a, b))
        far = Math.min(far, Math.max(a, b))
      }
      if (near <= far) best = { id: key, distance: near }
    }
    return best
  }
  // V0.10 B05: eine Anlage über Regionsgrenzen ist sichtbar, sobald irgendeine Ecke ihres Grundrisses im sichtbaren
  // Bereich liegt (vorher zählte nur die Ankerzelle, wodurch eine hereinschauende Hälfte fehlte).
  private inView(b: Building) {
    const last = catalog[b.kind].size - 1
    return (
      this.regions.includes(b.x, b.z) ||
      this.regions.includes(b.x + last, b.z) ||
      this.regions.includes(b.x, b.z + last) ||
      this.regions.includes(b.x + last, b.z + last)
    )
  }
  sync(w: World, camera: Camera) {
    // V0.10 B05: die sichtbaren Regionen folgen der Weltbeschreibung des geladenen Stands.
    this.regions.use(w.spec)
    const viewChanged = this.regions.update(camera, this.owner !== w) || this.upperShownAs !== this.upperHidden
    this.upperShownAs = this.upperHidden
    if (this.owner !== w) {
      for (const { mesh: m } of this.units.values()) {
        this.disposeUnit(m)
      }
      this.units.clear()
      this.connections.clear()
      this.powerLines?.dispose()
      this.powerLines = null
      this.lineKey = ''
      this.revision = -1
      this.owner = w
    }
    if (!viewChanged && w.revision === this.revision) return
    this.revision = w.revision
    this.shown = w.sorted().filter((b) => this.inView(b) && !(this.upperHidden && (b.storey || b.kind === 'deck')))
    const changed: Building[] = []
    // D-50: a rail tile whose neighbours changed takes another rail axis, so it is rebuilt.
    const shown = new Set(this.shown)
    for (const [id, { mesh: m, building, key }] of this.units)
      if (!w.buildings.has(id) || !shown.has(building) || this.modelKey(w, building) !== key) {
        this.disposeUnit(m)
        this.units.delete(id)
        changed.push(building)
      }
    for (const b of this.shown)
      if (!this.units.has(b.id)) {
        this.requestLab(b.kind)
        const key = this.modelKey(w, b),
          m = this.templates.get(key)!.createInstance('Maschine ' + b.id)
        m.metadata = { building: b.id }
        m.isPickable = true
        this.position(m, b)
        // D-103: a building never moves, so its place is worked out once and not for every picture.
        m.freezeWorldMatrix()
        this.land.shadow.addShadowCaster(m)
        const moving = key === 'minerPilot' ? this.pilotMiner!.movingParts(m) : undefined
        if (moving) for (const part of [moving.head, moving.drill]) this.land.shadow.addShadowCaster(part)
        const lab = key.startsWith('lab:') ? this.labKinds.get(b.kind)!.place(m) : undefined
        for (const part of lab?.flat() ?? []) this.land.shadow.addShadowCaster(part)
        this.units.set(b.id, { mesh: m, building: b, key, moving, lab })
        changed.push(b)
      }
    this.connections.sync(w, changed, this.units)
    this.syncSeams(w)
    this.syncLines(w)
    this.syncSpills(w)
  }
  private disposeUnit(mesh: AbstractMesh) {
    // Imported moving parts are descendants of the body and leave the shadow map
    // and scene together with it, including during a region or world change.
    for (const child of mesh.getChildMeshes()) this.land.shadow.removeShadowCaster(child)
    const id = mesh.metadata?.building
    this.pilotLights.get(id)?.dispose()
    this.pilotLights.delete(id)
    this.land.shadow.removeShadowCaster(mesh)
    mesh.dispose()
  }
  // One flat puddle per spill cell, coloured by its largest fluid. Not pickable, so E still aims at the floor.
  private syncSpills(w: World) {
    for (const m of this.puddles) m.dispose()
    const width = w.spec.width
    this.puddles = [...w.spills].filter(([key]) => this.regions.includes(key % width, Math.floor(key / width))).map(([key, bag]) => {
      const main = (Object.keys(bag) as Fluid[]).reduce((a, f) => ((bag[f] ?? 0) > (bag[a] ?? 0) ? f : a))
      if (!this.puddleMaterials.has(main))
        this.puddleMaterials.set(main, material(this.scene, 'Lache ' + main, puddleColour[main] ?? '#4a3b2a'))
      const m = CreateBox('Lache', { width: 3.4, height: 0.1, depth: 3.4 }, this.scene),
        px = (key % width) * 4 + 2,
        pz = Math.floor(key / width) * 4 + 2
      m.position.set(px, ground(w.spec, px, pz) + 0.05, pz)
      m.material = this.puddleMaterials.get(main)!
      m.isPickable = false
      return m
    })
  }
  preview(p: Placement | null, ok = false) {
    this.previewLine(p ? [p] : [], p && !ok ? [0] : [])
    this.ring.setEnabled((!this.owner?.foundations && p?.kind === 'generator') || p?.kind === 'power_pole')
    this.ring.scaling.setAll(p?.kind === 'power_pole' ? 0.5 : 1)
    if (p) {
      const c = this.centre(p)
      this.ring.position.set(c.x, this.base(c.x, c.z) + (p.storey ?? 0) * 4, c.z)
    }
    this.showArea(p?.kind === 'power_pole' ? p : null)
    return this.connections.preview(this.owner, p, ok)
  }
  // 0.9.6-C: ghosts of a straight line, one per cell. Invalid cells (indices in `invalid`) are red with an X.
  // Each ghost shows its outputs as flat arrows on top. Only the ghosts change; placed buildings never get arrows.
  previewLine(ps: Placement[], invalid: number[]) {
    this.ring.setEnabled(false)
    this.showArea(null)
    const key = ps.map((p) => [this.modelKey(null, p), p.x, p.z, p.rotation, p.left].join(',')).join(';') + '|' + invalid.join(',')
    if (key === this.previewKey) return
    this.previewKey = key
    this.connections.preview(this.owner, null, false)
    let arrowCount = 0,
      crossCount = 0
    ps.forEach((p, i) => {
      const kind = this.modelKey(null, p)
      if (this.ghostKinds[i] !== kind) {
        this.ghosts[i]?.dispose()
        this.ghosts[i] = this.ghostOf(p)
        this.ghostKinds[i] = kind
      }
      const ghost = this.ghosts[i]
      ghost.setEnabled(true)
      this.position(ghost, p)
      ghost.material = invalid.includes(i) ? this.red : this.green
      ghost.computeWorldMatrix(true)
      const top = ghost.getBoundingInfo().boundingBox.maximumWorld.y,
        c = this.centre(p)
      for (const port of outPorts(p)) {
        const [dx, dz] = directions[port.dir]
        const arrow = (this.arrows[arrowCount] ??= this.arrowShape.clone('Vorschaupfeil')!)
        arrow.setEnabled(true)
        arrow.position.set(port.x * 4 + 2 + dx * 1.2, top + 0.1, port.z * 4 + 2 + dz * 1.2)
        arrow.rotation.y = (port.dir * Math.PI) / 2
        arrowCount++
      }
      if (invalid.includes(i)) {
        const cross = (this.crosses[crossCount] ??= this.crossShape.clone('Sperrkreuz')!)
        cross.setEnabled(true)
        cross.position.set(c.x, top + 1.6, c.z)
        crossCount++
      }
    })
    for (let k = arrowCount; k < this.arrows.length; k++) this.arrows[k].setEnabled(false)
    for (let k = crossCount; k < this.crosses.length; k++) this.crosses[k].setEnabled(false)
    for (let i = ps.length; i < this.ghosts.length; i++) this.ghosts[i].setEnabled(false)
  }
  // Ghost of one placement: the classic or concept model, with its fluid flanges as own meshes so the tint does not hide them.
  private ghostOf(p: Placement) {
    const ghost = this.model(p).clone('Bauvorschau')!
    ghost.isVisible = true
    // Kit models carry their colours in the vertices; the ghost shows only its tint.
    ghost.useVertexColors = false
    ghost.isPickable = false
    for (const { x, z, side } of fluidMarkers(p.kind, p.left)) {
      const flange = CreateCylinder('Fluidanschluss', { diameter: 0.95, height: 0.14, tessellation: 12 }, this.scene)
      flange.parent = ghost
      flange.position.set(x, 0.9, z)
      layPipe(flange, side)
      flange.material = this.flange
      flange.isPickable = false
    }
    return ghost
  }
  // 0.7.2 (D-57, N2): the supply area of a pole, while it is placed or inspected.
  showArea(p: Placement | null) {
    this.area.setEnabled(Boolean(p) && !this.owner?.foundations)
    if (p) {
      const c = this.centre(p)
      this.area.position.set(c.x, this.base(c.x, c.z) + 0.12, c.z)
    }
  }
  // 0.9.6-D: one outline per building (the area demolition preview); extra outlines are cloned on demand and hidden when unused.
  markRemovals(ids: number[], blocked = false) {
    const targets = ids.flatMap((id) => this.units.get(id)?.mesh ?? [])
    while (this.removalOutlines.length < targets.length)
      this.removalOutlines.push(bendLine(this.removalOutline.clone('Abrissziel', null)))
    this.removalOutlines.forEach((outline, i) => {
      const target = targets[i]
      outline.setEnabled(Boolean(target))
      if (!target) return
      target.computeWorldMatrix()
      const bounds = target.getHierarchyBoundingVectors()
      outline.position.copyFrom(bounds.min.add(bounds.max).scale(0.5))
      outline.scaling.set(
        bounds.max.x - bounds.min.x + 0.08,
        bounds.max.y - bounds.min.y + 0.08,
        bounds.max.z - bounds.min.z + 0.08,
      )
      outline.color = blocked ? this.blockedColor : this.removalColor
    })
  }
}
