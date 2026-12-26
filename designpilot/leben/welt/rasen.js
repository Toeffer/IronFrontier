// What covers the ground instead of grass.  Everything obeys the field: the x-axis of a tuft lies along it, its y-axis leans with it.
// color = (light, place in the row of temper colours, how much of that colour it has taken: 0 is white frost, 1); uv2 = (how far the wind may move it, phase)
import {Mesh,VertexData,PBRMaterial,Color3,Vector3} from '@babylonjs/core'
import {MAG,TAU,hash} from './kugel.js'

const h31=(x,y,z)=>{let n=Math.imul(Math.imul(x,1597334673)^Math.imul(y,3812015801|0)^Math.imul(z,2798796415|0),1597334673);n^=n>>>15;return(n>>>0)/4294967295}   // the same numbers as h31 and vn3 in the shaders
export const vn3=(x,y,z)=>{const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z),s=t=>t*t*(3-2*t),u=s(x-i),v=s(y-j),w=s(z-k),m=(a,b,t)=>a+(b-a)*t;return m(m(m(h31(i,j,k),h31(i+1,j,k),u),m(h31(i,j+1,k),h31(i+1,j+1,k),u),v),m(m(h31(i,j,k+1),h31(i+1,j,k+1),u),m(h31(i,j+1,k+1),h31(i+1,j+1,k+1),u),v),w)}
const MQX=Vector3.Cross(MAG,new Vector3(0,1,0)).normalize(),MQY=Vector3.Cross(MAG,MQX)
// Life stands in strands along the lines of the field, one to two metres apart, like filings on paper: 1 on a strand, 0 between two.  STRANG in shader.js draws the same ones on the ground.
export function strang(d){const m=Vector3.Dot(d,MAG),n=5120*2**-Math.floor(Math.log2(1/Math.sqrt(Math.max(1-m*m,1e-4)))+.5),x=Math.atan2(Vector3.Dot(d,MQY),Vector3.Dot(d,MQX))/TAU*n+2.6*vn3(d.x*15.6,d.y*15.6,d.z*15.6)+.5*vn3(d.x*143,d.y*143,d.z*143);return(.5+.5*Math.cos(x*TAU))**3}

const nrm3=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l)}
class Bau{
  constructor(n){this.P=[];this.N=[];this.C=[];this.W=[];this.I=[];this.n=n;this.i=0}
  r(){return hash(this.n,this.i++,77)}
  punkt(p,n,hell,ton,w,ph){this.P.push(...p);const l=Math.hypot(...n)||1;this.N.push(n[0]/l,n[1]/l,n[2]/l);this.C.push(hell,ton,this.kalt??1,1);this.W.push(w,ph);return this.P.length/3-1}
  // a ribbon along points [x,y,z] with a direction across; colour and light run along it
  band(L,quer,breit,ton,hell,schwung,ph){let a=null;for(const[i,p]of L.entries()){const q=quer(i),b=breit(i/(L.length-1)),v=L[Math.min(i+1,L.length-1)].map((x,k)=>x-L[Math.max(i-1,0)][k]),n=[v[1]*q[2]-v[2]*q[1],v[2]*q[0]-v[0]*q[2],v[0]*q[1]-v[1]*q[0]],t=i/(L.length-1)
      const l=Math.hypot(...n)||1,c=[-1,0,1].map(s=>this.punkt(p.map((x,k)=>x+q[k]*b*s+(s?0:n[k]/l*b*.42)),n.map((x,k)=>x/l+q[k]*s*.75),hell(t)*(s?1:.62),ton(t)+(s?0:.16),schwung(t),ph));if(a)for(const e of[0,1])this.I.push(a[e],a[e+1],c[e],a[e+1],c[e+1],c[e]);a=c}}   // folded along the middle like a blade of sheet metal
  netz(name,scene,mat){const m=new Mesh(name,scene),v=new VertexData();v.positions=this.P;v.normals=this.N;v.colors=this.C;v.uvs2=this.W;v.indices=this.I;v.applyToMesh(m);m.material=mat;scene.removeMesh(m);return m}
}
// f = 1: the light version for further than 18 m: fewer parts, each of them broader
// a low rim of dark crumbs that a disc has pushed up where it came out of the ground
const kragen=(b,x,z,q,r,ton,ph,f)=>{const K=f?5:8,l=Math.hypot(q[0],q[2])||1,qx=q[0]/l,qz=q[2]/l,o=[],i=[];for(let k=0;k<K;k++){const a=k/K*TAU,c=Math.cos(a),s=Math.sin(a),p=(R,h)=>[x+(qx*c*R-qz*s*R*.45),h,z+(qz*c*R+qx*s*R*.45)],n=[qx*c-qz*s,1.1,qz*c+qx*s];i.push(b.punkt(p(r*.92,r*.17),n,.05,ton+.5,0,ph));o.push(b.punkt(p(r*1.42,-.035),n,.17,ton+.35,0,ph))}
  for(let k=0;k<K;k++){const m=(k+1)%K;b.I.push(i[k],o[k],i[m],i[m],o[k],o[m])}}
const ARTEN={
  // the collar at the foot of a stem: iron filings that the living thing has drawn to itself, steep against the stem, low outside, with a skirt that reaches deep into the ground.  1 = radius of the foot.
  spankranz(b,f){const K=10,ringe=[[.62,.52,.14,.30],[1.08,.27,.22,.42],[1.55,.03,.30,.55],[1.95,-.20,.22,.62],[1.9,-1.6,.06,.62]],V=[];for(const[r,h,hell,ton]of ringe){const L=[];for(let k=0;k<K;k++){const a=(k+.5*(b.r()-.5))/K*TAU,q=r*(r>1.5?.80+.5*b.r():.94+.12*b.r());L.push(b.punkt([Math.cos(a)*q,h*(r<1.2?.75+.5*b.r():1),Math.sin(a)*q],[Math.cos(a)*.8,.9,Math.sin(a)*.8],hell*(.7+.7*b.r()),ton+.2*(b.r()-.5),0,b.r()))}V.push(L)}
    for(let j=0;j+1<V.length;j++)for(let k=0;k<K;k++){const l=(k+1)%K;b.I.push(V[j][k],V[j+1][k],V[j][l],V[j][l],V[j+1][k],V[j+1][l])}
    for(let k=0;k<34;k++){const a=b.r()*TAU,r=.92+.70*b.r()**1.4,h=(.95-.42*r)*(.6+.9*b.r())+.12,w=.055+.05*b.r(),auss=.30+.35*b.r(),c=Math.cos(a),s=Math.sin(a),y=Math.max(-.1,.40-.27*r),ton=.18+.5*b.r(),ph=b.r();const p=[b.punkt([c*r-s*w,y-.08,s*r+c*w],[c-s,.3,s+c],.16,ton,0,ph),b.punkt([c*r+s*w,y-.08,s*r-c*w],[c+s,.3,s-c],.16,ton,0,ph),b.punkt([c*(r+w*1.3),y-.10,s*(r+w*1.3)],[c,.2,s],.22,ton,0,ph),b.punkt([c*(r+h*auss),y+h,s*(r+h*auss)],[c,.8,s],.42,ton+.22,0,ph)];b.I.push(p[0],p[3],p[2],p[2],p[3],p[1],p[1],p[3],p[0])}},
  // compass turf: thin discs of oxide that stand on edge in the ground, one behind the other in rows along the field.  Looking north or south the land is full of colour, looking east or west there are only edges.
  // The mesh is only a shallow bowl of eight corners: pleats, rings, holes and the fine edge come from SCHEIBE in shader.js, which finds its place on the disc in the last two parts of the colour.
  gras_wiese(b,f){const Z=f?6:11;for(let k=0;k<Z;k++){const r=(.055+.125*b.r()**1.7)*(f?1.3:1)*(k%4===0?1.45:1),x=((k+.5)/Z-.5)*.84+(b.r()-.5)*.05,z=(b.r()-.5)*(.14+.20*b.r()),y=r*(.04+.34*b.r()),ph=b.r(),kip=(b.r()-.5)*.30,neig=(b.r()-.5)*.50,n=[Math.cos(kip)*Math.cos(neig),Math.sin(neig),Math.sin(kip)],u=[-Math.sin(neig),Math.cos(neig),0],q=[n[1]*u[2]-n[2]*u[1],n[2]*u[0]-n[0]*u[2],n[0]*u[1]-n[1]*u[0]],s=b.r()<.5?-1:1,ton=.42+(b.r()<.62?-.12:.16)+.26*b.r(),w=.55*b.r()
      const pkt=(a,R)=>{const c=Math.cos(a)*R,h=Math.sin(a)*R,t=(1-R*R)*r*.26*s,p=[x,y,z].map((e,j)=>e+(q[j]*c+u[j]*h)*r-n[j]*t),i=b.punkt(p,n.map((e,j)=>e+(q[j]*c+u[j]*h)*.52*s),.20+.80*Math.min(1,Math.max(0,p[1]/(r*.62))),ton,w*Math.max(0,h),ph);b.C[i*4+2]=c*.45+.5;b.C[i*4+3]=h*.45+.5;return i}
      const gross=!f&&k%4===0;if(gross)kragen(b,x,z,q,r*.9,ton,ph,f)   // only the big ones are worth more than eight triangles
      const m=pkt(0,0),I=[],O=[];for(let i=0;i<8;i++){const a=i/8*TAU;if(gross)I.push(pkt(a,.55));O.push(pkt(a,1.09))}
      for(let i=0;i<8;i++){const j=(i+1)%8;if(!gross)b.I.push(m,O[i],O[j]);else b.I.push(m,I[i],I[j],I[i],O[i],O[j],I[i],O[j],I[j])}}},
  // hoops: at the magnetic equator the lines of the field leave the ground and come back, so what grows does the same.  One tuft draws the figure of a small magnet.
  gras_buegel(b,f){for(const s of[-1,1])for(let k=f?1:0;k<4;k+=f?2:1){const L=(.10+.12*k)*(.65+.75*b.r()),dreh=(b.r()-.5)*.26+(k%2?.08:-.08),c=Math.cos(dreh),q=Math.sin(dreh),x0=(b.r()-.5)*.06,z0=(b.r()-.5)*.18,ton=-.52+.16*k+.20*b.r(),ph=b.r(),M=f?6:11,pts=[]
      for(let i=0;i<=M;i++){const la=Math.PI/2*(1-i/M),r=L*Math.cos(la)**2*1.35,x=r*Math.cos(la)*.92,y=r*Math.sin(la)*1.7-.012;pts.push([x0+s*x*c,y-(i===M?.03:0),z0+x*q*s])}
      b.band(pts,()=>[-q*s*s,0,c],t=>(.010+.034*Math.sin(Math.PI*Math.min(1,t*1.15))**.7)*(f?1.6:1),t=>ton+.60*Math.sin(Math.PI*t),t=>.14+1.35*Math.sin(Math.PI*t)**1.3,t=>Math.sin(Math.PI*t)*.8,ph)}
    for(let k=0;k<(f?1:4);k++){const h=.18+.20*b.r(),x=(b.r()-.5)*.07,z=(b.r()-.5)*.16,ph=b.r();b.band([[x,-.03,z],[x*1.5,h*.5,z*1.4],[x*1.7,h,z*1.7]],()=>[0,0,1],t=>.016*(1-t)+.001,t=>-.5+.8*t,t=>.14+1.3*t,t=>t*t,ph)}},
  // turnings: ribbons of iron that curl up as they grow, like the shavings of a lathe
  gras_trocken(b,f){for(let k=0;k<(f?3:5);k++){const gr=(k===0?1.35:.55+.6*b.r()),h=.50*gr*(.75+.5*b.r()),r0=(.030+.022*b.r())*gr,W=(f?2:2.6)+2.6*b.r(),a0=b.r()*TAU,s=b.r()<.5?-1:1,x0=(b.r()-.5)*(k?.34:.04),z0=(b.r()-.5)*(k?.34:.04),nx=(b.r()-.5)*.9,nz=(b.r()-.5)*.9,ph=b.r(),M=Math.round(W*(f?4:7.5)),pts=[],q=[],ton=-.22+.40*b.r()
      for(let i=0;i<=M;i++){const t=i/M,a=a0+s*t**.85*W*TAU,r=r0*(.55+1.1*t)*(1-.45*t**6),y=h*t*(1.12-.12*t);pts.push([x0+nx*y*t+Math.cos(a)*r,y-.025,z0+nz*y*t+Math.sin(a)*r]);q.push([Math.cos(a)*.30,1,Math.sin(a)*.30])}
      b.band(pts,i=>q[i],t=>(.030*gr*(f?1.35:1))*(1-.72*t)*Math.min(1,.45+t*4),t=>ton+.62*t+.06*Math.sin(t*30),t=>.10+1.15*Math.min(1,t*1.6),t=>t*t*.9,ph)}},
  // spikes of black liquid that stand where the ground is soaked with it: a small sea urchin of the field, six-cornered like every such crown
  gras_ufer(b,f){for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){const x=(i+j*.5)*.062,z=j*.0537,d=Math.hypot(x,z);if(d>(f?.07:.135))continue;const h=.27*Math.exp(-d*d*95)*(.75+.5*b.r())+.045,r=f?.045:.030,ph=b.r(),o=[],K=f?3:5;const sp=b.punkt([x*(1+h*2.4),h,z*(1+h*2.4)],[x*2,1.6,z*2],1.1,.35+.5*b.r(),.5,ph)
      for(let k=0;k<K;k++){const a=k/K*TAU+i;o.push(b.punkt([x+Math.cos(a)*r,-.015,z+Math.sin(a)*r],[Math.cos(a),.30,Math.sin(a)],.05,.92,0,ph))}
      const m=[];for(let k=0;k<K;k++){const a=k/K*TAU+i;m.push(b.punkt([x*(1+h*.8)+Math.cos(a)*r*.38,h*.42,z*(1+h*.8)+Math.sin(a)*r*.38],[Math.cos(a),.22,Math.sin(a)],.22,.80,.12,ph))}
      for(let k=0;k<K;k++){const l=(k+1)%K;b.I.push(o[k],m[k],o[l],o[l],m[k],m[l],m[k],sp,m[l])}}},
  // frost of iron: thin six-sided plates that have grown one night after the other from the same crack, so that they stand open like a fan along the field.  Only the rims have been warm enough to take colour.
  gras_reif(b,f){for(let k=0;k<(f?1:3);k++){const kl=k?.62:1,M=f?4:Math.round(5+5*b.r()),R=(.075+.13*b.r()**1.6)*kl*(f?1.25:1),x0=k?(b.r()-.5)*.42:0,z0=k?(b.r()-.5)*.30:0,seit=b.r()<.5?-1:1,w0=.10+.25*b.r(),w1=1.35+.95*b.r(),gier=(b.r()-.5)*.6,ph=b.r(),cg=Math.cos(gier),sg=Math.sin(gier)
      for(let i=0;i<M;i++){const t=i/(M-1),a=w0+(w1-w0)*t+(b.r()-.5)*.10,g=R*(.62+.55*Math.sin(Math.PI*(.15+.7*t)))*(.85+.3*b.r()),d=.10*g+.004,dr=(b.r()-.5)*.35,c=Math.cos(a),s=Math.sin(a)
        // u runs out along the plate, v across it, n stands on it
        const legen=(u,v,n)=>{const x=(u*c-n*s)*seit,y=u*s+n*c;return[x0+x*cg-v*sg,y-.012,z0+x*sg+v*cg]},richt=(u,v,n)=>{const x=(u*c-n*s)*seit;return[x*cg-v*sg,u*s+n*c,x*sg+v*cg]}
        const eck=(r,n)=>[0,1,2,3,4,5].map(m=>{const w=dr+m/6*TAU;return legen(g*.88+Math.cos(w)*g*r,Math.sin(w)*g*r,n)})
        for(const o of(f?[1]:[1,-1])){b.kalt=.04;const mitte=b.punkt(legen(g*.88,0,d*.10*o),richt(0,0,o),.17+.10*hash(i,k,5),.5,t*.10,ph);b.kalt=.10;const innen=eck(.80,d*.5*o).map((p,m)=>b.punkt(p,richt(Math.cos(dr+m/6*TAU)*-.35,Math.sin(dr+m/6*TAU)*-.35,o),.32+.12*hash(m,i,k),.5,t*.10,ph));b.kalt=.85;const rand=eck(1,d*.28*o).map((p,m)=>b.punkt(p,richt(Math.cos(dr+m/6*TAU),Math.sin(dr+m/6*TAU),o*.6),1.35,.62+.3*t,t*.10,ph));b.kalt=1
          for(let m=0;m<6;m++){const l=(m+1)%6;b.I.push(mitte,innen[m],innen[l],innen[m],rand[m],innen[l],innen[l],rand[m],rand[l])}}}}},
  // needle frost: stems that lean along the field, set all round with needles that grow longest in the middle and stand steeper towards the tip
  gras_federreif(b,f){for(let k=0;k<(f?3:6);k++){const L=(.14+.40*b.r()**1.6)*(k?1:1.4),x0=(b.r()-.5)*(k?.34:.06),z0=(b.r()-.5)*(k?.30:.06),s=b.r()<.5?-1:1,neig=.30+.55*b.r(),gier=(b.r()-.5)*1.1,cg=Math.cos(gier),sg=Math.sin(gier),ph=b.r(),M=f?9:24,ton=.55+.35*b.r(),ort=(u,v,w)=>{const x=s*(u*neig*(.35+.65*u/L)+v),y=u*(1-.28*u/L*neig);return[x0+x*cg-w*sg,y-.02,z0+x*sg+w*cg]}
      b.kalt=.06;b.band([0,.35,.7,1].map(t=>ort(L*t,0,0)),()=>[s*cg,.2,s*sg],t=>(.009*(1-t)+.002)*(f?1.6:1),()=>ton,t=>.45+.5*t,t=>t*t*.25,ph)
      for(let i=1;i<=M;i++){const t=.06+.92*i/M,w=i*2.4+ph*9,l=(.030+L*.24*Math.sin(Math.PI*(.10+.86*t))**1.5)*(.55+.8*b.r()),u=L*t,c=Math.cos(w),d=Math.sin(w),a=ort(u,0,0),e=ort(u+l*(.35+.9*t),c*l*.8,d*l*.8),q=[-d*cg-c*0*sg,.1,c],n=[c*cg-d*sg,.55,c*sg+d*cg],br=(.0045+.010*l)*(f?2:1),wi=.12*t
        b.kalt=.05;const p1=b.punkt(a.map((x,j)=>x+q[j]*br),n,.7,ton,wi,ph),p2=b.punkt(a.map((x,j)=>x-q[j]*br),n,.95,ton,wi,ph);b.kalt=.55;const p3=b.punkt(e,n,1.6,ton+.3*t,wi,ph);b.I.push(p1,p2,p3)}
      b.kalt=1}},
  // blisters: gas that rose through the ice and stretched it into thin shells.  Most of them have burst and stand open with sharp edges, dark inside.
  gras_blase(b,f){for(let k=0;k<(f?3:6);k++){const r=(.03+.13*b.r()**2.4)*(k?1:1.5),x0=k?(b.r()-.5)*.62:0,z0=k?(b.r()-.5)*.40:0,offen=b.r()<.85?.50+.65*b.r():0,K=f?8:15,H=f?3:5,ph=b.r(),flach=.72+.35*b.r(),zack=Array.from({length:K},()=>.62+.75*b.r()),ton=.30+.5*b.r()
      for(const inn of offen?[0,1]:[0]){const V=[];for(let j=0;j<=H;j++){const t=j/H,L=[];for(let i=0;i<K;i++){const a=i/K*TAU,p=1.75+((offen?offen*zack[i]:0)-1.75)*t,q=r*(inn?.95:1),c=Math.cos(a),s=Math.sin(a),n=[Math.sin(p)*c,Math.cos(p),Math.sin(p)*s];b.kalt=inn?.25:.12+.75*t**2;L.push(b.punkt([x0+n[0]*q,n[1]*q*flach-r*.06,z0+n[2]*q],inn?n.map(v=>-v):n,inn?.04+.20*t:.42+.50*t*t+(offen&&j===H?.9:0),ton+1.5*t,0,ph))}V.push(L)}
        if(!inn&&!f){const L=[];b.kalt=.03;for(let i=0;i<K;i++){const a=i/K*TAU,q=r*(1.22+.30*b.r());L.push(b.punkt([x0+Math.cos(a)*q,-.035,z0+Math.sin(a)*q],[Math.cos(a)*.5,1,Math.sin(a)*.5],1.3,ton,0,ph))}const M=[];for(let i=0;i<K;i++){const a=i/K*TAU;M.push(b.punkt([x0+Math.cos(a)*r*.99,r*(.10+.13*b.r()),z0+Math.sin(a)*r*.99],[Math.cos(a)*.6,1,Math.sin(a)*.6],1.1,ton,0,ph))}for(let i=0;i<K;i++){const m=(i+1)%K;b.I.push(M[i],L[i],M[m],M[m],L[i],L[m])}}   // snow that has drifted against it
        for(let j=0;j<H;j++)for(let i=0;i<K;i++){const m=(i+1)%K;b.I.push(V[j][i],V[j+1][i],V[j][m],V[j][m],V[j+1][i],V[j+1][m])}}b.kalt=1}},
  // strings of beads: grains of iron that have rolled together along a line of the field and leave the sand with it in low arches, the biggest in the middle
  gras_perlen(b,f){for(let k=0;k<2;k++){const L=(.13+.16*k)*(.8+.5*b.r()),x0=(b.r()-.5)*.24,z0=(k-.5)*.14+(b.r()-.5)*.12,M=f?6:Math.round(6+L*26),ph=b.r(),ton=-.08+.36*b.r(),hoch=1.05+.9*b.r()
      for(let i=0;i<=M;i++){const t=i/M,s=Math.sin(Math.PI*t),r=(.012+.024*s*Math.sqrt(L/.3))*(f?1.5:1)*(.85+.3*b.r()),c=[x0+(t*2-1)*L*1.25,L*hoch*s*1.05-r*.25,z0],R=f?5:9,H=f?2:5,I=[]
        for(let v=0;v<=H;v++){I.push([]);for(let w=0;w<R;w++){const p=v/H*Math.PI,a=w/R*TAU,n=[Math.sin(p)*Math.cos(a),Math.cos(p),Math.sin(p)*Math.sin(a)];I[v].push(b.punkt(c.map((e,j)=>e+n[j]*r),n,(.14+.62*(n[1]*.5+.5)**1.6)*(.45+.75*Math.min(1,s*2.2+n[1]*.4+.2)),ton+.75*Math.abs(t-.5)-.10*n[1],.3*s,ph))}}
        for(let v=0;v<H;v++)for(let w=0;w<R;w++){const o=(w+1)%R;b.I.push(I[v][w],I[v][o],I[v+1][w],I[v+1][w],I[v][o],I[v+1][o])}}}},
  // threads of black glass that the wind has drawn out of the lava, each with a drop at its end that has not gone out yet
  gras_glas(b,f){for(let k=0;k<(f?5:13);k++){const a=(b.r()<.5?0:Math.PI)+(b.r()-.5)*1.5,l=.16+.50*b.r()**1.5,ph=b.r(),x0=(b.r()-.5)*.13,z0=(b.r()-.5)*.13,w=.55+.5*b.r(),pts=[],M=f?4:6,c=Math.cos(a),s=Math.sin(a);for(let i=0;i<=M;i++){const t=i/M;pts.push([x0+c*l*.95*t*t*w,l*(t*1.15-.42*t**3)-.02,z0+s*l*.95*t*t*w])}
      b.band(pts,()=>[-s,0,c],t=>(.006+.009*(1-t))*(f?1.8:1),t=>.62+.4*t,t=>.20+.55*t,t=>t*t*.9,ph)
      const e=pts[M],r=(.012+.012*b.r())*(f?1.5:1),o=[[0,1.5,0],[1,0,0],[0,0,1],[-1,0,0],[0,0,-1],[0,-1.1,0]].map(n=>b.punkt(e.map((v,j)=>v+n[j]*r),n,k%3?.75:2.9,k%3?.8:.02,.9,ph));for(let i=0;i<4;i++){const j=1+i,n=1+(i+1)%4;b.I.push(o[0],o[j],o[n],o[5],o[n],o[j])}}}
}
const STOFF={gras_wiese:[.0,.55],gras_buegel:[.10,.50],gras_trocken:[.25,.42],gras_ufer:[.85,.20],gras_reif:[.15,.30],gras_federreif:[.05,.40],gras_blase:[.12,.12],spankranz:[.35,.46],gras_perlen:[.22,.24],gras_glas:[.35,.18]}
export const RASEN=Object.keys(ARTEN)
export function rasen(name,scene){                             // the same shape as a loaded model file
  const mat=new PBRMaterial('Span',scene),[me,ro]=STOFF[name],b=new Bau(RASEN.indexOf(name)+3);mat.metallic=me;mat.roughness=ro;mat.albedoColor=new Color3(1,1,1);mat.backFaceCulling=false;mat.twoSidedLighting=true;mat.specularIntensity=name==='gras_ufer'?.6:.30
  if(!/^(gras_ufer|gras_reif|gras_blase|spankranz)$/.test(name)){mat.subSurface.isTranslucencyEnabled=true;mat.subSurface.translucencyIntensity=.55;mat.subSurface.useAlbedoToTintTranslucency=true;mat.subSurface.tintColor=new Color3(1,1,.85)}
  ARTEN[name](b,0);const g=new Bau(RASEN.indexOf(name)+3);ARTEN[name](g,1);return{meshes:[b.netz(name,scene,mat)],materials:[mat],textures:[],fern:g.netz(name+'1',scene,mat)}
}
