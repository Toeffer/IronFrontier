import type { Scene } from '@babylonjs/core/scene'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { random, SEED } from '../core/terrain'
export function groundDetail(s: Scene) {
  const t = new DynamicTexture('Wiesenstruktur', 256, s, true),
    ctx = t.getContext() as CanvasRenderingContext2D,
    r = random(SEED)
  ctx.fillStyle = '#eeeada'
  ctx.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 6800; i++) {
    const x = r() * 256,
      y = r() * 256,
      shade = Math.round(155 + r() * 85)
    ctx.strokeStyle = 'rgba(' + shade + ',' + (shade + 7) + ',' + (shade - 20) + ',.48)'
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + 0.5 + r() * 1.7, y - 0.6 - r() * 3)
    ctx.stroke()
  }
  t.update()
  return t
}
export function sign(
  s: Scene,
  title: string,
  subtitle: string,
  w: number,
  h: number,
  x: number,
  y: number,
  z: number,
  yaw: number,
  accent: string,
) {
  const t = new DynamicTexture(title, { width: 768, height: 256 }, s, true),
    ctx = t.getContext() as CanvasRenderingContext2D
  ctx.fillStyle = '#233537'
  ctx.fillRect(0, 0, 768, 256)
  ctx.fillStyle = accent
  ctx.fillRect(0, 0, 18, 256)
  ctx.font = 'bold 80px Segoe UI'
  ctx.fillStyle = '#eee8d2'
  ctx.fillText(title, 45, 115, 685)
  ctx.font = 'bold 42px Segoe UI'
  ctx.fillStyle = accent
  ctx.fillText(subtitle, 49, 194, 665)
  for (const a of [14, 744])
    for (const b of [14, 240]) {
      ctx.fillStyle = '#9da99c'
      ctx.fillRect(a, b, 6, 6)
    }
  t.update()
  const mat = new StandardMaterial(title, s)
  mat.diffuseTexture = t
  mat.emissiveColor = new Color3(0.13, 0.14, 0.12)
  mat.specularColor = Color3.Black()
  mat.backFaceCulling = false
  const plane = CreatePlane(title, { width: w, height: h }, s)
  plane.material = mat
  plane.position.set(x, y, z)
  plane.rotation.y = yaw
  plane.isPickable = false
  return plane
}
