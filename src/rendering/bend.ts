import { Material } from '@babylonjs/core/Materials/material'
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase'
import { RegisterMaterialPlugin } from '@babylonjs/core/Materials/materialPluginManager'
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage'
import type { MaterialDefines } from '@babylonjs/core/Materials/materialDefines'
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { Scene } from '@babylonjs/core/scene'
import { atlasSpot, FACES, frameAt, scaleAt } from '../core/sphere'

// D-114: the scene stays as flat as the simulation. The vertex shader sets every point onto the planet, seen from the eye
// (the same sum as seenFrom in core/sphere.ts), before light, fog and shadow are worked out. Picking keeps the flat places.
// The planet itself (layer PLANET) already stands where it belongs.
// Without a planet the shaders are the ones of before, letter by letter.
type Bend = { radius: number; side: number; eye: { x: number; z: number }; frame: ReturnType<typeof frameAt>; scale: number }
const bends = new WeakMap<Scene, Bend>()

/** Shows the scene on a planet; eye in atlas metres. Null for the flat maps. */
export function bendScene(scene: Scene, planet: { radius: number; side: number } | null, eye?: { x: number; z: number }) {
  const before = bends.get(scene),
    spot = planet && eye ? atlasSpot(planet.side, eye.x, eye.z) : null
  if (planet && eye && spot)
    bends.set(scene, {
      ...planet,
      eye: { x: eye.x, z: eye.z },
      frame: frameAt(planet.radius, spot.face, spot.x, spot.z),
      scale: scaleAt(planet.radius, spot.x, spot.z),
    })
  else if (!planet) bends.delete(scene)
  if (!before !== !bends.get(scene)) scene.markAllMaterialsAsDirty(Material.AllDirtyFlag)
}

/** What the shaders need to bend the scene, or null for the flat maps. */
export function bendOf(scene: Scene) {
  const b = bends.get(scene)
  if (!b) return null
  const four = (...v: number[]) => v as [number, number, number, number]
  return { kugelU: four(...b.frame.u, b.radius), kugelUp: four(...b.frame.up, b.side), kugelV: four(...b.frame.v, 1 / b.scale), kugelEye: four(b.eye.x, b.eye.z, 0, 0) }
}

const axis = (v: number[], f: string) => `${f}(${v.map((c) => c.toFixed(1)).join(',')})`
const table = (key: 'u' | 'up' | 'v', f: string) => FACES.map((face) => axis(face[key], f)).join(',')

/** Flat place → seen place; also used by the shadow map of the planet. Needs the four uniforms of bendOf. */
export const KUGEL = `const vec3 kugelA[6]=vec3[6](${table('u', 'vec3')});const vec3 kugelB[6]=vec3[6](${table('up', 'vec3')});const vec3 kugelC[6]=vec3[6](${table('v', 'vec3')});
vec3 kugel(vec3 p){
float R=kugelU.w,side=kugelUp.w;vec2 t=clamp(floor(p.xz/side),vec2(0.),vec2(2.,1.)),c=p.xz-(t+0.5)*side;
float k=1./(1.+dot(c,c)/(4.*R*R)),r=R+p.y*k;int i=int(t.y*3.+t.x);
vec3 q=(kugelA[i]*(c.x*k/R)+kugelB[i]*(2.*k-1.)+kugelC[i]*(c.y*k/R))*r;
return vec3(dot(q,kugelU.xyz),dot(q,kugelUp.xyz)-R,dot(q,kugelV.xyz))*kugelV.w+vec3(kugelEye.x,0.,kugelEye.y);}`

/** Layer of the planet; the lights of the game shine only on the other one. */
export const PLANET = 0x01000000

class BendPlugin extends MaterialPluginBase {
  constructor(material: Material) {
    super(material, 'Kugel', 300, { KUGEL: false }, true, true)
  }
  override getClassName() {
    return 'KugelPlugin'
  }
  override isCompatible() {
    return true
  }
  // The sky and the hands move with the camera and stay as they are.
  override prepareDefines(defines: MaterialDefines, scene: Scene, mesh: AbstractMesh) {
    defines.KUGEL = bends.has(scene) && !mesh.infiniteDistance && mesh.renderingGroupId !== 2 && mesh.layerMask !== PLANET
  }
  override getUniforms(language?: ShaderLanguage) {
    const names = ['kugelU', 'kugelUp', 'kugelV', 'kugelEye']
    return {
      ubo: names.map((name) => ({ name, size: 4, type: 'vec4' })),
      vertex: language === ShaderLanguage.WGSL ? undefined : '#ifdef KUGEL\n' + names.map((n) => `uniform vec4 ${n};`).join('\n') + '\n#endif',
    }
  }
  override bindForSubMesh(ubo: UniformBuffer, scene: Scene) {
    const b = bendOf(scene)
    for (const name in b) ubo.updateFloat4(name, ...b[name as keyof typeof b])
  }
  override getCustomCode(type: string, language?: ShaderLanguage) {
    if (type !== 'vertex') return null
    if (language === ShaderLanguage.WGSL)
      return {
        CUSTOM_VERTEX_DEFINITIONS: `#ifdef KUGEL
const kugelA=array<vec3f,6>(${table('u', 'vec3f')});const kugelB=array<vec3f,6>(${table('up', 'vec3f')});const kugelC=array<vec3f,6>(${table('v', 'vec3f')});
fn kugel(p: vec3f)->vec3f {
let R=uniforms.kugelU.w;let side=uniforms.kugelUp.w;let t=clamp(floor(p.xz/side),vec2f(0.),vec2f(2.,1.));let c=p.xz-(t+0.5)*side;
let k=1./(1.+dot(c,c)/(4.*R*R));let r=R+p.y*k;let i=u32(t.y*3.+t.x);
var a=kugelA;var b=kugelB;var d=kugelC;let q=(a[i]*(c.x*k/R)+b[i]*(2.*k-1.)+d[i]*(c.y*k/R))*r;
return vec3f(dot(q,uniforms.kugelU.xyz),dot(q,uniforms.kugelUp.xyz)-R,dot(q,uniforms.kugelV.xyz))*uniforms.kugelV.w+vec3f(uniforms.kugelEye.x,0.,uniforms.kugelEye.y);}
#endif`,
        CUSTOM_VERTEX_UPDATE_WORLDPOS: `#ifdef KUGEL
let kugelP=kugel(worldPos.xyz);
#ifdef NORMAL
vertexOutputs.vNormalW=normalize(kugel(worldPos.xyz+vertexOutputs.vNormalW)-kugelP);
#endif
worldPos=vec4f(kugelP,1.);vertexOutputs.vPositionW=kugelP;
#endif`,
      }
    return {
      CUSTOM_VERTEX_DEFINITIONS: `#ifdef KUGEL
${KUGEL}
#endif`,
      CUSTOM_VERTEX_UPDATE_WORLDPOS: `#ifdef KUGEL
vec3 kugelP=kugel(worldPos.xyz);
#ifdef NORMAL
vNormalW=normalize(kugel(worldPos.xyz+vNormalW)-kugelP);
#endif
worldPos=vec4(kugelP,1.);vPositionW=kugelP;
#endif`,
    }
  }
}

RegisterMaterialPlugin('Kugel', (material) => new BendPlugin(material))
