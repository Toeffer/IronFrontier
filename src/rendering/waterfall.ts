import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder'
import { CreateRibbon } from '@babylonjs/core/Meshes/Builders/ribbonBuilder'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import { random } from '../core/terrain'
import type { Rock } from '../core/world-rocks'
import { PilotSmoke, type Chimney } from './pilot-smoke'

// Course of the water in units of the rock (z, y, half width): over the cap, down the channel, into the lake.
const COURSE = [
  [0.55, 0.985, 0.14],
  [0.2, 0.98, 0.2],
  [-0.08, 0.975, 0.26],
  [-0.2, 0.95, 0.28],
  [-0.27, 0.86, 0.28],
  [-0.32, 0.7, 0.29],
  [-0.36, 0.5, 0.3],
  [-0.39, 0.28, 0.32],
  [-0.41, 0.1, 0.34],
  [-0.42, -0.05, 0.36],
] as const
const RINGS = 4

// Long strands that repeat in both directions; the gaps between them let the rock show through.
function strands(scene: Scene, seed: number, cover: number) {
  const w = 128,
    h = 128,
    rand = random(seed),
    bytes = new Uint8Array(w * h * 4),
    waves = Array.from({ length: 9 }, (_, i) => [2 + i * 3, rand() * 6.28, 1 + Math.floor(rand() * 3), rand() * 6.28])
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const u = (i / w) * Math.PI * 2,
        v = (j / h) * Math.PI * 2
      let n = 0
      for (const [f, a, g, b] of waves) n += Math.sin(u * f + a + 0.9 * Math.sin(v * g + b)) * (0.75 + 0.25 * Math.sin(v * g + a)) / 3
      const t = Math.min(1, Math.max(0, cover + n * 0.45)),
        fray = 5 + 3 * Math.sin(v * 2 + seed) + 2 * Math.sin(v * 5 + (i > w / 2 ? 2 : 0)),
        edge = Math.min(1, Math.max(0, Math.min(i, w - 1 - i) - fray) / 8),
        tone = 0.74 + 0.26 * t
      bytes.set([222 * tone + 26, 236 * tone + 16, 244 * tone + 11, 255 * t * edge], (j * w + i) * 4)
    }
  return RawTexture.CreateRGBATexture(bytes, w, h, scene, true)
}

// D-93: the water of the fall. It moves with the game tick, so a paused game stands still.
export class Waterfall {
  private readonly sheets: { mesh: Mesh; texture: RawTexture; speed: number }[] = []
  private readonly foam: Mesh
  private readonly mist: PilotSmoke
  private readonly sources: Chimney[]
  private readonly rings = new Float32Array(RINGS * 16)
  private readonly shades = new Float32Array(RINGS * 4)
  private readonly pool: { x: number; y: number; z: number }
  constructor(scene: Scene, private readonly rock: Rock) {
    const { w, h, angle } = rock,
      c = Math.cos(angle),
      s = Math.sin(angle),
      at = (u: number, y: number, v: number) => new Vector3(rock.x + (u * c + v * s) * w, rock.y + y * h, rock.z + (v * c - u * s) * w)
    const surface = (name: string, texture: RawTexture) => {
      const m = new StandardMaterial(name, scene)
      texture.hasAlpha = true
      m.diffuseTexture = texture
      m.useAlphaFromDiffuseTexture = true
      m.specularColor.set(0.05, 0.05, 0.05)
      m.emissiveColor.set(0.1, 0.12, 0.13)
      m.backFaceCulling = false
      return m
    }
    // A closed body of water and loose strands in front of it, at different speeds.
    for (const [seed, cover, out, speed, repeat] of [
      [17, 0.86, 0, 0.42, 1.6],
      [71, 0.42, 0.025, 0.61, 1.1],
    ]) {
      const paths = [-1, -0.5, 0, 0.5, 1].map((u) => COURSE.map(([z, y, half]) => at(u * half, y + out * 0.3, z - out - 0.03 * (1 - u * u)))),
        mesh = CreateRibbon('Wasserfall', { pathArray: paths, sideOrientation: 2 }, scene),
        uv: number[] = [],
        normals: number[] = []
      let run = 0
      const length = COURSE.map(([z, y], i) => (run += i ? Math.hypot((z - COURSE[i - 1][0]) * w, (y - COURSE[i - 1][1]) * h) : 0))
      // Ribbon with both sides stores every point twice; the light comes as on open ground.
      for (let side = 0; side < mesh.getTotalVertices() / (5 * COURSE.length); side++)
        for (let u = 0; u < 5; u++)
          for (const l of length) {
            uv.push(u / 4, l / 12 / repeat)
            normals.push(-0.5 * s, 0.86, -0.5 * c)
          }
      mesh.setVerticesData('uv', uv)
      mesh.setVerticesData('normal', normals)
      const texture = strands(scene, seed, cover)
      mesh.material = surface('Wasserfall', texture)
      mesh.alphaIndex = this.sheets.length // Behind the surface of the lake and the mist.
      mesh.isPickable = false
      this.sheets.push({ mesh, texture, speed })
    }
    const pool = at(0, 0, -0.44)
    this.pool = pool
    const n = 64,
      rand = random(5),
      bytes = new Uint8Array(n * n * 4)
    for (let i = 0; i < n * n; i++) {
      const x = ((i % n) + 0.5) / n - 0.5,
        z = (Math.floor(i / n) + 0.5) / n - 0.5,
        r = Math.hypot(x, z) * 2,
        a = Math.max(0, 1 - Math.abs(r - 0.7) / 0.28) * (0.45 + 0.55 * rand())
      bytes.set([240, 248, 252, 255 * a], i * 4)
    }
    this.foam = CreateGround('Wasserfall · Schaum', { width: 2, height: 2 }, scene)
    this.foam.material = surface('Schaum', RawTexture.CreateRGBATexture(bytes, n, n, scene))
    this.foam.isPickable = false
    this.foam.hasVertexAlpha = true
    this.foam.alphaIndex = Infinity
    this.foam.alwaysSelectAsActiveMesh = true
    this.foam.thinInstanceSetBuffer('matrix', this.rings, 16, false)
    this.foam.thinInstanceSetBuffer('color', this.shades, 4, false)
    this.mist = new PilotSmoke(scene, 'Gischt', 260)
    this.mist.mesh.alphaIndex = Infinity
    this.sources = [-0.36, -0.22, -0.08, 0.08, 0.22, 0.36].map((u, i) => ({ ...xyz(at(u, 0, i % 2 ? -0.62 : -0.48)), scale: 4 }))
  }
  update(camera: { position: { x: number; z: number } }, time: number, night: number) {
    for (const { texture, speed } of this.sheets) texture.vOffset = -((time * speed) / 10) % 1
    const { w, angle } = this.rock
    for (let i = 0; i < RINGS; i++) {
      const t = (time / 34 + i / RINGS) % 1,
        r = w * (0.24 + 0.5 * t),
        c = Math.cos(angle + i * 1.9) * r,
        s = Math.sin(angle + i * 1.9) * r
      this.rings.set([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, this.pool.x, this.pool.y + 0.05 + i * 0.01, this.pool.z, 1], i * 16)
      this.shades.set([1, 1, 1, 0.85 * Math.min(1, t * 5) * (1 - t)], i * 4)
    }
    this.foam.thinInstanceBufferUpdated('matrix')
    this.foam.thinInstanceBufferUpdated('color')
    this.mist.update(this.sources, camera, time * 1.6, night)
    // Spray is cooler than smoke, most of all at night.
    ;(this.mist.mesh.material as StandardMaterial).emissiveColor.set(0.84 - 0.62 * night, 0.89 - 0.6 * night, 0.92 - 0.5 * night)
  }
  dispose() {
    for (const m of [...this.sheets.map((s) => s.mesh), this.foam, this.mist.mesh]) m.dispose(false, true)
  }
}
const xyz = ({ x, y, z }: Vector3) => ({ x, y, z })
