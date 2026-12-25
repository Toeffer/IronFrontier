// Waterfalls, mist, steam, smoke and everything that drifts in the air or the water.  All positions are pure functions of the time.
import {Vector3,Effect,ShaderMaterial,Mesh,VertexData,VertexBuffer,Constants} from '@babylonjs/core'
import {clamp,smooth,hash,TAU} from './kugel.js'
import {NOISE} from './shader.js'

const KOPF=`precision highp float;uniform mat4 viewProjection,world;uniform vec3 eye;uniform float uZeit;`
const LICHT=`uniform vec3 uSonne,uHell,uGrund,uNebel;uniform float uDichte;
vec3 dunst(vec3 c,float d){float f=exp(-d*d*uDichte*uDichte);return mix(uNebel,c,f);}`
Effect.ShadersStore.fallVertexShader=`${KOPF}attribute vec3 position;attribute vec4 weg;attribute vec3 seite;varying vec4 vW;varying vec3 vP;
void main(){float t=uZeit,y=weg.y;vec3 p=position+seite*(.05+.012*y)*weg.x*(.6+.4*sin(y*.35-t*4.+weg.w*9.))+seite*.02*y*sin(y*.11-t*1.3+weg.w*20.)*.35;vW=weg;p=(world*vec4(p,1.)).xyz;vP=p;gl_Position=viewProjection*vec4(p,1.);}`
Effect.ShadersStore.fallFragmentShader=`precision highp float;uniform float uZeit;uniform vec3 eye;varying vec4 vW;varying vec3 vP;${NOISE}${LICHT}
void main(){float x=vW.x,y=vW.y,q=vW.z,t=uZeit;                 // across -1..1, metres below the edge, share of the whole fall
  float v=sqrt(1.+y*.9)*3.2;                                   // the pattern stretches as the water gets faster
  vec2 s=vec2(x*2.6+vW.w*37.,sqrt(y+1.)*2.4-t*2.1);
  float n=fbm2(s*vec2(1.6,.9))*.55+fbm2(s*vec2(4.7,1.7)+7.)*.45,z=vn(s*vec2(9.,3.));
  float rand=1.-smoothstep(.45,1.,abs(x)+.35*(n-.5)),dicht=mix(1.,.40,smoothstep(.05,.9,q));
  float a=smoothstep(1.-dicht,1.45-dicht*.8,n+.25*z)*rand*(1.-smoothstep(.72,1.,q))*smoothstep(0.,.4,y+.2);
  vec3 c=mix(vec3(.42,.62,.66),vec3(.93,.97,1.),smoothstep(.35,.75,n+.3*z));c*=uHell;float d=distance(vP,eye);
  a*=smoothstep(.6,2.5,d);gl_FragColor=vec4(dunst(c,d),clamp(a,0.,1.)*.92);}`
// Soft puffs: mist at the foot of a fall, steam, smoke of the vents, smoke over the crater.
Effect.ShadersStore.wolkeVertexShader=`${KOPF}uniform vec3 uWind;attribute vec3 position;attribute vec4 art,saat;attribute vec3 oben;attribute vec2 uv;varying vec2 vU;varying vec4 vF;varying vec3 vP;
void main(){vec3 ob=mat3(world)*oben,po=(world*vec4(position,1.)).xyz;float q=fract(saat.x+uZeit*art.z);float w=saat.y*6.2832,r=art.y*(.35+1.5*q);
  vec3 a=normalize(cross(ob,vec3(.31,.80,.52))),b=cross(ob,a);
  vec3 p=po+ob*art.x*q+(a*cos(w)+b*sin(w))*art.y*(.25+art.w*q)*saat.z+uWind*q*q*art.x*.35;
  vec3 z=normalize(p-eye),x=normalize(cross(z,ob)),y=cross(x,z);float k=saat.w*6.2832+uZeit*.12*(saat.z-.5);vec2 e=uv*2.-1.;e=vec2(e.x*cos(k)-e.y*sin(k),e.x*sin(k)+e.y*cos(k));
  p+=(x*e.x+y*e.y)*r;vU=uv*2.-1.;vF=vec4(q,saat.w,saat.x,0.);vP=p;gl_Position=viewProjection*vec4(p,1.);}`
Effect.ShadersStore.wolkeFragmentShader=`precision highp float;uniform vec3 eye;uniform float uZeit;uniform vec4 uTon;varying vec2 vU;varying vec4 vF;varying vec3 vP;${NOISE}${LICHT}
void main(){float r=length(vU);if(r>1.)discard;float n=fbm2(vU*1.7+vF.y*31.+vec2(0.,-uZeit*.10));float a=smoothstep(1.,.15,r+.7*(n-.5))*smoothstep(0.,.14,vF.x)*pow(1.-vF.x,1.3)*uTon.a;
  float d=distance(vP,eye);a*=smoothstep(.8,4.,d);vec3 c=uTon.rgb*mix(uHell,uGrund,.45*(1.-n)*step(0.,-vU.y+.4));gl_FragColor=vec4(dunst(c,d),a);}`
// Pollen, spores, snow, ash, sparks, plankton: a box of points that is carried along with the camera.
Effect.ShadersStore.flugVertexShader=`${KOPF}uniform vec3 uTrift,uOben;uniform vec4 uArt;uniform float uPx;attribute vec3 position;attribute vec4 saat;attribute vec2 uv;varying vec2 vU;varying float vA,vS;
void main(){float L=uArt.x,t=uZeit;vec3 w=position*L+uTrift*(t+saat.y*7.)*(.6+.8*saat.x)+uArt.w*vec3(sin(t*.7+saat.x*40.),sin(t*.53+saat.y*40.),cos(t*.61+saat.z*40.));
  vec3 p=mod(w-eye,vec3(L))-L*.5;float d=length(p);vec4 q=viewProjection*vec4(eye+p,1.);float s=uArt.y*(.5+saat.z);
  vA=smoothstep(L*.5,L*.30,d)*smoothstep(.35,1.2,d)*step(saat.w,uArt.z);vS=saat.x;vU=uv*2.-1.;q.xy+=vU*vec2(uPx,1.)*max(s,.0011*q.w)*(vA>0.?1.:0.);vA*=min(1.,s/(.0011*q.w));gl_Position=q;}`
Effect.ShadersStore.flugFragmentShader=`precision highp float;uniform vec4 uFarbe;uniform float uZeit;varying vec2 vU;varying float vA,vS;void main(){float r=dot(vU,vU);if(r>1.||vA<=0.)discard;float f=uFarbe.a>1.?.45+.55*sin(uZeit*(2.+3.*vS)+vS*50.):1.;gl_FragColor=vec4(uFarbe.rgb*f,vA*(1.-r)*min(uFarbe.a,1.));}`

export const netz=(scene,name,P,I,a)=>{const m=new Mesh(name,scene),v=new VertexData();v.positions=P;v.indices=I;v.applyToMesh(m);for(const[k,[d,n]]of Object.entries(a))m.setVerticesBuffer(new VertexBuffer(scene.getEngine(),d instanceof Float32Array?d:new Float32Array(d),k,{updatable:false,size:n}));m.isPickable=false;m.alwaysSelectAsActiveMesh=true;m.doNotSyncBoundingInfo=true;return m}
export const mat=(scene,art,attributes,uniforms,mode=Constants.ALPHA_COMBINE)=>{const m=new ShaderMaterial(art,scene,art,{attributes,uniforms:['viewProjection','world','eye','uZeit','uSonne','uHell','uGrund','uNebel','uDichte',...uniforms],needAlphaBlending:true});m.backFaceCulling=false;m.disableDepthWrite=true;m.alphaMode=mode;m.alpha=.999;return m}
export const ecken=[[0,0],[1,0],[1,1],[0,1]]

export class Faelle{
  constructor(w){
    this.w=w;const s=w.scene,R=w.erde.R,P=[],W=[],S=[],I=[];this.fuss=[]
    for(const[n,f]of w.dinge.faelle.entries()){
      const L=Math.min(f.tief,34+38*hash(n,3)),frei=true,seite=Vector3.Cross(f.up,f.out).normalize();
      for(let k=0;k<2;k++){const o=P.length/3,A=7,B=30,q=k?f.out.scale(.8).add(seite.scale(.5)).normalize():seite
        for(let j=0;j<=B;j++){const y=L*(j/B)**1.5,aus=1.5*Math.min(1,Math.sqrt(y)*.35)*f.w*.5,b=f.w*(.55+.010*y)*(k?.75:1)
          for(let i=0;i<A;i++){const x=i/(A-1)*2-1,p=f.p.add(f.up.scale(-y+.15)).add(f.out.scale(aus)).add(q.scale(x*b));P.push(p.x,p.y,p.z);W.push(x,y,frei?j/B:j/B*.70,hash(n,k));S.push(q.x,q.y,q.z);if(j&&i){const a=o+(j-1)*A+i-1;I.push(a,a+1,a+A,a+1,a+A+1,a+A)}}}}
      this.fuss.push({p:f.p.add(f.up.scale(-L*(frei?.8:.985))).add(f.out.scale(.7*f.w)),oben:f.up,h:frei?6:5,g:2.2+f.w*1.1,v:.16,weit:1.5,art:4},{p:f.p.add(f.up.scale(-L*.5)).add(f.out.scale(.7*f.w)),oben:f.up,h:-L*.35,g:1.3+f.w*.6,v:.10,weit:.6,art:4})}
    if(!P.length)return
    this.netz=netz(s,'Wasserfall',P,I,{weg:[W,4],seite:[S,3]});this.mat=this.netz.material=mat(s,'fall',['position','weg','seite'],[]);this.netz.alphaIndex=30;this.netz.parent=w.dinge.gurt
  }
  update(){}
}

const FLUG={                                                   // box, size, share, wobble | drift: along the wind, up | colour by day, glow at night
  pollen:{a:[26,.011,.20,.5],w:.35,h:.05,c:[1.0,.92,.62,.75],n:[.35,1.5,1.0,1.6]},
  sporen:{a:[24,.016,.42,.8],w:.22,h:.10,c:[.85,.98,.85,.7],n:[.30,1.9,1.3,1.8]},
  schnee:{a:[30,.017,1,.35],w:1.5,h:-1.1,c:[1,1,1,.92]},
  flocken:{a:[30,.013,.16,.4],w:1.1,h:-.7,c:[1,1,1,.8]},
  asche:{a:[28,.018,.42,.5],w:.7,h:-.25,c:[.16,.14,.14,.8]},
  funken:{a:[24,.012,.22,.9],w:.8,h:1.1,c:[5.0,1.1,.10,1.6],n:[7.0,1.6,.16,1.7]},
  staub:{a:[30,.009,.55,.3],w:3.4,h:.1,c:[.95,.72,.46,.5]},
  glanz:{a:[26,.010,.16,.3],w:.2,h:.08,c:[1.5,1.6,1.9,1.5],n:[1.2,1.6,2.6,1.6]},
  plankton:{a:[18,.007,.7,.4],w:.10,h:.02,c:[.45,.72,.70,.6],n:[.2,.9,1.1,1.5]},
  blasen:{a:[20,.016,.10,.12],w:.05,h:.75,c:[.75,1.05,1.1,.55]}}
const LUFT={grasland:['pollen'],wald:['pollen','sporen'],himmel:['sporen'],moor:['sporen'],steinwald:['pollen'],eis:['schnee'],gebirge:['flocken'],glut:['asche','funken'],wueste:['staub'],kristall:['glanz'],kueste:[]}

export class Teilchen{
  constructor(w){
    this.w=w;const s=w.scene,n=1600,P=[],S=[],U=[],I=[];
    for(let i=0;i<n;i++){const p=[hash(i,1),hash(i,2),hash(i,3)],q=[hash(i,4),hash(i,5),hash(i,6),hash(i,7)];for(const e of ecken){P.push(...p);S.push(...q);U.push(...e)}const o=i*4;I.push(o,o+1,o+2,o,o+2,o+3)}
    this.schicht=[0,1].map(k=>{const m=netz(s,'Flug'+k,P,I,{saat:[S,4],uv:[U,2]});m.alphaIndex=40+k;m.material=mat(s,'flug',['position','saat','uv'],['uTrift','uOben','uArt','uPx','uFarbe'],Constants.ALPHA_ADD);m.setEnabled(false);return m})
    this.dampf=[null,null,null,null,null]
    this.ton=[[1,1,1,.34],[1,1,1,.30],[.035,.035,.045,.85],[.16,.13,.13,.55],[1,1,1,.34]]
    this.dmat=this.ton.map(()=>mat(s,'wolke',['position','art','saat','oben','uv'],['uTon','uWind']))
  }
  // Which puffs are near: feet of the falls, geysers, vents, the crater, rapids.
  suche(c){
    const w=this.w,E=w.erde,R=E.R,q=[],nah=(p,r)=>Vector3.DistanceSquared(p,c)<r*r;
    {const g=w.dinge.gurt,k=g?c.rotateByQuaternionToRef(g.zurueck,new Vector3()):c;for(const f of w.faelle?.fuss??[])if(Vector3.DistanceSquared(f.p,k)<330**2)q.push({...f,n:7})}
    for(const[name,art,h,g,v,weit,n,top]of[['sinterkegel',1,9,1.5,.10,.5,8,2.5],['raucher',2,11,.9,.13,.35,9,6.2]])for(const[k,z]of w.dinge.zellen)if(k.startsWith(name))for(let i=0;i<z.n;i++){const p=new Vector3(z.pos[i*4],z.pos[i*4+1],z.pos[i*4+2]);if(!nah(p,art===2?90:220))continue;const o=p.normalizeToNew(),s=Math.hypot(z.mats[i*16+4],z.mats[i*16+5],z.mats[i*16+6]);q.push({p:p.add(o.scale(top*s)),oben:o,h:h*s,g:g*s,v,weit,art,n})}
    const kr=E.p.krater,kd=new Vector3(...kr.d),kp=kd.scale(R+kr.level);if(nah(kp,900))q.push({p:kp,oben:kd,h:170,g:26,v:.028,weit:.9,art:3,n:26})
    this.schnellen??=Object.values(E.p.fluss).filter(f=>!f.hot).flatMap(f=>f.p.map((p,i)=>[p,f.level[i],i?(f.level[i-1]-f.level[i])/(Vector3.Distance(new Vector3(...p),new Vector3(...f.p[i-1]))*R):0,f.w[i]])).filter(x=>x[2]>.45)
    for(const[d,y,st,b]of this.schnellen){const o=new Vector3(...d),p=o.scale(R+y);if(nah(p,120))q.push({p,oben:o,h:1.6+st,g:.8+.5*b,v:.35,weit:.9,art:0,n:3})}
    for(const m of this.dampf)m?.dispose()
    this.dampf=this.ton.map((_,art)=>{const P=[],A=[],S=[],O=[],U=[],I=[];let k=0;for(const[j,f]of q.entries())if(f.art===art)for(let i=0;i<f.n;i++){for(const e of ecken){P.push(f.p.x,f.p.y,f.p.z);A.push(f.h,f.g,f.v*(.85+.3*hash(j,i,5)),f.weit);S.push((i+hash(j,i))/f.n,hash(j,i,2),hash(j,i,3),hash(j,i,4));O.push(f.oben.x,f.oben.y,f.oben.z);U.push(...e)}I.push(k,k+1,k+2,k,k+2,k+3);k+=4}
      if(!k)return null;const m=netz(this.w.scene,'Dampf'+art,P,I,{art:[A,4],saat:[S,4],oben:[O,3],uv:[U,2]});m.alphaIndex=31+art;if(art===4)m.parent=this.w.dinge.gurt;m.material=this.dmat[art];return m})
  }
  update(t){
    const w=this.w,c=w.cam.position,h=w.him,s=w.scene;if(!h.himmelLicht)return
    const gw=w.dinge.gurt?.w??0;if(!this.ort||Vector3.DistanceSquared(this.ort,c)>900||Math.abs(gw-(this.gw??0))>.03||this.zahl!==w.dinge.zellen.size){this.ort=c.clone();this.gw=gw;this.zahl=w.dinge.zellen.size;this.suche(c)}
    const up=c.normalizeToNew(),e=Vector3.Cross(up,new Vector3(.31,.80,.52)).normalize(),k=h.staerke*.16*Math.max(.25,h.mu)+.30*h.nacht*.2,hell=h.himmelLicht.map((v,i)=>v*.85+h.sonnenfarbe[i]*k),grund=h.himmelLicht.map(v=>v*.55),nebel=(w.tief?w.wasser:h.dunst)??h.dunst
    const alle=m=>{m.setFloat('uZeit',t);m.setVector3('eye',c);m.setVector3('uHell',new Vector3(...hell));m.setVector3('uGrund',new Vector3(...grund));m.setVector3('uNebel',new Vector3(...nebel));m.setFloat('uDichte',s.fogDensity);m.setMatrix('viewProjection',s.getTransformMatrix())}
    this.alle=alle;if(w.faelle?.mat)alle(w.faelle.mat)
    this.dmat.forEach((m,i)=>{alle(m);m.setVector4('uTon',{x:this.ton[i][0],y:this.ton[i][1],z:this.ton[i][2],w:this.ton[i][3]});m.setVector3('uWind',i===2?Vector3.Zero():e)})
    const alt=c.length()-w.erde.R,list=alt>140&&w.bio!=='himmel'?[]:w.tief?['plankton','blasen']:LUFT[w.bio]??[],px=s.getEngine().getRenderHeight()/s.getEngine().getRenderWidth(),n=w.tief?smooth(alt,-6,-24):h.nacht
    this.schicht.forEach((q,i)=>{const f=FLUG[list[i]];q.setEnabled(!!f);if(!f)return;const m=q.material;alle(m);const d=e.scale(f.w).add(up.scale(f.h));m.setVector3('uTrift',d);m.setVector3('uOben',up);m.setVector4('uArt',{x:f.a[0],y:f.a[1],z:f.a[2],w:f.a[3]});m.setFloat('uPx',px)
      const T=f.c.map((v,j)=>j<3?v*(f.c[3]>1?1:(hell[j]+grund[j]*.5)*.9):v),N=f.n??T,g=T.map((v,j)=>v+(N[j]-v)*n);m.alphaMode=f.c[0]<.3?Constants.ALPHA_COMBINE:Constants.ALPHA_ADD;m.setVector4('uFarbe',{x:g[0],y:g[1],z:g[2],w:g[3]})})
  }
}
