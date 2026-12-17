import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { spawn } from '../../src/core/terrain'
import { total } from '../../src/data/catalog'
import { decode, encode } from '../../src/persistence/schema'
import type { SessionWorld } from '../../src/simulation/objectives'

// 0.9.9-E (D-74): one acceptance run per domain on its fixture with the current code: it loads, keeps progressing for
// two game minutes, and a copy saved and loaded halfway ends in the same state.
const load = (name: string) => decode(readFileSync(new URL('../fixtures/saves/' + name + '.json', import.meta.url), 'utf8')).world
const goods = (w: SessionWorld) => total(w.produced)
const cases: [string, string, (w: SessionWorld) => number][] = [
  ['Chemie', 'v7-060-chemistry-delivery', goods],
  ['Elektronik', 'v8-070-electronics-contract', goods],
  ['Zug mit Signalen', 'v25-099-rail-signals', (w) => [...w.buildings.values()].find((b) => b.kind === 'rail_station' && b.x === 50)!.input.iron_plate ?? 0],
  ['Energie', 'v14-140-energy-delivery', goods],
  ['Siedlung', 'v18-180-settlement-goal', (w) => w.settlements.reduce((n, s) => n + (s.goal?.minutes ?? 0) + s.population, 0)],
  ['Planetarer Auftrag', 'v23-240-planetary-goal', (w) => (w.planetaryGoal?.minutes ?? 0) + (w.planetaryGoal?.completedAt === undefined ? 0 : 100)],
]

it.each(cases)('Abnahme %s: läuft weiter und bleibt über Speichern und Laden gleich', { timeout: 60000 }, (_label, name, progress) => {
  const w = load(name)
  const before = progress(w)
  for (let i = 0; i < 600; i++) w.step()
  const copy = decode(encode(w, spawn)).world
  for (let i = 0; i < 600; i++) {
    w.step()
    copy.step()
  }
  expect(progress(w)).toBeGreaterThan(before)
  expect(JSON.parse(encode(copy, spawn))).toEqual(JSON.parse(encode(w, spawn)))
})
