// One shadow for both worlds of a planet: plants of the planet and machines of the game throw it, ground and machines catch it.
import { ShaderStore } from '@babylonjs/core/Engines/shaderStore'
import { CascadedShadowGenerator } from '@babylonjs/core/Lights/Shadows/cascadedShadowGenerator'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent'
import '@babylonjs/core/Shaders/shadowMap.vertex'
import '@babylonjs/core/Shaders/shadowMap.fragment'
import { PLANET, bendOf, KUGEL } from '../bend'
import { castsShadow } from '../lab-models'
import { WEHEN } from './shader.js'

const WEIT = 130
/** Shadow map of the planet's sun; spiel = shadow generator of the game's sun, whose casters it takes over. zeit() = seconds of the wind. */
export function schatten(scene, sonne, spiel, zeit) {
  const V = ShaderStore.ShadersStore, zeile = 'vec4 worldPos=finalWorld*vec4(positionUpdated,1.0);'
  if (!V.shadowMapVertexShader.includes(zeile) || !V.shadowMapVertexShader.includes('void main(void)')) throw Error('Babylon hat den Schatten-Shader geändert')
  // The wind works in the true space of the planet (the matrix of the instance), the machines are bent like in bend.ts.
  V.planetSchattenVertexShader = V.shadowMapVertexShader.replace(/void main\(void\)/, `${WEHEN}\nuniform vec4 sArt,kugelU,kugelUp,kugelV,kugelEye;\n${KUGEL}\nvoid main(void)`).replace(zeile, `${zeile}
if(sArt.y<.5)worldPos=vec4(kugel(worldPos.xyz),1.);
#ifdef INSTANCES
else if(wind.w!=0.&&wind.x+wind.z!=0.){mat4 W=mat4(world0,world1,world2,world3);vec4 p=W*vec4(positionUpdated,1.);p.xyz+=wehen(W,world3.xyz,positionUpdated,position,sArt.x,vec4(0.));worldPos=world*p;}
#endif`)
  V.planetSchattenPixelShader = V.shadowMapPixelShader
  const g = new CascadedShadowGenerator(Math.min(2048, spiel.mapSize * 2), sonne)
  g.numCascades = 3; g.lambda = 0.88; g.shadowMaxZ = WEIT; g.cascadeBlendPercentage = 0.08
  g.usePercentageCloserFiltering = true; g.bias = 0.006; g.normalBias = 0.022; g.stabilizeCascades = true; g.depthClamp = true; g.autoCalcDepthBounds = false
  g.customAllowRendering = castsShadow
  g.customShaderOptions = { shaderName: 'planetSchatten', attributes: ['wind'], uniforms: ['sArt', 'kugelU', 'kugelUp', 'kugelV', 'kugelEye'] }
  let eigen = false, b = null, biegung = -1
  g.onBeforeShadowMapRenderMeshObservable.add((m) => { eigen = m.layerMask === PLANET })
  g.onBeforeShadowMapRenderObservable.add((e) => {
    e.setFloat4('sArt', zeit(), eigen ? 1 : 0, 0, 0)
    if (eigen) return
    if (biegung !== scene.getFrameId()) { biegung = scene.getFrameId(); b = bendOf(scene) }
    for (const k in b) e.setFloat4(k, ...b[k])
  })
  // Babylon leaves the shadow out of its shaders while nothing throws one, and would compile the ground a second time later.
  g.getShadowMap().renderList.push(new Mesh('Schattenhalter', scene))
  // Casters of the game near the eye, gathered once a picture for all three cascades
  let liste = [], bild = -1, weite = WEIT
  g.getShadowMap().getCustomRenderList = (_, eigene) => {
    if (bild !== scene.getFrameId()) {
      bild = scene.getFrameId()
      const c = scene.activeCamera.globalPosition
      liste = eigene.slice(1)
      for (const m of spiel.getShadowMap().renderList ?? []) {
        if (!m.isEnabled()) continue
        const s = m.getBoundingInfo().boundingSphere
        if (m.hasThinInstances || m.hasInstances || Math.hypot(s.centerWorld.x - c.x, s.centerWorld.z - c.z) < weite + s.radiusWorld) liste.push(m)
      }
    }
    return liste
  }
  // The sun of the game catches the same shadow, with a darkness of its own.
  const teil = Object.create(g), licht = spiel.getLight(), vorher = licht.getShadowGenerator
  teil._light = licht
  teil._darkness = 0.16
  // Until Babylon has compiled the new shaders, the machines still show the old ones, which do not know the cascades.
  teil.bindShadowLight = (i, effect) => { if (effect.getUniform('viewFrustumZ' + i)) CascadedShadowGenerator.prototype.bindShadowLight.call(teil, i, effect) }
  return {
    g,
    /** From high up the shadow has to reach the ground; hoch = metres of the eye above it. */
    hoehe(hoch) {
      const w = hoch < 60 ? WEIT : 2 ** Math.ceil(Math.log2(hoch * 1.3))
      if (w === weite) return
      weite = w
      g.shadowMaxZ = w
    },
    an(ja) {
      licht.getShadowGenerator = ja ? () => teil : vorher
      spiel.getShadowMap().refreshRate = ja ? 0 : 1
      g.getShadowMap().refreshRate = ja ? 1 : 0
      licht._markMeshesAsLightDirty()
    },
  }
}
