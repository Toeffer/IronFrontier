// The meadows of the second planet: soft blades, plumes, flowers, heather and reed.  color = the colour itself; uv2 = (how far the wind may move it, phase).
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import {TAU,hash,hex} from './mathe.js'

const mixc=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t),F=Object.fromEntries(Object.entries({fuss:'#33491f',gruen:'#6f9a3c',spitze:'#a9c05a',licht:'#c9cc78',stroh:'#d9bd7c',strohfuss:'#8d7040',rispe:'#ead9b4',rose:'#e2b7bd',weiss:'#f4f1e6',gelb:'#f0c64a',blau:'#7f94dd',lila:'#8d5f9b',heide:'#b67fae',heidefuss:'#54452f',schilf:'#7d9447',kolben:'#573723',laub:'#5c8a34',laubhell:'#9cbb55',rost:'#b5723a'}).map(([k,v])=>[k,hex(v)]))
class Bau{
  constructor(n){this.P=[];this.N=[];this.C=[];this.W=[];this.I=[];this.n=n;this.i=0}
  r(){return hash(this.n,this.i++,77)}
  p(x,y,z,n,c,w,ph){this.P.push(x,y,z);const l=Math.hypot(...n)||1;this.N.push(n[0]/l,n[1]/l,n[2]/l);this.C.push(c[0],c[1],c[2],c[3]??1);this.W.push(w,ph);return this.P.length/3-1}
  // one blade: from its foot (x,z) in the direction a, height h, leaning out by l, half width b, colours from foot to tip.  Its normals look mostly up, so a meadow takes the light like a soft skin and not like a heap of knives
  halm(x,z,a,h,l,b,c0,c1,M=4,kn=1.7){const c=Math.cos(a),s=Math.sin(a),ph=this.r(),hell=.82+.36*this.r();let v=null;for(let i=0;i<=M;i++){const t=i/M,o=l*t**kn,y=h*(t-.28*(l/h)*t**2.6)-.03*(1-t),w=b*(1-t**2.2)+.0008,f=mixc(c0,c1,Math.min(1,t*1.15)).map(e=>e*hell*(.55+.45*Math.min(1,t*2.2)));const n=[c*.45,1.0,s*.45];const X=x+c*o,Z=z+s*o
      const q=i<M?[this.p(X-s*w,y,Z+c*w,[n[0]-s*.5,n[1],n[2]+c*.5],f,t*t,ph),this.p(X+s*w,y,Z-c*w,[n[0]+s*.5,n[1],n[2]-c*.5],f,t*t,ph)]:[this.p(X,y,Z,n,f,t*t,ph)]
      if(v){if(q.length>1)this.I.push(v[0],v[1],q[0],q[0],v[1],q[1]);else this.I.push(v[0],v[1],q[0])}v=q}return[x+c*l,h*(1-.28*l/h),z+s*l,ph]}
  // a small leaf or petal: a folded diamond from p along d
  blatt(p,d,l,b,c0,c1,w,ph,hoch=.3){const L=Math.hypot(...d)||1,e=d.map(x=>x/L),q=[-e[2],0,e[0]],k=Math.hypot(...q)||1,s=q.map(x=>x/k),n=[-e[0]*e[1]+.0,1,-e[2]*e[1]],m=[0,1,2].map(i=>p[i]+e[i]*l*.5),t=[0,1,2].map(i=>p[i]+e[i]*l);m[1]+=hoch*b
    const A=this.p(...p,n,c0,w,ph),B=this.p(m[0]+s[0]*b,m[1],m[2]+s[2]*b,[n[0]+s[0]*.4,1,n[2]+s[2]*.4],mixc(c0,c1,.6),w,ph),C=this.p(m[0]-s[0]*b,m[1],m[2]-s[2]*b,[n[0]-s[0]*.4,1,n[2]-s[2]*.4],mixc(c0,c1,.6),w,ph),D=this.p(...t,n,c1,w,ph);this.I.push(A,B,C,C,B,D)}
  // the same broad leaf in four faces: far away, and as the shape its shadow has
  oval(p,d,l,b,c0,c1,w,ph){const c=Math.cos(d),s=Math.sin(d),q=[[0,0],[.34,-1],[.34,1],[.72,-.72],[.72,.72],[1,0]].map(([t,k])=>this.p(p[0]+c*l*t-s*b*k,p[1]+l*(.38*t-.48*t*t)+Math.abs(k)*b*.3,p[2]+s*l*t+c*b*k,[c*.15-s*k*.4,1,s*.15+c*k*.4],mixc(c0,c1,t),w,ph));this.I.push(q[0],q[1],q[2],q[1],q[3],q[2],q[2],q[3],q[4],q[3],q[5],q[4])}
  // a petal: round at its end, a little hollow.  Its colour also carries how far each point lies from the stem, packed into the fourth number: WIND in shader.js folds the blossom with it
  kron(p,d,l,b,c0,c1,w,ph){const c=Math.cos(d),s=Math.sin(d),q=[[0,0,0],[.45,-.62,.20],[.45,.62,.20],[.80,-.80,.30],[.80,.80,.30],[1,0,.24],[.55,0,.10]].map(([t,k,y],i)=>this.p(p[0]+c*l*t-s*b*k,p[1]+l*y,p[2]+s*l*t+c*b*k,[-c*.25-s*k*.3,1,-s*.25+c*k*.3],[...mixc(c0,c1,i===0?0:i===6?.55:1),2+512*Math.round((c*l*t-s*b*k+.0625)*4096)+Math.round((s*l*t+c*b*k+.0625)*4096)],w,ph));this.I.push(q[0],q[1],q[6],q[0],q[6],q[2],q[1],q[3],q[6],q[2],q[6],q[4],q[3],q[5],q[6],q[6],q[5],q[4])}
  // a broad leaf near the eye: folded along its rib, widest behind the middle, the tip hangs
  laub(p,d,l,b,c0,c1,w,ph){const c=Math.cos(d),s=Math.sin(d),at=(t,q,y)=>[p[0]+c*l*t-s*q,p[1]+y,p[2]+s*l*t+c*q],hell=.75+.5*this.r(),f=(k,m)=>mixc(c0,c1,m).map(x=>x*k*hell),nr=(q)=>[-s*q+c*.15,1,c*q+s*.15]
    const N=6,yr=t=>l*(.38*t-.48*t*t),br=t=>b*1.02*Math.sin(Math.PI*Math.min(1,t**.8))**.8   // each field between two side veins runs from dark to light, the veins point forward and end in a tooth
    for(const e of[-1,1])for(let i=0;i<N;i++){const t0=i/N,t1=(i+1)/N,v=Math.min(1,t1+.07),q0=e*br(Math.min(1,t0+.07)),q1=e*br(v),m=.3+.6*t1
      const A=this.p(...at(t0,0,yr(t0)),nr(-e*.2),f(.80,m),w,ph),B=this.p(...at(t1,0,yr(t1)),nr(-e*.2),f(1.02,m),w,ph),C=this.p(...at(Math.min(1,t0+.07),q0*.9,yr(t0)+Math.abs(q0)*.32),nr(-e*.55),f(.74,m*.7),w,ph),D=this.p(...at(v,q1,yr(t1)+Math.abs(q1)*.30),nr(-e*.40),f(1.06,m),w,ph);this.I.push(A,C,B,B,C,D)}
    let v;for(let i=0;i<=N;i++){const t=i/N,r=b*.055*(1-.8*t),q=[-r,r].map(q=>this.p(...at(t,q,yr(t)+.004),nr(0),f(1.3,1),w,ph));if(v)this.I.push(v[0],v[1],q[0],q[0],v[1],q[1]);v=q}}
  netz(name,scene,mat){const m=new Mesh(name,scene),v=new VertexData();v.positions=this.P;v.normals=this.N;v.colors=this.C;v.uvs2=this.W;v.indices=this.I;v.applyToMesh(m);m.material=mat;scene.removeMesh(m);return m}
}
const im=(b,R)=>{const a=b.r()*TAU,r=R*Math.sqrt(b.r());return[Math.cos(a)*r,Math.sin(a)*r]}
// f = 1: the light version for further than 18 m: fewer blades, each of them broader
const ARTEN={
  // the short sward between the tufts, only near the eye: without it the ground shows as smooth velvet
  gras_kurz(b,f){for(let k=0;k<(f?10:44);k++){const[x,z]=im(b,.46),h=.075+.115*b.r()**1.4,c=mixc(F.gruen,k%7===0?F.stroh:F.spitze,b.r());b.halm(x,z,b.r()*TAU,h,h*(.3+.9*b.r()),(f?.014:.0062)*(.7+.6*b.r()),F.fuss,mixc(c,F.licht,.35*b.r()),2)}
    if(!f)for(let k=0;k<4;k++){const[x,z]=im(b,.5),w=b.r()*TAU;for(let i=0;i<3;i++){const a=w+i*TAU/3;b.blatt([x,.07,z],[Math.cos(a),.12,Math.sin(a)],.030,.013,F.laub,F.gruen,.05,.5)}}},
  gras_halm(b,f){for(let k=0;k<(f?9:26);k++){const[x,z]=im(b,.30),h=.20+.26*b.r(),g=mixc(F.gruen,F.spitze,b.r());b.halm(x,z,b.r()*TAU,h,h*(.25+.65*b.r()),(f?.017:.0075)*(.8+.5*b.r()),F.fuss,g,f?2:4)}
    if(!f)for(let k=0;k<3;k++){const[x,z]=im(b,.2),a=b.r()*TAU;b.blatt([x,.02,z],[Math.cos(a),.75,Math.sin(a)],.12,.026,F.fuss,F.laub,.2,b.r())}},
  gras_licht(b,f){for(let k=0;k<(f?7:17);k++){const[x,z]=im(b,.24),h=.32+.30*b.r();b.halm(x,z,b.r()*TAU,h,h*(.25+.5*b.r()),(f?.016:.0065)*(.8+.5*b.r()),F.gruen,F.licht,f?2:4)}
    for(let k=0;k<(f?3:5);k++){const[x,z]=im(b,.2),a=b.r()*TAU,h=.62+.30*b.r(),e=b.halm(x,z,a,h,h*.42,f?.006:.0028,F.gruen,F.licht,f?3:5,2.4),c=Math.cos(a),s=Math.sin(a)   // the plume hangs over like a feather
      for(let i=0;i<(f?3:11);i++){const t=i/(f?3:11),y=e[1]-.17*t*t+.02,o=.15*t-.10,w=(b.r()-.5)*1.6;b.blatt([e[0]+c*o,y+(t<.4?-.05*(.4-t)*4:0),e[2]+s*o],[c+(-s)*w,.55-1.1*t,s+c*w],f?.10:.055,f?.020:.0055,mixc(F.licht,F.rispe,.6),mixc(F.rispe,F.rose,b.r()*.5),.9,e[3])}}},
  gras_bluete(b,f){const art=[F.weiss,F.gelb,F.rose,F.blau];for(let k=0;k<(f?4:7);k++){const[x,z]=im(b,.34),a=b.r()*TAU,h=.20+.28*b.r(),e=b.halm(x,z,a,h,h*.25,f?.006:.0035,F.fuss,F.gruen,2,2),c=art[k<4?0:(b.r()*4)|0],r=.030+.022*b.r(),n=f?3:6
      for(let i=0;i<n;i++){const w=i/n*TAU+a;f?b.blatt([e[0],e[1],e[2]],[Math.cos(w),.42,Math.sin(w)],r*1.3,r*.7,mixc(c,F.gelb,.35),c,1,e[3]):b.kron([e[0],e[1],e[2]],w,r*.92,r*.36,mixc(c,F.gelb,.35),c,1,e[3])}
      if(!f)b.blatt([e[0]-.008,e[1]+.008,e[2]],[1,.1,0],.016,.008,F.gelb,F.gelb,1,e[3]);if(!f)for(let i=0;i<3;i++){const w=b.r()*TAU;b.blatt([x,.01,z],[Math.cos(w),.5,Math.sin(w)],.10,.020,F.fuss,F.laub,.1,b.r())}}},
  gras_steppe(b,f){for(let k=0;k<(f?11:30);k++){const a=b.r()*TAU,r=.05*b.r(),h=.22+.36*b.r();b.halm(Math.cos(a)*r,Math.sin(a)*r,a+(b.r()-.5),h,h*(.35+.65*b.r()),(f?.012:.0045)*(.8+.5*b.r()),F.strohfuss,mixc(F.stroh,F.licht,b.r()*.7),f?2:4)}
    for(let k=0;k<(f?2:4);k++){const a=b.r()*TAU,h=.55+.25*b.r(),e=b.halm(0,0,a,h,h*.4,f?.005:.0025,F.strohfuss,F.stroh,3,2);for(let i=0;i<(f?2:7);i++){const w=b.r()*TAU;b.blatt([e[0],e[1]-.012*i,e[2]],[Math.cos(w)*.4+Math.cos(a)*.3,.9,Math.sin(w)*.4+Math.sin(a)*.3],f?.08:.05,f?.016:.005,F.stroh,F.rispe,1,e[3])}}},
  gras_heide(b,f){for(let k=0;k<(f?11:22);k++){const[x,z]=im(b,.32),a=Math.atan2(z,x)+(b.r()-.5),h=.17+.24*b.r(),e=b.halm(x*.5,z*.5,a,h,h*.7,f?.006:.003,F.heidefuss,F.heidefuss,2,1.2),c=mixc(F.heide,k%5===0?F.rose:F.lila,b.r());for(let i=0;i<(f?3:13);i++){const t=.35+.65*i/(f?3:13),w=i*2.4+k,X=x*.5+Math.cos(a)*h*.7*t**1.2,Z=z*.5+Math.sin(a)*h*.7*t**1.2,Y=h*t*.86;b.blatt([X,Y,Z],[Math.cos(w),.8,Math.sin(w)],f?.045:.017,f?.020:.0085,(f?i<1:i<6)?mixc(F.laub,F.heidefuss,.45):c,(f?i<1:i<6)?F.laub:c,t*.4,e[3])}}},
  gras_schilf(b,f){for(let k=0;k<(f?6:13);k++){const[x,z]=im(b,.26),h=.75+.75*b.r();b.halm(x,z,b.r()*TAU,h,h*(.12+.34*b.r()),(f?.020:.011)*(.8+.4*b.r()),F.fuss,mixc(F.schilf,F.spitze,b.r()*.6),f?3:5,2.2)}
    for(let k=0;k<2;k++){const[x,z]=im(b,.2),h=1.15+.4*b.r(),e=b.halm(x,z,b.r()*TAU,h,.035,f?.016:.013,F.gruen,F.schilf,3,2),K=f?5:12,o=[];for(let j=0;j<=6;j++){o.push([]);for(let i=0;i<K;i++){const w=i/K*TAU,r=[.004,.0115,.0145,.0160,.0150,.0110,.003][j];o[j].push(b.p(e[0]+Math.cos(w)*r,e[1]-.31+[0,.006,.022,.080,.130,.145,.152][j],e[2]+Math.sin(w)*r,[Math.cos(w)*.55,1,Math.sin(w)*.55],F.kolben,(.76+.02*j)**2,e[3]))}}for(let j=0;j<6;j++)for(let i=0;i<K;i++){const m=(i+1)%K;b.I.push(o[j][i],o[j+1][i],o[j][m],o[j][m],o[j+1][i],o[j+1][m])}}},
  // the floor of the forest: broad leaves in whorls that catch what the crowns let through
  gras_laub(b,f){for(let k=0;k<(f?2:4);k++){const[x,z]=im(b,.26),h=.09+.13*b.r(),ph=b.r(),n=5,l=.12+.09*b.r();b.halm(x,z,0,h,.01,.004,F.fuss,F.laub,1);for(let i=0;i<n;i++){const w=i/n*TAU+k;const L=l*(.7+.5*b.r());f?b.oval([x,h,z],w,l,l*.26,F.laub,mixc(F.laub,F.laubhell,b.r()),.35,ph):b.laub([x,h+.015*i,z],w+.5*(b.r()-.5),L,L*.27,mixc(F.laub,F.fuss,.35),mixc(F.laub,F.laubhell,b.r()*.7),.35,ph)}}
    if(!f)for(let k=0;k<5;k++){const[x,z]=im(b,.34),a=b.r()*TAU;b.blatt([x,.012,z],[Math.cos(a),.05,Math.sin(a)],.07,.022,F.rost,F.strohfuss,0,0)}}
}
export const RASEN=Object.keys(ARTEN)
export function rasen(name,scene){
  const mat=new PBRMaterial('Span',scene),b=new Bau(RASEN.indexOf(name)+3),g=new Bau(RASEN.indexOf(name)+3);mat.metallic=0;mat.roughness=.72;mat.albedoColor=new Color3(1,1,1);mat.backFaceCulling=false;mat.twoSidedLighting=false;mat.specularIntensity=.22
  mat.subSurface.isTranslucencyEnabled=true;mat.subSurface.translucencyIntensity=.55;mat.subSurface.useAlbedoToTintTranslucency=true;mat.subSurface.tintColor=new Color3(1,1,.8)
  ARTEN[name](b,0);ARTEN[name](g,1);return{meshes:[b.netz(name,scene,mat)],materials:[mat],textures:[],fern:g.netz(name+'1',scene,mat)}
}
