import type { Scene } from '@babylonjs/core/scene'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Constants } from '@babylonjs/core/Engines/constants'
import { RawCubeTexture } from '@babylonjs/core/Materials/Textures/rawCubeTexture'
import { CubeMapToSphericalPolynomialTools } from '@babylonjs/core/Misc/HighDynamicRange/cubemapToSphericalPolynomial'
import { skyStops } from './sky'

// 0.9.7-A (D-72): image-based light from a 32 px cube built from the sky gradient and a warm ground below the horizon.
// The cube is sampled with a generated mip chain; its diffuse irradiance comes from the CPU data, so no GPU readback.
const size = 32
// y runs from 1 at the zenith to -1 at the nadir. Stops are read on use, so importing this file needs no sky module state.
function sky(y: number) {
  const stops = skyStops.map(([at, hex]) => [at, Color3.FromHexString(hex).toLinearSpace()] as const),
    ground = Color3.FromHexString('#7d6a4c').toLinearSpace()
  if (y < 0) return Color3.Lerp(stops[2][1], ground, Math.min(1, -y * 3))
  const t = (1 - y) / 2
  for (let i = 1; i < stops.length; i++)
    if (t <= stops[i][0]) {
      const [a, from] = stops[i - 1],
        [b, to] = stops[i]
      return Color3.Lerp(from, to, (t - a) / (b - a))
    }
  return stops[stops.length - 1][1]
}
// Linear values 0..1, RGBA, faces in the order +X, -X, +Y, -Y, +Z, -Z.
function faces() {
  return Array.from({ length: 6 }, (_, face) => {
    const data = new Float32Array(size * size * 4)
    for (let row = 0; row < size; row++)
      for (let col = 0; col < size; col++) {
        // Faces 2 and 3 are up and down; the side faces run from zenith (top row) to nadir (bottom row).
        const y = face === 2 ? 1 : face === 3 ? -1 : 1 - (2 * (row + 0.5)) / size,
          c = sky(y)
        data.set([c.r, c.g, c.b, 1], (row * size + col) * 4)
      }
    return data
  })
}
// Returns false when the cube cannot be built; the caller then keeps the standard kit.
export function environment(s: Scene) {
  try {
    const data = faces(),
      bytes = data.map((face) => Uint8Array.from(face, (v) => Math.round(Math.min(1, Math.max(0, v)) * 255)))
    const cube = new RawCubeTexture(s, bytes, size, Constants.TEXTUREFORMAT_RGBA, Constants.TEXTURETYPE_UNSIGNED_BYTE, true)
    // The bytes hold linear values, so the shader must not decode them as sRGB.
    cube.gammaSpace = false
    const [right, left, up, down, front, back] = data
    cube.sphericalPolynomial = CubeMapToSphericalPolynomialTools.ConvertCubeMapToSphericalPolynomial({
      size,
      right,
      left,
      up,
      down,
      front,
      back,
      format: Constants.TEXTUREFORMAT_RGBA,
      type: Constants.TEXTURETYPE_FLOAT,
      gammaSpace: false,
    })
    s.environmentTexture = cube
    s.environmentIntensity = 0.6
    return true
  } catch (error) {
    s.environmentTexture = null
    console.warn('IBL nicht verfügbar, Standardmaterial bleibt', error)
    return false
  }
}