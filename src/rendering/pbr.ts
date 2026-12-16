import type { Scene } from '@babylonjs/core/scene'
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Vector4 } from '@babylonjs/core/Maths/math.vector'
import { familyTextures, type Family } from './textures'
import type { Profile } from '../app/settings'
import type { ModelStyle } from './concept'

export type MaterialQuality = 'standard' | 'pbr'
// Concept style on Medium and High gets pbr; Low and the classic style keep the StandardMaterial kit.
export function materialQuality(profile: Profile, style: ModelStyle): MaterialQuality {
  return style === 'concept' && profile !== 'Low' ? 'pbr' : 'standard'
}

// 0.9.7-A (D-72): physically based kit material. Roughness and metallic come from the ORM texture.
export function pbrMaterial(s: Scene, name: string, hex: string, family: Family, glow = false) {
  const m = new PBRMaterial(name, s),
    t = familyTextures(s, family)
  m.albedoColor = Color3.FromHexString(hex).toLinearSpace()
  if (family !== 'glass') m.albedoTexture = t.detail
  m.bumpTexture = t.normal
  m.metallicTexture = t.orm
  m.useRoughnessFromMetallicTextureGreen = true
  m.useMetallnessFromMetallicTextureBlue = true
  m.useAmbientOcclusionFromMetallicTextureRed = true
  m.metallic = 1
  m.roughness = 1
  if (glow) m.emissiveColor = m.albedoColor.scale(0.65)
  return m
}
// One texture repeat per 2 m of face size, so small parts keep their texel density (faceUV of CreateBox).
export const boxFaceUV = (w: number, h: number, d: number) => {
  const uv = (a: number, b: number) => new Vector4(0, 0, a / 2, b / 2)
  return [uv(w, h), uv(w, h), uv(d, h), uv(d, h), uv(w, d), uv(w, d)]
}
// Top, side (wraps the circumference) and bottom, as CreateCylinder expects them; the caps are discs.
export const cylinderFaceUV = (w: number, h: number) => {
  const cap = new Vector4(0, 0, w / 2, w / 2)
  return [cap, new Vector4(0, 0, (Math.PI * w) / 2, h / 2), cap]
}
