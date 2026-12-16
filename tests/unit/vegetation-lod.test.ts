import { expect, it } from 'vitest'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import { Scene } from '@babylonjs/core/scene'
import type { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { VegetationLod } from '../../src/rendering/vegetation-lod'
import { rockSlabs } from '../../src/rendering/landscape'
import { props, ground, spawn, SEED } from '../../src/core/terrain'

const shadow = { addShadowCaster: () => {} } as unknown as ShadowGenerator

function setup() {
  const scene = new Scene(new NullEngine())
  const camera = new FreeCamera('Ego', new Vector3(spawn.x, spawn.y, spawn.z), scene)
  camera.maxZ = 160
  const lod = new VegetationLod(shadow)
  const mat = new StandardMaterial('Gras', scene)
  const make = (n: string) => CreateCylinder(n, { height: 1, diameterTop: 0, diameterBottom: 1, tessellation: 7 }, scene)
  // A 1 m grid over the east and west halves of the map, as the grasses are laid out.
  const grass: number[][] = []
  for (let x = 0; x < 384; x += 1.5)
    for (let z = 0; z < 256; z += 1.5) grass.push([x + 0.2, 0.1, z + 0.3, 0.2, 0.3, 0.27, 0])
  lod.add('grass', 'Gräser', grass, make, mat)
  const view = (x: number, z: number) => {
    camera.position.set(x, spawn.y, z)
    lod.update(camera)
  }
  return { lod, camera, grass, make, mat, view }
}

// Nearest distance from a point to the chunk named 'Gräser cx,cz' (64 m squares).
function distance(name: string, x: number, z: number) {
  const [cx, cz] = name.split(' ')[1].split(',').map(Number)
  return Math.hypot(Math.max(cx * 64 - x, 0, x - (cx + 1) * 64), Math.max(cz * 64 - z, 0, z - (cz + 1) * 64))
}

it('splits the grass into chunks that hold every entry once', () => {
  const { lod, grass } = setup()
  expect(lod.instances('grass')).toBe(grass.length)
  expect(lod.meshes('grass').length).toBeGreaterThan(1)
  const total = lod.meshes('grass').reduce((sum, m) => sum + m.thinInstanceCount, 0)
  expect(total).toBe(grass.length)
})

it('shows only the chunks near the spawn at a view distance of 160', () => {
  const { lod, view } = setup()
  view(spawn.x, spawn.z)
  const cutoff = 0.45 * 160
  for (const m of lod.meshes('grass')) expect(m.isEnabled()).toBe(distance(m.name, spawn.x, spawn.z) <= cutoff)
  expect(lod.meshes('grass').find((m) => m.name === 'Gräser 1,1')!.isEnabled()).toBe(true)
  expect(lod.meshes('grass').find((m) => m.name === 'Gräser 5,3')!.isEnabled()).toBe(false)
})

it('skips the recompute for a move of less than 4 m', () => {
  const { lod, view } = setup()
  view(126, 126)
  const before = lod.recomputes
  view(128, 126)
  expect(lod.recomputes).toBe(before)
  view(131, 126)
  expect(lod.recomputes).toBe(before + 1)
})

it('keeps a chunk shown up to 8 m past its cutoff', () => {
  const { lod, view } = setup()
  // Chunk 3,1 spans x 192 to 256. The grass cutoff at 160 m is 72 m.
  view(122, 100)
  const chunk = () => lod.meshes('grass').find((m) => m.name === 'Gräser 3,1')!
  expect(chunk().isEnabled()).toBe(true)
  view(114, 100)
  expect(chunk().isEnabled()).toBe(true)
  view(109, 100)
  expect(chunk().isEnabled()).toBe(false)
})

it('keeps the concept rock slabs on the props rock positions', () => {
  const rocks = props(SEED).filter((p) => !p.tree)
  expect(rocks.length).toBeGreaterThan(0)
  for (const { x, z, size: k, angle: r } of rocks) {
    const slabs = rockSlabs(x, ground(x, z), z, k, r)
    expect(slabs.length).toBeGreaterThanOrEqual(2)
    expect(slabs.length).toBeLessThanOrEqual(4)
    for (const [grey, [sx, , sz]] of slabs) {
      expect([0, 1]).toContain(grey)
      expect(Math.abs(sx - x)).toBeLessThanOrEqual(0.03 * k + 1e-9)
      expect(Math.abs(sz - z)).toBeLessThanOrEqual(0.03 * k + 1e-9)
    }
  }
})
