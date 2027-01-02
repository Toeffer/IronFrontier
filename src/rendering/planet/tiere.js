// The animals of the planet. Every pose is a function of time; ways are drawn on a flat patch around the herd and laid onto the sphere.
// Taken over from the design lab (designpilot/leben/welt/leben.js, feldtiere.js and zwei/tiere.js, D-114), reduced to Planet 2.
// New here: herds keep away from the factory and change their way when it grows into it.
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import '@babylonjs/core/Meshes/thinInstanceMesh'
import {clamp,smooth,mix,hash,hex,rausch,TAU} from './mathe.js'
import {Plugin} from './kern.js'
import {HAUT} from './shader.js'
import {ORT,bedeckt} from './system.js'

const V=(x,y,z)=>new Vector3(x,y,z),OBEN=V(0,1,0),um=a=>Math.atan2(Math.sin(a),Math.cos(a))
// Fur, leaves and swarms have no skin of their own, only the light of the planet
const TON={fragment:{}}
// From how far a herd is there, in metres
const WEIT={wolkenhals:280,sanftling:110,segler:260,falter:48,fischchen:45,huepfer:85,schneehase:80,firnfuchs:85,zottel:130,stelzer:120}

// A flat patch around a herd: metres to the side and ahead, laid onto the sphere
class Ort{
  constructor(erde,d,heading=0){
    this.erde=erde;this.R=erde.R;this.c=d.clone().normalize()
    let e=Vector3.Cross(new Vector3(0,1,0),this.c);if(e.length()<.05)e=Vector3.Cross(new Vector3(0,0,1),this.c);e.normalize()
    const s=Vector3.Cross(e,this.c),a=Math.cos(heading),b=Math.sin(heading)
    this.e=e.scale(a).add(s.scale(b));this.s=Vector3.Cross(this.e,this.c)
  }
  dir(x,z,out=new Vector3()){const l=Math.hypot(x,z);if(l<1e-6)return out.copyFrom(this.c);const a=l/this.R,k=Math.sin(a)/l,c=Math.cos(a)
    out.set(this.c.x*c+(this.e.x*x+this.s.x*z)*k,this.c.y*c+(this.e.y*x+this.s.y*z)*k,this.c.z*c+(this.e.z*x+this.s.z*z)*k);return out}
  local(d){const c=clamp(Vector3.Dot(d,this.c),-1,1),a=Math.acos(c),k=a<1e-6?this.R:a/Math.sin(a)*this.R;return[Vector3.Dot(d,this.e)*k,Vector3.Dot(d,this.s)*k]}
  height(x,z){return this.erde.height(this.dir(x,z,T1))}
  point(x,y,z){return this.dir(x,z).scale(this.R+y)}
  turn(x,z,v,out=new Vector3()){                               // vector of the patch -> world, at the point (x, z)
    const u=this.dir(x,z,T1),k=Vector3.Dot(this.e,u);T2.set(this.e.x-u.x*k,this.e.y-u.y*k,this.e.z-u.z*k).normalize();Vector3.CrossToRef(T2,u,T3)
    return out.set(T2.x*v.x+u.x*v.y+T3.x*v.z,T2.y*v.x+u.y*v.y+T3.y*v.z,T2.z*v.x+u.z*v.y+T3.z*v.z)}
}
const T1=new Vector3(),T2=new Vector3(),T3=new Vector3()

class Actor{
  constructor(leben,kind,ort,scale=1){
    const e=this.teile=leben.boxen[kind].instantiateModelsToScene(n=>n,false,{doNotInstantiate:true})
    this.ort=ort;this.scale=scale;this.info=leben.infos[kind]
    this.root=new TransformNode(kind,leben.s);this.root.parent=leben.wurzel;this.root.rotationQuaternion=new Quaternion()
    for(const r of e.rootNodes)r.parent=this.root
    this.meshes=e.rootNodes.flatMap(r=>r.getChildMeshes(false)).filter(m=>m.getTotalVertices())
    for(const m of this.meshes){m.alwaysSelectAsActiveMesh=true;m.receiveShadows=true;m.isPickable=false;leben.stell(m,false)}
    this.clips={};for(const g of e.animationGroups){g.stop();this.clips[g.name]={from:g.from,to:g.to,tracks:g.targetedAnimations}}
    this.root.scaling.setAll(scale)
  }
  weg(){this.teile.dispose();this.root.dispose()}
  pose(list){                                                  // [[clip, share 0..1 of the clip, weight], ...]
    const sum=new Map()
    for(const[name,u,weight]of list){
      if(weight<.001)continue
      const c=this.clips[name];if(!c)throw Error('Bewegung fehlt: '+name)
      const f=c.from+(c.to-c.from)*(u-Math.floor(u))
      for(const{animation:a,target}of c.tracks){
        const key=a.targetProperty,v=a.evaluate(f);let row=sum.get(target);if(!row)sum.set(target,row={})
        const o=row[key];if(!o)row[key]={v:v.clone(),n:weight}
        else{o.n+=weight;const k=weight/o.n;o.v=key==='rotationQuaternion'?Quaternion.Slerp(o.v,v,k):Vector3.Lerp(o.v,v,k)}
      }}
    for(const[t,row]of sum)for(const key in row)t[key]=row[key].v
  }
  stand(x,z,heading,lift=0,tilt=1){                            // on the slope under the feet
    const L=.15*this.scale,sx=Math.sin(heading),cz=Math.cos(heading),h=(a,b)=>this.ort.height(a,b)
    const f=h(x+sx*L,z+cz*L),b=h(x-sx*L,z-cz*L),r=h(x+cz*L*.4,z-sx*L*.4),l=h(x-cz*L*.4,z+sx*L*.4)
    const fwd=new Vector3(sx*2*L,(f-b)*tilt,cz*2*L).normalize(),side=new Vector3(cz*.8*L,(r-l)*tilt,-sx*.8*L).normalize()
    this.place(x,(f+b+l+r)/4+lift,z,fwd,Vector3.Cross(fwd,side).normalize())
  }
  place(x,y,z,fwd,up){                                         // height above sea level, vectors of the patch
    const right=Vector3.Cross(up,fwd).normalize(),u=Vector3.Cross(fwd,right),o=this.ort,X=o.turn(x,z,right,V1),Y=o.turn(x,z,u,V2),Z=o.turn(x,z,fwd,V3)
    this.lokal=[x,y,z];this.kurs=Math.atan2(fwd.x,fwd.z);o.dir(x,z,this.root.position).scaleInPlace(o.R+y)
    Quaternion.FromRotationMatrixToRef(Matrix.FromValues(X.x,X.y,X.z,0,Y.x,Y.y,Y.z,0,Z.x,Z.y,Z.z,0,0,0,0,1),this.root.rotationQuaternion)
  }
}
const V1=new Vector3(),V2=new Vector3(),V3=new Vector3()

// A closed way over open ground: returns at(metres) -> [x, z, heading, curvature] and its length
function rundweg(H,seed,r0,frei,nass=.3,ox=0,oz=0){
  const o=H.ort;let best=null
  for(let n=0;n<44;n++){const r=k=>hash(seed,n,k),R=r0*(.75+.6*r(1))*(1-n*.012),a2=.32*r(2),a3=.16*r(3),p2=r(4)*TAU,p3=r(5)*TAU,cx=ox+(r(6)-.5)*n*.5,cz=oz+(r(7)-.5)*n*.5,N=96,P=[]
    let bad=n*.03;for(let i=0;i<N;i++){const a=i/N*TAU,q=R*(1+a2*Math.sin(2*a+p2)+a3*Math.sin(3*a+p3)),x=cx+q*Math.cos(a),z=cz+q*Math.sin(a),h=o.height(x,z);P.push([x,z]);if(best&&bad>=best.bad)break;if(h<nass)bad+=1;if(Math.hypot(o.height(x+.8,z)-h,o.height(x,z+.8)-h)/.8>.55)bad+=.6
      for(const[u,v,w]of H.hart)if(Math.hypot(x-u,z-v)<w+frei)bad+=1;for(const[u,v]of H.fabrik)if(Math.hypot(x-u,z-v)<3.2+frei)bad+=4;for(const l of H.streams)if(Math.hypot(x-l[0],z-l[1])<l[2]+.4&&!(h>l[3]+.25))bad+=1}
    if(!best||bad<best.bad)best={bad,P};if(best.bad<.6)break}
  const P=best.P,N=P.length,L=[0];for(let i=0;i<N;i++){const a=P[i],b=P[(i+1)%N];L.push(L[i]+Math.hypot(a[0]-b[0],a[1]-b[1]))}const G=L[N]
  const punkt=s=>{s=((s%G)+G)%G;let i=Math.min(N-1,s/G*N|0);while(L[i]>s)i--;while(L[i+1]<s)i++;const f=(s-L[i])/(L[i+1]-L[i]),p=k=>P[(k+N)%N],g=k=>{const a=p(i-1)[k],b=p(i)[k],c=p(i+1)[k],d=p(i+2)[k];return b+.5*f*(c-a+f*(2*a-5*b+4*c-d+f*(3*(b-c)+d-a)))};return[g(0),g(1)]}
  return{bad:best.bad,G,at(s){const[x,z]=punkt(s),[a,b]=punkt(s+.35),[c,d]=punkt(s-.35),th=Math.atan2(a-c,b-d),[e,f]=punkt(s+.9),h2=Math.atan2(e-a,f-b);let k=h2-th;k=Math.atan2(Math.sin(k),Math.cos(k))/.8;return[x,z,th,k]}}
}
const rampe=(x,T,a,b)=>x<=0?0:x<a?x*x/(2*a):x<T-b?x-a/2:x<T?T-b-a/2+(b-(T-x)**2/b)/2:T-a/2-b/2   // way at unit speed with soft start and stop

const ZWEITES=['sanftling','wolkenhals']               // these have a second coat
class Herde{
  constructor(l,H){this.l=l;this.H=H;this.ort=H.ort;this.kind=H.h.kind;this.s=H.h.seed;this.n=H.h.n;this.r=(...k)=>hash(this.s,...k);this.meshes=[];this.list=[];this.t0=null;this.tz=0;this.dunkel=0;this.fin=0}
  wesen(scale){this.list=Array.from({length:this.n},(_,i)=>({a:Object.assign(new Actor(this.l,ZWEITES.includes(this.kind)&&i%2?this.kind+'_b':this.kind,this.ort,scale(i)),{kind:this.kind})}));this.meshes=this.list.flatMap(q=>q.a.meshes)}
  weg(){for(const q of this.list)q.a.weg?.();for(const m of this.eigene??[]){m.material.dispose();m.dispose()}}   // not the textures: the light of the sky belongs to all
  // own time, which passes slower at night, and what the light does here: dark, and how far the sister stands before the sun
  zeit(t){const l=this.l,dt=this.t0==null||Math.abs(t-this.t0)>.6?null:t-this.t0;this.sprung=dt==null;this.dt=dt??0;this.t0=t;this.dunkel=smooth(-Vector3.Dot(this.ort.c,l.sonne),.0,.14)
    const c=this.ort.c,R=this.ort.R;this.fin=this.dunkel>.5?0:bedeckt([c.x*R,c.y*R,c.z*R],l.phi);this.tz=dt==null?t:this.tz+dt*(1-(this.halt??0));return this.tz}
  spieler(){const c=this.l.auge,[x,z]=this.ort.local(c.normalizeToNew());return[x,c.length()-this.ort.R,z]}
}
const gleich=(alt,ziel,rate,dt,sofort)=>sofort?ziel:alt+clamp(ziel-alt,-rate*dt,rate*dt)

// Grazers go in a line behind the oldest, stop and eat, and go on.  When the shadow comes they close a ring with the young inside, all heads turned outwards, and wait for the light.
class Weidende extends Herde{
  constructor(l,H,o){super(l,H);this.o=o;this.wesen(i=>i===this.n-1&&this.n>2?o.jung:o.gross*(.92+.16*this.r(30+i)));this.bahnen();this.ph=this.r(3)*400;this.k=0;this.halt=0;this.q=this.list.map((_,i)=>({s:0,x:0,z:0}));this.versatz=this.list.map((_,i)=>(this.r(40+i)-.5)*o.breite)}
  bahnen(){const o=this.o;this.pfad=this.l.weg(this.pfad,rundweg(this.H,this.s,o.kreis,o.frei+o.breite*.5,.6))}
  wege(){return[this.pfad]}
  // way of number i at the time z: walks W seconds, eats E seconds, more or less, and nobody quite in step with the one in front
  lauf(i,z){const o=this.o,v=this.list[0].a.info.speed*o.gross*o.tempo,W=o.geht,E=o.frisst,T=W+E,q=z+.2*T*rausch(z/T*.8,this.s,9)+Math.min(1.2,.3*o.abstand/v)*(2*rausch(z*.11,this.s,20+i)-1)+this.ph-i*o.nach,c=Math.floor(q/T),u=q-c*T;return[(c*rampe(W,W,1.4,1.4)+rampe(Math.min(u,W),W,1.4,1.4))*v-i*o.abstand,u<W?Math.min(1,u/1.0,(W-u)/1.0):0,Math.max(0,u-W)]}
  update(t){
    const z=this.zeit(t),o=this.o,sofort=this.sprung,cam=this.spieler();
    if(o.scheu&&cam&&this.mitte&&!sofort){const d=Math.hypot(cam[0]-this.mitte[0],cam[2]-this.mitte[1]);this.angst=cam[1]<9&&d<o.scheu*(this.angst?1.6:1)}else if(sofort)this.angst=false   // like musk oxen: the ring stands as long as somebody is near
    const ring=this.fin>.35||this.angst?1:0;this.k=gleich(this.k,ring,1/o.ringzeit,this.dt,sofort);this.halt=this.k>0?1:this.dunkel*.7;const k=smooth(this.k);let mx=0,mz=0;const P=this.list.map((_,i)=>{const[s,g,e]=this.lauf(i,z),[x,zz,th]=this.pfad.at(s),b=this.versatz[i];const p=[x+Math.cos(th)*b,zz-Math.sin(th)*b,th,s,g,e];mx+=p[0]/this.n;mz+=p[1]/this.n;return p});this.mitte=[mx,mz]
    for(let i=0;i<this.n;i++){const a=this.list[i].a,p=P[i],q=this.q[i],jung=i===this.n-1&&this.n>2,w=i/(this.n-(this.n>2?1:0))*TAU+this.ph,rr=jung?0:o.ringweite*a.scale,rx=mx+Math.sin(w)*rr,rz=mz+Math.cos(w)*rr
      const x=mix(p[0],rx,k),zz=mix(p[1],rz,k),geht=this.k>0&&this.k<1,dx=rx-p[0],dz=rz-p[1],L=Math.hypot(dx,dz),wegd=this.k>0?k*L:0,da=Math.abs(wegd-(q.w??0));q.w=wegd
      let th=p[2];if(this.k>0){const lauf=Math.atan2(dx,dz)+(ring?0:Math.PI),e=smooth(this.k,0,.18),f=smooth(this.k,.80,1);th=p[2]+um(lauf-p[2])*(ring?e:1-smooth(1-this.k,.82,1));th=th+um((jung?w+2:w)-th)*f}
      const tempo=this.dt?da/this.dt:0,g=this.k>0?clamp(tempo/.5,0,1)*(geht?1:0):p[4],sp=a.info.schritt*a.scale,uhr=z+3*rausch(z*.17,this.s,40+i)+i*2.3+this.ph
      q.f=(q.f??0)+(this.k>0?da/sp:0);const gehen=p[3]/sp+q.f,rest=a.info.clips.Fressen,wach=a.info.clips.Wachen,ruhe=(1-g)
      const kw=wach?smooth(this.k,.4,.9)+ (1-smooth(this.k,.4,.9))*this.dunkel*.8:0;a.pose([['Gehen',gehen,Math.max(g,.002)],['Fressen',(uhr*(1-.6*this.dunkel))/rest,ruhe*(1-kw)],...(wach?[['Wachen',(t+3*rausch(t*.17,this.s,60+i))/wach+i*.37,ruhe*kw]]:[])]);a.stand(x,zz,th,0,o.neig??1)}
  }
}
// Share of the way at the share t of a leap: pushing off, flying at an even speed, coming to rest over the feet that stand.  The same numbers as SATZ in tierbau.py, so no foot slides.
const SATZ=[.14,.30,.72,.98]
function satz(t){const[a,b,c,d]=SATZ,g=(b-a)/2+(c-b)+(d-c)/2;return t<=a?0:t<=b?(t-a)**2/(2*(b-a))/g:t<=c?((b-a)/2+t-b)/g:t<=d?1-(d-t)**2/(2*(d-c))/g:1}
// Hoppers sit, look round, and then come some leaps, at once or in two goes, each of its own mind and never at the same time as before; whoever comes near drives them on
class Huepfende extends Herde{
  constructor(l,H){super(l,H);this.wesen(i=>.8+.45*this.r(30+i));this.bahnen();this.eile=this.list.map(()=>0)}
  bahnen(){this.pf=this.list.map((_,i)=>{const a=i*2.4,q=1.5+1.4*Math.sqrt(i);return this.l.weg(this.pf?.[i],rundweg(this.H,this.s+i*7,4+3*this.r(50+i),.3,.4,Math.cos(a)*q,Math.sin(a)*q))})}
  wege(){return this.pf}
  update(t){const z=this.zeit(t);this.halt=.75*this.dunkel+(this.fin>.6?.9*(1-this.dunkel):0);const cam=this.spieler()
    for(let i=0;i<this.n;i++){const a=this.list[i].a,L=a.info.clips.Springen,sitz=2.5+5*this.r(60+i),n=3+Math.floor(this.r(70+i)*3),T=sitz+n*L,q=z+this.eile[i]+this.r(80+i)*T,c=Math.floor(q/T),z_=k=>hash(this.s+i*13,c,k),m=Math.floor(z_(1)*(n+1)),vor=sitz*(.08+.8*z_(2)),halt=(sitz-vor)*.8*z_(3),b=q-c*T-vor,e=b-m*L,u=b<0?-1:e<0?b:e<halt?-1:Math.min(e-halt+m*L,n*L),fertig=b>=0&&e>=0&&(e<halt||e-halt>=(n-m)*L)?(e<halt?m:n):0,g=u<0||fertig===n?0:1,j=g?Math.min(n-1,Math.floor(u/L)):fertig,v=g?Math.min(1,u/L-j):0,f=satz(v),weit=a.info.schritt*a.scale,s=(c*n+j+f)*weit,[x,zz,th]=this.pf[i].at(s)
      if(cam&&this.dt&&!g){const d=Math.hypot(cam[0]-x,cam[2]-zz);if(d<5)this.eile[i]+=this.dt*(6-d)*2}
      const h=s=>{const[x,z]=this.pf[i].at(s);return this.ort.height(x,z)},s0=(c*n+j)*weit,hoch=v>0&&v<1?Math.max(0,mix(h(s0),h(s0+weit),f)-h(s)):0;a.pose([['Springen',Math.min(.999,v),Math.max(g,.002)],['Fressen',(z+2.5*rausch(z*.2,this.s,40+i))/a.info.clips.Fressen+this.r(20+i),1-g]]);a.stand(x,zz,th,hoch)}}
}
// A flock is one shape that bends: all follow the same way through the air, each a little later, and in a turn they show their silver side together
class Ziehende extends Herde{
  constructor(l,H){super(l,H);this.wesen(i=>1.15+.25*this.r(30+i));this.hoch=16+16*this.r(4);this.rad=26+16*this.r(5);this.frei=Math.max(0,this.ort.height(0,0),...Array.from({length:240},(_,i)=>{const m=this.mitte(i/120*Math.PI*this.rad/7.5),k=[1,.7,1.3,.85,1.15][i%5];return this.ort.height(m.x*k,m.z*k)}));this.p=this.list.map((_,i)=>{const r=Math.sqrt(i/this.n)*4.6,a=i*2.4;return[Math.cos(a)*r*1.5,(this.r(i,6)-.5)*2.4,Math.sin(a)*r]})}
  mitte(u){u=.92*u+.5*rausch(u*.08,this.s,7);const a=u*7.5/this.rad+this.s%7,R=this.rad*(1+.26*Math.sin(2*a+1.3)+.10*Math.cos(3*a+.4));return V(R*Math.sin(a),this.hoch+5*Math.sin(a*1.7+2)+3*Math.sin(a*.6),R*Math.cos(a))}
  update(t){const z=this.zeit(t);this.halt=0
    for(let i=0;i<this.n;i++){const a=this.list[i].a,p=this.p[i],u=z-(p[2]+5)*.06,c=this.mitte(u),d=this.mitte(u+.25),e=this.mitte(u+.5),f=d.subtract(c),l=f.length(),g=e.subtract(d);f.scaleInPlace(1/l);const kr=um(Math.atan2(g.x,g.z)-Math.atan2(f.x,f.z))/.25,q=V(f.z,0,-f.x).normalize(),wog=1.1*(rausch(z*.24,i,this.s)-.5)+.3*(rausch(z*.8,i,this.s+5)-.5)
      const x=c.x+q.x*(p[0]+wog)+f.x*p[2]*.4,zz=c.z+q.z*(p[0]+wog)+f.z*p[2]*.4,y=Math.max(this.frei+c.y+p[1]+1.3*(rausch(z*.4,i,this.s+9)-.5),this.ort.height(x,zz)+4),schraeg=clamp(-kr*1.35,-1.25,1.25),auf=V(q.x*-Math.sin(schraeg),Math.cos(schraeg),q.z*-Math.sin(schraeg)),gl=smooth(rausch(z*.21-i*.10,this.s,6)*.75+rausch(z*.5,i,this.s+13)*.25,.46,.62)*(f.y<.10?1:.2)
      a.pose([['Fliegen',z/a.info.clips.Fliegen*(.94+.12*this.r(i,8))+i*.37,1-gl],['Gleiten',z/3+i*.2,gl]]);a.place(x,y,zz,f,auf)}}
}
// Waders step through the shallow water, each on a way of its own, and read the mud
class Watende extends Herde{
  constructor(l,H){super(l,H);this.wesen(i=>.92+.2*this.r(30+i));const o=this.ort;this.pf=this.list.map((_,i)=>this.bahn(o,i))}
  bahn(o,i){let best=null;for(let n=0;n<60;n++){const r=k=>hash(this.s+i*31,n,k),w=r(1)*TAU,q=r(2)*7,x=Math.cos(w)*q,z=Math.sin(w)*q,th=r(3)*TAU,L=2.5+3.5*r(4);let bad=n*.02;for(let k=0;k<=8;k++){const h=o.height(x+Math.sin(th)*L*k/8,z+Math.cos(th)*L*k/8);bad+=h<-.42?2+(-h):h>.7?1:0}
      for(const b of this.belegt??[])bad+=Math.max(0,2.2-Math.hypot(b[0]-x,b[1]-z));if(!best||bad<best[0])best=[bad,x,z,th,L]}(this.belegt??=[]).push([best[1],best[2]]);return best.slice(1)}
  update(t){const z=this.zeit(t);this.halt=.8*this.dunkel
    for(let i=0;i<this.n;i++){const a=this.list[i].a,[x,zz,th0,L]=this.pf[i],v=a.info.speed*a.scale*.8,G=L/v+1.2,E=a.info.clips.Fressen,W=1.6,T=2*(G+E+W),q=z+.25*T*rausch(z/T*1.3,this.s,30+i)+this.r(i,3)*T,u=((q%T)+T)%T,h=u<T/2?0:1,b=u-h*T/2,d=rampe(Math.min(b,G),G,.6,.6)*v,full=rampe(G,G,.6,.6)*v,s=Math.min(d,full)
      const dreh=smooth(b,G+E,G+E+W),th=th0+(h+dreh)*Math.PI,ds=h?full-s:s,g=b<G?Math.min(1,b/.4,(G-b)/.4):b>G+E?Math.sin(Math.PI*clamp((b-G-E)/W,0,1)):0
      a.pose([['Gehen',(s+(b>G+E?(b-G-E)*.5:0))/(a.info.schritt*a.scale),Math.max(g,.002)],['Fressen',clamp((b-G)/E,0,.999),1-g]]);const X=x+Math.sin(th0)*ds,Z=zz+Math.cos(th0)*ds;a.stand(X,Z,th,0,.3)}}
}

// ---------------------------------------------------------------- the smallest are one drawing for a whole swarm
const F=Object.fromEntries(Object.entries({rand:'#241a26',weiss:'#f7f0dc',rose:'#e58fa0',gelb:'#f2c14a',blau:'#6f8fe0',silber:'#c9d8dc',ruecken:'#4f98a6',bauch:'#e9efe6',streif:'#f0a24a'}).map(([k,v])=>[k,hex(v)]))
function netz(name,l,P,C,I,rauh=.6){const s=l.s,m=new Mesh(name,s),v=new VertexData(),N=[];VertexData.ComputeNormals(P,I,N);Object.assign(v,{positions:P,indices:I,normals:N,colors:C});v.applyToMesh(m);const q=new PBRMaterial(name,s);q.metallic=0;q.roughness=rauh;q.backFaceCulling=false;q.twoSidedLighting=true;q.specularIntensity=.5;q.albedoColor=new Color3(.62,.62,.62);new Plugin(q,'Schwarm',{},{},TON);m.material=q;m.alwaysSelectAsActiveMesh=true;m.isPickable=false;m.receiveShadows=true;l.stell(m);return m}
class Schwarm extends Herde{
  puffer(m,n){const b=new Float32Array(n*16);m.thinInstanceSetBuffer('matrix',b,16,false);this.meshes.push(m);(this.eigene??=[]).push(m);return b}
  orte(){this.list=Array.from({length:this.n},()=>({a:{root:{position:V(0,0,0)},lokal:[0,0,0],kurs:0,scale:1,kind:this.kind,pose(){},meshes:[]}}))}
  setz(b,k,x,y,z,X,Y,Z,s){const o=this.ort,i=k*16;o.turn(x,z,X,A);o.turn(x,z,Y,B);o.turn(x,z,Z,C);o.dir(x,z,D).scaleInPlace(o.R+y);b[i]=A.x*s;b[i+1]=A.y*s;b[i+2]=A.z*s;b[i+4]=B.x*s;b[i+5]=B.y*s;b[i+6]=B.z*s;b[i+8]=C.x*s;b[i+9]=C.y*s;b[i+10]=C.z*s;b[i+12]=D.x;b[i+13]=D.y;b[i+14]=D.z;b[i+15]=1}
  merke(i,x,y,z,kurs){const a=this.list[i].a;a.lokal=[x,y,z];a.kurs=kurs;this.ort.dir(x,z,a.root.position).scaleInPlace(this.ort.R+y)}
}
const A=V(0,0,0),B=V(0,0,0),C=V(0,0,0),D=V(0,0,0)
// Butterflies: from flower to flower, wings shut while they sit; in the hour of the shadow all of them sit
class Flatternde extends Schwarm{
  constructor(l,H){super(l,H);this.orte();const c=[F.weiss,F.gelb,F.rose,F.blau][this.s%4],P=[],K=[],I=[],mal=(a,b,t)=>a.map((x,k)=>x+(b[k]-x)*t)
    // a wing: a rounded outline from the shoulder, dark veins, a dark hem with a row of light spots, on the hind wing an eye
    const flug=(rand,col,auge)=>{const o=P.length/3,M=rand.length*3-2,R=[.14,.34,.54,.70,.82,.90,.96,1],um=k=>{const f=k/3,n=Math.min(rand.length-2,Math.floor(f)),u=f-n,q=d=>rand[clamp(n+d,0,rand.length-1)];return[0,1].map(e=>{const[a,b,c,d]=[q(-1)[e],q(0)[e],q(1)[e],q(2)[e]];return .5*(2*b+(c-a)*u+(2*a-5*b+4*c-d)*u*u+(3*b-a-3*c+d)*u*u*u)})}
      for(let r=0;r<R.length;r++)for(let k=0;k<M;k++){const[x,z]=um(k),f=R[r];P.push(x*f,.0035*Math.sin(f*Math.PI)*(1+.5*Math.cos(k*2.1)),z*f+rand[0][1]*.2*(1-f));let c=mal(mal(col,F.rand,.55),col,smooth(f,.1,.5));if(k%3===1&&f<.85)c=mal(c,F.rand,.38);if(f>.80)c=F.rand;if(r===5&&k%3===2)c=F.weiss;if(auge){const d=Math.hypot(k-M*.55,(r-3)*1.6);c=d<.9?F.blau:d<2.1?F.rand:c}K.push(...c,1)}
      for(let r=1;r<R.length;r++)for(let k=1;k<M;k++){const a=o+(r-1)*M+k-1,b=a+M;I.push(a,b,a+1,a+1,b,b+1)}}
    flug([[.004,.014],[.026,.044],[.054,.060],[.069,.050],[.064,.030],[.050,.012],[.028,.001],[.004,.002]],c);flug([[.004,.003],[.030,.003],[.049,-.006],[.055,-.022],[.047,-.038],[.031,-.048],[.016,-.042],[.004,-.016]],c.map((x,i)=>x*.8+F.rose[i]*.15),true)
    const o=P.length/3,L=[[.026,.0015],[.020,.0040],[.013,.0030],[.004,.0050],[-.010,.0036],[-.030,.0012]];for(const[z,r]of L)for(let k=0;k<5;k++){const a=k/5*TAU;P.push(Math.cos(a)*r,Math.sin(a)*r-.001,z);K.push(...mal(F.rand,c,k===1||k===2?.25:0),1)}
    for(let n=1;n<L.length;n++)for(let k=0;k<5;k++){const a=o+(n-1)*5+k,b=o+(n-1)*5+(k+1)%5;I.push(a,a+5,b,b,a+5,b+5)}
    for(const e of[-1,1]){const n=P.length/3;P.push(e*.001,.003,.024,e*.0022,.003,.024,e*.014,.013,.050,e*.0155,.0125,.052);for(let k=0;k<4;k++)K.push(...F.rand,1);I.push(n,n+1,n+2,n+1,n+3,n+2)}
    this.m=netz('falter',l,P,K,I);this.b=this.puffer(this.m,this.n*2)}
  update(t){const z=this.zeit(t),still=Math.max(this.dunkel,smooth(this.fin,.3,.8)),o=this.ort
    for(let i=0;i<this.n;i++){const r=k=>this.r(i,k),S=9+6*r(1),uhr=(this.uhr??=[]),q=uhr[i]=uhr[i]==null||this.sprung?z+r(2)*S:uhr[i]+(still>.3&&uhr[i]/S-Math.floor(uhr[i]/S)<.35?0:this.dt),c=Math.floor(q/S),u=(q-c*S)/S,pkt=c=>{const a=hash(this.s+i,c,5)*TAU,d=1+6*hash(this.s+i,c,6);return[Math.cos(a)*d,Math.sin(a)*d]},p=pkt(c),n=pkt(c+1),auf=.10+.45*hash(this.s+i,c,7),f=smooth(u,auf,auf+.30+(.70-auf)*hash(this.s+i,c,8)),fl=Math.sin(Math.PI*f)
      const at=f=>{const e=Math.sin(Math.PI*f);return[mix(p[0],n[0],f)+e*1.3*(rausch(t*.8,i,this.s+1)-.5),mix(p[1],n[1],f)+e*1.3*(rausch(t*.7,i,this.s+2)-.5)]},[x,zz]=at(f),h=Math.max(0,o.height(x,zz)),y=h+.34+.12*r(4)+fl*(.7+.5*r(3))+fl*.35*(rausch(t*2.6,i,this.s+3)-.5),th=Math.atan2(n[0]-p[0],n[1]-p[1])+fl*1.8*(rausch(t*.75,i,this.s+4)-.5)
      const schlag=fl>.03?.95*Math.sin(t*(17+5*r(5))+i*2)+.15:1.40-1.15*smooth(rausch(t*.45,i,this.s+5),.45,.85)*(1-still),fx=Math.sin(th),fz=Math.cos(th),Z=V(fx,.15,fz).normalize(),s=1.5+.8*r(7)
      for(const w of[-1,1]){const cw=Math.cos(schlag),sw=Math.sin(schlag),X=V(fz*w*cw,sw,-fx*w*cw),Y=V(-fz*w*sw,cw,fx*w*sw);this.setz(this.b,i*2+(w>0?1:0),x,y,zz,X,Y,Z,s)}this.merke(i,x,y,zz,th)}
    this.m.thinInstanceBufferUpdated('matrix')}
}
// Small fish: one way for all, each with a place in the shape
class Schwimmende extends Schwarm{
  constructor(l,H){super(l,H);this.orte();const P=[],K=[],I=[],N=14,R=12,gelb=this.s%3===0,mi=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t),k=c=>K.push(...c,1),hoch=u=>.036*Math.sin(Math.PI*Math.min(1,.05+.95*u**.72))**.80+.0065*smooth(u,.75,1)
    // the body: high and narrow, thin before the tail, a dark back, one band along the side, a pale belly, bars behind the gills
    for(let j=0;j<=N;j++){const u=j/N,z=.12-.21*u,h=j?hoch(u):.002,w=h*(.50-.22*u);for(let i=0;i<R;i++){const a=i/R*TAU,c=Math.cos(a);P.push(Math.sin(a)*w,c*h-.002,z);const band=Math.max(0,1-Math.abs(c-.12)/.34),kieme=Math.abs(u-.30)<.04?.45:1;k(mi(mi(F.bauch,F.ruecken,smooth(c,-.25,.55)),gelb?F.streif:F.silber,band*.85).map(x=>x*kieme*(.86+.14*((j*7+i*3)%5)/4)))}}
    for(let j=0;j<N;j++)for(let i=0;i<R;i++){const a=j*R+i,b=j*R+(i+1)%R;I.push(a,a+R,b,b,a+R,b+R)}
    // fins with rays: every second point is darker; the tail is forked, one fin stands on the back, one below, two at the sides
    const fl=gelb?F.streif:F.ruecken,flosse=l=>{const o=P.length/3;l.forEach(([x,y,z],i)=>{P.push(x,y,z);k(fl.map(c=>c*(i%2?1.25:.75)))});for(let i=0;i<l.length-2;i++)i%2?I.push(o+i+1,o+i,o+i+2):I.push(o+i,o+i+1,o+i+2)}
    for(const e of[-1,1])flosse([[0,e*.007,-.086],[0,0,-.090],[0,e*.030,-.118],[0,e*.010,-.112],[0,e*.052,-.142],[0,e*.030,-.132]])
    flosse([[0,.024,.050],[0,.050,.030],[0,.030,.022],[0,.056,.002],[0,.027,-.006],[0,.046,-.030],[0,.015,-.040]]);flosse([[0,-.026,.000],[0,-.046,-.016],[0,-.020,-.022],[0,-.036,-.042],[0,-.010,-.048]])
    for(const e of[-1,1])flosse([[e*.013,-.008,.052],[e*.034,-.004,.026],[e*.013,-.016,.046],[e*.030,-.022,.022]])
    // the eye: a round pupil in a pale ring, standing a little out of the head
    for(const e of[-1,1]){const u=.145,z=.12-.21*u,x=hoch(u)*(.50-.22*u)*.92,o=P.length/3;P.push(e*(x+.0042),.006,z);k([.012,.012,.02]);for(const[r,d,c]of[[.0052,.0040,[.012,.012,.02]],[.0054,.0040,F.weiss],[.0085,.0008,F.weiss]])for(let i=0;i<10;i++){const a=i/10*TAU;P.push(e*(x+d),.006+Math.sin(a)*r,z+Math.cos(a)*r);k(c)}
      for(let i=0;i<10;i++){const n=(i+1)%10;I.push(o,o+1+i,o+1+n);for(const q of[1,11])I.push(o+q+i,o+q+10+i,o+q+n,o+q+n,o+q+10+i,o+q+10+n)}}
    this.m=netz('fischchen',l,P,K,I,.32);this.m.material.albedoColor.set(1.5,1.5,1.5);this.b=this.puffer(this.m,this.n)
    const tief=this.ort.height(0,0);this.y=clamp(tief*.5,-6,-1.1);this.R=[7,5,3.5,2.2].find(r=>Array.from({length:16},(_,i)=>this.ort.height(Math.cos(i*.39)*r*1.5,Math.sin(i*.39)*r*1.5)).every(h=>h<this.y-.7))??1.6
    this.p=Array.from({length:this.n},(_,i)=>{const b=Math.cbrt(this.r(i,1)),a=this.r(i,2)*TAU,q=this.r(i,3)*2-1,w=Math.sqrt(1-q*q);return[b*w*Math.cos(a)*.55,b*q*.35,b*w*Math.sin(a)*1.25]})}
  update(t){const z=this.zeit(t);this.halt=0;const R=this.R,m=u=>{const a=(u+2.6*rausch(u*.11,this.s,8))*.55/R*1.6+this.s%7;return[R*(Math.sin(a)+.25*Math.sin(2*a+1)),R*(Math.cos(a)+.25*Math.cos(1.7*a))]},eng=.50+.85*rausch(z*.13,this.s,3)
    for(let i=0;i<this.n;i++){const p=this.p[i],u=z+p[2]*1.1,[x0,z0]=m(u),[x1,z1]=m(u+.3),th=Math.atan2(x1-x0,z1-z0),c=Math.cos(th),s=Math.sin(th),b=p[0]*eng+.34*(rausch(z*.4,i,this.s)-.5),x=x0+c*b,zz=z0-s*b,y=clamp(this.y+p[1]*eng+.40*(rausch(z*.3,i,this.s+2)-.5),this.ort.height(x,zz)+.25,-.35),w=th+.22*Math.sin(z*9+i*1.9),Z=V(Math.sin(w),.08*Math.sin(z*.8+i),Math.cos(w)).normalize(),X=Vector3.Cross(OBEN,Z).normalize(),Y=Vector3.Cross(Z,X)
      this.setz(this.b,i,x,y,zz,X,Y,Z,.8+.5*this.r(i,7));this.merke(i,x,y,zz,th)}
    this.m.thinInstanceBufferUpdated('matrix')}
}
const ARTEN={
  sanftling:(l,H)=>new Weidende(l,H,{gross:1,jung:.55,kreis:15,frei:1.1,tempo:1,geht:13,frisst:18,nach:.9,abstand:2.5,breite:1.0,ringzeit:7,ringweite:1.7}),
  wolkenhals:(l,H)=>new Weidende(l,H,{gross:1,jung:.5,kreis:17,frei:2.4,tempo:1,geht:22,frisst:30,nach:2.5,abstand:8.5,breite:2.5,ringzeit:16,ringweite:4.2,neig:.35}),
  // those of the firn live like their models here: musk oxen close the ring, a fox trots and listens for what runs under the snow, hares sit and leap
  zottel:(l,H)=>new Weidende(l,H,{gross:1,jung:.5,kreis:15,frei:1.3,tempo:1,geht:12,frisst:24,nach:1.3,abstand:2.9,breite:1.6,ringzeit:5,ringweite:2.0,scheu:14}),
  firnfuchs:(l,H)=>new Weidende(l,H,{gross:1.1,jung:.8,kreis:9,frei:.5,tempo:1,geht:15,frisst:9,nach:1.7,abstand:2.6,breite:1.2,ringzeit:5,ringweite:.8}),
  schneehase:(l,H)=>new Huepfende(l,H),huepfer:(l,H)=>new Huepfende(l,H),segler:(l,H)=>new Ziehende(l,H),stelzer:(l,H)=>new Watende(l,H),falter:(l,H)=>new Flatternde(l,H),fischchen:(l,H)=>new Schwimmende(l,H)}

// Every herd has a clock of its own that hurries and dawdles: they stop to look and set off again. Nobody may dawdle in the air.
const takt=(h,t)=>h.kind==='segler'?t:t+5*rausch(t*.05,h.seed,71)+1.1*rausch(t*.21,h.seed,72)
const P1=new Vector3()
export class Tiere{
  /**
   * stell puts a mesh into the light of the planet, werfer takes those that throw a shadow, fabrik(ort, metres) returns the
   * places of the factory near a herd as [x, z] of its patch.
   */
  constructor(scene,erde,wurzel,dinge,stell,werfer,fabrik){Object.assign(this,{s:scene,e:erde,wurzel,d:dinge,stell,werfer,fabrik});this.boxen={};this.infos={};this.aktiv=new Map();this.zeit=dinge.zeit;this.auge=new Vector3();this.blick=new Vector3(0,0,1);this.sonne=new Vector3(0,1,0);this.phi=0;this.t=0;this.winkel=.96}
  async art(kind){return this.boxen['_'+kind]??=(async()=>{
    if(kind==='falter'||kind==='fischchen')return
    const[box,info]=await Promise.all([this.d.modell(kind),fetch(ORT+'modelle/'+kind+'.json').then(r=>r.ok?r.json():Promise.reject(Error(kind+' fehlt')))]);this.infos[kind]=info
    for(const m of box.materials){
      if(m.name.startsWith('Fell_'))m.twoSidedLighting=false   // a tuft is lit like the skin it grows from, from both sides
      if(m.name.startsWith('Haar')){m.backFaceCulling=false;m.twoSidedLighting=false;m.specularIntensity=.25;m.subSurface.isTranslucencyEnabled=true;m.subSurface.translucencyIntensity=.35;m.subSurface.useAlbedoToTintTranslucency=true;m.subSurface.tintColor=new Color3(1,1,1)}
      if(/^(Haar|Laub|Glut|Glas)/.test(m.name))new Plugin(m,'Fell',{},{},TON);else new Plugin(m,'Haut',{hArt:[80,.4,.4,0],hBasis:this.zeit},{},HAUT)}
    this.boxen[kind]=box})()}
  // A way that replaces another one is taken over slowly, so that nobody jumps.
  weg(alt,neu){if(!alt)return neu;const t0=this.t;return{...neu,at:s=>{const k=smooth((this.t-t0)/14),b=neu.at(s);if(k>=1)return b;const a=alt.at(s);return[mix(a[0],b[0],k),mix(a[1],b[1],k),a[2]+um(b[2]-a[2])*k,b[3]]}}}
  async herde(h){                                              // turns a herd of the map into animals with their own ways
    await Promise.all([h.kind,...ZWEITES.includes(h.kind)?[h.kind+'_b']:[]].map(k=>this.art(k)));const ort=new Ort(this.e,new Vector3(...h.d),hash(h.seed,1)*TAU),y=ort.height(0,0),H={h,ort,y,hart:this.d.harte(ort.point(0,y,0),28).map(([a,b,c,r])=>[...ort.local(V(a,b,c).normalize()),r]),streams:[],list:[],fabrik:this.fabrik(ort,70)}
    for(const f of Object.values(this.e.p.fluss))f.p.forEach((p,i)=>{const d=new Vector3(...p);if(Vector3.Distance(d,ort.c)*this.e.R<36)H.streams.push([...ort.local(d),f.w[i]+.8])})
    for(const q of Object.values(this.e.p.seen)){const d=new Vector3(...q.d);if(Vector3.Distance(d,ort.c)*this.e.R<70)H.streams.push([...ort.local(d),q.r*1.6,q.level])}
    H.list.push(ARTEN[h.kind](this,H));if(!this.platz(H)){this.los(H);H.list=[]}
    return H
  }
  // whether a herd finds a way that does not lead through the factory
  platz(H){const a=H.list[0],in_=(x,z)=>H.fabrik.some(([u,v])=>Math.hypot(x-u,z-v)<3.2);return!H.fabrik.length||(a.wege?a.wege().every(w=>{for(let s=0;s<w.G;s+=1.5){const[x,z]=w.at(s);if(in_(x,z))return false}return true}):a.kind!=='stelzer'||a.pf.every(([x,z])=>!in_(x,z)))}
  // The factory has changed: who walks where it stands now takes another way or leaves.
  gebaut(){for(const[h,H]of this.aktiv){if(!H)continue;H.fabrik=this.fabrik(H.ort,70);if(!H.list.length){if(!H.fabrik.length)this.aktiv.delete(h);continue}if(this.platz(H))continue;const a=H.list[0];a.bahnen?.();const t=this.t;this.t+=20;const gut=this.platz(H);this.t=t;if(!gut){this.los(H);H.list=[]}}}
  wirft(H,an){if((H.wirft??false)===an)return;H.wirft=an;for(const a of H.list)for(const m of a.meshes)an?this.werfer.addShadowCaster(m,false):this.werfer.removeShadowCaster(m,false)}
  // Herds wake up when the player comes near and vanish far behind.
  async sammle(warten=false){
    const R=this.e.R,jobs=[];for(const h of this.e.p.herden){const d=Vector3.Distance(P1.set(h.d[0],h.d[1],h.d[2]).scaleInPlace(R+h.y),this.auge),r=WEIT[h.kind]
      if(d<r&&!this.aktiv.has(h)){this.aktiv.set(h,null);jobs.push(this.herde(h).then(H=>{if(!this.aktiv.has(h))return this.los(H);this.aktiv.set(h,H);this.rang(H)},e=>console.warn(h.kind+' fehlt: '+e.message)))}
      else if(d>r*1.25&&this.aktiv.get(h)?.list.length){   // one without room stays noted: the search for a way costs up to 0.4 s
       const H=this.aktiv.get(h);this.aktiv.delete(h);this.los(H)}
      const H=this.aktiv.get(h);if(H)this.rang(H)}
    if(warten)await Promise.all(jobs)
  }
  // How far a herd is, and whether it throws a shadow: shadows of small bodies far away cost more than they show.
  rang(H){const{kind,d,y}=H.h;H.fern=Vector3.Distance(P1.set(d[0],d[1],d[2]).scaleInPlace(this.e.R+y),this.auge);this.wirft(H,H.fern<(kind==='wolkenhals'?110:/^(huepfer|schneehase|firnfuchs)$/.test(kind)?25:50))}
  los(H){this.wirft(H,false);for(const a of H.list)a.weg()}
  // Far animals move every second or third frame, herds outside the picture are not drawn and move every eighth: their place depends on the time alone, so they are right again at once when the look turns to them.
  sicht(H){const v=H.ort.c.scaleToRef(H.ort.R+H.y,P1).subtractInPlace(this.auge),d=v.length(),r=H.h.kind==='segler'?75:30;return d<r+20||Vector3.Dot(v,this.blick)/d>Math.cos(Math.min(Math.PI,this.winkel+Math.asin(Math.min(1,r/d))))}
  update(t){this.t=t;const bild=Math.floor(t*60);for(const H of this.aktiv.values()){if(!H)continue;const da=this.sicht(H),n=!da?8:H.fern>110?6:H.fern>70?4:H.fern>30?2:1;if(H.da===da&&n>1&&Math.abs(t-H.t)<.09&&(bild+H.h.seed)%n)continue;H.t=t;if(H.da!==da){H.da=da;for(const a of H.list)for(const m of a.meshes)m.setEnabled(da)}const z=takt(H.h,t);for(const a of H.list)a.update(z)}}
}
