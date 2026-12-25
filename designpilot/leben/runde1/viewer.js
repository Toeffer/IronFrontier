// Living landscape of the lab: ground, water, sky, plants with wind, animals on their paths, player hands.  Rendered with Babylon like the game.
import {Engine,Scene,Vector3,Quaternion,Matrix,Color3,Color4,FreeCamera,DirectionalLight,CascadedShadowGenerator,HDRCubeTexture,
  LoadAssetContainerAsync,ImageProcessingConfiguration,DefaultRenderingPipeline,SSAO2RenderingPipeline,Texture,RawTexture,ShaderMaterial,Effect,
  MeshBuilder,Mesh,VertexData,PBRMaterial,MaterialPluginBase,TransformNode,PointLight} from '@babylonjs/core'
import '@babylonjs/loaders/glTF'

const json=async u=>{const r=await fetch(u);if(!r.ok)throw new Error(u+' '+r.status);return r.json()}
const floats=async u=>{const r=await fetch(u);if(!r.ok)throw new Error(u+' '+r.status);return new Float32Array(await r.arrayBuffer())}
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))
const smooth=(x,a=0,b=1)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
const lin=c=>new Color3(...c)
const TAU=Math.PI*2

// ---------------------------------------------------------------- shader parts
const NOISE=`
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm2(vec2 p){return vn(p)*.55+vn(p*2.13+7.1)*.29+vn(p*4.31+3.7)*.16;}`

class Plugin extends MaterialPluginBase{
  constructor(mat,name,uniforms,textures,code,attributes=[]){
    super(mat,name,200,{[name.toUpperCase()]:false},false)
    this.u=uniforms;this.t=textures;this.code=code;this.a=attributes
    this._pluginManager._addPlugin(this)                       // only now: the manager reads the fields above
    this._enable(true)
  }
  getClassName(){return this.name}
  isReadyForSubMesh(){return Object.values(this.t).every(t=>t.isReady())}
  prepareDefines(d){d[this.name.toUpperCase()]=true}
  getSamplers(s){s.push(...Object.keys(this.t))}
  getAttributes(a){a.push(...this.a)}
  getUniforms(){
    return{ubo:Object.keys(this.u).map(name=>({name,size:4,type:'vec4'}))}
  }
  bindForSubMesh(ubo){
    for(const[k,v]of Object.entries(this.u))ubo.updateFloat4(k,...v)
    for(const[k,t]of Object.entries(this.t))ubo.setTexture(k,t)
  }
  getCustomCode(type){return type==='vertex'?this.code.vertex??null:this.code.fragment??null}
}

const layer=(i,uv)=>`lay(c${i},n${i},${uv},bTint${i})`
const GROUND={fragment:{
  CUSTOM_FRAGMENT_DEFINITIONS:`uniform sampler2D sSplat,c0,c1,c2,c3,n0,n1,n2,n3;${NOISE}
vec3 gN;float gRough;
struct Lay{vec3 c;float h;vec2 n;};
Lay lay(sampler2D c,sampler2D n,vec2 uv,vec4 tint){
  vec3 a=pow(textureLod(c,uv,11.).rgb,vec3(2.2));
  vec3 x=pow(texture(c,uv).rgb,vec3(2.2));
  vec3 y=pow(texture(c,uv.yx*.31+.37).rgb,vec3(2.2));
  float la=dot(a,vec3(.3,.6,.1));
  vec3 r=mix(vec3(1.),mix(vec3(dot(x,vec3(.3,.6,.1))/la),x/a,bWet.z),.80);
  float gone=smoothstep(70.,300.,distance(vPositionW,vEyePosition.xyz));r=mix(r,vec3(1.),gone);
  float far=mix(dot(y,vec3(.3,.6,.1))/la,1.,gone);
  Lay o;o.h=dot(x,vec3(.3,.6,.1))/la;o.c=tint.rgb*r*mix(1.,far,.45);
  o.n=(texture(n,uv).xy*2.-1.);return o;}
`,
  CUSTOM_FRAGMENT_UPDATE_ALBEDO:`
  {vec3 p=vPositionW;vec3 N=normalize(vNormalW);
  vec3 s=texture(sSplat,(p.xz-bBox.xy)/bBox.zw).rgb;
  vec4 w=vec4(max(0.,1.-s.r-s.g-s.b),s);
  Lay A=${layer(0,'p.xz/bTint0.w')},B=${layer(1,'p.xz/bTint1.w')},D=${layer(3,'p.xz/bTint3.w')};
  vec3 q=pow(abs(N),vec3(5.));q/=q.x+q.y+q.z;
  Lay C1=${layer(2,'p.zy/bTint2.w')},C2=${layer(2,'p.xy/bTint2.w')},C3=${layer(2,'p.xz/bTint2.w')};
  vec3 cr=C1.c*q.x+C2.c*q.z+C3.c*q.y;float hr=C1.h*q.x+C2.h*q.z+C3.h*q.y;
  vec4 h=w+.55*(vec4(A.h,B.h,hr,D.h)-1.)*smoothstep(0.,.25,w)*bWet.w;
  h*=step(.004,w);
  float m=max(max(h.x,h.y),max(h.z,h.w))-.22;h=max(h-m,0.);h/=h.x+h.y+h.z+h.w;
  surfaceAlbedo=A.c*h.x+B.c*h.y+cr*h.z+D.c*h.w;
  float big=fbm2(p.xz*.035),mid=fbm2(p.xz*.21+9.);
  surfaceAlbedo*=(.74+.52*big)*(.86+.28*mid);
  surfaceAlbedo*=mix(1.,.62+.76*fbm2(vec2(p.y*.11+2.2*fbm2(p.xz*.012),p.x*.004+p.z*.004)),h.z);
  surfaceAlbedo=mix(surfaceAlbedo,surfaceAlbedo*vec3(1.22,1.02,.72),h.x*smoothstep(.45,.75,fbm2(p.xz*.06+31.))*bBase.w);
  vec2 g=A.n*h.x+B.n*h.y+C3.n*h.z*q.y+D.n*h.w;
  float fade=1.-smoothstep(60.,240.,distance(p,vEyePosition.xyz));
  gN=normalize(N+fade*(vec3(g.x,0.,g.y)*1.1+h.z*q.x*vec3(0.,C1.n.y,C1.n.x)+h.z*q.z*vec3(C2.n.x,C2.n.y,0.)));
  gRough=.93;
  float wet=smoothstep(bWet.x+.34,bWet.x+.04,p.y+.22*(mid-.5)+.10*(1.-A.h*h.x-B.h*h.y-hr*h.z-D.h*h.w));
  surfaceAlbedo*=mix(1.,.42,wet);gRough=mix(gRough,.30,wet*.85);
  }`,
  CUSTOM_FRAGMENT_BEFORE_LIGHTS:'normalW=gN;',
  CUSTOM_FRAGMENT_UPDATE_METALLICROUGHNESS:'metallicRoughness.g=gRough;'
}}
const ROCK={fragment:{
  CUSTOM_FRAGMENT_DEFINITIONS:NOISE,
  CUSTOM_FRAGMENT_UPDATE_ALBEDO:`
  {vec3 p=vPositionW;vec3 N=normalize(vNormalW);
  float n=fbm2(p.xz*1.3+p.y*.7);
  float up=smoothstep(rTop.w,rTop.w+.22,N.y+.55*(n-.5));
  surfaceAlbedo=mix(surfaceAlbedo,rTop.rgb*(.55+.9*fbm2(p.xz*7.)),up*rMix.x);
  float y=p.y+1.6*fbm2(p.xz*.06),st=fbm2(vec2(y*.62,3.)),fine=vn(vec2(y*3.7,7.));
  surfaceAlbedo*=mix(vec3(1.),mix(vec3(1.18,1.04,.88),vec3(.74,.62,.58),smoothstep(.38,.62,st)),rMix.z)*(1.-.22*rMix.z*fine);
  surfaceAlbedo*=.80+.40*fbm2(p.xy*.11+p.z*.09);
  float wet=smoothstep(rMix.y+.40,rMix.y+.05,p.y+.3*(n-.5));
  surfaceAlbedo*=mix(1.,.45,wet);}`
}}
const WIND={vertex:{
  CUSTOM_VERTEX_DEFINITIONS:'attribute vec2 wind;',
  CUSTOM_VERTEX_UPDATE_WORLDPOS:`
  {float a=wt.x+wind.y*6.2832,b=dot(worldPos.xz,vec2(.21,.13));
  float gust=.55+.45*sin(wt.x*.37+b*.5);
  vec3 d=vec3(sin(a*1.25-b)+.35*sin(a*3.1-b*2.),.18*sin(a*1.9),.45*cos(a*1.05-b*.8)+.3*sin(a*3.7));
  worldPos.xyz+=d*wind.x*wt.y*(.4+gust);}`
}}
const WATER={fragment:{
  CUSTOM_FRAGMENT_DEFINITIONS:`uniform sampler2D sHoehe;${NOISE}
vec3 wN;float wRough;
float ripple(vec2 p,vec2 f,float t){return fbm2(p*.9+f*t*.55)+.6*fbm2(p*2.3-f.yx*t*.40+4.)+.30*vn(p*7.+f*t*1.3);}`,
  CUSTOM_FRAGMENT_UPDATE_ALBEDO:`
  {vec3 p=vPositionW;vec2 uv=(p.xz-aBox.xy)/aBox.zw;
  float inside=step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.);
  float depth=mix(9.,aDeep.w-texture(sHoehe,uv).r,inside);
  float dist=distance(p,vEyePosition.xyz);
  float e=.05+dist*.004;vec2 f=aFlow.xy;float t=aFlow.z;
  float r0=ripple(p.xz,f,t),rx=ripple(p.xz+vec2(e,0.),f,t),rz=ripple(p.xz+vec2(0.,e),f,t);
  float amp=.055*(1.+aFlow.w)/(1.+dist*.02);
  wN=normalize(vec3(-(rx-r0)/e*amp,1.,-(rz-r0)/e*amp));wRough=.045+.05*smoothstep(20.,200.,dist);
  float see=1.-exp(-max(depth,0.)*2.1);
  surfaceAlbedo=mix(aDeep.rgb*2.2,aDeep.rgb*.55,smoothstep(.1,2.4,depth));
  float lace=fbm2(p.xz*3.1+f*t*.3),line=depth+.10*(lace-.5);
  float wash=.8*aFlow.w*smoothstep(.24,.0,abs(fract(depth*1.15+t*.10+.35*fbm2(p.xz*.35))-.5)-.02)*smoothstep(.75,.05,depth);
  float foam=smoothstep(.11,.015,line)*smoothstep(.34,.62,lace+.25*vn(p.xz*11.))+wash*smoothstep(.46,.70,fbm2(p.xz*2.6-f*t*.2)+.2*vn(p.xz*13.));
  foam=clamp(foam,0.,1.)*mix(.16,.80,aFlow.w)*inside;
  surfaceAlbedo=mix(surfaceAlbedo,vec3(.80,.84,.82),foam);wRough=mix(wRough,.7,foam);wN=normalize(mix(wN,vec3(0.,1.,0.),foam*.6));
  alpha=max(clamp(see*.95+.05,0.,.97)*smoothstep(-.01,.05,depth),foam);}`,
  CUSTOM_FRAGMENT_BEFORE_LIGHTS:'normalW=wN;',
  CUSTOM_FRAGMENT_UPDATE_METALLICROUGHNESS:'metallicRoughness.g=wRough;'
}}
Effect.ShadersStore.himmelVertexShader='precision highp float;attribute vec3 position;uniform mat4 viewProjection;uniform vec3 eye;varying vec3 vD;void main(){vD=position;gl_Position=viewProjection*vec4(eye+position*900.,1.);}'
Effect.ShadersStore.himmelFragmentShader=`precision highp float;varying vec3 vD;uniform sampler2D bild;uniform vec3 nebel;uniform float drehung,gain;
void main(){vec3 d=normalize(vD);float a=atan(d.z,d.x)-drehung;
vec2 uv=vec2(fract(a/6.2831853),asin(clamp(d.y,-1.,1.))/3.1415927+.5);
vec3 c=pow(textureLod(bild,uv,0.).rgb,vec3(2.2));c*=gain*(1.+1.4*smoothstep(.75,1.,min(c.r,c.b)));
gl_FragColor=vec4(mix(nebel,c,smoothstep(-.012,.075,d.y)),1.);}`

// ---------------------------------------------------------------- animals: every pose is a pure function of the time
const IDLE={moosruecken:'Grasen',kullerling:'Schnuppern',gratlaeufer:'Umsehen',uferstelzer:'Fischen',duenenpflug:'Waermen'}
const WALK={duenenpflug:'Gleiten',segelrochen:'Fliegen',glimmer:'Flattern'}
const LEN={moosruecken:2.4,kullerling:.5,gratlaeufer:1.3,uferstelzer:.9,duenenpflug:1.6,figur_a:.3,figur_b:.3}
const BIG={schirmkrone:1.1,kelchbaum:1.2,federturm:.7,tonnenbaum:1.1,windfaecher:.6,stelzwurz:2.2,fels_wand:9,fels_nadel:3.2,fels_platte:4.2,basalt:4,fels_block1:1.4,fels_block2:1.4,rutenholz0:.4,rutenholz1:.6,rutenholz2:.8,flammenaloe:.4}

class Actor{
  constructor(world,kind,scale=1){
    const box=world.models[kind],e=box.instantiateModelsToScene(n=>n,false,{doNotInstantiate:true})
    this.w=world;this.kind=kind;this.scale=scale;this.info=world.infos[kind]
    this.root=new TransformNode(kind,world.scene);this.root.rotationQuaternion=new Quaternion()
    for(const r of e.rootNodes)r.parent=this.root
    this.meshes=e.rootNodes.flatMap(r=>r.getChildMeshes(false))
    for(const m of this.meshes){m.alwaysSelectAsActiveMesh=true;m.receiveShadows=true}
    this.clips={}
    for(const g of e.animationGroups){g.stop();this.clips[g.name]={from:g.from,to:g.to,tracks:g.targetedAnimations}}
    this.root.scaling.setAll(scale)
  }
  show(on){for(const m of this.meshes)m.isVisible=on}
  pose(list){                                                  // [[clip, share 0..1 of the clip, weight], ...]
    const sum=new Map()
    for(const[name,u,weight]of list){
      if(weight<.001)continue
      const c=this.clips[name];if(!c)throw new Error(this.kind+': '+name)
      const f=c.from+(c.to-c.from)*(u-Math.floor(u))
      for(const{animation:a,target}of c.tracks){
        const key=a.targetProperty,v=a.evaluate(f);let row=sum.get(target);if(!row)sum.set(target,row={})
        const o=row[key]
        if(!o)row[key]={v:v.clone(),n:weight}
        else{o.n+=weight;const k=weight/o.n;o.v=key==='rotationQuaternion'?Quaternion.Slerp(o.v,v,k):Vector3.Lerp(o.v,v,k)}
      }
    }
    for(const[t,row]of sum)for(const key in row)t[key]=row[key].v
  }
  stand(x,z,heading,lift=0,tilt=1){                            // on the slope under the feet
    const L=(LEN[this.kind]??.5)*this.scale*.5,sx=Math.sin(heading),cz=Math.cos(heading),h=(a,b)=>this.w.height(a,b)
    const f=h(x+sx*L,z+cz*L),b=h(x-sx*L,z-cz*L),r=h(x+cz*L*.4,z-sx*L*.4),l=h(x-cz*L*.4,z+sx*L*.4)
    const fwd=new Vector3(sx*2*L,(f-b)*tilt,cz*2*L).normalize(),side=new Vector3(cz*.8*L,(r-l)*tilt,-sx*.8*L).normalize()
    const up=Vector3.Cross(fwd,side).normalize()
    this.place(x,(f+b+l+r)/4+lift,z,fwd,up)
  }
  place(x,y,z,fwd,up){
    const right=Vector3.Cross(up,fwd).normalize(),u=Vector3.Cross(fwd,right)
    this.root.position.set(x,y,z)
    Quaternion.FromRotationMatrixToRef(Matrix.FromValues(right.x,right.y,right.z,0,u.x,u.y,u.z,0,fwd.x,fwd.y,fwd.z,0,0,0,0,1),this.root.rotationQuaternion)
  }
}
const along=(x,z,th,k,s)=>Math.abs(k)<1e-4?[x+Math.sin(th)*s,z+Math.cos(th)*s,th]:[x+(Math.cos(th)-Math.cos(th+k*s))/k,z+(Math.sin(th+k*s)-Math.sin(th))/k,th+k*s]

class Animal extends Actor{
  constructor(world,spec){
    super(world,spec.kind,spec.scale);this.s=spec
    const i=this.info,c=i.clips
    this.walk=WALK[spec.kind]??'Gehen';this.idle=IDLE[spec.kind]
    this.speed=(i.speed??1)*spec.scale;this.dur=c[this.walk]
    if(spec.mode==='sprung'){this.walk='Springen';this.dur=c.Springen;this.speed=i.leap*spec.scale/this.dur}
    this.k=1/spec.radius
    if(['weide','kreis','sprung'].includes(spec.mode))this.k=this.free()
    this.Tw=this.dur*Math.max(2,Math.round((spec.kind==='kullerling'?3:9)/this.dur));this.Ti=c[this.idle]??0
    if(spec.kind==='kullerling'){this.ball=new Actor(world,'kullerling_kugel',spec.scale);this.ball.show(false)}
    this.at={x:spec.x,z:spec.z,th:spec.heading,t0:0}
  }
  free(){                                                      // a loop that stays clear of trunks, rocks, water and steep ground
    const{radius}=this.s,w=this.w,out=[]
    search:for(const[dx,dz]of[[0,0],[1.5,0],[-1.5,0],[0,1.5],[0,-1.5],[2.5,2.5],[-2.5,2.5],[-3.5,0],[3.5,0]])for(const dh of this.s.mode!=='kreis'?[0,.6,-.6,1.2,-1.2,1.9,-1.9,3.1]:[0])for(const f of[1,.8,1.25,.6,1.6,.45])for(const sgn of[1,-1]){
      const k=sgn/(radius*f),heading=this.s.heading+dh,x=this.s.x+dx,z=this.s.z+dz;let bad=Math.abs(dh)*.1+(Math.abs(dx)+Math.abs(dz))*.05
      for(let i=0;i<40;i++){
        const[a,b]=along(x,z,heading,k,i/40*TAU/Math.abs(k)),h=w.height(a,b),e=.8
        if(this.kind!=='uferstelzer'&&h<w.level+.15)bad++
        if(this.kind==='uferstelzer'&&(h>w.level+.5||h<w.level-1.1))bad++
        if(Math.hypot(w.height(a+e,b)-w.height(a-e,b),w.height(a,b+e)-w.height(a,b-e))/(2*e)>.6)bad++
        for(const[p,q,r]of w.solid)if(Math.hypot(a-p,b-q)<r+(LEN[this.kind]??1)*.45*this.scale)bad+=2
      }
      const c=[x+Math.cos(heading)/k,z-Math.sin(heading)/k,1/Math.abs(k)+(LEN[this.kind]??1)*.5*this.scale]
      for(const[p,q,r]of w.loops)bad+=Math.max(0,c[2]+r-Math.hypot(c[0]-p,c[1]-q))*1.5
      out.push([bad,k,c,heading,x,z]);if(bad<1)break search
    }
    out.sort((a,b)=>a[0]-b[0]);w.loops.push(out[0][2]);[,,,this.s.heading,this.s.x,this.s.z]=out[0];if(out[0][0]>1)console.warn(this.kind,'path touches',out[0][0].toFixed(1));return out[0][1]
  }
  update(t){
    const s=this.s,m=s.mode,P=s.phase??0
    if(m==='steht'){const u=t/this.Ti+P;this.pose([[this.idle,u,1]]);this.stand(s.x,s.z,s.heading)}
    else if(m==='kreis'||m==='sprung'){
      const[x,z,th]=along(s.x,s.z,s.heading,this.k,this.speed*t);this.pose([[this.walk,t/this.dur+P,1]]);this.stand(x,z,th)}
    else if(m==='flug'){
      const th=s.heading??0,a=this.speed*t/s.radius+P*TAU,g=smooth(Math.sin(t*.22+P*9),-.1,.4)
      const x=s.x+Math.cos(a)*s.radius,z=s.z-Math.sin(a)*s.radius*.6,y=s.height+1.6*Math.sin(t*.17+P*5)
      const fwd=new Vector3(-Math.sin(a),.10*Math.cos(t*.17+P*5),-Math.cos(a)*.6).normalize()
      const inward=new Vector3(-Math.cos(a),0,Math.sin(a)*.6).normalize()
      this.pose([['Fliegen',t/this.info.clips.Fliegen+P,1-g],['Gleiten',t/this.info.clips.Gleiten+P,g]])
      this.place(x,y,z,fwd,new Vector3(inward.x*.38,1,inward.z*.38).normalize())}
    else this.graze(t)
  }
  graze(t){
    const s=this.s,B=.45,walk=this.Tw,cyc=walk+this.Ti,roll=s.mode==='rolle'||this.flee!=null
    const dist=q=>{const c=Math.floor(q/cyc),r=q-c*cyc,f=x=>x<B?x*x/(2*B):x<walk-B?x-B/2:walk-B-(Math.max(0,walk-x))**2/(2*B);return this.speed*(c*(walk-B)+f(Math.min(r,walk)))}
    if(roll&&this.ball){
      const c=this.info.clips,E=c.Einrollen,R=2.6,all=this.Ti+E+R+E,t0=this.flee??0
      let q=this.flee!=null?t-this.flee+this.Ti:(t+(s.phase??0)*all)%(2*all)
      let back=false
      if(this.flee==null&&q>=all){q-=all;back=true}
      const vmax=this.info.roll*1.35*this.scale,far=vmax*(R-.6),a=this.at,th=back?a.th+Math.PI:a.th
      const run=x=>x<.6?vmax*x*x/1.2:x<R-.6?vmax*(x-.3):far-vmax*(R-x)**2/1.2
      const from=back?far:0,sgn=back?-1:1
      const spot=d=>[a.x+Math.sin(a.th)*(from+sgn*d),a.z+Math.cos(a.th)*(from+sgn*d)]
      const on=q>=this.Ti+E&&q<this.Ti+E+R
      this.show(!on);this.ball.show(on)
      if(on){const d=run(q-this.Ti-E),[x,z]=spot(d),r=this.ball.info.radius*this.scale
        this.ball.root.position.set(x,this.w.height(x,z)+r,z)
        Quaternion.RotationYawPitchRollToRef(th,d/r,0,this.ball.root.rotationQuaternion);return}
      const d=q<this.Ti+E?0:far,[x,z]=spot(d),turn=q>all-.01?1:0
      if(q<this.Ti)this.pose([[this.idle,q/this.Ti,1]])
      else if(q<this.Ti+E)this.pose([['Einrollen',Math.min(.999,(q-this.Ti)/E),1]])
      else this.pose([['Einrollen',clamp(1-(q-this.Ti-E-R)/E,0,.999),1]])
      this.stand(x,z,th)
      if(this.flee!=null&&q>=all){this.at={x,z,th,t0:t};this.flee=null}
      return
    }
    if(this.ball){this.show(true);this.ball.show(false)}
    const a=this.at,q=t-a.t0+(a.t0?0:(s.phase??0)*cyc),q0=a.t0?0:(s.phase??0)*cyc
    const[x,z,th]=along(a.x,a.z,a.th,this.k,dist(q)-dist(q0)),r=((q%cyc)+cyc)%cyc
    const g=r<walk?smooth(r,0,B)*smooth(walk-r,0,B):0
    this.pose([[this.walk,q/this.dur,Math.max(g,.001)],[this.idle,clamp((r-walk)/this.Ti,0,.999),1-g]])
    this.stand(x,z,th);this.now=[x,z]
  }
  scare(t,cam){                                                // Kullerling rolls away when somebody comes near
    if(!this.ball||this.flee!=null||this.s.mode!=='weide'||!this.now)return
    const[x,z]=this.now;if(Math.hypot(x-cam.x,z-cam.z)>3.2)return
    this.at={x,z,th:Math.atan2(x-cam.x,z-cam.z),t0:1e-6};this.flee=t
  }
}
class Swarm{
  constructor(world,s){this.w=world;this.s=s
    this.list=Array.from({length:s.count},(_,i)=>{const r=k=>{const q=Math.sin(i*127.1+k*311.7)*43758.5453;return q-Math.floor(q)}
      return{a:new Actor(world,'glimmer',.8+.5*r(9)),r:[r(1),r(2),r(3),r(4),r(5),r(6)]}})
    this.meshes=this.list.flatMap(q=>q.a.meshes)}
  update(t){const s=this.s
    for(const{a,r}of this.list){
      const at=u=>{const x=s.x+(r[0]*2-1)*s.radius+1.5*Math.sin(u*(.25+.3*r[1])+r[2]*6.3)+.35*Math.sin(u*1.7+r[3]*6.3),z=s.z+(r[4]*2-1)*s.radius+1.5*Math.cos(u*(.22+.3*r[5])+r[0]*6.3)+.35*Math.cos(u*1.3+r[1]*6.3)
        return new Vector3(x,Math.max(this.w.height(x,z),this.w.level)+.35+s.height*r[3]+.25*Math.sin(u*.9+r[5]*6.3),z)}
      const p=at(t),f=at(t+.12).subtract(p).normalize()
      a.pose([['Flattern',t/.333+r[2],1]]);a.place(p.x,p.y,p.z,f,Vector3.Up())}}
}

// ---------------------------------------------------------------- world
const HANDS={
  bohren:{miningLeft:[-.375,-.245,.84,.26,.18,-.26],miningRight:[.425,-.255,.87,-.12,-.22,.18],tools:[['hammer',1],['meissel',0]]},
  leer:{miningLeft:[-.42,-.333,.8,-.12,.15,-.27],miningRight:[.43,-.337,.8,-.07,-.21,.29],tools:[['bohrer',1]]},
  kabel:{miningLeft:[-.355,-.255,.85,.07,.29,-.14],miningRight:[.41,-.275,.87,-.13,-.39,.34],tools:[['kabelrolle',0],['stecker',1]]}
}
class World{
  constructor(engine,canvas){this.engine=engine;this.canvas=canvas;this.t=0}
  height(x,z){
    const n=this.cfg.near,q=(x-n.x0)/n.step,r=(z-n.z0)/n.step
    if(q<0||r<0||q>=n.n-1||r>=n.n-1){
      const f=this.cfg.far,a=clamp(Math.round((x-f.x0)/f.step),0,f.n-1),b=clamp(Math.round((z-f.z0)/f.step),0,f.n-1);return this.fh[b*f.n+a]}
    const i=Math.floor(q),j=Math.floor(r),u=q-i,v=r-j,h=this.h,a=j*n.n+i
    return(h[a]*(1-u)+h[a+1]*u)*(1-v)+(h[a+n.n]*(1-u)+h[a+n.n+1]*u)*v
  }
  async model(name,dir='/modelle/'){
    if(this.models[name])return this.models[name]
    const box=this.models[name]=await LoadAssetContainerAsync(dir+name+'.glb',this.scene)
    for(const m of box.materials){
      m.environmentIntensity=1
      if(m.name==='Laub'||m.name==='Glut'){
        // All plants share one leaf atlas, so keep one copy of the pictures in memory.
        const first=this.shared[m.name]??=m
        if(first!==m)for(const k of['albedoTexture','bumpTexture','metallicTexture','emissiveTexture'])if(first[k]&&m[k]&&m[k]!==first[k]){const old=m[k];m[k]=first[k];old.dispose()}
        m.twoSidedLighting=false;m.backFaceCulling=false
        if(m.name==='Laub'){m.subSurface.isTranslucencyEnabled=true;m.subSurface.translucencyIntensity=.45;m.subSurface.tintColor=new Color3(.95,1,.62);m.specularIntensity=.12}
      }
      if(m.emissiveTexture||m.name==='Glut')this.glows.push([m,m.emissiveColor.clone()])
    }
    return box
  }
  grid(name,h,g,splat){                                        // terrain mesh with its material
    const n=g.n,pos=new Float32Array(n*n*3),nor=new Float32Array(n*n*3),idx=new Uint32Array((n-1)*(n-1)*6),H=(i,j)=>h[clamp(j,0,n-1)*n+clamp(i,0,n-1)]
    for(let j=0,p=0;j<n;j++)for(let i=0;i<n;i++,p+=3){
      pos[p]=g.x0+i*g.step;pos[p+1]=H(i,j);pos[p+2]=g.z0+j*g.step
      const a=(H(i-1,j)-H(i+1,j))/(2*g.step),b=(H(i,j-1)-H(i,j+1))/(2*g.step),l=Math.hypot(a,1,b);nor[p]=a/l;nor[p+1]=1/l;nor[p+2]=b/l}
    for(let j=0,p=0;j<n-1;j++)for(let i=0;i<n-1;i++){const a=j*n+i;idx.set([a,a+n,a+1,a+1,a+n,a+n+1],p);p+=6}
    const m=new Mesh(name,this.scene),d=new VertexData();d.positions=pos;d.normals=nor;d.indices=idx;d.applyToMesh(m)
    const mat=new PBRMaterial(name,this.scene);mat.metallic=0;mat.roughness=.93;mat.backFaceCulling=false;mat.specularIntensity=.6
    const L=this.cfg.layers,tex={sSplat:new Texture(splat,this.scene,{noMipmap:true})}
    tex.sSplat.wrapU=tex.sSplat.wrapV=Texture.CLAMP_ADDRESSMODE
    L.forEach((q,i)=>{tex['c'+i]=this.picture(q.tex+'_d');tex['n'+i]=this.picture(q.tex+'_n')})
    new Plugin(mat,'Boden',{...Object.fromEntries(L.map((q,i)=>['bTint'+i,[...q.color,q.size]])),bBox:[g.x0-g.step/2,g.z0-g.step/2,n*g.step,n*g.step],bWet:[this.cfg.water?.level??-99,0,this.cfg.chroma??.5,1],bBase:[0,0,0,this.cfg.name==='grasland'?.4:.35]},tex,GROUND)
    m.material=mat;m.receiveShadows=true;m.isPickable=false;m.freezeWorldMatrix();return m
  }
  picture(name){return this.pictures[name]??=Object.assign(new Texture('/quellen/'+name+'.jpg',this.scene),{anisotropicFilteringLevel:12})}

  async load(name,time='tag'){
    this.ready=false
    const old=this.scene,engine=this.engine
    if(old){engine.stopRenderLoop();old.dispose()}
    const scene=this.scene=new Scene(engine)
    scene.useRightHandedSystem=true;scene.skipPointerMovePicking=true;scene.autoClear=true
    this.models={};this.infos={};this.shared={};this.pictures={};this.glows=[];this.actors=[];this.hands=null;this.winds=[]
    this.name=name;this.time=time
    const evening=time==='abend',skyName='himmel_'+time
    const[cfg,sky,h,fh]=await Promise.all([json('/szenen/'+name+'.json'),json('/texturen/'+skyName+'.json'),floats('/szenen/'+name+'.bin'),floats('/szenen/'+name+'_fern.bin')])
    this.cfg=cfg;this.h=h;this.fh=fh;this.level=cfg.water?.level??-99
    // camera
    const cam=this.cam=new FreeCamera('Kamera',new Vector3(0,3,20),scene);cam.minZ=.1;cam.maxZ=1600;cam.inputs.clear()
    this.view(cfg.views[0])
    // sky: turned so that its sun stands where the scene wants it
    const want=Math.atan2(cfg.sun[2],cfg.sun[0]),have=Math.atan2(sky.sun[2],sky.sun[0]),turn=want-have
    const el=Math.asin(sky.sun[1]),dir=new Vector3(Math.cos(el)*Math.cos(want),Math.sin(el),Math.cos(el)*Math.sin(want))
    const fog=sky.fog.map((v,i)=>v*(evening?[1.05,.95,1][i]:[1.15,1.32,1.45][i])),gain=evening?1.0:1.25
    const pic=new Texture('/texturen/'+skyName+'.jpg',scene,{noMipmap:true})
    const sm=new ShaderMaterial('Himmel',scene,'himmel',{attributes:['position'],uniforms:['viewProjection','eye','nebel','drehung','gain'],samplers:['bild']})
    sm.setTexture('bild',pic);sm.setVector3('nebel',new Vector3(...fog));sm.setFloat('drehung',turn);sm.setFloat('gain',gain);sm.backFaceCulling=false;sm.disableDepthWrite=true
    const dome=MeshBuilder.CreateBox('Himmel',{size:2},scene);dome.material=sm;dome.alwaysSelectAsActiveMesh=true;dome.isPickable=false
    dome.onBeforeRenderObservable.add(()=>sm.setVector3('eye',scene.activeCamera.globalPosition))
    const env=new HDRCubeTexture('/texturen/'+skyName+'_env.hdr',scene,128,false,true,false,true)
    env.rotationY=turn-Math.PI/2;                                // checked with a colour-coded sky on a mirror ball
    scene.environmentTexture=env;scene.environmentIntensity=evening?.95:.85
    scene.fogMode=Scene.FOGMODE_EXP2;scene.fogDensity=cfg.fog*(evening?1.15:1);scene.fogColor=lin(fog).toGammaSpace();scene.clearColor=new Color4(...fog,1)
    // sun
    const sun=new DirectionalLight('Sonne',dir.scale(-1),scene);sun.position=dir.scale(120)
    sun.diffuse=evening?new Color3(1,.60,.36):new Color3(1,.93,.80);sun.intensity=evening?3.2:4.6
    const sh=this.shadows=new CascadedShadowGenerator(2048,sun);sh.numCascades=4;sh.lambda=.86;sh.shadowMaxZ=130;sh.cascadeBlendPercentage=.08
    sh.usePercentageCloserFiltering=true;sh.bias=.006;sh.normalBias=.022;sh.stabilizeCascades=true;sh.depthClamp=true;sh.autoCalcDepthBounds=false
    // ground and water
    this.grid('Boden',h,cfg.near,'/texturen/splat_'+name+'.png');this.grid('Ferne',fh,cfg.far,'/texturen/splat_'+name+'_fern.png')
    if(cfg.water)this.water(cfg.water)
    // plants and rocks
    this.solid=[];this.loops=[]
    await Promise.all(Object.entries(cfg.items).map(([kind,list])=>this.plant(kind,list)))
    if(cfg.machines){await this.machines();for(let x=-4;x<=26;x+=4)this.solid.push([x,1,3.2])}
    // animals
    const kinds=[...new Set(cfg.animals.map(a=>a.kind))];if(kinds.includes('kullerling'))kinds.push('kullerling_kugel')
    await Promise.all(kinds.map(async k=>{this.infos[k]=await json('/modelle/'+k+'.json');await this.model(k)}))
    for(const s of cfg.animals){const a=s.mode==='schwarm'?new Swarm(this,s):new Animal(this,s);this.actors.push(a);this.cast(a)}
    for(const[m,c]of this.glows)m.emissiveColor=c.scale(evening?2.6:.9)
    // picture
    const ip=scene.imageProcessingConfiguration;ip.toneMappingEnabled=true;ip.toneMappingType=ImageProcessingConfiguration.TONEMAPPING_ACES;ip.exposure=evening?1.32:1.12;ip.contrast=1.06
    const pipe=this.pipe=new DefaultRenderingPipeline('Bild',true,scene,[cam]);pipe.samples=4;pipe.fxaaEnabled=true
    pipe.bloomEnabled=true;pipe.bloomThreshold=evening?.62:.9;pipe.bloomWeight=evening?.42:.22;pipe.bloomKernel=64;pipe.bloomScale=.5
    pipe.sharpenEnabled=true;pipe.sharpen.edgeAmount=.22
    this.tick(this.t);await scene.whenReadyAsync();this.ready=true
  }
  cast(a){for(const m of[...a.meshes,...(a.ball?.meshes??[])])this.shadows.addShadowCaster(m,false)}
  water(w){
    const x=w.sea?[-1400,1400]:w.x,z=w.sea?[-1400,1400]:w.z,n=this.cfg.near
    const m=MeshBuilder.CreateGround('Wasser',{width:x[1]-x[0],height:z[1]-z[0]},this.scene);m.position.set((x[0]+x[1])/2,w.level,(z[0]+z[1])/2)
    const mat=new PBRMaterial('Wasser',this.scene);mat.metallic=0;mat.roughness=.05;mat.alpha=.98;mat.transparencyMode=2;mat.backFaceCulling=false;mat.indexOfRefraction=1.33
    const tex=RawTexture.CreateRTexture(this.h,n.n,n.n,this.scene,false,false,Texture.BILINEAR_SAMPLINGMODE,Engine.TEXTURETYPE_FLOAT);tex.wrapU=tex.wrapV=Texture.CLAMP_ADDRESSMODE
    this.flow=[...w.flow,0,w.sea?1:0]
    new Plugin(mat,'Wasserlauf',{aBox:[n.x0-n.step/2,n.z0-n.step/2,n.n*n.step,n.n*n.step],aDeep:[...w.color,w.level],aFlow:this.flow},{sHoehe:tex},WATER)
    m.material=mat;m.receiveShadows=true
  }
  async plant(kind,list){
    const box=await this.model(kind),rock=/^(fels|basalt)/.test(kind),grass=kind.startsWith('gras')
    const mats=new Float32Array(list.length*16),tint=new Float32Array(list.length*4),S=new Vector3(),R=new Quaternion(),T=new Vector3()
    list.forEach(([x,y,z,rot,s],i)=>{
      const rnd=k=>{const r=Math.sin(x*12.9898+z*78.233+k*37.7)*43758.5453;return r-Math.floor(r)},q=rnd(0),v=.86+.28*q,block=kind.startsWith('fels_block')
      Quaternion.RotationYawPitchRollToRef(rot,block?(rnd(1)-.5)*1.5:0,block?(rnd(2)-.5)*1.1:0,R)
      if(block)S.set(s*(.85+.5*rnd(3)),s*(.70+.4*rnd(4)),s*(.9+.3*rnd(5)));else S.setAll(s)
      Matrix.ComposeToRef(S,R,T.set(x,block?y-.20*s:y,z),M);M.copyToArray(mats,i*16)
      tint.set(rock?[v,v,v,1]:[v*(1+.10*(q-.5)),v,v*(.95),1],i*4)
      if(BIG[kind])this.solid.push([x,z,BIG[kind]*s])
    })
    if(rock)for(const m of box.materials){
      const c=this.cfg.rock,top=this.cfg.cover;m.albedoColor=new Color3(...c);m.specularIntensity=.5
      new Plugin(m,'Fels',{rTop:top?[top[0],top[1],top[2],.62]:[0,0,0,9],rMix:[top?.[3]??0,this.level,kind==='basalt'?0:this.cfg.strata??.35,0]},{},ROCK)
    }
    for(const m of box.meshes){
      if(!m.getTotalVertices())continue
      m.setParent(null);m.bakeCurrentTransformIntoVertices()
      const uv=m.getVerticesData('uv2')
      if(uv&&!rock){
        m.setVerticesData('wind',uv,false,2)
        if(!m.material.windy){m.material.windy=true;const u=[0,.13,0,0];this.winds.push(u);new Plugin(m.material,'Wind',{wt:u},{},WIND,['wind'])}
      }
      m.thinInstanceSetBuffer('matrix',mats,16,true);m.thinInstanceSetBuffer('color',tint,4,true)
      m.receiveShadows=true;m.isPickable=false;m.alwaysSelectAsActiveMesh=true
      if(!grass)this.shadows.addShadowCaster(m,false)
      this.scene.addMesh(m)
    }
    for(const m of box.materials)if(!this.scene.materials.includes(m))this.scene.addMaterial(m)
    for(const t of box.textures)if(!this.scene.textures.includes(t))this.scene.addTexture(t)
  }
  async machines(){                                            // approved lab buildings as a size reference
    const Y=.85,row=[['miner',2],['belt',6],['belt',10],['smelter',14],['belt',18],['constructor',22],['belt',26],['power_pole',10,-4]]
    for(const[k,x,z=1]of row){
      const box=await LoadAssetContainerAsync('/spiel/'+k+'.glb',this.scene)
      const e=box.instantiateModelsToScene(n=>n,false,{doNotInstantiate:true}),root=new TransformNode(k,this.scene)
      for(const r of e.rootNodes)r.parent=root
      root.position.set(x-4,Y,z);if(k==='belt')root.rotation.y=Math.PI/2
      for(const m of root.getChildMeshes(false)){
        if(m.name.includes('_Far')){m.setEnabled(false);continue}
        m.receiveShadows=true;this.shadows.addShadowCaster(m,false)
        if(m.material?.emissiveTexture||m.name.includes('Lamp'))m.material.emissiveIntensity=1.6
      }
    }
  }
  async take(which,suit){                                      // first-person hands with tools; poses are those of the game
    if(this.hands){this.hands.dispose();this.hands=null}
    this.which=which;if(!which)return
    const set=HANDS[which],hold=new TransformNode('Haende',this.scene);hold.parent=this.cam;hold.rotation.y=Math.PI
    const put=async(name,parent)=>{const b=await this.model(name),e=b.instantiateModelsToScene(n=>n,false,{doNotInstantiate:true})
      for(const r of e.rootNodes){r.parent=parent;for(const m of[r,...r.getChildMeshes(false)]){m.receiveShadows=true;m.alwaysSelectAsActiveMesh=true}}}
    const nodes=[]
    for(const[i,key]of['miningLeft','miningRight'].entries()){
      const[x,y,z,a,b,c]=set[key],hand=new TransformNode(key,this.scene);hand.parent=hold;hand.position.set(-x,y,z);hand.rotation.set(a,-b,-c);nodes.push(hand)
      await put(i?'handschuh_r':'handschuh_l',hand)
      const elbow=new Vector3(i?-.55:.55,-.58,.48),arm=new TransformNode('Arm',this.scene);arm.parent=hold;arm.position=elbow
      const wrist=new Vector3(-x,y,z).add(Vector3.TransformNormal(new Vector3(0,-.022,-.045),Matrix.RotationYawPitchRoll(-b,a,-c))),d=wrist.subtract(elbow),l=d.length()
      arm.rotationQuaternion=Quaternion.FromUnitVectorsToRef(Vector3.Up(),d.scale(1/l),new Quaternion());arm.scaling.y=l/.5
      await put('aermel',arm)
    }
    for(const[tool,side]of set.tools){
      const g=new TransformNode(tool,this.scene);g.parent=nodes[side];g.position.set(side?.027:-.027,-.035,.125);await put(tool,g)
      if(tool==='bohrer')await put('bohrspitze',g)
    }
    this.hands=hold
  }
  async add(spec){                                             // extra actor for a single picture
    this.infos[spec.kind]??=await json('/modelle/'+spec.kind+'.json');await this.model(spec.kind)
    const a=new Actor(this,spec.kind,spec.scale??1);a.update=t=>{if(!spec.clip)return a.stand(spec.x,spec.z,spec.heading,spec.lift);const c=a.info.clips[spec.clip]
      const[x,z,th]=spec.walk?along(spec.x,spec.z,spec.heading,spec.bend??0,(spec.clip==='Laufen'?a.info.run:a.info.speed)*t):[spec.x,spec.z,spec.heading]
      a.pose([[spec.clip,t/c+(spec.phase??0),1]]);a.stand(x,z,th,spec.lift??0,spec.kind.startsWith('figur')?0:1)}
    this.actors.push(a);this.cast(a);return a
  }
  view(v){
    this.cam.position.set(...v.eye);if(v.ground!=null)this.cam.position.y=this.height(v.eye[0],v.eye[2])+v.ground
    this.cam.setTarget(new Vector3(...v.target));this.cam.fov=(v.fov??46)*Math.PI/180
  }
  tick(t){this.t=t;for(const a of this.actors)a.update(t);for(const w of this.winds)w[0]=t;if(this.flow)this.flow[2]=t}
}
const M=new Matrix()

async function start(){
  const canvas=document.querySelector('canvas'),engine=new Engine(canvas,false,{powerPreference:'high-performance',preserveDrawingBuffer:true,stencil:false})
  const q=new URLSearchParams(location.search),w=new World(engine,canvas),fixed=q.has('fest')
  const say=document.querySelector('#stand'),names={grasland:'Grasland',wald:'Wald',gebirge:'Gebirge',wueste:'Wüste',kueste:'Küste'}
  const open=async(n,z)=>{say.textContent='Lädt '+names[n]+' …';say.hidden=false;const hold=w.which;await w.load(n,z);if(hold)await w.take(hold);say.hidden=true;run()}
  let last=0,paused=false
  const keys=new Set()
  function run(){
    engine.stopRenderLoop()
    engine.runRenderLoop(()=>{
      const now=performance.now(),dt=Math.min(.05,(now-last)/1000);last=now
      if(!fixed){
        if(!paused){w.tick(w.t+dt);for(const a of w.actors)a.scare?.(w.t,w.cam.position)}
        walk(dt)
      }
      if(w.ready)w.scene.render()
    })
  }
  const c=()=>w.cam
  function walk(dt){
    const f=c().getDirection(new Vector3(0,0,-1)),v=(keys.has('ShiftLeft')?7:2.2)*dt
    const s=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0),r=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0)
    if(!s&&!r)return
    const l=Math.hypot(f.x,f.z)||1,fx=f.x/l,fz=f.z/l,p=c().position
    p.x=clamp(p.x+(fx*s-fz*r)*v,-78,78);p.z=clamp(p.z+(fz*s+fx*r)*v,-116,40);p.y+=(Math.max(w.height(p.x,p.z),w.level-.5)+1.75-p.y)*Math.min(1,dt*12)
  }
  if(!fixed){
    const all=Object.keys(names),kinds=[null,'bohren','leer','kabel'];let v=0
    addEventListener('keydown',e=>{
      keys.add(e.code);const n=Number(e.key)
      if(n>=1&&n<=5&&w.ready)open(all[n-1],w.time)
      if(e.code==='KeyT'&&w.ready)open(w.name,w.time==='tag'?'abend':'tag')
      if(e.code==='KeyH'&&w.ready)w.take(kinds[(kinds.indexOf(w.which??null)+1)%4])
      if(e.code==='KeyP')paused=!paused
      if(e.code==='KeyC'){v=(v+1)%w.cfg.views.length;w.view(w.cfg.views[v])}
    })
    addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>keys.clear())
    canvas.addEventListener('click',()=>canvas.requestPointerLock())
    addEventListener('mousemove',e=>{if(document.pointerLockElement!==canvas||!w.ready)return
      const r=c().rotation;r.y-=e.movementX*.0022;r.x=clamp(r.x+(-e.movementY)*.0022,-1.45,1.45)})
  }
  addEventListener('resize',()=>engine.resize())
  await open(q.get('szene')??'grasland',q.get('zeit')??'tag')
  const gl=canvas.getContext('webgl2'),px=new Uint8Array(4)
  window.leben={w,open,
    async shot(s){                                              // one deterministic picture
      if(w.name!==s.szene||w.time!==s.zeit||s.extra||w.extra){engine.stopRenderLoop();await w.load(s.szene,s.zeit);w.extra=!!s.extra;if(s.leer){for(const a of w.actors)for(const m of[...a.meshes,...(a.ball?.meshes??[])])m.setEnabled(false);w.actors=[]}for(const x of s.extra??[])await w.add(x)}
      await w.take(s.haende??null);w.tick(s.t??0);w.view(s);if(s.pflanze){const[x,y,z]=w.cfg.items[s.pflanze][s.nr],[az,el,d,up]=s.von,a=az*Math.PI/180,e=el*Math.PI/180,eye=new Vector3(x+Math.sin(a)*Math.cos(e)*d,y+up+Math.sin(e)*d,z+Math.cos(a)*Math.cos(e)*d);eye.y=Math.max(eye.y,w.height(eye.x,eye.z)+.18,w.level+.3)
        w.cam.position=eye;w.cam.setTarget(new Vector3(x,y+up,z))}
      if(s.folge!=null){const a=w.actors[s.folge<0?w.actors.length+s.folge:s.folge],p=a.root.position,[az,el,d,up=.5]=s.von
        const th=(s.fest?0:2*Math.atan2(a.root.rotationQuaternion.y,a.root.rotationQuaternion.w))+az*Math.PI/180
        const eye=new Vector3(p.x+Math.sin(th)*Math.cos(el*Math.PI/180)*d,p.y+up+Math.sin(el*Math.PI/180)*d,p.z+Math.cos(th)*Math.cos(el*Math.PI/180)*d);eye.y=Math.max(eye.y,w.height(eye.x,eye.z)+.18)
        w.cam.position=eye;w.cam.setTarget(new Vector3(p.x,p.y+up,p.z))}
      if(s.spiegel){const m=MeshBuilder.CreateSphere('Spiegel',{diameter:3},w.scene),k=new PBRMaterial('Spiegel',w.scene);k.metallic=1;k.roughness=.08;m.material=k;m.position.set(...s.target)}
      await w.scene.whenReadyAsync();run()
      for(let i=0;i<(s.frames??8);i++)await new Promise(requestAnimationFrame)
      return{fps:engine.getFps()}
    },
    frame(t,v){engine.stopRenderLoop();w.tick(t);if(v)w.view(v);w.scene.render();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px)},
    speed(n=90){engine.stopRenderLoop();w.scene.render();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);const a=performance.now();for(let i=0;i<n;i++){w.tick(w.t+.016);w.scene.render()}gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);return(performance.now()-a)/n}
  }
}
start().catch(e=>{window.lebenFehler=String(e?.stack??e);console.error(e);const s=document.querySelector('#stand');s.hidden=false;s.textContent='Fehler: '+e})
