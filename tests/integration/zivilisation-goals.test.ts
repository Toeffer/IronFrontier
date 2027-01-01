import { expect, it } from 'vitest'
import { deposits, depositAt } from '../../src/core/terrain-access'
import { oreFields, START_ITEMS } from '../../src/core/world-deposits'
import { implemented } from '../../src/data/tech'
import { SessionWorld } from '../../src/simulation/objectives'
import { plan, type Material } from '../../src/simulation/planner'
import { activeNeeds } from '../../src/simulation/settlement'
import { newWorldDraft, readNewWorld } from '../../src/ui/new-world'

// ZIVILISATION2.md, „Messbare Ziele“, auf der Standardkarte (Startwert 2). Tempo, Handarbeit, Leerlauf und Kernkraft prüft
// der Durchlauf (zivilisation-run.test.ts), weil sie nur gespielt messbar sind.
function world() {
  const read = readNewWorld({ ...newWorldDraft(), size: 'standard', seed: '2', profile: 'civilization' })
  if ('error' in read) throw Error(read.error)
  return new SessionWorld(true, 'industrial', read.spec, true)
}
const pieces = (d: { limit: number; conc: number }) => Math.floor((d.limit * d.conc) / 100)

// Voll ausgelastete Maschinen für den Dauerbedarf, ohne Transport und Kraftwerke: Summe der Anteile, nicht aufgerundet.
export function busyMachines(w: SessionWorld, people: number) {
  return activeNeeds(w, people).reduce((sum, [need, per100]) => {
    const rate = (per100 * people) / 100,
      p = plan(need as Material, need === 'potable_water' ? rate / 1000 : rate, {}, w.recipes, w.planning)
    return sum + p.machines.reduce((n, m) => n + m.count, 0) + p.raw.reduce((n, m) => n + m.miners, 0) + p.rawFluids.reduce((n, m) => n + m.pumps, 0)
  }, 0)
}

it('Rohstoffe: 600 Eisenerz je Minute laufen mindestens 20 Stunden, das Startlager trägt vier Miner mindestens fünf Stunden', () => {
  const w = world(),
    iron = deposits(w.spec).filter((d) => d.item === 'iron_ore')
  expect(iron.reduce((n, d) => n + pieces(d), 0)).toBeGreaterThanOrEqual(600 * 60 * 20)
  for (const item of START_ITEMS) {
    const f = oreFields(w.spec).find((o) => o.item === item)!
    expect(pieces(depositAt(w.spec, f.x, f.z)!), item).toBeGreaterThanOrEqual(4 * 60 * 60 * 5)
  }
})

it.each([[40, 5], [100, 15], [400, 50]])('Bedarf: %i Einwohner beschäftigen dauerhaft mindestens %i Maschinen', (people, machines) => {
  const w = world()
  w.researched = implemented.filter((t) => w.techs[t].people <= people)
  expect(busyMachines(w, people)).toBeGreaterThanOrEqual(machines)
})
