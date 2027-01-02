// The shower after the shadow: when the sister has passed the sun the cooled air lets go of its water, and afterwards the
// land steams. Taken over from the design lab (designpilot/leben/welt/schauer.js, D-114). A pure function of place and time.
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Effect } from '@babylonjs/core/Materials/effect'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Constants } from '@babylonjs/core/Engines/constants'
import { hash, rausch, smooth, TAU } from './mathe.js'
import { TAG } from './system.js'

const L = 26, ZAHL = 3600
// The drops live in the flat scene around the camera, where up is always y.
Effect.ShadersStore.tropfenVertexShader = `precision highp float;uniform mat4 viewProjection;uniform vec3 eye,uWind,uZ;attribute vec3 position;attribute vec4 ort;varying vec2 vU;varying float vA;
void main(){float v=13.+5.*ort.w;vec3 F=vec3(0.,-v,0.)+uWind,w=ort.xyz*${L}.+F*uZ.x+uWind*uZ.z,p=mod(w-eye,vec3(${L}.))-${L / 2}.;float d=length(p);vec3 z=normalize(p),r=normalize(F),q=normalize(cross(z,r));vA=smoothstep(${L / 2}.,${L * 0.3},d)*smoothstep(1.4,4.,d)*step(ort.w,uZ.y);vU=position.xy;
  gl_Position=viewProjection*vec4(eye+p+q*position.x*max(.0035,d*.0010)+r*position.y*(.17+.12*ort.w),1.);}`
Effect.ShadersStore.tropfenFragmentShader = 'precision highp float;uniform vec3 uLicht;varying vec2 vU;varying float vA;void main(){gl_FragColor=vec4(uLicht,vA*(1.-vU.x*vU.x)*(1.-vU.y*vU.y)*.8);}'

/** regen: how hard it rains, nass: how wet the ground is, dampf: how much it steams, each 0 to 1. Directions of the sister, the sun and up as [x, y, z]. */
export function schauer(ring, sonne, oben) {
  const a = ((((Math.atan2(ring[0], ring[2]) - Math.atan2(sonne[0], sonne[2])) / TAU) % 1) + 1) % 1 * TAG, // seconds since the sun passed behind her
    nah = smooth(Math.abs(Math.asin(ring[1]) - 0.17), 0.95, 0.55) * smooth(ring[0] * oben[0] + ring[1] * oben[1] + ring[2] * oben[2], -0.05, 0.25)
  return { regen: nah * smooth(a, 22, 48) * smooth(a, 130, 95), nass: nah * smooth(a, 30, 70) * smooth(a, 420, 190), dampf: nah * smooth(a, 105, 160) * smooth(a, 330, 200) }
}

export class Tropfen {
  constructor(scene, stell) {
    const P = [], I = [], O = []
    for (let i = 0; i < ZAHL; i++) {
      const a = [1, 2, 3, 4].map((j) => hash(i, j, 55))
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(x, y, 0); O.push(...a) }
      I.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3)
    }
    const m = (this.netz = new Mesh('Regentropfen', scene)), d = new VertexData()
    d.positions = P
    d.indices = I
    d.applyToMesh(m)
    m.setVerticesBuffer(new VertexBuffer(scene.getEngine(), new Float32Array(O), 'ort', { updatable: false, stride: 4, offset: 0, size: 4 }))
    m.alwaysSelectAsActiveMesh = true
    m.isPickable = false
    m.alphaIndex = 1300
    const q = (this.stoff = m.material = new ShaderMaterial('Regentropfen', scene, 'tropfen', { attributes: ['position', 'ort'], uniforms: ['viewProjection', 'eye', 'uWind', 'uZ', 'uLicht'], needAlphaBlending: true }))
    q.backFaceCulling = false
    q.disableDepthWrite = true
    q.alphaMode = Constants.ALPHA_COMBINE
    q.alpha = 0.999
    q.setVector3('uWind', new Vector3(1.6, 0.5, 2))
    stell(m, false)
    m.setEnabled(false)
  }
  /** k: how hard it rains, t: seconds of the picture, licht: colour of the drops on the screen */
  update(k, t, eye, licht) {
    const an = k > 0.01
    this.netz.setEnabled(an)
    if (!an) return
    // it comes in sheets, and the wind pushes them about
    this.stoff.setVector3('eye', eye)
    this.stoff.setVector3('uZ', new Vector3(t % 3600, k * (0.45 + 0.75 * rausch(t * 0.37, 3)), 3.2 * rausch(t * 0.23, 4) + 1.1 * rausch(t * 0.71, 5)))
    this.stoff.setVector3('uLicht', new Vector3(...licht))
  }
}
