import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'
import { add, catalog, type Bag } from '../../src/data/catalog'
import { decode } from '../../src/persistence/schema'
import { captureGroup, parseBlueprint, placeBlueprint, rotateTimes, serializeBlueprint, versionFor, type Blueprint } from '../../src/simulation/blueprints'

// D-78 D: a group keeps storey 1. The hall fixture has two decks at (12, 17..18) carrying a smelter and a belt.
const raw = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../fixtures/saves/v25-098-iron-hall.json'), 'utf8')

function hallGroup() {
  const w = decode(raw).world
  const cap = captureGroup(w, { x0: 12, z0: 17, x1: 12, z1: 18 })
  const b: Blueprint = { format: 'iron-frontier-blueprint', version: versionFor(cap.buildings), name: 'Bühne', level: 0, size: cap.size, buildings: cap.buildings }
  const cost: Bag = {}
  for (const e of b.buildings) add(cost, catalog[e.kind].cost)
  for (const k of Object.keys(cost) as (keyof Bag)[]) cost[k]! *= 4
  w.inventory = cost
  return { w, b }
}
// The first anchor in a strip east of the hall where the whole group fits.
function placeSomewhere(w: ReturnType<typeof hallGroup>['w'], b: Blueprint) {
  for (let x = 16; x < 40; x++)
    for (let z = 12; z < 26; z++) {
      const r = placeBlueprint(w, b, { x, z }, { px: x * 4 + 2, pz: z * 4 - 6 })
      if (r.result === 'ok') return { x, z, first: r.first }
    }
  return null
}

it('erfasst Bühnen mit Geschoss 1 als Version 2 und liest sie wieder', () => {
  const { b } = hallGroup()
  expect(b.buildings.map((e) => [e.kind, e.storey ?? 0])).toEqual([['deck', 0], ['deck', 0], ['smelter', 1], ['belt', 1]])
  expect(b.version).toBe(2)
  const r = parseBlueprint(serializeBlueprint(b))
  expect(r.ok && r.blueprint).toEqual(b)
  // Storey 1 needs version 2; a version-1 file without storeys stays version 1.
  expect(parseBlueprint(JSON.stringify({ ...b, version: 1 }))).toMatchObject({ ok: false })
  expect(versionFor(b.buildings.filter((e) => !e.storey))).toBe(1)
})

it('setzt die zweigeschossige Gruppe an anderer Stelle, auch gedreht', () => {
  for (const turns of [0, 1]) {
    const { w, b } = hallGroup()
    const at = placeSomewhere(w, rotateTimes(b, turns))
    expect(at, 'Drehung ' + turns).not.toBeNull()
    const placed = [0, 1, 2, 3].map((i) => w.buildings.get(at!.first + i)!)
    expect(placed.map((p) => [p.kind, p.storey ?? 0])).toEqual([['deck', 0], ['deck', 0], ['smelter', 1], ['belt', 1]])
    for (const p of placed.slice(2)) expect(w.at(p.x, p.z, 1)).toBe(p)
  }
})

it('ohne vorherige Bühne wird nichts gebaut', () => {
  const { w, b } = hallGroup()
  const upperFirst = { ...b, buildings: [...b.buildings.slice(2), ...b.buildings.slice(0, 2)] }
  const before = w.buildings.size
  expect(placeSomewhere(w, upperFirst)).toBeNull()
  expect(w.buildings.size).toBe(before)
})

it('ein Band unter der Bühne teilt ihr Feld, ein Schmelzer nicht', () => {
  const { b } = hallGroup()
  const deck = b.buildings[0]!
  const under = (kind: 'belt' | 'smelter') => ({ ...b, buildings: [...b.buildings, { kind, dx: deck.dx, dz: deck.dz, rotation: 0, left: false }] })
  expect(parseBlueprint(JSON.stringify(under('belt'))).ok).toBe(true)
  expect(parseBlueprint(JSON.stringify(under('smelter')))).toMatchObject({ ok: false, reason: 'Gebäude 5: überlappt ein anderes Gebäude.' })
})
