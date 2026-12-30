// Animals held together by the field: hoops with a floating core, strings of loose beads, coils that walk, ribbons that fly along the lines, swarms of living filings.
// Each herd is one object: its parts are thin instances, every place is a function of the herd's own time.
import {Vector3,Quaternion,Matrix,Mesh,MeshBuilder,VertexData,VertexBuffer,PBRMaterial,Color3} from '@babylonjs/core'
import {clamp,smooth,mix,hash,TAU,MAG,feld} from './kugel.js'
import {Plugin,SCHWARM,BAND} from './shader.js'

const V=(x,y,z)=>new Vector3(x,y,z),UP=V(0,1,0),A=V(0,0,0),B=V(0,0,0),C=V(0,0,0),D=V(0,0,0),PI=Math.PI
// Seconds since the front of the pulse went by here (negative: not yet), and how strongly it still holds everything
export const seit=(puls,d)=>puls[1]<=0?-1:(puls[0]-Math.acos(clamp(Vector3.Dot(d,MAG),-1,1)))/.052
export const griff=s=>s<0?0:smooth(s,0,.35)*(1-smooth(s,5.5,8))

export class Schar{
  constructor(l,H,kind,zahl){                                  // zahl: part -> how many
    this.l=l;this.H=H;this.ort=H.ort;this.kind=kind;this.teile={};this.meshes=[];this.t0=null;this.tz=0
    for(const[name,n]of Object.entries(zahl)){const src=l.boxen[kind].meshes.find(m=>m.getTotalVertices()&&(m.name===name||m.parent?.name===name||m.name.startsWith(name+'_')));if(!src)throw new Error(kind+': Teil '+name+' fehlt')
      const m=src.clone(kind+name,null);m.makeGeometryUnique();m.alwaysSelectAsActiveMesh=true;m.isPickable=false;m.receiveShadows=true;m.position.setAll(0);m.rotationQuaternion=Quaternion.Identity();m.scaling.setAll(1);m.setEnabled(true)
      const b=new Float32Array(n*16);m.thinInstanceSetBuffer('matrix',b,16,false);this.teile[name]={m,b,n};this.meshes.push(m)}
  }
  wesen(n,scale){this.list=Array.from({length:n},(_,i)=>({a:{root:{position:V(0,0,0)},lokal:[0,0,0],kurs:0,scale:scale(i)*(this.H.h.g??1),kind:this.kind,pose(){},meshes:[]}}))}   // g: herds of giants
  weg(){for(const m of this.meshes)m.dispose()}
  // own time: stands still while the pulse holds the herd
  zeit(t){const w=this.fest=griff(this.s=seit(this.l.welt.puls,this.ort.c)),dt=this.t0==null||Math.abs(t-this.t0)>.6?null:t-this.t0,h=this.l.welt.him;if(dt==null)this.schlaf=[]
    this.dunkel=h?smooth(-Vector3.Dot(this.ort.c,h.sonne(this.l.welt.phi)),.02,.16):0;this.dz=(dt??0)*(1-w)*this.dunkel;this.tz=dt==null?t:this.tz+(1-w)*dt;this.t0=t;return this.tz}
  // at night the one who rests (x: 0 to 1) loses time and so rests longer; a walk once begun is finished at full pace
  uhr(i,z){return z-(this.schlaf[i]??0)}
  ruht(i,x){this.schlaf[i]=(this.schlaf[i]??0)+this.dz*x}
  // part k of a kind: place in the patch (y above the sea), axes of the model in the patch (x, y up, z forward), size
  setz(name,k,x,y,z,X,Y,Z,s){const o=this.ort,b=this.teile[name].b,i=k*16;o.turn(x,z,X,A);o.turn(x,z,Y,B);o.turn(x,z,Z,C);o.dir(x,z,D).scaleInPlace(o.R+y)
    b[i]=A.x*s;b[i+1]=A.y*s;b[i+2]=A.z*s;b[i+4]=B.x*s;b[i+5]=B.y*s;b[i+6]=B.z*s;b[i+8]=C.x*s;b[i+9]=C.y*s;b[i+10]=C.z*s;b[i+12]=D.x;b[i+13]=D.y;b[i+14]=D.z;b[i+15]=1}
  merke(i,x,y,z,kurs,boden){const a=this.list[i].a;a.lokal=[x,y,z];a.kurs=kurs;this.ort.dir(x,z,a.root.position).scaleInPlace(this.ort.R+(boden??y))}
  fertig(){for(const q of Object.values(this.teile))q.m.thinInstanceBufferUpdated('matrix')}
  spieler(){const w=this.l.welt,c=w?.dritte?w.pos:this.l.s.activeCamera?.position;if(!c)return null;const[x,z]=this.ort.local(c.normalizeToNew());return[x,c.length()-this.ort.R,z]}
}
// A closed way over open ground: returns at(metres) -> [x, z, heading, curvature] and its length
export function rundweg(H,seed,r0,frei,nass=.3,ox=0,oz=0){
  const o=H.ort;let best=null
  for(let n=0;n<44;n++){const r=k=>hash(seed,n,k),R=r0*(.75+.6*r(1))*(1-n*.012),a2=.32*r(2),a3=.16*r(3),p2=r(4)*TAU,p3=r(5)*TAU,cx=ox+(r(6)-.5)*n*.5,cz=oz+(r(7)-.5)*n*.5,N=96,P=[]
    let bad=n*.03;for(let i=0;i<N;i++){const a=i/N*TAU,q=R*(1+a2*Math.sin(2*a+p2)+a3*Math.sin(3*a+p3)),x=cx+q*Math.cos(a),z=cz+q*Math.sin(a),h=o.height(x,z);P.push([x,z]);if(h<nass)bad+=1;if(Math.hypot(o.height(x+.8,z)-h,o.height(x,z+.8)-h)/.8>.55)bad+=.6
      for(const[u,v,w]of H.hart)if(Math.hypot(x-u,z-v)<w+frei)bad+=1;for(const l of H.streams)if(Math.hypot(x-l[0],z-l[1])<l[2]+.4&&!(h>l[3]+.25))bad+=1}
    if(!best||bad<best.bad)best={bad,P};if(best.bad<.6)break}
  const P=best.P,N=P.length,L=[0];for(let i=0;i<N;i++){const a=P[i],b=P[(i+1)%N];L.push(L[i]+Math.hypot(a[0]-b[0],a[1]-b[1]))}const G=L[N]
  const punkt=s=>{s=((s%G)+G)%G;let i=Math.min(N-1,s/G*N|0);while(L[i]>s)i--;while(L[i+1]<s)i++;const f=(s-L[i])/(L[i+1]-L[i]),p=k=>P[(k+N)%N],g=k=>{const a=p(i-1)[k],b=p(i)[k],c=p(i+1)[k],d=p(i+2)[k];return b+.5*f*(c-a+f*(2*a-5*b+4*c-d+f*(3*(b-c)+d-a)))};return[g(0),g(1)]}
  return{bad:best.bad,G,at(s){const[x,z]=punkt(s),[a,b]=punkt(s+.35),[c,d]=punkt(s-.35),th=Math.atan2(a-c,b-d),[e,f]=punkt(s+.9),h2=Math.atan2(e-a,f-b);let k=h2-th;k=Math.atan2(Math.sin(k),Math.cos(k))/.8;return[x,z,th,k]}}
}
export const rampe=(x,T,a,b)=>x<=0?0:x<a?x*x/(2*a):x<T-b?x-a/2:x<T?T-b-a/2+(b-(T-x)**2/b)/2:T-a/2-b/2   // way at unit speed with soft start and stop

// ---------------------------------------------------------------- the hoop: rolls in a line, settles like a coin, grazes lying flat
class Reifling extends Schar{
  constructor(l,H,n){super(l,H,'reifling',{Reif:n,Kern:n});const r=k=>hash(H.h.seed,k);this.n=n;this.wesen(n,i=>i===n-1&&n>2?.52:.86+.26*r(30+i));this.weg_=rundweg(H,H.h.seed,11,1.0*(H.h.g??1));this.r=l.infos.reifling.radius;this.ph=r(3)}
  update(t){
    const z=this.zeit(t),T=[12.5,2.8,9+4*this.ph,2.2],S=T.reduce((a,b)=>a+b),v=3.5,far=v*(T[0]-1.85),w=this.fest,cam=this.spieler(),zr=this.uhr(0,z)+this.ph*S,rast=i=>{const u=((zr-i*.42)%S+S)%S-T[0]-T[1];return smooth(u,.5,2)*smooth(T[2]-u,.5,2)}
    this.ruht(0,.93*Math.min(rast(0),rast(this.n-1)))
    for(let i=0;i<this.n;i++){
      const g=this.list[i].a,s=g.scale,R=this.r*s,q=zr-i*.42,c=Math.floor(q/S),u=q-c*S,weg=c*far+v*rampe(u,T[0],1.5,2.2)-i*2.5
      const[x,zz,th,k]=this.weg_.at(weg),vv=u<T[0]?v*Math.min(1,u/1.5,(T[0]-u)/2.2):0;let al=PI/2,psi=0,lehne=clamp(Math.atan(vv*vv*k/9.8),-.6,.6)
      const nieder=u<T[0]?0:u<T[0]+T[1]?(u-T[0])/T[1]:u<T[0]+T[1]+T[2]?1:1-(u-T[0]-T[1]-T[2])/T[3]
      if(nieder>0){const e=nieder;al=mix(PI/2,.085,Math.pow(e,1.35));psi=5.2*(Math.pow(1.07-e,-.62)-Math.pow(1.07,-.62))*(e<1?1:1)+(e===1?(u-T[0]-T[1])*.55*smooth(u-T[0]-T[1],0,1)*smooth(T[0]+T[1]+T[2]-u,0,1):0)}
      if(w>0){al=mix(al,PI/2,w);psi+=this.s*7*w;lehne*=1-w}
      // normal of the hoop: the axle, tipped towards the sky when it lies down
      const a0=th+PI/2+psi,ca=Math.cos(al+lehne),sa=Math.sin(al+lehne),N=V(Math.sin(a0)*sa,ca,Math.cos(a0)*sa),F=Vector3.Cross(N,UP);if(F.lengthSquared()<1e-6)F.set(1,0,0);F.normalize();const Y=Vector3.Cross(F,N)
      const roll=weg/R-psi*Math.cos(al),co=Math.cos(roll),si=Math.sin(roll),Z=F.scale(-co).add(Y.scale(si)),Yr=Y.scale(co).add(F.scale(si))   // turned about the axle
      const b=this.ort.height(x,zz),hoch=R*Math.abs(Math.sin(al+lehne))+.14*s*Math.abs(ca)+(w>0?.10*w*Math.abs(Math.sin(this.s*5)):0)-.05*s,y=b+hoch,off=R*Math.cos(al+lehne)
      const mx=x-Math.sin(a0)*0*off,mz=zz
      this.setz('Reif',i,mx,y,mz,Vector3.Cross(Yr,Z),Yr,Z,s)
      // the core stays upright, lags behind when the hoop speeds up, and looks at whoever comes near
      const acc=u<1.5?v/1.5:u>T[0]-2.2&&u<T[0]?-v/2.2:0,lag=-.045*acc*s,ruh=nieder>.5?1:0;let blick=th+(ruh?.9*Math.sin(z*.31+i*2)+.5*Math.sin(z*.83+i):.12*Math.sin(z*1.7+i))
      if(cam){const dx=cam[0]-x,dz=cam[2]-zz,dd=Math.hypot(dx,dz),n=1-smooth(dd,8,13);if(n>0&&Math.abs(cam[1]-y)<8){let e=Math.atan2(dx,dz)-blick;e=Math.atan2(Math.sin(e),Math.cos(e));blick+=e*n}}
      if(w>0)blick+=this.s*-3*w
      const nick=.10*Math.sin(z*1.1+i*1.7)-acc*.05,kz=V(Math.sin(blick)*Math.cos(nick),Math.sin(nick),Math.cos(blick)*Math.cos(nick)),kx=Vector3.Cross(UP,kz).normalize(),ky=Vector3.Cross(kz,kx)
      this.setz('Kern',i,x+Math.sin(th)*lag,Math.max(y+(.035*Math.sin(z*2.1+i*1.3))*s,b+.46*s),zz+Math.cos(th)*lag,kx,ky,kz,s)
      this.merke(i,x,b+R,zz,th,b)}
    this.fertig()}
}

// ---------------------------------------------------------------- the string of beads: stands as a column, pours itself out at the foot, snakes on and climbs up anew
const PERLEN=[1,.86,.74,.62,.52,.42,.33]
class Kettling extends Schar{
  constructor(l,H,n){super(l,H,'kettling',{Kopf:n,Glied:n*(PERLEN.length-1)});this.n=n;this.wesen(n,i=>.9+.35*hash(H.h.seed,i,3));this.st=[];this.wege=new Map()
    for(let i=0;i<n;i++){const o=[0];for(let k=1;k<PERLEN.length;k++)o.push(o[k-1]+(PERLEN[k-1]+PERLEN[k])*.40*.86+.16);this.st.push({o:o.map(x=>x*this.list[i].a.scale),L:0,ph:hash(H.h.seed,i,5)*30,vor:0})}}
  ort_(i,c){                                                   // the c-th standing place: level, dry, free
    const H=this.H,o=this.ort;let best=null;for(let k=0;k<14;k++){const a=hash(H.h.seed+i*77,c,k)*TAU,r=3+15*Math.sqrt(hash(H.h.seed+i*77,c,k+50)),x=Math.cos(a)*r,z=Math.sin(a)*r,h=o.height(x,z),st=Math.hypot(o.height(x+1,z)-h,o.height(x,z+1)-h);let bad=k*.05+st*2+(h<.4?9:0);for(const[u,v,w]of H.hart)if(Math.hypot(x-u,z-v)<w+1.1)bad+=3;if(!best||bad<best[0])best=[bad,x,z]}return best}
  bahn(i,c){const key=i+'/'+c;let w=this.wege.get(key);if(w)return w
    const s=this.list[i].a.scale,o=this.ort,[,x0,z0]=this.ort_(i,c),[,x1,z1]=this.ort_(i,c+1),L=this.st[i].o.at(-1),h0=.42*s,dx=x1-x0,dz=z1-z0,d=Math.hypot(dx,dz)||1,ux=dx/d,uz=dz/d,g0=o.height(x0,z0),g1=o.height(x1,z1),P=[]
    for(let k=0;k<=8;k++)P.push([x0,g0+h0+L*(1-k/8),z0,ux,uz])
    const n=Math.max(6,Math.ceil(d/.9)),ende=d-Math.min(2.6,d*.3);for(let k=1;k<=n;k++){const e=ende*k/n,q=.9*Math.sin(e*1.1)*smooth(e,0,1.5)*smooth(ende-e,0,2),x=x0+ux*e-uz*q,z=z0+uz*e+ux*q;P.push([x,o.height(x,z)+.62*s,z,ux,uz])}
    const top=g1+h0+L+1.0*s,e0=ende,a=P.at(-1)[1];for(const[f,y]of[[.35,.18],[.62,.50],[.78,.82],[.90,1.0]])P.push([x0+ux*(e0+(d-e0)*f),mix(a,top,y),z0+uz*(e0+(d-e0)*f),ux,uz])
    for(let k=0;k<=8;k++)P.push([x1,g1+h0+L*(1-k/8)*1.0,z1,ux,uz])
    const Q=[P[0]];for(let k=0;k<P.length-1;k++){const p=j=>P[clamp(j,0,P.length-1)];for(let m=1;m<=5;m++){const f=m/5;Q.push([0,1,2,3,4].map(j=>{const a=p(k-1)[j],b=p(k)[j],c=p(k+1)[j],e=p(k+2)[j];return b+.5*f*(c-a+f*(2*a-5*b+4*c-e+f*(3*(b-c)+e-a)))}))}}
    const S=[0];for(let k=1;k<Q.length;k++)S.push(S[k-1]+Math.hypot(Q[k][0]-Q[k-1][0],Q[k][1]-Q[k-1][1],Q[k][2]-Q[k-1][2]))
    w={Q,S,von:S[40],bis:S.at(-1)};this.wege.set(key,w);if(this.wege.size>60)this.wege.delete(this.wege.keys().next().value);return w}
  update(t){
    const dn=this.t0==null||Math.abs(t-this.t0)>.6?null:t-this.t0,z=this.zeit(t),w=this.fest,cam=this.spieler();let gl=0
    for(let i=0;i<this.n;i++){const st=this.st[i],s=this.list[i].a.scale;let q=this.uhr(i,z)+st.ph+st.vor+1000,c=0
      const steh=16+12*hash(this.H.h.seed,i,9),zyk=steh+9;c=Math.floor(q/zyk);const u=q-c*zyk,W=this.bahn(i,c),f=u<steh?0:smooth((u-steh)/9),kopf=mix(W.von,W.bis,f),ruht=u<steh?1:0,wieg=smooth(u,.4,2.6)*smooth(steh-u,.3,1.6)*(1-.75*this.dunkel)*(1-w);{const a=this.list[i].a.lokal,weit=cam?Math.hypot(cam[0]-a[0],cam[2]-a[2])||1:99,dd=cam&&Math.abs(cam[1]-a[1])<8?weit:99,zi=ruht*(1-smooth(dd,7,11))*smooth(dd,1.6,2.6)*(1-w)*smooth(steh-u,.3,1.6);st.nah=!dn?zi:st.nah+(zi-st.nah)*Math.min(1,dn*1.1);st.zu=cam?[(cam[0]-a[0])/weit,(cam[2]-a[2])/weit,Math.min(1.9*s,Math.max(0,weit-1.5))]:st.zu??[0,0,0]}   // whoever comes near is looked at: the column bows over to them, draws back, bows again
      this.ruht(i,.86*smooth(u,2,4)*smooth(steh-u,1,3));st.c=c;st.u=u;st.steh=steh;st.zyk=zyk
      for(let k=0;k<PERLEN.length;k++){const a=Math.max(0,kopf-st.o[k]);let j=st['j'+k]??0;if(!(W.S[j]<=a))j=0;while(j<W.S.length-2&&W.S[j+1]<a)j++;st['j'+k]=j
        const g=(a-W.S[j])/Math.max(1e-6,W.S[j+1]-W.S[j]),P=W.Q[j],R=W.Q[j+1],x=mix(P[0],R[0],g),zz=mix(P[2],R[2],g);let y=mix(P[1],R[1],g)+.045*s*(1+k*.3)*Math.sin(z*.95-k*.75+i);const g0=this.ort.height(x,zz)
        if(w>0)y+=w*(st.o[k]*.55+.10*Math.sin(this.s*16+k))
        // standing it is never still: a slow wave climbs from bead to bead, the whole column leans over and back like a snake before its charmer, and with every breath the gaps open and close
        const wq=z*1.25-k*.72+i*2,wa=wieg*s*k*(.13+.06*Math.sin(z*.31+i)),wr=z*.23+i*1.7,sx=wa*Math.sin(wq)*Math.cos(wr)+wieg*s*k*k*.022*Math.sin(z*.37),nb=st.nah*(k/6)**2*(.72+.28*Math.sin(z*1.1+i)),bx=st.zu[0]*st.zu[2]*nb,bz=st.zu[1]*st.zu[2]*nb;y-=st.zu[2]*.50*nb*(k/6);const sz=wa*Math.sin(wq)*Math.sin(wr);y+=wieg*s*k*.075*(1+Math.sin(z*1.05+i*3))-.02*s*k*k*wieg*Math.sin(z*.37)**2
        y=Math.max(y,g0+.36*s*PERLEN[k])
        const hx=mix(P[3],R[3],g),hz=mix(P[4],R[4],g);let th=Math.atan2(R[0]-P[0]+hx*.02,R[2]-P[2]+hz*.02);if(ruht)th=Math.atan2(hx,hz)+(k?.5*wieg*Math.sin(z*.6-k*.5+i):.9*Math.sin(z*.41+i)+.35*Math.sin(z*1.3+i))
        const nick=clamp((R[1]-P[1])/Math.max(.05,Math.hypot(R[0]-P[0],R[2]-P[2])),-1,1)*.45*(1-ruht),Z=V(Math.sin(th)*Math.cos(nick),Math.sin(nick),Math.cos(th)*Math.cos(nick)),ne=wieg*(k?.34:.12)*Math.cos(wq),O=V(ne*Math.cos(wr),1,ne*Math.sin(wr)).normalize(),X=Vector3.Cross(O,Z).normalize(),Y=Vector3.Cross(Z,X)
        k?this.setz('Glied',gl++,x+sx+bx,y,zz+sz+bz,X,Y,Z,s*PERLEN[k]):this.setz('Kopf',i,x,y,zz,X,Y,Z,s)
        if(!k)this.merke(i,x,y,zz,th)}}
    this.fertig()}
  scare(t,cam){const[x,z]=this.ort.local(cam.normalizeToNew());for(let i=0;i<this.n;i++){const p=this.list[i].a.lokal,st=this.st[i];if(st.u<st.steh-.2&&Math.hypot(p[0]-x,p[2]-z)<5.5&&Math.abs(cam.length()-this.ort.R-p[1])<6)st.vor+=st.steh-st.u}}
}

// ---------------------------------------------------------------- the coil: loose rings that walk end over end
const RINGE=20,SAUM=16,TAILLE=Array.from({length:20},(_,k)=>{const m=Math.sin(PI*k/19);return(1.20-.56*m)*(1+.09*(Math.min(k,19-k)%3-1)*m)})   // two broad ends, each of them foot and head in turn, and a slim waist between
class Stapfer extends Schar{
  constructor(l,H,n){super(l,H,'stapfer',{Ring:n*(RINGE-2),Ende:n*2});this.n=n;this.wesen(n,i=>i===n-1&&n>2?.6:.85+.4*hash(H.h.seed,i,3));this.ph=Array.from({length:n},(_,i)=>hash(H.h.seed,i,5));const f=new Vector3();feld(this.ort.c,f);this.feld_=[Vector3.Dot(f,this.ort.e),Vector3.Dot(f,this.ort.s)];this.w=this.ph.map((p,i)=>rundweg(H,H.h.seed+i*13,5+3*p,.5,-.05))
    const Z=RINGE*2-1,S=SAUM+1,I=[],F=[];for(let i=0;i<n;i++)for(let k=0;k<Z;k++)for(let j=0;j<S;j++){const q=(i*Z+k)*S+j;F.push(.12+.8*k/Z,.5+.36*(k%2?0:1),hash(H.h.seed,i,9),1);if(k<Z-1&&j<SAUM)I.push(q,q+1,q+S,q+1,q+S+1,q+S)}
    const m=this.haut=new Mesh('Balg',l.s),d=new VertexData();this.P=new Float32Array(n*Z*S*3);this.N=new Float32Array(this.P.length);this.I=I;d.positions=this.P;d.normals=this.N;d.indices=I;d.colors=F;d.applyToMesh(m,true);m.material=l.film??=bandhaut(l.s,l.zeit);m.alwaysSelectAsActiveMesh=true;m.isPickable=false;m.receiveShadows=true;this.ort.c.scaleToRef(this.ort.R,m.position);this.meshes.push(m);this.M=Array.from({length:RINGE},()=>null)}
  // the skin follows the matrices of the rings; between two rings it folds inwards, less the more it is stretched
  balg(i){const Z=RINGE*2-1,S=SAUM+1,p=this.haut.position,P=this.P;for(let k=0;k<Z;k++){const[b,a]=this.M[k>>1],[c,e]=this.M[Math.min(RINGE-1,(k>>1)+(k&1))],q=(r,o,w)=>r[o+w],dx=b[a+12]-c[e+12],dy=b[a+13]-c[e+13],dz=b[a+14]-c[e+14],s=Math.hypot(b[a],b[a+1],b[a+2]),ga=Math.hypot(dx,dy,dz)/s,r=k&1?mix(.335-.16*Math.exp(-ga*3.2),.02,smooth(ga,.22,.60)):.335
      for(let j=0;j<S;j++){const w=j/SAUM*TAU,co=Math.cos(w)*r*.5,si=Math.sin(w)*r*.5,o=((i*Z+k)*S+j)*3;for(let v=0;v<3;v++)P[o+v]=(b[a+12+v]+c[e+12+v])*.5-(v?v>1?p.z:p.y:p.x)+(b[a+v]+c[e+v])*co+(b[a+8+v]+c[e+8+v])*si}}}
  // One stride: the rings leave the old stack one after the other from the top, all along the same arch, and pile up at the new place.  Which end is up changes with every stride, and every ring keeps its place in the body.
  update(t){
    const z=this.zeit(t),w=this.fest,cam=this.spieler(),K=RINGE-1,p=this.p_??=Array.from({length:RINGE},()=>V(0,0,0));let r=0,e=0
    for(let i=0;i<this.n;i++){const s=this.list[i].a.scale,P=this.ph[i],ruhe=5+5*P,n=4+Math.floor(P*3),Ts=4.4*Math.sqrt(s),zyk=ruhe+n*Ts,q=this.uhr(i,z)+P*zyk*3,c=Math.floor(q/zyk),u=q-c*zyk-ruhe,seit_0=ruhe+u,j=u<0?0:Math.min(n-1,Math.floor(u/Ts)),f0=u<0?0:clamp(u/Ts-j),f=clamp((f0-.13)/.70),tl=u<0?seit_0+.17*Ts:(f0-.83)*Ts,nr=c*n+j,weit=2.05*s,seit_=ruhe+u;this.ruht(i,.93*smooth(-u,.3,1.2)*smooth(seit_,.3,1.2))
      const W=k=>this.w[i].at(k*weit),v=W(nr-1),a=W(nr),b=W(nr+1),ya=this.ort.height(a[0],a[1]),yb=this.ort.height(b[0],b[1]),th0=Math.atan2(a[0]-v[0],a[1]-v[1]),th1=Math.atan2(b[0]-a[0],b[1]-a[1]),dth=Math.atan2(Math.sin(th1-th0),Math.cos(th1-th0)),th=th0+dth*(u<0?smooth(seit_,.8,2.4):j?smooth(f,.05,.7):1)
      // weight: it crouches before the leap, gives way when the last ring lands, and swings out
      const last=(u<0?Math.exp(-(((u-.13*Ts)/.24)**2)):1.15*Math.exp(-(((f0*Ts-.12*Ts)/.24)**2)))+(tl>0?1.5*Math.exp(-tl*4.2)*Math.cos(tl*13):0),atem=.5+.5*Math.sin(z*2.1+i*2),still=u<0?smooth(-u,0,.8)*smooth(seit_,0,.8):0,dick=.046*s*(1+.45*atem*still-.36*last+2.2*w*(1+.05*Math.sin(this.s*30)))
      // at rest it cranes up like a periscope, leans along the field or towards whoever comes near; at night it sinks into a heap
      const auf=u<0?smooth(-u,0,1.3)*smooth(seit_,.1,1.8):0,wach=auf*(1-this.dunkel)*(1-w),hoch=1+1.25*wach-.30*auf*this.dunkel,dx=cam?cam[0]-a[0]:9,dz=cam?cam[2]-a[1]:9,dc=Math.hypot(dx,dz)||1,nah=1-smooth(dc,4,9),lx=s*wach*(mix(.55*this.feld_[0],.8*dx/dc,nah)+.30*Math.sin(z*.9+i*2)+.12*Math.sin(z*2.3)),lz=s*wach*(mix(.55*this.feld_[1],.8*dz/dc,nah)+.30*Math.cos(z*.7+i))
      const zuf=hash(this.H.h.seed+i,nr,7),gipfel=(1.75+.45*zuf)*s-.5*K*dick,schwung=(zuf-.5)*.34*s,fx=Math.sin(th1),fz=Math.cos(th1),VOR=.70
      for(let k=0;k<RINGE;k++){const g=k/K,tau=clamp((f-VOR*(1-g))/(1-VOR)),h=mix(tau*tau*(3-2*tau),tau**2.3,.62*tau),wi=PI*h,bo=Math.sin(wi),x=.5-.5*Math.cos(wi)
        p[k].set(mix(a[0],b[0],x)+lx*g*g+fz*bo*schwung,mix(ya+k*dick*hoch,yb+(K-k)*dick,h)+bo*gipfel,mix(a[1],b[1],x)+lz*g*g-fx*bo*schwung)}
      const um=((nr%2)+2)%2,mx=[0,0];for(const v of p){mx[0]+=v.x/RINGE;mx[1]+=v.z/RINGE}
      for(let k=0;k<RINGE;k++){let T=p[Math.min(K,k+1)].subtract(p[Math.max(0,k-1)]).normalize();const kb=um?K-k:k,end=kb===0||kb===K;if(um)T.scaleInPlace(-1);if(kb===0)T.scaleInPlace(-1)   // the eyes look outwards at both ends
        const S=V(Math.cos(th),0,-Math.sin(th)),Z=Vector3.Cross(S,T).normalize(),X=Vector3.Cross(T,Z);this.M[kb]=end?[this.teile.Ende.b,e*16]:[this.teile.Ring.b,r*16];end?this.setz('Ende',e++,p[k].x,p[k].y+.04*s,p[k].z,X,T,Z,s*TAILLE[k]):this.setz('Ring',r++,p[k].x,p[k].y+.04*s,p[k].z,X,T,Z,s*TAILLE[k])}
      const g0=this.ort.height(...mx);this.merke(i,mx[0],g0+.04,mx[1],th,g0+.04)
      this.balg(i)}
    VertexData.ComputeNormals(this.P,this.I,this.N);this.haut.updateVerticesData('position',this.P);this.haut.updateVerticesData('normal',this.N);this.fertig()}
}

// ---------------------------------------------------------------- the ribbon: follows its own head through the air, along the lines of the field and back
const LANG=52,QUER=9
class Straehne{
  constructor(l,H,n){this.l=l;this.H=H;this.ort=H.ort;this.kind='straehne';this.n=n;const s=H.h.seed;this.r=k=>hash(s,k)
    const o=this.ort,f=new Vector3();feld(o.c,f);this.F=Math.atan2(Vector3.Dot(f,o.e),Vector3.Dot(f,o.s));this.gross=38+26*this.r(1);this.T=this.gross*(.80+.14*this.r(2));this.ph=this.r(3)*TAU
    this.hoch=[];for(let i=0;i<64;i++){const[x,z]=this.kreis(i/64*TAU);let m=0;for(let a=-9;a<=9;a+=4.5)for(let b=-9;b<=9;b+=4.5)m=Math.max(m,o.height(x+a,z+b));this.hoch.push(m)}
    for(let k=0;k<6;k++)this.hoch=this.hoch.map((h,i)=>Math.max(h,(this.hoch[(i+63)%64]+h+this.hoch[(i+1)%64])/3))
    this.list=Array.from({length:n},(_,i)=>({a:{root:{position:V(0,0,0)},lokal:[0,0,0],kurs:0,scale:.75+.5*this.r(20+i),kind:this.kind,pose(){},meshes:[]}}))
    const vert=n*LANG*QUER,I=[],F=[];for(let i=0;i<n;i++)for(let j=0;j<LANG;j++)for(let k=0;k<QUER;k++){const q=i*LANG*QUER+j*QUER+k;F.push(Math.pow(j/(LANG-1),1.55),k/(QUER-1),hash(s,i,9),1)
      if(j<LANG-1&&k<QUER-1)I.push(q,q+1,q+QUER,q+1,q+QUER+1,q+QUER)}
    const m=this.m=new Mesh('Straehne',l.s),d=new VertexData();this.P=new Float32Array(vert*3);this.N=new Float32Array(vert*3);this.I=I;d.positions=this.P;d.normals=this.N;d.indices=I;d.colors=F;d.applyToMesh(m,true);m.material=l.film;m.alwaysSelectAsActiveMesh=true;m.isPickable=false;m.receiveShadows=true;o.c.scaleToRef(o.R,m.position)
    const a=this.augen=MeshBuilder.CreateSphere('Auge',{diameter:1,segments:8},l.s);a.material=l.auge;a.alwaysSelectAsActiveMesh=true;a.isPickable=false;this.ab=new Float32Array(n*32);a.thinInstanceSetBuffer('matrix',this.ab,16,false);this.meshes=[m,a]}
  kreis(a){const u=this.gross*Math.sin(a),v=this.gross*.42*Math.sin(2*a),c=Math.cos(this.F),s=Math.sin(this.F);return[s*u+c*v,c*u-s*v]}
  weg(){for(const m of this.meshes)m.dispose()}
  mitte(t){const a=t/this.T*TAU+this.ph,[x,z]=this.kreis(a),f=((a/TAU*64)%64+64)%64,i=f|0,h=mix(this.hoch[i],this.hoch[(i+1)%64],f-i);return[x,Math.max(0,h)+12+4*Math.sin(a*1.5+this.ph)+(this.auf??0),z]}
  update(t){
    const o=this.ort,s=seit(this.l.welt.puls,o.c),w=griff(s),p=this.m.position,ruhig=1-w;this.auf=w*3
    for(let i=0;i<this.n;i++){const g=this.list[i].a,L=15*g.scale,br=.60*g.scale,v=this.gross*4.6/this.T,z=k=>this.r(40+i*11+k)*TAU
      // What the head does travels down the body and is never done twice: beats of changing pace, then long glides, each side on its own, now and then a whole turn about itself
      const eile=u=>u+.5*Math.sin(u*.31+z(0))+.9*Math.sin(u*.127+z(1)),kraft=(u,k)=>smooth(.42+.42*Math.sin(u*.29+z(2+k))+.34*Math.sin(u*.71+z(3+k)),.12,.95),phase=(u,k)=>4.6*u+3.1*Math.sin(u*.41+z(4+k))+1.7*Math.sin(u*.97+z(5+k)),P=19+13*this.r(90+i),rolle=u=>{const x=u/P+z(9),n=Math.floor(x);return TAU*(hash(this.H.h.seed+i,n,3)>.35?1:0)*(hash(this.H.h.seed+i,n,4)>.5?1:-1)*smooth((x-n)*P,0,2.6)}
      const at=u0=>{const u=eile(u0),[x,y,z_]=this.mitte(u-i*.55),[x2,,z2]=this.mitte(u-i*.55+.2),l=1/Math.max(.01,Math.hypot(x2-x,z2-z_)),r=((i+1>>1)*(i&1?1:-1))*3.4+.7*Math.sin(u*.31+i*2);return[x+(z2-z_)*l*r,y+[0,1.5,-1.3][i%3]+.8*Math.sin(u*.37+i*1.7)-.18*Math.abs(r),z_-(x2-x)*l*r]}
      for(let j=0;j<LANG;j++){const q=Math.pow(j/(LANG-1),1.55),tu=t-q*L/v,c=at(tu),e=at(tu+.06),T=V(e[0]-c[0],e[1]-c[1],e[2]-c[2]).normalize(),S=Vector3.Cross(UP,T).normalize(),H=Vector3.Cross(T,S)
        const tb=t-q*2.9,K=kraft(tb,0)*ruhig,ph=phase(tb,0)*.55,hub=g.scale*(.10+1.05*Math.pow(q,1.3))*K*.62*Math.sin(ph),seitw=g.scale*.55*Math.pow(q,1.6)*(1-.5*K)*Math.sin(phase(tb,3)*.31);c[1]+=hub+S.y*seitw;c[0]+=S.x*seitw;c[2]+=S.z*seitw
        const dreh=(.50*Math.sin(tu*.53+i*1.9)+.30*Math.sin(tu*1.31+z(6))+rolle(tb))*ruhig+w*PI/2*(1-q*.3)+.30*K*q*Math.cos(ph),X=S.scale(Math.cos(dreh)).add(H.scale(Math.sin(dreh))),Y=Vector3.Cross(T,X),kl=kraft(tb,1),kr=kraft(tb,4),pl=phase(tb,1),pr=phase(tb,2)
        const lapp=.95*g.scale*Math.exp(-((q/.030)**2)),breit=br*(1.05*Math.exp(-(((q-.030)/.030)**2))+smooth(q,.03,.22)*Math.pow(1-q,.75)*1.15+.05)*(.55+.45*smooth(q,0,.02)),wog=.24*g.scale*(.25+.75*smooth(q,0,.25)),hub_=f=>wog*f*f*(f>0?(.18+1.15*kr)*Math.sin(pr):(.18+1.15*kl)*Math.sin(pl))-(.10+.12*(1-K))*breit*f*f
        const u=o.dir(c[0],c[2],A);const ex=o.turn(c[0],c[2],X,B).clone(),ey=o.turn(c[0],c[2],Y,C).clone(),ez=o.turn(c[0],c[2],T,D).clone(),R=o.R+c[1]
        o.dir(c[0],c[2],A);const px=A.x*R-p.x,py=A.y*R-p.y,pz=A.z*R-p.z
        for(let k=0;k<QUER;k++){const f=k/(QUER-1)*2-1,h=hub_(f),n=(i*LANG*QUER+j*QUER+k)*3,vz=lapp*(Math.pow(Math.abs(f),1.6)-.25)
          this.P[n]=px+ex.x*f*breit+ey.x*h+ez.x*vz;this.P[n+1]=py+ex.y*f*breit+ey.y*h+ez.y*vz;this.P[n+2]=pz+ex.z*f*breit+ey.z*h+ez.z*vz}
        if(!j){const a=g;a.lokal=c;a.kurs=Math.atan2(T.x,T.z);a.root.position.set(px+p.x,py+p.y,pz+p.z)}
        if(j===5)for(const f of[-1,1]){const k=(i*2+(f>0?1:0))*16,d=.075*g.scale,b=this.ab,q=.56*f,vz=lapp*(Math.pow(.56,1.6)-.25),h=hub_(q)+.004*g.scale;b.fill(0,k,k+16);b[k]=b[k+5]=b[k+10]=d;b[k+15]=1;b[k+12]=px+p.x+ex.x*q*breit+ey.x*h+ez.x*vz;b[k+13]=py+p.y+ex.y*q*breit+ey.y*h+ez.y*vz;b[k+14]=pz+p.z+ex.z*q*breit+ey.z*h+ez.z*vz}}}
    if(!(this.H.fern>45)||(this.nr=(this.nr??0)+1)%2)VertexData.ComputeNormals(this.P,this.I,this.N);this.m.updateVerticesData('position',this.P);this.m.updateVerticesData('normal',this.N);this.augen.thinInstanceBufferUpdated('matrix')}
}

// ---------------------------------------------------------------- living filings: thousands of splinters that draw the lines of a magnet into the air, and are drawn to iron in the hand
class Schwarm{
  constructor(l,H,kind,n){this.l=l;this.H=H;this.ort=H.ort;this.kind=kind;this.nass=kind==='nadelschwarm';const r=k=>hash(H.h.seed,k);this.r=r
    const m=this.m=l.span(this.nass),Q=new Float32Array(n*16),S=new Float32Array(n*4);for(let i=0;i<n;i++){Q[i*16]=Q[i*16+5]=Q[i*16+10]=Q[i*16+15]=1;S.set([hash(H.h.seed,i,1),hash(H.h.seed,i,2),hash(H.h.seed,i,3),hash(H.h.seed,i,4)],i*4)}
    m.thinInstanceSetBuffer('matrix',Q,16,true);m.thinInstanceSetBuffer('samen',S,4,true);m.alwaysSelectAsActiveMesh=true;m.isPickable=false;m.takt=[0,0,1,0];m.rotationQuaternion=new Quaternion();this.meshes=[m];this.p=null
    if(this.nass){let b=null;for(const R of[3.5,2.4,1.5,.8])for(let i=0;i<90&&!(b?.[0]<-6);i++){const a=i*2.4,q=1.7*Math.sqrt(i),x=Math.cos(a)*q,z=Math.sin(a)*q;let h=-99,t=0;for(let k=0;k<60;k++){const c=k/60*TAU*2,g=this.ort.height(x+R*1.3*Math.sin(c),z+R*Math.cos(c*1.5));h=Math.max(h,g);t=Math.min(t,g)}if(!b||h<b[0])b=[h,x,z,t,R]}[,this.x,this.z,this.tief,this.kreis]=b}   // a place where the whole round stays in the lane
    this.list=[{a:{root:{position:V(0,0,0)},lokal:[0,0,0],kurs:0,scale:1,kind,pose(){},meshes:[]}}]}
  weg(){this.m.dispose()}
  update(t){const o=this.ort,r=this.r,g=this.nass?.6:1,a=t*.055+r(1)*TAU,W=this.l.welt,s=seit(W.puls,o.c),w=griff(s),R=this.nass?this.kreis:9
    let x=(this.x??0)+R*Math.sin(a)*(1+.3*Math.sin(a*2.3)),z=(this.z??0)+R*Math.cos(a*1.3),G=o.height(x,z),y=this.nass?clamp(G+4.6,this.tief+2.6,-1.9):Math.max(G,0)+3.4+.8*Math.sin(t*.3+r(2)*6),mass=this.nass?Math.min(1,(-G-.6)/4.5):1
    let ord=clamp(.5+.95*Math.sin(t*.44+r(3)*TAU));ord=Math.max(ord,w)
    // iron in the hand of the player draws them near
    const h=W.haende,c=o.erde&&this.l.s.activeCamera?.position,iron=h&&/hammer|bohrer/.test(h.was??'')&&!W.dritte;let zieh=0
    if(c&&iron&&!this.nass){const u=W.fwd,q=c.add(u.scale(1.7)),[ix,iz]=o.local(q.normalizeToNew()),d=Math.hypot(ix-x,iz-z);const nah=1-smooth(d,13,20);this.zug=(this.zug??0)+((nah>0&&Math.abs(q.length()-o.R-y)<7?nah:0)-(this.zug??0))*.018;zieh=smooth(this.zug);if(zieh>.001){x=mix(x,ix,zieh);z=mix(z,iz,zieh);y=mix(y,q.length()-o.R-.35,zieh);ord=mix(ord,1,zieh);mass=mix(mass,.42,zieh)}}else this.zug=(this.zug??0)*.97
    const m=this.m;o.dir(x,z,m.position).scaleInPlace(o.R+y);const F=new Vector3();feld(o.dir(x,z,A),F);const u=A.clone(),X=F,Z=Vector3.Cross(X,u).normalize();Quaternion.FromRotationMatrixToRef(Matrix.FromValues(X.x,X.y,X.z,0,u.x,u.y,u.z,0,Z.x,Z.y,Z.z,0,0,0,0,1),m.rotationQuaternion)
    m.takt[0]=t;m.takt[1]=ord;m.takt[2]=mass*g*(this.nass?1:1.25)*(1+.5*w);m.takt[3]=w;const q=this.list[0].a;q.lokal=[x,y,z];q.root.position.copyFrom(m.position)}
}

export const FELDTIERE={
  reifling:(l,H)=>new Reifling(l,H,Math.min(9,H.h.n)),kettling:(l,H)=>new Kettling(l,H,Math.min(6,H.h.n)),stapfer:(l,H)=>new Stapfer(l,H,Math.min(5,H.h.n)),
  straehne:(l,H)=>new Straehne(l,H,Math.min(7,H.h.n)),spanschwarm:(l,H)=>new Schwarm(l,H,'spanschwarm',1300),nadelschwarm:(l,H)=>new Schwarm(l,H,'nadelschwarm',420)}
export const OHNE_MODELL=/^(straehne|spanschwarm|nadelschwarm|sandschreiber|blaetterer)$/

// one splinter: a slim double cone with two fins, along +x
export function splitter(scene,basis,nass){
  const P=[],N=[],F=[],I=[],k=5,L=nass?.16:.125,r=nass?.016:.0125;for(const[x,q,c]of[[-1,.05,0],[-.25,1,.5],[1,.02,1]])for(let i=0;i<=k;i++){const a=i/k*TAU;P.push(x*L,Math.cos(a)*r*q,Math.sin(a)*r*q);N.push(0,Math.cos(a),Math.sin(a));F.push(c,c,c,1)}
  for(let j=0;j<2;j++)for(let i=0;i<k;i++){const a=j*(k+1)+i;I.push(a,a+1,a+k+1,a+1,a+k+2,a+k+1)}
  const b=P.length/3;for(const s of[-1,1]){P.push(-L*.2,0,0,-L*1.15,s*r*4.5,0,-L*.65,0,0);for(let i=0;i<3;i++){N.push(0,0,1);F.push(.8,.8,.8,1)}const o=b+(s>0?3:0);I.push(o,o+1,o+2)}
  const m=new Mesh('Span',scene),d=new VertexData();d.positions=P;d.normals=N;d.indices=I;d.colors=F;d.applyToMesh(m)
  const q=new PBRMaterial('Span',scene);q.metallic=.55;q.roughness=.32;q.backFaceCulling=false;q.albedoColor=new Color3(1,1,1);new Plugin(q,'Schwarm',{wTakt:[0,0,1,0],nArt:[nass?1:0,0,0,0],nBasis:basis},{},SCHWARM,['samen']);m.material=q;return m}

// the skin of the ribbon: temper colours that run from head to tail and change with the angle of view
export function bandhaut(scene,basis){const q=new PBRMaterial('Band',scene);q.metallic=.35;q.roughness=.30;q.backFaceCulling=false;q.twoSidedLighting=true;q.albedoColor=new Color3(1,1,1);new Plugin(q,'Band',{nBasis:basis},{},BAND);return q}
