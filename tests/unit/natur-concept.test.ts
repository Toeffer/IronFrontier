import { expect, it, vi } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import '@babylonjs/core/Meshes/thinInstanceMesh'
import { buildable, CELL, deposits, fluidAt, fluidDeposits, onPass, ore, props, SEED, station } from '../../src/core/terrain'
import { landscape } from '../../src/rendering/landscape'
import { extraTrees, undergrowth } from '../../src/rendering/nature'

// The procedural textures need a 2D canvas, which the Node test does not have; their pixels are not checked here.
vi.mock('../../src/rendering/sky', () => ({ skyDome: () => null }))
vi.mock('../../src/rendering/surfaces', () => ({ groundDetail: () => null, sign: () => null }))

// K5 (D-69): the concept decoration never stands on buildable ground, a pass, a deposit or the station yard.
const tile = (v: number) => Math.floor(v / CELL)
const blocked = (x: number, z: number) => {
  const tx = tile(x),
    tz = tile(z)
  return buildable(tx, tz) || onPass(x, z) || ore(tx, tz) !== null || fluidAt(tx, tz) !== null || (Math.abs(tx - station.x) <= 2 && Math.abs(tz - station.z) <= 2)
}

it('Unterholz liegt nur auf freiem Boden, nie auf Bauland, Pässen, Vorkommen oder dem Stationshof', () => {
  const { tufts, ferns, shrubs } = undergrowth()
  expect(tufts.length + ferns.length + shrubs.length).toBeGreaterThan(300)
  for (const entry of [...tufts, ...ferns, ...shrubs]) expect(blocked(entry[0], entry[2]), entry.slice(0, 3).join(',')).toBe(false)
  for (const t of extraTrees()) expect(blocked(t.x, t.z), 'Baum ' + t.x + ',' + t.z).toBe(false)
})

// D-71: vegetation keeps 1.5 m plus its own radius from every blocked cell and pass. Sampled on a 0.5 m grid, so a
// sliver closer than 0.5 m to an edge can pass unseen; the implementation checks the cell edges exactly.
const MARGIN = 1.5
function intrudes(x: number, z: number, reach: number) {
  for (let dx = -reach; dx <= reach; dx += 0.5)
    for (let dz = -reach; dz <= reach; dz += 0.5) if (dx * dx + dz * dz < reach * reach && blocked(x + dx, z + dz)) return true
  return false
}

it('Unterholz und Bäume halten 1,5 m plus eigenen Radius zu gesperrten Zellen', () => {
  const { tufts, ferns, shrubs } = undergrowth()
  for (const entry of [...tufts, ...ferns, ...shrubs])
    expect(intrudes(entry[0], entry[2], MARGIN + entry[3] / 2), 'Unterholz ' + entry.slice(0, 3).join(',')).toBe(false)
  for (const t of extraTrees()) expect(intrudes(t.x, t.z, MARGIN + 1.5 * t.k), 'Baum ' + t.x + ',' + t.z).toBe(false)
})

it('die Vorkommen und Passagen der Karte sind auch im Unterholz-Test wirksam', () => {
  // Guard for the check above: a deposit cell and a pass point are really blocked.
  const [d] = deposits.filter((e) => e.since === 1)
  expect(blocked(d.cells[0][0] * CELL + 2, d.cells[0][1] * CELL + 2)).toBe(true)
  expect(fluidDeposits.length).toBeGreaterThan(0)
  expect(blocked(256, 126)).toBe(true)
})

// Recorded before K5: the prop count of the three streams of props() together, and how many are trees.
const PROP_COUNT = 407
const PROP_TREES = 304

// The decoration streams are new, so the Erzader spheres and the props of the classic landscape stay where they were.
// 0.9.7-C1 (D-72): concept nuggets are thin instances of one mesh per item; their matrices carry the same x and z.
it('Erzader-Positionen sind in beiden Stilen gleich', () => {
  const scenes = (['classic', 'concept'] as const).map((style) => {
    const engine = new NullEngine()
    const scene = new Scene(engine)
    landscape(scene, style)
    const spheres = scene.meshes
      .filter((m): m is Mesh => m.name === 'Erzader')
      .flatMap((m) => (m.thinInstanceCount > 0 ? m.thinInstanceGetWorldMatrices().map((mx) => [mx.m[12], mx.m[14]]) : [[m.position.x, m.position.z]]))
    return { engine, spheres }
  })
  try {
    expect(scenes[0].spheres.length).toBe(deposits.reduce((n, d) => n + d.cells.length * 10, 0))
    expect(scenes[1].spheres.length).toBe(scenes[0].spheres.length)
    // Float32 instance matrices, so every classic nugget must have a concept nugget within 1 mm.
    for (const [x, z] of scenes[0].spheres)
      expect(scenes[1].spheres.some(([u, v]) => Math.abs(u - x) < 1e-3 && Math.abs(v - z) < 1e-3), `${x} ${z}`).toBe(true)
  } finally {
    for (const s of scenes) s.engine.dispose()
  }
})

it('props() bleibt unverändert (Stream des Grundbestands)', () => {
  const list = props(SEED)
  expect(list.length).toBe(PROP_COUNT)
  expect(list.filter((p) => p.tree).length).toBe(PROP_TREES)
})
