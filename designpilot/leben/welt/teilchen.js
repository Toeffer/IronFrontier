// Waterfalls, mist, steam, smoke and everything that drifts in the air or the water.  All positions are pure functions of the time.
import {Vector3,Effect,ShaderMaterial,Mesh,VertexData,VertexBuffer,Constants} from '@babylonjs/core'
import {clamp,smooth,hash,TAU,MAG} from './kugel.js'
import {NOISE} from './shader.js'
import {ID} from './system.js'

const KOPF=`precision highp float;uniform mat4 viewProjection,world;uniform vec3 eye;uniform float uZeit;`
const LICHT=`uniform vec3 uSonne,uHell,uGrund,uNebel;uniform float uDichte;
vec3 dunst(vec3 c,float d){float f=exp(-d*d*uDichte*uDichte);return mix(uNebel,c,f);}`
// Iron water falls along the lines of the field: it leaves the edge, stretches, parts in the air and swings out to both poles until it is mist.
// weg = (across -1..1, share of the way, +1 or -1: which pole, number of the fall), zug = (which way it leaves the edge, half width).  Everything asks when this water left the edge, so nothing has to be repeated.
Effect.ShadersStore.fallVertexShader=`${KOPF}uniform vec3 uFeld;attribute vec3 position,zug,mass;attribute vec4 weg;varying vec4 vW;varying vec3 vP,vQ,vL;varying vec2 vT;${NOISE}
void main(){float t=uZeit,s=weg.y,n=weg.w*91.,L=mass.x,b=mass.y,g=mass.z;vec3 U=normalize(position),M=normalize(uFeld-U*dot(uFeld,U)),Q=cross(U,M),K=normalize(cross(U,zug)); // g = where in the bundle this strand runs, -1 to 1
  float y=L*.80*(1.-pow(1.-s,1.7)),tau=(sqrt(2.+12.*y)-1.42)/6.,T=t-tau,z0=h21(vec2(g*517.,n)),z1=h21(vec2(g*913.,n+3.));                // seconds since it left the edge, and when that was
  float boe=vn(vec2(t*.23-y*.012,n))-.5,boe2=vn(vec2(t*.61-y*.03,n+7.+g*2.))-.5,schw=vn(vec2(T*.33,n+17.)),eigen=vn(vec2(T*.7,n+g*37.))-.5;
  vec3 p=position-U*y+zug*(sqrt(y)*.42*b*(.75+.6*schw+.5*(z0-.5)))+Q*((boe*.10+boe2*.05)*y)+Q*y*y*.0022;
  p+=K*(g*b*(.62+.9*s)+eigen*b*.5*min(1.,y*.15))+M*weg.z*(L*(.42+.42*z1)*pow(s,2.5)*(.80+.55*vn(vec2(T*.21,n+weg.z*5.)))+b*.32*smoothstep(0.,.25,s))+U*((z0-.5)*L*.16+eigen*L*.05)*s*s;
  vec3 z=normalize((world*vec4(p,1.)).xyz-eye),lauf=normalize((world*vec4(normalize(-U*(1.-s)+M*weg.z*(.15+1.6*s*s)),0.)).xyz),q=normalize(cross(z,lauf));
  p=(world*vec4(p,1.)).xyz;float dick=b*(.15+.17*z1*z1)*(1.-.42*s);p+=q*weg.x*dick;vQ=q;vL=lauf;vW=vec4(weg.x,y,s,n+g*31.+weg.z*3.);vT=vec2(T,z0);vP=p;gl_Position=viewProjection*vec4(p,1.);}`
Effect.ShadersStore.fallFragmentShader=`precision highp float;uniform float uZeit;uniform vec3 eye;varying vec4 vW;varying vec3 vP,vQ,vL;varying vec2 vT;${NOISE}${LICHT}
// A bundle of round, mirroring strands.  Each one necks, tears into long drops and then into beads, and the field strings the beads up in rows
void main(){float x=vW.x,s=vW.z,n=vW.w,T=vT.x,fx=fwidth(x),ph=T*(3.6+3.*vT.y)+n*17.+.9*vn(vec2(T*1.7,n)),id=floor(ph),h=h21(vec2(id,n)),br=smoothstep(.16,.52,s+.30*(vn(vec2(T*.8,n))-.5));
  float len=mix(1.30,.20+.26*h,br),u=(fract(ph)-.5)/(.5*len),bauch=sqrt(max(0.,1.-u*u))*mix(1.,step(.16,h),br)*(.72+.5*fract(h*13.)),hals=.80+.10*sin(ph*6.2832)+.08*sin(T*5.+n),r=min(1.,mix(hals,bauch,br));
  float a=smoothstep(r+fx,r-fx,abs(x))*step(.02,r)*smoothstep(0.,.35,vW.y+.05)*(1.-smoothstep(.70,1.,s));if(a<.01)discard;
  vec3 z=normalize(vP-eye),U=normalize(vP);float nx=clamp(x/max(r,.05),-1.,1.),ny=mix(.10*cos(ph*3.1)+.16*(vn(vec2(T*5.,n))-.5),clamp(u,-1.,1.)*.8,br*br);vec3 N=normalize(vQ*nx-z*sqrt(max(.02,1.-nx*nx))+vL*ny);
  vec3 R=reflect(z,N);float o=dot(R,U),f=.16+.84*pow(1.-clamp(-dot(z,N),0.,1.),3.);vec3 him=mix(uHell*1.15,uHell*vec3(.62,.80,.86),smoothstep(.1,.8,o)),bod=uGrund*vec3(.20,.10,.13);
  vec3 c=vec3(.17,.022,.055)*uHell+mix(bod,him,smoothstep(-.10,.06,o))*f;c+=uHell*(smoothstep(.93,.985,dot(R,normalize(uSonne+1e-4)))*1.6+smoothstep(.80,.97,o)*.35);
  float d=distance(vP,eye);gl_FragColor=vec4(dunst(c,d),a*smoothstep(.6,2.5,d));}`
// Soft puffs: mist at the foot of a fall, steam, smoke of the vents, smoke over the crater.
Effect.ShadersStore.wolkeVertexShader=`${KOPF}uniform vec3 uWind;attribute vec3 position;attribute vec4 art,saat;attribute vec3 oben;attribute vec2 uv;varying vec2 vU;varying vec4 vF;varying vec3 vP;${NOISE}
void main(){vec3 ob=mat3(world)*oben,po=(world*vec4(position,1.)).xyz;float lz=saat.x+uZeit*art.z,q=fract(lz),nr=floor(lz),z1=h21(vec2(nr+saat.y*57.,saat.w*91.)),z2=h21(vec2(nr*1.7+saat.w*43.,saat.y*77.)),z3=h21(vec2(nr*2.3+saat.z*31.,saat.y*19.)),boe=.45+1.1*vn(vec2(uZeit*.19-q*art.x*.01,dot(po,vec3(.011))));
  float w=z1*6.2832,r=art.y*(.35+1.5*q)*(.65+.7*z3);   // every puff is a new one
  vec3 a=normalize(cross(ob,vec3(.31,.80,.52))),b=cross(ob,a);
  vec3 p=po+ob*art.x*q*(.6+.8*z2)+(a*cos(w)+b*sin(w))*art.y*(.25+art.w*q)*z2+uWind*q*q*art.x*.35*boe;
  vec3 z=normalize(p-eye),x=normalize(cross(z,ob)),y=cross(x,z);float k=z3*6.2832+uZeit*.12*(saat.z-.5);vec2 e=uv*2.-1.;e=vec2(e.x*cos(k)-e.y*sin(k),e.x*sin(k)+e.y*cos(k));
  p+=(x*e.x+y*e.y${ID===1?'':'*.55'})*r;vU=uv*2.-1.;vF=vec4(q,z3,saat.x,0.);vP=p;gl_Position=viewProjection*vec4(p,1.);}`
Effect.ShadersStore.wolkeFragmentShader=`precision highp float;uniform vec3 eye;uniform float uZeit;uniform vec4 uTon;varying vec2 vU;varying vec4 vF;varying vec3 vP;${NOISE}${LICHT}
void main(){float r=length(vU);if(r>1.)discard;float n=fbm2(vU*1.7+vF.y*31.+vec2(0.,-uZeit*.10));float a=smoothstep(1.,.15,r+.7*(n-.5))*smoothstep(0.,.14,vF.x)*pow(1.-vF.x,1.3)*uTon.a;
  float d=distance(vP,eye);a*=smoothstep(${ID===1?'.8,4.':'5.,34.'},d);vec3 c=uTon.rgb*mix(uHell,uGrund,.45*(1.-n)*step(0.,-vU.y+.4));gl_FragColor=vec4(dunst(c,d),a);}`
// Pollen, spores, snow, ash, sparks, plankton: a box of points that is carried along with the camera.
Effect.ShadersStore.flugVertexShader=`${KOPF}uniform vec3 uTrift,uOben;uniform vec4 uArt;uniform float uPx;attribute vec3 position;attribute vec4 saat;attribute vec2 uv;varying vec2 vU;varying float vA,vS;${ID===1?'':NOISE}
void main(){float L=uArt.x,t=uZeit;vec3 w=position*L+uTrift*(t+saat.y*7.${ID===1?'':'+1.9*vn(vec2(t*.19,saat.x*2.))+.6*vn(vec2(t*.53,saat.y*5.))'})*(.6+.8*saat.x)+uArt.w*${ID===1?'vec3(sin(t*.7+saat.x*40.),sin(t*.53+saat.y*40.),cos(t*.61+saat.z*40.))':'(3.*vec3(vn(vec2(t*.31,saat.x*90.)),vn(vec2(t*.27,saat.y*90.+7.)),vn(vec2(t*.34,saat.z*90.+13.)))-1.5)'};   // on the second planet the air stirs it: gusts carry it on, none sways in time
  vec3 p=mod(w-eye,vec3(L))-L*.5;float d=length(p);vec4 q=viewProjection*vec4(eye+p,1.);float s=uArt.y*(.5+saat.z);
  vA=smoothstep(L*.5,L*.30,d)*smoothstep(.35,1.2,d)*step(saat.w,uArt.z)${ID===1?'':'*smoothstep(.16,.02,dot(p/d,uOben))'};vS=saat.x;vU=uv*2.-1.;q.xy+=vU*vec2(uPx,1.)*max(s,.0011*q.w)*(vA>0.?1.:0.);vA*=min(1.,s/(.0011*q.w));gl_Position=q;}`
Effect.ShadersStore.flugFragmentShader=`precision highp float;uniform vec4 uFarbe;uniform float uZeit;varying vec2 vU;varying float vA,vS;void main(){float r=dot(vU,vU);if(r>1.||vA<=0.)discard;float f=uFarbe.a>1.?.45+.55*sin(uZeit*(2.+3.*vS)+vS*50.):1.;gl_FragColor=vec4(uFarbe.rgb*f,vA*(1.-r)*min(uFarbe.a,1.));}`

export const netz=(scene,name,P,I,a)=>{const m=new Mesh(name,scene),v=new VertexData();v.positions=P;v.indices=I;v.applyToMesh(m);for(const[k,[d,n]]of Object.entries(a))m.setVerticesBuffer(new VertexBuffer(scene.getEngine(),d instanceof Float32Array?d:new Float32Array(d),k,{updatable:false,size:n}));m.isPickable=false;m.alwaysSelectAsActiveMesh=true;m.doNotSyncBoundingInfo=true;return m}
export const mat=(scene,art,attributes,uniforms,mode=Constants.ALPHA_COMBINE)=>{const m=new ShaderMaterial(art,scene,art,{attributes,uniforms:['viewProjection','world','eye','uZeit','uSonne','uHell','uGrund','uNebel','uDichte',...uniforms],needAlphaBlending:true});m.backFaceCulling=false;m.disableDepthWrite=true;m.alphaMode=mode;m.alpha=.999;return m}
export const ecken=[[0,0],[1,0],[1,1],[0,1]]

export class Faelle{
  constructor(w){
    this.w=w;const s=w.scene,R=w.erde.R,P=[],W=[],S=[],G=[],I=[];this.fuss=[]
    for(const[n,f]of w.dinge.faelle.entries()){
      const L=Math.min(f.tief,34+38*hash(n,3)),m=MAG.subtract(f.up.scale(Vector3.Dot(MAG,f.up))).normalize()
      for(const pol of[1,-1])for(let st=0;st<11;st++){const o=P.length/3,A=2,B=44,g=Math.max(-1,Math.min(1,(st-5)/5+.3*(hash(n,st,7)-.5)))
        for(let j=0;j<=B;j++)for(let i=0;i<A;i++){const p=f.p.add(f.up.scale(.15));P.push(p.x,p.y,p.z);W.push(i/(A-1)*2-1,(j/B)**1.25,pol,hash(n,1));S.push(f.out.x,f.out.y,f.out.z);G.push(L,f.w*.62,g);if(j&&i){const a=o+(j-1)*A+i-1;I.push(a,a+1,a+A,a+1,a+A+1,a+A)}}
        if(!st)this.fuss.push({p:f.p.add(f.up.scale(-L*.76)).add(m.scale(pol*L*.42)),oben:f.up.scale(-.35).add(m.scale(pol)).normalize(),h:L*.30,g:1.9+f.w*1.0,v:.13,weit:1.3,art:4})}}
    if(!P.length)return
    this.netz=netz(s,'Wasserfall',P,I,{weg:[W,4],zug:[S,3],mass:[G,3]});this.mat=this.netz.material=mat(s,'fall',['position','weg','zug','mass'],['uFeld']);this.netz.alphaIndex=30;this.netz.parent=w.dinge.gurt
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
const LUFT={grasland:['pollen'],wald:['pollen','sporen'],himmel:['sporen'],moor:['sporen'],steinwald:['pollen'],eis:['schnee'],gebirge:['flocken'],glut:['asche','funken'],wueste:['staub'],kristall:['glanz'],kueste:[],anger:['pollen'],forst:['pollen','sporen'],marsch:['sporen'],steppe:['pollen'],heide:['sporen'],firn:['schnee']}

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
    for(const[name,art,h,g,v,weit,n,top]of[['sinterkegel',1,9,1.5,.10,.5,8,3.4],['raucher',2,11,.9,.13,.35,9,6.2]])for(const[k,z]of w.dinge.zellen)if(k.startsWith(name))for(let i=0;i<z.n;i++){const p=new Vector3(z.pos[i*4],z.pos[i*4+1],z.pos[i*4+2]);if(!nah(p,art===2?90:220))continue;const o=p.normalizeToNew(),s=Math.hypot(z.mats[i*16+4],z.mats[i*16+5],z.mats[i*16+6]);q.push({p:p.add(o.scale(top*s)),oben:o,h:h*s,g:g*s,v,weit,art,n})}
    const kr=E.p.krater;if(kr){const kd=new Vector3(...kr.d),kp=kd.scale(R+kr.level);if(nah(kp,900))q.push({p:kp,oben:kd,h:170,g:26,v:.028,weit:.9,art:3,n:26})}
    for(const M of w.glut?.muendung??[])for(const[i,d]of M.entries()){const p=d.scale(R+.2);if(nah(p,320))q.push({p,oben:d,h:i?9:24,g:i?1.6:4.2,v:i?.13:.06,weit:i?.7:1.2,art:1,n:i?9:26})}   // the sea boils where lava runs into it
    this.schnellen??=Object.values(E.p.fluss).filter(f=>!f.hot).flatMap(f=>f.p.map((p,i)=>[p,f.level[i],i?(f.level[i-1]-f.level[i])/(Vector3.Distance(new Vector3(...p),new Vector3(...f.p[i-1]))*R):0,f.w[i]])).filter(x=>x[2]>.45)
    for(const[d,y,st,b]of this.schnellen){const o=new Vector3(...d),p=o.scale(R+y);if(nah(p,120))q.push({p,oben:o,h:1.6+st,g:.8+.5*b,v:.35,weit:.9,art:0,n:3})}
    // second planet: after the shower of the shadow the warm land gives the water back, in wisps that stand where the ground is, not where one looks
    if(this.land){const G=26,k=[c.x,c.y,c.z].map(v=>Math.round(v/G));for(let x=-5;x<6;x++)for(let y=-5;y<6;y++)for(let z=-5;z<6;z++){const i=k[0]+x,j=k[1]+y,l=k[2]+z,s=i*7919+j*104729+l*1299721,p=new Vector3(i+hash(s,1)-.5,j+hash(s,2)-.5,l+hash(s,3)-.5).scaleInPlace(G);if(Math.abs(p.length()-R)>G*.5||hash(s,4)>.8||!nah(p,125))continue
      const o=p.normalizeToNew(),h=E.height(o);if(h>.4)q.push({p:o.scale(R+h-.4),oben:o,h:2.5+7*hash(s,5),g:3.6+3.8*hash(s,6),v:.03,weit:1.5,art:4,n:7})}}
    for(const m of this.dampf)m?.dispose()
    this.dampf=this.ton.map((_,art)=>{const P=[],A=[],S=[],O=[],U=[],I=[];let k=0;for(const[j,f]of q.entries())if(f.art===art)for(let i=0;i<f.n;i++){for(const e of ecken){P.push(f.p.x,f.p.y,f.p.z);A.push(f.h,f.g,f.v*(.85+.3*hash(j,i,5)),f.weit);S.push((i+hash(j,i))/f.n,hash(j,i,2),hash(j,i,3),hash(j,i,4));O.push(f.oben.x,f.oben.y,f.oben.z);U.push(...e)}I.push(k,k+1,k+2,k,k+2,k+3);k+=4}
      if(!k)return null;const m=netz(this.w.scene,'Dampf'+art,P,I,{art:[A,4],saat:[S,4],oben:[O,3],uv:[U,2]});m.alphaIndex=31+art;if(art===4)m.parent=this.w.dinge.gurt;m.material=this.dmat[art];return m})
  }
  update(t){
    const w=this.w,c=w.cam.position,h=w.him,s=w.scene;if(!h.himmelLicht)return
    const gw=w.dinge.gurt?.w??0;if(!this.ort||Vector3.DistanceSquared(this.ort,c)>900||Math.abs(gw-(this.gw??0))>.03||this.zahl!==w.dinge.zellen.size||!!this.land!==w.regen?.dampf>.01){this.ort=c.clone();this.gw=gw;this.zahl=w.dinge.zellen.size;this.land=w.regen?.dampf>.01;this.suche(c)}
    const up=c.normalizeToNew(),e=Vector3.Cross(up,new Vector3(.31,.80,.52)).normalize(),k=h.staerke*.16*Math.max(.25,h.mu)+.30*h.nacht*.2,hell=h.himmelLicht.map((v,i)=>v*.85+h.sonnenfarbe[i]*k),grund=h.himmelLicht.map(v=>v*.55),nebel=(w.tief?w.wasser:h.dunst)??h.dunst
    const L0=w.sonne.direction.scale(-1),alle=m=>{m.setFloat('uZeit',t);m.setVector3('uSonne',L0);m.setVector3('eye',c);m.setVector3('uHell',new Vector3(...hell));m.setVector3('uGrund',new Vector3(...grund));m.setVector3('uNebel',new Vector3(...nebel));m.setFloat('uDichte',s.fogDensity);m.setMatrix('viewProjection',s.getTransformMatrix())}
    this.alle=alle;if(w.faelle?.mat){alle(w.faelle.mat);w.faelle.mat.setVector3('uFeld',MAG)}
    this.dmat.forEach((m,i)=>{alle(m);const q=i===4&&this.land?1.35:1;m.setVector4('uTon',{x:this.ton[i][0]*q,y:this.ton[i][1]*q,z:this.ton[i][2]*q,w:i===4&&this.land?.52*w.regen.dampf:this.ton[i][3]});m.setVector3('uWind',i===2?Vector3.Zero():e)})
    const alt=c.length()-w.erde.R,list=alt>140&&w.bio!=='himmel'?[]:w.tief?['plankton','blasen']:LUFT[w.bio]??[],px=s.getEngine().getRenderHeight()/s.getEngine().getRenderWidth(),n=w.tief?smooth(alt,-6,-24):h.nacht
    this.schicht.forEach((q,i)=>{const f=FLUG[list[i]];q.setEnabled(!!f);if(!f)return;const m=q.material;alle(m);const d=e.scale(f.w).add(up.scale(f.h));m.setVector3('uTrift',d);m.setVector3('uOben',up);m.setVector4('uArt',{x:f.a[0],y:f.a[1],z:f.a[2],w:f.a[3]});m.setFloat('uPx',px)
      const T=f.c.map((v,j)=>j<3?v*(f.c[3]>1?1:(hell[j]+grund[j]*.5)*.9):v),N=f.n??T,g=T.map((v,j)=>v+(N[j]-v)*n);m.alphaMode=f.c[0]<.3?Constants.ALPHA_COMBINE:Constants.ALPHA_ADD;m.setVector4('uFarbe',{x:g[0],y:g[1],z:g[2],w:g[3]})})
  }
}
