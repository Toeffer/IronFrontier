import { expect, it } from 'vitest'
import { families, familyBytes, textureSize, type Family } from '../../src/rendering/textures'

const names = Object.keys(families) as Family[]
const texels = textureSize * textureSize

it('every family is deterministic and the families differ', () => {
  for (const f of names) {
    const a = familyBytes(f),
      b = familyBytes(f)
    expect(Buffer.from(a.albedo).equals(Buffer.from(b.albedo))).toBe(true)
    expect(Buffer.from(a.normal).equals(Buffer.from(b.normal))).toBe(true)
    expect(Buffer.from(a.orm).equals(Buffer.from(b.orm))).toBe(true)
  }
  const albedo = names.map((f) => Buffer.from(familyBytes(f).albedo).toString('base64'))
  expect(new Set(albedo).size).toBe(names.length)
})

it('detail stays in the near-white band, normals have unit length, occlusion is 255', () => {
  for (const f of names) {
    const { albedo, normal, orm } = familyBytes(f)
    let lowest = 255,
      worstLength = 0,
      occludedOff = 0
    for (let i = 0; i < texels; i++) {
      lowest = Math.min(lowest, albedo[i * 4])
      const x = normal[i * 4] / 255 * 2 - 1,
        y = normal[i * 4 + 1] / 255 * 2 - 1,
        z = normal[i * 4 + 2] / 255 * 2 - 1
      worstLength = Math.max(worstLength, Math.abs(Math.hypot(x, y, z) - 1))
      if (orm[i * 4] !== 255) occludedOff++
    }
    // Worn plate carries its scratches in the colour.
    expect(lowest).toBeGreaterThanOrEqual(Math.round((families[f].pattern === 'worn' ? 0.6 : 0.82) * 255))
    expect(worstLength).toBeLessThanOrEqual(0.02)
    expect(occludedOff).toBe(0)
  }
})

it('roughness stays within 0.08 of the family value and metallic is constant', () => {
  for (const f of names) {
    const { orm } = familyBytes(f),
      { roughness, metallic } = families[f]
    let worstRoughness = 0,
      worstMetallic = 0
    for (let i = 0; i < texels; i++) {
      worstRoughness = Math.max(worstRoughness, Math.abs(orm[i * 4 + 1] / 255 - roughness))
      worstMetallic = Math.max(worstMetallic, Math.abs(orm[i * 4 + 2] / 255 - metallic))
    }
    expect(worstRoughness).toBeLessThanOrEqual(0.08 + 0.005)
    expect(worstMetallic).toBeLessThanOrEqual(0.005)
  }
})
