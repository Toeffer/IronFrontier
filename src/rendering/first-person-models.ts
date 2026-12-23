import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder'
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder'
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
  const saffron = surface('Arbeitsorange', '#C87937')
  const leather = surface('Handschuhleder', '#403D36')
  const rubber = surface('Gummigriff', '#20272B')
  const seam = surface('Nahtband', '#A78C65')
  const gunmetal = surface('Gussstahl', '#404D52', 0.22, 43)
  const steel = surface('Werkzeugstahl', '#829398', 0.42, 68)
  const copper = surface('Kupfer', '#B26F3C', 0.32, 48)
  const cable = surface('Kabelisolierung', '#494B47')
  const materials = [canvas, saffron, leather, rubber, seam, gunmetal, steel, copper, cable]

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
    forearm.cylinder(0.151, 0.147, 0.053, [0, 0.367, 0], saffron, [0, 0, 0], 14)
    forearm.cylinder(0.153, 0.151, 0.012, [0, 0.334, 0], seam, [0, 0, 0], 14)
    forearm.finish()

    const glove = new Parts(wrist)
    glove.ellipsoid([0.115, 0.081, 0.09], [0, 0.003, 0.024], leather)
    glove.ellipsoid([0.142, 0.089, 0.17], [0, 0.001, 0.078], leather)
    glove.box([0.105, 0.021, 0.072], [side * 0.003, 0.044, 0.067], saffron, [-0.07, side * 0.12, 0])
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

  const hammer = node('Hammer', right.wrist)
  hammer.position.set(-0.027, -0.035, 0.125)
  const hammerParts = new Parts(hammer)
  hammerParts.cylinder(0.042, 0.034, 0.405, [0, 0.077, 0], gunmetal)
  hammerParts.cylinder(0.059, 0.055, 0.167, [0, -0.055, 0], rubber)
  for (let i = 0; i < 5; i++)
    hammerParts.cylinder(0.062, 0.062, 0.007, [0, -0.118 + i * 0.026, 0], leather)
  hammerParts.cylinder(0.064, 0.062, 0.015, [0, -0.139, 0], saffron)
  hammerParts.cylinder(0.058, 0.082, 0.063, [0, 0.219, 0], saffron)
  hammerParts.box([0.105, 0.104, 0.227], [0, 0.273, 0.008], gunmetal)
  hammerParts.cylinder(0.118, 0.122, 0.046, [0, 0.273, 0.12], steel, [Math.PI / 2, 0, 0], 8)
  hammerParts.cylinder(0.107, 0.097, 0.043, [0, 0.273, -0.12], steel, [-Math.PI / 2, 0, 0], 8)
  hammerParts.box([0.063, 0.011, 0.092], [0, 0.327, 0.01], steel)
  hammerParts.finish()

  const chisel = node('Meißel', left.wrist)
  chisel.position.set(0.026, -0.025, 0.13)
  chisel.rotation.x = 0.8
  const chiselParts = new Parts(chisel)
  chiselParts.cylinder(0.038, 0.038, 0.268, [0, 0.025, 0], gunmetal, [0, 0, 0], 6)
  chiselParts.cylinder(0.052, 0.05, 0.074, [0, -0.018, 0], rubber)
  chiselParts.cylinder(0.087, 0.081, 0.026, [0, 0.034, 0], saffron)
  chiselParts.cylinder(0.041, 0.05, 0.029, [0, -0.116, 0], steel, [0, 0, 0], 8)
  chiselParts.cylinder(0.043, 0.008, 0.087, [0, 0.196, 0], steel, [0, 0, 0], 4)
  chiselParts.finish()

  const spool = node('Kabelrolle', left.wrist)
  spool.position.set(0.032, 0.09, 0.137)
  const spoolParts = new Parts(spool)
  const axle: Point = [0, 0, Math.PI / 2]
  spoolParts.cylinder(0.215, 0.215, 0.127, [0, 0, 0], cable, axle, 18)
  for (let i = -2; i <= 2; i++)
    spoolParts.ring(0.215, 0.014, [i * 0.024, 0, 0], cable, axle)
  for (const side of [-1, 1]) {
    spoolParts.cylinder(0.275, 0.275, 0.019, [side * 0.081, 0, 0], gunmetal, axle, 18)
    spoolParts.ring(0.247, 0.02, [side * 0.094, 0, 0], saffron, axle)
    spoolParts.cylinder(0.066, 0.066, 0.028, [side * 0.095, 0, 0], steel, axle, 8)
    for (let spoke = 0; spoke < 6; spoke++) {
      const a = spoke * Math.PI / 3
      spoolParts.box([0.018, 0.064, 0.016], [side * 0.098, Math.cos(a) * 0.067, Math.sin(a) * 0.067], steel, [a, 0, 0])
    }
  }
  spoolParts.finish()

  const plug = node('Kabelende', right.wrist)
  plug.position.set(-0.026, -0.018, 0.147)
  const plugParts = new Parts(plug)
  const forward: Point = [Math.PI / 2, 0, 0]
  plugParts.cylinder(0.033, 0.034, 0.152, [0, 0, -0.031], cable, forward)
  plugParts.cylinder(0.064, 0.064, 0.074, [0, 0, 0.049], rubber, forward, 8)
  plugParts.cylinder(0.067, 0.067, 0.018, [0, 0, 0.078], saffron, forward, 8)
  plugParts.cylinder(0.048, 0.048, 0.037, [0, 0, 0.102], steel, forward, 8)
  plugParts.box([0.012, 0.011, 0.025], [-0.009, 0, 0.126], copper)
  plugParts.box([0.012, 0.011, 0.025], [0.009, 0, 0.126], copper)
  plugParts.finish()

  // D-80 A: the hand drill (industrial profile, stage 4) replaces hammer and chisel: pistol grip in the right hand,
  // body and chuck pointing forward; the bit is its own node so it can spin.
  const drill = node('Handbohrer', right.wrist)
  drill.position.set(-0.027, -0.035, 0.125)
  const drillParts = new Parts(drill)
  drillParts.cylinder(0.05, 0.056, 0.17, [0, -0.02, 0], rubber)
  for (let i = 0; i < 4; i++) drillParts.cylinder(0.059, 0.059, 0.007, [0, -0.085 + i * 0.03, 0], leather)
  drillParts.box([0.09, 0.11, 0.25], [0, 0.115, 0.03], saffron)
  drillParts.box([0.094, 0.03, 0.2], [0, 0.18, 0.02], gunmetal)
  drillParts.box([0.03, 0.05, 0.03], [0, 0.04, 0.07], steel)
  drillParts.cylinder(0.05, 0.05, 0.06, [0, 0.115, 0.18], gunmetal, [Math.PI / 2, 0, 0], 8)
  drillParts.cylinder(0.034, 0.044, 0.045, [0, 0.115, 0.23], steel, [Math.PI / 2, 0, 0], 8)
  drillParts.finish()
  const bit = node('Bohrspitze', drill)
  bit.position.set(0, 0.115, 0.25)
  const bitParts = new Parts(bit)
  bitParts.cylinder(0.014, 0.014, 0.13, [0, 0, 0.065], steel, [Math.PI / 2, 0, 0], 6)
  bitParts.cylinder(0.003, 0.014, 0.03, [0, 0, 0.145], steel, [Math.PI / 2, 0, 0], 6)
  bitParts.finish()

  return { left, right, hammer, chisel, drill, bit, spool, plug, materials }
}
