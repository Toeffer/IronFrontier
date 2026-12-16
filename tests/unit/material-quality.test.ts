import { expect, it, vi } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { landscape } from '../../src/rendering/landscape'
import { materialQuality } from '../../src/rendering/pbr'

// The procedural sky and surface textures need a 2D canvas, which the Node test does not have.
vi.mock('../../src/rendering/sky', async () => ({ ...(await vi.importActual<object>('../../src/rendering/sky')), skyDome: () => null }))
vi.mock('../../src/rendering/surfaces', () => ({ groundDetail: () => null, sign: () => null }))
// NullEngine has no GL state, so the real cube and filtering cannot be built here; the rule itself is what is tested.
vi.mock('../../src/rendering/light', async () => ({
  ...(await vi.importActual<object>('../../src/rendering/light')),
  environment: () => true,
}))

it('Low und der klassische Stil bleiben beim Standardmaterial, Medium und High mit Concept nutzen PBR', () => {
  expect(materialQuality('Low', 'concept')).toBe('standard')
  expect(materialQuality('Low', 'classic')).toBe('standard')
  expect(materialQuality('Medium', 'classic')).toBe('standard')
  expect(materialQuality('High', 'classic')).toBe('standard')
  expect(materialQuality('Medium', 'concept')).toBe('pbr')
  expect(materialQuality('High', 'concept')).toBe('pbr')
})

it('Die Szene setzt die Materialqualität aus Profil und Stil', () => {
  const scene = (profile: 'Low' | 'Medium' | 'High', style: 'concept' | 'classic') => {
    const engine = new NullEngine(),
      s = new Scene(engine)
    return { engine, land: landscape(s, style, profile) }
  }
  const scenes = [scene('Low', 'concept'), scene('Medium', 'concept'), scene('High', 'classic'), scene('High', 'concept')]
  try {
    expect(scenes[3].land.quality).toBe('pbr')
    expect(scenes[0].land.quality).toBe('standard')
    expect(scenes[1].land.quality).toBe('pbr')
    expect(scenes[2].land.quality).toBe('standard')
  } finally {
    for (const { engine } of scenes) engine.dispose()
  }
})
