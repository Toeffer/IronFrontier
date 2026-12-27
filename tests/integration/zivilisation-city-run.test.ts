import { expect, it } from 'vitest'
import { cityArrival, cityIndustry, cityOil, cityRun, citySettle, cityTruck, type CityRun } from '../fixtures/city-run'

// ZIVILISATION2.md, „Messbare Ziele“, gespielt auf der Standardkarte (Startwert 2) nach den Stadtregeln (D-101), ohne
// geschenkte Waren. Die Zeitleiste geht mit IRON_FRONTIER_CIV_TIMELINE in die Ausgabe.
const minutes = (t: number) => t / 600
const at = (r: CityRun, step: string) => {
  const m = r.marks.find((e) => e.step.startsWith(step))
  if (!m) throw Error('Schritt fehlt in der Zeitleiste: ' + step)
  return minutes(m.tick)
}
function timeline(r: CityRun) {
  const text = (t: number) => minutes(t).toFixed(1).replace('.', ',')
  return ['| Spielminute | Schritt |', '|---:|---|', ...r.marks.map((m) => '| ' + text(m.tick) + ' | ' + m.step + ' |'),
    ...r.waits.map((x) => '| ' + text(x.from) + ' | wartet ' + text(x.ticks) + ' min: ' + x.what + ' |')].join('\n')
}

it('D-101: Standardkarte vom leeren Start bis zur ersten LKW-Lieferung: vor Minute 100, fast nichts von Hand, kein Leerlauf', () => {
  const r = cityRun()
  for (const stage of [cityArrival, citySettle, cityIndustry, cityOil, cityTruck]) stage(r)
  if (process.env.IRON_FRONTIER_CIV_TIMELINE) console.log(timeline(r))
  expect(at(r, 'erster LKW')).toBeLessThan(100)
  expect(at(r, 'erste LKW-Lieferung')).toBeLessThan(100)
  expect((r.hand.limestone ?? 0) + (r.hand.concrete ?? 0)).toBeLessThanOrEqual(100)
  expect(r.waits).toEqual([])
  expect(r.w.skilled).toBeGreaterThanOrEqual(40)
}, 300_000)
