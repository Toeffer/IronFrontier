// The glow field: molten iron leaps along the lines of the field from vent to vent, in rows of arches like those over sun spots.  Some have frozen on the way: they are the ribs that stand elsewhere on the planet.
import {Mesh,VertexData,VertexBuffer,PBRMaterial,Color3,Vector3,Texture} from '@babylonjs/core'
import {Plugin,BOGEN,SCHLACKE} from './shader.js'
import {hash,mix,smooth,TAU} from './kugel.js'
const dauer=H=>26+1.1*H,AN=.62                                 // seconds of one round, share of it in which metal flows

export class Glut{
  constructor(welt){
    const E=welt.erde,s=welt.scene;this.w=welt;this.puls=welt.puls;this.takt=[0,1,0,0];this.auge=[0,0,0,0]
    this.list=E.p.boegen.map(([ax,ay,az,bx,by,bz,H,r,ph,lehn,art],i)=>{
      const a=new Vector3(ax,ay,az),b=new Vector3(bx,by,bz),ha=E.height(a),hb=E.height(b),m=a.add(b).normalize(),seite=Vector3.Cross(m,b.subtract(a)).normalize(),n=art?46:Math.round(mix(44,110,smooth(H,12,80))),P=[]
      for(let j=0;j<=n;j++){const s=j/n,w=Math.PI*s,k=.5-.5*Math.cos(w)*(1-.10*Math.sin(w)),y=Math.pow(Math.sin(w),.92)*H,d=a.scale(1-k).add(b.scale(k)).normalize();P.push(d.scale(E.R+mix(ha,hb,k)-.25+y).add(seite.scale(y*lehn)))}
      let L=0;for(let j=1;j<=n;j++)L+=Vector3.Distance(P[j],P[j-1]);return{i,a,b,ha,hb,H,r,ph,art,P,L,seite,mitte:P[n>>1],T:dauer(H),v:.7*Math.sqrt(19.6*H)}})
    this.fluessig(s);this.fest(s,welt.dinge.werfer)
    this.licht=welt.gel.feuer
  }
  ring(P,j){const t=P[Math.min(P.length-1,j+1)].subtract(P[Math.max(0,j-1)]).normalize(),u=P[j].normalizeToNew(),q=Vector3.Cross(t,u).normalize();return[q,Vector3.Cross(q,t)]}
  fluessig(s){
    const S=7,p=[],n=[],A=[],B=[],I=[]
    for(const b of this.list)if(!b.art){let l=0;for(let j=0;j<b.P.length;j++){const o=p.length/3;if(j)l+=Vector3.Distance(b.P[j],b.P[j-1]);const[q,r]=this.ring(b.P,j)
      for(let k=0;k<S;k++){const w=k/S*TAU,c=Math.cos(w),d=Math.sin(w);p.push(b.P[j].x,b.P[j].y,b.P[j].z);n.push(q.x*c+r.x*d,q.y*c+r.y*d,q.z*c+r.z*d);A.push(l/b.L,b.L,b.ph,b.r);B.push(b.seite.x,b.seite.y,b.seite.z,b.H);if(j){const m=(k+1)%S;I.push(o-S+k,o+k,o+m,o-S+k,o+m,o-S+m)}}}}
    const m=this.metall=new Mesh('Feuerbogen',s),d=new VertexData();d.positions=p;d.normals=n;d.indices=I;d.applyToMesh(m);m.setVerticesData('bogen',new Float32Array(A),false,4);m.setVerticesData('quer',new Float32Array(B),false,4)
    const q=m.material=new PBRMaterial('Metall',s);q.metallic=0;q.roughness=.6;q.specularIntensity=.3;q.albedoColor=new Color3(.03,.02,.02);q.backFaceCulling=false;q.fogEnabled=false;new Plugin(q,'Bogen',{bTakt:this.takt,bAuge:this.auge,bPuls:this.puls},{},BOGEN,['bogen','quer']);m.alwaysSelectAsActiveMesh=true;m.isPickable=false
  }
  // Vents at the feet, and the arches that have frozen.  Vertex colour: heat, tempering, phase of the arch, its height.
  fest(s,werfer){
    const p=[],F=[],I=[],A=[],S=11
    const rohr=(P,r,farbe,krumm)=>{for(let j=0;j<P.length;j++){const o=p.length/3,[q,t]=this.ring(P,j);for(let k=0;k<S;k++){const w=k/S*TAU,R=r(j,k),c=Math.cos(w)*R,d=Math.sin(w)*R;p.push(P[j].x+q.x*c+t.x*d,P[j].y+q.y*c+t.y*d,P[j].z+q.z*c+t.z*d);F.push(...farbe(j,k));A.push(q.x*c+t.x*d,q.y*c+t.y*d,q.z*c+t.z*d);if(j){const m=(k+1)%S;I.push(o-S+k,o+k,o+m,o-S+k,o+m,o-S+m)}}}}
    for(const b of this.list){const N=b.P.length-1
      if(b.art){const r=b.r*1.5,bruch=b.art===2?[.24+.16*hash(b.i,1),.66+.14*hash(b.i,2)]:[2,3]
        const teil=(von,bis)=>{const Q=b.P.slice(von,bis+1);if(Q.length<3)return;rohr(Q,(j,k)=>{const x=(j+von)/N,kante=Math.min(j,Q.length-1-j);return r*(.55+.75*Math.pow(2*x-1,2)+.55*hash(b.i,(j+von)>>1,k)*.5+.35*hash(b.i,(j+von)>>2,7))*(b.art===2&&(von?j:Q.length-1-j)<4?.25+.19*(von?j:Q.length-1-j):1)*(kante||x<.02||x>.98?1:.05)},j=>[0,(j+von)/N,b.ph,b.H/100])}
        b.art===2?(teil(0,Math.floor(bruch[0]*N)),teil(Math.ceil(bruch[1]*N),N)):teil(0,N)}
      for(const e of b.art?[]:[0,1]){                          // a cone of spatter, open at the top, tilted the way the metal leaves it
        const f=e?b.P[N]:b.P[0],nx=e?b.P[N-2]:b.P[2],ax=nx.subtract(f).normalize().add(f.normalizeToNew().scale(.9)).normalize(),h=b.r*(b.r>.8?5.2:5.6),P=[[-.9,2.9],[-.1,2.35],[.25,1.75],[.62,1.32],[.88,1.12],[1,1.0],[.96,.80],[.60,.66],[.1,.58]]
        const q0=Vector3.Cross(ax,b.seite).normalize(),o=p.length/3,Z=14;P.forEach(([y,w],j)=>{for(let k=0;k<Z;k++){const a=k/Z*TAU,ro=w*b.r*(b.r>.8?1.5:1.9)*(1+(j<6?.34:.10)*(hash(b.i*2+e,k,j>>1)-.5)),yy=(y+(j>2&&j<7?.22*(hash(b.i*2+e,k,9)-.5):0))*h,c=Math.cos(a)*ro,d=Math.sin(a)*ro;p.push(f.x+ax.x*yy+b.seite.x*c+q0.x*d,f.y+ax.y*yy+b.seite.y*c+q0.y*d,f.z+ax.z*yy+b.seite.z*c+q0.z*d);F.push(j>5?1:j>3?.45:j>2?.12:0,.9,b.ph,b.H/100);{const z=j>5?-1:1;A.push((b.seite.x*c+q0.x*d)*z,(b.seite.y*c+q0.y*d)*z,(b.seite.z*c+q0.z*d)*z)}if(j){const m=(k+1)%Z;I.push(o+(j-1)*Z+k,o+j*Z+m,o+j*Z+k,o+(j-1)*Z+k,o+(j-1)*Z+m,o+j*Z+m)}}})}}
    const m=this.stein=new Mesh('Schlacke',s),d=new VertexData(),n=[];VertexData.ComputeNormals(p,I,n);for(let i=0;i<n.length;i+=3)if(n[i]*A[i]+n[i+1]*A[i+1]+n[i+2]*A[i+2]<0){n[i]*=-1;n[i+1]*=-1;n[i+2]*=-1}   // normals always point away from the metal
    d.positions=p;d.normals=n;d.indices=I;d.applyToMesh(m);m.setVerticesData('bogen',new Float32Array(F),false,4)
    const q=m.material=new PBRMaterial('Schlacke',s);q.metallic=.25;q.roughness=.62;q.backFaceCulling=false;q.albedoColor=new Color3(1,1,1);new Plugin(q,'Schlacke',{bTakt:this.takt,bPuls:this.puls},{tFels:new Texture('/quellen/cliff_side_d.jpg',s)},SCHLACKE,['bogen']);m.receiveShadows=true;m.alwaysSelectAsActiveMesh=true;m.isPickable=false;werfer.push(m)
  }
  // how strongly metal flows in an arch at this moment, 0 to 1
  kraft(b,t){const z=((t/b.T+b.ph)%1)*b.T,an=b.T*AN,tau=b.L/b.v;return smooth(z,0,tau*.6)*(1-smooth(z,an,an+tau))}
  update(t){
    const w=this.w,c=w.cam.position;this.takt[0]=t;this.takt[1]=w.gel.zeit[3];this.auge[0]=c.x;this.auge[1]=c.y;this.auge[2]=c.z
    const nah=this.metall&&Vector3.DistanceSquared(c,this.list[4].mitte)<1500**2;this.metall.setEnabled(nah);this.stein.setEnabled(nah)
    // the strongest arches light the ground
    const q=nah?this.list.filter(b=>!b.art).map(b=>[b,this.kraft(b,t)*b.L*b.r/Math.max(80,Vector3.DistanceSquared(c,b.mitte)*.04)]).sort((a,b)=>b[1]-a[1]):[]
    this.licht.forEach((l,i)=>{const b=q[i]?.[0],k=b?this.kraft(b,t)*(.92+.08*Math.sin(t*5.1+i)):0;if(!b){l[3]=0;return}l[0]=b.mitte.x;l[1]=b.mitte.y;l[2]=b.mitte.z;l[3]=k*Math.min(16,b.L*b.r*.55)})
  }
}
