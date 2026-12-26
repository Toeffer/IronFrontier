// Small folk of the ground: needles as long as a forearm.  A troop stands in a row on one line of the field, everyone tilted as the field is there.
// Now and then a somersault runs along the row.  Who comes near sees them tumble away along the line, end over end, and return when it is quiet.  Iron in the hand calls them: they gather round and point at it.
import {Vector3,Mesh,VertexData,PBRMaterial,Color3} from '@babylonjs/core'
import {clamp,smooth,mix,hash,TAU,feld} from './kugel.js'
import {seit,griff} from './feldtiere.js'

const ZELLE=13,WEIT=2,L=.56,MAX=(2*WEIT+1)**2*9
const quer=(a,b)=>Vector3.Cross(a,b)

function nadel(s){                                             // a compass needle with a head at its north end, five thin legs and a tail that ends in a point
  const P=[],C=[],I=[],K=7,R=[[-.80,.02,0],[-.72,.16,.05],[-.45,.40,.22],[-.12,.66,.42],[.12,.92,.6],[.20,.62,.66],[.27,1.06,.72],[.46,1.34,.82],[.62,1.05,.92],[.80,.42,1],[1.08,.02,1]],F=[[.86,.66,.32],[.66,.32,.10],[.42,.10,.12],[.26,.07,.30],[.10,.16,.55]]
  const tri=(a,b,c,f)=>{const o=P.length/3;P.push(...a,...b,...c);for(let i=0;i<3;i++)C.push(...f,1);I.push(o,o+1,o+2)}
  for(const[y,r,f]of R)for(let k=0;k<=K;k++){const a=k/K*TAU;P.push(Math.cos(a)*r*.040,y*L/2,Math.sin(a)*r*.040);const x=Math.min(3.999,f*4),i=x|0;C.push(...[0,1,2].map(j=>mix(F[i][j],F[i+1][j],x-i)),1)}
  for(let j=0;j<R.length-1;j++)for(let k=0;k<K;k++){const o=j*(K+1)+k;I.push(o,o+1,o+K+1,o+1,o+K+2,o+K+1)}
  for(let k=0;k<5;k++){const a=k/5*TAU+.2,c=Math.cos(a),d=Math.sin(a),q=(r,y,w)=>[c*r-d*w,y*L/2,d*r+c*w],l=.095+.03*hash(k,3),bein=(A,B,r0,r1,f)=>{for(let m=0;m<3;m++){const p=(E,r,m)=>{const a=m/3*TAU;return q(E[0]+Math.cos(a)*r,E[1]+Math.sin(a)*r*1.6,E[2]+Math.sin(a+.9)*r)};tri(p(A,r0,m),p(A,r0,m+1),p(B,r1,m),f);tri(p(A,r0,m+1),p(B,r1,m+1),p(B,r1,m),f)}};   // round legs from the hip over a knee to the ground
    bein([.022,-.10,0],[l,.24,0],.012,.0085,F[3]);bein([l,.24,0],[l*1.45,-1,0],.0085,.003,F[1])}
  for(const v of[-1,1])tri([v*.03,.72*L/2,.030],[v*.05,.58*L/2,.030],[v*.15,1.15*L/2,.05],F[0])                                 // two feelers beside the head
  const m=new Mesh('Nadelvolk',s),d=new VertexData(),N=[];VertexData.ComputeNormals(P,I,N);d.positions=P;d.normals=N;d.indices=I;d.colors=C;d.applyToMesh(m)
  const q=m.material=new PBRMaterial('Nadelvolk',s);q.metallic=.55;q.roughness=.34;q.backFaceCulling=false;q.twoSidedLighting=true;return m
}

export class Nadelvolk{
  constructor(w){this.w=w;const m=this.netz=nadel(w.scene);this.puffer=new Float32Array(MAX*16);m.thinInstanceSetBuffer('matrix',this.puffer,16,false);m.thinInstanceCount=0;m.alwaysSelectAsActiveMesh=true;m.isPickable=false;m.receiveShadows=true;w.dinge.werfer?.push(m);this.zellen=new Map()}
  trupp(f,a,b){                                                // a row on open ground, or nobody
    const E=this.w.erde,s=f*7919+a*131+b*4099,r=k=>hash(s,k,77);if(r(0)>.46)return[]
    const c=E.dir(f,(a+.2+.6*r(1))*ZELLE,(b+.2+.6*r(2))*ZELLE,new Vector3()),F=new Vector3();feld(c,F);const n=4+Math.floor(5.9*r(3)),list=[]
    for(let i=0;i<n;i++){const d=c.add(F.scale(((i-(n-1)/2)*(.46+.12*r(4))+.42*(hash(s,i,4)-.5)+(i===n-1?.9*r(5):0))/E.R)).add(quer(c,F).scale((.16*(hash(s,i,5)-.5)+.34*(r(6)-.5)*Math.cos(i*.7))/E.R)).normalize(),h=E.height(d),g=E.ground(d);if(h<.3||g[0]===10||g[4]<1)return[]
      list.push({heim:d,d:d.clone(),h,i,s,r:hash(s,i,6),gr:.78+.5*hash(s,i,7),f:1,von:d,nach:d,start:0,dauer:.3,warte:0,ruhig:9})}
    const h=list.map(q=>q.h);return Math.max(...h)-Math.min(...h)>1.6||this.w.erde.p.fabrikDir&&Vector3.Distance(c,this.w.erde.p.fabrikDir)*E.R<26?[]:list
  }
  update(t){
    const w=this.w,E=w.erde,cam=w.cam.position,u0=cam.normalizeToNew(),alt=cam.length()-E.R,dt=this.t==null||Math.abs(t-this.t)>.6?null:Math.max(0,t-this.t);this.t=t
    if(w.tief||alt>70){this.netz.setEnabled(false);return}
    const c=E.chart(u0,{}),a0=Math.floor(c.x/ZELLE),b0=Math.floor(c.y/ZELLE),n=(E.N-1)/ZELLE,da=new Set();for(let j=-WEIT;j<=WEIT;j++)for(let i=-WEIT;i<=WEIT;i++){const a=a0+i,b=b0+j;if(a<0||b<0||a+1>n||b+1>n)continue;const k=c.f+'/'+a+'/'+b;da.add(k);if(!this.zellen.has(k))this.zellen.set(k,this.trupp(c.f,a,b))}   // shortcut: nobody lives on the seams between the six faces
    for(const k of this.zellen.keys())if(!da.has(k))this.zellen.delete(k)
    const iron=/hammer|bohrer/.test(w.haende?.was??'')&&!w.dritte,puls=seit(w.puls,u0),fest=griff(puls),boden=alt-E.height(u0)<4,F=new Vector3(),vorn=w.fwd.subtract(u0.scale(Vector3.Dot(w.fwd,u0))).normalize(),mitte=u0.add(vorn.scale(2.3/E.R));let o=0   // the iron is held in front, so they turn with whoever carries it
    for(const T of this.zellen.values())for(const q of T){
      const weg=q.d.subtract(u0),u=q.d;weg.subtractInPlace(u.scale(Vector3.Dot(weg,u)));const D=weg.length()*E.R,[,neig]=feld(u,F)
      if(dt==null){q.d.copyFrom(q.heim);q.f=1;q.ruhig=9;q.h=E.height(q.d)}
      else if(q.f<1){q.f=Math.min(1,q.f+dt/q.dauer);const e=q.f;Vector3.LerpToRef(q.von,q.nach,smooth(e,-.15,1.15),q.d);q.d.normalize();q.h=E.height(q.d)}
      else{                                                    // on the ground: where to?
        let ziel=null,eil=0;q.warte-=dt
        if(fest<.05&&boden&&iron&&D<16){const win=q.r*TAU,R0=.75+.9*hash(q.s,q.i,8),e=quer(vorn,u0).normalize(),f=vorn;ziel=mitte.add(e.scale(Math.cos(win)*R0/E.R)).add(f.scale(Math.sin(win)*R0/E.R)).normalize();eil=.8;q.ruhig=0}
        else if(fest<.05&&boden&&D<3.4){const s=Vector3.Dot(weg,F)<0?-1:1;ziel=u.add(F.scale(s*.9/E.R)).add(weg.normalizeToNew().scale(.5/E.R)).normalize();eil=1;q.ruhig=0}
        else{q.ruhig+=dt;if(q.ruhig>5+4*q.r&&Vector3.Distance(u,q.heim)*E.R>.12&&Vector3.Distance(q.heim,u0)*E.R>4.2){ziel=q.heim;eil=.35}}
        if(ziel&&q.warte<=0){const l=Vector3.Distance(ziel,u)*E.R;if(l>.10){q.von=u.clone();q.nach=Vector3.Lerp(u,ziel,Math.min(1,mix(.5,.95,eil)*(.85+.3*q.r)*q.gr/l)).normalize();q.f=0;q.dauer=mix(.58,.40,eil);q.warte=eil>.9?.02+.05*q.r:.05+.5*q.r*(1-eil);q.hoch=.13+.12*q.r}}
        else if(!ziel){const z=((t+hash(q.s,9)*14-q.i*.16)%14+14)%14;if(z<.05&&q.warte<=0){q.von=q.nach=u.clone();q.f=0;q.dauer=.62;q.warte=1;q.hoch=.24}}   // the somersault that runs along the row
      }
      // pose: along the field, or towards the iron; one jump is a whole turn, because a needle knows which end points north
      const up=q.d;let A=up.scale(Math.cos(neig)).add(F.scale(Math.sin(neig)));const ruf=iron&&boden&&q.ruhig===0?1-smooth(D,4.6,7):0
      if(ruf>0){const z=mitte.scale(E.R+q.h+1.15).subtract(up.scale(E.R+q.h));z.normalize();if(Vector3.Dot(z,A)<0)A=A.scale(-1);A=Vector3.Lerp(A,z,ruf).normalize()}
      if(fest>0)A=Vector3.Lerp(A,up,fest*.9).add(F.scale(fest*.22*Math.sin(puls*31+q.r*40))).normalize()
      {const T=9+9*q.r,x=(t+q.r*77)%T,aus=.95*(hash(q.s,q.i,Math.floor((t+q.r*77)/T))-.35)*(x<.35?smooth(x,0,.35):Math.exp(-1.5*(x-.35))*Math.cos(7.5*(x-.35)));   // now and then one turns to look at something, lets go and swings back into the field like the needle it is
        const S=quer(up,F);A.addInPlace(F.scale(.03*Math.sin(t*(7+5*q.r)+q.i)+aus*.6)).addInPlace(S.scale(aus*(q.r-.5)*1.6)).normalize()}
      if(q.f<1){const l=q.nach.subtract(q.von),v=l.lengthSquared()>1e-14?l.normalize():F,B=v.add(up.scale(.7));B.subtractInPlace(A.scale(Vector3.Dot(B,A))).normalize();const w1=TAU*smooth(q.f,-.12,1.12);A=A.scale(Math.cos(w1)).add(B.scale(Math.sin(w1)))}
      const hz=Math.abs(Vector3.Dot(A,up)),y=E.R+q.h+Math.max(.05,hz*L*.40-.015)*q.gr+(q.f<1?q.hoch*Math.sin(Math.PI*q.f):0),X=quer(A,Math.abs(A.x)<.9?new Vector3(1,0,0):new Vector3(0,1,0)).normalize(),Z=quer(X,A),b=this.puffer,k=o++*16,g=q.gr
      b[k]=X.x*g;b[k+1]=X.y*g;b[k+2]=X.z*g;b[k+4]=A.x*g;b[k+5]=A.y*g;b[k+6]=A.z*g;b[k+8]=Z.x*g;b[k+9]=Z.y*g;b[k+10]=Z.z*g;b[k+12]=up.x*y;b[k+13]=up.y*y;b[k+14]=up.z*y;b[k+15]=1
      if(o>=MAX)break}
    this.zahl=o;this.netz.setEnabled(o>0);this.netz.thinInstanceCount=o;if(o)this.netz.thinInstanceBufferUpdated('matrix')
  }
}
