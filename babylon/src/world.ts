// Babylon counterpart of the Godot lab scene: same world.json, same GLBs, same lighting table, same line rules.
// Coordinates are Iron Frontier's (left-handed like Babylon), so world.json positions are used unchanged.
import {
  AbstractMesh, CascadedShadowGenerator, Color3, Color4, CreateBox, CreateGround, DirectionalLight, HemisphericLight,
  LoadAssetContainerAsync, Matrix, Mesh, Node, PBRMaterial, PointLight, Quaternion, Scene, TransformNode, Vector3, VertexData,
} from '@babylonjs/core'
import '@babylonjs/loaders/glTF'
import { LabSim } from './sim'

export type World = any // world.json (shape documented in shared/gen_world.py)

// Calibrated 2026-12-21 against the Godot shots (results/g3-probe, ground/area means per shot):
// - sun pi: Babylon 8.26 PBR punctual lights come out at ~1/pi of Godot's light energy (measured 0.35).
// - ambient 1.8: empirical; Godot also reflects the background colour, this scene has no environment texture.
// - work 22: Godot's omni falls off with 1/d, Babylon PBR with 1/d^2; matched on the lit ground at night (shot 03).
// - fog 0.5: Godot 4.8 exponential fog reads about half as dense at the same density (far tree band, shot 05).
export const LIGHT_SCALE = { sun: Math.PI, ambient: 1.8, work: 22, fog: 0.5 }

const glbCache = new Map<string, ArrayBuffer>()
async function glb(name: string): Promise<Uint8Array> {
  if (!glbCache.has(name)) glbCache.set(name, await (await fetch(`./assets/${name}.glb`)).arrayBuffer())
  return new Uint8Array(glbCache.get(name)!)
}

// A fresh copy of an asset, added to the scene; root = the loader's __root__ (handles the glTF handedness).
export async function loadAsset(scene: Scene, name: string) {
  const c = await LoadAssetContainerAsync(await glb(name), scene, { pluginExtension: '.glb' })
  c.addAllToScene()
  return { root: c.rootNodes[0] as TransformNode, meshes: c.meshes, nodes: [...c.transformNodes, ...c.meshes] as Node[] }
}

// Primitive meshes of one glTF node (the static body has the asset's name; parts: Drill, Glow, Status).
function partMeshes(meshes: AbstractMesh[], node: string): Mesh[] {
  return meshes.filter((m) => (m.name === node || m.name.startsWith(node + '_primitive')) && m.getTotalVertices() > 0) as Mesh[]
}

// Asset meshes baked into IF coordinates (no parent transform), ready for thin instances. All part pivots are 0,0,0.
export async function bakedParts(scene: Scene, name: string, parts: string[]): Promise<Record<string, Mesh[]>> {
  const a = await loadAsset(scene, name)
  const out: Record<string, Mesh[]> = {}
  for (const p of parts) {
    out[p] = partMeshes(a.meshes, p).map((m) => {
      m.computeWorldMatrix(true)
      m.setParent(null)
      m.bakeCurrentTransformIntoVertices()
      m.rotationQuaternion = null
      m.rotation.setAll(0)
      m.alwaysSelectAsActiveMesh = false
      return m
    })
  }
  a.root.dispose(false, false) // remaining empty nodes
  for (const m of a.meshes) if (!Object.values(out).flat().includes(m as Mesh)) m.dispose()
  return out
}

function thin(meshes: Mesh[], mats: Matrix[]): void {
  for (const m of meshes) {
    const buf = new Float32Array(mats.length * 16)
    mats.forEach((x, i) => x.copyToArray(buf, i * 16))
    m.thinInstanceSetBuffer('matrix', buf, 16, false)
  }
}

const lin = (c: number[]) => new Color3(c[0], c[1], c[2]).toLinearSpace()

// Same rule as godot/scripts/world_builder.gd terrain_color (sRGB values).
function terrainColor(h: number, slope: number, water: number): number[] {
  if (h < water + 0.8) return [0.56, 0.51, 0.39]
  const t = Math.min(1, Math.max(0, (h - 12) / 25))
  const grass = [0.31 + (0.43 - 0.31) * t, 0.43 + (0.46 - 0.43) * t, 0.21 + (0.27 - 0.21) * t]
  const r = h < 44 ? Math.min(1, Math.max(0, (slope - 0.45) / 0.25)) : 1
  return [grass[0] + (0.46 - grass[0]) * r, grass[1] + (0.46 - grass[1]) * r, grass[2] + (0.44 - grass[2]) * r]
}

export function buildTerrain(scene: Scene, w: World): Mesh {
  const res = w.res, c = w.cell, H: number[] = w.heights
  const pos: number[] = [], col: number[] = [], idx: number[] = []
  for (let j = 0; j < res; j++)
    for (let i = 0; i < res; i++) {
      const h = H[j * res + i]
      const sx = (H[j * res + Math.min(i + 1, res - 1)] - H[j * res + Math.max(i - 1, 0)]) / (2 * c)
      const sz = (H[Math.min(j + 1, res - 1) * res + i] - H[Math.max(j - 1, 0) * res + i]) / (2 * c)
      pos.push(i * c, h, j * c)
      const k = lin(terrainColor(h, Math.hypot(sx, sz), w.water.level))
      col.push(k.r, k.g, k.b, 1)
    }
  for (let j = 0; j < res - 1; j++)
    for (let i = 0; i < res - 1; i++) {
      const a = j * res + i, b = a + 1, d = a + res, e = d + 1
      idx.push(a, b, d, b, e, d)
    }
  const normals: number[] = []
  VertexData.ComputeNormals(pos, idx, normals)
  if (normals[1] < 0) {
    // Babylon's winding is the other way round: flip so the faces (and normals) point up.
    for (let k = 0; k < idx.length; k += 3) [idx[k + 1], idx[k + 2]] = [idx[k + 2], idx[k + 1]]
    normals.length = 0
    VertexData.ComputeNormals(pos, idx, normals)
  }
  const vd = new VertexData()
  Object.assign(vd, { positions: pos, indices: idx, colors: col, normals })
  const mesh = new Mesh('Terrain', scene)
  vd.applyToMesh(mesh)
  const mat = new PBRMaterial('terrain', scene)
  mat.albedoColor = Color3.White()
  mat.metallic = 0
  mat.roughness = 0.95
  mesh.material = mat
  mesh.hasVertexAlpha = false
  mesh.receiveShadows = true
  return mesh
}

export function buildWater(scene: Scene, w: World): Mesh {
  const half = w.water.half_width, y = w.water.level
  const pos: number[] = [], idx: number[] = []
  w.water.river.forEach((p: number[], k: number) => {
    pos.push(p[0] - half, y, p[1], p[0] + half, y, p[1])
    if (k > 0) {
      const a = (k - 1) * 2
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3)
    }
  })
  const normals: number[] = []
  VertexData.ComputeNormals(pos, idx, normals)
  const vd = new VertexData()
  Object.assign(vd, { positions: pos, indices: idx, normals })
  const mesh = new Mesh('Water', scene)
  vd.applyToMesh(mesh)
  const mat = new PBRMaterial('water', scene)
  mat.albedoColor = lin([0.16, 0.36, 0.42])
  mat.alpha = 0.78
  mat.metallic = 0.1
  mat.roughness = 0.08
  mat.backFaceCulling = false
  mesh.material = mat
  return mesh
}

const xf = (e: number[]) =>
  Matrix.Compose(new Vector3(e[3], e[3], e[3]), Quaternion.RotationAxis(Vector3.Up(), e[4]), new Vector3(e[0], e[1], e[2]))

export async function buildVegetation(scene: Scene, w: World): Promise<{ meshes: Mesh[]; instances: number }> {
  const groups: Record<string, Matrix[]> = { tree_pine: [], tree_leaf: [], bush: [], rock: [], ore_rock: [] }
  for (const t of w.trees) groups[t[5]].push(xf(t))
  for (const b of w.bushes) groups.bush.push(xf(b))
  for (const r of w.rocks) groups.rock.push(xf(r))
  for (const o of w.ores) groups.ore_rock.push(xf(o))
  const meshes: Mesh[] = []
  let instances = 0
  for (const kind of Object.keys(groups)) {
    const parts = (await bakedParts(scene, kind, [kind]))[kind]
    thin(parts, groups[kind])
    meshes.push(...parts)
    instances += groups[kind].length
  }
  return { meshes, instances }
}

// ---------------------------------------------------------------- lighting (shared table, see env_rig.gd)

export class Rig {
  sun: DirectionalLight
  ambient: HemisphericLight
  shadows: CascadedShadowGenerator
  work: { light: PointLight; mat: PBRMaterial }[] = []
  hours = 12

  constructor(private scene: Scene, private w: World, lamps: number[][]) {
    const r = w.render
    this.sun = new DirectionalLight('Sun', new Vector3(0, -1, 0), scene)
    this.ambient = new HemisphericLight('Ambient', Vector3.Up(), scene)
    this.ambient.specular = Color3.Black()
    this.shadows = new CascadedShadowGenerator(2048, this.sun)
    this.shadows.numCascades = r.shadow_cascades
    this.shadows.shadowMaxZ = r.shadow_max
    this.shadows.stabilizeCascades = true
    // Godot's defaults (bias 0.1, normal bias 1.0) hide acne on the 4 m terrain; Babylon's do not.
    this.shadows.bias = 0.002
    this.shadows.normalBias = 0.02
    scene.imageProcessingConfiguration.toneMappingEnabled = false
    scene.imageProcessingConfiguration.exposure = r.exposure
    scene.fogMode = Scene.FOGMODE_EXP
    for (const p of lamps) {
      const post = CreateBox('post', { width: 0.15, height: 4.5, depth: 0.15 }, scene)
      post.position.set(p[0], p[1] - 2.25, p[2])
      this.shadows.addShadowCaster(post)
      const lamp = CreateBox('lamp', { width: 0.5, height: 0.2, depth: 0.5 }, scene)
      lamp.position.set(p[0], p[1] + 0.1, p[2])
      const mat = new PBRMaterial('lamp', scene)
      mat.emissiveColor = lin([1, 0.85, 0.6])
      mat.metallic = 0 // match Godot's StandardMaterial3D default (white, dielectric, roughness 1)
      mat.roughness = 1
      lamp.material = mat
      const light = new PointLight('work', new Vector3(p[0], p[1], p[2]), scene)
      light.range = r.work_light_range
      light.diffuse = lin([1, 0.85, 0.6])
      this.work.push({ light, mat })
    }
    this.setTime(12)
  }

  params(h: number): any {
    const keys = this.w.lighting
    h = ((h % 24) + 24) % 24
    for (let i = 0; i < keys.length - 1; i++)
      if (h >= keys[i].h && h <= keys[i + 1].h) {
        const span = keys[i + 1].h - keys[i].h
        const t = span === 0 ? 0 : (h - keys[i].h) / span
        const d: any = {}
        for (const k of Object.keys(keys[i]))
          if (k !== 'h') d[k] = Array.isArray(keys[i][k]) ? keys[i][k].map((v: number, n: number) => v + (keys[i + 1][k][n] - v) * t) : keys[i][k] + (keys[i + 1][k] - keys[i][k]) * t
        return d
      }
  }

  setTime(h: number): void {
    this.hours = ((h % 24) + 24) % 24
    const p = this.params(this.hours)
    const e = (p.elev * Math.PI) / 180, a = (p.az * Math.PI) / 180
    const toLight = new Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e))
    this.sun.direction = toLight.scale(-1)
    this.sun.diffuse = lin(p.light)
    this.sun.intensity = p.energy * LIGHT_SCALE.sun
    this.ambient.diffuse = lin(p.ambient)
    this.ambient.groundColor = lin(p.ambient)
    this.ambient.intensity = p.ambient_energy * LIGHT_SCALE.ambient
    this.scene.clearColor = new Color4(p.sky[0], p.sky[1], p.sky[2], 1)
    this.scene.fogColor = new Color3(p.sky[0], p.sky[1], p.sky[2]) // fog mixes after gamma, like clearColor
    this.scene.fogDensity = p.fog * LIGHT_SCALE.fog
    for (const wl of this.work) {
      wl.light.intensity = this.w.render.work_light_energy * p.work * LIGHT_SCALE.work
      wl.light.setEnabled(p.work > 0.01)
      wl.mat.emissiveIntensity = 4 * p.work
    }
  }
}

// ---------------------------------------------------------------- production line (see line_view.gd)

const STATUS: Record<string, number[]> = {
  working: [0.33, 0.81, 0.82], blocked: [1.0, 0.61, 0.26], idle: [0.6, 0.62, 0.64], unpowered: [0.75, 0.12, 0.1], paused: [0.95, 0.95, 0.9],
}

export class LineView {
  entries: { kind: string; holder: TransformNode; drill?: TransformNode; status?: PBRMaterial; glow?: PBRMaterial }[] = []
  slots: Vector3[] = []
  items = new Map<number, Mesh>()
  prev = new Map<number, number>()
  cur = new Map<number, number>()
  acc = 0
  blink = 0
  drillAngle = 0
  oreTpl!: Mesh
  barTpl!: Mesh

  constructor(private scene: Scene, public sim: LabSim) {}

  async setup(line: any[], shadows: CascadedShadowGenerator): Promise<void> {
    for (const [k, e] of line.entries()) {
      const a = await loadAsset(this.scene, e.kind)
      const holder = new TransformNode(`${e.kind}_${k}`, this.scene)
      holder.position.set(e.pos[0], e.pos[1], e.pos[2])
      holder.rotation.y = (e.rot * Math.PI) / 2
      a.root.parent = holder
      for (const m of a.meshes) {
        shadows.addShadowCaster(m)
        m.receiveShadows = true
      }
      const entry: LineView['entries'][number] = { kind: e.kind, holder }
      const drill = a.nodes.find((n) => n.name === 'Drill') as TransformNode | undefined
      if (drill) {
        drill.rotationQuaternion = null
        entry.drill = drill
      }
      for (const [part, key] of [['Status', 'status'], ['Glow', 'glow']] as const) {
        const ms = partMeshes(a.meshes, part)
        if (!ms.length) continue
        const mat = new PBRMaterial(`${part}_${k}`, this.scene)
        mat.metallic = 0
        mat.roughness = 0.4
        ms.forEach((m) => (m.material = mat))
        entry[key] = mat
      }
      this.entries.push(entry)
    }
    // Item slots in IF coordinates; the line runs along +x (rotation 1), so the front vector is +x.
    const f = new Vector3(1, 0, 0)
    const miner = this.entries[0].holder.position, smelter = this.entries[5].holder.position
    this.slots = [miner.add(f.scale(1.55)).add(new Vector3(0, 0.75, 0))]
    for (let k = 0; k < 4; k++) this.slots.push(this.entries[1 + k].holder.position.add(new Vector3(0, 0.61, 0)))
    this.slots.push(smelter.subtract(f.scale(1.45)).add(new Vector3(0, 1.15, 0)))
    this.slots.push(smelter.add(new Vector3(0, 1.2, 0)))
    this.slots.push(smelter.add(f.scale(1.9)).add(new Vector3(0, 0.62, 0)))
    this.oreTpl = (await bakedParts(this.scene, 'ore_item', ['ore_item'])).ore_item[0]
    this.barTpl = (await bakedParts(this.scene, 'bar_item', ['bar_item'])).bar_item[0]
    this.oreTpl.setEnabled(false)
    this.barTpl.setEnabled(false)
    this.cur = this.sim.itemSlots()
    this.prev = new Map(this.cur)
  }

  onTick(): void {
    this.prev = this.cur
    this.cur = this.sim.itemSlots()
    this.acc = 0
  }

  state(kind: string): string {
    if (kind === 'miner') return this.sim.minerState()
    if (kind === 'smelter') return this.sim.smelterState()
    if (kind === 'storage') return this.sim.storageState()
    return this.sim.powered ? 'working' : 'unpowered'
  }

  update(dt: number): void {
    this.blink += dt
    const alpha = Math.min(1, Math.max(0, this.acc * LabSim.TPS))
    for (const e of this.entries) {
      const s = this.state(e.kind)
      if (e.status) {
        e.status.albedoColor = lin(STATUS[s])
        e.status.emissiveColor = lin(STATUS[s])
        e.status.emissiveIntensity = s === 'blocked' ? (this.blink % 0.8 < 0.4 ? 2.5 : 0.2) : 2
      }
      if (e.drill && s === 'working') {
        this.drillAngle += dt * 5
        e.drill.rotation.y = this.drillAngle
      }
      if (e.glow) {
        const heat = s === 'working' ? 1 + (3 * this.sim.smelterProgress) / LabSim.SMELT_TICKS : s === 'blocked' ? 2 : 0
        e.glow.albedoColor = lin([1, 0.61, 0.26])
        e.glow.emissiveColor = lin([1, 0.61, 0.26])
        e.glow.emissiveIntensity = heat
      }
    }
    for (const [id, m] of this.items) if (!this.cur.has(id)) (m.dispose(), this.items.delete(id))
    for (const [id, slot] of this.cur) {
      let m = this.items.get(id)
      if (!m || (slot === 7 && m.metadata !== 'bar')) {
        m?.dispose()
        m = (slot === 7 ? this.barTpl : this.oreTpl).clone(`item${id}`)!
        m.metadata = slot === 7 ? 'bar' : 'ore'
        m.setEnabled(true)
        this.items.set(id, m)
      }
      const from = this.prev.get(id) ?? slot
      m.isVisible = slot !== 6
      m.position = Vector3.Lerp(this.slots[from], this.slots[slot], from !== slot ? alpha : 1)
    }
  }

  // Benchmark animation, time-driven like main.gd _animate_line.
  animate(t: number): void {
    for (const e of this.entries) {
      if (e.drill) e.drill.rotation.y = t * 5
      if (e.glow) e.glow.emissiveIntensity = 2.5 + 1.5 * Math.sin(t * 3)
    }
  }
}

// ---------------------------------------------------------------- S300 / S1000 field (see field.gd)

export class Field {
  drillAnim: Mesh[] = []
  drillBase: Vector3[] = []
  glowAnimMat!: PBRMaterial
  created = 0

  async setup(scene: Scene, cols: number, rows: number, spacing: number): Promise<void> {
    const ground = CreateGround('ground', { width: 400, height: 400 }, scene)
    const gm = new PBRMaterial('ground', scene)
    gm.albedoColor = lin([0.31, 0.43, 0.21])
    gm.metallic = 0
    gm.roughness = 0.95
    ground.material = gm
    ground.receiveShadows = true
    const p: Record<string, Matrix[]> = { miner: [], drill_static: [], drill_anim: [], smelter: [], glow_static: [], glow_anim: [] }
    const seen: Record<string, number> = { miner: 0, smelter: 0 }
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < cols; col++) {
        const kind = (col + row) % 2 === 0 ? 'miner' : 'smelter'
        const animated = seen[kind]++ % 2 === 0
        const pos = new Vector3((col - (cols - 1) / 2) * spacing, 0, (row - (rows - 1) / 2) * spacing)
        const m = Matrix.Translation(pos.x, pos.y, pos.z)
        p[kind].push(m)
        if (kind === 'miner') {
          p[animated ? 'drill_anim' : 'drill_static'].push(m)
          if (animated) this.drillBase.push(pos)
        } else p[animated ? 'glow_anim' : 'glow_static'].push(m)
      }
    this.created = cols * rows
    const miner = await bakedParts(scene, 'miner', ['miner', 'Status', 'Drill'])
    const minerDrill2 = await bakedParts(scene, 'miner', ['Drill'])
    const smelter = await bakedParts(scene, 'smelter', ['smelter', 'Status', 'Glow'])
    const smelterGlow2 = await bakedParts(scene, 'smelter', ['Glow'])
    thin([...miner.miner, ...miner.Status], p.miner)
    thin(miner.Drill, p.drill_static)
    thin(minerDrill2.Drill, p.drill_anim)
    this.drillAnim = minerDrill2.Drill
    thin([...smelter.smelter, ...smelter.Status], p.smelter)
    thin(smelter.Glow, p.glow_static)
    thin(smelterGlow2.Glow, p.glow_anim)
    this.glowAnimMat = new PBRMaterial('glow_anim', scene)
    this.glowAnimMat.albedoColor = lin([1, 0.61, 0.26])
    this.glowAnimMat.emissiveColor = lin([1, 0.61, 0.26])
    smelterGlow2.Glow.forEach((m) => (m.material = this.glowAnimMat))
  }

  casters(scene: Scene): AbstractMesh[] {
    return scene.meshes.filter((m) => m.name !== 'ground')
  }

  animate(t: number): void {
    const rot = Quaternion.RotationAxis(Vector3.Up(), t * 5)
    const one = Vector3.One()
    for (const m of this.drillAnim) {
      this.drillBase.forEach((pos, i) => m.thinInstanceSetMatrixAt(i, Matrix.Compose(one, rot, pos), false))
      m.thinInstanceBufferUpdated('matrix')
    }
    this.glowAnimMat.emissiveIntensity = 2.5 + 1.5 * Math.sin(t * 3)
  }
}
