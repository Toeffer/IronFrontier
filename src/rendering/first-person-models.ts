import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder'
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder'
import { CreateRibbon } from '@babylonjs/core/Meshes/Builders/ribbonBuilder'
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder'

type Point = [x: number, y: number, z: number]

// Keep the viewmodel together in a depth-cleared rendering group. World picking
// and shadows never use these camera-local surfaces.
class Parts {
  private readonly groups = new Map<StandardMaterial, Mesh[]>()

  constructor(private readonly parent: TransformNode) {}

  private add(mesh: Mesh, position: Point, rotation: Point, material: StandardMaterial) {
    mesh.material = material
    mesh.position.set(...position)
    mesh.rotation.set(...rotation)
    const siblings = this.groups.get(material)
    if (siblings) siblings.push(mesh)
    else this.groups.set(material, [mesh])
  }

  box(size: Point, position: Point, material: StandardMaterial, rotation: Point = [0, 0, 0]) {
    const [width, height, depth] = size
    this.add(CreateBox('', { width, height, depth }, this.parent.getScene()), position, rotation, material)
  }

  ellipsoid(size: Point, position: Point, material: StandardMaterial, rotation: Point = [0, 0, 0]) {
    const [diameterX, diameterY, diameterZ] = size
    const mesh = CreateSphere('', { diameterX, diameterY, diameterZ, segments: 5 }, this.parent.getScene())
    this.add(mesh, position, rotation, material)
  }

  cylinder(
    diameter: number, top: number, height: number, position: Point,
    material: StandardMaterial, rotation: Point = [0, 0, 0], tessellation = 10,
  ) {
    const mesh = CreateCylinder(
      '', { diameterBottom: diameter, diameterTop: top, height, tessellation }, this.parent.getScene(),
    )
    this.add(mesh, position, rotation, material)
  }

  ring(diameter: number, thickness: number, position: Point, material: StandardMaterial, rotation: Point) {
    const mesh = CreateTorus('', { diameter, thickness, tessellation: 18 }, this.parent.getScene())
    this.add(mesh, position, rotation, material)
  }

  // Flight of a drill round the z axis from z0 to z1, thinning out over the last third.
  auger(radius: number, pitch: number, z0: number, z1: number, material: StandardMaterial) {
    const steps = Math.ceil(((z1 - z0) / pitch) * 14),
      inner: Vector3[] = [],
      outer: Vector3[] = []
    for (let i = 0; i <= steps; i++) {
      const z = z0 + ((z1 - z0) * i) / steps,
        a = ((z - z0) / pitch) * Math.PI * 2,
        r = radius * Math.min(1, 0.15 + ((z1 - z) / (z1 - z0)) * 2.6)
      inner.push(new Vector3(Math.cos(a) * 0.003, Math.sin(a) * 0.003, z))
      outer.push(new Vector3(Math.cos(a) * r, Math.sin(a) * r, z))
    }
    this.add(CreateRibbon('', { pathArray: [inner, outer], sideOrientation: Mesh.DOUBLESIDE }, this.parent.getScene()), [0, 0, 0], [0, 0, 0], material)
  }

  // A rounded limb between two points: a tapered shaft with a ball at each joint.
  limb(from: Vector3, to: Vector3, d1: number, d2: number, material: StandardMaterial) {
    const along = to.subtract(from),
      length = along.length(),
      middle = from.add(to).scaleInPlace(0.5)
    const shaft = CreateCylinder('', { diameterBottom: d1, diameterTop: d2, height: length, tessellation: 12 }, this.parent.getScene())
    this.add(shaft, [middle.x, middle.y, middle.z], [0, 0, 0], material)
    shaft.rotationQuaternion = Quaternion.FromUnitVectorsToRef(Vector3.UpReadOnly, along.scaleInPlace(1 / length), new Quaternion())
    this.ellipsoid([d1, d1, d1], [from.x, from.y, from.z], material)
    this.ellipsoid([d2, d2, d2], [to.x, to.y, to.z], material)
  }

  finish() {
    for (const [material, meshes] of this.groups) {
      const mesh = meshes.length === 1 ? meshes[0] : Mesh.MergeMeshes(meshes)!
      mesh.name = this.parent.name + ' · ' + material.name
      mesh.parent = this.parent
      mesh.renderingGroupId = 2
      mesh.isPickable = false
    }
  }
}

/**
 * A closed hand round a bar. Hand frame: origin at the wrist, +z towards the fingers, thumb up, back of the hand outwards.
 * The bar runs along local Y through `gripCentre`, so a tool whose handle lies on its own Y axis sits in the fist.
 */
export const gripCentre = (side: -1 | 1, radius: number) => new Vector3(-side * 0.012, 0, 0.066 + radius)
const fingerStep = 0.0275

// pilot: the stronger sun of the new look would burn the pale tool steel out.
export function firstPersonModels(rig: TransformNode, pilot = false) {
  const scene = rig.getScene()
  function surface(name: string, tint: string, sheen = 0.06, power = 26) {
    const material = new StandardMaterial(name, scene)
    material.diffuseColor = Color3.FromHexString(tint).scale(pilot ? 0.62 : 1)
    if (pilot) sheen *= 0.3
    material.emissiveColor = material.diffuseColor.scale(0.13)
    material.specularColor.set(sheen, sheen, sheen)
    material.specularPower = power
    material.fogEnabled = false
    return material
  }

  const canvas = surface('Ärmel', '#263A3D')
  // White shells, graphite and oxide red: the colours of the buildings.
  const accent = surface('Akzentrot', '#A8402F')
  const shell = surface('Keramik', '#D6D8D2', 0.12, 40)
  const lit = surface('Anzeige', '#7FE8CC')
  lit.emissiveColor = lit.diffuseColor.scale(0.85)
  const winding = surface('Wicklung', '#5B83A6', 0.3, 50)
  const leather = surface('Handschuhleder', '#403D36')
  const rubber = surface('Gummigriff', '#20272B')
  const seam = surface('Nahtband', '#A78C65')
  const gunmetal = surface('Gussstahl', '#404D52', 0.22, 43)
  const steel = surface('Werkzeugstahl', '#829398', 0.42, 68)
  const copper = surface('Kupfer', '#B26F3C', 0.32, 48)
  const cable = surface('Kabelisolierung', '#494B47')
  const materials = [canvas, accent, leather, rubber, seam, gunmetal, steel, copper, cable, shell, lit, winding]

  function node(name: string, parent: TransformNode) {
    const result = new TransformNode(name, scene)
    result.parent = parent
    return result
  }

  function arm(label: string, side: -1 | 1) {
    const wrist = node(label + ' · Handgelenk', rig)
    const sleeve = node(label + ' · Unterarm', rig)
    const elbow = new Vector3(side * 0.5, -0.56, 0.3)
    const sleeveRotation = Quaternion.Identity()
    sleeve.rotationQuaternion = sleeveRotation
    // The sleeve runs from a camera-local elbow below the viewport to the
    // separately articulated wrist. Model its length along local +Y.
    const forearm = new Parts(sleeve)
    forearm.cylinder(0.142, 0.094, 0.96, [0, -0.025, 0], canvas, [0, 0, 0], 14)
    forearm.cylinder(0.118, 0.092, 0.149, [0, 0.431, 0], rubber, [0, 0, 0], 14)
    forearm.cylinder(0.126, 0.122, 0.053, [0, 0.367, 0], accent, [0, 0, 0], 14)
    forearm.cylinder(0.128, 0.126, 0.012, [0, 0.334, 0], seam, [0, 0, 0], 14)
    forearm.finish()

    // Empty hand: fingers hang a little bent; two joints close them (gathering).
    const open = node(label + ' · offen', wrist)
    const palm = new Parts(open)
    const back = (parts: Parts, knuckles: Vector3[]) => {
      // Four bones under one glove, a soft pad on the palm side and the plate on the back of the hand.
      knuckles.forEach((k, i) => parts.limb(new Vector3(side * 0.006, (1.5 - i) * 0.017, 0.008), k, 0.047, 0.035, leather))
      const middle = knuckles[1].add(knuckles[2]).scaleInPlace(0.5)
      parts.ellipsoid([0.05, 0.1, 0.1], [middle.x * 0.5 - side * 0.002, -0.002, middle.z * 0.52], leather)
      const yaw = Math.atan2(middle.x - side * 0.006, middle.z - 0.008)
      parts.box([0.011, 0.07, 0.056], [middle.x * 0.56 + side * 0.0235, 0, middle.z * 0.56], accent, [0, yaw, 0])
      parts.box([0.006, 0.05, 0.01], [middle.x * 0.5 + side * 0.029, 0, middle.z * 0.5], seam, [0, yaw, 0])
      for (const k of knuckles) parts.ellipsoid([0.026, 0.026, 0.034], [k.x + side * 0.007, k.y, k.z], rubber)
    }
    // The ball of the thumb belongs to the palm; only two short joints stand free and end beside the first finger joint.
    const thumb = (parts: Parts, [root, base, joint, tip]: Vector3[]) => {
      parts.limb(root, base, 0.056, 0.043, leather)
      parts.limb(base, joint, 0.036, 0.032, leather)
      parts.limb(joint, tip, 0.032, 0.026, leather)
    }
    const row = [0, 1, 2, 3].map((i) => new Vector3(side * 0.01, (1.5 - i) * fingerStep, 0.108 - Math.abs(i - 1) * 0.006))
    back(palm, row)
    thumb(palm, [[-0.004, 0.014, 0.024], [-0.02, 0.038, 0.054], [-0.03, 0.05, 0.084], [-0.03, 0.051, 0.11]].map(([x, y, z]) => new Vector3(side * x, y, z)))
    palm.finish()

    const fingers = node(label + ' · Finger', open)
    fingers.position.set(row[0].x, 0, 0.104)
    const tips = node(label + ' · Fingerspitzen', fingers)
    tips.position.z = 0.046
    const roots = new Parts(fingers),
      ends = new Parts(tips)
    row.forEach((k, i) => {
      const long = [0.94, 1.04, 1, 0.84][i],
        z = k.z - 0.104
      roots.limb(new Vector3(0, k.y, z), new Vector3(0, k.y * 0.98, 0.046 * long), 0.032, 0.029, leather)
      const bend = new Vector3(-side * 0.011, k.y * 0.96, 0.034 * long)
      ends.limb(new Vector3(0, k.y * 0.98, 0.046 * (long - 1)), bend, 0.029, 0.027, leather)
      ends.limb(bend, new Vector3(-side * 0.03, k.y * 0.95, 0.056 * long), 0.027, 0.023, leather)
      ends.ellipsoid([0.02, 0.022, 0.026], [-side * 0.016, k.y * 0.955, 0.045 * long], rubber)
    })
    roots.finish()
    ends.finish()

    const fists: TransformNode[] = []
    function fist(name: string, radius: number) {
      const closed = node(label + ' · ' + name, wrist)
      const parts = new Parts(closed)
      const c = gripCentre(side, radius),
        ring = radius + 0.0135
      // Angle round the bar: 0 towards the wrist, 90 on the outside, 180 in front, 270 on the palm side.
      const at = (degrees: number, lift: number, y: number) => {
        const a = (degrees * Math.PI) / 180
        return new Vector3(c.x + side * Math.sin(a) * (ring + lift), y, c.z - Math.cos(a) * (ring + lift))
      }
      const knuckles = [0, 1, 2, 3].map((i) => at(98 - Math.abs(i - 1) * 3, 0.01, (1.5 - i) * fingerStep))
      back(parts, knuckles)
      // Heel of the hand: fills the space between wrist and bar.
      parts.ellipsoid([0.066, 0.104, 0.05], [c.x + side * 0.016, -0.006, c.z - ring - 0.004], leather)
      knuckles.forEach((k, i) => {
        const long = [0.96, 1.03, 1, 0.9][i],
          joints = [k, at(98 + 66 * long, 0.005, k.y), at(98 + 132 * long, 0.001, k.y * 0.98), at(98 + 186 * long, 0, k.y * 0.96)]
        for (let j = 0; j < 3; j++) parts.limb(joints[j], joints[j + 1], 0.031 - j * 0.0025, 0.0285 - j * 0.0025, leather)
        parts.ellipsoid([0.024, 0.023, 0.024], [joints[1].x + side * 0.004, k.y, joints[1].z + 0.006], rubber)
      })
      // The joints keep their length on every bar: a thick one is simply not reached round as far.
      const turn = (length: number) => (length / ring) * (180 / Math.PI) * 0.88
      const joint = -24 - turn(0.033)
      thumb(parts, [new Vector3(0, 0.014, 0.022), at(-24, 0.008, 0.046), at(joint, 0.005, 0.056), at(joint - turn(0.026), 0.002, 0.054)])
      parts.finish()
      closed.setEnabled(false)
      fists.push(closed)
      return closed
    }
    // Null: the open hand.
    const hold = (grip: TransformNode | null) => {
      open.setEnabled(!grip)
      for (const f of fists) f.setEnabled(f === grip)
    }
    return { side, wrist, fingers, tips, sleeve, elbow, sleeveRotation, fist, hold }
  }

  const left = arm('Linker Handschuh', -1)
  const right = arm('Rechter Handschuh', 1)

  const forward: Point = [Math.PI / 2, 0, 0]

  /**
   * A bar that stands off a tool to the left, `drop` radians below level, and the node the left hand closes round:
   * its Y axis is the bar with the thumb towards the tool, its Z axis points the way the tool does.
   */
  function sideHandle(tool: TransformNode, parts: Parts, root: Vector3, drop: number, gap: number, length: number, radius: number) {
    const out = new Vector3(-Math.cos(drop), -Math.sin(drop), 0),
      on = (d: number) => root.add(out.scale(d)),
      bar = (from: number, to: number, r: number, material: StandardMaterial) => {
        const m = on((from + to) / 2)
        parts.cylinder(r * 2, r * 2, to - from, [m.x, m.y, m.z], material, [0, 0, Math.PI / 2 + drop], 14)
      }
    parts.cylinder(0.128, 0.128, 0.022, [root.x, root.y, root.z], gunmetal, [Math.PI / 2, 0, 0], 18)
    bar(0.05, gap + 0.012, radius * 0.72, gunmetal)
    bar(gap, gap + 0.008, radius * 1.5, accent)
    bar(gap, gap + length, radius, rubber)
    for (let i = 0; i < 5; i++) bar(gap + 0.02 + i * 0.021, gap + 0.026 + i * 0.021, radius * 1.06, leather)
    bar(gap + length, gap + length + 0.008, radius * 1.35, accent)
    const grip = node(tool.name + ' · Seitengriff', tool)
    grip.position.copyFrom(on(gap + length * 0.52))
    const up = out.scale(-1)
    grip.rotationQuaternion = Quaternion.RotationQuaternionFromAxis(Vector3.Cross(up, Vector3.Forward()), up, Vector3.Forward())
    return grip
  }

  // Compact breaker: grip bow behind, piston housing in line with the hand, red bellows for the recoil, chisel in the nose.
  const hammer = node('Presslufthammer', right.wrist)
  const size = 1.42
  hammer.position.copyFrom(gripCentre(1, 0.025 * size))
  hammer.scaling.setAll(size)
  const hammerParts = new Parts(hammer)
  hammerParts.cylinder(0.046, 0.044, 0.13, [0, 0, 0], rubber)
  for (let i = 0; i < 4; i++) hammerParts.cylinder(0.05, 0.05, 0.007, [0, -0.045 + i * 0.03, 0], leather)
  for (const side of [-1, 1]) {
    hammerParts.box([0.042, 0.022, 0.115], [0, side * 0.071, 0.034], gunmetal, [side * 0.12, 0, 0])
    hammerParts.box([0.026, 0.096, 0.128], [side * 0.03, 0.002, 0.146], shell)
    for (let i = 0; i < 4; i++) hammerParts.box([0.006, 0.034, 0.007], [side * 0.043, 0.02, 0.112 + i * 0.018], gunmetal)
    hammerParts.box([0.006, 0.012, 0.09], [side * 0.043, -0.026, 0.146], accent)
  }
  hammerParts.box([0.05, 0.124, 0.17], [0, 0, 0.147], gunmetal)
  hammerParts.box([0.016, 0.006, 0.09], [0, 0.064, 0.15], lit)
  hammerParts.box([0.014, 0.032, 0.014], [0, 0.02, 0.03], accent)
  hammerParts.cylinder(0.062, 0.05, 0.075, [0, 0, 0.267], gunmetal, forward, 12)
  for (let i = 0; i < 4; i++) hammerParts.cylinder(0.076 - i * 0.002, 0.076 - i * 0.002, 0.009, [0, 0, 0.243 + i * 0.016], accent, forward, 14)
  hammerParts.cylinder(0.054, 0.038, 0.04, [0, 0, 0.322], shell, forward, 12)
  hammerParts.cylinder(0.05, 0.05, 0.005, [0, 0, 0.304], lit, forward, 12)
  // Side handle for the left hand: a clamp round the nose of the housing, the bar points down and outwards.
  const hammerSide = sideHandle(hammer, hammerParts, new Vector3(0, 0, 0.216), 0.63, 0.06, 0.13, 0.021)
  hammerParts.finish()

  const chisel = node('Meißel', hammer)
  chisel.position.z = 0.34
  const chiselParts = new Parts(chisel)
  chiselParts.cylinder(0.021, 0.021, 0.16, [0, 0, 0.03], steel, forward, 8)
  chiselParts.cylinder(0.028, 0.028, 0.008, [0, 0, 0.035], gunmetal, forward, 8)
  chiselParts.box([0.036, 0.013, 0.05], [0, 0, 0.13], steel)
  chiselParts.finish()

  // Closed cassette: the coil shows through its window, a nozzle lays the cable.
  const spool = node('Kabelrolle', left.wrist)
  spool.position.copyFrom(gripCentre(-1, 0.024))
  const spoolParts = new Parts(spool)
  // Bow handle behind the cassette; the cassette itself stands in front of the knuckles.
  spoolParts.cylinder(0.048, 0.048, 0.15, [0, 0, 0], rubber)
  for (let i = 0; i < 5; i++) spoolParts.cylinder(0.051, 0.051, 0.006, [0, -0.05 + i * 0.025, 0], leather)
  for (const end of [-1, 1]) spoolParts.box([0.034, 0.02, 0.13], [0, end * 0.084, 0.048], gunmetal, [end * 0.12, 0, 0])
  const reel = node('Kassette', spool)
  reel.position.z = 0.205
  const reelParts = new Parts(reel)
  const axle: Point = [0, 0, Math.PI / 2]
  reelParts.cylinder(0.262, 0.262, 0.05, [0, 0, 0], gunmetal, axle, 24)
  reelParts.cylinder(0.268, 0.268, 0.018, [0, 0, 0], accent, axle, 24)
  for (const side of [-1, 1]) {
    reelParts.cylinder(0.236, 0.236, 0.036, [side * 0.042, 0, 0], shell, axle, 24)
    for (let i = 0; i < 3; i++) reelParts.ring(0.12 + i * 0.03, 0.014, [side * 0.06, 0, 0], i % 2 ? cable : copper, axle)
    reelParts.cylinder(0.076, 0.07, 0.022, [side * 0.066, 0, 0], gunmetal, axle, 14)
    reelParts.ring(0.082, 0.007, [side * 0.07, 0, 0], lit, axle)
    reelParts.cylinder(0.032, 0.032, 0.03, [side * 0.068, 0, 0], accent, axle, 10)
    for (let spoke = 0; spoke < 3; spoke++) {
      const a = (spoke * Math.PI * 2) / 3 + 0.5
      reelParts.box([0.014, 0.075, 0.016], [side * 0.064, Math.cos(a) * 0.073, Math.sin(a) * 0.073], shell, [a, 0, 0])
    }
  }
  reelParts.box([0.034, 0.022, 0.05], [0, 0.138, -0.03], gunmetal)
  reelParts.box([0.024, 0.012, 0.004], [0, 0.14, -0.057], lit)
  reelParts.cylinder(0.05, 0.036, 0.06, [0, -0.1, 0.105], gunmetal, [Math.PI * 0.72, 0, 0], 10)
  reelParts.finish()
  spoolParts.finish()

  // Coupling with a pistol grip, like a charging plug: the cable leaves the handle below, three flat contacts in front.
  const plug = node('Kabelende', right.wrist)
  plug.position.copyFrom(gripCentre(1, 0.023))
  const plugParts = new Parts(plug)
  plugParts.cylinder(0.044, 0.046, 0.15, [0, -0.01, 0], rubber)
  plugParts.cylinder(0.052, 0.048, 0.022, [0, -0.09, 0], gunmetal)
  plugParts.cylinder(0.026, 0.032, 0.05, [0, -0.12, 0], cable)
  plugParts.limb(new Vector3(0, -0.14, 0), new Vector3(0.012, -0.24, -0.05), 0.026, 0.026, cable)
  plugParts.limb(new Vector3(0.012, -0.24, -0.05), new Vector3(0.05, -0.46, -0.12), 0.026, 0.026, cable)
  plugParts.box([0.056, 0.056, 0.13], [0, 0.098, 0.034], gunmetal)
  for (const side of [-1, 1]) plugParts.box([0.018, 0.048, 0.104], [side * 0.026, 0.1, 0.032], shell)
  plugParts.box([0.022, 0.008, 0.05], [0, 0.128, 0.02], accent)
  plugParts.box([0.016, 0.03, 0.014], [0, 0.052, 0.027], accent)
  plugParts.box([0.072, 0.06, 0.006], [0, 0.098, 0.1], lit)
  plugParts.box([0.064, 0.052, 0.022], [0, 0.098, 0.113], gunmetal)
  for (const x of [-0.019, 0, 0.019]) plugParts.box([0.009, 0.028, 0.022], [x, 0.098, 0.132], copper)
  plugParts.finish()

  // D-80 A: the hand drill (industrial profile, stage 4) replaces the breaker: pistol grip in the right hand, open windings
  // and a guard ring in front. Chuck and auger are one node, so the flight always turns with its shaft.
  const drill = node('Handbohrer', right.wrist)
  drill.position.copyFrom(gripCentre(1, 0.0265))
  const drillParts = new Parts(drill)
  drillParts.cylinder(0.05, 0.056, 0.17, [0, -0.02, 0], rubber)
  drillParts.box([0.06, 0.036, 0.095], [0, -0.118, 0.004], shell)
  drillParts.box([0.062, 0.007, 0.097], [0, -0.098, 0.004], accent)
  drillParts.box([0.016, 0.036, 0.018], [0, 0.045, 0.036], accent)
  drillParts.cylinder(0.07, 0.076, 0.05, [0, 0.115, -0.035], shell, forward, 16)
  drillParts.cylinder(0.076, 0.066, 0.07, [0, 0.115, 0.025], shell, forward, 16)
  drillParts.cylinder(0.062, 0.062, 0.024, [0, 0.115, -0.066], gunmetal, forward, 16)
  drillParts.ring(0.048, 0.006, [0, 0.115, -0.079], lit, forward)
  drillParts.cylinder(0.05, 0.048, 0.085, [0, 0.115, 0.1], gunmetal, forward, 14)
  for (let i = 0; i < 4; i++) drillParts.ring(0.058, 0.012, [0, 0.115, 0.072 + i * 0.017], winding, forward)
  drillParts.ring(0.1, 0.01, [0, 0.115, 0.175], accent, forward)
  for (let i = 0; i < 3; i++) {
    const a = Math.PI / 2 + (i * Math.PI * 2) / 3
    drillParts.box([0.01, 0.01, 0.13], [Math.cos(a) * 0.044, 0.115 + Math.sin(a) * 0.044, 0.112], gunmetal)
  }
  const drillSide = sideHandle(drill, drillParts, new Vector3(0, 0.115, 0.064), 0.2, 0.062, 0.14, 0.024)
  drillParts.finish()
  const bit = node('Bohrspitze', drill)
  bit.position.set(0, 0.115, 0.142)
  const bitParts = new Parts(bit)
  bitParts.cylinder(0.038, 0.03, 0.034, [0, 0, 0.012], gunmetal, forward, 6)
  bitParts.cylinder(0.014, 0.008, 0.18, [0, 0, 0.115], steel, forward, 8)
  bitParts.auger(0.017, 0.032, 0.03, 0.2, steel)
  bitParts.finish()

  const grips = {
    hammer: { right: right.fist('Faust am Hammer', 0.025 * size), left: left.fist('Faust am Seitengriff', 0.021 * size), side: hammerSide, radius: 0.021 * size },
    drill: { right: right.fist('Faust am Bohrer', 0.0265), left: left.fist('Faust am Bohrergriff', 0.024), side: drillSide, radius: 0.024 },
    cable: { right: right.fist('Faust am Kabelende', 0.023), left: left.fist('Faust an der Kassette', 0.024) },
  }

  return { left, right, grips, hammer, chisel, drill, bit, spool, plug, materials }
}
