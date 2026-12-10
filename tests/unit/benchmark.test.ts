import { it, expect } from 'vitest'
import { benchmarkWorld } from '../../src/app/benchmark'
import { outputs, directions, acceptsSide } from '../../src/simulation/world'
for (const n of [300, 1000] as const)
  it('Referenzfabrik ' + n + ' besitzt laufende Linien und verbundene Bänder', () => {
    const w = benchmarkWorld(n),
      belts = w.sorted().filter((b) => b.slots.length === 2)
    expect(w.buildings.size).toBe(n)
    expect(belts.length).toBe(n === 300 ? 220 : 800)
    expect(belts.reduce((s, b) => s + b.slots.filter(Boolean).length, 0)).toBeGreaterThanOrEqual(
      200,
    )
    for (const b of belts) {
      const d = outputs(b)[0],
        [dx, dz] = directions[d],
        dest = w.at(b.x + dx, b.z + dz)
      expect(dest).toBeDefined()
      expect(acceptsSide(dest!, (d + 2) % 4)).toBe(true)
    }
    expect(w.produced.iron_plate).toBeGreaterThan(0)
    expect(w.produced.copper_wire).toBeGreaterThan(0)
  })
