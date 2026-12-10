import type { Bag } from './catalog'

// D-21: Phase A starts after the MVP delivery. Phase B follows with the next build-out (package D).
export const phases: { id: 'mechanization'; title: string; goal: Bag }[] = [
  { id: 'mechanization', title: 'Phase A · Mechanisierung', goal: { concrete: 30, coke: 15 } },
]

export type PhaseId = (typeof phases)[number]['id']
