import { natural } from '../core/world-spec'
import type { Scene } from '@babylonjs/core/scene'
import type { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'

import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { basinSurface, ground, ore, stationCell, waterCell } from '../core/terrain-access'
import { biomeAtCell } from '../core/world-biome'
import { random } from '../core/terrain'
import { MAP_SIZE, paintWorked, type Worked } from './groundmap'
import { groundColour, rockCell, rockyGround, SOLID_ROCKS } from '../core/world-rocks'
import { rulesOf, sample, valueNoise } from '../core/world-terrain'
import type { WorldSpec } from '../core/world-spec'
import { standAt } from '../simulation/fieldwork'
import type { GroundView } from './ground-sections'
import type { TreeCells } from './landscape'
import { biomeTrees } from './nature'
import { sectionOfKey, sectionRect, SectionView, type SectionRect } from './sections'
import { styles } from './valley-shapes'

type Style = keyof typeof styles
type Plant = {
  style: Style
  x: number
  y: number
  z: number
  cx: number
  cz: number
  w: number
  h: number
  angle: number
}
const clamp = (x: number) => Math.min(1, Math.max(0, x))

// World-space samples. No random stream depends on the order in which chunks become visible.
export function valleySites(spec: WorldSpec, rect: SectionRect, close: boolean) {
  const out: Plant[] = [],
    cm = spec.cellMeters,
    station = stationCell(spec)
  if (!close)
    for (const t of biomeTrees(spec, rect)) {
      out.push({ ...t, style: t.fir ? 'pine' : 'crown', y: ground(spec, t.x, t.z), w: t.k, h: t.k, angle: t.r })
    }
  for (let cz = rect.z0; cz <= rect.z1; cz++)
    for (let cx = rect.x0; cx <= rect.x1; cx++) {
      const pick = (n: number) => sample(spec.seed, 141, cx, cz, n)
      if (!close && (cx % 2 || cz % 2)) continue
      if (
        (station?.x === cx && station.z === cz) ||
        waterCell(spec, cx, cz) ||
        ore(spec, cx, cz) ||
        standAt(cx, cz, spec) >= 0 ||
        rockCell(spec, cx, cz)
      )
        continue
      const biome = biomeAtCell(spec, cx, cz)
      const put = (style: Style, x: number, z: number, w: number, h: number, angle: number) => {
        const y = ground(spec, x, z)
        if ((basinSurface(spec, x, z) ?? -Infinity) < y) out.push({ style, x, y, z, cx, cz, w, h, angle })
      }
      const x = (cx + 0.5) * cm,
        z = (cz + 0.5) * cm
      if (!close) {
        // From version 2 on the rocks are solid and drawn by RockView.
        if (rulesOf(spec) >= SOLID_ROCKS) continue
        // Strata form groups along elevated contours. Keep the low floodplain and the starting clearing open.
        const ridge = valueNoise(spec, 142, x, z, 43) + ground(spec, x, z) * 0.12 + 0.18
        if (
          ridge > 0.47 &&
          biome !== 'coast' &&
          Math.hypot(x - (spec.width * cm) / 2, z - (spec.depth * cm) / 2) > 61
        ) {
          // Few wide massifs that overlap, instead of a pillar on every cell.
          if (pick(0) > 0.26) continue
          const height = 9 + clamp((ridge - 0.47) * 1.5) * (18 + pick(2) * 16)
          put(pick(4) < 0.07 ? 'arch' : 'cliff', x, z, 11 + pick(1) * 7, height, pick(3) * 6.28)
        }
        continue
      }
      // D-113: rubble instead of grass where the bedrock around a deposit shows.
      const bare = rockyGround(spec, cx, cz)
      const dry = biome === 'desert' || biome === 'mountains' || bare > 0.4
      const density = dry ? 4 : (biome === 'coast' ? 16 : 34) + Math.floor(22 * valueNoise(spec, 143, x, z, 6))
      for (let i = 0; i < density; i++) {
        const px = x + (pick(i * 5 + 10) - 0.5) * 3.35,
          pz = z + (pick(i * 5 + 11) - 0.5) * 3.35
        const k = 0.65 + pick(i * 5 + 12) * 0.75,
          r = pick(i * 5 + 13) * 6.28
        if (i < bare * 3.5) put('rock', px, pz, k * (0.2 + pick(i + 60) * 0.5), k * (0.12 + pick(i + 70) * 0.4), r)
        else if (i === 0 && pick(0) < 0.56) put('rock', px, pz, k * 0.36, k * (0.1 + pick(4) * 0.25), r)
        else if (i === 1 && pick(1) < 0.15 && !dry) put('red', px, pz, k, k, r)
        else if (biome !== 'desert') put('grass', px, pz, k, k * (dry ? 0.65 : 1), r)
      }
    }
  return out
}

class Sites {
  private view = new SectionView()
  readonly chunks = new Map<number, Plant[]>()
  constructor(private close: boolean) {}
  update(spec: WorldSpec, x: number, z: number, reach: number) {
    const size = this.close ? Math.max(8, Math.ceil(spec.width / 64)) : 32 // 64 columns per section key row
    const changes = this.view.update(spec, { x, z, reach }, size)
    if (!changes) return
    for (const key of changes.leave) this.chunks.delete(key)
    for (const key of changes.enter) {
      const rect = sectionRect(spec, sectionOfKey(key), size)
      if (rect) this.chunks.set(key, valleySites(spec, rect, this.close))
    }
  }
  clear() {
    this.view.clear()
    this.chunks.clear()
  }
}

export class ValleyView {
  private readonly trees = new Sites(false)
  private readonly detail = new Sites(true)
  private readonly meshes = new Map<Style, Mesh>()
  private readonly surface: StandardMaterial
  private spec?: WorldSpec
  private last = ''
  readonly map: RawTexture
  private readonly base = new Uint8Array(MAP_SIZE * MAP_SIZE * 4)
  private readonly pixels = new Uint8Array(this.base.length)
  private mapped?: WorldSpec
  constructor(
    private scene: Scene,
    private shadow: ShadowGenerator,
  ) {
    this.map = RawTexture.CreateRGBATexture(
      this.pixels,
      MAP_SIZE,
      MAP_SIZE,
      scene,
      true,
      false,
      Texture.TRILINEAR_SAMPLINGMODE,
    )
    this.map.wrapU = this.map.wrapV = Texture.CLAMP_ADDRESSMODE
    this.surface = new StandardMaterial('Tal · Vegetation und Fels', scene)
    this.surface.specularColor.set(0.018, 0.022, 0.016)
    this.surface.backFaceCulling = false
  }
  /** Takes its plants out of sight until the next update. */
  hide() {
    for (const mesh of this.meshes.values()) mesh.setEnabled(false)
    this.last = ''
  }
  paint(spec: WorldSpec, areas: Worked[]) {
    if (spec !== this.mapped) {
      this.mapped = spec
      const rand = random(spec.seed + 211)
      const cols = Math.min(256, spec.width),
        rows = Math.min(256, spec.depth)
      const colours = Array.from({ length: (rows + 1) * (cols + 1) }, (_, i) =>
        groundColour(
          spec,
          ((i % (cols + 1)) * spec.width * spec.cellMeters) / cols,
          (Math.floor(i / (cols + 1)) * spec.depth * spec.cellMeters) / rows,
        ),
      )
      for (let j = 0; j < MAP_SIZE; j++)
        for (let i = 0; i < MAP_SIZE; i++) {
          const x = ((i + 0.5) * cols) / MAP_SIZE,
            z = ((j + 0.5) * rows) / MAP_SIZE
          const k = Math.floor(z) * (cols + 1) + Math.floor(x),
            u = x % 1,
            v = z % 1
          const grain = rand() - 0.5
          const mottling =
            0.86 + grain * 0.29 + Math.sin(x * 1.72 + Math.sin(z * 1.8)) * 0.06 + Math.sin(z * 2.7 + x * 3.1) * 0.043
          const p = (j * MAP_SIZE + i) * 4
          for (let c = 0; c < 3; c++) {
            const a = colours[k][c] * (1 - u) + colours[k + 1][c] * u
            const b = colours[k + cols + 1][c] * (1 - u) + colours[k + cols + 2][c] * u
            this.base[p + c] = Math.min(255, 255 * (a * (1 - v) + b * v) * mottling)
          }
          this.base[p + 3] = 255
        }
    }
    this.map.update(paintWorked(this.base, areas, this.pixels, spec))
    return true
  }
  update(spec: WorldSpec, camera: GroundView, occupied: TreeCells, overhead: boolean) {
    if (spec !== this.spec) {
      this.trees.clear()
      this.detail.clear()
      this.last = ''
      this.spec = spec
      for (const mesh of this.meshes.values()) mesh.setEnabled(false)
    }
    if (!natural(spec)) return
    // Keep the high-resolution part of the directional shadow map around the active camera.
    const sun = this.shadow.getLight(),
      dir = sun.direction.normalizeToNew()
    sun.position.set(camera.position.x - dir.x * 82, -dir.y * 82, camera.position.z - dir.z * 82)
    sun.shadowMinZ = 1
    sun.shadowMaxZ = 170
    const x = Math.round(camera.position.x / 2) * 2,
      z = Math.round(camera.position.z / 2) * 2
    const reach = Math.min(240, camera.maxZ)
    const state = [x, z, reach, occupied.revision, overhead].join('/')
    if (this.last === state) return
    this.last = state
    this.trees.update(spec, x, z, reach)
    if (!overhead) this.detail.update(spec, x, z, 32)
    const batches = new Map<Style, number[]>()
    for (const group of [this.trees, this.detail]) {
      if (group === this.detail && overhead) continue
      for (const chunk of group.chunks.values())
        for (const [i, t] of chunk.entries()) {
          const distance = Math.hypot(x - t.x, z - t.z)
          // Half of the grass is enough where single tufts can no longer be told apart.
          if (i % 2 && t.style === 'grass' && distance > 14) continue
          const cliff = t.style === 'cliff' || t.style === 'arch'
          if (distance > (group === this.detail ? 26 : reach) || occupied.at(t.cx, t.cz)) continue
          // Distant outcrops only silhouette the horizon. Never mask a buildable cell nearby or in plan view.
          const f = cliff
            ? overhead
              ? 0
              : clamp((distance - 48) / 34)
            : group === this.detail
              ? clamp((26 - distance) / 10)
              : 1
          if (!f) continue
          let style = t.style
          if (distance > 52 || overhead) {
            if (style === 'pine') style = 'spruce'
            if (style === 'crown') style = 'distant'
          }
          let batch = batches.get(style)
          if (!batch) batches.set(style, (batch = []))
          const c = Math.cos(t.angle) * t.w * f,
            s = Math.sin(t.angle) * t.w * f
          batch.push(c, 0, -s, 0, 0, t.h * f, 0, 0, s, 0, c, 0, t.x, t.y, t.z, 1)
        }
    }
    for (const [style, mesh] of this.meshes) mesh.setEnabled(batches.has(style))
    for (const [style, batch] of batches) {
      let mesh = this.meshes.get(style)
      if (!mesh) {
        mesh = styles[style]().mesh(
          this.scene,
          'Tal · ' + style,
          style === 'grass' || style === 'red' ? 'upright' : style === 'rock' || style === 'cliff' || style === 'arch' ? 'facets' : 'smooth',
        )
        mesh.material = this.surface
        this.meshes.set(style, mesh)
        if (style === 'pine' || style === 'crown' || style === 'rock' || style === 'cliff' || style === 'arch') this.shadow.addShadowCaster(mesh)
      }
      mesh.thinInstanceSetBuffer('matrix', new Float32Array(batch))
    }
  }
  dispose() {
    this.trees.clear()
    this.detail.clear()
    for (const mesh of this.meshes.values()) mesh.dispose()
    this.meshes.clear()
    this.surface.dispose()
    this.map.dispose()
  }
}
