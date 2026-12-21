import { expect, it } from 'vitest'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import { Scene } from '@babylonjs/core/scene'
import type { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { VegetationLod } from '../../src/rendering/vegetation-lod'
import { Coppice } from '../../src/rendering/coppice'
import { rockSlabs } from '../../src/rendering/landscape'
import { props, ground, spawn, SEED } from '../../src/core/terrain'
import { SessionWorld } from '../../src/simulation/objectives'
import { stands } from '../../src/simulation/fieldwork'

const shadow = { addShadowCaster: () => {}, removeShadowCaster: () => {} } as unknown as ShadowGenerator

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

// V0.10 B04: Abschnitte werden erst mit der Sicht gebaut, beim Verlassen entsorgt und beim Zurückkehren neu gebaut.
it('splits the grass into chunks that hold every entry once', () => {
  const { lod, view, grass } = setup()
  expect(lod.instances('grass')).toBe(grass.length)
  expect(lod.chunkCount('grass')).toBeGreaterThan(1)
  // Vor der ersten Sicht ist kein Abschnitt gebaut.
  expect(lod.meshes('grass')).toHaveLength(0)
  view(126, 126)
  const total = lod.meshes('grass').reduce((sum, m) => sum + m.thinInstanceCount, 0)
  expect(total).toBe(lod.activeInstances('grass'))
  expect(total).toBeGreaterThan(0)
  expect(total).toBeLessThan(grass.length) // nur die Abschnitte in Sichtweite
  expect(lod.built).toBe(lod.meshes('grass').length)
  // Kein Eintrag doppelt: gleiche Namen kommen nur einmal vor.
  const names = lod.meshes('grass').map((m) => m.name)
  expect(new Set(names).size).toBe(names.length)
})

it('shows only the chunks near the spawn at a view distance of 160', () => {
  const { lod, view } = setup()
  view(spawn.x, spawn.z)
  const cutoff = 0.45 * 160
  for (const m of lod.meshes('grass')) expect(distance(m.name, spawn.x, spawn.z)).toBeLessThanOrEqual(cutoff + 8)
  expect(lod.meshes('grass').find((m) => m.name === 'Gräser 1,1')?.isEnabled()).toBe(true)
  // Ferne Abschnitte sind nicht nur ausgeblendet, sondern entsorgt.
  expect(lod.meshes('grass').find((m) => m.name === 'Gräser 5,3')).toBeUndefined()
  expect(lod.disposed).toBe(0)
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

it('keeps a chunk shown up to 8 m past its cutoff, then releases and rebuilds it once', () => {
  const { lod, view } = setup()
  // Chunk 3,1 spans x 192 to 256. The grass cutoff at 160 m is 72 m.
  view(122, 100)
  const chunk = () => lod.meshes('grass').find((m) => m.name === 'Gräser 3,1')
  expect(chunk()?.isEnabled()).toBe(true)
  view(114, 100)
  expect(chunk()?.isEnabled()).toBe(true)
  view(109, 100)
  expect(chunk()).toBeUndefined() // entsorgt, nicht nur deaktiviert
  expect(lod.disposed).toBeGreaterThan(0)
  // Zurückkehren: genau eine Instanz mit diesem Namen, keine Doppelung.
  view(122, 100)
  expect(lod.meshes('grass').filter((m) => m.name === 'Gräser 3,1')).toHaveLength(1)
  expect(lod.meshes('grass').filter((m) => m.name === 'Gräser 3,1')[0].isEnabled()).toBe(true)
})

// V0.10 B04: Wechsel mit abgeerntetem Bestand — kein sofortiges Nachwachsen, keine doppelten Instanzen.
it('B04: ein abgeernteter Bestand wächst beim Abschnittswechsel nicht sofort nach und bleibt einmalig', () => {
  const scene = new Scene(new NullEngine()),
    coppice = new Coppice(scene),
    w = new SessionWorld(true)
  const [x0, z0] = stands[0]
  expect(stands.length).toBeGreaterThan(2)
  // Alle Stände in Sicht, keiner abgeerntet: alle stehen.
  coppice.update(w)
  expect(coppice.active()).toBe(stands.length)
  expect(coppice.visible(0)).toBe(true)
  // Bestand 0 ist abgeerntet und wächst erst in 600 Ticks nach (Simulation: w.work.cuts).
  w.work.cuts[0] = w.tick + 600
  coppice.update(w)
  expect(coppice.visible(0)).toBe(false)
  expect(coppice.visible(1)).toBe(true)
  // Abschnitt des Bestands 0 verlassen: die Instanz wird entsorgt.
  coppice.update(w, { includes: (x, z) => !(x === x0 && z === z0) })
  expect(coppice.instance(0)).toBeNull()
  expect(coppice.visible(0)).toBe(false)
  expect(coppice.active()).toBe(stands.length - 1)
  // Zurückkehren: neu gebaut, aber weiterhin abgeerntet — kein sofortiges Nachwachsen.
  coppice.update(w)
  expect(coppice.instance(0)).not.toBeNull()
  expect(coppice.visible(0)).toBe(false)
  expect(coppice.visible(1)).toBe(true)
  // Keine doppelten Instanzen: ein Standort, eine Instanz; Zähler nur echte Erzeugungen/Freigaben.
  expect(coppice.active()).toBe(stands.length)
  expect(coppice.built).toBe(stands.length + 1)
  expect(coppice.disposed).toBe(1)
  // Nachwachsen kommt aus der Simulation: Tick über cuts[0] hinaus → Bestand steht wieder.
  while (w.tick < w.work.cuts[0]) w.step()
  coppice.update(w)
  expect(coppice.visible(0)).toBe(true)
  // Ein weiterer Aufruf ohne Zustandsänderung erzeugt keine neuen Instanzen.
  const built = coppice.built
  coppice.update(w)
  expect(coppice.built).toBe(built)
  expect(coppice.active()).toBe(stands.length)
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

