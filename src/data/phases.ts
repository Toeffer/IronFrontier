import type { Bag, Tech } from './catalog'

// D-21, D-25, D-29: Phase A starts after the MVP delivery, Phase B (Industrialisierung) follows it,
// Phase C (Elektromechanik) follows B. A phase with research delivers only after that tech.
export const phases: {
  id: 'mechanization' | 'industrialization' | 'electromechanics'
  title: string
  goal: Bag
  research?: Tech
}[] = [
  { id: 'mechanization', title: 'Phase A · Mechanisierung', goal: { concrete: 30, coke: 15 } },
  { id: 'industrialization', title: 'Phase B · Industrialisierung', goal: { frame: 20, steel_beam: 30 } },
  {
    id: 'electromechanics',
    title: 'Phase C · Elektromechanik',
    goal: { electric_motor: 30, frame: 60, cable: 100 },
    research: 'industrial_mastery',
  },
]

export type PhaseId = (typeof phases)[number]['id']
