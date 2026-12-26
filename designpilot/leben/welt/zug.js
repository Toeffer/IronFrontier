// Travellers of the air: rods of iron with two pleated wheels of foil that fold and open in turn.  They follow the lines of the field from one pole to the other,
// over every land and every sea, so that wherever somebody stands something passes by and shows which way the field runs.
import {Mesh,VertexData,PBRMaterial,Color3,Vector3} from '@babylonjs/core'
import {MAG,TAU,hash,clamp,smooth} from './kugel.js'
import {Plugin,ANLASS,NOISE} from './shader.js'

const SCHAREN=560,WEIT=560,MAX=360,TEMPO=5.5,X0=Vector3.Cross(MAG,new Vector3(0,1,0)).normalize(),Y0=Vector3.Cross(MAG,X0)
// position = (share of the radius or way, angle, side of the pleat), art = (0 wheel, 1 rod, 2 thread; place on the rod; radius; beat behind the first wheel)
const FALT={vertex:{
  CUSTOM_VERTEX_DEFINITIONS:'attribute vec4 art;attribute vec4 schlag;varying vec4 vZug;varying vec3 vOrt;float offen(float q){q=fract(q);return q<.18?1.-smoothstep(0.,.18,q):smoothstep(.26,.98,q);}',
  CUSTOM_VERTEX_UPDATE_POSITION:`{float t=zZeit.x*schlag.y+schlag.x,s=position.x,a=position.y;vec3 p;float o=offen(t+art.w);
  if(art.x<.5){float w=mix(.13,1.50,o)*(.62+.38*s)+.10*s*s*sin(a*3.+t*9.),r=art.z*s;p=vec3(0.,0.,art.y-cos(w)*r);float R=sin(w)*r+.035+position.z*r*.085*(1.25-.75*o);p.xy=R*vec2(cos(a),sin(a));p.z+=position.z*r*.05;}
  else if(art.x<1.5)p=vec3(art.z*vec2(cos(a),sin(a)),art.y);
  else{float l=s*art.z;p=vec3(.02*cos(a)+sin(a)*l*.16+.20*s*sin(t*4.+a*2.-s*5.)+position.z*.012*(1.-s),.02*sin(a)+cos(a)*l*.10+.20*s*cos(t*3.3+a-s*4.),art.y-l);}
  p.z+=.22*(1.-offen(t+.10));positionUpdated=p;vZug=vec4(s,art.x,position.z,schlag.z+.10*art.w);}`,
  CUSTOM_VERTEX_UPDATE_NORMAL:'normalUpdated=vec3(0.,0.,1.);',CUSTOM_VERTEX_MAIN_END:'vOrt=vPositionW;'},
fragment:{
  CUSTOM_FRAGMENT_DEFINITIONS:NOISE+ANLASS+'varying vec4 vZug;varying vec3 vOrt;',
  CUSTOM_FRAGMENT_BEFORE_LIGHTS:'{vec3 n=normalize(cross(dFdx(vOrt),dFdy(vOrt)));normalW=dot(n,vEyePosition.xyz-vOrt)<0.?-n:n;}',
  CUSTOM_FRAGMENT_UPDATE_ALBEDO:'{float s=vZug.x,rand=smoothstep(.90,.96,s),ring=smoothstep(.42,.5,abs(fract(s*4.)-.5));surfaceAlbedo=vZug.y<.5?mix(anlass(clamp(vZug.w+.42*s,0.,1.))*(.60-.38*ring),vec3(.85,.55,.22),rand):vZug.y<1.5?vec3(.10,.09,.12):anlass(clamp(.95-.6*s,0.,1.))*.8;}',
  CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION:'{float s=vZug.x;finalEmissive+=surfaceAlbedo*.05+zZeit.z*(vZug.y<.5?mix(vec3(.25,.95,.80),vec3(.85,.35,1.),vZug.w)*(.10*s+.9*smoothstep(.88,.97,s)):vZug.y>1.5?vec3(.7,.45,1.)*.7*(1.-s):vec3(0.));}',
  CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR:'{float d=distance(vOrt,vEyePosition.xyz)*.0030;finalColor.a=exp(-d*d);}'}}   // far ones melt into whatever is behind them

function koerper(){
  const P=[],A=[],I=[],pkt=(s,a,z,...k)=>{P.push(s,a,z);A.push(...k);return P.length/3-1}
  for(const[ort,r,vor]of[[.10,1,0],[.62,.52,.45]]){const N=26,M=4;let alt=null;for(let i=0;i<=N;i++){const a=i/N*TAU,L=[];for(let j=0;j<=M;j++)L.push(pkt(j/M,a,i%2?1:-1,0,ort,r,vor));if(alt)for(let j=0;j<M;j++)I.push(alt[j],L[j],alt[j+1],alt[j+1],L[j],L[j+1]);alt=L}}
  const stab=[[-1.05,.004],[-.8,.030],[0,.036],[.12,.060],[.2,.034],[.6,.030],[.66,.044],[.74,.024],[1.15,.002]];let alt=null;for(const[z,r]of stab){const L=[];for(let k=0;k<6;k++)L.push(pkt(0,k/6*TAU,0,1,z,r,0));if(alt)for(let k=0;k<6;k++){const m=(k+1)%6;I.push(alt[k],L[k],alt[m],alt[m],L[k],L[m])}alt=L}
  for(let k=0;k<7;k++){let v=null;for(let j=0;j<=7;j++){const L=[-1,1].map(z=>pkt(j/7,k/7*TAU,z,2,-.95,1.1+.5*hash(k,3),0));if(v)I.push(v[0],L[0],v[1],v[1],L[0],L[1]);v=L}}
  return{P,A,I}
}

export class Zug{
  constructor(w){
    this.w=w;this.zeit=[0,0,0,0];const s=w.scene,{P,A,I}=koerper(),m=this.m=new Mesh('Zug',s),d=new VertexData();d.positions=P;d.normals=P.map((_,i)=>i%3===2?1:0);d.indices=I;d.applyToMesh(m);m.setVerticesData('art',new Float32Array(A),false,4);m.isPickable=false;m.alwaysSelectAsActiveMesh=true
    const q=m.material=new PBRMaterial('Zug',s);q.metallic=.55;q.roughness=.38;q.specularIntensity=.5;q.albedoColor=new Color3(1,1,1);q.backFaceCulling=false;q.fogEnabled=false;q.transparencyMode=2;q.forceDepthWrite=true;q.useRadianceOverAlpha=q.useSpecularOverAlpha=false;new Plugin(q,'Zug',{zZeit:this.zeit},{},FALT,['art','schlag'])
    this.b=new Float32Array(MAX*16);this.c=new Float32Array(MAX*4);m.thinInstanceSetBuffer('matrix',this.b,16,false);m.thinInstanceSetBuffer('schlag',this.c,4,false);m.thinInstanceCount=0
    this.scharen=Array.from({length:SCHAREN},(_,i)=>{const r=k=>hash(i,k,71),f=r(1)*TAU;return{i,q:X0.scale(Math.cos(f)).add(Y0.scale(Math.sin(f))),th:r(2)*Math.PI*2,h:26+46*r(3)**1.5,n:5+Math.floor(8*r(4)),g:2.5+3.2*r(5)**2,ab:10+5*r(6),da:r(7),ton:r(8)*.5,hoehen:new Map()}})
  }
  dir(g,th,out){const c=Math.cos(th),s=Math.sin(th);return out.set(MAG.x*c+g.q.x*s,MAG.y*c+g.q.y*s,MAG.z*c+g.q.z*s)}
  // smooth way over the highest ground near it; every knot is looked up once
  hoch(g,th){const E=this.w.erde,x=th*E.R/45,i=Math.floor(x),k=n=>{let h=g.hoehen.get(n);if(h==null){h=Math.max(0,...[-.5,0,.5].map(d=>E.height(this.dir(g,(n+d)*45/E.R,D))));if(g.hoehen.size>90)g.hoehen.clear();g.hoehen.set(n,h)}return h},m=n=>Math.max(k(n-1),k(n),k(n+1)),u=x-i;return m(i)+(m(i+1)-m(i))*u*u*(3-2*u)}
  update(t){
    const w=this.w,R=w.erde.R,c=w.cam.position;if(w.tief){this.m.setEnabled(false);return}this.zeit[0]=t;this.zeit[2]=(w.him.nacht??0)*.8;let n=0
    // the way leads from pole to pole and back on the other side: th runs through a whole turn
    for(const g of this.scharen){const th=(g.th+t*TEMPO/R)%TAU;this.dir(g,th,P0);if(Vector3.Dot(P0,c)<R*Math.cos(WEIT/R)*(c.length()/R)*.999)continue
      const da=smooth(Math.abs(Math.sin(th))-g.da*.8,0,.12);if(da<=0)continue
      for(let j=0;j<g.n&&n<MAX;j++){const s=k=>hash(g.i,j,k),tj=th-(j*g.ab+3*Math.sin(t*.11+j))/R,y=this.hoch(g,tj)+g.h+4*Math.sin(t*.23+j*.8+g.i),seit=6*Math.sin(t*.17+j*.75+g.i)+5*(s(1)-.5),u=this.dir(g,tj,U);this.dir(g,tj+.004,V).subtractInPlace(u).normalize();Vector3.CrossToRef(u,V,W)
        const neig=.16*Math.cos(t*.23+j*.8+g.i),gr=g.g*(.7+.6*s(2))*da,o=n*16,b=this.b;V.addInPlace(P1.copyFrom(u).scaleInPlace(neig*.35)).addInPlace(P1.copyFrom(W).scaleInPlace(.18*Math.cos(t*.17+j*.75+g.i))).normalize();Vector3.CrossToRef(u,V,W);W.normalize();Vector3.CrossToRef(V,W,P1)
        b[o]=W.x*gr;b[o+1]=W.y*gr;b[o+2]=W.z*gr;b[o+4]=P1.x*gr;b[o+5]=P1.y*gr;b[o+6]=P1.z*gr;b[o+8]=V.x*gr;b[o+9]=V.y*gr;b[o+10]=V.z*gr;const l=R+y;b[o+12]=u.x*l+W.x*seit;b[o+13]=u.y*l+W.y*seit;b[o+14]=u.z*l+W.z*seit;b[o+15]=1
        this.c[n*4]=-j*.13+g.da*7;this.c[n*4+1]=.34+.05*s(3);this.c[n*4+2]=clamp(g.ton+.12*(s(4)-.5),0,.55);this.c[n*4+3]=1;n++}}
    this.zahl=n;this.m.setEnabled(n>0);if(n){this.m.thinInstanceCount=n;this.m.thinInstanceBufferUpdated('matrix');this.m.thinInstanceBufferUpdated('schlag')}
  }
}
const P0=new Vector3(),P1=new Vector3(),U=new Vector3(),V=new Vector3(),W=new Vector3(),D=new Vector3()
