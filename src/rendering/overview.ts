import { sphereOf } from '../core/planet-ground'
import { atlasPlace, atlasSpot, crossSeam, turnBetween } from '../core/sphere'
import { bendLine } from './bend'
import { Camera } from '@babylonjs/core/Cameras/camera'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { CreateLines } from '@babylonjs/core/Meshes/Builders/linesBuilder'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import type { Scene } from '@babylonjs/core/scene'
import { ground } from '../core/terrain-access'
import { natural, LEGACY_WORLD, type WorldSpec } from '../core/world-spec'
import type { Pose } from '../core/terrain'
import type { Exploration } from '../simulation/exploration'
import { limits } from '../data/catalog'
import { fogBytes } from './groundmap'
import { Color3, Vector3 } from './landscape'

const clamp = (n: number, lower: number, upper: number) => Math.min(upper, Math.max(lower, n))
// V0.10 G01: Höhe des Kartennebels in Metern — über dem Gelände der neuen Welten, unter der Draufsichtkamera (60 m).
const FOG_HEIGHT = 52

// V0.10 A12: Zoomstufen bis zur längeren Weltkante. Bestand 96 × 96 mit 4 m → 32, 64, 128, 256, 384 m;
// eine 128 × 96-Welt endet bei 512 m.
export function zoomSpans(spec: WorldSpec = LEGACY_WORLD) {
  const planet = sphereOf(spec)
  if (planet) return [...[32, 64, 128, 256, 512, 1024].filter((s) => s < planet.radius), Math.ceil(planet.radius * 2.1)]
  const longest = Math.max(spec.width, spec.depth) * spec.cellMeters
  return [...[32, 64, 128, 256].filter((s) => s < longest), longest]
}

export class Overview {
  readonly camera: FreeCamera
  private readonly radius
  private readonly playerArrow
  private readonly fog: boolean
  private spans: number[]
  private mapWidth: number
  private mapDepth: number
  private level = 0
  // V0.10 G01: Kartennebel — ein Viereck über der ganzen Karte mit einem Texel je Zelle (fogBytes, G00).
  private readonly fogMesh: Mesh
  private readonly fogMaterial: StandardMaterial
  private fogTexture: RawTexture | null = null
  private fogSpec: WorldSpec | null = null
  private fogRevealed = -1

  constructor(private readonly scene: Scene, private spec: WorldSpec = LEGACY_WORLD) {
    this.fog = scene.fogEnabled
    this.spans = zoomSpans(spec)
    this.mapWidth = spec.width * spec.cellMeters
    this.mapDepth = spec.depth * spec.cellMeters
    this.camera = new FreeCamera('Draufsicht', new Vector3(this.mapWidth / 2, 60, this.mapDepth / 2), scene)
    this.camera.mode = Camera.ORTHOGRAPHIC_CAMERA
    this.camera.rotation.x = Math.PI / 2
    this.camera.minZ = 0.1
    this.camera.maxZ = 100
    this.radius = CreateLines(
      'Bauradius',
      {
        points: Array.from({ length: 97 }, (_, i) => {
          const angle = (i / 96) * 2 * Math.PI
          return new Vector3(Math.sin(angle) * limits.build, 0, Math.cos(angle) * limits.build)
        }),
      },
      scene,
    )
    this.playerArrow = CreateLines(
      'Spielerposition',
      {
        points: [
          new Vector3(0, 0, 1.55),
          new Vector3(0.95, 0, -0.85),
          new Vector3(0, 0, -0.48),
          new Vector3(-0.95, 0, -0.85),
          new Vector3(0, 0, 1.55),
        ],
      },
      scene,
    )
    bendLine(this.radius).color = Color3.FromHexString('#f5ca7a')
    bendLine(this.playerArrow).color = Color3.FromHexString('#91ffe9')
    this.radius.isPickable = this.playerArrow.isPickable = false
    this.radius.setEnabled(false)
    this.playerArrow.setEnabled(false)
    // V0.10 G01: Kartennebel der Draufsicht (Fläche 0..1, auf Kartenmaß skaliert); Textur und Sichtbarkeit setzt fog().
    this.fogMesh = new Mesh('Kartennebel', scene)
    const data = new VertexData()
    data.positions = [0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1]
    data.normals = [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]
    data.uvs = [0, 0, 1, 0, 1, 1, 0, 1]
    data.indices = [0, 1, 2, 0, 2, 3]
    data.applyToMesh(this.fogMesh)
    this.fogMesh.position.y = FOG_HEIGHT
    this.fogMesh.isPickable = false
    this.fogMesh.setEnabled(false)
    this.fogMesh.metadata = { fog: true }
    this.fogMaterial = new StandardMaterial('Kartennebel-Stoff', scene)
    this.fogMaterial.diffuseColor = Color3.White()
    this.fogMaterial.specularColor = Color3.Black()
    this.fogMaterial.emissiveColor = Color3.Black()
    // Ohne Licht: die Farbe kommt allein aus der Nebeltextur, die Deckkraft aus ihrem Alpha-Kanal (opacityTexture).
    this.fogMaterial.disableLighting = true
    this.fogMaterial.backFaceCulling = false
    this.fogMesh.material = this.fogMaterial
  }

  /**
   * V0.10 G03: eine andere Welt — Draufsicht, Zoomstufen und Kartenmaß folgen der Weltbeschreibung (rechteckige
   * Karten wie 128 × 96 halten ihre Ecken; das Ansteuern eines Wegpunkts wird am richtigen Kartenrand begrenzt).
   */
  useSpec(spec: WorldSpec) {
    if (spec.width === this.spec.width && spec.depth === this.spec.depth) return
    this.spec = spec
    this.spans = zoomSpans(spec)
    this.mapWidth = spec.width * spec.cellMeters
    this.mapDepth = spec.depth * spec.cellMeters
    this.level = Math.min(this.level, this.spans.length - 1)
    this.resize()
    this.playerArrow.scaling.setAll(Math.max(1, this.span / 96))
  }

  /**
   * V0.10 G01: Kartennebel der Draufsicht. Nur die Draufsicht zeigt ihn, und nur für neue Welten (Generator 'world');
   * Bestandskarten und Testgitter sind vollständig entdeckt (G00) und behalten ihre alte Übersicht. Der Nebel folgt
   * allein dem Kenntnisstand der Welt — Kamera, Zoom und Renderabschnitte ändern nichts.
   */
  updateFog(world: { spec: WorldSpec; exploration: Exploration } | null, visible: boolean): boolean {
    // shortcut: no fog on a planet, its picture is no flat map; draw it in the ground shader once the map (K6) needs it.
    if (!visible || !world || !natural(world.spec) || sphereOf(world.spec)) {
      this.fogMesh.setEnabled(false)
      return false
    }
    const spec = world.spec,
      exploration = world.exploration
    if (spec !== this.fogSpec) {
      this.fogSpec = spec
      this.fogRevealed = -1
      this.fogMesh.scaling.set(spec.width * spec.cellMeters, 1, spec.depth * spec.cellMeters)
    }
    if (this.fogRevealed !== exploration.revealedCount) {
      const bytes = fogBytes(spec, exploration),
        size = this.fogTexture?.getSize()
      if (!this.fogTexture || size?.width !== spec.width || size?.height !== spec.depth) {
        this.fogTexture?.dispose()
        const tex = RawTexture.CreateRGBATexture(bytes, spec.width, spec.depth, this.scene, false, false, Texture.NEAREST_SAMPLINGMODE)
        tex.wrapU = tex.wrapV = Texture.CLAMP_ADDRESSMODE
        tex.hasAlpha = true
        this.fogTexture = tex
        this.fogMaterial.diffuseTexture = tex
        this.fogMaterial.opacityTexture = tex
      } else this.fogTexture.update(bytes)
      this.fogRevealed = exploration.revealedCount
    }
    this.fogMesh.setEnabled(true)
    return true
  }

  get span() {
    return this.spans[this.level]
  }

  enter(pose: Pose, fromWheel = false) {
    if (fromWheel) this.level = 0
    this.camera.position.x = pose.x
    this.camera.position.z = pose.z
    this.camera.rotation.y = 0
    this.resize()
    this.scene.activeCamera = this.camera
    // The haze of a planet thins out with the height by itself.
    this.scene.fogEnabled = this.fog && sphereOf(this.spec) !== null
    const height = ground(this.spec, pose.x, pose.z)
    this.radius.position.set(pose.x, height + 0.16, pose.z)
    this.playerArrow.position.set(pose.x, Math.max(pose.y, height + 0.2), pose.z)
    this.playerArrow.scaling.setAll(Math.max(1, this.span / 96))
    this.playerArrow.rotation.y = pose.yaw
    this.radius.setEnabled(true)
    this.playerArrow.setEnabled(true)
  }

  // 0.9.6-F: Zeigen moves the view to a point; the span stays and pan clamps it to the map.
  centre(x: number, z: number) {
    this.camera.position.x = x
    this.camera.position.z = z
    this.pan(0, 0)
  }

  leave(ego: FreeCamera) {
    this.scene.activeCamera = ego
    this.scene.fogEnabled = this.fog
    this.radius.setEnabled(false)
    this.playerArrow.setEnabled(false)
  }

  resize() {
    const c = this.camera,
      aspect = this.scene.getEngine().getAspectRatio(c),
      x = (this.span / 2) * Math.max(1, aspect),
      z = (this.span / 2) * Math.max(1, 1 / aspect)
    c.orthoLeft = -x
    c.orthoRight = x
    c.orthoBottom = -z
    c.orthoTop = z
    this.pan(0, 0)
  }

  move(ms: number, keys: ReadonlySet<string>) {
    const dx = Number(keys.has('KeyD')) - Number(keys.has('KeyA')),
      dz = Number(keys.has('KeyW')) - Number(keys.has('KeyS')),
      step = (Math.min(ms, 100) / 1000) * (this.span / 2) / Math.max(1, Math.hypot(dx, dz))
    this.pan(dx * step, dz * step)
  }

  drag(dx: number, dy: number, shortestSide: number) {
    const metersPerPixel = this.span / Math.max(1, shortestSide)
    this.pan(-dx * metersPerPixel, dy * metersPerPixel)
  }

  private pan(dx: number, dz: number) {
    const c = this.camera,
      planet = sphereOf(this.spec)
    if (planet) {
      // D-114: no edge to stop at. Behind a seam the map goes on elsewhere, and the picture keeps its direction.
      const s = Math.sin(c.rotation.y),
        k = Math.cos(c.rotation.y),
        from = atlasSpot(planet.side, c.position.x, c.position.z)!,
        to = { face: from.face, x: from.x + dx * k + dz * s, z: from.z + dz * k - dx * s },
        spot = crossSeam(planet.radius, to) ?? to,
        place = atlasPlace(planet.side, spot),
        height = Math.max(120, this.span * 1.2)
      c.rotation.y += turnBetween(planet.radius, from, spot)
      c.position.set(place.x, Math.max(0, ground(this.spec, place.x, place.z)) + height, place.z)
      c.maxZ = height + planet.radius
      // No parallel view: it would need shaders of its own, and the ground would be missing until they are compiled.
      c.mode = Camera.PERSPECTIVE_CAMERA
      c.fovMode = this.scene.getEngine().getAspectRatio(c) < 1 ? Camera.FOVMODE_HORIZONTAL_FIXED : Camera.FOVMODE_VERTICAL_FIXED
      c.fov = 2 * Math.atan(this.span / 2 / height)
      return
    }
    c.mode = Camera.ORTHOGRAPHIC_CAMERA
    c.position.y = 60
    c.maxZ = 100
    c.rotation.y = 0
    const x = Math.min(this.mapWidth / 2, c.orthoRight ?? 0),
      z = Math.min(this.mapDepth / 2, c.orthoTop ?? 0)
    c.position.x = clamp(c.position.x + dx, x, this.mapWidth - x)
    c.position.z = clamp(c.position.z + dz, z, this.mapDepth - z)
  }

  zoom(direction: number) {
    const next = clamp(this.level + Math.sign(direction), 0, this.spans.length - 1)
    if (next === this.level) return false
    this.level = next
    this.resize()
    this.playerArrow.scaling.setAll(Math.max(1, this.span / 96))
    return true
  }
}
