// The glow field: molten iron leaps along the lines of the field from vent to vent, in rows of arches like those over sun spots.  Some have frozen on the way: they are the ribs that stand elsewhere on the planet.
import {Mesh,VertexData,VertexBuffer,PBRMaterial,Color3,Vector3,Texture} from '@babylonjs/core'
import {Plugin,BOGEN,SCHLACKE,SPRITZER} from './shader.js'
import {clamp,hash,mix,rausch,smooth,TAU} from './kugel.js'
const G5=(1+Math.sqrt(5))/2,IKO=[[-1,G5,0],[1,G5,0],[-1,-G5,0],[1,-G5,0],[0,-1,G5],[0,1,G5],[0,-1,-G5],[0,1,-G5],[G5,0,-1],[G5,0,1],[-G5,0,-1],[-G5,0,1]].map(a=>new Vector3(...a).normalize()),FL=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]]   // corners and faces of an icosahedron
const los=(ph,r,n)=>{let k=Math.imul(Math.imul(Math.floor(ph*4096),1597334673)^Math.imul(r*8+n,3812015801),1597334673)>>>0;k=(k^k>>>15)>>>0;return k/4294967295}   // the same number as in the shader (LAUF)
const dauer=H=>26+1.1*H,AN=.62                                 // seconds of one round, the longest share of it in which metal flows

// The riders of an arch land ahead of its mouth and roll home on both sides of it: nothing lies on their way.  a, l = direction from the crosswise axis and distance
const bahn=(b,a,l)=>{const u=b.b.normalizeToNew(),r=b.seite.scale(Math.cos(a)*l).add(Vector3.Cross(b.seite,u).scale(Math.sin(a)*l)),vor=b.b.subtract(b.a);vor.subtractInPlace(u.scale(Vector3.Dot(vor,u))).normalize();const s=Math.abs(Vector3.Dot(r,Vector3.Cross(vor,u))),v=Vector3.Dot(r,vor);return s>.7&&s<4.8*(1+b.r)&&v<3.4*b.r+3.6}

export class Glut{
  constructor(welt){
    const E=welt.erde,s=welt.scene;this.w=welt;this.puls=welt.puls;this.takt=[0,1,0,0];this.auge=[0,0,0,0]
    this.list=E.p.boegen.map(([ax,ay,az,bx,by,bz,H,r,ph,lehn,art0],i)=>{const art=i%3?0:art0   // most of them flow
      const a=new Vector3(ax,ay,az),b=new Vector3(bx,by,bz),ha=E.height(a),hb=E.height(b),m=a.add(b).normalize(),seite=Vector3.Cross(m,b.subtract(a)).normalize(),n=art?46:clamp(Math.round(2.6*H/(r*.62)),110,380),P=[]
      for(let j=0;j<=n;j++){const s=j/n,w=Math.PI*s,k=.5-.5*Math.cos(w)*(1-.10*Math.sin(w)),y=Math.pow(Math.sin(w),.92)*H,d=a.scale(1-k).add(b.scale(k)).normalize();P.push(d.scale(E.R+mix(ha,hb,k)-.25+y).add(seite.scale(y*lehn)))}
      let L=0;for(let j=1;j<=n;j++)L+=Vector3.Distance(P[j],P[j-1]);return{i,a,b,ha,hb,H,r,ph,art,P,L,seite,mitte:P[n>>1],T:dauer(H),v:.7*Math.sqrt(19.6*H)}})
    this.fluessig(s);this.fest(s)
    this.licht=welt.gel.feuer
  }
  ring(P,j){const t=P[Math.min(P.length-1,j+1)].subtract(P[Math.max(0,j-1)]).normalize(),u=P[j].normalizeToNew(),q=Vector3.Cross(t,u).normalize();return[q,Vector3.Cross(q,t)]}
  fluessig(s){
    const S=16,p=[],n=[],A=[],B=[],C=[],I=[]
    for(const b of this.list)if(!b.art){let l=0;for(let j=0;j<b.P.length;j++){const o=p.length/3;if(j)l+=Vector3.Distance(b.P[j],b.P[j-1]);const[q,r]=this.ring(b.P,j),lauf=Vector3.Cross(r,q)
      for(let k=0;k<S;k++){const w=k/S*TAU,c=Math.cos(w),d=Math.sin(w);p.push(b.P[j].x,b.P[j].y,b.P[j].z);n.push(q.x*c+r.x*d,q.y*c+r.y*d,q.z*c+r.z*d);C.push(lauf.x,lauf.y,lauf.z);A.push(l/b.L,b.L,b.ph,b.r*1.3);B.push(b.seite.x,b.seite.y,b.seite.z,b.H);if(j){const m=(k+1)%S;I.push(o-S+k,o+k,o+m,o-S+k,o+m,o-S+m)}}}}
    // drops that splash where the metal comes down: place on the arch = 2 + number
    for(const b of this.list)if(!b.art){const f=b.P.at(-1),u=f.normalizeToNew(),q=Vector3.Cross(b.seite,u);for(let i=0;i<30;i++){const o=p.length/3,w=hash(b.i,i,3)*TAU,d=b.seite.scale(Math.cos(w)).add(q.scale(Math.sin(w))),g=b.r*(.10+.22*hash(b.i,i,4)),z=u.scale(b.r*2.2)
        for(const{x,y,z:k}of IKO){p.push(f.x+z.x,f.y+z.y,f.z+z.z);n.push((b.seite.x*x+u.x*y+q.x*k)*g,(b.seite.y*x+u.y*y+q.y*k)*g,(b.seite.z*x+u.z*y+q.z*k)*g);C.push(0,0,0);A.push(2+hash(b.i,i,5),b.L,b.ph,b.r);B.push(d.x,d.y,d.z,b.H)}
        for(const[x,y,z]of FL)I.push(o+x,o+y,o+z)}}
    const m=this.metall=new Mesh('Feuerbogen',s),d=new VertexData();d.positions=p;d.normals=n;d.indices=I;d.applyToMesh(m);m.setVerticesData('bogen',new Float32Array(A),false,4);m.setVerticesData('quer',new Float32Array(B),false,4);m.setVerticesData('bahn',new Float32Array(C),false,3)
    const q=m.material=new PBRMaterial('Metall',s);q.metallic=0;q.roughness=.6;q.specularIntensity=.3;q.albedoColor=new Color3(.03,.02,.02);q.backFaceCulling=false;q.fogEnabled=false;new Plugin(q,'Bogen',{bTakt:this.takt,bAuge:this.auge,bPuls:this.puls},{},BOGEN,['bogen','quer','bahn']);m.alwaysSelectAsActiveMesh=true;m.isPickable=false
  }
  // Vents at the feet, and the arches that have frozen.  Vertex colour: heat, tempering, phase of the arch, its height.
  fest(s){
    const p=[],F=[],I=[],A=[],S=11
    const rohr=(P,r,farbe,krumm)=>{for(let j=0;j<P.length;j++){const o=p.length/3,[q,t]=this.ring(P,j);for(let k=0;k<S;k++){const w=k/S*TAU,R=r(j,k),c=Math.cos(w)*R,d=Math.sin(w)*R;p.push(P[j].x+q.x*c+t.x*d,P[j].y+q.y*c+t.y*d,P[j].z+q.z*c+t.z*d);F.push(...farbe(j,k));A.push(q.x*c+t.x*d,q.y*c+t.y*d,q.z*c+t.z*d);if(j){const m=(k+1)%S;I.push(o-S+k,o+k,o+m,o-S+k,o+m,o-S+m)}}}}
    for(const b of this.list){const N=b.P.length-1
      if(b.art){const r=b.r*1.5,bruch=b.art===2?[.24+.16*hash(b.i,1),.66+.14*hash(b.i,2)]:[2,3]
        const teil=(von,bis)=>{const Q=b.P.slice(von,bis+1);if(Q.length<3)return;rohr(Q,(j,k)=>{const x=(j+von)/N,kante=Math.min(j,Q.length-1-j);return r*(.55+.75*Math.pow(2*x-1,2)+.55*hash(b.i,(j+von)>>1,k)*.5+.35*hash(b.i,(j+von)>>2,7))*(b.art===2&&(von?j:Q.length-1-j)<4?.25+.19*(von?j:Q.length-1-j):1)*(kante||x<.02||x>.98?1:.05)},j=>[-(.62+.38*Math.abs(2*(j+von)/N-1)**1.5),(j+von)/N,b.ph,b.H/100])}
        b.art===2?(teil(0,Math.floor(bruch[0]*N)),teil(Math.ceil(bruch[1]*N),N)):teil(0,N)}
      for(const e of b.art?[]:[0,1]){                          // a cone of spatter, open at the top, tilted the way the metal leaves it; its foot follows the slope
        const f=e?b.P[N]:b.P[0],nx=e?b.P[N-2]:b.P[2],ax=nx.subtract(f).normalize().add(f.normalizeToNew().scale(.9)).normalize(),h=b.r*(b.r>.8?5.2:5.6)*(e?.55:1),weit=e?1.45:1,P=[[-.9,2.9],[-.1,2.35],[.25,1.75],[.62,1.32],[.88,1.12],[1,1.0],[.96,.80],[.60,.66],[.1,.58]]
        const q0=Vector3.Cross(ax,b.seite).normalize(),o=p.length/3,Z=14;P.forEach(([y,w],j)=>{for(let k=0;k<Z;k++){const a=k/Z*TAU,ro=w*weit*b.r*(b.r>.8?1.5:1.9)*(1+(j<1?.12:j<6?.34:.10)*(hash(b.i*2+e,k,j>>1)-.5)),yy=(y+(j>2&&j<7?.22*(hash(b.i*2+e,k,9)-.5):0))*h,c=Math.cos(a)*ro,d=Math.sin(a)*ro;const v=new Vector3(f.x+ax.x*yy+b.seite.x*c+q0.x*d,f.y+ax.y*yy+b.seite.y*c+q0.y*d,f.z+ax.z*yy+b.seite.z*c+q0.z*d);if(j<2){const l=v.length(),E=this.w.erde;v.scaleInPlace(Math.min(l,E.R+E.height(v.scale(1/l))-(j?.05:.7))/l)}p.push(v.x,v.y,v.z);F.push(j>5?1:j>3?.45:j>2?.12:0,.9,b.ph,b.H/100);{const z=j>5?-1:1;A.push((b.seite.x*c+q0.x*d)*z,(b.seite.y*c+q0.y*d)*z,(b.seite.z*c+q0.z*d)*z)}if(j){const m=(k+1)%Z;I.push(o+(j-1)*Z+k,o+j*Z+m,o+j*Z+k,o+(j-1)*Z+k,o+(j-1)*Z+m,o+j*Z+m)}}})}}
    for(const b of this.list)for(const e of[0,1]){const m=e?b.b:b.a,h0=e?b.hb:b.ha,r=b.r*(b.art?1.5:1.9),u=m,q=Vector3.Cross(b.seite,u).normalize(),x0=Vector3.Cross(u,q),punkt=(w,l)=>{const d=m.scale(this.w.erde.R).add(x0.scale(Math.cos(w)*l)).add(q.scale(Math.sin(w)*l)).normalize();return[d,this.w.erde.height(d)]}
      {const o=p.length/3,Z=32,P=[[.8,.95],[1.25,.66],[2.0,.36],[3.1,.16],[4.6,-.5]],lappen=a=>1+.30*Math.sin(a*3+b.ph*40)+.22*Math.sin(a*5+b.ph*90+e)+.10*Math.sin(a*11+b.ph*20);P.forEach(([w,y],j)=>{for(let k=0;k<Z;k++){const a=k/Z*TAU,l=w*r*mix(1,lappen(a),j/4)*(1+.16*(hash(b.i*2+e,k>>1,11)-.5)*Math.min(1,j*.6)),[d,h]=punkt(a,l),f=d.scale(this.w.erde.R+h+y*r*(1+.5*(hash(b.i*2+e,k,j+20)-.5)));p.push(f.x,f.y,f.z);F.push(b.art?0:[.5,.12,0,0,0][j],b.art?.55-.1*j:.9,b.ph,b.H/100);A.push(d.x+.4*(x0.x*Math.cos(a)+q.x*Math.sin(a)),d.y+.4*(x0.y*Math.cos(a)+q.y*Math.sin(a)),d.z+.4*(x0.z*Math.cos(a)+q.z*Math.sin(a)));if(j){const n=(k+1)%Z;I.push(o+(j-1)*Z+k,o+j*Z+n,o+j*Z+k,o+(j-1)*Z+k,o+(j-1)*Z+n,o+j*Z+n)}}})}
      for(let i=0;i<18;i++){const z=hash(b.i*2+e,i,31),l=r*(1.5+5.5*z*z);let a=hash(b.i*2+e,i,32)*TAU;for(let n=0;e&&!b.art&&n<16&&bahn(b,a,l);n++)a+=TAU/17;const [d,h]=punkt(a,l),g=r*(.16+.42*hash(b.i,i,33)**2)*(1.2-.5*z),c=d.scale(this.w.erde.R+h-g*.05),o=p.length/3,E=[];for(let k=0;k<8;k++){const w=k&2?.10+.30*hash(b.i+e,i,k+70):1,v=new Vector3((k&1?1:-1)*(.6+.7*hash(b.i+e,i,k+40))*w,(k&2?1.3:-1)*(.5+.5*hash(b.i+e,i,k+50)),(k&4?1:-1)*(.6+.7*hash(b.i+e,i,k+60))*w);E.push(v)}
        for(const[k1,k2,k3,k4]of[[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]]){const o=p.length/3,mm=E[k1].add(E[k2]).add(E[k3]).add(E[k4]);for(const k of[k1,k2,k3,k4]){const v=E[k];for(const t of['x','y','z'])p.push(c[t]+(x0[t]*v.x+d[t]*v.y+q[t]*v.z)*g);F.push(0,hash(b.i,i,34),b.ph,b.H/100);A.push(x0.x*mm.x+d.x*mm.y+q.x*mm.z,x0.y*mm.x+d.y*mm.y+q.y*mm.z,x0.z*mm.x+d.z*mm.y+q.z*mm.z)}I.push(o,o+1,o+2,o,o+2,o+3)}}}
    // a pillow of iron that stiffened: d = where, y = height of its middle, g = size, ex/ez = its axes, la = how long, heiss(direction out of it) = heat
    const kissen=(i,d,y,g,ex,ez,la,z1,z2,A0,B0,rauh,heiss)=>{const o=p.length/3,z=d.scale(this.w.erde.R+y);for(let j=0;j<=B0;j++)for(let k=0;k<A0;k++){const t=j/B0*Math.PI,s1=Math.sin(t)*(1+rauh*(hash(i,j,k)-.5)),u=k/A0*TAU,n=ex.scale(Math.cos(u)*s1).add(ez.scale(Math.sin(u)*s1)).add(d.scale(Math.cos(t))),v=z.add(ex.scale(Math.cos(u)*s1*g*la)).add(ez.scale(Math.sin(u)*s1*g)).add(d.scale(Math.cos(t)*g*.62));p.push(v.x,v.y,v.z);A.push(n.x,n.y,n.z);F.push(-Math.max(.02,heiss(n)),z1,z2,.2);if(j){const m=(k+1)%A0;I.push(o+(j-1)*A0+k,o+j*A0+m,o+j*A0+k,o+(j-1)*A0+k,o+(j-1)*A0+m,o+j*A0+m)}}}
    for(const f of Object.values(this.w.erde.p.fluss))if(f.hot){   // a stream builds its own banks: heaps of slag on both sides, still red where they lean over the melt
      const R=this.w.erde.R,Q=f.p.map(a=>new Vector3(...a)),h0=Math.round(f.p[0][0]*1e4);let nr=0,rest=0
      for(let i=1;i<Q.length-1;i++){const l=Vector3.Distance(Q[i],Q[i-1])*R,t=Q[i].subtract(Q[i-1]).normalize(),q=Vector3.Cross(Q[i],t).normalize();for(;rest<l;rest+=.50){const s=rest/l,m=Vector3.Lerp(Q[i-1],Q[i],s),w=f.w[i-1]+(f.w[i]-f.w[i-1])*s
          for(const seite of[-1,1]){const h=k=>hash(++nr*3+k,h0,k),g=.30+.62*h(1)**2,weg=w+.05+g*.5+1.0*h(2)**2,d=m.add(q.scale(seite*weg/R)).add(t.scale((h(3)-.5)*.8/R)).normalize(),b=this.w.erde.height(d),wi=(h(4)-.5)*1.3,ex=t.scale(Math.cos(wi)).add(q.scale(Math.sin(wi))),z=h(5)*.35,nah=clamp(1.25-(weg-w)*.8,0,1)
            kissen(nr,d,b+g*(.25+.35*h(6)),g,ex,Vector3.Cross(ex,d),1.1+.8*h(7),h(8),h(9),9,5,.5,n=>nah*(.02+z*.35+.34*Math.max(0,-seite*Vector3.Dot(n,q))))}}rest-=l}}
    for(const f of Object.values(this.w.erde.p.fluss))if(f.hot){   // where a stream meets the sea it freezes into heaps of pillows
      const R=this.w.erde.R,c=new Vector3(...f.p.at(-1)),x0=c.subtract(new Vector3(...f.p.at(-3))).normalize(),q=Vector3.Cross(c,x0).normalize(),M=[c];(this.muendung??=[]).push(M)
      for(let i=0;i<110;i++){const h=k=>hash(i,k,Math.round(f.p[0][0]*1e4)),a=(h(1)-.5)*3.1,l=-3+17*Math.sqrt(h(2)),g=(.45+1.25*h(3)**2)*(1.15-.03*l),d=c.add(x0.scale(Math.cos(a)*l/R)).add(q.scale(Math.sin(a)*l*(l>0?1:2)/R)).normalize(),b=this.w.erde.height(d),y=Math.max(b,-1.4)+g*(.12+.35*h(4));if(b<-3.5||b>1.2)continue;if(i%12===0&&l>1)M.push(d)
        const w=h(5)*TAU,ex=x0.scale(Math.cos(w)).add(q.scale(Math.sin(w)));kissen(i,d,y,g,ex,Vector3.Cross(ex,d),1.1+.9*h(6),h(7),h(8),9,6,.22,()=>(.85-.06*Math.max(0,l))*(y<.1?.35:1))}}
    const n=[];VertexData.ComputeNormals(p,I,n);for(let i=0;i<n.length;i+=3)if(n[i]*A[i]+n[i+1]*A[i+1]+n[i+2]*A[i+2]<0){n[i]*=-1;n[i+1]*=-1;n[i+2]*=-1}   // normals always point away from the metal
    const q=new PBRMaterial('Schlacke',s);q.metallic=.25;q.roughness=.62;q.backFaceCulling=false;q.albedoColor=new Color3(1,1,1);new Plugin(q,'Schlacke',{bTakt:this.takt,bPuls:this.puls},{tFels:new Texture('/quellen/cliff_side_d.jpg',s)},SCHLACKE,['bogen'])
    const teile=new Map(),W=60;for(let i=0;i<I.length;i+=3){const a=I[i]*3,k=[0,1,2].map(j=>Math.floor(p[a+j]/W)).join();(teile.get(k)??teile.set(k,[]).get(k)).push(I[i],I[i+1],I[i+2])}   // half a million triangles in pieces of sixty metres, so that only what is in sight is drawn and only what is near throws a shadow
    this.stein=[...teile.values()].map(J=>{const neu=new Map(),m=new Mesh('Schlacke',s),d=new VertexData(),P=[],N=[],B=[];d.indices=J.map(i=>{let k=neu.get(i);if(k===undefined){neu.set(i,k=neu.size);P.push(p[i*3],p[i*3+1],p[i*3+2]);N.push(n[i*3],n[i*3+1],n[i*3+2]);B.push(F[i*4],F[i*4+1],F[i*4+2],F[i*4+3])}return k})
      d.positions=P;d.normals=N;d.applyToMesh(m);m.setVerticesData('bogen',new Float32Array(B),false,4);m.material=q;m.receiveShadows=true;m.isPickable=false;m.freezeWorldMatrix();const K=m.getBoundingInfo().boundingSphere;return{m,mitte:K.centerWorld,weit:(130+K.radiusWorld)**2,wirft:false}})
  }
  // drops that miss: every arch has its own heap of them, built when somebody first comes near
  spritzer(b){
    const E=this.w.erde,R=E.R,K=[...IKO],F=[],E2={},s=this.w.scene
    for(const f of FL){const m=(i,j)=>E2[Math.min(i,j)+'/'+Math.max(i,j)]??=K.push(K[i].add(K[j]).normalize())-1,[a,b,c]=f,ab=m(a,b),bc=m(b,c),ca=m(c,a);F.push(a,ab,ca,b,bc,ab,c,ca,bc,ab,bc,ca)}
    let q=this.tropfen;if(!q){q=this.tropfen=new PBRMaterial('Spritzer',s);q.metallic=.35;q.roughness=.5;q.albedoColor=new Color3(1,1,1);q.backFaceCulling=false;new Plugin(q,'Spritzer',{bTakt:this.takt},{},SPRITZER,['bogen','quer','start'])}
    const p=[],N=[],B=[],Q=[],S=[],I=[],u=b.b.clone().normalize(),x=b.seite,z=Vector3.Cross(x,u),T=b.T,tau=b.L/b.v,h=(...k)=>hash(b.i*7+k[0],k[1],k[2]??3),st=u.scale(R+b.hb+b.r*2.4),RU=6
    for(let c=0;c<13;c++){let a=h(c,1)*TAU,l=b.r*(3.1+7*h(c,2)**1.4)+.4;for(let n=0;n<16&&bahn(b,a,l);n++)a+=TAU/17;const co=Math.floor(h(c,3)*RU),lehn=.35*h(c,4),zahl=c<8?12:3,g0=b.r*(.24+.26*h(c,5))+.05;let hoch=0
      for(let j=0;j<zahl;j++){const aus=c<8?.5*g0*j*lehn:g0*2.6*j,w=c<8?a:a+j*2.1,d=u.scale(R).add(x.scale(Math.cos(a)*l+Math.cos(w)*aus+g0*.7*(h(c,j,8)-.5))).add(z.scale(Math.sin(a)*l+Math.sin(w)*aus+g0*.7*(h(c,j,9)-.5))).normalize(),g=g0*(c<8?1.15-.055*j:.8)*(.75+.5*h(c,j,10)),y=E.height(d)+(c<8?hoch:0)+g*.22,m=d.scale(R+y),o=p.length/3;hoch+=g*.60
        const fl=.7+.35*Math.sqrt(l)+.5*h(c,j,11),tl=tau*1.05+fl+(T*AN-fl)*(.04+.86*((j%3+h(c,j,12))/3));for(const n of K){p.push(m.x,m.y,m.z);N.push(n.x,n.y,n.z);B.push(Math.floor(j/3),tl,b.ph,b.H);Q.push(g,co,fl,RU);S.push(st.x,st.y,st.z)}for(const i of F)I.push(o+i)}}
    const m=new Mesh('Spritzer',s),v=new VertexData();v.positions=p;v.normals=N;v.indices=I;v.applyToMesh(m);m.setVerticesData('bogen',new Float32Array(B),false,4);m.setVerticesData('quer',new Float32Array(Q),false,4);m.setVerticesData('start',new Float32Array(S),false,3);m.material=q;m.receiveShadows=true;m.alwaysSelectAsActiveMesh=true;m.isPickable=false;return m
  }
  // how strongly metal flows in an arch at this moment, 0 to 1
  kraft(b,t){const q=t/b.T+b.ph,r=Math.floor(q),z=(q-r-.15*los(b.ph,r,0))*b.T,an=b.T*(.30+.32*los(b.ph,r,1)),tau=b.L/b.v;return smooth(z,0,tau*.6)*(1-smooth(z,an,an+tau))}
  update(t){
    const w=this.w,c=w.cam.position;this.takt[0]=t;this.takt[1]=w.gel.zeit[3];this.auge[0]=c.x;this.auge[1]=c.y;this.auge[2]=c.z
    const nah=this.metall&&Vector3.DistanceSquared(c,this.list[4].mitte)<1500**2;this.metall.setEnabled(nah&&!w.tief);for(const k of this.stein){k.m.setEnabled(nah);const wirft=nah&&Vector3.DistanceSquared(c,k.mitte)<k.weit;if(wirft!==k.wirft){k.wirft=wirft;wirft?w.schatten.addShadowCaster(k.m,false):w.schatten.removeShadowCaster(k.m,false)}}for(const b of this.list)if(!b.art){const da=nah&&Vector3.DistanceSquared(c,b.fuss??=b.b.scale(w.erde.R+b.hb))<(60+b.r*60)**2;if(da)b.spritzer??=this.spritzer(b);b.spritzer?.setEnabled(da)}
    // the strongest arches light the ground
    const q=nah?this.list.filter(b=>!b.art).map(b=>[b,this.kraft(b,t)*b.L*b.r/Math.max(80,Vector3.DistanceSquared(c,b.mitte)*.04)]).sort((a,b)=>b[1]-a[1]):[]
    this.licht.forEach((l,i)=>{const b=q[i]?.[0],k=b?this.kraft(b,t)*(.78+.30*rausch(t*.8,i+91)+.10*rausch(t*5,i+95)):0;if(!b){l[3]=0;return}l[0]=b.mitte.x;l[1]=b.mitte.y;l[2]=b.mitte.z;l[3]=k*Math.min(16,b.L*b.r*.55)})
  }
}
