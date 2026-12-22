import { expect, it } from 'vitest'
import { areaHint, buildGroup, buildLine, buildOne, demolishMany, demolishOne, lineHint, undoLast } from '../../src/app/build-actions'
import { createWorldSpec } from '../../src/core/world-spec'
import { WORLD_GENERATOR_VERSION } from '../../src/core/world-terrain'
import { blueprintFormat, captureGroup, groupRect } from '../../src/simulation/blueprints'
import { copySettings, quoteAll } from '../../src/simulation/buildTools'
import { SessionWorld } from '../../src/simulation/objectives'
import type { Placement } from '../../src/simulation/world'

// D-88: what the mouse does, without scene and DOM. Player and cells as in copy-undo.test.ts.
const player = { px: 118, pz: 120 }
const newWorld = () => {
  const w = new SessionWorld()
  w.canBuild = () => true
  w.inventory = { iron_plate: 30, iron_rod: 30, copper_wire: 30 }
  return w
}
const at = (kind: Placement['kind'], x: number, z = 30): Placement => ({ kind, x, z, rotation: 0, left: false })
const aim = (p: Placement, floor = true) => ({ x: p.x, z: p.z, range: 1, ...player, floor })

it('baut, übernimmt kopierte Einstellungen und nimmt den Bau zurück', () => {
  const w = newWorld(),
    before = { ...w.inventory }
  const first = buildOne(w, at('smelter', 30), aim(at('smelter', 30)), null)
  expect(first).toMatchObject({ text: 'Gebaut · Schmelzer', sound: 'build' })
  w.setRecipe(w.at(30, 30)!, 'smelt_iron')
  const clip = { kind: 'smelter' as const, settings: copySettings(w.at(30, 30)!) }
  const second = buildOne(w, at('smelter', 34), aim(at('smelter', 34)), clip)
  expect(second.text).toBe('Gebaut · Schmelzer · Einstellungen übernommen')
  expect(w.at(34, 30)!.recipe).toBe('smelt_iron')
  expect(undoLast(w, second.undo!)).toMatchObject({ sound: 'remove', undo: null })
  expect(w.at(34, 30)).toBeFalsy()
  expect(demolishOne(w, w.at(30, 30)!.id, 1)).toMatchObject({ sound: 'remove', undo: null })
  expect(w.inventory).toEqual(before)
})

it('eine Ablehnung ändert nichts und lässt den letzten Bau rücknehmbar', () => {
  const w = newWorld()
  for (const r of [
    buildOne(w, at('belt', 30), aim(at('belt', 30), false), null),
    demolishOne(w, 0, 1),
    demolishMany(w, [], 1),
    undoLast(w, null),
  ]) {
    expect(r.text).toBeTruthy()
    expect(r.sound).toBeUndefined()
    expect(r.undo).toBeUndefined()
  }
  expect(w.buildings.size).toBe(0)
  w.inventory = {}
  expect(buildOne(w, at('belt', 30), aim(at('belt', 30)), null).text).toContain('im Inventar: ')
})

it('baut eine Linie ganz oder gar nicht; Hinweis und Abriss nennen dieselben Mengen', () => {
  const w = newWorld(),
    cells = [30, 31, 32].map((x) => at('belt', x))
  const results = w.checkLine(cells, player)
  expect(lineHint(w, cells, results, 'belt')).toContain('Linie 3 Felder · 3 × Eisenplatte · Loslassen baut')
  expect(buildLine(w, cells, player, 'belt').text).toBe('Linie gebaut · 3 × Förderband · 3 × Eisenplatte')
  const again = buildLine(w, cells, player, 'belt')
  expect(again.text).toMatch(/^Feld 1: /)
  expect(again.undo).toBeUndefined()
  const ids = [...w.buildings.keys()]
  expect(areaHint(3, quoteAll(w, ids, 1))).toContain('3 Gebäude · Rückgabe: 3 × Eisenplatte')
  expect(demolishMany(w, ids, 1).text).toBe('Abgebaut · 3 Gebäude · Zurück im Inventar: 3 × Eisenplatte')
  expect(w.inventory.iron_plate).toBe(30)
})

it('nennt in der Linie den Fundamentbeton am Hang (D-87)', () => {
  const spec = createWorldSpec({ width: 512, depth: 512, seed: 7, generator: 'world', generatorVersion: WORLD_GENERATOR_VERSION, layout: 'testgrid' })
  const w = new SessionWorld(true, 'industrial', spec)
  const slope: Placement[] = []
  for (let z = 100; z < 400 && slope.length < 2; z++)
    for (let x = 100; x < 400 && slope.length < 2; x++) if (w.buildCost('belt', { x, z }).concrete) slope.push(at('belt', x, z))
  expect(slope).toHaveLength(2)
  const concrete = slope.reduce((n, p) => n + w.buildCost('belt', p).concrete!, 0)
  expect(lineHint(w, slope, ['ok', 'ok'], 'belt')).toContain(concrete + ' × Beton')
})

it('fragt bei einer Baugruppe mit Anschluss einmal nach und baut beim zweiten Klick', () => {
  const w = newWorld()
  buildLine(w, [at('belt', 30, 30), at('belt', 30, 31)], player, 'belt')
  const cap = captureGroup(w, groupRect({ x: 30, z: 30 }, { x: 30, z: 31 }))
  expect(cap.buildings).toHaveLength(2)
  const group = { format: blueprintFormat as typeof blueprintFormat, version: 1 as const, level: 0 as const, name: 'Band', size: cap.size, buildings: cap.buildings },
    target = aim(at('belt', 30, 32))
  const asked = buildGroup(w, group, target, false)
  expect(asked.joins).toHaveLength(1)
  expect(w.buildings.size).toBe(2)
  expect(buildGroup(w, group, target, true)).toMatchObject({ sound: 'build' })
  expect(w.buildings.size).toBe(4)
})
