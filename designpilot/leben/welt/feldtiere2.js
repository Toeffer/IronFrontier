// More animals of the field: a compass needle on legs, tops, hoops of the deep, rings that look, anglers of the surf, a crown under the sand, a book of ice, riders of the fire arches.
// Same rule as in feldtiere.js: every place is a function of the herd's own time; only what the player causes is remembered (class Schar2).
import {Vector3,Mesh,VertexData,PBRMaterial,Color3,RawTexture,Texture,Engine} from '@babylonjs/core'
import {clamp,smooth,mix,hash,TAU,feld} from './kugel.js'
import {Schar,rundweg,rampe} from './feldtiere.js'
import {Plugin,SEITE} from './shader.js'

const V=(x,y,z)=>new Vector3(x,y,z),UP=V(0,1,0),PI=Math.PI,quer=(a,b)=>Vector3.Cross(a,b),um=a=>Math.atan2(Math.sin(a),Math.cos(a))
const achsen=(Z,U=UP)=>{const X=quer(U,Z);if(X.lengthSquared()<1e-8)X.set(1,0,0);X.normalize();return[X,quer(Z,X),Z]}   // axes that look along Z

class Schar2 extends Schar{
  constructor(l,H,kind,zahl){super(l,H,kind,zahl);this.r=(k,j=0)=>hash(H.h.seed,k,j);const f=new Vector3(),o=this.ort,[,w]=feld(o.c,f);this.F=Math.atan2(Vector3.Dot(f,o.e),Vector3.Dot(f,o.s));this.steil=Math.cos(w);this.dt=0;this.still=0;this.g={}}
  eigen(name,m,n){m.alwaysSelectAsActiveMesh=true;m.isPickable=false;m.receiveShadows=true;const b=new Float32Array(n*16);m.thinInstanceSetBuffer('matrix',b,16,false);this.teile[name]={m,b,n};this.meshes.push(m)}
  // what the player does: where, how far from the middle of the herd, for how long without moving
  schau(t){this.dt=this.t1==null||Math.abs(t-this.t1)>.6?null:Math.max(0,t-this.t1);this.t1=t;const c=this.spieler();this.lasten=[];if(c&&this.c0&&this.dt>0){const v=Math.hypot(c[0]-this.c0[0],c[2]-this.c0[2])/this.dt;this.rennt=this.folge('rennt',v,.25);this.still=v<.35?Math.min(9,this.still+this.dt):Math.max(0,Math.min(this.still,3)-this.dt*4)}
    this.c0=c;const h=this.l.welt.haende;this.eisen=!!h?.was&&h.was!=='leer';return c}
  last(x,z,r){this.lasten.push([this.ort.dir(x,z,new Vector3()).scaleInPlace(this.ort.R+this.ort.height(x,z)),r])}   // what it weighs on lies down
  // follows a wish with the given seconds; in a single picture it is there at once
  folge(name,ziel,auf,ab=auf){const a=this.g[name];if(a==null||this.dt==null)return this.g[name]=ziel;const T=ziel>a?auf:ab;return this.g[name]=a+(ziel-a)*(1-Math.exp(-this.dt/T))}
  guss(){return smooth(this.folge('guss',this.l.welt.regen?.k??0,3,6))}                       // how hard the iron rains
  knochen(name,k,o,u,s,v){const Y=o.subtract(u).normalize(),X=quer(Y,v).normalize();this.setz(name,k,(o.x+u.x)/2,(o.y+u.y)/2,(o.z+u.z)/2,X,Y,quer(X,Y),s)}
}
// knee of a leg of two bones, bent towards v
const knie=(h,f,a,b,v)=>{const d=f.subtract(h),D=d.length(),c=Math.min(D,(a+b)*.998),e=(a*a-b*b+c*c)/(2*c),q=Math.sqrt(Math.max(0,a*a-e*e));d.scaleInPlace(1/D);const n=v.subtract(d.scale(Vector3.Dot(v,d))).normalize();return h.add(d.scale(e)).add(n.scale(q))}

// ---------------------------------------------------------------- the needle: walks wherever it likes, points where it must, eats by see-sawing, and spins when the field turns over
const TRITT=.78,GANG=[0,.5,.25,.75]
class Nordling extends Schar2{
  constructor(l,H,n){super(l,H,'nordling',{Nadel:n,Nabe:n,Ober:4*n,Unter:4*n});this.n=n;this.wesen(n,i=>i===n-1&&n>2?.58:.94+.20*this.r(30+i));this.weg_=rundweg(H,H.h.seed,17,2.4*(H.h.g??1));this.D=16.5;this.ph=this.r(3)
    this.lam=this.list.map(q=>this.D/Math.round(this.D/(1.5*q.a.scale)));this.ab=this.lam.map((L,i)=>Math.round(i*8.6/L)*L)}
  tritt(i,j,S){const s=this.list[i].a.scale,[x,z,th]=this.weg_.at(S),a=th+PI/4+j*PI/2,r=1.22*s,X=x+Math.sin(a)*r,Z=z+Math.cos(a)*r;return V(X,this.ort.height(X,Z),Z)}
  fuss(i,j,S){const L=this.lam[i],u=S/L+GANG[j],k=Math.floor(u+1e-6),f=Math.max(0,u-k),p=this.tritt(i,j,(k-GANG[j]+TRITT/2)*L);if(f<=TRITT)return[p,smooth(f,0,.09)*smooth(TRITT-f,0,.09)]
    const g=(f-TRITT)/(1-TRITT),q=this.tritt(i,j,(k+1-GANG[j]+TRITT/2)*L),e=smooth(g);return[V(mix(p.x,q.x,e),mix(p.y,q.y,e)+.46*this.list[i].a.scale*Math.sin(PI*Math.pow(g,.8)),mix(p.z,q.z,e)),0]}
  update(t){
    const z=this.zeit(t),cam=this.schau(t),w=this.fest,rg=this.guss(),v=1.08,Tw=this.D/v+2.25,Tr=17.2,T=Tw+Tr,zr=this.uhr(0,z)+this.ph*T,nr=i=>{const r=((zr-i*.7)%T+T)%T-Tw;return smooth(r,12.8,13.4)*smooth(Tr-r,0,.5)}
    this.nachtruhe=this.dunkel*Math.min(nr(0),nr(this.n-1));this.ruht(0,.97*Math.min(nr(0),nr(this.n-1)))
    for(let i=0;i<this.n;i++){
      const s=this.list[i].a.scale,q=zr-i*.7,c=Math.floor(q/T),u=q-c*T,S=c*this.D+Math.min(this.D,v*rampe(u,Tw,2,2.5))-this.ab[i],[x0,z0,th]=this.weg_.at(S),F=[0,1,2,3].map(j=>this.fuss(i,j,S))
      let W=0,cx=0,cz=0,cy=0;for(const[p,g]of F){W+=g+.02;cx+=p.x*(g+.02);cz+=p.z*(g+.02);cy+=p.y/4}cy=mix(cy,this.ort.height(x0,z0),.4)
      const r=u-Tw,dip=(a,b)=>r<0?0:smooth(r,a,a+1.7)*(1-smooth(r,b,b+1.5)),geh=r<0?smooth(u,0,2)*smooth(-r,0,2):0,auf=rg*(1-geh)*(1-w),d1=dip(.8,5.2)*(1-w)*(1-auf),d2=Math.max(dip(7.2,11.4)*(1-w)*(1-auf),auf),duck=Math.max(d1,d2*(1-1.3*auf)),nah=cam?1-smooth(Math.hypot(cam[0]-x0,cam[2]-z0),4,9):0
      // whoever runs up to them makes them flinch: they drop on their knees and the needle swings until it has found north again
      const sr=this.schreck??=[],dn=cam?Math.hypot(cam[0]-x0,cam[2]-z0):99;if(this.dt&&dn<7.5&&this.rennt>1.7&&!(t-sr[i]<7))sr[i]=t;const ts=t-(sr[i]??-99),zuck=ts<0||ts>9?0:smooth(ts,0,.16)*Math.exp(-.75*ts)*(1-duck)*(1-w)
      const x=mix(x0,cx/W,.55),zz=mix(z0,cz/W,.55);cy=Math.min(cy,this.ort.height(x,zz)+.5*s);const y=cy+s*(1.70-.42*duck-.62*this.nachtruhe+.30*w+.16*this.folge('hoch'+i,nah,.7)*(1-duck)-.62*zuck+(.06-.27*Math.pow(.5+.5*Math.sin(TAU*2*S/this.lam[i]),3))*geh+.03*Math.sin(z*1.3+i*2)*(1-geh))
      // yaw of the needle: north, a little restless; iron draws it; the pulse sends it round
      const such=(1-geh)*(1-duck)*(1-w)*(1-this.nachtruhe),gang=TAU*S/this.lam[i],zoeg=Math.sin(z*.47+i*2.1)   // standing it feels for north: swings out, stops, comes back past it
      let gier=this.F+.05*Math.sin(z*.8+i*1.7)+.09*geh*Math.sin(gang+.5)+such*(.15*Math.sign(zoeg)*smooth(Math.abs(zoeg),.25,.8)+.03*Math.sin(z*2.3+i))
      let e=0;if(cam&&this.eisen){const dx=cam[0]-x,dz=cam[2]-zz;e=um(Math.atan2(dx,dz)-this.F);if(Math.abs(e)>PI/2)e-=Math.sign(e)*PI;e*=.7*(1-smooth(Math.hypot(dx,dz),7,15))}gier+=this.folge('zug'+i,e,.9)
      if(zuck>0)gier+=.95*Math.exp(-.42*ts)*Math.sin(4.6*ts)*smooth(ts,0,.2)*(i&1?-1:1)
      const p=this.s-.22*i;if(p>0&&p<16)gier+=p<2.6?2*TAU*Math.pow(smooth(p,0,2.6),1.15):1.25*Math.exp(-.55*(p-2.6))*Math.sin(2.5*(p-2.6))
      const fx=Math.sin(gier),fz=Math.cos(gier),L=3.62*s,yn=y+.62*s,hv=this.ort.height(x+fx*L*.86,zz+fz*L*.86),hh=this.ort.height(x-fx*L*.86,zz-fz*L*.86),tief=h=>Math.asin(clamp((yn-h)/L,0,.86)),pick=.030*Math.sin(z*6.1+i)
      const nei=mix(.62*Math.atan2(hv-hh,2*L*.86)+.24*this.steil,0,duck)-d1*(tief(hv)+pick)+d2*(tief(hh)+pick)+.16*geh*Math.sin(2*gang-1.1)+.10*such*Math.sin(z*.71+i*1.3)
      const Z=V(fx*Math.cos(nei),Math.sin(nei),fz*Math.cos(nei)),roll=.24*geh*Math.sin(gang+.8);let[X,Y]=achsen(Z);const X2=X.scale(Math.cos(roll)).add(Y.scale(Math.sin(roll)));Y=quer(Z,X2)
      this.setz('Nadel',i,x,yn,zz,X2,Y,Z,s)
      const nn=V((x-x0)*.10+.10*Math.sin(nei)*fx,1,(z0-zz)*-.10+.10*Math.sin(nei)*fz).normalize(),[hx,hy,hz]=achsen(quer(quer(nn,V(Math.sin(th),0,Math.cos(th))),nn).normalize(),nn);this.setz('Nabe',i,x,y,zz,hx,hy,hz,s)
      for(let j=0;j<4;j++){const a=th+PI/4+j*PI/2,sa=Math.sin(a),ca=Math.cos(a),h=V(x+sa*.36*s,y-.18*s,zz+ca*.36*s),f=F[j][0],k=knie(h,V(f.x,f.y+.05*s,f.z),1.10*s,1.24*s,V(sa,.95,ca)),v=V(sa,0,ca);this.knochen('Ober',i*4+j,h,k,s,v);this.knochen('Unter',i*4+j,k,V(f.x,f.y+.03*s,f.z),s,v)}
      for(const[p,g]of F)if(g>.1)this.last(p.x,p.z,.62*s*g);this.merke(i,x,y,zz,th,cy)}
    this.fertig()}
}

// ---------------------------------------------------------------- the top: spins, circles its partner, falls over when it is tired; comes to whoever stands quite still
class Kreisel extends Schar2{
  constructor(l,H,n){super(l,H,'kreisel',{Leib:n,Kragen:n});this.n=n;this.wesen(n,i=>.92+.42*this.r(30+i));this.wege=Array.from({length:n+1>>1},(_,p)=>rundweg(H,H.h.seed+p*17,3.6+1.2*this.r(5+p),1.1*(H.h.g??1),.3,n>2?6.5*Math.sin(p*TAU/3):0,n>2?6.5*Math.cos(p*TAU/3):0))}
  update(t){
    const z=this.zeit(t),cam=this.schau(t),w=this.fest,da=this.folge('da',cam&&this.still>2.5&&Math.hypot(cam[0],cam[2])<15?1:0,1.6,.5),rg=this.guss(),wir=this.wirbel=(this.wirbel??0)+rg*(this.dt??0)*11
    for(let i=0;i<this.n;i++){
      const s=this.list[i].a.scale,p=i>>1,T=36+12*this.r(50+p),q=this.uhr(p,z)+this.r(60+p)*T-(i&1)*.8,c=Math.floor(q/T),u=q-c*T,A=T-10;if(!(i&1))this.ruht(p,.92*smooth(u,A+4.1,A+4.8)*smooth(T-1.9-u,0,.6))
      const lieg=(u<A?0:u<A+3.2?Math.pow((u-A)/3.2,2.2):u<T-1.8?1:1-smooth(u,T-1.8,T))*(1-w)*(1-da)*(1-rg),d=c*.62*(A-1)+.62*rampe(u,A+1.6,1,2.6+1.4),dreh=13*(c*(T-7.8)+rampe(u,T-3.3,1,8)),pr=2.3*(c*(T-7.8)+rampe(u,T-3.3,1,8))+i*2
      const[x0,z0]=this.wege[p].at(d+(i&1&&p*2+1===i?0:0)),wo=(i&1?PI:0)+d*2.6,ra=(1.02+.16*Math.sin(z*.5+p))*(p*2+1<this.n?1:.35)
      let x=x0+Math.sin(wo)*ra,zz=z0+Math.cos(wo)*ra;if(da>0){const a=z*.62+i*TAU/this.n,R=3.1+.35*Math.sin(z*1.1+i);x=mix(x,cam[0]+Math.sin(a)*R,da);zz=mix(zz,cam[2]+Math.cos(a)*R,da)}
      const be=mix(.10+.05*Math.sin(z*.9+i*2),.87,lieg)+.35*w*Math.sin(this.s*9)*Math.exp(-this.s*.5),Y=V(Math.sin(pr)*Math.sin(be),Math.cos(be),Math.cos(pr)*Math.sin(be)),b=this.ort.height(x,zz),y=b+.42*s*Math.cos(be)+(1-lieg)*(.015+.012*Math.sin(z*2.4+i*1.9)+da*.07+.9*w+rg*(.55+.4*Math.sin(z*1.1+i*2.1)))*s
      if(da>0){const nx=cam[0]-x,nz=cam[2]-zz,nl=Math.hypot(nx,nz)||1;Y.x+=nx/nl*.42*da;Y.z+=nz/nl*.42*da;Y.normalize()}   // it leans into its circle round the visitor
      const spin=dreh+wir+w*this.s*22,[X0,,Z0]=achsen(quer(quer(Y,V(1,0,.01)),Y).normalize(),Y),X=X0.scale(Math.cos(spin)).add(Z0.scale(Math.sin(spin)));this.setz('Leib',i,x,y,zz,X,Y,quer(X,Y),s)
      let blick=wo+PI/2+.4*Math.sin(z*.7+i);if(cam){const dx=cam[0]-x,dz=cam[2]-zz;blick+=um(Math.atan2(dx,dz)-blick)*(1-smooth(Math.hypot(dx,dz),6,11))}
      const f=V(Math.sin(blick),0,Math.cos(blick)),[kx,ky,kz]=achsen(quer(quer(Y,f),Y).normalize(),Y);this.setz('Kragen',i,x,y,zz,kx,ky,kz,s)
      if(w+rg<.5)this.last(x,zz,.85*s);this.merke(i,x,y,zz,blick,b)}
    this.fertig()}
}

// ---------------------------------------------------------------- the giant of the deep: a procession of hoops around a string of light.  Who waits below it is ringed in.
const REIFE=34,LICHT=40
const kugelnetz=(s,name,r=1,k=8)=>{const P=[],N=[],I=[];for(let j=0;j<=k;j++)for(let i=0;i<=k*2;i++){const a=j/k*PI,b=i/k*PI,x=Math.sin(a)*Math.cos(b),y=Math.cos(a),z=Math.sin(a)*Math.sin(b);P.push(x*r,y*r,z*r);N.push(x,y,z);if(j&&i){const q=j*(k*2+1)+i,o=q-k*2-1;I.push(o-1,o,q-1,o,q,q-1)}}const m=new Mesh(name,s),d=new VertexData();d.positions=P;d.normals=N;d.indices=I;d.applyToMesh(m);return m}
const leuchtstoff=(l,name,r,g,b)=>(l.stoffe??={})[name]??=(()=>{const q=new PBRMaterial(name,l.s);q.albedoColor=new Color3(0,0,0);q.metallic=0;q.roughness=1;q.emissiveColor=new Color3(r,g,b);q.backFaceCulling=false;return q})()
const augenstoff=l=>(l.stoffe??={}).auge??=(()=>{const a=new PBRMaterial('Auge',l.s);a.albedoColor=new Color3(.01,.01,.012);a.metallic=0;a.roughness=.06;a.backFaceCulling=false;return a})()
class Tiefenreif extends Schar2{
  constructor(l,H){super(l,H,'tiefenreif',{Stirn:1,Reif:REIFE-1});this.wesen(1,()=>1);const o=this.ort,N=this.N=260,P=[]
    const g=21+6*this.r(1);let v=this.r(2)*TAU,k0=1,hell=-99;for(let k=0;k<24;k++){let h=-99;const w=this.r(2)*TAU+k*.7,q=1-.18*(k%4);for(let i=0;i<16;i++){const a=i/16*TAU,x0=g*q*Math.sin(a),z0=g*q*(.65*Math.sin(2*a))+4*q*Math.cos(a);h=Math.max(h,o.height(x0*Math.cos(w)-z0*Math.sin(w),x0*Math.sin(w)+z0*Math.cos(w)))}if(!k||h<hell-.01){hell=h;v=w;k0=q}if(h<-13)break}   // of all ways round the one that stays deepest
    for(let i=0;i<N;i++){const a=i/N*TAU,x0=k0*g*Math.sin(a),z0=k0*(g*.72*Math.sin(2*a)*.9+4*Math.cos(a)),x=x0*Math.cos(v)-z0*Math.sin(v),z=x0*Math.sin(v)+z0*Math.cos(v);let h=-99;for(const[u,q]of[[0,0],[3,0],[-3,0],[0,3],[0,-3]])h=Math.max(h,o.height(x+u,z+q));P.push([x,Math.min(-4,h+6.2+1.9*Math.cos(a*2+v)+2.2*Math.cos(a)),z])}   // at the crossing one branch passes above the other
    for(let k=0;k<30;k++){const y=P.map(p=>p[1]);P.forEach((p,i)=>p[1]=(y[(i+N-1)%N]+2*y[i]+y[(i+1)%N])/4)}
    this.P=P;this.L=[0];for(let i=0;i<N;i++){const a=P[i],b=P[(i+1)%N];this.L.push(this.L[i]+Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]))}this.G=this.L[N]
    const m=kugelnetz(l.s,'Licht');m.material=leuchtstoff(l,'Tiefenlicht',.55,1.15,2.6);this.eigen('Licht',m,LICHT)}
  ort_(s){s=((s%this.G)+this.G)%this.G;let i=Math.min(this.N-1,s/this.G*this.N|0);while(this.L[i]>s)i--;while(this.L[i+1]<s)i++;const f=(s-this.L[i])/(this.L[i+1]-this.L[i]),a=this.P[i],b=this.P[(i+1)%this.N];return[mix(a[0],b[0],f),mix(a[1],b[1],f),mix(a[2],b[2],f)]}
  update(t){
    const z=this.zeit(t),cam=this.schau(t),w=this.fest,S=z*1.5+this.r(4)*this.G,ab=1.62,laenge=(REIFE-1)*ab
    const zu=this.folge('zu',cam&&this.still>3&&cam[1]<-3&&Math.hypot(cam[0],cam[2])<30?1:0,4,2.5);if(cam&&(zu<.02||!this.m0))this.m0=cam.slice();else if(cam&&this.dt)for(let k=0;k<3;k++)this.m0[k]+=(cam[k]-this.m0[k])*Math.min(1,this.dt*.5)
    const an=(s,k)=>{let[x,y,zz]=this.ort_(s);if(zu>.001){const R=8.4,a=s/R;x=mix(x,this.m0[0]+Math.sin(a)*R,zu);zz=mix(zz,this.m0[2]+Math.cos(a)*R,zu);y=mix(y,this.m0[1]+1.1+.8*Math.sin(a*2+z*.4),zu)}const q=(1-zu)*.45*Math.sin(s*.30-z*1.0);return V(x+q*Math.cos(s*.1),y+.5*q+.55*Math.sin(s*.24+z*.35)*(1-zu),zz+q*Math.sin(s*.1))}
    const rad=q=>(mix(.62,.10,q)+1.35*Math.pow(Math.sin(PI*Math.pow(Math.min(1,q*1.02),.58)),1.25))*(1-.30*zu)
    for(let k=0;k<REIFE;k++){const s=S-k*ab*(1+.05*Math.sin(z*.6)),q=k/(REIFE-1),p=an(s,k),Z=an(s+.7,k).subtract(an(s-.7,k)).normalize(),R=rad(q)*(1+.15*Math.sin(k*.80+z*1.7)+.55*w*Math.sin(k*1.2-this.s*7)*.4),[X0,Y0]=achsen(Z),d=k*.23+.22*Math.sin(z*.5-k*.3)+w*this.s*2,X=X0.scale(Math.cos(d)).add(Y0.scale(Math.sin(d)))
      k?this.setz('Reif',k-1,p.x,p.y,p.z,X,quer(Z,X),Z,R):this.setz('Stirn',0,p.x,p.y,p.z,X0,Y0,Z,R)
      if(!k){const a=this.list[0].a;this.merke(0,p.x,p.y,p.z,Math.atan2(Z.x,Z.z))}}
    for(let k=0;k<LICHT;k++){const f=((k+.5)/LICHT+z*.045*(1+.0*k)+(k%3)*.011)%1,s=S-laenge*(1-f),p=an(s),a=k*2.4+z*1.3,q=rad(1-f)*.17,g=(.045+.075*this.r(80+k))*(.5+Math.sin(PI*f)*(1+.5*Math.sin(z*2.2-k*.9)))*(1+1.5*w);this.setz('Licht',k,p.x+Math.sin(a)*q,p.y+Math.cos(a*1.3)*q,p.z+Math.cos(a)*q,V(1,0,0),UP,V(0,0,1),g)}
    this.fertig()}
}

// ---------------------------------------------------------------- the ring eye: four hoops turning inside each other; they draw out into a telescope when something is worth a look
const RINGE4=['RingA','RingB','RingC','RingD']
class Ringauge extends Schar2{
  constructor(l,H,n){super(l,H,'ringauge',{RingA:n,RingB:n,RingC:n,RingD:n,Kern:n});this.n=n;this.wesen(n,i=>.85+.75*this.r(30+i));const o=this.ort
    this.bahn=this.list.map((_,i)=>{const P=[],R=7+9*this.r(40+i),cx=(this.r(41,i)-.5)*22,cz=(this.r(42,i)-.5)*22;for(let k=0;k<48;k++){const a=k/48*TAU,x=cx+R*Math.sin(a),z=cz+R*Math.cos(a)*(.6+.5*this.r(43,i));let h=0;for(const[u,v]of[[0,0],[4,0],[-4,0],[0,4],[0,-4]])h=Math.max(h,o.height(x+u,z+v));P.push([x,h,z])}for(let q=0;q<12;q++){const y=P.map(p=>p[1]);P.forEach((p,k)=>p[1]=Math.max(p[1],(y[(k+47)%48]+y[k]+y[(k+1)%48])/3))}return P})}
  update(t){
    const z=this.zeit(t),cam=this.schau(t),w=this.fest
    for(let i=0;i<this.n;i++){const s=this.list[i].a.scale,B=this.bahn[i],f=((z*.011+this.r(44,i))*48%48+48)%48,k=f|0,g=f-k,a=B[k],b=B[(k+1)%48];let x=mix(a[0],b[0],g),zz=mix(a[2],b[2],g),y=mix(a[1],b[1],g)+(10+3.4*i)*(1+.25*this.r(45,i))+1.1*Math.sin(z*.27+i*2)
      const d=cam?Math.hypot(cam[0]-x,cam[1]-y,cam[2]-zz):99,wil=smooth(Math.sin(z*.21+i*2.6),.55,.80),nah=this.folge('nah'+i,d<34&&Math.sin(z*.31+i*1.9)>-.35?1:0,1.6,2.4),zu=this.folge('zu'+i,d<34&&this.still>2?1:0,5,3.5)
      if(cam&&zu>0){const R=6.0+1.8*i,a=Math.atan2(x-cam[0],zz-cam[2])+.10*Math.sin(z*.3+i)+(i&1?1:-1)*.62*Math.min(i,1)*zu,X=cam[0]+Math.sin(a)*R,Z=cam[2]+Math.cos(a)*R;x=mix(x,X,zu*.8);zz=mix(zz,Z,zu*.8);y=mix(y,Math.max(cam[1]+1.6+.5*i,this.ort.height(X,Z)+2.6*s),zu*.8)}
      const offen=Math.max(nah,wil)*(1-w),T=V(0,0,0);if(cam&&nah>=wil*.5)T.set(cam[0]-x,cam[1]-y,cam[2]-zz);else T.set(Math.sin(this.F+PI),.9,Math.cos(this.F+PI));T.normalize()   // else it looks up at the ring planet's side of the sky
      for(let j=0;j<4;j++){const r=1-.16*j,p1=z*(.31+.13*j)*(j&1?-1:1)+this.r(60+j,i)*TAU,p2=z*(.23+.07*j)+this.r(70+j,i)*TAU,frei=V(Math.sin(p1)*Math.cos(p2*.7),Math.sin(p2),Math.cos(p1)*Math.cos(p2*.7)).normalize(),e=smooth(clamp(offen*1.75-j*.25)),puls=1+.035*Math.sin(z*2.1-j*1.3)*(.4+offen);let N=Vector3.Lerp(frei,T,e);if(N.lengthSquared()<1e-3)N=T;N.normalize();if(w>0)N=Vector3.Lerp(N,V(Math.sin(this.F),.4,Math.cos(this.F)).normalize(),w).normalize()
        const[X0,Y0]=achsen(N),dr=z*(.5+.2*j)*(j&1?-1:1)*(1+0*e)+w*this.s*(3+j),X=X0.scale(Math.cos(dr)).add(Y0.scale(Math.sin(dr))),v=(j*.62-.55)*e*s,ob=.07+.05*this.r(46+j,i)
        this.setz(RINGE4[j],i,x+T.x*v,y+T.y*v,zz+T.z*v,X.scale(puls*(1+ob)),quer(N,X).scale(puls*(1-ob)),N.scale(1+.9*this.r(50+j,i)),s)}
      const bl=Vector3.Lerp(V(Math.sin(z*.4+i),.3*Math.sin(z*.31),Math.cos(z*.4+i)),T,smooth(offen,.05,.6)).normalize(),[kx,ky,kz]=achsen(bl);this.setz('Kern',i,x,y,zz,kx,ky,kz,s*(1+.10*offen))
      this.merke(i,x,y,zz,Math.atan2(T.x,T.z))}
    this.fertig()}
}

// ---------------------------------------------------------------- the angler: a wheel of filings above the surf, a plumb on a line, and a jerk when something bites
const GLIEDER=12,ZACKEN=22
class Angler extends Schar2{
  constructor(l,H,n){super(l,H,'angler',{Schirm:n,Lot:n});this.n=n;this.wesen(n,i=>.85+.4*this.r(30+i));const o=this.ort
    this.orte=this.list.map((_,i)=>{const K=[];for(let k=0;k<90;k++){const a=this.r(k,i+1)*TAU,r=3+15*Math.sqrt(this.r(k,i+20)),x=(i-(n-1)/2)*8+Math.cos(a)*r,z=Math.sin(a)*r,h=o.height(x,z);K.push([x,z,Math.abs(h+.9)>.65?1+Math.abs(h+.9):Math.abs(h+.9)*.2])}K.sort((a,b)=>a[2]-b[2]);const Q=K.slice(0,7),mx=Q.reduce((s,q)=>s+q[0],0)/7,mz=Q.reduce((s,q)=>s+q[1],0)/7;return Q.sort((a,b)=>Math.atan2(a[0]-mx,a[1]-mz)-Math.atan2(b[0]-mx,b[1]-mz))})
    const m=kugelnetz(l.s,'Seil',1,5),q=(l.stoffe??={}).seil??=(()=>{const q=new PBRMaterial('Seil',l.s);q.albedoColor=new Color3(.62,.44,.34);q.metallic=.35;q.roughness=.4;q.backFaceCulling=false;return q})();m.material=q;this.eigen('Seil',m,n*GLIEDER)
    const g=kugelnetz(l.s,'Fang',1,7),gm=(l.stoffe??={}).fang??=(()=>{const q=new PBRMaterial('Fang',l.s);q.albedoColor=new Color3(.05,.20,.20);q.emissiveColor=new Color3(.25,1.5,1.25);q.metallic=0;q.roughness=.3;return q})();g.material=gm;this.eigen('Fang',g,n)
    const k=kugelnetz(l.s,'Krone',1,7),km=(l.stoffe??={}).krone??=(()=>{const q=new PBRMaterial('Krone',l.s);q.albedoColor=new Color3(.34,.07,.11);q.metallic=.4;q.roughness=.25;return q})();k.material=km;this.eigen('Krone',k,n*ZACKEN)}
  platz(i,z){const T=15+4*this.r(90,i),q=z/T+this.r(91,i)*7,c=Math.floor(q),f=smooth(q-c,.55,1),Q=this.orte[i],a=Q[((c%7)+7)%7],b=Q[(((c+1)%7)+7)%7];return[mix(a[0],b[0],f),mix(a[1],b[1],f),q-c]}
  update(t){
    const z=this.zeit(t),cam=this.schau(t),w=this.fest
    for(let i=0;i<this.n;i++){const s=this.list[i].a.scale,[x0,z0,f]=this.platz(i,z),[x1,z1]=this.platz(i,z-.9),[x2,z2]=this.platz(i,z-1.5),vx=x0-x1,vz=z0-z1,nah=cam?1-smooth(Math.hypot(cam[0]-x0,cam[2]-z0),3,8):0,scheu=this.folge('scheu'+i,nah,.6,2.5)
      const T=9.5+3*this.r(92,i),u=((z+this.r(93,i)*T)%T+T)%T,zuck=smooth(u,6.6,6.95)*(1-smooth(u,8.2,T)),hoch=Math.max(zuck*(.55+.45*this.r(Math.floor((z+this.r(93,i)*T)/T),i+200)),smooth(f,.50,.62)*(1-smooth(f,.92,1)),scheu,w)   // line in when something bites, when it moves on, when somebody comes
      const o=this.ort,b=Math.max(0,o.height(x0,z0)),y=b+(5.4+.35*Math.sin(z*.6+i*2)+1.6*scheu+1.5*w)*s+.28*Math.sin(PI*smooth(u,6.6,7.6)),dr=z*.35*(i&1?-1:1)+w*this.s*5,nx=vx*.22+.05*Math.sin(z*.9+i),nz=vz*.22+.05*Math.cos(z*.8+i),Y=V(nx,1,nz).normalize(),[X,,Z]=achsen(quer(quer(Y,V(Math.sin(dr),0,Math.cos(dr))),Y).normalize(),Y)
      this.setz('Schirm',i,x0,y,z0,X,Y,Z,s)
      const lx=x2+.35*hoch*Math.sin(z*2.1+i),lz=z2+.35*hoch*Math.cos(z*1.8+i),unten=Math.max(o.height(lx,lz)+.25,-.55)+.10*Math.sin(z*1.9+i)+.16*Math.pow(Math.max(0,Math.sin(z*.9+i*3)),12),ly=mix(unten,y-1.5*s,hoch*.94),oben=V(x0,y-.22*s,z0),lot=V(lx,ly,lz),mit=V(mix(x0,lx,.35)+vx*-.4,mix(y,ly,.55),mix(z0,lz,.35)+vz*-.4),punkt=q=>oben.scale((1-q)**2).add(mit.scale(2*q*(1-q))).add(lot.scale(q*q))
      let v=oben;for(let k=0;k<GLIEDER;k++){const p=punkt((k+1)/GLIEDER),d=p.subtract(v),L=d.length()||.01,D=d.scale(1/L),[a,c]=achsen(D,V(1,0,.1)),r=.017*s;this.setz('Seil',i*GLIEDER+k,(v.x+p.x)/2,(v.y+p.y)/2,(v.z+p.z)/2,a.scale(r),c.scale(r),D.scale(L*.56),1);v=p}
      const e=lot.subtract(punkt(.9)).normalize().scale(-1),[ax,ay,az]=achsen(quer(quer(e,V(Math.sin(dr*2),0,Math.cos(dr*2))),e).normalize(),e);this.setz('Lot',i,lx,ly,lz,ax,ay,az,s*1.25)
      const fang=Math.max(1e-4,smooth(u,6.55,6.65)*(1-smooth(u,7.7,8.2))*(1-w));this.setz('Fang',i,lx-e.x*.16*s,ly-e.y*.16*s,lz-e.z*.16*s,ax.scale(.15),ay.scale(.27+.04*Math.sin(z*23)),az.scale(.10),s*fang*1.7)   // what bit; it is sucked dry on the way up
      // the liquid stands up in a crown of spikes where the plumb tears out of it, and once more, lower, where it drops back
      const wo=o.height(x2,z2)<-.25?1:0,raus=u-6.62,rein=(u+.7)%T,stoss=(v,q)=>v<0||v>1.5?0:Math.sin(PI*Math.pow(v/1.5,.45))*q,hub=wo*(1-w)*Math.max(stoss(raus,1),stoss(rein,.65)),v0=raus>0&&raus<1.5?raus:Math.min(1.5,rein)
      for(let k=0;k<ZACKEN;k++){const a=k*2.39996,innen=k<7,r=(innen?.10+.03*k:.30+.42*v0+.10*this.r(k,i+60))*s,h=Math.max(1e-4,hub*(innen?1.15-.10*k:.55+.35*this.r(k,i+70))*s),Q=V(Math.sin(a)*(innen?.1:.55),1,Math.cos(a)*(innen?.1:.55)).normalize(),[A,,C]=achsen(quer(quer(Q,V(1,0,.02)),Q).normalize(),Q),d=(innen?.05:.035)*s*Math.min(1,h*6);this.setz('Krone',i*ZACKEN+k,x2+Math.sin(a)*r,h*.35-.05-(hub<.001?3:0),z2+Math.cos(a)*r,A.scale(d),Q.scale(h*.6),C.scale(d),1)}
      this.merke(i,x0,y,z0,Math.atan2(vx,vz+1e-4),b)}
    this.fertig()}
}

// ---------------------------------------------------------------- the writer in the sand: nobody ever sees it, only the crown of spikes that wanders over the dunes, and the line it leaves
const KRONE=150,SPUR=150
class Sandschreiber extends Schar2{
  constructor(l,H){super(l,H,'sandschreiber',{});this.wesen(1,()=>1);this.weg_=rundweg(H,H.h.seed,15,.9);this.modus=0
    const P=[],F=[],I=[],N=[],k=7;for(const[y,r,c]of[[-.12,1.25,.0],[0,1,.10],[.35,.52,.45],[.72,.20,.8],[1,.015,1]])for(let i=0;i<=k;i++){const a=i/k*TAU;P.push(Math.cos(a)*r,y,Math.sin(a)*r);N.push(Math.cos(a),.35,Math.sin(a));const q=[[.095,.062,.055],[.050,.040,.055],[.11,.085,.16]],m=c<.4?0:1,u=c<.4?c/.4:(c-.4)/.6;F.push(...[0,1,2].map(j=>mix(q[m][j],q[m+1][j],u)),1)}
    for(let j=0;j<4;j++)for(let i=0;i<k;i++){const a=j*(k+1)+i;I.push(a,a+k+1,a+1,a+1,a+k+1,a+k+2)}
    const m=new Mesh('Spitze',l.s),d=new VertexData();d.positions=P;d.normals=N;d.indices=I;d.colors=F;d.applyToMesh(m);m.material=(l.stoffe??={}).spitze??=(()=>{const q=new PBRMaterial('Spitze',l.s);q.metallic=.75;q.roughness=.30;q.backFaceCulling=false;return q})();this.eigen('Spitze',m,KRONE+SPUR)}
  schritt(z){const T=26,q=z+this.r(3)*T,c=Math.floor(q/T),u=q-c*T;return(c*(T-7)+rampe(u,T-4,2,4))*1.15}          // wanders, waits, wanders on
  spur(S){const[x,z,th]=this.weg_.at(S),q=1.05*Math.sin(S*.66)+.45*Math.sin(S*.31+2);return[x+Math.cos(th)*q,z-Math.sin(th)*q]}
  update(t){
    const z=this.zeit(t),cam=this.schau(t),w=this.fest,S=this.schritt(z),[px,pz]=this.spur(S),d=cam?Math.hypot(cam[0]-px,cam[2]-pz):99,o=this.ort,boden=cam?cam[1]-o.height(cam[0],cam[2])<2.6:false
    // it dives when somebody comes near.  Whoever then stands still finds it around their own feet.
    const nah=boden&&d<7.5,wartet=boden&&d<26&&this.still>4.5,ziel=this.modus?wartet?1:0:nah||wartet?0:1,auf=this.folge('auf',ziel,this.modus?1.5:1.1,.28);if(auf<.03&&this.dt!=null){if(!this.modus&&wartet){this.modus=1;this.mx=cam[0];this.mz=cam[2]}else if(this.modus&&!wartet)this.modus=0}
    const cx=this.modus?this.mx:px,cz=this.modus?this.mz:pz,fx=Math.sin(this.F),fz=Math.cos(this.F),stark=1+.9*w
    for(let k=0;k<KRONE;k++){const q=(k+.5)/KRONE,a=k*2.39996+(this.modus?z*.35:z*.25);let r,h,aus;if(this.modus){r=1.15+.95*q;h=.95*Math.sin(PI*Math.min(1,.12+q))*(1+.35*Math.sin(a*3-z*3));aus=.55-.9*q}else{r=1.22*Math.sqrt(q);h=1.30*Math.pow(1-q,.85)+.16;aus=.95*Math.sqrt(q)}
      const x=cx+Math.sin(a)*r,zz=cz+Math.cos(a)*r,welle=.80+.26*Math.sin(z*2.6-r*4.2+.7*Math.sin(a*2)),da=smooth(auf*1.7-q*.7),H=Math.max(.001,h*welle*da*stark*(.55+.8*this.r(k,7)**1.5)+.10*(1-da)*(this.modus?0:1)*Math.exp(-(((r-.55-.65*((z*1.1)%1))/.16)**2))),b=.075+.055*(1-q),Y=V(Math.sin(a)*aus+fx*.22,1,Math.cos(a)*aus+fz*.22).normalize(),[X,,Z]=achsen(quer(quer(Y,V(1,0,.02)),Y).normalize(),Y),B=b*Math.min(1,.25+H*2)
      this.setz('Spitze',k,x,o.height(x,zz)-.03-0,zz,X.scale(B),Y.scale(H),Z.scale(B),1)}
    const DS=.125,n0=Math.floor(S/DS);for(let k=0;k<SPUR;k++){const n=n0-k,s=n*DS,al=S-s,[x0,z0]=this.spur(s),[x1,z1]=this.spur(s+.2),L=Math.hypot(x1-x0,z1-z0)||1,q=(this.r(n&1023,3)-.5)*.62*(1+.4*Math.sin(n*.31)),x=x0+(z1-z0)/L*q,zz=z0-(x1-x0)/L*q,H=(.42*Math.exp(-al/5.5)*smooth(al,.0,.8)*smooth(SPUR*DS-al,0,3)*(.35+1.3*this.r(n&1023,4)**2))*(this.modus?0:.25+.75*auf)*stark+.0005,Y=V(fx*.35-(x1-x0)/L*.25,1,fz*.35-(z1-z0)/L*.25).normalize(),[X,,Z]=achsen(quer(quer(Y,V(1,0,.02)),Y).normalize(),Y),B=.05*Math.min(1,H*5)
      this.setz('Spitze',KRONE+k,x,o.height(x,zz)-.03,zz,X.scale(B),Y.scale(H),Z.scale(B),1)}
    this.merke(0,cx,o.height(cx,cz),cz,Math.atan2(this.spur(S+.3)[0]-px,this.spur(S+.3)[1]-pz));this.fertig();this.schreibe(z,d,this.modus?0:auf)}
  // Its writing stays in the sand: a square of ground that remembers how far beside the way, how far along it and when.  Wind fills it, iron rain five times as fast.
  schreibe(z,fern,auf){
    const g=this.l.welt.gel,N=400,W=66,dt=this.dt;if(!this.tafel){this.D=new Float32Array(N*N*4);this.tafel=new RawTexture(this.D,N,N,Engine.TEXTUREFORMAT_RGBA,this.l.s,false,false,Texture.BILINEAR_SAMPLINGMODE,Engine.TEXTURETYPE_FLOAT);this.tafel.wrapU=this.tafel.wrapV=Texture.CLAMP_ADDRESSMODE}
    const D=this.D,strich=(a,b,uhr)=>{const s0=this.schritt(a),s1=this.schritt(b);if(s1-s0<1e-4)return;const[x0,y0]=this.spur(s0),[x1,y1]=this.spur(s1),ux=x1-x0,uy=y1-y0,L2=ux*ux+uy*uy,L=Math.sqrt(L2),p=v=>(v/W+.5)*N-.5,i0=Math.max(0,Math.ceil(p(Math.min(x0,x1)-1.5))),i1=Math.min(N-1,Math.floor(p(Math.max(x0,x1)+1.5))),j0=Math.max(0,Math.ceil(p(Math.min(y0,y1)-1.5))),j1=Math.min(N-1,Math.floor(p(Math.max(y0,y1)+1.5)))
      for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const x=((i+.5)/N-.5)*W-x0,y=((j+.5)/N-.5)*W-y0,q=(x*ux+y*uy)/L2,quer=(x*uy-y*ux)/L;if(q<-1.2||q>1||Math.abs(quer)>1.5)continue;const o=(j*N+i)*4;D[o]=quer;D[o+1]=s0+q*(s1-s0);D[o+2]=uhr;D[o+3]=1}}
    let neu=false;if(dt==null){D.fill(0);this.alt=z;for(let a=200;a>0;a-=.16)strich(z-a,z-a+.16,z-a);this.zL=z;neu=true}
    else{this.alt+=dt*(1+4*this.guss());if(this.schritt(z)-this.schritt(this.zL)>.22){if(auf>.4)strich(this.zL,z,this.alt);this.zL=z;neu=auf>.4}}
    if(neu)this.tafel.update(D);this.fern=fern
    if(!g.spurVon||g.spurVon===this||fern<g.spurVon.fern){g.spurVon=this;g.bilder.tSpur=this.tafel;const o=this.ort,R=o.R+this.H.y;g.spurOrt.splice(0,4,o.c.x*R,o.c.y*R,o.c.z*R,this.alt);g.spurX.splice(0,4,o.e.x,o.e.y,o.e.z,1/W);g.spurZ.splice(0,4,o.s.x,o.s.y,o.s.z,1/N)}}
  weg(){super.weg();const g=this.l.welt.gel;if(g.spurVon===this){g.spurVon=null;g.bilder.tSpur=g.leer;g.spurX[3]=0}this.tafel?.dispose()}
}

// ---------------------------------------------------------------- the book of ice: walks by turning its pages, spreads them in the light, and shuts when somebody comes: then it is one more pane among the others
const SEITEN=11,HALB=.40,SL=1.62
const seitennetz=s=>{const P=[],N=[],F=[],I=[],a=12,b=14,br=v=>.34+.36*smooth(v,0,.55)-.10*Math.pow(v,6);for(let j=0;j<=b;j++)for(let i=0;i<=a;i++){const v=j/b,u=i/a*2-1,w=br(v),y=v*SL*(1-.05*u*u*v),rand=Math.min((1-Math.abs(u))*w,(1-v)*SL,v*SL+.12);P.push(u*w,y,.045*Math.sin(u*2.6+v*3.4)*v);N.push(0,0,1);F.push(Math.min(1,rand*1.6),.5,.9,1);if(i&&j){const q=j*(a+1)+i,o=q-a-1;I.push(o-1,o,q-1,o,q,q-1)}}const m=new Mesh('Seite',s),d=new VertexData();d.positions=P;d.normals=N;d.indices=I;d.colors=F;d.applyToMesh(m);return m}
class Blaetterer extends Schar2{
  constructor(l,H,n){super(l,H,'blaetterer',{});this.n=n;this.wesen(n,i=>i===n-1&&n>2?.62:.95+.35*this.r(30+i));this.schrittweite=2*SL*Math.sin(HALB);this.weg_=this.list.map((_,i)=>rundweg(H,H.h.seed+i*29,4.6+1.6*this.r(20+i),1.4,.3,n>1?10.5*Math.sin(i/n*TAU):0,n>1?10.5*Math.cos(i/n*TAU):0))
    const m=seitennetz(l.s);m.hasVertexAlpha=false;m.material=(l.stoffe??={}).seite??=(()=>{const q=new PBRMaterial('Eisseite',l.s);q.metallic=.9;q.roughness=.16;q.directIntensity=.3;q.backFaceCulling=false;q.twoSidedLighting=true;q.transparencyMode=2;q.alpha=.99;new Plugin(q,'Seite',{sTakt:l.zeit,sPuls:l.welt.puls},{},SEITE);return q})();this.eigen('Seite',m,n*SEITEN)
    const r=kugelnetz(l.s,'Ruecken',1,7);r.material=(l.stoffe??={}).ruecken??=(()=>{const q=new PBRMaterial('Ruecken',l.s);q.albedoColor=new Color3(.13,.10,.17);q.metallic=.7;q.roughness=.32;q.backFaceCulling=false;return q})();this.eigen('Ruecken',r,n*7);this.glanz=new Float32Array(n*4);const la=kugelnetz(l.s,'Ladung',1,7),lm=new PBRMaterial('Ladung',l.s);lm.albedoColor=new Color3(0,0,0);lm.roughness=1;lm.metallic=0;lm.alpha=.55;lm.alphaMode=1;la.material=lm;this.eigen('Ladung',la,n*5);const a=kugelnetz(l.s,'Auge',1,8);a.material=augenstoff(l);this.eigen('Auge',a,n*6)}
  update(t){
    const z=this.zeit(t),cam=this.schau(t),w=this.fest,rg=this.guss()
    for(let i=0;i<this.n;i++){const s=this.list[i].a.scale,Ts=1.35*Math.sqrt(s),M=7+Math.floor(5*this.r(40+i)),R=9+5*this.r(50+i),T=M*Ts+R,q=this.uhr(i,z)+this.r(60+i)*T,c=Math.floor(q/T),u=q-c*T,m=Math.min(M,Math.floor(u/Ts)),f0=m<M?u/Ts-m:0,f=mix(f0,f0+.5*(f0-.5)*4*f0*(1-f0)*-1,.35),st=c*M+m,ruh=u-M*Ts,weit=this.schrittweite*s;this.ruht(i,.985*smooth(ruh,0,.12)*smooth(.5-ruh,0,.12))
      const psi=mix(-HALB,HALB,m<M?f:0),A=this.weg_[i].at(st*weit),B=this.weg_[i].at((st+1)*weit),C=this.weg_[i].at((st-1)*weit),o=this.ort,ya=o.height(A[0],A[1]),yb=o.height(B[0],B[1]),yc=o.height(C[0],C[1]),th=Math.atan2(B[0]-C[0],B[1]-C[1]),fx=Math.sin(th),fz=Math.cos(th),L=SL*s
      // the spine swings over the page that stands; at the change both pages stand
      const k=smooth(f),hh=mix((ya+yc)/2,(ya+yb)/2,m<M?f:0),x=A[0]+fx*L*Math.sin(psi),zz=A[1]+fz*L*Math.sin(psi),y=hh+L*Math.cos(psi)-.02,dx=cam?Math.hypot(cam[0]-x,cam[2]-zz):99
      const zu=this.folge('zu'+i,dx<5.5?1:.85*rg,.35,2.2),blitz=ruh>0?Math.exp(-(((ruh-R+1.5)/.38)**2)):0,laden=ruh>0?smooth(ruh,2.5,R-1.6)*(1-smooth(ruh,R-1.5,R-.6)):0,pracht=(ruh>0?smooth(ruh,.4,2.6)*smooth(R-ruh,.2,1.6):0)*(1-zu),quer_=V(fz,0,-fx)
      for(let j=0;j<SEITEN;j++){let a=((st-j)%SEITEN+SEITEN)%SEITEN+f*(m<M?1:0),win;if(a<1)win=-psi*1;else{const g=(a-1)/(SEITEN-1),v=2*g-1,eng=.5+.5*Math.sign(v)*Math.pow(Math.abs(v),mix(2.1,.92,pracht)),e=mix(eng,.5+.035*v,zu*smooth(1-Math.abs(v),.0,.25)),wog=.05*Math.sin(z*1.4-j*.7)*(.35+.65*pracht)*(1-Math.abs(v))+w*.25*Math.sin(this.s*8-j*.8)*(1-Math.abs(v))+.03*laden*Math.sin(z*17+j*2.1)*(1-Math.abs(v));win=-HALB-(TAU-2*HALB)*(e+wog*.3)}
        const D=V(fx*Math.sin(win),-Math.cos(win),fz*Math.sin(win)),N=quer(quer_,D);this.setz('Seite',i*SEITEN+j,x,y,zz,quer_.scale(1+.10*blitz),D.scale(1+.10*blitz*(a>=1)),N.scale(a<1?1+2.2*Math.sin(PI*f):2.9+2.1*Math.sin(z*1.7-j*.9+i*2)*(.55+.45*pracht)+1.6*Math.sin(PI*f)*(m<M)),s)}   // a page is thin: it bows under its own weight and lags behind the turn
      for(let j=0;j<7;j++){const e=(j-3)/3,g=(.055+.040*(1-e*e)+(Math.abs(e)===1?.045:0))*s;this.setz('Ruecken',i*7+j,x+quer_.x*e*.40*s,y,zz+quer_.z*e*.40*s,quer_.scale(g*1.9),UP.scale(g),V(fx,0,fz).scale(g),1)}
      for(let j=0;j<6;j++){const e=j<3?-1:1,a=(j%3-1)*1.15+th*0,g=.050*s,v=V(quer_.x*e*.36+fx*Math.sin(a)*.0,0,0);this.setz('Auge',i*6+j,x+(quer_.x*e*.50+fx*Math.sin(a)*.085)*s,y+.075*Math.cos(a)*s,zz+(quer_.z*e*.50+fz*Math.sin(a)*.085)*s,quer_,UP,V(fx,0,fz),g)}
      this.glanz[i*4]=blitz;this.glanz[i*4+1]=laden;this.merke(i,x,y,zz,th,hh)}
    // the light of the charge sits in the spine; one glowing pearl for each of them
    for(let i=0;i<this.n;i++){const s=this.list[i].a.scale,[x,y,zz]=this.list[i].a.lokal,k=this.glanz[i*4+1]*.5+this.glanz[i*4]*1.3,g=.02+.085*k;for(let j=0;j<5;j++){const o=(i*7+j+1)*16,b=this.teile.Ruecken.b,q=(i*5+j)*16,c=this.teile.Ladung.b;c.set(b.subarray(o,o+16),q);for(let n=0;n<12;n++)if(n%4<3)c[q+n]*=1.02+.5*k}}
    this.teile.Ladung.m.thinInstanceBufferUpdated('matrix');const m=Math.max(...this.list.map((_,i)=>this.glanz[i*4+1]*.35+this.glanz[i*4]*2.4));this.teile.Ladung.m.setEnabled(m>.02);this.teile.Ladung.m.material.emissiveColor.set(1.5*m,.75*m,2.6*m);this.fertig()}
}

// ---------------------------------------------------------------- the riders of the fire arches: twelve plates around a drop of fire.  They wait at the vent, ride the metal over the arch with their plates spread, fall out glowing, close and roll home while they cool
const GOLD=(1+Math.sqrt(5))/2,ECKEN=[];for(const a of[-1,1])for(const b of[-1,1]){for(const c of[-1,1])ECKEN.push(V(a,b,c));ECKEN.push(V(0,a/GOLD,b*GOLD),V(a/GOLD,b*GOLD,0),V(a*GOLD,0,b/GOLD))}
const PLATTEN=[];for(const a of[-1,1])for(const b of[-1,1])for(const n of[V(0,a,b*GOLD),V(a,b*GOLD,0),V(b*GOLD,0,a)]){n.normalize();const e=ECKEN.slice().sort((p,q)=>Vector3.Dot(q,n)-Vector3.Dot(p,n))[0],x=e.subtract(n.scale(Vector3.Dot(e,n))).normalize();PLATTEN.push([n,x])}
class Bogenreiter extends Schar2{
  constructor(l,H,n){super(l,H,'bogenreiter',{Kern:n,Platte:12*n});this.n=n;this.wesen(n,i=>.85+.75*this.r(30+i)**2);const G=l.welt.glut,o=this.ort,V0=o.c
    this.b=G.list.filter(b=>!b.art&&b.H>5&&b.H<34).sort((a,b)=>Vector3.Dot(b.mitte.normalizeToNew(),V0)-Vector3.Dot(a.mitte.normalizeToNew(),V0))[0];const b=this.b;this.P=b.P.map(p=>{const[x,z]=o.local(p.normalizeToNew());return V(x,p.length()-o.R,z)});this.tau=b.L/b.v
    this.S=[0];for(let j=1;j<this.P.length;j++)this.S.push(this.S[j-1]+Vector3.Distance(this.P[j],this.P[j-1]))}
  auftritt(t){const T=this.b.T,z=(1.6+.5*this.r(70)-1.5)/T-this.b.ph;return(z+Math.ceil(t/T-z))*T}   // the next time the first one leaves
  bogen(f){const s=clamp(f)*this.S.at(-1);let j=0;while(j<this.S.length-2&&this.S[j+1]<s)j++;const g=(s-this.S[j])/(this.S[j+1]-this.S[j]);return[Vector3.Lerp(this.P[j],this.P[j+1],g),this.P[j+1].subtract(this.P[j]).normalize()]}
  update(t){
    this.zeit(t);const cam=this.schau(t),w=this.fest,b=this.b,o=this.ort,z=(((t/b.T+b.ph)%1)+1)%1*b.T,A=this.P[0],E=this.P.at(-1),D=E.subtract(A);D.y=0;const span=D.length();D.scaleInPlace(1/span);const Q=V(D.z,0,-D.x),heim=b.T-this.tau-2.6
    for(let i=0;i<this.n;i++){
      const s=this.list[i].a.scale,R=.315*s,ab=1.6+i*(b.T*.42/this.n)+.5*this.r(70+i),an=ab+this.tau,seite=(i&1?1:-1)*(1.4+.9*this.r(80+i))*(1+b.r),reihe=4.2*b.r+1.0+.95*(i>>1);let u=z-an,p,heiss,offen,achse=Q,dreh;if(z<ab)u=z+b.T-an
      const wurf=E.add(D.scale(3.4*b.r+1.4)).add(Q.scale(seite*1.1)),warte=A.subtract(D.scale(reihe)).add(Q.scale(seite*.45));warte.y=o.height(warte.x,warte.z)+R*.97
      const flug=f=>{const[q,d]=this.bogen(f),n=quer(d,quer(UP,d)).normalize();return q.add(Q.scale(Math.sin(z*5+i)*.25*b.r)).add(n.scale(b.r*1.1+.05*Math.sin(z*17+i)))}
      if(z>=ab&&z<an){const f=(z-ab)/this.tau;p=flug(f);heiss=smooth(f,.04,.35);offen=heiss*(1-.5*smooth(f,.9,1));dreh=z*7+i}
      else{const g=clamp((u-3.0)/Math.max(6,heim-3.0)),B=[wurf,wurf.add(Q.scale(seite*1.7)).subtract(D.scale(span*.2)),warte.add(Q.scale(seite*2.0)).add(D.scale(span*.25)),warte],bz=q=>B[0].scale((1-q)**3).add(B[1].scale(3*q*(1-q)**2)).add(B[2].scale(3*q*q*(1-q))).add(B[3].scale(q**3)),fall=.95
        if(u<fall){const f=u/fall;p=Vector3.Lerp(E.add(V(0,b.r,0)),wurf,f);p.y=mix(E.y+b.r,o.height(wurf.x,wurf.z)+R,f)+1.7*Math.sin(PI*f)*(1-f*.3);offen=.5+.3*Math.sin(PI*f);dreh=f*4}
        else{const e=.35*g+.65*smooth(g),h=u-fall,hupf=.55*Math.exp(-h*2.2)*Math.abs(Math.sin(h*5.2));p=bz(e);const v=bz(Math.min(1,e+.02)).subtract(bz(Math.max(0,e-.02)));if(v.lengthSquared()>1e-6)achse=quer(UP,v.normalize()).normalize();p.y=o.height(p.x,p.z)+R*.97+hupf;dreh=4+e*span*1.18/R;offen=.55*Math.exp(-h*1.3)*(1+.8*Math.sin(h*9))+(g>=1?.10*(.5+.5*Math.sin(z*1.5+i)):0)
          const ein=1.4+z-ab;if(z<ab&&ein>0){const q=ein/1.4;p=Vector3.Lerp(p,flug(0),smooth(q));p.y=Math.max(p.y+1.6*Math.sin(PI*q),o.height(p.x,p.z)+R*.9-1.2*smooth(q,.8,1));dreh+=6*q*q}       // a hop into the mouth of the vent
          if(cam&&g>=1){const q=1-smooth(Math.hypot(cam[0]-p.x,cam[2]-p.z),2,5);offen=Math.max(offen,this.folge('auf'+i,q,.4,1.2)*.5)}}
        heiss=u<fall?1:Math.exp(-(u-fall)/7)}
      p.y=Math.max(p.y,o.height(p.x,p.z)+R*.9-.6)                 // the mouths of the vents lie lower than the ground round them
      if(w>0){p=p.add(UP.scale(w*(1.0+.25*Math.sin(this.s*6+i))));offen=Math.max(offen,w*1.3);dreh+=w*this.s*3}
      const c=Math.cos(dreh),si=Math.sin(dreh),rot=v=>v.scale(c).add(quer(achse,v).scale(si)).add(achse.scale(Vector3.Dot(achse,v)*(1-c))),k=mix(.96,1.10,heiss)*(1+.05*offen*Math.sin(z*11+i))
      this.setz('Kern',i,p.x,p.y,p.z,rot(V(1,0,0)),rot(UP),rot(V(0,0,1)),s*k)
      PLATTEN.forEach(([n0,x0],j)=>{const n=rot(n0),x=rot(x0),v=(.022*heiss+offen*(.24+.07*Math.sin(z*3+j*1.9)))*s,kip=offen*.5*Math.sin(z*2.3+j*2.7),x1=x.scale(Math.cos(kip)).add(n.scale(Math.sin(kip))),n1=n.scale(Math.cos(kip)).subtract(x.scale(Math.sin(kip)));this.setz('Platte',i*12+j,p.x+n.x*v,p.y+n.y*v,p.z+n.z*v,x1,n1,quer(x1,n1),s)})   // the outward side of a plate is its up
      this.merke(i,p.x,p.y,p.z,Math.atan2(D.x,D.z))}
    this.fertig()}
}

export const NEUE={nordling:(l,H)=>new Nordling(l,H,Math.min(5,H.h.n)),kreisel:(l,H)=>new Kreisel(l,H,Math.min(6,H.h.n)),tiefenreif:(l,H)=>new Tiefenreif(l,H),ringauge:(l,H)=>new Ringauge(l,H,Math.min(3,H.h.n)),angler:(l,H)=>new Angler(l,H,Math.min(4,H.h.n)),
  sandschreiber:(l,H)=>new Sandschreiber(l,H),blaetterer:(l,H)=>new Blaetterer(l,H,Math.min(4,H.h.n)),bogenreiter:(l,H)=>new Bogenreiter(l,H,Math.min(7,H.h.n))}
