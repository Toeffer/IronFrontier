import type { Scene } from '@babylonjs/core/scene'
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { random, SEED } from '../core/terrain'
// Cloud-deck gradient from zenith (0) to the ground (1); light.ts builds the environment cube from the same stops.
export const skyStops: [number, string][] = [
  [0, '#4883a2'],
  [0.35, '#83adc1'],
  [0.5, '#dae2d9'],
  [1, '#b7c7b9'],
]
// Pale neighbour planet low over the horizon, lit from the left, fading into the haze.
function planet(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.save()
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.clip()
  const body = ctx.createLinearGradient(x - r, y - r * 0.6, x + r, y + r * 0.5)
  body.addColorStop(0, 'rgba(246,248,246,0.9)')
  body.addColorStop(0.55, 'rgba(205,220,228,0.62)')
  body.addColorStop(1, 'rgba(120,160,190,0.08)')
  ctx.fillStyle = body
  ctx.fillRect(x - r, y - r, 2 * r, 2 * r)
  const rand = random(SEED + 31)
  for (let i = 0; i < 46; i++) {
    const a = rand() * 6.28,
      d = r * Math.sqrt(rand()),
      k = r * (0.04 + 0.17 * rand() ** 2)
    ctx.fillStyle = i % 3 ? 'rgba(120,146,166,0.10)' : 'rgba(255,255,250,0.13)'
    ctx.beginPath()
    ctx.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d, k * 1.5, k, a * 0.3, 0, Math.PI * 2)
    ctx.fill()
  }
  const haze = ctx.createLinearGradient(0, y - r * 0.1, 0, y + r)
  haze.addColorStop(0, 'rgba(200,219,222,0)')
  haze.addColorStop(1, 'rgba(214,226,223,0.85)')
  ctx.fillStyle = haze
  ctx.fillRect(x - r, y - r, 2 * r, 2 * r)
  ctx.restore()
}
export function skyDome(s: Scene, pilot = false) {
  const dome = CreateSphere(
    'Tageshimmel',
    { diameter: 150, segments: 24, sideOrientation: Mesh.BACKSIDE },
    s,
  )
  dome.infiniteDistance = true
  dome.isPickable = false
  dome.applyFog = false
  const tex = new DynamicTexture('Wolkendecke', { width: pilot ? 4096 : 2048, height: pilot ? 2048 : 1024 }, s, false)
  const ctx = tex.getContext() as CanvasRenderingContext2D,
    grad = ctx.createLinearGradient(0, 0, 0, 1024)
  const colours = ['#214472', '#417eaf', '#dae3df', '#b7c7b9']
  skyStops.forEach(([at, colour], i) => grad.addColorStop(at, pilot ? colours[i] : colour))
  // The painting uses 2048 x 1024 units; the pilot sky carries twice the pixels for the planet's edge.
  if (pilot) ctx.setTransform(2, 0, 0, 2, 0, 0)
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 2048, 1024)
  const rand = random(SEED + 22)
  // The texture closes behind the player: whatever leaves one side continues on the other.
  const around = (x: number, r: number, draw: (x: number) => void) => {
    for (const at of [x - 2048, x, x + 2048]) if (at + r > 0 && at - r < 2048) draw(at)
  }
  if (pilot) {
    planet(ctx, 1290, 424, 66)
    // Broken cumulus above the actual 3D horizon.
    for (let i=0; i<36; i++) {
      const x=rand()*2048, y=302+rand()*172, size=6+rand()*27
      for (let j=0; j<38; j++) {
        const d=rand()*2-1, r=size*(0.5+rand()*0.72)*(1-0.48*Math.abs(d))
        const px=x+d*size*2.9, py=y-size*rand()*(1-d*d)
        around(px, r, (px) => {
          const cloud=ctx.createRadialGradient(px,py,0,px,py,r)
          cloud.addColorStop(0,'rgba(255,251,239,0.19)')
          cloud.addColorStop(0.7,'rgba(250,248,241,0.06)')
          cloud.addColorStop(1,'rgba(245,248,250,0)')
          ctx.fillStyle=cloud
          ctx.fillRect(px-r,py-r,2*r,2*r)
        })
      }
    }
  }
  for (let i = 0; i < 34; i++) {
    const x = rand() * 2048,
      y = 200 + rand() * 276,
      scale = 0.35 + rand() * 0.65
    for (let j = 0; j < 20; j++) {
      ctx.fillStyle = 'rgba(255,249,230,.12)'
      const px = x + (rand() - 0.5) * 230 * scale,
        py = y + (rand() - 0.5) * 15 * scale,
        rx = (28 + rand() * 66) * scale,
        ry = (4 + rand() * 15) * scale
      around(px, rx, (px) => {
        ctx.beginPath()
        ctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2)
        ctx.fill()
      })
    }
  }
  if (pilot) {
    // The many faint layers add up to a visible dither grid; a small blur removes it.
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.filter = 'blur(2px)'
    ctx.drawImage(ctx.canvas, 0, 0)
    ctx.filter = 'none'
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
