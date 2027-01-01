import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { deposits as legacyDeposits, TERRAIN_VERSION } from '../../src/core/terrain'
import { depositAt, deposits, ore, stationCell } from '../../src/core/terrain-access'
import { WORLD_GENERATOR_VERSION } from '../../src/core/world-terrain'
import { createWorldSpec } from '../../src/core/world-spec'
import { goal } from '../../src/data/catalog'
import { electronicsGoal } from '../../src/data/electronics'
import { fuelGoal, polymerGoal } from '../../src/data/chemistry'
import { phases } from '../../src/data/phases'
import { energyGoal } from '../../src/simulation/objectives'
import { settlementGoal } from '../../src/simulation/settlement'
import { chemistryTechs, electronicsTechs, energyTechs, implemented, logisticsTechs, regionTechs, settlementPlayableTechs } from '../../src/data/tech'
import { decode } from '../../src/persistence/schema'
import { planetaryGoalMinutes } from '../../src/simulation/planetary-goal'
import { afterPhases, phasesDoneTitle, phaseStep, phaseSteps } from '../../src/simulation/phase-guide'
import { motorWindows, SessionWorld } from '../../src/simulation/objectives'

const saves = join(dirname(fileURLToPath(import.meta.url)), '../fixtures/saves')
const load = (name: string) => decode(readFileSync(join(saves, name), 'utf8')).world

// v2 is won (MVP delivered) with no phase completed: phase A is active.
function wonFreshWorld(): SessionWorld {
  const w = load('v2-020-follow-up.json')
  w.delivered = { ...goal }
  return w
}

describe('phase guide steps', () => {
  it('lists each implemented tech in exactly one phase', () => {
    const phasesDone = [[], ['mechanization'], ['mechanization', 'industrialization']] as const
    const techs = phasesDone.flatMap((done) => {
      const w = wonFreshWorld()
      w.completedPhases = [...done]
      return phaseSteps(w).flatMap((entry) => (entry.tech ? [entry.tech] : []))
    })
    // The fluid and electronics nodes belong to no phase (D-40, D-44); the V0.6 depot node none yet (D-48); the V0.7 energy nodes none (D-53); the V0.8 settlement nodes none (D-59); the V0.9 regional nodes none (D-62).
    const guided = implemented.filter((t) => !chemistryTechs.includes(t) && !electronicsTechs.includes(t) && !logisticsTechs.includes(t) && !energyTechs.includes(t) && !settlementPlayableTechs.includes(t) && !regionTechs.includes(t))
    expect(techs.sort()).toEqual([...guided].sort())
  })

  it('starts phase A with the research station', () => {
    const w = wonFreshWorld()
    expect(w.phase?.id).toBe('mechanization')
    expect(phaseStep(w)?.title).toBe('Forschungsstation bauen')
    expect(phaseStep(w)?.stage).toBe('phase')
  })

  it('guidance() returns the phase step after the MVP and stays hidden when the guide is off', () => {
    const w = wonFreshWorld()
    expect(w.guidance()?.title).toBe('Forschungsstation bauen')
    expect(w.guidance()?.stage).toBe('phase')
    w.guide.enabled = false
    expect(w.guidance()).toBeNull()
  })

  it('returns no steps once every phase is complete', () => {
    const w = load('v5-040-phase-b.json')
    w.completedPhases.push('electromechanics')
    expect(w.phase).toBeUndefined()
    expect(phaseSteps(w)).toEqual([])
    expect(w.guidance()).toBeNull()
  })

  it('shows the running research with the remaining seconds', () => {
    const w = load('v4-030-phase-a.json')
    expect(w.phase?.id).toBe('industrialization')
    w.research = { tech: 'steelmaking', remaining: 35 }
    expect(phaseStep(w)).toMatchObject({
      title: 'Forschung läuft: Stahlerzeugung',
      instruction: 'Noch 4 s. Die Forschungsstation braucht Strom.',
    })
  })

  it('derives the first open step of phase B from the v4 fixture', () => {
    const w = load('v4-030-phase-a.json')
    expect(phaseStep(w)?.title).toBe('Stahlerzeugung erforschen')
  })

  it('derives the first open step of phase C from the v5 fixture', () => {
    const w = load('v5-040-phase-b.json')
    expect(w.phase?.id).toBe('electromechanics')
    expect(phaseStep(w)?.title).toBe('Industrielle Elektrik erforschen')
  })
})

describe('phase guide done rules on a won world', () => {
  const entry = (w: SessionWorld, title: string) => phaseSteps(w).find((e) => e.step.title === title)!

  it('marks mining done once the ore is in produced', () => {
    const w = wonFreshWorld()
    w.produced.coal = 1
    expect(entry(w, 'Kohle fördern').done).toBe(true)
  })

  it('marks production done once the item is in produced', () => {
    const w = wonFreshWorld()
    w.produced.concrete = 1
    expect(entry(w, 'Beton mischen').done).toBe(true)
  })

  it('marks the generator done only with a generator and at least one line', () => {
    const w = load('v5-040-phase-b.json')
    w.delivered = { ...goal }
    expect(entry(w, 'Kohlegenerator anschließen').done).toBe(true)
    const lines = w.lines.splice(0)
    expect(entry(w, 'Kohlegenerator anschließen').done).toBe(false)
    w.lines.push(...lines)
  })

  it('marks the motor test done at motorWindows passes in a row', () => {
    const w = load('v5-040-phase-b.json')
    w.delivered = { ...goal }
    w.motorTest.streak = motorWindows - 1
    expect(entry(w, 'Stabilitätstest bestehen').done).toBe(false)
    w.motorTest.streak = motorWindows
    expect(entry(w, 'Stabilitätstest bestehen').done).toBe(true)
  })

  it('shows the locked phase C delivery text until its research is done', () => {
    const w = load('v5-040-phase-b.json')
    w.delivered = { ...goal }
    w.researched = w.researched.filter((t) => t !== 'industrial_mastery')
    expect(entry(w, 'An der Station liefern').step.instruction).toMatch(/^Liefern erst nach Forschung /)
  })
})

describe('phase guide build hints', () => {
  const entry = (w: SessionWorld, title: string) => phaseSteps(w).find((e) => e.step.title === title)!

  it('names the missing inventory items only while the build is open', () => {
    const w = wonFreshWorld()
    w.inventory = {}
    expect(entry(w, 'Forschungsstation bauen').step.instruction).toContain('Es fehlen im Inventar: 10 × Eisenplatte, 8 × Eisenstange, 10 × Kupferdraht.')
    w.inventory = { iron_plate: 10, iron_rod: 8, copper_wire: 10 }
    expect(entry(w, 'Forschungsstation bauen').step.instruction).not.toContain('Es fehlen im Inventar')
  })
})

// V0.10 H00: Phasenziele folgen der Welt und dem Kenntnisstand — neue Welten nennen nur bekannte, freie und nicht
// erschöpfte Lagerstätten und ihre eigene Versorgungsstation (H02); Bestandskarten behalten alles.
describe('H00: Phasenziele je Welt und Kenntnisstand', () => {
  const spec = createWorldSpec({ width: 128, depth: 96, seed: 7, generator: 'world', generatorVersion: WORLD_GENERATOR_VERSION, layout: 'testgrid' })
  const entry = (w: SessionWorld, title: string) => phaseSteps(w).find((e) => e.step.title === title)!

  it('nennt für neue Welten bekannte Lagerstätten und die eigene Station', () => {
    const w = new SessionWorld(true, 'industrial', spec)
    w.delivered = { ...goal }
    expect(w.phase?.id).toBe('mechanization')
    // H02: jede neue Welt hat ihre Station neben dem Start.
    const deliver = entry(w, 'An der Station liefern')
    expect(deliver.step.target).toEqual({ ...stationCell(spec)!, label: 'Versorgungsstation' })
    expect(deliver.step.instruction).toContain('Geliefert wird aus deinen Lagern.')
    // Erzschritte: Ziel ist eine bekannte, freie Zelle der Welt oder leer — nie eine Altkoordinate ohne Vorkommen.
    for (const [title, item] of [['Kalkstein fördern', 'limestone'], ['Kohle fördern', 'coal']] as const) {
      const t = entry(w, title).step.target
      if (t) {
        expect(ore(spec, t.x, t.z)).toBe(item)
        expect(w.exploration.depositState(depositAt(spec, t.x, t.z)!.id)).not.toBe('unknown')
        expect(w.at(t.x, t.z)).toBeUndefined()
        expect(t.label).toBe(item === 'limestone' ? 'Kalksteinfeld' : 'Kohlefeld')
      } else {
        expect(
          deposits(spec).some(
            (d) => d.item === item && w.exploration.depositState(d.id) !== 'unknown' && (w.stock.yieldable(d.id) ?? 0) > 0,
          ),
        ).toBe(false)
      }
    }
    // Ausgebeutete Lager sind kein Ziel mehr; bleibt keine bekannte Lagerstätte, bleibt das Ziel leer.
    for (const d of deposits(spec)) w.stock.restore([[d.id, d.stock - d.limit]])
    for (const title of ['Kalkstein fördern', 'Kohle fördern']) expect(entry(w, title).step.target).toBeUndefined()
  })

  it('Bestandskarten behalten Stationsziel und ihre festen Vorkommen', () => {
    const w = wonFreshWorld()
    expect(entry(w, 'An der Station liefern').step.target).toMatchObject({ x: 29, z: 31, label: 'Versorgungsstation' })
    const cell = legacyDeposits
      .filter((d) => d.item === 'limestone' && d.since <= TERRAIN_VERSION)
      .flatMap((d) => d.cells)
      .find(([x, z]) => !w.at(x, z))!
    expect(entry(w, 'Kalkstein fördern').step.target).toEqual({ x: cell[0], z: cell[1], label: 'Kalksteinfeld' })
  })
})

// Befund 8 (ZIVILISATION.md): nach Phase C stand „Freies Spiel“ über der Station, obwohl der Chemieauftrag wartete.
it('Befund 8: nach den Phasen steht „Freies Spiel“ erst, wenn kein Auftrag mehr offen ist; die Meldung nennt den offenen', () => {
  const w = wonFreshWorld()
  w.completedPhases = phases.map((p) => p.id)
  expect(w.phase).toBeUndefined()
  expect(afterPhases(w)).toBe('Chemieauftrag offen')
  expect(phasesDoneTitle(w)).toBe('Alle Phasen abgeschlossen')
  w.chemistry = { polymers: { ...polymerGoal }, fuelMl: fuelGoal }
  expect(afterPhases(w)).toBe('Elektronikauftrag offen')
  w.electronics.delivered = { ...electronicsGoal }
  expect(afterPhases(w)).toBe('Energieauftrag offen')
  w.energy.delivered = { ...energyGoal }
  expect(afterPhases(w)).toBe('Siedlungsauftrag offen')
  expect(phasesDoneTitle(w)).toBe('Alle Phasen abgeschlossen')
  w.settlements.push({ region: 'east', goal: { minutes: settlementGoal.minutes } } as (typeof w.settlements)[number])
  expect(afterPhases(w)).toBe('Planetarer Auftrag offen')
  w.planetaryGoal = { minutes: planetaryGoalMinutes - 1 }
  expect(phasesDoneTitle(w)).toBe('Alle Phasen abgeschlossen')
  w.planetaryGoal = { minutes: planetaryGoalMinutes, completedAt: 1 }
  expect(afterPhases(w)).toBe('Freies Spiel')
  expect(phasesDoneTitle(w)).toBe('Alle Phasen abgeschlossen · Freies Spiel')
})
