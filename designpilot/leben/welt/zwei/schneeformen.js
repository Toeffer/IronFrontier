// Snow with thickness.  Collars around stones come from schnee.py and are laid on the ground point by point.  Everything else is a skin over the ground close by, four times as fine as it:
// it ends in a rounded rim exactly where the shader lets the snow end (the same noise), and it fills the foot of a wall and every fold.  Both have the material of the ground, so there is no seam.
import {Vector3,Mesh,VertexData,VertexBuffer,LoadAssetContainerAsync} from '@babylonjs/core'
import {clamp,smooth,hash} from '../kugel.js'
import {vn3,schneerest} from '../rasen.js'
const sanft=(a,b,k=.35)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k/4}   // the lower of two, without an edge where they meet
const WEIT=78,D=new Vector3(),SCHNEE=10,FELS=9
const KACHEL=20,FELD=32,ST=KACHEL/FELD,RAND=11,B=FELD+2*RAND+1,FEIN=4,SAUM=24,A=FELD*FEIN+1+2*SAUM,HAUTWEIT=46   // a tile of the skin is a finest patch of the ground (gelaende.js), each of its squares cut in four by four

export class Schneeformen{
  constructor(gel){this.g=gel;this.e=gel.e;this.zellen=new Map();this.offen=[];this.haeute=new Map()}
  async load(){const lade=async n=>{const b=await LoadAssetContainerAsync(`/modelle/${n}.glb`,this.g.s),m=b.meshes.find(m=>m.getTotalVertices()),q={P:m.getVerticesData('position'),R:m.getVerticesData('uv'),I:m.getIndices()};b.dispose();return q}
    this.form=await Promise.all([0,1,2].map(i=>lade('schnee_stein'+i)))
    this.fels={};await Promise.all(Object.keys(this.g.dinge.vor).filter(n=>/^(fels|findling)/.test(n)).map(async n=>{const b=await LoadAssetContainerAsync(`/modelle/${n}.glb`,this.g.s),P=[];for(const m of b.meshes)if(m.getTotalVertices()){m.setParent(null);m.bakeCurrentTransformIntoVertices();const q=m.getVerticesData('position'),k=Math.max(1,Math.floor(q.length/3/4000));for(let i=0;i<q.length;i+=3*k)P.push(q[i],q[i+1],q[i+2])}b.dispose();this.fels[n]=P}))
    const C=this.e.p.cells,z=(this.e.N-1)/C;this.mitten=[];for(let c=0;c<6*C*C;c++)this.mitten.push(this.e.dir(Math.floor(c/C/C),(c%C+.5)*z,(Math.floor(c/C)%C+.5)*z,new Vector3()))}
  // the collars of one cell: [x, y, direction, size, height, kind of stone, matrix, tail].  Some stones have a flat one, some a long tail in the lee
  liste(c){const e=this.e,C=e.p.cells,f=Math.floor(c/C/C),L=[]
    // the great blocks of the walls: a low drift about a metre wide, wherever they stand in snow
    for(const n in this.fels)if(/^fels_(bank|kuppe|pfeiler)/.test(n)&&this.g.dinge.vor[n].n[c+1]>this.g.dinge.vor[n].n[c]){const z=this.g.dinge.zelle(n,c);for(let i=0;i<z.n;i++){const M=z.mats.subarray(i*16,i*16+16),g=Math.hypot(M[0],M[1],M[2]);if(z.tint[i*4+3]>.4||g<.1)continue;const p=e.chart(D.set(M[12],M[13],M[14]).normalize(),{});if(p.f!==f)continue;const h=hash(p.x*53|0,p.y*61|0),k=hash(p.y*47|0,p.x*59|0)
      L.push([p.x,p.y,this.lee(D,f,p.x,p.y),clamp(1.3*g,.6,2),.9+.8*k,n,M,.3+.9*h,true])}}
    for(const[x,y,q,s,n,M]of this.g.dinge.kalteSteine(c)){const p=e.chart(D.set(x,y,q).normalize(),{});if(p.f!==f)continue;const h=hash(p.x*53|0,p.y*61|0),k=hash(p.y*47|0,p.x*59|0);const rund=n.endsWith('findling')||n==='fels_schutt';
      L.push([p.x,p.y,this.lee(D,f,p.x,p.y),s,(rund?1.35+.8*k:h<.5?.45:.7+.6*k)/(1+.35*Math.max(0,s-.8)),n,M,h<.5?.2:1.8*k])}
    return L}
  // how far the stone reaches in 48 directions, where it comes out of the ground
  umriss(f,cx,cy,s,P,M,boden){const e=this.e,F=new Float32Array(48),q={};let raus=0;for(let i=0;i<P.length;i+=3){const a=P[i],b=P[i+1],c=P[i+2];D.set(a*M[0]+b*M[4]+c*M[8]+M[12],a*M[1]+b*M[5]+c*M[9]+M[13],a*M[2]+b*M[6]+c*M[10]+M[14]);const r=D.length();e.chart(D.scaleInPlace(1/r),q);if(q.f!==f)continue;const h=r-e.R-boden(q.x,q.y);raus=Math.max(raus,h);if(h<-.12*s||h>.22*s)continue;const x=q.x-cx,y=q.y-cy,k=Math.floor((Math.atan2(y,x)/6.2832+1)*48)%48;F[k]=Math.max(F[k],Math.hypot(x,y))}
    if(raus<.22*s)return null   // it lies under the snow altogether
    const mittel=F.reduce((a,b)=>a+b,0)/Math.max(1,F.filter(x=>x>0).length)||s;let G=F.map(x=>x||mittel);for(let t=0;t<14;t++)G=G.map((x,i)=>Math.max(x*.98,(G[(i+47)%48]+2*x+G[(i+1)%48])/4));G.aussen=G;for(let t=0;t<30;t++)G.aussen=G.aussen.map((x,i)=>(G.aussen[(i+47)%48]+2*x+G.aussen[(i+1)%48])/4);G.raus=raus;return G}
  // the side away from the wind, as in gelaende.js haufenHoehe
  lee(d,f,x,y){const a=[-.52*d.y-.8*d.z,.3*d.z+.52*d.x,.8*d.x-.3*d.y],p=this.e.dir(f,x,y,new Vector3()),u=this.e.dir(f,x+1,y,new Vector3()).subtractInPlace(p),v=this.e.dir(f,x,y+1,new Vector3()).subtractInPlace(p);return Math.atan2(a[0]*v.x+a[1]*v.y+a[2]*v.z,a[0]*u.x+a[1]*u.y+a[2]*u.z)}
  // how well snow lies at a place: 1 on flat snow, 0 on bare ground and on a wall
  liegt(f,x,y){const e=this.e,N=e.N-1;x=clamp(x,1,N-1);y=clamp(y,1,N-1);const g=e.ground(e.dir(f,x,y,new Vector3())),s=(g[0]===SCHNEE?1-g[2]:0)+(g[1]===SCHNEE?g[2]:0),n=Math.hypot(e.raw(f,x+1,y)-e.raw(f,x-1,y),e.raw(f,x,y+1)-e.raw(f,x,y-1))/2;return smooth(s,.35,.8)*(1-smooth(n,.75,1.2))}
  bau(c){const e=this.e,C=e.p.cells,f=Math.floor(c/C/C),N=e.N-1,R=e.R,L=this.liste(c);if(!L.length)return null
    const z=N/C,steine=[];for(let j=-1;j<2;j++)for(let i=-1;i<2;i++){const x=c%C+i,y=Math.floor(c/C)%C+j;if(x>=0&&y>=0&&x<C&&y<C)steine.push(...this.g.dinge.kalteSteine(f*C*C+y*C+x))}
    const boden=(x,y)=>{x=clamp(x,0,N);y=clamp(y,0,N);const h=e.raw(f,x,y);return h+this.g.haufen1(steine,f,x,y,e.dir(f,x,y,D),R+h)}
    const P=[],K=[],I=[],G=[],Z=[],KO=[],GR=[];for(const[cx,cy,a,s,hoch,art,M,schweif,gross]of L){if(e.raw(f,cx,cy)<2.8)continue   // where the surf eats the snow (shader.js) a collar would be a crater of pebbles
        const F=this.umriss(f,cx,cy,s,this.fels[art],M,boden);if(!F)continue;const q=this.form[Math.floor(hash(cx*97|0,cy*89|0)*3)];q.hoch??=q.P.reduce((a,y,i)=>i%3===1?Math.max(a,y):a,0);const top=q.hoch*s*hoch;if(F.raus<1.3*top)continue   // no heap over a stone that does not show: it looked like a cloth over some thing
        F.frei=smooth(F.raus-top,0,.35*s);const o=P.length/3,ca=Math.cos(a),sa=Math.sin(a),n=q.P.length/3,h0=boden(cx,cy),lag=[],dick=[],HH=[]   // a block stands half in its wall: only where snow can lie there is a drift, triangle by triangle
        for(let i=0;i<n;i++){let x=q.P[i*3]*s,y=-q.P[i*3+2]*s;const wo=(x,y)=>[cx+ca*y-sa*x,cy+sa*y+ca*x],l=Math.hypot(x,y),lee=y/(l||1);{const w=wo(x,y),t=(Math.atan2(w[1]-cy,w[0]-cx)/6.2832+1)*48%48,i=t|0,r=F[i]+(F[(i+1)%48]-F[i])*(t-i),z=(F.aussen[i]+(F.aussen[(i+1)%48]-F.aussen[i])*(t-i)-r)*smooth(l,.98*s,1.45*s),m=(art.endsWith('findling')?.84:.82)*(l<.98*s?l/(.98*s)*r:r+z+(l-.98*s)*(lee>0?1+schweif*lee*lee:1-.45*lee*lee))/(l||1);KO.push(smooth(l*m-r,.04+.13*s,-.02)*smooth(q.R[i*2],.38,.95)*F.frei*(gross?0:1));x*=m;y*=m}   // the collar begins where this very stone ends
          const[gx,gy]=wo(x,y),b=gross?boden(gx,gy):sanft(boden(gx,gy),h0+.55*Math.hypot(x,y))
          const p1=q.P[i*3+1],li=gross?(this.liegt(f,gx,gy)+this.liegt(f,gx+1.4,gy)+this.liegt(f,gx-1.4,gy)+this.liegt(f,gx,gy+1.4)+this.liegt(f,gx,gy-1.4))/5:1,lg=gross?smooth(li,.5,1):1;lag.push(li);const h=b-.7*(1-smooth(li,.25,.8))+(dick[i]=p1*(p1>0?smooth(q.R[i*2],0,.9)*lg:1)*s*hoch)-.05*(1-smooth(q.R[i*2],0,.45)),r=R+h;HH.push(h);e.dir(f,clamp(gx,0,N),clamp(gy,0,N),D);P.push(D.x*r,D.y*r,D.z*r);K.push(gx,gy);Z.push(q.R[i*2]);GR.push(gross?.25:1)}
        // where it would span a hollow of the ground like a board there is none at all
        let brett=false;if(gross)for(let i=0;i<q.I.length&&!brett;i+=3){const t=[q.I[i],q.I[i+1],q.I[i+2]];if(Math.max(...t.map(a=>lag[a]))<=.05)continue;const m=g=>t.reduce((x,a)=>x+g(a),0)/3;brett=m(a=>HH[a])-boden(m(a=>K[(o+a)*2]),m(a=>K[(o+a)*2+1]))>Math.max(0,...t.map(a=>dick[a]))+.10}
        if(!brett)for(let i=0;i<q.I.length;i+=3)if(Math.max(lag[q.I[i]],lag[q.I[i+1]],lag[q.I[i+2]])>.05)I.push(o+q.I[i],o+q.I[i+1],o+q.I[i+2])}
    if(!I.length)return null;const O=new Float32Array(P.length);VertexData.ComputeNormals(P,I,O)
    for(let i=0;i<K.length/2;i++){e.dir(f,clamp(K[i*2],0,N),clamp(K[i*2+1],0,N),D);const p=i*3;if(O[p]*D.x+O[p+1]*D.y+O[p+2]*D.z<0)for(let t=0;t<3;t++)O[p+t]*=-1
      if(Z[i]<1||GR[i]<1){const x=K[i*2],y=K[i*2+1],m=.6,q=(x,y,v)=>{const h=boden(x,y);return e.dir(f,clamp(x,0,N),clamp(y,0,N),v).scaleInPlace(R+h)},n=Vector3.Cross(q(x+m,y,new Vector3()).subtractInPlace(q(x-m,y,new Vector3())),q(x,y+m,new Vector3()).subtractInPlace(q(x,y-m,new Vector3()))).normalize(),u=D.copyFrom(e.dir(f,clamp(x,0,N),clamp(y,0,N),D)),w=Vector3.Dot(n,u)<0?-1:1;let l=0;const v=[n.x,n.y,n.z].map((g,t)=>{const z=smooth(Z[i],.35,1)*GR[i],s=g*w*(1-z)+O[p+t]*z;l+=s*s;return s});l=1/Math.sqrt(l);for(let t=0;t<3;t++)O[p+t]=v[t]*l}}   // at its rim it has the light of the ground, and a wide one nearly everywhere: its long triangles would show
    // the loader gives the triangles of a right-handed file: all are turned the way this scene draws them
    this.drehe(P,O,I)
    const M=e.M,b=e.b[f],w=new Uint8Array(K.length*8);for(let i=0;i<K.length/2;i++){const o=(clamp(Math.round(K[i*2+1]/2),0,M-1)*M+clamp(Math.round(K[i*2]/2),0,M-1))*4,x=clamp(K[i*2],0,N),y=clamp(K[i*2+1],0,N),s=Math.round(255*Math.max(smooth(Z[i],.25,1),smooth(boden(x,y)-e.raw(f,x,y),.01,.16)));w[i*16+(b[o]>>4)]=255-s;w[i*16+SCHNEE]=(b[o]>>4)===SCHNEE?255:s}   // on ice or stone its rim frays like that of all other snow, but not where a mound lies below it
    return this.netz(P,O,I,K,w,null,KO)}
  drehe(P,O,I){
    for(let i=0;i<I.length;i+=3){const[a,b,c]=[I[i]*3,I[i+1]*3,I[i+2]*3],ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],vx=P[c]-P[a],vy=P[c+1]-P[a+1],vz=P[c+2]-P[a+2];if((uy*vz-uz*vy)*O[a]+(uz*vx-ux*vz)*O[a+1]+(ux*vy-uy*vx)*O[a+2]>0){const t=I[i+1];I[i+1]=I[i+2];I[i+2]=t}}}
  netz(P,O,I,K,art,klebt,kontakt){const n=P.length/3,w=art??new Uint8Array(n*16),st=new Uint8Array(n*4),eng=this.g.s.getEngine(),m=new Mesh('Schneeform',this.g.s),v=new VertexData();if(!art)for(let i=0;i<n;i++)w[i*16+SCHNEE]=255
    if(klebt)for(let i=0;i<klebt.length;i++)st[i*4+2]=127*klebt[i];if(kontakt)for(let i=0;i<kontakt.length;i++)st[i*4+2]=128+127*kontakt[i]   // one channel for both, a second one costs a millisecond   // snow that sticks to a wall does not slide off
    v.positions=P;v.normals=O;v.indices=I;v.applyToMesh(m);for(let i=0;i<4;i++)m.setVerticesBuffer(new VertexBuffer(eng,w,'w'+i,{updatable:false,stride:16,offset:i*4,size:4,type:VertexBuffer.UNSIGNED_BYTE,normalized:true,useBytes:true}))
    m.setVerticesBuffer(new VertexBuffer(eng,st,'stein',{updatable:false,stride:4,offset:0,size:4,type:VertexBuffer.UNSIGNED_BYTE,normalized:true,useBytes:true}));m.setVerticesBuffer(new VertexBuffer(eng,new Float32Array(K),'karte',{updatable:false,size:2}))
    m.material=this.g.boden;m.receiveShadows=true;m.isPickable=false;m.freezeWorldMatrix();return m}
  // the skin of one tile, or null where no snow ends and nothing is to be filled
  haut(f,ki,kj){const e=this.e,g=this.g,N=e.N-1,R=e.R,x0=ki*KACHEL,y0=kj*KACHEL,M=e.M,b=e.b[f],firn=e.p.biome.indexOf('firn'),hoch=e.p.biome.indexOf('hochland')
    {let da=false;for(let j=0;j<=10&&!da;j++)for(let i=0;i<=10;i++){const o=(Math.min(M-1,y0/2+j)*M+Math.min(M-1,x0/2+i))*4;if((b[o]>>4===SCHNEE||(b[o]&15)===SCHNEE&&b[o+1]>20)&&(b[o+2]===firn||b[o+2]===hoch)){da=true;break}}if(!da)return null}
    const steine=g.haufen(g.knot(f,7,ki,kj)),H=new Float32Array(B*B),S=new Float32Array(B*B),F=new Float32Array(B*B),Q0=new Float32Array(B*B)
    for(let j=0;j<B;j++)for(let i=0;i<B;i++){const o=j*B+i,x=clamp(x0+(i-RAND)*ST,0,N),y=clamp(y0+(j-RAND)*ST,0,N),h=e.raw(f,x,y),q=g.haufen1(steine,f,x,y,e.dir(f,x,y,D),R+h);H[o]=h+q;Q0[o]=q
      const mx=Math.min(x/2,M-1.001),my=Math.min(y/2,M-1.001),p=mx|0,r=my|0,u=mx-p,v=my-r;for(let t=0;t<4;t++){const z=((r+(t>>1))*M+p+(t&1))*4,w=(t&1?u:1-u)*(t>>1?v:1-v),k=b[z+1]/255;if(b[z]>>4===SCHNEE)S[o]+=w*(1-k);if((b[z]&15)===SCHNEE)S[o]+=w*k;if(b[z]>>4===FELS)F[o]+=w*(1-k);if((b[z]&15)===FELS)F[o]+=w*k}
      const s=smooth(q,.01,.16);S[o]+=(1-S[o])*s;F[o]*=1-s}
    const weich=(Q,n)=>{for(let t=0;t<n;t++)for(const d of[1,B]){const Z=Q.slice();for(let j=1;j<B-1;j++)for(let i=1;i<B-1;i++){const o=j*B+i;Z[o]=(Q[o-d]+2*Q[o]+Q[o+d])/4}Q=Z}return Q},W=weich(H,4),SW=weich(S,3)
    let Y=new Float32Array(A*A).fill(-1);let T=new Float32Array(A*A).fill(-1);const RR=new Float32Array(A*A),X=new Float32Array(A*A).fill(1e3),P=[],O=[],K=[],I=[],nr=new Int32Array(A*A).fill(-1),ganz=[],klebt=[];let da=false
    const wert=(Q,o,u,v)=>(Q[o]*(1-u)+Q[o+1]*u)*(1-v)+(Q[o+B]*(1-u)+Q[o+B+1]*u)*v
    for(let j=0;j<A;j++)for(let i=0;i<A;i++){const x=(i-SAUM)/FEIN,y=(j-SAUM)/FEIN,p=Math.floor(x),q=Math.floor(y),u=x-p,v=y-q,o=(q+RAND)*B+p+RAND,k=j*A+i,a=H[o],c=H[o+1],d=H[o+B],z=H[o+B+1]
      const h=X[k]=Math.abs(a-z)<Math.abs(c-d)?(u>v?a+(c-a)*u+(z-c)*v:a+(d-a)*v+(z-d)*u):(u+v<1?a+(c-a)*u+(d-a)*v:z+(d-z)*(1-u)+(c-z)*(1-v))   // the ground as it is drawn, with its folds
      const s=wert(S,o,u,v),sw=wert(SW,o,u,v);if(h-wert(Q0,o,u,v)<1.9)continue   // the surf again
     
      const w=wert(W,o,u,v),gx=(wert(W,o+1,u,v)-wert(W,o-1,u,v))/2/ST,gy=(wert(W,o+B,u,v)-wert(W,o-B,u,v))/2/ST,flach=1-smooth(Math.hypot(gx,gy),.55,.85);let t=-.06-1.6*(1-flach)   // where there is nothing it lies under the ground, the deeper the steeper, so that the line where it comes out is even
      if(s>.004&&s<.999){e.dir(f,clamp(x0+x*ST,0,N),clamp(y0+y*ST,0,N),D).scaleInPlace(R+h);const n=(q,a=0)=>vn3(D.x*q+a,D.y*q+a,D.z*q+a),r=s+.55*n(.8,61)+.34*n(1.7,4)+.16*n(3.1,9)+schneerest(D.x,D.y,D.z,s)-.08-.445+.30*smooth(s,.55,.90)
        t=Math.max(t,-.06-1.6*(1-flach)+((.10+.21*smooth(n(.45,30),.2,.8))*smooth(r,.435,.54)*flach+.05*smooth(r,.44,.54)*flach)*(1-smooth(s,.72,.97)));RR[k]=flach>.95?r:0}
      T[k]=t;Y[k]=w-.05+.5*(vn3((x0+x*ST)*.9,(y0+y*ST)*.9,7)*.7+vn3((x0+x*ST)*2.3,(y0+y*ST)*2.3,9)*.3-.5)*smooth(Math.hypot(gx,gy),.3,.7)-1.4*(1-smooth(sw,.45,.85))-1.3*smooth(Math.hypot(gx,gy)+.35*(vn3(x0+x*.5,y0+y*.5,3)-.5),.75,1.5)}
    const eben=(Q,N)=>{for(let n=0;n<N;n++)for(const d of[1,A]){const Z=Q.slice();for(let j=1;j<A-1;j++)for(let i=1;i<A-1;i++){const k=j*A+i;Z[k]=(Q[k-d]+2*Q[k]+Q[k+d])/4}Q=Z}return Q};Y=eben(Y,4);T=eben(T,2)   // an even line along the wall and at the rim
    for(let k=0;k<A*A;k++)T[k]=Math.max(T[k],Y[k]-X[k])
    // no tongue and no notch narrower than two feet: snow bridges the small folds of a wall
    {const C=T.map(t=>clamp(t,-.3,.3)),zug=(Q,f)=>{for(const d of[1,A]){const Z=Q.slice();for(let j=2;j<A-2;j++)for(let i=2;i<A-2;i++){const k=j*A+i;Z[k]=f(Q[k-2*d],Q[k-d],Q[k],Q[k+d],Q[k+2*d])}Q=Z}return Q},Z=eben(zug(zug(zug(zug(C,Math.max),Math.min),Math.min),Math.max),1);for(let k=0;k<A*A;k++)T[k]+=Z[k]-C[k]}
    for(let k=0;k<A*A;k++){if(T[k]>-.3&&T[k]<.3)T[k]+=.09*(vn3((x0+(k%A-SAUM)*ST/FEIN)*2.9,(y0+((k/A|0)-SAUM)*ST/FEIN)*2.9,5)-.5);if(T[k]>0)da=true}
    if(!da)return null
    const V=(i,j)=>{const k=j*A+i;if(nr[k]>=0)return nr[k];const n=nr[k]=P.length/3,x=x0+(i-SAUM)*ST/FEIN,y=y0+(j-SAUM)*ST/FEIN;e.dir(f,x,y,D);P.push(D.x*(R+X[k]+T[k]),D.y*(R+X[k]+T[k]),D.z*(R+X[k]+T[k]));K.push(x,y);const u=(i-SAUM)/FEIN,v=(j-SAUM)/FEIN,p=Math.floor(u),q=Math.floor(v),o=(q+RAND)*B+p+RAND;const voll=Math.max(smooth(Math.min(Y[k]-X[k],T[k]),-.01,.17),smooth(Q0[o],.01,.16),smooth(T[k],.05,.15));   // what is thicker than a finger is snow to its side as well: else bare ground is painted on the flank, like a burnt edge
      klebt.push(smooth(Y[k]-X[k],-.12,0));ganz.push(voll);return n}
    for(let j=SAUM;j<A-SAUM-1;j++)for(let i=SAUM;i<A-SAUM-1;i++){const k=j*A+i;if(T[k]>0||T[k+1]>0||T[k+A]>0||T[k+A+1]>0){const a=V(i,j),b=V(i+1,j),c=V(i,j+1),d=V(i+1,j+1),o=((j-SAUM>>2)+RAND)*B+(i-SAUM>>2)+RAND;if(Math.abs(H[o]-H[o+B+1])<Math.abs(H[o+1]-H[o+B]))I.push(a,c,d,a,d,b);else I.push(a,c,b,b,c,d)}}   // folded like the ground below, or its corners would come through the rim
    if(!I.length)return null   // only its margin had any
    // light: the ground is smooth between its corners, and what lies on it adds its own slope
    const st=ST/FEIN,u=new Vector3(),v=new Vector3(),N0=new Vector3(),EX=new Vector3(),EY=new Vector3();for(let k=0;k<A*A;k++)if(nr[k]>=0){const i=k%A,j=k/A|0,x=(i-SAUM)/FEIN,y=(j-SAUM)/FEIN,p=Math.floor(x),q=Math.floor(y),o=(q+RAND)*B+p+RAND,fu=x-p,fv=y-q
      const i0=i-1,i1=i+1,j0=j-1,j1=j+1,tt=q=>T[q],sx=(wert(H,o+1,fu,fv)-wert(H,o-1,fu,fv))/2/ST+(tt(j*A+i1)-tt(j*A+i0))/((i1-i0)*st),sy=(wert(H,o+B,fu,fv)-wert(H,o-B,fu,fv))/2/ST+(tt(j1*A+i)-tt(j0*A+i))/((j1-j0)*st)
      const gx=x0+x*ST,gy=y0+y*ST;e.dir(f,gx,gy,D);e.dir(f,clamp(gx+.5,0,N),gy,EX).subtractInPlace(e.dir(f,clamp(gx-.5,0,N),gy,u)).normalize();e.dir(f,gx,clamp(gy+.5,0,N),EY).subtractInPlace(e.dir(f,gx,clamp(gy-.5,0,N),v)).normalize()
      N0.copyFrom(D);N0.addInPlace(EX.scaleInPlace(-sx)).addInPlace(EY.scaleInPlace(-sy)).normalize();O[nr[k]*3]=N0.x;O[nr[k]*3+1]=N0.y;O[nr[k]*3+2]=N0.z}
    // crumbs that have broken off the rim
    for(let j=SAUM;j<A-SAUM-1;j++)for(let i=SAUM;i<A-SAUM-1;i++){const k=j*A+i,r=RR[k];if(r<.27||r>.47||T[k]>0)continue;const h=hash(x0+i*7.3,y0+j*3.1);if(h>.85*smooth(r,.25,.47)*smooth(vn3(x0+i*.21,y0+j*.21,1),.35,.6))continue
      const x=x0+(i-SAUM+hash(i,j)-.5)*st,y=y0+(j-SAUM+hash(j,i+9)-.5)*st,q=.008+.030*hash(k,x0+3)**3,n=P.length/3;e.dir(f,x,y,D);e.dir(f,x+.5,y,EX).subtractInPlace(D).normalize();e.dir(f,x,y+.5,EY).subtractInPlace(D).normalize();const o=R+X[k]
      for(let t=0;t<15;t++){const a=(t%7)*.8976+k,w=t===14?0:t<7?1:.72,z=t===14?.8:t<7?-.5:.5,s=q*w*(.75+.5*hash(k,t)),u=Math.cos(a)*s,v=Math.sin(a)*s;P.push(D.x*(o+z*q)+EX.x*u+EY.x*v,D.y*(o+z*q)+EX.y*u+EY.y*v,D.z*(o+z*q)+EX.z*u+EY.z*v);K.push(x+u,y+v);const m=t===14?0:t<7?1:.8,l=1/Math.hypot(m,1);O.push((D.x+(EX.x*Math.cos(a)+EY.x*Math.sin(a))*m)*l,(D.y+(EX.y*Math.cos(a)+EY.y*Math.sin(a))*m)*l,(D.z+(EX.z*Math.cos(a)+EY.z*Math.sin(a))*m)*l)}
      for(let t=0;t<7;t++){const b=(t+1)%7;I.push(n+t,n+7+t,n+b,n+b,n+7+t,n+7+b,n+7+t,n+14,n+7+b)}}
    this.drehe(P,P,I)
    // the kinds of ground below: at its rim the shader lets the snow fray out over them, only what fills a fold is snow altogether
    const art=new Uint8Array(P.length/3*16);for(let i=0;i<K.length/2;i++){const x=K[i*2],y=K[i*2+1],voll=i<ganz.length?ganz[i]:1,w=new Float32Array(16);if(voll<1){const mx=clamp(x/2,0,M-1.001),my=clamp(y/2,0,M-1.001),p=mx|0,r=my|0,u=mx-p,v=my-r;for(let t=0;t<4;t++){const z=((r+(t>>1))*M+p+(t&1))*4,a=(t&1?u:1-u)*(t>>1?v:1-v),k=b[z+1]/255;w[b[z]>>4]+=a*(1-k);w[b[z]&15]+=a*k}}
      for(let t=0;t<16;t++)art[i*16+t]=255*(w[t]*(1-voll)+(t===SCHNEE?voll:0))+.5}
    return this.netz(P,O,I,K,art,klebt)}
  waehle(cam){this.kacheln(cam);const R=this.e.R,u=cam.normalizeToNew(),hoch=cam.length()-R;this.offen=[];for(let c=0;c<this.mitten.length;c++){const a=Math.acos(clamp(Vector3.Dot(u,this.mitten[c]),-1,1))*R,nah=hoch<140&&a<WEIT+34,m=this.zellen.get(c);if(nah&&m===undefined)this.offen.push([a,c]);else m?.setEnabled(nah)}
    this.offen.sort((a,b)=>a[0]-b[0]);if(this.zellen.size>400)for(const[c,m]of this.zellen)if(!m||!m.isEnabled()){m?.dispose();this.zellen.delete(c)}}
  // the tiles of the skin around the eye
  kacheln(cam){const e=this.e,R=e.R,c=e.chart(cam.normalizeToNew(),{}),n=(e.N-1)/KACHEL,w=Math.ceil(HAUTWEIT/KACHEL),nah=new Set();this.hoffen=[];if(cam.length()-R<140)for(let j=-w;j<=w;j++)for(let i=-w;i<=w;i++){const x=Math.floor(c.x/KACHEL)+i,y=Math.floor(c.y/KACHEL)+j;if(x<0||y<0||x>=n||y>=n)continue   // shortcut: none beyond the edge of a face of the cube, better if one runs through snow that is visited
      const d=Math.hypot(Math.max(0,x*KACHEL-c.x,c.x-(x+1)*KACHEL),Math.max(0,y*KACHEL-c.y,c.y-(y+1)*KACHEL));if(d>HAUTWEIT)continue;const k=c.f*65536+y*256+x;nah.add(k);const m=this.haeute.get(k);if(m===undefined)this.hoffen.push([d,k]);else m?.setEnabled(true)}
    for(const[k,m]of this.haeute)if(!nah.has(k)){m?.setEnabled(false);if(this.haeute.size>150){m?.dispose();this.haeute.delete(k)}}this.hoffen.sort((a,b)=>a[0]-b[0])}
  arbeite(ms){const t=performance.now();while(this.hoffen?.length&&performance.now()-t<ms){const k=this.hoffen.shift()[1];if(!this.haeute.has(k))this.haeute.set(k,this.haut(k>>16,k&255,k>>8&255))}while(this.offen.length&&performance.now()-t<ms){const c=this.offen.shift()[1];if(!this.zellen.has(c))this.zellen.set(c,this.bau(c))}}
}
