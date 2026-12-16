import { expect, it, vi } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { fluidDeposits, ground } from '../../src/core/terrain'
import { landscape } from '../../src/rendering/landscape'

// The Node test has no 2D canvas; the sky and the surface textures are not checked here.
vi.mock('../../src/rendering/sky', () => ({ skyDome: () => null }))
vi.mock('../../src/rendering/surfaces', () => ({ groundDetail: () => null, sign: () => null }))

// 0.9.7-D (D-72): water pools are flat discs in concept style, one per water cell, pickable like the ore.
const waterCells = fluidDeposits.filter((d) => d.fluid === 'water').flatMap((d) => d.cells)

function scene(style: 'classic' | 'concept') {
  const engine = new NullEngine()
  const s = new Scene(engine)
  landscape(s, style)
  return { engine, s }
}

it('Wasserteiche gibt es je Wasserzelle einen, auf Boden plus 0,04 m, anwählbar und als Erz markiert', () => {
  const { engine, s } = scene('concept')
  try {
    const discs = s.meshes.filter((m): m is Mesh => m.name === 'Wasserteich')
    expect(discs.length).toBe(waterCells.length)
    for (const [x, z] of waterCells) {
      const cx = x * 4 + 2,
        cz = z * 4 + 2
      const disc = discs.find((m) => Math.abs(m.position.x - cx) < 1e-6 && Math.abs(m.position.z - cz) < 1e-6)
      expect(disc, `${x},${z}`).toBeDefined()
      expect(disc!.position.y).toBeCloseTo(ground(cx, cz) + 0.04, 6)
      expect(disc!.isPickable).toBe(true)
      expect(disc!.metadata).toEqual({ ore: true })
    }
  } finally {
    s.dispose()
    engine.dispose()
  }
})

it('der klassische Stil behält die Wasserkästen', () => {
  const { engine, s } = scene('classic')
  try {
    expect(s.meshes.filter((m) => m.name === 'Wasser').length).toBe(waterCells.length)
    expect(s.meshes.some((m) => m.name === 'Wasserteich')).toBe(false)
  } finally {
    s.dispose()
    engine.dispose()
  }
})

// The oil bubbles draw from rand in both styles, so their positions must match.
it('Ölblasen-Positionen sind in beiden Stilen gleich', () => {
  const scenes = (['classic', 'concept'] as const).map((style) => {
    const { engine, s } = scene(style)
    const bubbles = s.meshes
      .filter((m): m is Mesh => m.name === 'Ölblase')
      .map((m) => [m.position.x, m.position.z])
    return { engine, s, bubbles }
  })
  try {
    expect(scenes[0].bubbles.length).toBeGreaterThan(0)
    expect(scenes[1].bubbles.length).toBe(scenes[0].bubbles.length)
    for (const [x, z] of scenes[0].bubbles)
      expect(scenes[1].bubbles.some(([u, v]) => Math.abs(u - x) < 1e-3 && Math.abs(v - z) < 1e-3), `${x} ${z}`).toBe(true)
  } finally {
    for (const { s, engine } of scenes) {
      s.dispose()
      engine.dispose()
    }
  }
})
