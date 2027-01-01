// Sky of the planet: air by single scattering around the real sphere, clouds, the sister planet, moon, stars.
// Taken over from the design lab (designpilot/leben/welt/himmel.js, D-114). All sums are in the true space of the planet;
// only the last step of the vertex shader turns a direction into the scene. Nothing of it is seen from far above.
import { Vector3, Matrix } from '@babylonjs/core/Maths/math.vector'
import { Color4 } from '@babylonjs/core/Maths/math.color'
import { SphericalPolynomial } from '@babylonjs/core/Maths/sphericalPolynomial'
import { Effect } from '@babylonjs/core/Materials/effect'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { RawTexture3D } from '@babylonjs/core/Materials/Textures/rawTexture3D'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import '@babylonjs/core/Materials/Textures/baseTexture.polynomial'
import { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture'
import { ReflectionProbe } from '@babylonjs/core/Probes/reflectionProbe'
import { Constants } from '@babylonjs/core/Engines/constants'
import {smooth,hash,TAU} from './mathe.js'
import {NOISE,TON_BILD,BILD} from './kern.js'
import {ID,ANDERER,RADIUS,KOERPER,planet,anker,partner,sicht,bedeckt,phase,mond,sonne,MATRIX} from './system.js'
import {STERNRAUM} from './sterne.js'
import {fernbilder} from './fern.js'

// Optical depths are lifted because the horizon of a small planet is short.
const LUFT=[.056,.138,.330],DUNST=.050,HOCH=74,DECK=74*5.2
const SUN=[21,20,18.6]
const AIR=`
const vec3 ANKER=vec3(${anker(ID).map(x=>x.toFixed(6)).join(',')});
const vec3 BR=vec3(${LUFT.map(x=>(x/HOCH).toFixed(7)).join(',')});const float BM=${(DUNST/26).toFixed(7)},HR=${HOCH.toFixed(1)},HM=26.;
vec2 kugel(vec3 o,vec3 d,float r){float b=dot(o,d),c=dot(o,o)-r*r,h=b*b-c;if(h<0.)return vec2(1.,-1.);h=sqrt(h);return vec2(-b-h,-b+h);}
vec2 dichte(vec3 p){float h=max(length(p)-R,0.);return vec2(exp(-h/HR),exp(-h/HM));}
vec2 weg(vec3 p,vec3 s){float r=length(p),mu=dot(p,s)/r,h=max(r-R,0.);vec2 H=vec2(HR,HM),x=r/H;
  vec2 c=sqrt(1.5708*x);if(mu>=0.)return H*exp(-h/H)*c/((c-1.)*mu+1.);
  float t=r*sqrt(max(1.-mu*mu,0.));float unten=smoothstep(R-30.,R+2.,t);vec2 x0=t/H,c0=sqrt(1.5708*x0);
  return H*(2.*c0*exp(-(max(t,R-20.)-R)/H)-exp(-h/H)*c/((c-1.)*-mu+1.))+(1.-unten)*40000.;}
// The dip of the horizon is huge on a small planet; without this the sun would light the high air all night.
float tagt(vec3 p,vec3 s){return smoothstep(-.34,-.04,dot(p,s)/length(p));}
vec4 luft(vec3 o,vec3 d,vec3 s,float t1,out vec3 T){
  vec2 k=kugel(o,d,R+${DECK.toFixed(1)});T=vec3(1.);if(k.y<0.)return vec4(0.);
  float a=max(k.x,0.),b=min(k.y,t1);if(b<=a)return vec4(0.);
  vec3 L=vec3(0.),A=vec3(0.);vec2 od=vec2(0.);float mu=dot(d,s);
  float pr=.0597*(1.+mu*mu),pm=.1194*(1.-.5776)*(1.+mu*mu)/pow(1.+.5776-1.52*mu,1.5)/(2.5776)*1.6;
  const int n=12;float alt=a;
  for(int i=0;i<n;i++){float q=float(i+1)/float(n);float z=a+(b-a)*q*q,dt=z-alt;vec3 p=o+d*(alt+dt*.5);alt=z;
    vec2 r=dichte(p)*dt;od+=r*.5;vec2 w=weg(p,s);float hell=tagt(p,s);vec3 Tp=hell*exp(-(BR*(od.x+w.x)+BM*1.1*(od.y+w.y)));
    vec3 Ta=hell*exp(-(BR*od.x+BM*1.1*od.y));
    L+=Tp*(BR*r.x*pr+BM*r.y*pm);A+=Ta*(BR*r.x+BM*r.y)*exp(-BR*w.x*.35)*.030;od+=r*.5;}
  L*=1.-.975*uFinst;A*=1.-.90*uFinst;A+=uFinst*(1.-exp(-od.x*.003))*vec3(.0030,.0013,.0046)*(.45+1.6*pow(max(mu,0.),5.));
  T=exp(-(BR*od.x+BM*1.1*od.y));return vec4((L+A)*vec3(${SUN.join(',')}),1.);}`
const CLOUD=`
uniform highp sampler3D tWolke;
const float W0=228.,W1=360.;
// Heaps of water: flat below where the damp air condenses, domes above, and wide clear lanes between them
float gFein=1.,gDecke,gFrei=0.;   // gFrei: the clouds are thinner where the sister stands behind them, she is what this sky is about
float wolke(vec3 p,bool fein){float r=length(p)-R,h=(r-W0)/(W1-W0);if(h<0.||h>1.)return 0.;float w=uZeit*.0011,c=cos(w),s=sin(w);vec3 q=vec3(p.x*c-p.z*s,p.y,p.x*s+p.z*c);
  if(fein){vec3 u=q/R;gDecke=texture(tWolke,u*1.13+.2).g*.50+texture(tWolke,u*3.7+.6).g*.50-gFrei;}
  float au=dot(p,ANKER)/length(p);gDecke-=.55*smoothstep(${(Math.cos(330/RADIUS)).toFixed(5)},${(Math.cos(150/RADIUS)).toFixed(5)},au);gDecke+=.10*smoothstep(${(Math.cos(620/RADIUS)).toFixed(5)},${(Math.cos(430/RADIUS)).toFixed(5)},au)*(1.-smoothstep(${(Math.cos(430/RADIUS)).toFixed(5)},${(Math.cos(330/RADIUS)).toFixed(5)},au));   // right under the sister the air rises: the clouds stand in a ring around the open place
  float ss=smoothstep(.41,.70,gDecke)*min(uWolken,1.6),hoch=.16+.84*ss,pr=smoothstep(0.,.07,h)*(1.-smoothstep(hoch*.45,hoch,h));if(ss*pr<=.02)return 0.;
  float n=texture(tWolke,q*.0041).r*.58+texture(tWolke,q*.0105+.4).r*.42;float d=n-1.+.92*ss*pr+.12*ss;if(d<=-.12)return 0.;
  if(fein)d-=(1.-mix(.5,texture(tWolke,q*.034+vec3(0.,uZeit*.0009,0.)).r*.65+texture(tWolke,q*.083).r*.35,gFein))*.30*(1.-.6*clamp(d*2.,0.,1.));return clamp(d*4.6,0.,1.);}
float streu(vec2 p){vec2 i=mod(floor(p),3.);return(mod(i.x+i.y,3.)*3.+mod(i.x+2.*i.y,3.)+fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453))/9.;}   // nine offsets in a square of 3 x 3: the filter that lays the small picture over the large one takes in each of them once, so no pattern is left
// rgb = light, a = what is left of the view behind
vec4 wolken(vec3 o,vec3 d,vec3 s,float t1,vec3 himmel){
  vec2 a=kugel(o,d,R+W1),i=kugel(o,d,R+W0);if(a.y<0.)return vec4(0.,0.,0.,1.);float ro=length(o)-R;float t0,te;
  if(ro<W0){t0=i.y;te=a.y;}else if(ro<W1){t0=0.;te=i.x>0.?i.x:a.y;}else{if(a.x<0.)return vec4(0.,0.,0.,1.);t0=a.x;te=i.x>0.&&i.y>i.x?i.x:a.y;}
  te=min(te,t1);if(te<=t0)return vec4(0.,0.,0.,1.);te=min(te,t0+900.);
  float S0=tagt(o+d*t0,s)*(1.-.95*uFinst);int n=S0>.02?46:30;float dt=(te-t0)/float(n),t=t0+dt*streu(gl_FragCoord.xy),T=1.;gFein=smoothstep(17.,6.,dt);vec3 L=vec3(0.);float mu=dot(d,s);
  gFrei=.16*smoothstep(cos(uRingR*1.7),cos(uRingR*.8),dot(d,uRing));float hg=mix(.55,1.,.5+.5*mu)+1.6*pow(max(mu,0.),12.);float mitte=0.,sw=0.;
  for(int k=0;k<n&&T>.03;k++,t+=dt){vec3 p=o+d*t;float w=wolke(p,true);if(w<=0.)continue;
    float h=(length(p)-R-W0)/(W1-W0);vec2 ws=weg(p,s);vec3 S=vec3(${SUN.join(',')})*.085*(1.-.95*uFinst)*tagt(p,s)*exp(-(BR*ws.x+BM*ws.y));
    float l=0.;if(S.x+S.y+S.z>.004)for(int j=1;j<4;j++)l+=wolke(p+s*float(j*j)*6.5,false)*float(2*j-1)*6.5;   // no sun, no shadow
    vec3 li=S*hg*(exp(-l*.085)+.46*exp(-l*.02))*(1.-.55*exp(-w*dt*.12))+himmel*(.44+.66*h)*mix(vec3(1.),vec3(1.22,1.04,.90),1.-uNacht)*(1.30-.60*w)*(1.-.42*uNacht)*mix(vec3(1.),vec3(.30,.27,.17),uNacht*(1.-smoothstep(.0,.07,uSchein.x)))+uSchein*(uNacht>.05?mix(1.,.20+3.1*exp(-(wolke(p+uRing*9.,false)*9.+wolke(p+uRing*30.,false)*24.)*.07)*(1.-.45*exp(-w*2.5)),uNacht):1.)*(.35+.65*h);li*=mix(vec3(.74,.77,.85),vec3(1.16,1.10,1.03),clamp(exp(-l*.05)*.8+.3*h,0.,1.));
    float e=exp(-w*dt*.075);L+=T*(1.-e)*li;mitte+=t*T*(1.-e);sw+=T*(1.-e);T*=e;}
  if(sw<.001)return vec4(0.,0.,0.,1.);T=max((T-.05)/.95,0.);mitte/=sw;vec3 Tl;vec4 il=luft(o,d,s,mitte,Tl);return vec4(L*Tl+il.rgb*(1.-T)+(1.-Tl)*uHimmel*.55*uNacht*mix(.45,1.,smoothstep(.0,.07,uSchein.x))*(1.-T),T);}`
const KOPF=`precision highp float;precision highp sampler3D;varying vec3 vD;const float R=${RADIUS}.;uniform vec3 eye,uSonne,uHimmel,uDunst,uRing,uSchein;uniform float uZeit,uWolken,uNacht,uFinst,uRingR;${NOISE}${AIR}${CLOUD}`
// a direction of the true space, put around the camera of the scene: uKam = its place, kA, kB, kC = the axes of the eye
const ORTE='uniform mat4 viewProjection;uniform vec3 uKam;uniform vec4 kA,kB,kC;vec4 ort(vec3 d){return viewProjection*vec4(uKam+200.*vec3(dot(d,kA.xyz),dot(d,kB.xyz),dot(d,kC.xyz)),1.);}'
const VERTEX='precision highp float;attribute vec3 position;varying vec3 vD;'+ORTE+'void main(){vD=position;vec4 q=ort(position);gl_Position=vec4(q.xy,q.w*.9999995,q.w);}'
Effect.ShadersStore.himmelVertexShader=VERTEX
Effect.ShadersStore.himmelFragmentShader=`${KOPF}
void main(){vec3 d=normalize(vD),o=eye;float alt=length(o)-R;vec2 g=kugel(o,d,R-2.);float trifft=step(0.,g.x)*step(g.x,g.y);
  if(trifft>.5&&alt<150.){gl_FragColor=vec4(uDunst,1.);return;}   // below the horizon land or sea covers everything
  vec3 T;vec4 l=luft(o,d,uSonne,trifft>.5?g.x:1e6,T);float mu0=dot(normalize(o),uSonne),dw=exp(-sq((mu0-.03)/(mu0>.03?.25:.15)))*(1.-uFinst)*(1.-smoothstep(150.,600.,alt));vec3 c=l.rgb*mix(vec3(1.),vec3(1.24,.60,.96),dw*.80);float a=dot(T,vec3(.25,.45,.30));
  float mu=dot(d,uSonne),rw=acos(clamp(dot(d,uRing),-1.,1.)),frei=smoothstep(uRingR-.0005,uRingR+.0015,rw);c+=vec3(${SUN.join(',')})*T*(smoothstep(.99955,.99985,mu)*3.*frei+.02*pow(max(mu,0.),900.)*(1.-uFinst));
  if(uFinst>.01){c*=1.-.93*uFinst*(1.-frei);float r=max(rw-uRingR,0.);c+=T*uFinst*frei*vec3(3.4,1.5,2.2)*(exp(-r*160.)+.16*exp(-r*22.))*(.12+pow(max(mu,0.),40.));}
  {float in_=1.-smoothstep(uRingR-.004,uRingR,rw),tg=(1.-uNacht)*(1.-smoothstep(150.,600.,alt));c*=1.-.58*(1.-dw*.6)*in_*tg*(1.-uFinst);c*=1.-.80*smoothstep(.82,.985,mu)*in_*tg*(1.-uFinst);a=mix(a,min(1.,a*1.6),in_*tg);}   // by day the other world is a body in the sky, not a veil on it
  vec4 w=alt<W1+40.||trifft<.5?wolken(o,d,uSonne,1e6,uHimmel):vec4(0.,0.,0.,1.);   // from far away no ring of clouds stands off the limb
  c=c*w.a+w.rgb;a*=w.a;
  c*=mix(vec3(1.),vec3(1.02,.93,.84),(1.-uFinst)*pow(max(mu,0.),5.)*(1.-dw));{float gl=dot(c,vec3(.35,.45,.20)),ho=max(dot(d,normalize(o)),0.),so=smoothstep(-.35,.95,mu)*exp(-ho*1.9);c=mix(c,gl*mix(mix(vec3(.86,.56,1.10),vec3(.46,.62,1.12),smoothstep(.05,.60,ho)),vec3(1.95,.70,.30),so),.80*dw)*(1.-dw*mix(.52,.16,so));}   // the day ends in two halves: copper where the sun goes, indigo behind one's back
  {float m=max(max(c.r,max(c.g,c.b)),1e-4),u=max(m-.55,0.);c=pow(c/m,vec3(1.+.75*smoothstep(.35,2.2,m)))*(m-u+.48*(1.-exp(-u/.8))+.02*u);}   // around the low sun the sky keeps its colour, it does not burn out to white
  c*=1.-.76*smoothstep(300.,1300.,alt);float up=dot(d,normalize(o)),tal=-sqrt(max(alt,0.)*2./R);float rand=smoothstep(tal+.085,tal-.01,up)*(1.-smoothstep(120.,300.,alt));
  {vec3 g=uDunst*exp(-max(up-tal,0.)*3.6)*.92,L=vec3(.33);float q=smoothstep(1.05,.25,dot(c,L)/max(dot(g,L),1e-4))*(1.-smoothstep(120.,300.,alt));c=mix(c,g,q);a*=1.-.7*q;}   // the shadow of the planet rises behind the haze, it leaves no black gap above the horizon
  c=mix(c,uDunst,rand);a*=1.-rand;gl_FragColor=vec4(c,1.-a*(1.-trifft));}`
// The sky is drawn at half size and laid over the picture softly: every step of the clouds starts at a random depth, and nine neighbours together hold all depths, so no grain is left
Effect.ShadersStore.himmelsbildVertexShader=VERTEX
Effect.ShadersStore.himmelsbildFragmentShader=`precision highp float;uniform sampler2D tBild,tRaum;uniform vec4 kA,kB;uniform vec2 uBild;${TON_BILD}
void main(){vec2 k=1./vec2(textureSize(tBild,0)),u=gl_FragCoord.xy*uBild;vec4 c=vec4(0.);for(int j=-2;j<3;j++)for(int i=-2;i<3;i++)c+=float((3-abs(i))*(3-abs(j)))*texture2D(tBild,u+vec2(float(i),float(j))*k);c/=81.;
  gl_FragColor=vec4(kTon(c.rgb+texture2D(tRaum,u).rgb*(1.-c.a)),1.);}`
// Beyond the air: two knots of stars and the threads between them, ringed planet, two moons.
Effect.ShadersStore.weltraumVertexShader=VERTEX
Effect.ShadersStore.weltraumFragmentShader=`precision highp float;precision highp sampler2DArray;varying vec3 vD;uniform vec3 eye,uSonne,uMondA,uC;uniform mat3 uPM;uniform mat4 uStern;uniform float uZeit,uNacht;${NOISE}${STERNRAUM}${KOERPER.replace('uniform highp sampler2DArray tFern1,tFern2;uniform vec3 uAnker[2];','uniform highp sampler2DArray tFern;uniform vec3 uAnker[2];').replaceAll('tFern1','tFern').replaceAll('tFern2','tFern')}
void main(){vec3 d=normalize(vD);float S=mix(3.1,4.6,uNacht);vec4 B=koerper(eye,d,uC,${planet(ANDERER).radius}.,uPM,${ANDERER}.,uSonne,vec3(0.),${RADIUS}.,uZeit,0.);
  vec3 c=vec3(0.);if(B.a<.999){c=uNacht>.01?sternraum((uStern*vec4(d,0.)).xyz,uNacht):vec3(0.);
    float mr=.030,mw=dot(d,uMondA);if(mw>cos(mr)){vec3 q=d-uMondA*mw,n=normalize(q/mr-uMondA*sqrt(max(1.-dot(q,q)/(mr*mr),0.)));c=mix(c,vec3(.80,.78,.74)*(clamp(dot(n,uSonne)*1.3,0.,1.)*(.55+.75*fbm3(n*5.))+.004)*S,smoothstep(mr,mr*.96,length(q)));}}
  gl_FragColor=vec4(c*(1.-B.a)+B.rgb*S,1.);}`
Effect.ShadersStore.sterneVertexShader=`precision highp float;attribute vec3 position;attribute vec2 uv;attribute vec4 color;${ORTE}uniform mat4 uStern;uniform vec3 uRing;uniform float uRingR;uniform vec2 uPx;uniform float uZeit,uNacht;varying vec2 vU;varying vec4 vC;
void main(){vec3 d=(uStern*vec4(position,0.)).xyz;vec4 q=ort(d);float s=color.a;q.xy+=(uv*2.-1.)*uPx*s*q.w;gl_Position=vec4(q.xy,q.w*.9999999,q.w);vU=uv*2.-1.;
  vC=vec4(color.rgb*smoothstep(.45,.95,uNacht)*(.75+.25*sin(uZeit*(2.+3.*fract(position.x*91.))+position.y*400.))*smoothstep(uRingR,uRingR+.003,acos(clamp(dot(normalize(d),uRing),-1.,1.))),1.);}`
Effect.ShadersStore.sterneFragmentShader='precision highp float;varying vec2 vU;varying vec4 vC;void main(){float r=dot(vU,vU);gl_FragColor=vec4(vC.rgb*(exp(-r*7.)*1.6+exp(-r*2.2)*.25)*step(r,1.),1.);}'
export class Himmel{
  // stell puts a mesh into the layer of the planet
  constructor(scene,stell){this.s=scene;this.e=scene.getEngine();this.stell=stell;this.ring=new Vector3(...anker(ID));this.auge=new Vector3()}
  load(wolke){
    const scene=this.s,n=96
    this.vol=new RawTexture3D(new Uint8Array(wolke),n,n,n,Constants.TEXTUREFORMAT_RG,scene,true,false,Texture.TRILINEAR_SAMPLINGMODE);this.vol.wrapU=this.vol.wrapV=this.vol.wrapR=Texture.WRAP_ADDRESSMODE
    return fernbilder(scene).then(fern=>this.baue(fern))}
  baue(fern){
    const scene=this.s,u=['viewProjection','uKam','kA','kB','kC','eye','uSonne','uHimmel','uDunst','uZeit','uWolken','uNacht','uFinst','uRing','uSchein','uRingR','uC','uPM','uAnker','uMondA','uStern','uPx','uBild'],mats=this.mats=[]
    const mat=(name,attributes,samplers,mode,index,mesh)=>{const m=new ShaderMaterial(name,scene,name,{attributes,uniforms:u,samplers:Object.keys(samplers),needAlphaBlending:true});m.backFaceCulling=false;m.disableDepthWrite=true;m.alphaMode=mode;m.alpha=.999
      for(const k in samplers)m.setTexture(k,samplers[k]);mesh.material=m;mesh.alwaysSelectAsActiveMesh=true;mesh.isPickable=false;mesh.alphaIndex=index;mats.push(m);mesh.onBeforeRenderObservable.add(()=>{m.setVector3('uKam',scene.activeCamera.globalPosition);for(const k of['kA','kB','kC'])m.setVector4(k,{x:BILD[k][0],y:BILD[k][1],z:BILD[k][2],w:BILD[k][3]})});return m}
    const dome=n=>CreateBox(n,{size:2},scene)
    const bild=(name,liste,ratio)=>{for(const m of liste)m.layerMask=0x10000000   // seen by the small picture only
      const b=new RenderTargetTexture(name,{ratio},scene,{generateMipMaps:false,type:Constants.TEXTURETYPE_HALF_FLOAT,samplingMode:Texture.BILINEAR_SAMPLINGMODE,generateDepthBuffer:false});b.wrapU=b.wrapV=Texture.CLAMP_ADDRESSMODE;b.renderList=liste;b.clearColor=new Color4(0,0,0,0);b.ignoreCameraViewport=true;scene.customRenderTargets.push(b);return b}
    const raum=dome('Weltraum'),wm=mat('weltraum',['position'],{tFern:fern},Constants.ALPHA_ONEONE,0,raum);this.sterne=this.punkte();mat('sterne',['position','uv','color'],{},Constants.ALPHA_ONEONE,1,this.sterne)
    wm.setMatrix3x3('uPM',new Float32Array(MATRIX(ID,ANDERER).flat()));wm.setVector3('uC',new Vector3(...partner(ID)))
    const dom=dome('Himmel');this.luft=mat('himmel',['position'],{tWolke:this.vol},Constants.ALPHA_DISABLE,3,dom)
    this.bilder=[bild('Weltraumbild',[raum,this.sterne],1),bild('Himmelsbild',[dom],.42)]
    this.flaeche=dome('Himmelsfläche');mat('himmelsbild',['position'],{tBild:this.bilder[1],tRaum:this.bilder[0]},Constants.ALPHA_DISABLE,3,this.flaeche);this.stell(this.flaeche)
    // light of the sky for the materials of the planet
    const probe=this.probe=new ReflectionProbe('Himmelslicht',256,scene,true,true);probe.renderList.push(dom);probe.refreshRate=0;probe.cubeTexture.lodGenerationScale=.8
    probe.cubeTexture.onBeforeRenderObservable.add(()=>this.luft.setFloat('uWolken',.75*this.wolken));probe.cubeTexture.onAfterRenderObservable.add(()=>this.luft.setFloat('uWolken',this.wolken))
  }
  an(ja){this.flaeche.setEnabled(ja);for(const b of this.bilder)b.refreshRate=ja?1:0}
  punkte(){
    const P=[],U=[],C=[],I=[];let k=0
    const add=(d,s,c)=>{for(const[a,b]of[[0,0],[1,0],[1,1],[0,1]]){P.push(d.x,d.y,d.z);U.push(a,b);C.push(...c,s)}I.push(k,k+1,k+2,k,k+2,k+3);k+=4}
    const tone=q=>q<.2?[.62,.74,1.15]:q<.7?[.95,.97,1.05]:q<.9?[1.1,.92,.66]:[1.2,.62,.40]
    for(let i=0;i<3400;i++){const z=hash(i,1)*2-1,a=hash(i,2)*TAU,r=Math.sqrt(1-z*z),m=Math.pow(hash(i,3),7);const v=.35+2.4*m;add(new Vector3(r*Math.cos(a),z,r*Math.sin(a)),1.5+2.6*m,tone(hash(i,4)).map(x=>x*v))}
    return this.mesh('Sterne',P,I,{uv:U,color:C})
  }
  mesh(name,P,I,{uv,color}){const m=new Mesh(name,this.s),d=new VertexData();d.positions=P;d.indices=I;if(uv)d.uvs=uv;d.applyToMesh(m);if(color)m.setVerticesBuffer(new VertexBuffer(this.e,color,'color',false,false,4));return m}
  // cam = eye in the true space, t = seconds of the picture, phi = angle of the sun, o: wolken, nachtton, farbe and anteil of the haze, zeit of the system
  update(cam,t,phi,o){
    const up=cam.normalizeToNew(),s=new Vector3(...sonne(phi)),mu=Vector3.Dot(up,s),alt=cam.length()-RADIUS
    this.auge.copyFrom(cam);this.mu=mu;this.sonne=s;this.nacht=smooth(mu,.02,-.18);this.wolken=o.wolken??1
    const ort=cam.asArray(),SI=sicht(ort),f=this.hier=bedeckt(ort,phi)*smooth(mu,-.22,-.06);this.ring.set(...SI.d);const hoch=Vector3.Dot(up,this.ring),schein=this.schein=phase(phi)**1.3*smooth(hoch,-SI.r*.8,SI.r*.9)*Math.min(1.4,(SI.r/.36)**2),dawn=Math.exp(-Math.pow((mu-.04)/(mu>.04?.27:.17),2))*(1-f),day=smooth(mu,-.12,.35)*(1-.93*f)   // f: how far the sister covers the sun
    // Colours of light and haze follow the height of the sun.
    const L=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k)
    this.himmelLicht=L(L(o.nachtton,[.335,.405,.500],day),[.37,.24,.45],dawn*.75)        // the night is never black: light of the galaxy
    this.dunst=L(L([.098,.105,.270],[.60,.72,.62],day),[.40,.23,.31],dawn*.80)
    if(f>0)this.dunst=L(this.dunst,[.92,.40,.20],.62*smooth(f,.55,1))      // in the shadow of the sister it is still day all round beyond the edge: the horizon glows
    this.boden=L([.070,.075,.095],[.36,.35,.25],day*(1-.9*f))   // the bright meadow throws light up from below
    this.sonnenfarbe=L([1,.43,.26],[1,.93,.84],smooth(mu,-.02,.38));this.staerke=5.0*smooth(mu,-.055,.16)*smooth(mu,-.05,.10)*(1-.985*f);this.nacht=Math.max(this.nacht,.72*f)
    this.scheinlicht=new Vector3(...[.30,.26,.20].map(v=>v*schein*this.nacht*(1-f)))
    this.dunst=L(this.dunst,o.farbe.map(c=>c*(this.dunst[0]+this.dunst[1]+this.dunst[2])/1.6),o.anteil*(1-.65*dawn))
    const c=Math.cos(phi),q=Math.sin(phi),stern=Matrix.FromArray([c,0,q,0,0,1,0,0,-q,0,c,0,0,0,0,1]),back=Matrix.FromArray([c,0,-q,0,0,1,0,0,q,0,c,0,0,0,0,1]),mondA=new Vector3(...mond(o.zeit)),himmel=new Vector3(...this.himmelLicht),dunst=new Vector3(...this.dunst)
    const px=this.e.getRenderHeight(),as=this.e.getRenderWidth()/px,flaeche={x:1/this.e.getRenderWidth(),y:1/px},ecke={x:1.05/px/as*1.6,y:1.05/px*1.6}
    for(const[i,m]of this.mats.entries()){
      m.setVector3('eye',cam);m.setVector3('uSonne',s);m.setVector3('uHimmel',himmel);m.setVector3('uDunst',dunst);m.setFloat('uZeit',t);m.setFloat('uWolken',this.wolken);m.setFloat('uNacht',i?this.nacht:Math.max(this.nacht,smooth(alt,150,600)))
      m.setFloat('uFinst',f);m.setVector3('uRing',this.ring);m.setFloat('uRingR',SI.r);m.setVector3('uSchein',this.scheinlicht);m.setVector3('uMondA',mondA);m.setMatrix('uStern',i?stern:back);m.setVector2('uPx',ecke);m.setVector2('uBild',flaeche)}
    this.sterne.setEnabled(this.nacht>.01)
    // Ambient light as a smooth function of the direction, in the space of the scene: sky above, ground below, a little more towards the sun.
    const S=this.himmelLicht.map((x,i)=>x*[1.42,1.36,1.28][i]),G=this.boden,p=new SphericalPolynomial(),h=[BILD.kA,BILD.kB,BILD.kC].map(a=>a[0]*s.x+a[1]*s.y+a[2]*s.z)
    for(const[k,a]of['x','y','z'].entries()){const b=(S[k]-G[k])/2,e=.16*this.sonnenfarbe[k]*day;p.x[a]=h[0]*e;p.y[a]=b+h[1]*e;p.z[a]=h[2]*e;p.xx[a]=p.yy[a]=p.zz[a]=(S[k]+G[k])/2+.02}
    this.probe.cubeTexture.sphericalPolynomial=p
    if(!this.letzte||t-this.letzte>1.2||t<this.letzte||Vector3.DistanceSquared(this.letzteOrt,cam)>900||Math.abs(this.letztePhi-phi)>.02){this.letzte=t;this.letzteOrt=cam.clone();this.letztePhi=phi;this.probe.position.copyFrom(this.s.activeCamera.globalPosition);this.probe.cubeTexture.resetRefreshCounter()}
  }
}
