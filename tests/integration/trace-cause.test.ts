import { expect, it } from 'vitest'
import type { Kind } from '../../src/data/catalog'
import { traceCause } from '../../src/simulation/inspector'
import { SessionWorld } from '../../src/simulation/objectives'
import type { Building } from '../../src/simulation/world'

// D-78 C: "Ursache suchen" walks from a standing machine to the first cause that is not another machine waiting.
const aim = (x: number, z: number) => ({ x, z, range: 0, px: 0, pz: 0 })
function place(w: SessionWorld, kind: Kind, x: number, z: number, rotation = 0): Building {
  expect(w.place({ kind, x, z, rotation, left: false }, aim(x, z)), kind).toBe('ok')
  return w.at(x, z)!
}
// Powered smelter fed from a store over one belt: store (27, 33) -> belt -> smelter (27, 35).
function fedByStore() {
  const w = new SessionWorld()
  place(w, 'generator', 25, 31)
  const store = place(w, 'storage', 27, 33)
  store.outlet = 'all'
  place(w, 'belt', 27, 34)
  const smelter = place(w, 'smelter', 27, 35)
  expect(w.setRecipe(smelter, 'smelt_iron')).toBe('ok')
  return { w, store, smelter }
}

it('folgt dem fehlenden Eingang bis zum leeren Lager ohne Zuführung', () => {
  const { w, store, smelter } = fedByStore()
  const t = traceCause(w, smelter)
  expect(t.end).toBe('cause')
  expect(t.steps.map((s) => s.building.id)).toEqual([smelter.id, store.id])
  expect(t.steps.map((s) => s.note)).toEqual(['Wartet auf Eisenerz', 'Leer, Eisenerz → keine Zuführung für Eisenerz angeschlossen'])
  // A store that still holds the item is where the hand-over has to be checked.
  store.input = { iron_ore: 5 }
  expect(traceCause(w, smelter).steps.at(-1)!.note).toBe('Hat Vorrat, Weitergabe prüfen')
})

it('eine laufende Maschine endet sofort, ein arbeitender Zulieferer ist der Engpass', () => {
  const w = new SessionWorld()
  place(w, 'generator', 25, 31)
  const miner = place(w, 'miner', 24, 31)
  place(w, 'belt', 24, 32)
  const smelter = place(w, 'smelter', 24, 33)
  expect(w.setRecipe(smelter, 'smelt_iron')).toBe('ok')
  place(w, 'storage', 24, 34)
  let seen = { running: false, slow: false }
  for (let i = 0; i < 2000 && !(seen.running && seen.slow); i++) {
    w.step()
    const t = traceCause(w, smelter)
    if (t.end === 'running') seen = { ...seen, running: t.steps.length === 1 }
    if (w.status(smelter) === 'Wartet auf Input' && w.status(miner) === 'Arbeitet') {
      expect(t.steps.map((s) => s.building.id)).toEqual([smelter.id, miner.id])
      expect(t.steps[1]!.note).toMatch(/^Läuft, liefert aber zu wenig/)
      seen = { ...seen, slow: true }
    }
  }
  expect(seen).toEqual({ running: true, slow: true })
})

it('voller Ausgang ohne Abnahme und fehlender Strom ohne Netz sind Ursachen', () => {
  const w = new SessionWorld()
  place(w, 'generator', 25, 31)
  const jammed = place(w, 'smelter', 30, 41)
  expect(w.setRecipe(jammed, 'smelt_iron')).toBe('ok')
  jammed.output = { iron_ingot: 20 }
  place(w, 'belt', 30, 42, 0)
  expect(traceCause(w, jammed)).toMatchObject({ end: 'cause', steps: [{ status: 'Output blockiert', note: 'Ausgang voll → Abnahme anschließen' }] })
  const far = place(w, 'smelter', 50, 50)
  expect(w.setRecipe(far, 'smelt_iron')).toBe('ok')
  expect(traceCause(w, far)).toMatchObject({ end: 'cause', steps: [{ status: 'Kein Strom', note: 'Kein Strom → Strommast in Reichweite stellen und verbinden' }] })
})

it('Stromausfall führt zum Generator ohne Brennstoff', () => {
  const w = new SessionWorld(true, 'industrial')
  w.work.stage = 3
  w.flags.gathered = w.flags.crafted = true
  w.inventory = { iron_plate: 60, iron_rod: 60, copper_wire: 40, limestone: 10 }
  const build = (kind: Kind, x: number, z: number) => {
    expect(w.place({ kind, x, z, left: false, rotation: 0 }, { x, z, px: x * 4 - 2, pz: z * 4 - 2, range: 3 }), kind).toBe('ok')
    return w.at(x, z)!
  }
  const generator = build('generator', 26, 31),
    mast = build('power_pole', 25, 33),
    smelter = build('smelter', 24, 33)
  for (const b of [generator, smelter]) expect(w.connect(mast.id, b.id, 3)).toBe('ok')
  expect(w.setRecipe(smelter, 'smelt_iron')).toBe('ok')
  const t = traceCause(w, smelter)
  expect(t.steps.map((s) => [s.building.kind, s.status])).toEqual([['smelter', 'Kein Strom'], ['generator', 'Kein Brennstoff']])
  expect(t.steps[1]!.note).toBe('Kein Brennstoff: Biomasse → Zuführung anschließen oder nachfüllen')
  expect(t.end).toBe('cause')
})
