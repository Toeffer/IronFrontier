// Both worlds from outside, or from any point between them: one picture per pixel, no meshes.  Coordinates: middle of planet 1, turning with the pair.
import {Engine,Scene,Vector3,Vector2,Color4,FreeCamera,Quaternion,Matrix,Effect,ShaderMaterial,MeshBuilder,Constants,RawTexture2DArray,Texture} from '@babylonjs/core'
import {NOISE} from './shader.js'
import {KOERPER,SYSTEM,ABSTAND,TAG,planet,anker,partner,sonne,sonnenwinkel,mond,MATRIX,wohin} from './system.js'
import {STERNRAUM} from './sterne.js'
import {fernbilder} from './fern.js'
const V=a=>new Vector3(...a),RAD=Math.PI/180
// From outside the knots of stars would pass for a second sun: here they are only a glow, the threads are fainter and fade before they meet, and the small stars are round
const STERNE=STERNRAUM.replace('exp(-w1*11.)*.10','exp(-w1*7.)*.045').replace('exp(-w2*11.)*.10','exp(-w2*7.)*.045').replace('vec3 c=band*riss*','vec3 c=band*riss*smoothstep(.10,1.1,min(w1,w2))*').replace('exp(-w1*48.)*.9','exp(-w1*20.)*.015').replace('exp(-w2*48.)*.9','exp(-w2*20.)*.015').replace('u+1.4*(n-.5)))*.21','u+1.4*(n-.5)))*.12').replace('pow(h31(floor(s*420.)),240.)','pow(h31(floor(s*420.)),240.)*smoothstep(.60,.10,length(fract(s*420.)-.5))*1.6')
Effect.ShadersStore.doppelVertexShader='precision highp float;attribute vec3 position;uniform mat4 viewProjection;uniform vec3 eye;varying vec3 vD;void main(){vD=position;vec4 q=viewProjection*vec4(eye+position*10.,1.);gl_Position=vec4(q.xy,q.w*.5,q.w);}'
Effect.ShadersStore.doppelFragmentShader=`precision highp float;precision highp sampler2DArray;varying vec3 vD;uniform vec3 uAuge,uSonne,uMond,uC2;uniform vec4 uZahl;uniform mat3 uM2;uniform mat4 uStern;uniform vec2 uR;
${NOISE}${KOERPER}${STERNE}
void main(){vec3 d=normalize(vD),o=uAuge;float t=uZahl.x,grau=uZahl.y;mat3 E=mat3(1.);
  vec3 c=sternraum((uStern*vec4(d,0.)).xyz,1.);float mu=dot(d,uSonne),w=acos(clamp(mu,-1.,1.));
  c+=vec3(1.,.95,.86)*(smoothstep(.0262,.0236,w)*30.+.55*exp(-w*34.)+.09*exp(-w*7.));
  float mr=${(SYSTEM.mond.radius_grad*RAD).toFixed(5)},mw=dot(d,uMond);if(mw>cos(mr)){vec3 q=d-uMond*mw,n=normalize(q/mr-uMond*sqrt(max(1.-dot(q,q)/(mr*mr),0.)));c=vec3(.62,.58,.52)*(.6+.6*fbm3(n*4.))*max(dot(n,uSonne),0.);}
  bool nah=length(o)-uR.x<length(o-uC2)-uR.y;                          // the nearer ball is laid over the further one
  vec4 A=koerper(o,d,vec3(0.),uR.x,E,1.,uSonne,uC2,uR.y,t,grau),B=koerper(o,d,uC2,uR.y,uM2,2.,uSonne,vec3(0.),uR.x,t,grau);
  if(nah){c=c*(1.-B.a)+B.rgb;c=c*(1.-A.a)+A.rgb;}else{c=c*(1.-A.a)+A.rgb;c=c*(1.-B.a)+B.rgb;}
  if(uZahl.z>.5){vec3 z=normalize(uC2),n=cross(d,z);float l=length(n),s=dot(cross(o,z),n/max(l,1e-5));vec3 e=cross(z,n/max(l,1e-5));float ab=abs(dot(o,n/max(l,1e-5))),td=-dot(o,e)/dot(d,e),h=dot(o+d*td,z);if(td>0.&&h>uR.x&&h<length(uC2)-uR.y)c=mix(c,vec3(1.,.8,.2),smoothstep(1.5,.5,ab/max(td*uZahl.w,.01)));}
  c*=1.35;c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);gl_FragColor=vec4(pow(c,vec3(1./2.2)),1.);}`
export const leer=(s,n=1)=>new RawTexture2DArray(new Uint8Array(4*n),1,1,n,Constants.TEXTUREFORMAT_RGBA,s,false,false,Texture.BILINEAR_SAMPLINGMODE)
export class Aussen{
  constructor(engine){
    this.engine=engine;const s=this.scene=new Scene(engine);s.useRightHandedSystem=true;s.clearColor=new Color4(0,0,0,1);const cam=this.cam=new FreeCamera('Auge',Vector3.Zero(),s);cam.inputs.clear();cam.minZ=.1;cam.maxZ=100;cam.rotationQuaternion=new Quaternion()
    const m=this.mat=new ShaderMaterial('doppel',s,'doppel',{attributes:['position'],uniforms:['viewProjection','eye','uAuge','uSonne','uMond','uC2','uZahl','uM2','uStern','uR','uAnker'],samplers:['tFern1','tFern2']});m.backFaceCulling=false;m.disableDepthWrite=true
    const b=MeshBuilder.CreateBox('Raum',{size:2},s);b.material=m;b.alwaysSelectAsActiveMesh=true;m.setVector3('eye',Vector3.Zero());m.setVector3('uC2',V(partner(1)));m.setVector2('uR',new Vector2(planet(1).radius,planet(2).radius));m.setMatrix3x3('uM2',new Float32Array(MATRIX(1,2).flat()));m.setArray3('uAnker',[...anker(1),...anker(2)])
    for(const k of['tFern1','tFern2'])m.setTexture(k,leer(s,12));this.fov=45;this.grau=0;this.lift=0}
  async load(){const[a,b]=await Promise.all([1,2].map(i=>fernbilder(this.scene,i)));this.mat.setTexture('tFern1',a);this.mat.setTexture('tFern2',b);await this.mat.forceCompilationAsync(this.scene.meshes[0]);return this}
  auf(von,nach,oben=[0,1,0]){const f=V(nach).subtract(V(von)).normalize(),r=Vector3.Cross(f,V(oben)).normalize(),u=Vector3.Cross(r,f),b=f.scale(-1);this.ort=von;Quaternion.FromRotationMatrixToRef(Matrix.FromValues(r.x,r.y,r.z,0,u.x,u.y,u.z,0,b.x,b.y,b.z,0,0,0,0,1),this.cam.rotationQuaternion)}
  lage(){const a=v=>[v.x,v.y,v.z];return{ort:this.ort,blick:a(this.cam.getDirection(new Vector3(0,0,-1))),oben:a(this.cam.getDirection(new Vector3(0,1,0)))}}
  zeichne(zeit){const m=this.mat,phi=sonnenwinkel(zeit,1),c=Math.cos(phi),q=Math.sin(phi);m.setVector3('uAuge',V(this.ort));m.setVector3('uSonne',V(sonne(phi)));m.setVector3('uMond',V(mond(zeit,1)));m.setVector4('uZahl',{x:zeit,y:this.grau,z:this.lift,w:2*Math.tan(this.fov*RAD/2)/this.engine.getRenderHeight()});m.setMatrix('uStern',Matrix.FromArray([c,0,-q,0,0,1,0,0,q,0,c,0,0,0,0,1]));this.cam.fov=this.fov*RAD;this.scene.render()}
  // A picture: system = 'aussen' (from: longitude and height angle about the middle of both, distance) or 'anker1' / 'anker2' (looking up at the other one)
  bild(s){const zeit=(s.anteil??0)*TAG,z=V(partner(1)).normalize(),m=z.scale(ABSTAND*.5);this.fov=s.fov??45;this.grau=s.grau??0;this.lift=s.lift??0
    if(s.system==='aussen'){const a=(s.von?.[0]??90)*RAD+planet(1).anker.laenge*RAD+(s.sterne?sonnenwinkel(zeit,1)-sonnenwinkel(0,1):0),e=(s.von?.[1]??25)*RAD,l=s.von?.[2]??15000;this.auf([m.x+Math.sin(a)*Math.cos(e)*l,m.y+Math.sin(e)*l,m.z+Math.cos(a)*Math.cos(e)*l],m.asArray())}
    else{const id=s.system==='anker2'?2:1,u=id===1?z:z.scale(-1),fuss=(id===1?Vector3.Zero():V(partner(1))).add(u.scale(planet(id).radius+2)),e=Vector3.Cross(new Vector3(0,1,0),u).normalize(),n=Vector3.Cross(u,e),k=(s.kurs??0)*RAD,h=(s.nick??55)*RAD,f=n.scale(Math.cos(k)).add(e.scale(Math.sin(k)));this.auf(fuss.asArray(),fuss.add(f.scale(Math.cos(h))).add(u.scale(Math.sin(h))).asArray(),u.asArray())}
    this.zeichne(zeit)}
}
// The page ?system: both worlds go round each other, the stars stand still.  Drag to look around, wheel for the distance.
export async function start(canvas){
  const engine=new Engine(canvas,true,{alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:true}),A=await new Aussen(engine).load()
  for(const n of document.querySelectorAll('#hilfe,#ort'))n.hidden=true
  const say=document.querySelector('#stand'),q=new URLSearchParams(location.search);say.hidden=true
  window.leben={A,shot:async s=>{liste.hidden=true;engine.stopRenderLoop();engine.resize();A.bild(s);await new Promise(requestAnimationFrame);A.bild(s)}}
  if(q.has('fest'))return
  const v={a:70,e:18,l:14000,zeit:0,lauf:1},liste=document.querySelector('#reise'),knopf=(t,f)=>{const b=document.createElement('button');b.textContent=t;b.onclick=f;liste.append(b);return b};liste.hidden=false
  for(const i of[1,2])knopf(`Zum ${planet(i).name}en`,()=>location.href='?planet='+i);const halt=knopf('Anhalten',()=>{v.lauf=1-v.lauf;halt.textContent=v.lauf?'Anhalten':'Weiter'})
  canvas.addEventListener('pointerdown',e=>canvas.setPointerCapture(e.pointerId));canvas.addEventListener('pointermove',e=>{if(e.buttons&1){v.a-=e.movementX*.2;v.e=Math.max(-85,Math.min(85,v.e+e.movementY*.2))}})
  canvas.addEventListener('wheel',e=>{e.preventDefault();v.l=Math.max(4800,Math.min(40000,v.l*Math.exp(e.deltaY*.001)))},{passive:false});addEventListener('resize',()=>engine.resize())
  let last=performance.now();engine.runRenderLoop(()=>{const n=performance.now();v.zeit+=v.lauf*Math.min(.1,(n-last)/1000)*TAG/60;last=n;A.bild({system:'aussen',von:[v.a,v.e,v.l],anteil:v.zeit/TAG,sterne:1})})
}
