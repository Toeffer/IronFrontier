import { it, expect } from 'vitest'
import { createWorldSpec, LEGACY_WORLD } from '../../src/core/world-spec'
import { decode, encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'
import { spawn } from '../../src/core/terrain'
function fixture() {
  const w = new SessionWorld()
  for (const [kind, x, z] of [
    ['generator', 25, 31],
    ['miner', 24, 31],
    ['belt', 24, 32],
    ['smelter', 24, 33],
  ] as const) {
    const p = { kind, x, z, rotation: 0, left: false }
    expect(w.place(p, { x, z, range: 5, px: x * 4 + 7, pz: z * 4 + 2 })).toBe('ok')
  }
  w.setRecipe(w.at(24, 33)!, 'smelt_iron')
  for (let i = 0; i < 50; i++) w.step()
  return w
}
it('T13 erhält Aufträge, Bandplätze, Cursor und Fortschritt über Laden und weitere Ticks', () => {
  const w = fixture()
  expect(w.sorted().some((b) => b.job)).toBe(true)
  expect(w.sorted().some((b) => b.slots.some(Boolean))).toBe(true)
  const restored = decode(encode(w, spawn))
  expect(restored.pose).toEqual(spawn)
  for (let i = 0; i < 1100; i++) {
    w.step()
    restored.world.step()
  }
  expect(JSON.parse(encode(restored.world, spawn))).toEqual(JSON.parse(encode(w, spawn)))
})
it('T14 lehnt fehlerhafte Saves ab und bewahrt die Referenz', () => {
  const w = fixture(),
    raw = encode(w, spawn)
  for (const change of [
    { schemaVersion: JSON.parse(raw).schemaVersion + 1 },
    { contentVersion: JSON.parse(raw).contentVersion + 1 },
    { terrainVersion: 7 },
    { nextBuildingId: 1 },
    { inventory: { iron_ore: -1 } },
    { inventory: { iron_rod: 501 } },
    { player: { ...spawn, y: Infinity } },
    { buildings: [w.sorted()[0], w.sorted()[0]] },
    { buildings: [{ ...w.sorted()[1], job: { consumed: { iron_rod: 1 }, remaining: 3 } }] },
    { buildings: [{ ...w.sorted()[2], slots: [null, 'unknown'] }] },
    { buildings: [{ ...w.sorted()[3], recipe: 'invalid' }] },
  ])
    expect(() => decode(JSON.stringify({ ...JSON.parse(raw), ...change }))).toThrow()
  expect(() => decode('{')).toThrow()
  expect(encode(w, spawn)).toBe(raw)
})
it('T09/T13 sichert den nächsten Ausgang eines gefüllten Splitters', () => {
  const w = fixture(),
    p = { kind: 'splitter' as const, x: 27, z: 29, rotation: 3, left: false }
  expect(w.place(p, { x: 27, z: 29, range: 4, px: 116, pz: 118 })).toBe('ok')
  const b = w.at(27, 29)!
  b.cursor = 2
  b.slots[0] = 'copper_wire'
  expect(decode(encode(w, spawn)).world.at(27, 29)).toEqual(b)
})

// V0.10 A15 (D-82): Welten außerhalb der Bestandskarte schreiben Schema 26 mit Weltkopf. Erst werden Versionspaar,
// Profil und Welt geprüft und die Welt gebaut, dann der Zustand (Gebäude, Position, Wege, Leitungen) gegen genau diese Welt.
const world512 = createWorldSpec({ width: 512, depth: 512, seed: 7, generator: 'testflat', generatorVersion: 0, layout: 'testgrid' })
const aimAt = (x: number, z: number) => ({ x, z, range: 0, px: -1000, pz: -1000 })

it('A15: 512 × 512 lädt mit Position und Anlage außerhalb des alten Rasters', () => {
  const w = new SessionWorld(false, 'legacy', world512)
  w.guide.enabled = false
  // Zelle (400, 100) in der Ostregion: 1602 m, 402 m — weit jenseits der alten 384-m-Karte.
  expect(w.place({ kind: 'storage', x: 400, z: 100, rotation: 0, left: false }, aimAt(400, 100))).toBe('ok')
  const pose = { x: 1602, y: 1.75, z: 402, pitch: 0.06, yaw: -1.6 }
  const text = encode(w, pose),
    saved = JSON.parse(text)
  expect(saved.schemaVersion).toBe(26)
  expect(saved.contentVersion).toBe(22)
  expect(saved.world).toEqual({ width: 512, depth: 512, seed: 7, generator: 'testflat', generatorVersion: 0, layout: 'testgrid' })
  expect(saved.terrainVersion).toBeUndefined()
  expect(saved.seed).toBeUndefined()
  const { world: loaded, pose: back } = decode(text)
  expect(loaded.spec).toEqual(world512)
  expect(loaded.at(400, 100)?.kind).toBe('storage')
  expect(back).toEqual(pose)
  expect(JSON.parse(encode(loaded, back))).toEqual(saved)
})

it('A15: ungültige Randpositionen, Raster und Kollisionen werden gegen die geladene Welt verworfen', () => {
  const w = new SessionWorld(false, 'legacy', world512)
  w.guide.enabled = false
  expect(w.place({ kind: 'storage', x: 400, z: 100, rotation: 0, left: false }, aimAt(400, 100))).toBe('ok')
  const pose = { x: 1602, y: 1.75, z: 402, pitch: 0.06, yaw: -1.6 }
  const raw = JSON.parse(encode(w, pose))
  // Die alte 384-m-Kante gilt nicht mehr: 2000 m sind gültig, 2047,8 m liegt hinter der 2048-m-Kante der Welt.
  expect(decode(JSON.stringify({ ...raw, player: { ...pose, x: 2000 } })).pose.x).toBe(2000)
  for (const player of [{ x: 2047.8 }, { z: 2047.8 }, { x: 0.2 }, { z: 0.2 }, { x: -1 }])
    expect(() => decode(JSON.stringify({ ...raw, player: { ...pose, ...player } })), JSON.stringify(player)).toThrow('Position')
  // Gebäude außerhalb des Rasters (x = 512) und Kollision zweier Gebäude auf einer Zelle.
  const building = raw.buildings[0]
  expect(() => decode(JSON.stringify({ ...raw, buildings: [{ ...building, x: 512 }] }))).toThrow('Raster')
  expect(() => decode(JSON.stringify({ ...raw, buildings: [building, { ...building, id: 2 }], nextBuildingId: 3 }))).toThrow('Doppelte ID, Zelle oder ID-Folge')
  // Ein beschädigter oder widersprüchlicher Kopf wird abgelehnt und nie als Altformat (96 × 96) gelesen.
  const noWidth = { ...raw.world }
  delete noWidth.width
  for (const world of [undefined, null, {}, noWidth, { ...raw.world, generator: 'moon' }, { ...raw.world, width: 1e6 }, { ...raw.world, layout: 'legacy' }])
    expect(() => decode(JSON.stringify({ ...raw, world })), JSON.stringify(world)).toThrow('Weltbeschreibung')
  // Widersprüchliche Paare: alte Kopfschlüssel im 26er-Stand, fremde Inhaltsversion oder Profil.
  expect(() => decode(JSON.stringify({ ...raw, seed: 9146 }))).toThrow('Weltbeschreibung')
  expect(() => decode(JSON.stringify({ ...raw, terrainVersion: 6 }))).toThrow('Weltbeschreibung')
  // D-100: 25 gehört dem Zivilisationsprofil; 26 ist unbekannt.
  for (const contentVersion of [21, 26, '22'])
    expect(() => decode(JSON.stringify({ ...raw, contentVersion })), String(contentVersion)).toThrow('Inhaltsversion')
  // Industrie-Inhalte bauen die Welt mit Industrieprofil und der Welt des Kopfes.
  const industrial = new SessionWorld(true, 'industrial', world512)
  const industrialText = encode(industrial, spawn)
  expect(JSON.parse(industrialText)).toMatchObject({ schemaVersion: 26, contentVersion: 24 })
  const restored = decode(industrialText).world
  expect(restored.profile).toBe('industrial')
  expect(restored.spec).toEqual(world512)
})

it('A15: alte Dateien behalten Geometrie, Profil und Fortschritt', () => {
  // Eine klassische Welt schreibt weiter 23/22 ohne Kopf und lädt als Bestandskarte.
  const w = new SessionWorld()
  w.guide.enabled = false
  const raw = JSON.parse(encode(w, spawn))
  expect(raw.schemaVersion).toBe(23)
  expect(raw.contentVersion).toBe(22)
  expect(raw.world).toBeUndefined()
  expect(decode(encode(w, spawn)).world.spec).toBe(LEGACY_WORLD)
  // Auf der Bestandskarte gilt die 384-m-Kante weiterhin.
  expect(() => decode(JSON.stringify({ ...raw, player: { ...spawn, x: 400 } }))).toThrow('Position')
  // Foundations schreibt weiter 25 mit Inhaltsversion 23 bzw. 24 und ohne Kopf.
  const foundations = new SessionWorld(true, 'industrial')
  expect(JSON.parse(encode(foundations, spawn))).toMatchObject({ schemaVersion: 25, contentVersion: 24 })
  expect(JSON.parse(encode(foundations, spawn)).world).toBeUndefined()
  // A17: Was der Codec beim Laden ablehnt, wird schon beim Speichern verweigert (128 × 96 mit Bestandslayout).
  const incoherent = createWorldSpec({ width: 128, depth: 96, seed: 4242, generator: 'testflat', generatorVersion: 0, layout: 'legacy' })
  expect(() => encode(new SessionWorld(false, 'legacy', incoherent), spawn)).toThrow('Layout legacy nur für 96 × 96')
})
