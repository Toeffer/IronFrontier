// Ground and water of the sphere.  Patches of 32 x 32 squares split where the player comes near (finest square: half a metre).
import {Vector3,Mesh,VertexData,VertexBuffer,PBRMaterial,RawTexture,RawTexture2DArray,Texture,Engine,Constants,Color3} from '@babylonjs/core'
import {clamp,smooth,mix,TAU,MAG,LOCH} from './kugel.js'
import {Plugin,GROUND,SEA,STROM,BILDER,TRITTE,LAST,rauschbild} from './shader.js'
const Q=32,V=Q+1,TOP=7

async function stapel(scene,suffix){                           // pictures as one array texture
  const n=1024,all=new Uint8Array(n*n*4*BILDER.length),c=new OffscreenCanvas(n,n),g=c.getContext('2d',{willReadFrequently:true})
  const im=await Promise.all(BILDER.map(async b=>createImageBitmap(await(await fetch(`/quellen/${b}_${suffix}.jpg`)).blob())))
  im.forEach((b,i)=>{g.drawImage(b,0,0,n,n);all.set(g.getImageData(0,0,n,n).data,i*n*n*4)})
  const t=new RawTexture2DArray(all,n,n,BILDER.length,Constants.TEXTUREFORMAT_RGBA,scene,true,false,Texture.TRILINEAR_SAMPLINGMODE);t.anisotropicFilteringLevel=8;t.wrapU=t.wrapV=Texture.WRAP_ADDRESSMODE;return t
}
const INDEX=(()=>{                                             // patch plus a skirt that hides cracks between levels
  const I=[];for(let j=0;j<Q;j++)for(let i=0;i<Q;i++){const a=j*V+i;I.push(a,a+V,a+1,a+1,a+V,a+V+1)}
  const rim=[[],[],[],[]];for(let i=0;i<V;i++){rim[0].push(i);rim[1].push(i*V+Q);rim[2].push(Q*V+Q-i);rim[3].push((Q-i)*V)}
  rim.forEach((r,s)=>{for(let i=0;i<Q;i++){const a=r[i],b=r[i+1],c=V*V+s*V+i;I.push(a,b,c,b,c+1,c)}})
  return{land:new Uint16Array(I),rim:rim.flat(),see:[1,2].map(F=>{const q=Q*F,v=q+1,I=[];for(let j=0;j<q;j++)for(let i=0;i<q;i++){const a=j*v+i;I.push(a,a+v,a+1,a+1,a+v,a+v+1)}return new Uint16Array(I)})}})()
const G=new Float32Array((V+2)*(V+2)*3),HH=new Float32Array((V+2)*(V+2)),W=new Float32Array(16),D=new Vector3()

// every square is folded along the diagonal that is more nearly level: a cliff that runs aslant would be a saw otherwise
function gefaltet(X){const I=INDEX.land.slice();for(let j=0,k=0;j<Q;j++)for(let i=0;i<Q;i++,k+=6){const o=(j+1)*X+i+1;if(Math.abs(HH[o]-HH[o+X+1])<Math.abs(HH[o+1]-HH[o+X])){const a=j*V+i;I[k]=a;I[k+1]=a+V;I[k+2]=a+V+1;I[k+3]=a;I[k+4]=a+V+1;I[k+5]=a+1}}return I}

// The mouth of the shaft: squares inside it go, those on its edge are drawn out to the circle.  (A discard in the shader would do too, but it costs 2 to 5 ms everywhere, because all ground loses the early depth test.)
function gelocht(I,P){
  const r=LOCH.r+1,quer=k=>{const h=P[k*3]*MAG.x+P[k*3+1]*MAG.y+P[k*3+2]*MAG.z;return[h,Math.sqrt(Math.max(0,P[k*3]**2+P[k*3+1]**2+P[k*3+2]**2-h*h))]},drin=k=>{const[h,q]=quer(k);return h>0&&q<r},J=[],rand=new Set()
  for(let i=0;i<I.length;i+=3){const t=[I[i],I[i+1],I[i+2]],n=t.filter(drin);if(n.length===3)continue;J.push(...t);n.forEach(k=>rand.add(k))}
  for(const k of rand){const[h,q]=quer(k),f=r/Math.max(q,.01);for(const[a,m]of[MAG.x,MAG.y,MAG.z].entries())P[k*3+a]=m*h+(P[k*3+a]-m*h)*f}
  return new Uint16Array(J)}

export class Gelaende{
  constructor(scene,erde,puls){this.s=scene;this.e=erde;this.puls=puls;this.knoten=new Map();this.zeit=[erde.R,0,0,0];this.auge=[0,0,0,0];this.feuer=[0,1,2,3].map(()=>[0,0,0,0]);this.seeArt=[1,.93,0,0];this.stromArt=[0,0,0,0];this.lavaArt=[1,0,0,0];this.seeGlut=[1,0,0,1];this.blitz=[0,0,0,0];this.hand=[0,0,0,0];this.hand2=[1,0,0,0];this.spurOrt=[0,0,0,0];this.spurX=[1,0,0,0];this.spurZ=[0,0,1,0];this.leer=new RawTexture(new Float32Array(4),1,1,Engine.TEXTUREFORMAT_RGBA,scene,false,false,Texture.NEAREST_SAMPLINGMODE,Engine.TEXTURETYPE_FLOAT);this.wurzeln=[0,1,2,3,4,5].map(f=>this.knot(f,0,0,0));this.schlange=[];this.stein=erde.p.biome.map(b=>STEIN[b]??STEIN.see);this.fein=2.3}
  async load(){
    const s=this.s,m=this.boden=new PBRMaterial('Boden',s);m.metallic=0;m.roughness=.93;m.specularIntensity=.6;m.backFaceCulling=true
    const[f,n]=await Promise.all([stapel(s,'d'),stapel(s,'n')]);this.bilder={tFarbe:f,tNormal:n,tSpur:this.leer,tRausch:rauschbild(s)};new Plugin(m,'Boden',{gBasis:this.zeit,gPuls:this.puls,gBlitz:this.blitz,gHand:this.hand,gHand2:this.hand2,gTritt0:TRITTE[0],gTritt1:TRITTE[1],gTritt2:TRITTE[2],gLast0:LAST[0],gLast1:LAST[1],gLast2:LAST[2],gLast3:LAST[3],sOrt:this.spurOrt,sAx:this.spurX,sAz:this.spurZ,gFeuer0:this.feuer[0],gFeuer1:this.feuer[1],gFeuer2:this.feuer[2],gFeuer3:this.feuer[3]},this.bilder,GROUND,['w0','w1','w2','w3','stein','karte'])
    this.wasser=this.nass('See',SEA,{mBasis:this.zeit,mEye:this.auge,mArt:this.seeArt,mPuls:this.puls},['tief']);this.wasser.forceDepthWrite=true   // otherwise a far ridge is drawn over a near one
    this.strom=this.nass('Strom',STROM,{sBasis:this.zeit,sArt:this.stromArt},['lauf','weg']);this.lava=this.nass('Lava',STROM,{sBasis:this.zeit,sArt:this.lavaArt},['lauf','weg']);this.glutsee=this.nass('Lava',STROM,{sBasis:this.zeit,sArt:this.seeGlut},['lauf','weg']);this.fluesse()
  }
  nass(name,code,u,a){const m=new PBRMaterial(name,this.s);m.metallic=0;m.roughness=.05;m.alpha=.98;m.transparencyMode=2;m.backFaceCulling=false;m.indexOfRefraction=name==='Lava'?1.33:2.1;m.useRadianceOverAlpha=false;m.useSpecularOverAlpha=true;new Plugin(m,name==='See'?'See':'Strom',u,{},code,a);return m}
  // Highest ground of every patch, for a horizon that is exact: a patch is hidden once the ball of the sea covers its highest point.
  gipfel(){const N=this.e.N-1,L=5,n=1<<L,s=N/n;this.hoechst=this.e.h.map(h=>{const a=new Float32Array(n*n);for(let j=0;j<n;j++)for(let i=0;i<n;i++){let m=0;for(let y=j*s;y<=(j+1)*s;y++)for(let x=i*s;x<=(i+1)*s;x++){const v=h[y*(N+1)+x];if(v>m)m=v}a[j*n+i]=m*this.e.p.hstep+this.e.p.hmin}
      const P=[];P[L]=a;for(let l=L-1;l>=0;l--){const k=1<<l,b=P[l]=new Float32Array(k*k),u=P[l+1];for(let j=0;j<k;j++)for(let i=0;i<k;i++)b[j*k+i]=Math.max(u[j*2*k*2+i*2],u[j*2*k*2+i*2+1],u[(j*2+1)*k*2+i*2],u[(j*2+1)*k*2+i*2+1])}return P})}
  sicht(n){return n.sicht??=Math.acos(this.e.R/(this.e.R+1+Math.max(0,this.hoechst[n.f][Math.min(5,n.l)][(n.j>>Math.max(0,n.l-5))*(1<<Math.min(5,n.l))+(n.i>>Math.max(0,n.l-5))])))}
  knot(f,l,i,j){const k=f+'/'+l+'/'+i+'/'+j;let n=this.knoten.get(k);if(n)return n;const size=(this.e.N-1)>>l,c=this.e.dir(f,(i+.5)*size,(j+.5)*size,new Vector3())
    n={f,l,i,j,size,c,h:l>2?this.e.height(c):0,rad:size*.78,land:null,see:null};this.knoten.set(k,n);return n}
  kinder(n){return n.kids??=[0,1,2,3].map(q=>this.knot(n.f,n.l+1,n.i*2+(q&1),n.j*2+(q>>1)))}
  bau(n){                                                      // geometry of one patch
    const{e:erde}=this,{f,size}=n,st=size/Q,x0=n.i*size,y0=n.j*size,N=erde.N,R=erde.R,P=new Float32Array((V*V+4*V)*3),O=new Float32Array(P.length),K=new Float32Array((V*V+4*V)*2),w=new Uint8Array((V*V+4*V)*16),s=new Uint8Array((V*V+4*V)*4),X=V+2
    let lo=1e9,hi=-1e9
    for(let j=-1;j<=V;j++)for(let i=-1;i<=V;i++){const gx=x0+i*st,gy=y0+j*st,o=(j+1)*X+i+1;erde.dir(f,gx,gy,D);let h=erde.raw(f,clamp(gx,0,N-1),clamp(gy,0,N-1));HH[o]=h;const r=R+h;G[o*3]=D.x*r;G[o*3+1]=D.y*r;G[o*3+2]=D.z*r}
    const M=erde.M,b=erde.b[f],art=this.stein,seen=Object.values(erde.p.seen)
    for(let j=0;j<V;j++)for(let i=0;i<V;i++){
      const o=(j+1)*X+i+1,k=j*V+i,a=(o+1)*3,c=(o-1)*3,d=(o+X)*3,g=(o-X)*3,ux=G[a]-G[c],uy=G[a+1]-G[c+1],uz=G[a+2]-G[c+2],vx=G[d]-G[g],vy=G[d+1]-G[g+1],vz=G[d+2]-G[g+2]
      let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;const l=1/Math.hypot(nx,ny,nz);O[k*3]=nx*l;O[k*3+1]=ny*l;O[k*3+2]=nz*l
      P[k*3]=G[o*3];P[k*3+1]=G[o*3+1];P[k*3+2]=G[o*3+2];const h=HH[o];if(h<lo)lo=h;if(h>hi)hi=h
      const gx=x0+i*st,gy=y0+j*st;K[k*2]=gx;K[k*2+1]=gy
      const mx=Math.min(gx/2,M-1.001),my=Math.min(gy/2,M-1.001),p=mx|0,q=my|0,fu=mx-p,fv=my-q;W.fill(0);let r=0,gr=0,bl=0,sd=0
      for(let t=0;t<4;t++){const z=((q+(t>>1))*M+p+(t&1))*4,g=(t&1?fu:1-fu)*(t>>1?fv:1-fv);if(g===0)continue;const y=b[z+1]/255;W[b[z]>>4]+=g*(1-y);W[b[z]&15]+=g*y;const c=art[b[z+2]];r+=c[0]*g;gr+=c[1]*g;bl+=c[2]*g;sd+=b[z+3]*g}
      for(let t=0;t<16;t++)w[k*16+t]=W[t]*255;s[k*4]=r*255;s[k*4+1]=gr*255;s[k*4+2]=bl*255;const tief=HH[o]<-2.2?mix(W[10]>.004?Math.min(sd,160):sd,Math.min(255,150/Math.max(.1,1-W[10])),smooth(W[10],.02,.30)):-1;   // hot where there is lava; at its rim never so high that the shader takes it for a dark stripe of the sea floor
     sd=sd/6-4;s[k*4+3]=tief>=0?tief:W[10]>.5?255*smooth(sd,11,1):255*smooth(sd,1.3,.1);for(const q of seen){const r=R+h;if((G[o*3]*q.d[0]+G[o*3+1]*q.d[1]+G[o*3+2]*q.d[2])/r>Math.cos(q.r*2.2/R))s[k*4+3]=Math.max(s[k*4+3],255*smooth(h-q.level,.75,.06))}}   // a lake wets its bank as a river does
    const drop=size*.03+.3;INDEX.rim.forEach((k,i)=>{const t=V*V+i,r=1-drop/R;for(let a=0;a<3;a++){P[t*3+a]=P[k*3+a]*r;O[t*3+a]=O[k*3+a]}K[t*2]=K[k*2];K[t*2+1]=K[k*2+1];w.copyWithin(t*16,k*16,k*16+16);s.copyWithin(t*4,k*4,k*4+4)})
    const eng=this.s.getEngine(),m=n.land=new Mesh('Boden',this.s),v=new VertexData();v.positions=P;v.normals=O;v.indices=n.l>TOP-3?gefaltet(X):INDEX.land;if(n.l>3&&Vector3.Distance(n.c,MAG)*R<n.rad+30)v.indices=gelocht(v.indices,P);v.applyToMesh(m)
    for(let i=0;i<4;i++)m.setVerticesBuffer(new VertexBuffer(eng,w,'w'+i,{updatable:false,stride:16,offset:i*4,size:4,type:VertexBuffer.UNSIGNED_BYTE,normalized:true,useBytes:true}))
    m.setVerticesBuffer(new VertexBuffer(eng,s,'stein',{updatable:false,stride:4,offset:0,size:4,type:VertexBuffer.UNSIGNED_BYTE,normalized:true,useBytes:true}));m.setVerticesBuffer(new VertexBuffer(eng,K,'karte',{updatable:false,size:2}))
    m.material=this.boden;m.receiveShadows=true;m.isPickable=false;m.freezeWorldMatrix();m.doNotSyncBoundingInfo=true;m.setEnabled(false)
    if(lo<.8){
      const F=n.l===TOP?2:1,A=Q*F+1,S=new Float32Array(A*A*3),Z=new Float32Array(A*A*2),U=new Float32Array(A*A*3);let any=false   // close by the sea is twice as fine as the ground, or its small spikes would be pyramids
      const bach=(this.bach??=Object.values(erde.p.fluss).flatMap(q=>q.p.slice(0,-2).map((d,i)=>[...d,q.level[i]<.6?((q.w[i]+1.6)/R)**2:0]).filter(d=>d[3]))).filter(d=>st<3&&Math.hypot(n.c.x-d[0],n.c.y-d[1],n.c.z-d[2])<(n.rad+8)/R)   // under a river at sea level the sea keeps out of the way
      for(let j=0;j<A;j++)for(let i=0;i<A;i++){const k=j*A+i,gx=x0+i*st/F,gy=y0+j*st/F,h=F>1?erde.raw(f,clamp(gx,0,N-1),clamp(gy,0,N-1)):HH[(j+1)*X+i+1];erde.dir(f,gx,gy,D);D.toArray(U,k*3);for(let a=0;a<3;a++)S[k*3+a]=U[k*3+a]*R;const q=(Math.round(clamp(gy/2,0,M-1))*M+Math.round(clamp(gx/2,0,M-1)))*4;const im=bach.some(d=>(U[k*3]-d[0])**2+(U[k*3+1]-d[1])**2+(U[k*3+2]-d[2])**2<d[3]);if(im)for(let a=0;a<3;a++)S[k*3+a]*=1-1.5/R;Z[k*2]=im?-1:-h;Z[k*2+1]=erde.p.biome[b[q+2]]==='moor'?.0:1;if(h<.6)any=true}
      if(any){const q=n.see=new Mesh('See',this.s),d=new VertexData();d.positions=S;d.normals=U;d.indices=INDEX.see[F-1];d.applyToMesh(q);q.setVerticesBuffer(new VertexBuffer(eng,Z,'tief',{updatable:false,size:2}));q.material=this.wasser;q.receiveShadows=true;q.isPickable=false;q.alphaIndex=20;q.freezeWorldMatrix();q.setEnabled(false)}
    }
    n.h=(lo+hi)/2;n.hoch=hi;n.tief=lo;n.zeit=performance.now()
  }
  // Chooses patches: detail falls with the distance, on sheer walls later, for there a coarse patch shows its square outline; nothing beyond the horizon.
  waehle(cam,blick,zoom=1){
    if(!this.hoechst)this.gipfel()
    const R=this.e.R,rc=cam.length(),u=cam.scale(1/rc),hor=Math.acos(clamp(R/rc,-1,1))+(rc<R+.5?.35:.004),show=this.show??=new Set(),next=new Set(),need=[]
    const go=n=>{
      const ang=Math.acos(clamp(Vector3.Dot(u,n.c),-1,1)),half=n.rad/R;if(ang-half>hor+this.sicht(n))return true;n.nass=ang-half<hor+.02
      const x=n.c.x*(R+n.h)-cam.x,y=n.c.y*(R+n.h)-cam.y,z=n.c.z*(R+n.h)-cam.z,dist=Math.max(0,Math.hypot(x,y,z)-n.rad)
      if(n.l<TOP&&(n.l<2||dist<n.size*this.fein*zoom)){
        const kids=this.kinder(n);let ok=true;for(const k of kids)if(!k.land){need.push([dist,k]);ok=false}
        if(ok||n.l<1){for(const k of kids)go(k);return true}
      }
      if(!n.land){need.push([dist-1e5,n]);return false}
      next.add(n);return true}
    for(const w of this.wurzeln)go(w)
    for(const n of show)if(!next.has(n)){n.land.setEnabled(false);n.see?.setEnabled(false)}
    for(const n of next){if(!show.has(n)){n.land.setEnabled(true);n.zeit=performance.now()}n.see?.setEnabled(n.nass)}
    this.show=next;need.sort((a,b)=>a[0]-b[0]);this.schlange=need;return need.length
  }
  arbeite(ms){const t=performance.now();let k=0;while(this.schlange.length&&performance.now()-t<ms){const n=this.schlange.shift()[1];if(!n.land){this.bau(n);k++}}
    if(k&&this.knoten.size>4000)for(const[,n]of this.knoten)if(n.land&&!this.show.has(n)&&performance.now()-n.zeit>20000){n.land.dispose();n.see?.dispose();n.land=n.see=null}
    return k}
  alles(cam,zoom){for(let i=0;i<14&&this.waehle(cam,null,zoom);i++)this.arbeite(1e5)}
  fluesse(){
    const erde=this.e,R=erde.R
    const band=(name,p0,l0,w0,hot)=>{                         // cross-sections that follow the bends, four for every point of the map; lava lies close on rough slopes and needs more
      const F=hot?12:4,p=[],level=[],w=[],P=[],N=[],T=[],L=[],I=[],A=hot?17:13,q0=i=>p0[clamp(i,0,p0.length-1)];for(let i=0;i<p0.length;i++)for(let k=0;k<(i<p0.length-1?F:1);k++){const f=k/F;p.push(Vector3.CatmullRom(q0(i-1),q0(i),q0(i+1),q0(i+2),f).normalize());level.push(l0[i]+((l0[i+1]??l0[i])-l0[i])*f);w.push(w0[i]+((w0[i+1]??w0[i])-w0[i])*f)}
      const n=p.length,bahn=new Float32Array(A);let s=0,alt=null
      for(let i=0;i<n;i++){
        const a=p[Math.max(0,i-1)],b=p[Math.min(n-1,i+1)],d=p[i],t=b.subtract(a),l=t.length();t.scaleInPlace(1/l);const q=Vector3.Cross(d,t).normalize(),i0=Math.max(0,i-F),i1=Math.min(n-1,i+F),fall=(level[i0]-level[i1])/(Vector3.Distance(p[i1],p[i0])*R),ds=i?Vector3.Distance(p[i],p[i-1])*R:0,kurve=alt?Vector3.Dot(q.subtract(alt),t)/Math.max(ds,.01):0;alt=q
        s+=ds;const no=d.add(t.scale(fall)).normalize()
        for(let k=0;k<A;k++){const r=k/(A-1)*2-1,x=r*(w[i]+(hot?1.2:2.2)),u=d.add(q.scale(x/R)).normalize(),mitte=1-Math.min(1,(x/(w[i]+.5))**2),y0=level[i]+(hot?.55*mitte-.12:0),y=hot?Math.min(y0,erde.height(u)+.30+1.5*mitte):y0,nk=hot?no.add(q.scale(1.1*x/(w[i]+.5)**2)).normalize():no;P.push(u.x*(R+y),u.y*(R+y),u.z*(R+y));N.push(nk.x,nk.y,nk.z)
          bahn[k]+=ds*(1+x*kurve)-(i?(bahn[k]-s+ds)*ds/22:0);T.push(x,bahn[k])   // every lane has its own length in a bend, or the pattern would be drawn out on the outside
          L.push(y-erde.height(u),(.7+2.6*Math.sqrt(Math.max(0,fall)))*(.35+.65*mitte)*(hot?.6:1),clamp(fall),w[i])}
        if(i)for(let k=0;k<A-1;k++){const o=(i-1)*A+k;I.push(o,o+1,o+A,o+1,o+A+1,o+A)}}
      const m=new Mesh(name,this.s),v=new VertexData();v.positions=P;v.normals=N;v.indices=I;v.applyToMesh(m);m.setVerticesBuffer(new VertexBuffer(this.s.getEngine(),new Float32Array(L),'lauf',{updatable:false,size:4}));m.setVerticesBuffer(new VertexBuffer(this.s.getEngine(),new Float32Array(T),'weg',{updatable:false,size:2}))
      m.material=hot?this.lava:this.strom;m.receiveShadows=!hot;m.isPickable=false;m.alphaIndex=22;m.freezeWorldMatrix();return m}
    for(const[k,f]of Object.entries(erde.p.fluss))band(k,f.p.map(a=>new Vector3(...a)),f.level,f.w,f.hot)
    const teich=(name,d,level,r,hot)=>{                         // lake: rings around the middle; the current circles slowly
      const c=new Vector3(...d),e=Vector3.Cross(new Vector3(0,1,0),c).normalize(),s=Vector3.Cross(e,c),P=[],N=[],T=[],L=[],I=[],A=160,B=56
      for(let j=0;j<=B;j++)for(let i=0;i<=A;i++){const a=i/A*TAU,q=r*j/B,x=Math.cos(a)*q,z=Math.sin(a)*q,u=c.add(e.scale(x/R)).add(s.scale(z/R)).normalize();P.push(u.x*(R+level),u.y*(R+level),u.z*(R+level));N.push(u.x,u.y,u.z);T.push(x*(hot?.35:.45),z*(hot?.35:.9));L.push(level-erde.height(u),hot?.35:.5,0,hot?r*.35:r*.45);if(j<B&&i<A){const o=j*(A+1)+i;I.push(o,o+A+1,o+1,o+1,o+A+1,o+A+2)}}
      const m=new Mesh(name,this.s),v=new VertexData();v.positions=P;v.normals=N;v.indices=I;v.applyToMesh(m);m.setVerticesBuffer(new VertexBuffer(this.s.getEngine(),new Float32Array(L),'lauf',{updatable:false,size:4}));m.setVerticesBuffer(new VertexBuffer(this.s.getEngine(),new Float32Array(T),'weg',{updatable:false,size:2}));m.material=hot?this.glutsee:this.strom;m.isPickable=false;m.alphaIndex=22;m.freezeWorldMatrix()}
    for(const[k,q]of Object.entries(erde.p.seen))teich(k,q.d,q.level,q.r*1.6,false)
    teich('Krater',erde.p.krater.d,erde.p.krater.level,erde.p.krater.r,true)
  }
}
import {hex} from './kugel.js'
export const STEIN=Object.fromEntries(Object.entries({grasland:'#4d454b',wald:'#48454f',gebirge:'#3f434f',wueste:'#30323c',himmel:'#554b54',moor:'#3f3843',glut:'#28262c',kristall:'#b5a4a0',steinwald:'#36343f',eis:'#918a78',kueste:'#4f484d',riff:'#5c4246',tief:'#322d38',see:'#443d46'}).map(([k,v])=>[k,hex(v)]))
