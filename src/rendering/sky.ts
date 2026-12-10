import type { Scene } from '@babylonjs/core/scene'
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { random, SEED } from '../core/terrain'
export function skyDome(s: Scene) {
  const dome = CreateSphere(
    'Tageshimmel',
    { diameter: 150, segments: 24, sideOrientation: Mesh.BACKSIDE },
    s,
  )
  dome.infiniteDistance = true
  dome.isPickable = false
  dome.applyFog = false
  const tex = new DynamicTexture('Wolkendecke', { width: 2048, height: 1024 }, s, false)
  const ctx = tex.getContext() as CanvasRenderingContext2D,
    grad = ctx.createLinearGradient(0, 0, 0, 1024)
  grad.addColorStop(0, '#4883a2')
  grad.addColorStop(0.35, '#83adc1')
  grad.addColorStop(0.5, '#dae2d9')
  grad.addColorStop(1, '#b7c7b9')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 2048, 1024)
  const rand = random(SEED + 22)
  for (let i = 0; i < 34; i++) {
    const x = rand() * 2048,
      y = 200 + rand() * 276,
      scale = 0.35 + rand() * 0.65
    for (let j = 0; j < 20; j++) {
      ctx.fillStyle = 'rgba(255,249,230,.12)'
      ctx.beginPath()
      ctx.ellipse(
        x + (rand() - 0.5) * 230 * scale,
        y + (rand() - 0.5) * 15 * scale,
        (28 + rand() * 66) * scale,
        (4 + rand() * 15) * scale,
        0,
        0,
        Math.PI * 2,
      )
      ctx.fill()
    }
  }
  tex.update(false)
  const mat = new StandardMaterial('Atmosphäre', s)
  mat.disableLighting = true
  mat.emissiveTexture = tex
  mat.diffuseColor = Color3.Black()
  mat.disableDepthWrite = true
  mat.backFaceCulling = false
  dome.material = mat
  dome.alphaIndex = -100
  // Draw the sky before opaque world geometry without contributing depth.
  s.setRenderingOrder(0, (a, b) => Number(b.getMesh() === dome) - Number(a.getMesh() === dome))
  return dome
}
