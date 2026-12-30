// Rain of iron: filings fall out of the clouds, but not straight down.  They run along the lines of the field: upright near the magnetic poles, slanting further off, and close to the magnetic equator they pass overhead without ever landing.
import {Vector3,Effect,Constants} from '@babylonjs/core'
import {hash,smooth,clamp,TAU,MAG} from './kugel.js'
import {NOISE} from './shader.js'
import {netz,mat,ecken} from './teilchen.js'

const X=Vector3.Cross(MAG,new Vector3(0,1,0)).normalize(),Y=Vector3.Cross(MAG,X),v3=v=>`vec3(${[v.x,v.y,v.z].map(q=>q.toFixed(6)).join(',')})`
const OBEN=1304+262,GANG=.0021
// showers: angle from the magnetic pole, around it, radius (all in radians), way they drift
const SCHAUER=Array.from({length:15},(_,i)=>[.30+2.55*((i*.754877)%1),(i*.61803%1)*TAU,.066+.050*hash(i,71),(i%3?1:-1)*(.7+.6*hash(i,72))])
const wach=(i,t)=>smooth(Math.sin(t*.017*(1+.5*hash(i,73))+hash(i,74)*TAU),-.35,.25)

const FELDLINIE=`const vec3 MM=${v3(MAG)},MX=${v3(X)},MY=${v3(Y)};
vec3 linie(float th,float ph,float r){float s=sin(th),q=asin(clamp(s*sqrt(r/${OBEN.toFixed(1)}),0.,1.));if(th>1.5708)q=3.14159-q;return r*(MM*cos(q)+(MX*cos(ph)+MY*sin(ph))*sin(q));}`
Effect.ShadersStore.schleierVertexShader=`precision highp float;uniform mat4 viewProjection;uniform vec3 eye;uniform float uZeit;uniform vec4 uRuf;attribute vec3 position;attribute vec4 zelle,lage;varying vec4 vS;varying vec3 vP;${FELDLINIE}
void main(){float ph=zelle.y+uZeit*${GANG}*zelle.w+position.x+uRuf.x,th=zelle.x+position.y+uRuf.y,r=mix(1298.,${OBEN.toFixed(1)},lage.x);vec3 p=linie(th,ph,r),t=normalize(linie(th,ph,r+4.)-p),z=p-eye;
  p+=normalize(cross(t,z))*lage.y*lage.z*(1.25-.5*lage.x);vS=vec4(lage.x,lage.y,lage.w,position.z);vP=p;gl_Position=viewProjection*vec4(p,1.);}`
Effect.ShadersStore.schleierFragmentShader=`precision highp float;uniform vec3 eye,uHell,uGrund,uNebel;uniform float uZeit,uDichte;uniform vec4 uTon;varying vec4 vS;varying vec3 vP;${NOISE}
void main(){float d=distance(vP,eye),x=vS.y,s=vS.x;float f=vn(vec2(x*7.+vS.z*50.,s*2.2+uZeit*.42+vS.z*9.))*.6+vn(vec2(x*23.+vS.z*90.,s*5.+uZeit*.95))*.4;
  float a=smoothstep(.47,.80,f)*(1.-x*x)*(1.-x*x)*smoothstep(1.,.80,s)*(.45+.55*smoothstep(.0,.35,s))*vS.w*smoothstep(18.,70.,d)*exp(-d*uDichte*.55);
  vec3 c=mix(vec3(.035,.028,.045),vec3(.34,.20,.16),pow(f,4.))*(uHell*.5+uGrund*.5)+vec3(.20,.16,.42)*uTon.x*pow(f,4.);gl_FragColor=vec4(mix(c,uNebel,1.-exp(-d*uDichte*.35)),clamp(a*mix(1.05,.72,uTon.y),0.,.9));}`
Effect.ShadersStore.spanVertexShader=`precision highp float;uniform mat4 viewProjection;uniform vec3 eye,uFall;uniform float uZeit;uniform vec4 uTon;attribute vec3 position;attribute vec4 saat;attribute vec2 uv;varying vec4 vS;
void main(){float L=30.;vec3 w=position*L+uFall*uZeit*(9.+5.*saat.x),p=mod(w-eye,vec3(L))-L*.5;float d=length(p);vec3 q=normalize(cross(uFall,p));float b=max(.010,d*.0012);
  p+=uFall*(uv.y-.5)*(.7+1.7*saat.y)+q*(uv.x-.5)*b*2.;vS=vec4(uv,saat.z,smoothstep(L*.5,L*.32,d)*smoothstep(.4,1.3,d)*step(saat.w,uTon.y)*min(1.,.010/b*3.));gl_Position=viewProjection*vec4(eye+p,1.);if(vS.w<=0.)gl_Position=vec4(2.,2.,2.,1.);}`
Effect.ShadersStore.spanFragmentShader=`precision highp float;uniform vec3 uHell,uGrund;uniform float uZeit;uniform vec4 uTon;varying vec4 vS;
void main(){float x=1.-abs(vS.x*2.-1.),y=sin(vS.y*3.14159),g=pow(.5+.5*sin(uZeit*(9.+14.*vS.z)+vS.z*90.),6.);vec3 c=mix(vec3(.07,.06,.09),mix(vec3(.95,.62,.30),vec3(.55,.50,1.),step(.5,fract(vS.z*7.))),.18+.82*g)*(uHell+uGrund*.5);c+=vec3(.5,.42,1.2)*g*uTon.x;gl_FragColor=vec4(c,x*y*vS.w*(.7+.3*g));}`

export class Regen{
  constructor(w){
    this.w=w;const s=w.scene;this.k=0;this.nass=0;this.ruf=[0,0,-1]
    {const n=5200,P=[],S=[],U=[],I=[];for(let i=0;i<n;i++){const p=[hash(i,81),hash(i,82),hash(i,83)],q=[hash(i,84),hash(i,85),hash(i,86),hash(i,87)];for(const e of ecken){P.push(...p);S.push(...q);U.push(...e)}const o=i*4;I.push(o,o+1,o+2,o,o+2,o+3)}
      const m=this.nah=netz(s,'Eisenregen',P,I,{saat:[S,4],uv:[U,2]});m.alphaIndex=42;m.material=mat(s,'span',['position','saat','uv'],['uFall','uTon']);m.setEnabled(false)}
    {const P=[],Z=[],L=[],I=[],N=16;this.anteil=[];SCHAUER.forEach((c,i)=>{for(let k=0;k<30;k++){const a=k*2.4,r=c[2]*Math.sqrt((k+.5)/30),dt=Math.cos(a)*r,dp=Math.sin(a)*r/Math.max(.25,Math.sin(c[0])),b=15+17*hash(i,k,3);for(let j=0;j<=N;j++)for(const e of[-1,1]){this.anteil.push(i);P.push(dp,dt,0);Z.push(...c);L.push(j/N,e,b,hash(i,k,4))}for(let j=0;j<N;j++){const o=P.length/3-2*(N+1)+j*2;I.push(o,o+1,o+2,o+1,o+3,o+2)}}})
      const m=this.fern=netz(s,'Regenschleier',P,I,{zelle:[Z,4],lage:[L,4]});this.P=new Float32Array(P);m.setVerticesData('position',this.P,true);m.alphaIndex=28;m.material=mat(s,'schleier',['position','zelle','lage'],['uTon','uRuf'])}
  }
  // how hard it rains at a place: follow its line of the field up to the clouds and see whether a shower is there
  ort(p){const r=p.length(),u=p.scale(1/r),m=Vector3.Dot(u,MAG),q=Math.min(1,Math.sqrt(1-m*m)*Math.sqrt(OBEN/r));return[m>0?Math.asin(q):Math.PI-Math.asin(q),Math.atan2(Vector3.Dot(u,Y),Vector3.Dot(u,X)),Math.sqrt(1-m*m)*Math.sqrt(OBEN/r)<1]}
  // for pictures: put the shower that is nearest anyway over a place
  rufe(p,t,[dp,dt]){let[th,ph]=this.ort(p);ph+=dp;th+=dt;const i=SCHAUER.reduce((a,c,j)=>Math.abs(c[0]-th)<Math.abs(SCHAUER[a][0]-th)?j:a,0),c=SCHAUER[i];this.ruf=[ph-c[1]-t*GANG*c[3],th-c[0],i];this.t2=null}
  staerke(p,t){const[th,ph,da]=this.ort(p),[rp,rt,ri]=this.ruf;let k=0;if(!da)return 0
    SCHAUER.forEach((c,i)=>{const d=Math.acos(clamp(Math.cos(th)*Math.cos(c[0]+rt)+Math.sin(th)*Math.sin(c[0]+rt)*Math.cos(ph-c[1]-rp-t*GANG*c[3]),-1,1));k=Math.max(k,smooth(d,c[2]*1.05,c[2]*.55)*(i===ri?1:wach(i,t)))});return k}
  update(t){
    const w=this.w,c=w.cam.position,h=w.him,alt=c.length()-w.erde.R;if(!h.himmelLicht||!w.teil.alle)return
    const dt=this.t0==null||Math.abs(t-this.t0)>.6?null:Math.max(0,t-this.t0);this.t0=t;this.k=w.tief||alt>250?0:this.staerke(c,t)
    this.nass=dt==null?this.k:clamp(this.nass+dt*(this.k>.05?.07*this.k:-.012));w.puls[2]=this.nass
    const u=c.normalizeToNew(),m=Vector3.Dot(u,MAG),s=Math.sqrt(1-m*m),q=MAG.subtract(u.scale(m)).scale(1/Math.max(s,1e-3)),v=m<0?1:-1,fall=q.scale(-v*s).subtract(u.scale(2*Math.abs(m))).normalize(),ton={x:h.nacht,y:this.k,z:0,w:0},[rx,ry,ri]=this.ruf;this.richtung=[fall.x,fall.y,fall.z,this.k]   // a dipole: across s, along 2 m
    this.nah.setEnabled(this.k>.02);if(this.k>.02){const n=this.nah.material;w.teil.alle(n);n.setVector3('uFall',fall);n.setVector4('uTon',ton)}
    this.fern.setEnabled(!w.tief&&alt<900);if(!this.fern.isEnabled())return
    if(!(Math.abs(t-this.t2)<1)){this.t2=t;const a=SCHAUER.map((_,i)=>i===ri?1:wach(i,t));for(let i=0;i<this.anteil.length;i++)this.P[i*3+2]=a[this.anteil[i]];this.fern.updateVerticesData('position',this.P)}
    const n=this.fern.material;w.teil.alle(n);n.setVector4('uTon',ton);n.setVector4('uRuf',{x:rx,y:ry,z:0,w:0})
  }
}
