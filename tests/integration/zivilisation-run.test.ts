import { expect, it } from 'vitest'
import { arrival, civilizationRun, type CivRun } from '../fixtures/civilization-run'

// D-100 (Z0): der automatische Durchlauf im Zivilisationsprofil; die Zeitleiste geht mit IRON_FRONTIER_CIV_TIMELINE in die Ausgabe.
const minutes = (t: number) => (t / 600).toFixed(1).replace('.', ',')
function timeline(r: CivRun) {
  const rows = r.marks.map((m) => '| ' + minutes(m.tick) + ' | ' + m.step + ' |')
  const waits = r.waits.map((x) => '| ' + minutes(x.from) + ' | wartet ' + minutes(x.ticks) + ' min: ' + x.what + ' |')
  return ['| Spielminute | Schritt |', '|---:|---|', ...rows, ...waits].join('\n')
}

it('D-100: neue Partie im Zivilisationsprofil vom leeren Start bis zur Forschungsstation', () => {
  const r = civilizationRun()
  expect(r.w.civilization).toBe(true)
  arrival(r)
  expect(r.w.won).toBe(true)
  if (process.env.IRON_FRONTIER_CIV_TIMELINE) console.log(timeline(r))
  expect(r.marks.at(-1)!.step).toBe('Forschungsstation läuft')
}, 120_000)
