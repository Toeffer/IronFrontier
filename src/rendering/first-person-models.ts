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
    const elbow = new Vector3(side * 0.55, -0.58, 0.48)
    const sleeveRotation = Quaternion.Identity()
    sleeve.rotationQuaternion = sleeveRotation
    // The sleeve runs from a camera-local elbow below the viewport to the
    // separately articulated wrist. Model its length along local +Y.
    const forearm = new Parts(sleeve)
    forearm.cylinder(0.171, 0.118, 0.96, [0, -0.025, 0], canvas, [0, 0, 0], 14)
    forearm.cylinder(0.143, 0.123, 0.149, [0, 0.431, 0], rubber, [0, 0, 0], 14)
    forearm.cylinder(0.151, 0.147, 0.053, [0, 0.367, 0], accent, [0, 0, 0], 14)
    forearm.cylinder(0.153, 0.151, 0.012, [0, 0.334, 0], seam, [0, 0, 0], 14)
    forearm.finish()

    const glove = new Parts(wrist)
    glove.ellipsoid([0.115, 0.081, 0.09], [0, 0.003, 0.024], leather)
    glove.ellipsoid([0.142, 0.089, 0.17], [0, 0.001, 0.078], leather)
    glove.box([0.105, 0.021, 0.072], [side * 0.003, 0.044, 0.067], accent, [-0.07, side * 0.12, 0])
    glove.box([0.074, 0.008, 0.012], [side * 0.003, 0.055, 0.058], seam, [-0.07, side * 0.12, 0])
    glove.ellipsoid([0.049, 0.044, 0.091], [-side * 0.061, -0.017, 0.098], leather, [0.24, side * 0.48, 0])
    glove.finish()

    const fingers = node(label + ' · Finger', wrist)
    fingers.position.z = 0.115
    const digits = new Parts(fingers)
    for (const [x, length] of [[-0.049, 0.077], [-0.016, 0.089], [0.017, 0.083], [0.049, 0.071]]) {
      digits.ellipsoid([0.037, 0.044, length], [x, -0.014, length * 0.35], leather)
      digits.ellipsoid([0.031, 0.027, length * 0.43], [x, 0.009, length * 0.29], rubber)
    }
    digits.finish()
    return { wrist, fingers, sleeve, elbow, sleeveRotation }
  }

  const left = arm('Linker Handschuh', -1)
  const right = arm('Rechter Handschuh', 1)

  const forward: Point = [Math.PI / 2, 0, 0]

  // Compact breaker: grip bow behind, piston housing in line with the hand, red bellows for the recoil, chisel in the nose.
  const hammer = node('Presslufthammer', right.wrist)
  hammer.position.set(-0.027, -0.02, 0.125)
  hammer.scaling.setAll(1.42)
  const hammerParts = new Parts(hammer)
  hammerParts.cylinder(0.046, 0.044, 0.13, [0, 0, 0], rubber)
  for (let i = 0; i < 4; i++) hammerParts.cylinder(0.05, 0.05, 0.007, [0, -0.045 + i * 0.03, 0], leather)
  for (const side of [-1, 1]) {
    hammerParts.box([0.042, 0.03, 0.115], [0, side * 0.071, 0.034], gunmetal, [side * 0.16, 0, 0])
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
  spool.position.set(0.032, 0.09, 0.137)
  const spoolParts = new Parts(spool)
  const axle: Point = [0, 0, Math.PI / 2]
  spoolParts.cylinder(0.262, 0.262, 0.05, [0, 0, 0], gunmetal, axle, 24)
  spoolParts.cylinder(0.268, 0.268, 0.018, [0, 0, 0], accent, axle, 24)
  for (const side of [-1, 1]) {
    spoolParts.cylinder(0.236, 0.236, 0.036, [side * 0.042, 0, 0], shell, axle, 24)
    for (let i = 0; i < 3; i++) spoolParts.ring(0.12 + i * 0.03, 0.014, [side * 0.06, 0, 0], i % 2 ? cable : copper, axle)
    spoolParts.cylinder(0.076, 0.07, 0.022, [side * 0.066, 0, 0], gunmetal, axle, 14)
    spoolParts.ring(0.082, 0.007, [side * 0.07, 0, 0], lit, axle)
    spoolParts.cylinder(0.032, 0.032, 0.03, [side * 0.068, 0, 0], accent, axle, 10)
    for (let spoke = 0; spoke < 3; spoke++) {
      const a = (spoke * Math.PI * 2) / 3 + 0.5
      spoolParts.box([0.014, 0.075, 0.016], [side * 0.064, Math.cos(a) * 0.073, Math.sin(a) * 0.073], shell, [a, 0, 0])
    }
  }
  spoolParts.box([0.034, 0.022, 0.05], [0, 0.138, -0.03], gunmetal)
  spoolParts.box([0.024, 0.012, 0.004], [0, 0.14, -0.057], lit)
  spoolParts.cylinder(0.05, 0.036, 0.06, [0, -0.1, 0.105], gunmetal, [Math.PI * 0.72, 0, 0], 10)
  spoolParts.finish()

  // Magnetic coupling with three flat contacts.
  const plug = node('Kabelende', right.wrist)
  plug.position.set(-0.026, -0.018, 0.147)
  const plugParts = new Parts(plug)
  plugParts.cylinder(0.033, 0.034, 0.152, [0, 0, -0.031], cable, forward)
  plugParts.box([0.05, 0.058, 0.09], [0, 0.004, 0.052], gunmetal)
  for (const side of [-1, 1]) plugParts.box([0.024, 0.048, 0.074], [side * 0.026, 0.004, 0.054], shell)
  plugParts.box([0.018, 0.006, 0.034], [0, 0.035, 0.046], accent)
  plugParts.box([0.07, 0.054, 0.005], [0, 0.004, 0.099], lit)
  plugParts.box([0.062, 0.046, 0.02], [0, 0.004, 0.111], gunmetal)
  for (const x of [-0.019, 0, 0.019]) plugParts.box([0.009, 0.026, 0.02], [x, 0.004, 0.128], copper)
  plugParts.finish()

  // D-80 A: the hand drill (industrial profile, stage 4) replaces the breaker: pistol grip in the right hand, open windings
  // and a guard ring in front. Chuck and auger are one node, so the flight always turns with its shaft.
  const drill = node('Handbohrer', right.wrist)
  drill.position.set(-0.027, -0.035, 0.125)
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
  drillParts.finish()
  const bit = node('Bohrspitze', drill)
  bit.position.set(0, 0.115, 0.142)
  const bitParts = new Parts(bit)
  bitParts.cylinder(0.038, 0.03, 0.034, [0, 0, 0.012], gunmetal, forward, 6)
  bitParts.cylinder(0.014, 0.008, 0.18, [0, 0, 0.115], steel, forward, 8)
  bitParts.auger(0.017, 0.032, 0.03, 0.2, steel)
  bitParts.finish()

  return { left, right, hammer, chisel, drill, bit, spool, plug, materials }
}
