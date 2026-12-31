import { expect, it } from 'vitest'
import { spawnPose } from '../../src/core/terrain-access'
import { decode, encode } from '../../src/persistence/schema'
import { WORLD_GENERATOR_VERSION } from '../../src/core/world-terrain'
import { stageOneKw } from '../../src/data/civilization'
import { arrival, chemistry, civilizationRun, grow, settle, steel, truck, type CivRun } from '../fixtures/civilization-run'

// D-100 (Z0): der automatische Durchlauf im Zivilisationsprofil; die Zeitleiste geht mit IRON_FRONTIER_CIV_TIMELINE in die Ausgabe.
const minutes = (t: number) => (t / 600).toFixed(1).replace('.', ',')
function timeline(r: CivRun) {
  const rows = r.marks.map((m) => '| ' + minutes(m.tick) + ' | ' + m.step + ' |')
  const waits = r.waits.map((x) => '| ' + minutes(x.from) + ' | wartet ' + minutes(x.ticks) + ' min: ' + x.what + ' |')
  return ['| Spielminute | Schritt |', '|---:|---|', ...rows, ...waits].join('\n')
}

it('D-100: Partie aus der ersten Vorschau des Zivilisationsprofils vom leeren Start bis zur ersten versorgten Siedlung und zum ersten LKW, ohne geschenkte Waren', () => {
  // Eine Welt aus der ersten Vorschau (Version 3): ihre Vorräte und Regeln gelten weiter (D-101).
  const r = civilizationRun('tutorial', WORLD_GENERATOR_VERSION)
  expect(r.w.civilization).toBe(true)
  const a = arrival(r)
  expect(r.w.won).toBe(true)
  // Z2: die Siedler kommen nach zwei Forschungen; Kohle per Band, Stangen von Hand.
  const z = settle(r, a),
    { settlement, hub } = z
  expect(settlement.region).toBe('home')
  expect(settlement.full).toBeGreaterThanOrEqual(5)
  expect(settlement.last).toMatchObject({ coal: 100, iron_rod: 100, power: 100 })
  expect(r.w.ledger.some((e) => e.id === hub.id && (e.consumed.coal ?? 0) > 0)).toBe(true)
  // Z3: Wohnhaus und Kohlestrom lassen die Siedlung wachsen; versorgte Einwohner beschleunigen die Forschung.
  const g = grow(r, a, z)
  expect(r.w.skilled).toBeGreaterThanOrEqual(40)
  expect(r.w.researchBonus).toBeGreaterThanOrEqual(40)
  expect(r.w.techs.freight_vehicles.people).toBeLessThanOrEqual(r.w.skilled)
  expect(g.house.kind).toBe('housing_module')
  // Z4: Stahl, Chemie im Westen, der erste LKW auf dem Fahrweg West–Werk. Die Heimatlager sind vorher ausgefördert.
  const s = steel(r, a, g)
  const c = chemistry(r, a, s)
  expect(c.rubberStore.input.rubber ?? 0).toBeGreaterThan(0)
  const t = truck(r, a, s, c)
  expect(r.w.vehicles).toHaveLength(1)
  expect(r.w.vehicles[0].wagons).toBe(0)
  expect(t.route.log.reduce((n, k) => n + (k ?? 0), 0)).toBeGreaterThan(0)
  // Der LKW fuhr mit Kanistern aus dem Westdepot; Batteriezellen gibt es in dieser Partie nicht.
  expect(r.w.produced.battery_cell ?? 0).toBe(0)
  expect(r.w.skilled).toBeGreaterThanOrEqual(40)
  // Z5: die Partie nutzt messbar Strom; bis Stufe 1 ist es noch weit.
  expect(r.w.usedPower).toBeGreaterThan(0)
  expect(r.w.usedPower).toBeLessThan(stageOneKw(r.w.spec))
  // Speichern und Laden: der Stand kommt gleich zurück und läuft gleich weiter.
  const pose = { ...spawnPose(r.w.spec), yaw: 0, pitch: 0 },
    raw = encode(r.w, pose),
    back = decode(raw).world
  expect(back.civilization).toBe(true)
  // Verglichen wird der Inhalt; die Reihenfolge der Schlüssel im JSON darf sich beim Laden ändern.
  expect(JSON.parse(encode(back, pose))).toEqual(JSON.parse(raw))
  for (let i = 0; i < 1200; i++) {
    r.w.step()
    back.step()
  }
  expect(JSON.parse(encode(back, pose))).toEqual(JSON.parse(encode(r.w, pose)))
  if (process.env.IRON_FRONTIER_CIV_TIMELINE) console.log(timeline(r) + '\n\ngenutzt ' + r.w.usedPower + ' kW von ' + Math.round(stageOneKw(r.w.spec)) + ' kW')
}, 300_000)
