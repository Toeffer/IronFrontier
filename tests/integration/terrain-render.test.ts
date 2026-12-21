import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Scene } from '@babylonjs/core/scene'
import type { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import { expect, it } from 'vitest'
import { footprintRise, ground } from '../../src/core/terrain-access'
import { WORLD_GENERATOR_VERSION } from '../../src/core/world-terrain'
import { createWorldSpec } from '../../src/core/world-spec'
import { add, catalog, type Kind } from '../../src/data/catalog'
import { implemented } from '../../src/data/tech'
import { FactoryView } from '../../src/rendering/factory'
import { GroundSections } from '../../src/rendering/ground-sections'
import type { Landscape } from '../../src/rendering/landscape'
import { sectionKey } from '../../src/rendering/sections'
import { SessionWorld } from '../../src/simulation/objectives'

// V0.10 C03: neues Gelände (C01) in Darstellung und Bauhöhe — Nachbarabschnitte ohne Spalt, Anlagen setzen auf der
// Bodenhöhe auf (nicht auf 0), Bestand bleibt auf Höhe 0.
const spec = createWorldSpec({ width: 512, depth: 512, seed: 7, generator: 'world', generatorVersion: WORLD_GENERATOR_VERSION, layout: 'testgrid' })
const shadow = { addShadowCaster: () => {}, removeShadowCaster: () => {} } as unknown as ShadowGenerator
const land = { shadow } as unknown as Landscape
const positions = (mesh: { getVerticesData(kind: string): ArrayLike<number> | null } | undefined) =>
  Array.from(mesh?.getVerticesData(VertexBuffer.PositionKind) ?? [])

it('C03: Nachbarabschnitte des neuen Geländes haben identische Kanten (kein Spalt)', () => {
  const scene = new Scene(new NullEngine()),
    sections = new GroundSections(scene, new StandardMaterial('Wiese', scene))
  // Kamera an der Abschnittsgrenze x = 128 m (32 Zellen), Sichtweite 40 m: Abschnitte (0,0) und (1,0) sind aktiv.
  expect(sections.update(spec, { position: { x: 128, z: 64 }, maxZ: 40 })).toBe(true)
  const left = sections.mesh(sectionKey({ sx: 0, sz: 0 })),
    right = sections.mesh(sectionKey({ sx: 1, sz: 0 }))
  expect(left && right).toBeTruthy()
  const l = positions(left),
    r = positions(right),
    edge: number[] = []
  for (let lz = 0; lz < 33; lz++) {
    const a = (lz * 33 + 32) * 3,
      b = lz * 33 * 3
    expect(l[a]).toBe(128)
    expect(l[a]).toBe(r[b])
    expect(l[a + 1]).toBe(r[b + 1]) // gleiche Höhe auf beiden Seiten der Abschnittskante
    expect(l[a + 2]).toBe(r[b + 2])
    edge.push(l[a + 1] as number)
  }
  // Das neue Gelände hat Relief: die Randknoten liegen nicht alle auf einer Höhe.
  expect(Math.max(...edge) - Math.min(...edge)).toBeGreaterThan(0.1)
  sections.dispose()
  scene.dispose()
})

it('C03: Anlagen setzen auf der Bodenhöhe auf; Bestand bleibt auf 0', () => {
  const scene = new Scene(new NullEngine()),
    view = new FactoryView(scene, land, 'classic')
  const w = new SessionWorld(true, 'industrial', spec)
  w.researched = [...implemented]
  // Bebaubare Zelle mit deutlicher Bodenhöhe suchen (Grundfläche flach genug für eine Anlage).
  let spot: { x: number; z: number; height: number } | null = null
  for (let z = 40; z < 300 && !spot; z++)
    for (let x = 40; x < 300 && !spot; x++) {
      const h = ground(spec, x * 4 + 2, z * 4 + 2)
      if (h > 1 && footprintRise(spec, [{ x, z }]) <= 0.3) spot = { x, z, height: h }
    }
  expect(spot, 'bebaubarer Hang').not.toBeNull()
  const p = { kind: 'storage' as Kind, x: spot!.x, z: spot!.z, rotation: 0, left: false }
  add(w.inventory, w.buildCost('storage', p))
  expect(w.place(p, { x: p.x, z: p.z, range: 3, px: -1000, pz: -1000 })).toBe('ok')
  const b = w.at(spot!.x, spot!.z)!,
    cx = spot!.x * 4 + 2,
    cz = spot!.z * 4 + 2,
    camera = new FreeCamera('Testkamera', new Vector3(cx, 8, cz), scene)
  camera.maxZ = 160
  camera.setTarget(new Vector3(cx + 12, 0, cz))
  view.sync(w, camera)
  // Die Anlage steht auf der Bodenhöhe: nicht auf 0 (schwebend/vergraben), sondern auf ihrer Grundfläche.
  const mesh = scene.getMeshByName('Maschine ' + b.id)
  expect(mesh).not.toBeNull()
  expect(mesh!.position.y).toBeCloseTo(ground(spec, cx, cz), 6)
  expect(mesh!.position.y).toBeCloseTo(spot!.height, 6)
  expect(mesh!.position.y).toBeGreaterThan(1)
  // Bestand bleibt unberührt: eine Anlage im alten Gelände steht weiter auf Höhe 0.
  const legacy = new SessionWorld()
  add(legacy.inventory, catalog.storage.cost)
  expect(legacy.place({ kind: 'storage', x: 24, z: 33, rotation: 0, left: false }, { x: 24, z: 33, range: 3, px: -1000, pz: -1000 })).toBe('ok')
  const lb = legacy.at(24, 33)!,
    lc = new FreeCamera('Kamera', new Vector3(24 * 4 + 2, 8, 33 * 4 + 2), scene)
  lc.maxZ = 160
  lc.setTarget(new Vector3(24 * 4 + 14, 0, 33 * 4 + 2))
  view.sync(legacy, lc)
  expect(scene.getMeshByName('Maschine ' + lb.id)!.position.y).toBe(0)
  scene.dispose()
})

