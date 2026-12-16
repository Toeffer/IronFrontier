import { expect, it, vi } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { landscape } from '../../src/rendering/landscape'

// Forces the environment step to fail: without it the scene keeps the standard kit and the game still starts.
vi.mock('@babylonjs/core/Materials/Textures/rawCubeTexture', () => ({
  RawCubeTexture: class {
    constructor() {
      throw new Error('Testfehler: Umgebungswürfel')
    }
  },
}))
vi.mock('../../src/rendering/sky', async () => ({ ...(await vi.importActual<object>('../../src/rendering/sky')), skyDome: () => null }))
vi.mock('../../src/rendering/surfaces', () => ({ groundDetail: () => null, sign: () => null }))

it('schlägt die IBL fehl, bleibt die Szene beim Standardmaterial ohne Glanz und warnt einmal', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const engine = new NullEngine(),
    s = new Scene(engine)
  try {
    const land = landscape(s, 'concept', 'High')
    expect(land.quality).toBe('standard')
    expect(s.environmentTexture).toBeNull()
    expect(warn).toHaveBeenCalledTimes(1)
    expect(String(warn.mock.calls[0][0])).toContain('IBL')
  } finally {
    warn.mockRestore()
    engine.dispose()
  }
})
