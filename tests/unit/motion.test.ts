import { expect, it } from 'vitest'
import { catalog } from '../../src/data/catalog'
import { coalFan, cycleAngle, gripperAt, gripperPaths, jobCycle, lampLit } from '../../src/rendering/animated'
import type { Factory } from '../../src/simulation/production'
import type { Building } from '../../src/simulation/world'

// D-79 A: a jam pulses slowly, a power failure blinks fast, running and idle lamps stay lit.
it('Lampen: Stau pulsiert langsam, Stromausfall blinkt schnell', () => {
  const lit = (sig: 'work' | 'warn' | 'error' | 'idle') => Array.from({ length: 80 }, (_, t) => lampLit(sig, t)).filter(Boolean).length
  expect(lit('work')).toBe(80)
  expect(lit('idle')).toBe(80)
  expect(lit('warn')).toBe(60)
  expect(lit('error')).toBe(48)
  expect(lampLit('error', 3)).toBe(false)
  expect(lampLit('warn', 13)).toBe(false)
})

it('Auftragsfortschritt und ganze Umdrehungen je Zyklus', () => {
  const w = { process: () => ({ ticks: 20 }) } as unknown as Factory
  const b = (remaining: number | null) => ({ job: remaining === null ? null : { remaining, consumed: {} } }) as unknown as Building
  expect(jobCycle(w, b(null), 0)).toBeNull()
  expect(jobCycle(w, b(20), 0)).toEqual({ progress: 0, ticks: 20 })
  expect(jobCycle(w, b(10), 0.5)!.progress).toBeCloseTo(0.525)
  expect(jobCycle(w, b(1), 1)!.progress).toBe(1)
  // 0.6 rad per tick over 20 ticks is about two turns; the part ends the cycle at rest.
  expect(cycleAngle({ progress: 1, ticks: 20 }, 0, 0.6)).toBeCloseTo(4 * Math.PI)
  expect(cycleAngle({ progress: 1, ticks: 2 }, 0, 0.6)).toBeCloseTo(2 * Math.PI)
  expect(cycleAngle(null, 10, 0.6)).toBeCloseTo(6)
})

it('Greifer fahren hin und zurück und bleiben im Grundriss', () => {
  for (const [kind, path] of gripperPaths) {
    const half = catalog[kind].size * 2
    expect(gripperAt(path, 0)).toEqual(path.from)
    for (const [i, v] of gripperAt(path, 0.5).entries()) expect(v).toBeCloseTo(path.to[i]!)
    for (const [i, v] of gripperAt(path, 1).entries()) expect(v).toBeCloseTo(path.from[i]!)
    for (let p = 0; p <= 1; p += 0.05) {
      const [x, , z] = gripperAt(path, p)
      expect(Math.abs(x!), kind).toBeLessThan(half)
      expect(Math.abs(z!), kind).toBeLessThan(half)
    }
  }
  expect(Math.abs(coalFan.x) + 0.45).toBeLessThan(2)
})
