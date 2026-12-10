import type { Bag } from './catalog'

// D-21, D-25: Phase A starts after the MVP delivery, Phase B (Industrialisierung) follows it.
export const phases: { id: 'mechanization' | 'industrialization'; title: string; goal: Bag }[] = [
  { id: 'mechanization', title: 'Phase A · Mechanisierung', goal: { concrete: 30, coke: 15 } },
  { id: 'industrialization', title: 'Phase B · Industrialisierung', goal: { frame: 20, steel_beam: 30 } },
]

export type PhaseId = (typeof phases)[number]['id']
