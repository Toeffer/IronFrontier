// What is solid: the real shape of trunks, rocks, mountains and buildings.  A ball that touches them is told how to get out.
import {Vector3} from '@babylonjs/core'
import {clamp} from './kugel.js'

const WEICH=/^(Laub|Glut|Blitz)$/,DUENN=/^(Film|Eishaut)$/              // leaves and lights give way; a skin has no inside and stops from both sides
const SANFT=/^(straehne|spanschwarm|nadelschwarm|sandschreiber)$/          // ribbons, clouds and what dives into the sand are no obstacle
const HART2=/^(sanftling|wolkenhals|huepfer|stelzer|zottel|firnfuchs|schneehase)$/                    // the walkers of the second planet
const DIN=(i,j,k)=>i+512+(j+512)*1024+(k+512)*1048576

// The triangles of a model in a grid, so that a ball only asks the few around it.  rein: matrix into the coordinates of the model
function gitter(netze,rein){
  const P=[],zwei=[],lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9]
  for(const m of netze){
    if(!m.getTotalVertices()||WEICH.test(m.material?.name))continue
    const v=m.getVerticesData('position').slice(),n=m.getVerticesData('normal').slice(),ix=m.getIndices(),M=rein&&m.computeWorldMatrix(true).multiply(rein)
    if(M)for(let i=0;i<v.length;i+=3){Vector3.TransformCoordinatesFromFloatsToRef(v[i],v[i+1],v[i+2],M,T).toArray(v,i);Vector3.TransformNormalFromFloatsToRef(n[i],n[i+1],n[i+2],M,T).toArray(n,i)}
    for(let t=0;t<ix.length;t+=3){
      const[a,b,c]=[ix[t]*3,ix[t+1]*3,ix[t+2]*3],e=[0,1,2].map(q=>v[b+q]-v[a+q]),f=[0,1,2].map(q=>v[c+q]-v[a+q]),N=[e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0]]
      if(Math.hypot(...N)<1e-9)continue;const aus=N.reduce((s,x,q)=>s+x*(n[a+q]+n[b+q]+n[c+q]),0)<0   // the outside is where the normals of the corners point
      for(const o of aus?[a,c,b]:[a,b,c])for(let q=0;q<3;q++){const x=v[o+q];P.push(x);lo[q]=Math.min(lo[q],x);hi[q]=Math.max(hi[q],x)}
      zwei.push(DUENN.test(m.material?.name))}}
  const g=clamp(Math.max(...hi.map((h,q)=>h-lo[q]))/40,.5,1.5),z=new Map()
  for(let t=0;t<zwei.length;t++){const o=t*9,A=[0,1,2].map(q=>Math.floor(Math.min(P[o+q],P[o+3+q],P[o+6+q])/g)),B=[0,1,2].map(q=>Math.floor(Math.max(P[o+q],P[o+3+q],P[o+6+q])/g))
    const e=[0,1,2].map(q=>P[o+3+q]-P[o+q]),f=[0,1,2].map(q=>P[o+6+q]-P[o+q]),N=[e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0]],l=Math.hypot(...N)
    for(let i=A[0];i<=B[0];i++)for(let j=A[1];j<=B[1];j++)for(let k=A[2];k<=B[2];k++){if(Math.abs((i+.5)*g*N[0]+(j+.5)*g*N[1]+(k+.5)*g*N[2]-P[o]*N[0]-P[o+1]*N[1]-P[o+2]*N[2])>l*g*.87)continue
      const s=DIN(i,j,k),L=z.get(s);if(L)L.push(t);else z.set(s,[t])}}
  return{P:new Float32Array(P),zwei,z,g,r:Math.max(...lo.map((x,q)=>Math.max(-x,hi[q])))*1.3}
}

export class Fest{
  constructor(dinge,leben){this.d=dinge;this.l=leben;this.leb=[];this.netze=new Map();this.nah=[];this.haus=[];this.an=new Vector3();this.anG=new Vector3()}
  haeuser(node,netze){const M=node.computeWorldMatrix(true);this.haus.push(ding(gitter(netze,M.clone().invert()),M.m,0))}
  netz(q){let g=this.netze.get(q.name);if(!g)this.netze.set(q.name,g=gitter(q.stufen[0].reduce((n,m)=>n+m.getTotalIndices()/3,0)>12000&&q.stufen[1].length?q.stufen[1]:q.stufen[0]));return g}
  // Animals are solid too, and they move: asked anew for every step.
  tiere(p){
    const L=this.leb=[];for(const H of this.l?.aktiv.values()??[])for(const a of H?.list??[]){
      // shortcut: a body with bones is solid in its pose of rest, the swing of legs and neck is not followed, change it if somebody notices
      if(!a.teile&&HART2.test(a.kind)){for(const{a:q}of a.list){if(Vector3.DistanceSquared(q.root.position,p)>900)continue;const M=q.root.computeWorldMatrix(true);let g=this.netze.get(a.kind);if(!g)this.netze.set(a.kind,g=gitter(q.meshes,M.clone().invert()));L.push(ding(g,M.m,0))}continue}
      if(!a.teile||SANFT.test(a.kind))continue
      for(const[name,q]of Object.entries(a.teile)){const b=q.b;let g=null;for(let o=0;o<q.n*16;o+=16){const d=Math.hypot(b[o+12]-p.x,b[o+13]-p.y,b[o+14]-p.z);if(d>30)continue
          if(!g){const k=a.kind+' '+name;g=this.netze.get(k);if(!g)this.netze.set(k,g=gitter([q.m]))}
          if(d<g.r*Math.max(Math.hypot(b[o],b[o+1],b[o+2]),Math.hypot(b[o+4],b[o+5],b[o+6]),Math.hypot(b[o+8],b[o+9],b[o+10]))+3)L.push(ding(g,b,o))}}}
  }
  // Everything solid within eight metres; asked again after five metres of way, also of the way the belt makes.
  umgebung(p){
    this.tiere(p)
    const D=this.d,R=D.e.R,pg=D.gurt?p.rotateByQuaternionToRef(D.gurt.zurueck,new Vector3()):p;if(!this.neu&&Vector3.DistanceSquared(p,this.an)<25&&Vector3.DistanceSquared(pg,this.anG)<25)return
    this.an.copyFrom(p);this.anG.copyFrom(pg);this.neu=false;this.nah=[...this.haus];const u=p.normalizeToNew(),dazu=(g,m,o,q,gurt)=>{if(Math.hypot(m[o+12]-q.x,m[o+13]-q.y,m[o+14]-q.z)<g.r*Math.max(Math.hypot(m[o],m[o+1],m[o+2]),Math.hypot(m[o+4],m[o+5],m[o+6]),Math.hypot(m[o+8],m[o+9],m[o+10]))+8)this.nah.push(ding(g,m,o,gurt))}
    for(let c=0;c<D.mitten.length;c++){const w=Math.acos(clamp(Vector3.Dot(u,D.mitten[c]),-1,1))*R;if(w>130)continue
      for(const name in D.vor){if(!D.hartes(name)||D.vor[name].n[c+1]===D.vor[name].n[c])continue;const q=D.arten[name]?.fertig;if(!q?.name){this.neu||=w<60;continue}
        const g=this.netz(q);if(w>g.r*1.6+58)continue;const z=D.zelle(name,c);for(let i=0;i<z.n;i++)dazu(g,z.mats,i*16,p)}}
    for(const q of D.inseln??[])if(D.hartes(q.art.name))for(let i=0;i<q.n;i++)dazu(this.netz(q.art),q.m,i*16,pg,true)
  }
  // The deepest touch of a ball: how deep, and the way out.
  stoss(c,r){
    let tiefe=0,nx=0,ny=0,nz=0,gurt=false;const G=this.d.gurt?c.rotateByQuaternionToRef(this.d.gurt.zurueck,CG):CG.copyFrom(c)
    for(const L of[this.nah,this.leb])for(const{g,m,o,I,S,r:weit,gurt:b}of L){
      const p=b?G:c,dx=p.x-m[o+12],dy=p.y-m[o+13],dz=p.z-m[o+14];if(dx*dx+dy*dy+dz*dz>(weit+r)**2)continue
      const x=dx*I[0]+dy*I[1]+dz*I[2],y=dx*I[3]+dy*I[4]+dz*I[5],z=dx*I[6]+dy*I[7]+dz*I[8],w=g.g,P=g.P
      for(let i=Math.floor((x-r*S[0])/w);i<=(x+r*S[0])/w;i++)for(let j=Math.floor((y-r*S[1])/w);j<=(y+r*S[1])/w;j++)for(let k=Math.floor((z-r*S[2])/w);k<=(z+r*S[2])/w;k++){
        const L=g.z.get(DIN(i,j,k));if(L)for(const t of L){
          for(let q=0;q<3;q++){const e=t*9+q*3,a=P[e]-x,f=P[e+1]-y,h=P[e+2]-z;V[q*3]=a*m[o]+f*m[o+4]+h*m[o+8];V[q*3+1]=a*m[o+1]+f*m[o+5]+h*m[o+9];V[q*3+2]=a*m[o+2]+f*m[o+6]+h*m[o+10]}
          if(!g.zwei[t]){const a=V[3]-V[0],f=V[4]-V[1],h=V[5]-V[2],a2=V[6]-V[0],f2=V[7]-V[1],h2=V[8]-V[2];if(((f*h2-h*f2)*V[0]+(h*a2-a*h2)*V[1]+(a*f2-f*a2)*V[2])*S[3]>=0)continue}   // from the inside nothing holds: whoever got in gets out
          naechster();const l=Math.hypot(Q[0],Q[1],Q[2]);if(l>1e-6&&r-l>tiefe){tiefe=r-l;nx=-Q[0]/l;ny=-Q[1]/l;nz=-Q[2]/l;gurt=b}}}}
    if(!tiefe)return null;const n=new Vector3(nx,ny,nz);if(gurt)n.rotateByQuaternionToRef(this.d.gurt.rotationQuaternion,n);return{tiefe,n}
  }
}
const T=new Vector3(),CG=new Vector3(),V=new Float64Array(9),Q=new Float64Array(3)
// One thing in its place: the way back into its own coordinates and how far a ball of one metre reaches there
function ding(g,m,o,gurt){
  const[a,b,c,d,e,f,h,i,j]=[0,1,2,4,5,6,8,9,10].map(k=>m[o+k]),D=a*(e*j-f*i)-b*(d*j-f*h)+c*(d*i-e*h)
  if(!D)return{g,m,o,I:[0,0,0,0,0,0,0,0,0],S:[0,0,0,1],r:-1e9}
  const I=[e*j-f*i,f*h-d*j,d*i-e*h,c*i-b*j,a*j-c*h,b*h-a*i,b*f-c*e,c*d-a*f,a*e-b*d].map(x=>x/D)
  return{g,m,o,I,S:[Math.hypot(I[0],I[1],I[2]),Math.hypot(I[3],I[4],I[5]),Math.hypot(I[6],I[7],I[8]),Math.sign(D)],r:g.r*Math.max(Math.hypot(a,b,c),Math.hypot(d,e,f),Math.hypot(h,i,j)),gurt}
}
// Point of the triangle V nearest to the origin -> Q
function naechster(){
  const[ax,ay,az,bx,by,bz,cx,cy,cz]=V,ux=bx-ax,uy=by-ay,uz=bz-az,vx=cx-ax,vy=cy-ay,vz=cz-az,set=(s,t)=>{Q[0]=ax+ux*s+vx*t;Q[1]=ay+uy*s+vy*t;Q[2]=az+uz*s+vz*t}
  const d1=-(ux*ax+uy*ay+uz*az),d2=-(vx*ax+vy*ay+vz*az);if(d1<=0&&d2<=0)return set(0,0)
  const d3=-(ux*bx+uy*by+uz*bz),d4=-(vx*bx+vy*by+vz*bz);if(d3>=0&&d4<=d3)return set(1,0)
  const vc=d1*d4-d3*d2;if(vc<=0&&d1>=0&&d3<=0)return set(d1/(d1-d3),0)
  const d5=-(ux*cx+uy*cy+uz*cz),d6=-(vx*cx+vy*cy+vz*cz);if(d6>=0&&d5<=d6)return set(0,1)
  const vb=d5*d2-d1*d6;if(vb<=0&&d2>=0&&d6<=0)return set(0,d2/(d2-d6))
  const va=d3*d6-d5*d4;if(va<=0&&d4-d3>=0&&d5-d6>=0){const w=(d4-d3)/(d4-d3+d5-d6);return set(1-w,w)}
  const k=1/(va+vb+vc);set(vb*k,vc*k)
}
