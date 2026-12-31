import type { AssetContainer } from '@babylonjs/core/assetContainer'
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader'
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { Material } from '@babylonjs/core/Materials/material'
import type { Scene } from '@babylonjs/core/scene'
import { ground } from '../core/terrain-access'
import type { WorldSpec } from '../core/world-spec'

export const pilotMinerLamp = { x: -0.25, y: 3.45, z: -1.08 }
export type PilotMinerStatus = 'disabled' | 'loading' | 'ready' | 'fallback'

// Match the existing work light's 6 m radius, but follow the actual terrain.
// Bake a small grid once per placed miner, so the additive light is not cut by
// hillsides as a horizontal disc would be. The outer texture is black.
export function pilotWorkLight(scene: Scene, spec: WorldSpec, x: number, z: number, material: Material) {
  const mesh = CreateGround('Miner Pilot Arbeitslicht', { width: 12, height: 12, subdivisions: 12 }, scene)
  const positions = mesh.getVerticesData(VertexBuffer.PositionKind)!
  const base = ground(spec, x, z)
  for (let i = 0; i < positions.length; i += 3)
    positions[i + 1] = ground(spec, x + positions[i], z + positions[i + 2]) - base + 0.06
  mesh.setVerticesData(VertexBuffer.PositionKind, positions)
  mesh.position.set(x, base, z)
  mesh.material = material
  mesh.isPickable = false
  return mesh
}

export class PilotMinerModel {
  constructor(
    readonly body: Mesh,
    readonly ghost: Mesh,
    private readonly head: Mesh,
    private readonly drill: Mesh,
    private readonly axis: Vector3,
  ) {}

  // Beyond the switch the simple model shows the moving parts at rest.
  far(mesh: Mesh) {
    const reach = 40
    this.body.addLODLevel(reach, mesh)
    this.head.addLODLevel(reach, null)
    this.drill.addLODLevel(reach, null)
  }

  movingParts(body: AbstractMesh) {
    const head = this.head.createInstance('Miner Pilot Gehäuse ' + body.metadata.building)
    const drill = this.drill.createInstance('Miner Pilot Bohrer ' + body.metadata.building)
    for (const part of [head, drill]) {
      part.parent = body
      part.metadata = body.metadata
      part.isPickable = true
    }
    return { head, drill }
  }

  animate(parts: ReturnType<PilotMinerModel['movingParts']>, angle: number, vibration: number) {
    parts.head.position.y = vibration
    // The rest shape already points along the tilted shaft. Rotate it around its
    // imported local Y axis, expressed in the body's coordinates, at its own pivot.
    parts.drill.rotationQuaternion = Quaternion.RotationAxis(this.axis, angle)
  }
}

// Babylon's standard glTF conversion supplies the left-handed world matrix.
// Bake each primitive separately, including mirrored winding, then merge them into one template.
export function bakeParts(scene: Scene, name: string, parts: Mesh[], created: Mesh[]) {
  const baked = parts.map((source) => {
    const mesh = new Mesh(name, scene)
    created.push(mesh)
    const vertices = VertexData.ExtractFromMesh(source, true, true)
    vertices.transform(source.computeWorldMatrix(true)).applyToMesh(mesh)
    mesh.material = source.material
    mesh.sideOrientation = source.sideOrientation
    return mesh
  })
  // Meshes that share a material become one, so that each material is drawn once.
  const groups = [...new Set(baked.map((m) => m.material))].map((material) => baked.filter((m) => m.material === material)),
    single = groups.map((group) => (group.length > 1 ? Mesh.MergeMeshes(group, true, true)! : group[0]))
  created.push(...single)
  const merged = Mesh.MergeMeshes(single, true, true, undefined, false, true)
  if (!merged) throw Error('GLB: fehlerhafte Geometrie ' + name)
  created.push(merged)
  merged.name = name
  return merged
}

function prepare(container: AssetContainer, scene: Scene): PilotMinerModel {
  const meshes = container.meshes.filter((m): m is Mesh => m instanceof Mesh && m.getTotalIndices() > 0)
  const created: Mesh[] = []
  try {
    const nodes = [...container.meshes, ...container.transformNodes]
    const bodies = ['MinerBody', 'MinerHead', 'MinerDrill'].map((name) => {
      const node = nodes.find((n) => n.name === name)
      if (!node) throw Error('Miner-GLB fehlt Knoten ' + name)
      const parts = meshes.filter((m) => m === node || m.isDescendantOf(node))
      if (!parts.length) throw Error('Miner-GLB: leerer Knoten ' + name)
      return { node, parts }
    })
    if (
      bodies.reduce((sum, group) => sum + group.parts.length, 0) !== meshes.length ||
      new Set(bodies.flatMap((group) => group.parts)).size !== meshes.length ||
      container.animationGroups.length ||
      container.skeletons.length ||
      container.cameras.length ||
      container.lights.length
    )
      throw Error('Miner-GLB: unerwartete Szene oder Bewegung')

    // The Blender file supplies metre coordinates, local Y drill axis and ground pivot.
    container.addAllToScene()
    const matrix = bodies[2].node.computeWorldMatrix(true)
    const pivot = matrix.getTranslation()
    const axis = Vector3.TransformNormal(Vector3.Up(), matrix).normalize()
    if (![pivot.x, pivot.y, pivot.z, axis.lengthSquared()].every(Number.isFinite) || axis.lengthSquared() < 0.99)
      throw Error('Miner-GLB: ungültiger Bohrpivot')
    const [body, head, drill] = bodies.map(({ node, parts }) => {
      return bakeParts(scene, node.name + ' Vorlage', parts, created)
    })
    const ghost = Mesh.MergeMeshes([body, head, drill], false, true, undefined, false, true)
    if (!ghost) throw Error('Miner-GLB: fehlerhafte Vorschau')
    created.push(ghost)
    ghost.name = 'Miner Pilot Vorschauvorlage'
    const bounds = ghost.getBoundingInfo().boundingBox
    if (
      bounds.minimum.x < -2.05 ||
      bounds.maximum.x > 2.05 ||
      bounds.minimum.z < -2.05 ||
      bounds.maximum.z > 2.05 ||
      Math.abs(bounds.minimum.y) > 0.1 ||
      ![...bounds.minimum.asArray(), ...bounds.maximum.asArray()].every(Number.isFinite)
    )
      throw Error('Miner-GLB: ungültiger Grundriss')
    drill.bakeTransformIntoVertices(Matrix.Translation(-pivot.x, -pivot.y, -pivot.z))
    drill.position.copyFrom(pivot)
    for (const mesh of [body, ghost, head, drill]) {
      mesh.isVisible = false
      mesh.isPickable = false
      mesh.receiveShadows = true
    }
    // The original GLB nodes are no longer rendered. The baked templates share
    // their PBR materials, which remain registered with the scene for disposal.
    container.populateRootNodes()
    for (const node of container.rootNodes) node.dispose()
    return new PilotMinerModel(body, ghost, head, drill, axis)
  } catch (error) {
    for (const mesh of created) if (!mesh.isDisposed()) mesh.dispose(false, true)
    container.dispose()
    throw error
  }
}

// Fetches a local GLB and hands it to use(); null if the scene is gone or the file does not fit.
export async function loadModel<T>(scene: Scene, file: string, use: (container: AssetContainer) => T): Promise<T | null> {
  const abort = new AbortController()
  const observer = scene.onDisposeObservable.add(() => abort.abort())
  try {
    await import('@babylonjs/loaders/glTF/2.0/glTFLoader')
    await import('@babylonjs/loaders/glTF/2.0/Extensions/KHR_materials_emissive_strength')
    await import('@babylonjs/loaders/glTF/2.0/Extensions/EXT_texture_webp')
    if (scene.isDisposed) return null
    const response = await fetch('./models/' + file, { signal: abort.signal })
    if (!response.ok) throw Error('GLB: HTTP ' + response.status)
    // .glbz: a GLB packed with gzip.
    const body = file.endsWith('.glbz') ? new Response(response.body!.pipeThrough(new DecompressionStream('gzip'))) : response
    const bytes = new Uint8Array(await body.arrayBuffer())
    if (scene.isDisposed) return null
    const container = await LoadAssetContainerAsync(bytes, scene, { pluginExtension: '.glb' })
    if (scene.isDisposed) {
      container.dispose()
      return null
    }
    return use(container)
  } catch (error) {
    if (!scene.isDisposed) console.warn(file + ' · prozedurales Ersatzmodell', error)
    return null
  } finally {
    scene.onDisposeObservable.remove(observer)
  }
}

const pending = new WeakMap<Scene, Promise<PilotMinerModel | null>>()

// One local glTF load per scene. While it loads or if it fails, FactoryView keeps
// its normal procedural miner. Neither the file nor the loader is needed by Low.
export function loadPilotMiner(scene: Scene) {
  let promise = pending.get(scene)
  if (!promise) {
    promise = loadModel(scene, 'miner-pilot.glb', (container) => prepare(container, scene))
    pending.set(scene, promise)
  }
  return promise
}
