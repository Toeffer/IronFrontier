import { expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { settlementDemand } from '../../src/simulation/settlement'
import { cityHeat, cityRun, resume } from '../fixtures/city-run'
import type { RunSave } from '../fixtures/civilization-run'

// D-105, gespielt ab dem Endstand des Durchlaufs (tests/fixtures/civilization-city.json), ohne geschenkte Waren.
it('D-105: der Spieler rüstet die Stadt mit eigenen Wärmepumpen um, danach braucht sie keine Kohle mehr', () => {
  const r = cityRun(JSON.parse(readFileSync(new URL('../fixtures/civilization-city.json', import.meta.url), 'utf8')) as RunSave),
    s = r.w.settlements[0]
  resume(r)
  expect(settlementDemand(r.w, s).coal).toBe(60)
  cityHeat(r)
  if (process.env.IRON_FRONTIER_CIV_TIMELINE)
    console.log(r.marks.slice(-7).map((m) => (m.tick / 600).toFixed(1) + ' ' + m.step).join('\n') + '\n' + JSON.stringify(s) + JSON.stringify(r.waits))
  r.run(3000)
  expect(settlementDemand(r.w, s).coal).toBe(0)
  expect(s.last).toMatchObject({ coal: 100, power: 100 })
  // Haushaltsgeräte trägt der Durchlauf von Hand; fehlen sie, schrumpft die Stadt höchstens bis zu ihrer Schwelle.
  expect(s.population).toBeGreaterThanOrEqual(100)
}, 900_000)
