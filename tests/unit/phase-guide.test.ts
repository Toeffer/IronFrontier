import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { goal } from '../../src/data/catalog'
import { chemistryTechs, electronicsTechs, energyTechs, implemented, logisticsTechs, regionTechs, settlementPlayableTechs } from '../../src/data/tech'
import { decode } from '../../src/persistence/schema'
import { phaseStep, phaseSteps } from '../../src/simulation/phase-guide'
import { motorWindows, type SessionWorld } from '../../src/simulation/objectives'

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
