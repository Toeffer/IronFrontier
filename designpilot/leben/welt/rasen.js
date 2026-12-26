// What covers the ground instead of grass.  Everything obeys the field: the x-axis of a tuft lies along it, its y-axis leans with it.
// color = (light, place in the row of temper colours, 1, 1); uv2 = (how far the wind may move it, phase)
import {Mesh,VertexData,PBRMaterial,Color3,Vector3} from '@babylonjs/core'
import {MAG,TAU,hash} from './kugel.js'

const h31=(x,y,z)=>{let n=Math.imul(Math.imul(x,1597334673)^Math.imul(y,3812015801|0)^Math.imul(z,2798796415|0),1597334673);n^=n>>>15;return(n>>>0)/4294967295}   // the same numbers as h31 and vn3 in the shaders
const vn3=(x,y,z)=>{const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z),s=t=>t*t*(3-2*t),u=s(x-i),v=s(y-j),w=s(z-k),m=(a,b,t)=>a+(b-a)*t;return m(m(m(h31(i,j,k),h31(i+1,j,k),u),m(h31(i,j+1,k),h31(i+1,j+1,k),u),v),m(m(h31(i,j,k+1),h31(i+1,j,k+1),u),m(h31(i,j+1,k+1),h31(i+1,j+1,k+1),u),v),w)}
const MQX=Vector3.Cross(MAG,new Vector3(0,1,0)).normalize(),MQY=Vector3.Cross(MAG,MQX)
// Life stands in strands along the lines of the field, one to two metres apart, like filings on paper: 1 on a strand, 0 between two.  STRANG in shader.js draws the same ones on the ground.
export function strang(d){const m=Vector3.Dot(d,MAG),n=5120*2**-Math.floor(Math.log2(1/Math.sqrt(Math.max(1-m*m,1e-4)))+.5),x=Math.atan2(Vector3.Dot(d,MQY),Vector3.Dot(d,MQX))/TAU*n+2.6*vn3(d.x*15.6,d.y*15.6,d.z*15.6)+.5*vn3(d.x*143,d.y*143,d.z*143);return(.5+.5*Math.cos(x*TAU))**3}

class Bau{
  constructor(n){this.P=[];this.N=[];this.C=[];this.W=[];this.I=[];this.n=n;this.i=0}
  r(){return hash(this.n,this.i++,77)}
  punkt(p,n,hell,ton,w,ph){this.P.push(...p);const l=Math.hypot(...n)||1;this.N.push(n[0]/l,n[1]/l,n[2]/l);this.C.push(hell,ton,1,1);this.W.push(w,ph);return this.P.length/3-1}
  // a ribbon along points [x,y,z] with a direction across; colour and light run along it
  band(L,quer,breit,ton,hell,schwung,ph){let a=null;for(const[i,p]of L.entries()){const q=quer(i),b=breit(i/(L.length-1)),v=L[Math.min(i+1,L.length-1)].map((x,k)=>x-L[Math.max(i-1,0)][k]),n=[v[1]*q[2]-v[2]*q[1],v[2]*q[0]-v[0]*q[2],v[0]*q[1]-v[1]*q[0]],t=i/(L.length-1)
      const c=[-1,1].map(s=>this.punkt(p.map((x,k)=>x+q[k]*b*s),n,hell(t),ton(t),schwung(t),ph));if(a)this.I.push(a[0],a[1],c[0],a[1],c[1],c[0]);a=c}}
  netz(name,scene,mat){const m=new Mesh(name,scene),v=new VertexData();v.positions=this.P;v.normals=this.N;v.colors=this.C;v.uvs2=this.W;v.indices=this.I;v.applyToMesh(m);m.material=mat;scene.removeMesh(m);return m}
}
// f = 1: the light version for further than 18 m: fewer parts, each of them broader
const ARTEN={
  // compass turf: thin discs of oxide that stand on edge in the ground, one behind the other in rows along the field.  Looking north or south the land is full of colour, looking east or west there are only edges.
  gras_wiese(b,f){for(let k=0;k<(f?5:9);k++){const g=f?1.35:1,r=(.055+.095*b.r()**1.4)*g*(k%4===0?1.25:1),x=((k+.5)/(f?5:9)-.5)*.80+(b.r()-.5)*.05,z=(b.r()-.5)*(.12+.16*b.r()),y=r*(.02+.42*b.r()),ph=b.r(),kip=(b.r()-.5)*.40,neig=(b.r()-.5)*.44,n=[Math.cos(kip)*Math.cos(neig),Math.sin(neig),Math.sin(kip)],u=[-Math.sin(neig),Math.cos(neig),0],q=[n[1]*u[2]-n[2]*u[1],n[2]*u[0]-n[0]*u[2],n[0]*u[1]-n[1]*u[0]],s=b.r()<.5?-1:1,ton=(b.r()<.62?-.42:.02)+.34*b.r(),w=.55*b.r(),dk=.30*b.r()
      const at=(a,rr,d)=>[0,1,2].map(i=>[x,y,z][i]+(q[i]*Math.cos(a)+u[i]*Math.sin(a))*rr+n[i]*d*s),K=f?6:11,a0=-.50,nr=(a,t)=>[0,1,2].map(j=>n[j]-(q[j]*Math.cos(a)+u[j]*Math.sin(a))*t*s),mitte=b.punkt([x,-.03,z],n,.16,ton+.62,0,ph);let i0,r0,h0
      for(let i=0;i<=K;i++){const a=a0+i/K*(Math.PI-2*a0),rr=r*(1+.06*Math.sin(a*4+ph*9)),hoch=Math.max(0,Math.sin(a)),i1=f?0:b.punkt(at(a,rr*.52,r*.02),nr(a,.06),.34+.30*hoch,ton+.20,w*hoch*.5,ph),h1=f?0:b.punkt(at(a,rr*.86,r*.05),nr(a,.10),.62+.50*hoch-dk,ton-.10,w*hoch*.9,ph),r1=b.punkt(at(a,rr,r*.10),nr(a,.22),.95+1.10*hoch,ton-.36,w*hoch,ph)
        if(i){if(f)b.I.push(mitte,r0,r1);else b.I.push(mitte,i0,i1,i0,h0,h1,i0,h1,i1,h0,r0,r1,h0,r1,h1)}i0=i1;r0=r1;h0=h1}}},
  // hoops: at the magnetic equator the lines of the field leave the ground and come back, so what grows does the same.  One tuft draws the figure of a small magnet.
  gras_buegel(b,f){for(const s of[-1,1])for(let k=f?1:0;k<4;k+=f?2:1){const L=(.12+.10*k)*(.85+.4*b.r()),dreh=(b.r()-.5)*.60+(k%2?.18:-.18),c=Math.cos(dreh),q=Math.sin(dreh),x0=(b.r()-.5)*.06,z0=(b.r()-.5)*.18,ton=-.52+.16*k+.20*b.r(),ph=b.r(),M=f?6:11,pts=[]
      for(let i=0;i<=M;i++){const la=Math.PI/2*(1-i/M),r=L*Math.cos(la)**2*1.35,x=r*Math.cos(la)*.92,y=r*Math.sin(la)*1.7-.012;pts.push([x0+s*x*c,y-(i===M?.03:0),z0+x*q*s])}
      b.band(pts,()=>[-q*s*s,0,c],t=>(.010+.034*Math.sin(Math.PI*Math.min(1,t*1.15))**.7)*(f?1.6:1),t=>ton+.60*Math.sin(Math.PI*t),t=>.14+1.35*Math.sin(Math.PI*t)**1.3,t=>Math.sin(Math.PI*t)*.8,ph)}
    for(let k=0;k<(f?1:4);k++){const h=.18+.20*b.r(),x=(b.r()-.5)*.07,z=(b.r()-.5)*.16,ph=b.r();b.band([[x,-.03,z],[x*1.5,h*.5,z*1.4],[x*1.7,h,z*1.7]],()=>[0,0,1],t=>.016*(1-t)+.001,t=>-.5+.8*t,t=>.14+1.3*t,t=>t*t,ph)}},
  // turnings: ribbons of iron that curl up as they grow, like the shavings of a lathe
  gras_trocken(b,f){for(let k=0;k<(f?2:3);k++){const gr=k===0?1.7:.75+.5*b.r(),r0=.062*gr*(.8+.5*b.r()),h=.40*gr*(.70+.5*b.r()),W=(f?1.4:1.6)+1.0*b.r(),a0=b.r()*TAU,s=b.r()<.5?-1:1,x0=(b.r()-.5)*(k?.46:.05),z0=(b.r()-.5)*(k?.46:.05),nx=(b.r()-.5)*.8,nz=(b.r()-.5)*.8,ph=b.r(),M=Math.round(W*(f?6:11)),pts=[],q=[],ton=.0+.30*b.r()
      for(let i=0;i<=M;i++){const t=i/M,a=a0+s*t*W*TAU,r=r0*(.35+1.15*Math.sin(Math.PI*Math.min(1,.12+t*.80)))*(1+.25*t),y=h*(t**.85)*(1-.14*t);pts.push([x0+nx*y+Math.cos(a)*r,y-.02,z0+nz*y+Math.sin(a)*r]);q.push([nx*.5,1,nz*.5])}
      b.band(pts,i=>q[i],t=>.030*gr*(f?1.4:1)*Math.sin(Math.PI*Math.min(1,.10+t*.88))**.6,t=>ton+.70*t+.08*Math.sin(t*30),t=>.16+1.25*Math.min(1,t*1.9),t=>t*.9,ph)}},
  // spikes of black liquid that stand where the ground is soaked with it: a small sea urchin of the field, six-cornered like every such crown
  gras_ufer(b,f){for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){const x=(i+j*.5)*.062,z=j*.0537,d=Math.hypot(x,z);if(d>(f?.07:.135))continue;const h=.27*Math.exp(-d*d*95)*(.75+.5*b.r())+.045,r=f?.045:.030,ph=b.r(),o=[],K=f?3:5;const sp=b.punkt([x*(1+h*2.4),h,z*(1+h*2.4)],[x*2,1.6,z*2],1.1,.35+.5*b.r(),.5,ph)
      for(let k=0;k<K;k++){const a=k/K*TAU+i;o.push(b.punkt([x+Math.cos(a)*r,-.015,z+Math.sin(a)*r],[Math.cos(a),.30,Math.sin(a)],.05,.92,0,ph))}
      const m=[];for(let k=0;k<K;k++){const a=k/K*TAU+i;m.push(b.punkt([x*(1+h*.8)+Math.cos(a)*r*.38,h*.42,z*(1+h*.8)+Math.sin(a)*r*.38],[Math.cos(a),.22,Math.sin(a)],.22,.80,.12,ph))}
      for(let k=0;k<K;k++){const l=(k+1)%K;b.I.push(o[k],m[k],o[l],o[l],m[k],m[l],m[k],sp,m[l])}}}
}
const STOFF={gras_wiese:[.0,.55],gras_buegel:[.10,.50],gras_trocken:[.25,.42],gras_ufer:[.85,.20]}
export const RASEN=Object.keys(ARTEN)
export function rasen(name,scene){                             // the same shape as a loaded model file
  const mat=new PBRMaterial('Span',scene),[me,ro]=STOFF[name],b=new Bau(RASEN.indexOf(name)+3);mat.metallic=me;mat.roughness=ro;mat.albedoColor=new Color3(1,1,1);mat.backFaceCulling=false;mat.twoSidedLighting=true;mat.specularIntensity=name==='gras_ufer'?.6:.30
  if(name!=='gras_ufer'){mat.subSurface.isTranslucencyEnabled=true;mat.subSurface.translucencyIntensity=.55;mat.subSurface.useAlbedoToTintTranslucency=true;mat.subSurface.tintColor=new Color3(1,1,.85)}
  ARTEN[name](b,0);const g=new Bau(RASEN.indexOf(name)+3);ARTEN[name](g,1);return{meshes:[b.netz(name,scene,mat)],materials:[mat],textures:[],fern:g.netz(name+'1',scene,mat)}
}
