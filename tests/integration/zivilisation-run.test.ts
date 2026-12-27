import { expect, it } from 'vitest'
import { arrival, civilizationRun, grow, settle, type CivRun } from '../fixtures/civilization-run'

// D-100 (Z0): der automatische Durchlauf im Zivilisationsprofil; die Zeitleiste geht mit IRON_FRONTIER_CIV_TIMELINE in die Ausgabe.
const minutes = (t: number) => (t / 600).toFixed(1).replace('.', ',')
function timeline(r: CivRun) {
  const rows = r.marks.map((m) => '| ' + minutes(m.tick) + ' | ' + m.step + ' |')
  const waits = r.waits.map((x) => '| ' + minutes(x.from) + ' | wartet ' + minutes(x.ticks) + ' min: ' + x.what + ' |')
  return ['| Spielminute | Schritt |', '|---:|---|', ...rows, ...waits].join('\n')
}

it('D-100: neue Partie im Zivilisationsprofil vom leeren Start bis zur ersten versorgten Siedlung und ihren Fachkräften', () => {
  const r = civilizationRun()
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
  if (process.env.IRON_FRONTIER_CIV_TIMELINE) console.log(timeline(r))
}, 120_000)
