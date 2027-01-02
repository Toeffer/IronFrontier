// What all shaders of the planet share, and the way they get into Babylon's materials (design lab, welt/shader.js, D-114).
//
// The lab works in the true space of the planet: metres, origin in its centre, up = away from it. The scene of the game is
// flat and left-handed, and every frame the planet is put under the camera (planet.ts). So that the shaders of the lab stay
// as they were written, their words are exchanged here: place, normal, eye, light and fog are all those of the true space.
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase'
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration'

const AUS=new ImageProcessingConfiguration()
AUS.applyByPostProcess=true

/** Numbers of the frame for every material: axes of the eye in the true space, its place, colour of the haze, exposure. */
export const BILD={kA:[1,0,0,1],kB:[0,1,0,0],kC:[0,0,1,0],kAuge:[0,0,0,0],kNebel:[0,0,0,0]}
export const NOISE=`
float sq(float x){return x*x;}
float h21(vec2 p){uvec2 q=uvec2(ivec2(p))*uvec2(1597334673u,3812015801u);uint n=(q.x^q.y)*1597334673u;n^=n>>15;return float(n)*(1./4294967295.);}
float h31(vec3 p){uvec3 q=uvec3(ivec3(p))*uvec3(1597334673u,3812015801u,2798796415u);uint n=(q.x^q.y^q.z)*1597334673u;n^=n>>15;return float(n)*(1./4294967295.);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
// the eight corners in one go: the same numbers to the last bit as with eight times h31, but the card translates and draws it several times faster
float vn3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);const uvec3 K=uvec3(1597334673u,3812015801u,2798796415u);uvec3 a=uvec3(ivec3(i))*K,b=a+K;
  uvec4 n=uvec4(a.x,b.x,a.x,b.x)^uvec4(a.yy,b.yy),m=n^b.z;n^=a.z;n*=K.x;m*=K.x;n^=n>>15;m^=m>>15;
  vec4 u=mix(vec4(n)*(1./4294967295.),vec4(m)*(1./4294967295.),f.z);vec2 v=mix(u.xz,u.yw,f.x);return mix(v.x,v.y,f.y);}
float fbm2(vec2 p){return vn(p)*.55+vn(p*2.13+7.1)*.29+vn(p*4.31+3.7)*.16;}
float fbm3(vec3 p){return vn3(p)*.55+vn3(p*2.13+7.1)*.29+vn3(p*4.31+3.7)*.16;}`
export const WETTER=`
// The weather.  Whatever the wind touches asks here, so grass, forest, sea, rivers and falls feel the same gust, and it never comes back the same: spells of calm and of wind that last a minute or so,
// in them fronts of unequal size that travel at some seven metres a second, and a direction that veers.  x = strength, about .1 in a lull and 1.3 in a squall, y = how far it has turned, -1 to 1
const vec3 WEHT=vec3(.6247,.2519,.7391),QUER=vec3(-.7639,.0000,.6457);
float wh(vec2 p){uvec2 q=uvec2(ivec2(p))*uvec2(1597334673u,3812015801u);uint n=(q.x^q.y)*1597334673u;n^=n>>15;return float(n)*(1./4294967295.);}
float wr(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);const uvec2 K=uvec2(1597334673u,3812015801u);uvec2 a=uvec2(ivec2(i))*K,b=a+K;uvec4 n=(uvec4(a.x,b.x,a.x,b.x)^uvec4(a.yy,b.yy))*K.x;n^=n>>15;vec4 v=vec4(n)*(1./4294967295.);vec2 u=mix(v.xz,v.yw,f.x);return mix(u.x,u.y,f.y);}   // the four corners in one go: the same numbers as four times wh
vec2 wetter(vec3 o,float t){float h=dot(o,WEHT),q=dot(o,QUER),lage=smoothstep(.22,.78,wr(vec2(t*.021-h*.0021,q*.0017+11.))),b=wr(vec2(h*.024-t*.165,q*.016+t*.013))*.60+wr(vec2(h*.057-t*.36+5.,q*.041-t*.031))*.40;
  return vec2(.09+.12*lage+(.22+lage)*smoothstep(.36,.82,b),2.*wr(vec2(t*.047-h*.004,q*.006+31.))-1.);}
// Everybody's own clock: it hurries and dawdles, so nothing that turns or swings keeps a beat.  e = a number of its own
float eig(float t,float e){return t+4.*wr(vec2(t*.083,e*41.));}
// The clock of a stretch of land, for lights that wander over it
float eigo(float t,vec3 p){return t+5.*wr(vec2(t*.07,dot(p,vec3(.013,.017,-.011))));}
// Breakers: when the next one comes, how high it stands, how far it runs up.  The sand asks too, for it is wet as far as the last one came.
float wphase(vec3 p,float t){return t*1.25+4.2*wr(vec2(t*.10,dot(p,QUER)*.006))+1.9*sin(dot(p,vec3(.047,.039,.055)))+.8*sin(dot(p,vec3(-.13,.11,.09)));}
float wog(vec3 p,float n){float h=wr(vec2(dot(p,vec3(.044,-.020,.036))+n*17.3,dot(p,vec3(-.018,.052,.027))+n*7.7)),s=wr(vec2(n*.29,dot(p,QUER)*.004+19.));return min((.24+2.3*h*h)*(.42+1.35*s),2.5);}
// how far the last one runs up the sand: fast up, slowly back
float auflauf(vec3 p,float t){float q=wphase(p,t)/6.2831853-.25,f=fract(q);float n=floor(q)+1.,l=wr(vec2(dot(p,WEHT)*.23+n*5.3,dot(p,QUER)*.23-n*3.1));return(.05+.21*wog(p,n))*(.40+1.15*l)*smoothstep(0.,.24,f)*smoothstep(1.,.28,f)-.06;}
`
export const DUENUNG=`
float gruppe(vec3 p,vec3 d,float k,float t){return(.15+1.7*wr(vec2((dot(p,d)-.5*sqrt(9.8/k)*t)*k*.16+k*97.,dot(p,cross(d,vec3(.36,.48,.80)))*k*.07+t*.012)))*(.6+.8*wr(vec2(t*.013,77.)));}`
// Light that waves throw on everything under water reaches down this far
export const TAUCHT=`
float taucht(float alt){return smoothstep(.0,-.5,alt)*exp(alt*.055);}`
// From the light of the scene to the screen: exposure, the film curve of the lab (ACES, as Babylon has it), contrast 1.06, and by night its
// colour curves (hue 222, density 72, saturation -22, highlights 30, shadows -18).
// The materials of the game are drawn without any of it, so this belongs to the planet alone.
export const TON_BILD=`
vec3 kTon(vec3 c){c*=kA.w;c=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);
  c=clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.);c=pow(c,vec3(1./2.2));c=mix(c,c*c*(3.-2.*c),.06);
  float n=kB.w,l=dot(c,vec3(.2126,.7152,.0722));return clamp(mix(c,mix(vec3(l),c*vec3(.7408,.8186,1.)*(1.+.045*clamp(l*3.-1.5,0.,1.)-.0162*clamp(1.5-l*3.,0.,1.)),.78),n),0.,1.);}   // by the light of the sister the eye sees few colours
`
const WORTE=[[/\bvPositionW\b/g,'vWahr'],[/\bvNormalW\b/g,'(kD*vNormalW)'],[/\bvEyePosition\b/g,'kAuge'],[/\bvFogColor\b/g,'kNebel.rgb'],[/\blight0\.vLightData\.xyz\b/g,'(kD*light0.vLightData.xyz)'],[/\bworldPos\b/g,'kPos'],[/\bfinalWorld\b/g,'kEigen']]
const wahr=code=>code&&WORTE.reduce((c,[w,n])=>c.replace(w,n),code)
const uebersetzt=new WeakMap()
function uebersetze(code){
  const v=Object.fromEntries(Object.entries(code.vertex??{}).map(([k,c])=>[k,wahr(c)])),f=Object.fromEntries(Object.entries(code.fragment).map(([k,c])=>[k,wahr(c)]))
  v.CUSTOM_VERTEX_DEFINITIONS='varying vec3 vWahr;'+(v.CUSTOM_VERTEX_DEFINITIONS??'')
  // Animals move below nodes of their own and have bones, so their true place comes back from the scene; kC.w = scale of the map.
  v.CUSTOM_VERTEX_UPDATE_WORLDPOS=`
#if defined(HAUT)||defined(FELL)
vWahr=kAuge.xyz+mat3(kA.xyz,kB.xyz,kC.xyz)*((worldPos.xyz-vEyePosition.xyz)*kC.w);vPositionW=worldPos.xyz;
#else
#ifdef INSTANCES
mat4 kEigen=mat4(world0,world1,world2,world3);
#else
mat4 kEigen=mat4(1.);
#endif
vec4 kPos=kEigen*vec4(positionUpdated,1.);
${v.CUSTOM_VERTEX_UPDATE_WORLDPOS??''}
vWahr=kPos.xyz;worldPos=world*kPos;vPositionW=worldPos.xyz;
#endif`
  f.CUSTOM_FRAGMENT_DEFINITIONS='varying vec3 vWahr;\n#define kD mat3(kA.xyz,kB.xyz,kC.xyz)\n'+TON_BILD+(f.CUSTOM_FRAGMENT_DEFINITIONS??'')
  if(f.CUSTOM_FRAGMENT_BEFORE_LIGHTS)f.CUSTOM_FRAGMENT_BEFORE_LIGHTS=`normalW=kD*normalW;${f.CUSTOM_FRAGMENT_BEFORE_LIGHTS}\nnormalW=normalW*kD;`
  f.CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR=(f.CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR??'')+'\nfinalColor.rgb=kTon(finalColor.rgb);'
  f['!mix\\(vFogColor,']='mix(kNebel.rgb,'
  return{vertex:v,fragment:f}
}
export class Plugin extends MaterialPluginBase{
  constructor(mat,name,uniforms,textures,code,attributes=[]){
    super(mat,name,200,{[name.toUpperCase()]:false},false)
    this.u=uniforms;this.t=textures;this.a=attributes;this.code=uebersetzt.get(code)??uebersetze(code);uebersetzt.set(code,this.code)
    mat.imageProcessingConfiguration=AUS                       // the last step is kTon above
    this._pluginManager._addPlugin(this)                       // only now: the manager reads the fields above
    this._enable(true)
  }
  getClassName(){return this.name}
  isReadyForSubMesh(){return Object.values(this.t).every(t=>t.isReady())}
  prepareDefines(d){d[this.name.toUpperCase()]=true}
  getSamplers(s){s.push(...Object.keys(this.t))}
  getAttributes(a){a.push(...this.a)}
  getUniforms(){return{ubo:[...Object.keys(BILD),...Object.keys(this.u)].map(name=>({name,size:4,type:'vec4'}))}}
  bindForSubMesh(ubo){
    for(const[k,v]of Object.entries(BILD))ubo.updateFloat4(k,...v)
    for(const[k,v]of Object.entries(this.u))ubo.updateFloat4(k,...v)
    for(const[k,t]of Object.entries(this.t))ubo.setTexture(k,t)
  }
  getCustomCode(type){return this.code[type]??null}
}
