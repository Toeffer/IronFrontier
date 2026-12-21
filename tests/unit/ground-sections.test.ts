import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Scene } from '@babylonjs/core/scene'
import { expect, it } from 'vitest'
import { vertexHeight } from '../../src/core/terrain'
import { createWorldSpec, LEGACY_WORLD } from '../../src/core/world-spec'
import { GroundSections } from '../../src/rendering/ground-sections'
import { sectionKey } from '../../src/rendering/sections'

// V0.10 B03: der Boden entsteht abschnittsweise (B02). Jede gültige Zelle gehört zu genau einem Abschnitt; an den
// Kanten zweier Abschnitte stehen dieselben Höhen- und Normalenwerte; gleiche Sicht baut nichts neu; Verlassen und
// Zurückkehren entsorgt und baut mit identischen Werten wieder auf.
const twin = createWorldSpec({ width: 512, depth: 512, seed: 7, generator: 'testflat', generatorVersion: 0, layout: 'testgrid' })
const cameraAt = (x: number, z: number, maxZ = 50) => ({ position: { x, y: 2, z }, maxZ })
const positions = (mesh: { getVerticesData(kind: string): ArrayLike<number> | null } | undefined) =>
  Array.from(mesh?.getVerticesData(VertexBuffer.PositionKind) ?? [])
const normals = (mesh: { getVerticesData(kind: string): ArrayLike<number> | null } | undefined) =>
  Array.from(mesh?.getVerticesData(VertexBuffer.NormalKind) ?? [])

it('B03: Boden wird je Abschnitt gebaut, entsorgt und mit identischen Kantenwerten neu geladen', () => {
  const scene = new Scene(new NullEngine()),
    grass = new StandardMaterial('Wiese', scene),
    ground = new GroundSections(scene, grass)
  // Kamera am Spawn (126 m, 126 m) mit 50 m Reichweite: Zellen 19..44 → Abschnitte 0 und 1 je Achse (32er-Raster).
  expect(ground.update(LEGACY_WORLD, cameraAt(126, 126))).toBe(true)
  expect(ground.activeKeys).toEqual([0, 1, 64, 65]) // (0,0), (1,0), (0,1), (1,1)
  expect(ground.active).toBe(4)
  expect(ground.created).toBe(4)
  expect(ground.disposed).toBe(0)
  // Jedes Mesh ist ein echter Szenenknoten mit Bodenkennzeichen und dem gemeinsamen Material.
  for (const key of ground.activeKeys) {
    const mesh = ground.mesh(key)!
    expect(mesh.name).toMatch(/^Baugrund \d+,\d+$/)
    expect(mesh.metadata).toEqual({ ground: true, section: key })
    expect(mesh.material).toBe(grass)
  }
  // Kantenwerte: rechte Kante von Abschnitt (0,0) und linke Kante von (1,0) liegen auf denselben Gitterpunkten.
  const left = ground.mesh(sectionKey({ sx: 0, sz: 0 }))!,
    right = ground.mesh(sectionKey({ sx: 1, sz: 0 }))!,
    l = positions(left),
    r = positions(right)
  expect(l.length).toBe(33 * 33 * 3)
  for (let lz = 0; lz < 33; lz++) {
    const a = (lz * 33 + 32) * 3, // x = 32 (Weltmeter 128)
      b = (lz * 33 + 0) * 3, // x = 32 derselben Weltzeile
      worldZ = (0 + lz) * 4
    expect(l[a]).toBe(128)
    expect(l[a]).toBe(r[b])
    expect(l[a + 1]).toBeCloseTo(vertexHeight(128, worldZ), 5)
    expect(l[a + 1]).toBe(r[b + 1])
    expect(l[a + 2]).toBe(r[b + 2])
  }
  const ln = normals(left),
    rn = normals(right)
  for (let lz = 0; lz < 33; lz++) expect(ln[(lz * 33 + 32) * 3]).toBe(rn[(lz * 33) * 3])
  // Gleiche Sicht und kleine Bewegung innerhalb desselben Abschnitts: kein Neuaufbau.
  expect(ground.update(LEGACY_WORLD, cameraAt(126, 126))).toBe(false)
  expect(ground.update(LEGACY_WORLD, cameraAt(140, 140))).toBe(false)
  expect([ground.created, ground.disposed, ground.active]).toEqual([4, 0, 4])
  // Teleport an den fernen Rand: alte Abschnitte entsorgt, neuer gebaut.
  expect(ground.update(LEGACY_WORLD, cameraAt(380, 380, 20))).toBe(true)
  expect(ground.activeKeys).toEqual([sectionKey({ sx: 2, sz: 2 })])
  expect([ground.created, ground.disposed]).toEqual([5, 4])
  // Zurückkehren: neu gebaut mit genau denselben Werten wie beim ersten Laden.
  expect(ground.update(LEGACY_WORLD, cameraAt(126, 126))).toBe(true)
  expect(ground.created).toBe(9)
  expect(positions(ground.mesh(sectionKey({ sx: 0, sz: 0 }))!)).toEqual(l)
  expect(normals(ground.mesh(sectionKey({ sx: 0, sz: 0 }))!)).toEqual(ln)
  // Freigabe entsorgt alle aktiven Abschnitte.
  ground.dispose()
  expect(ground.active).toBe(0)
  expect(ground.created).toBe(9)
  expect(ground.disposed).toBe(9)
  scene.dispose()
})

it('B03: auch die 512er-Testwelt wird in 16 × 16 Abschnitten flach geladen', () => {
  const scene = new Scene(new NullEngine()),
    grass = new StandardMaterial('Wiese', scene),
    ground = new GroundSections(scene, grass, false)
  // Kamera (1000 m, 1000 m) mit 100 m Reichweite: Zellen 225..275 → Abschnitte 7 und 8 je Achse.
  expect(ground.update(twin, cameraAt(1000, 1000, 100))).toBe(true)
  expect(ground.activeKeys).toEqual([
    sectionKey({ sx: 7, sz: 7 }),
    sectionKey({ sx: 8, sz: 7 }),
    sectionKey({ sx: 7, sz: 8 }),
    sectionKey({ sx: 8, sz: 8 }),
  ])
  expect(ground.stats()).toMatchObject({ active: [ground.activeKeys[0], ground.activeKeys[1], ground.activeKeys[2], ground.activeKeys[3]], created: 4, disposed: 0, world: '512x512' })
  // Flache Testwelt: alle Höhen 0; klassische Farbe trägt Scheitelpunktfarben.
  const mesh = ground.mesh(sectionKey({ sx: 7, sz: 7 }))!,
    p = positions(mesh)
  for (let i = 1; i < p.length; i += 3) expect(p[i]).toBe(0)
  expect(mesh.getVerticesData(VertexBuffer.ColorKind)?.length).toBe(33 * 33 * 4)
  // Weltwechsel entsorgt die alten Abschnitte und baut die neue Welt.
  expect(ground.update(LEGACY_WORLD, cameraAt(126, 126))).toBe(true)
  expect(ground.stats().world).toBe('96x96')
  expect(ground.created).toBe(8)
  expect(ground.disposed).toBe(4)
  ground.dispose()
  scene.dispose()
})
