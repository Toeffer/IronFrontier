// The throat at the magnetic north pole.  All lines of the field run together here and go down into the planet: a shaft with a winding way, a heart of hot iron on its floor that wears the field of the whole planet in small, filings that fall upwards, and lances that hover above the rim and spread like the hair of a magnet.
import {Vector3,Effect,ShaderMaterial,Mesh,VertexData,Constants,PBRMaterial,Color3} from '@babylonjs/core'
import {hash,mix,smooth,clamp,TAU,MAG} from './kugel.js'
import {NOISE} from './shader.js'
import {netz,mat,ecken} from './teilchen.js'

const X=Vector3.Cross(MAG,new Vector3(0,1,0)).normalize(),Y=Vector3.Cross(MAG,X),v3=v=>`vec3(${[v.x,v.y,v.z].map(q=>q.toFixed(6)).join(',')})`
const KERN=17,RK=3.6,RINGE=[[11,47,122,17,.20,.026],[14,78,160,26,.34,-.019],[17,118,212,38,.50,.0145]]   // lances: how many, radius, height, length, lean, speed
const ACHSEN=`const vec3 MM=${v3(MAG)},MX=${v3(X)},MY=${v3(Y)};`
Effect.ShadersStore.herzVertexShader=`precision highp float;uniform mat4 viewProjection;uniform vec4 uHerz;attribute vec3 position;varying vec3 vN,vP;${ACHSEN}
void main(){float w=uHerz.y,z=position.z,b=abs(z),e=sign(z),auf=.60+.26*uHerz.x,an=atan(position.y,position.x);vec3 k=position;float r=length(position.xy);
  if(b>.30){float u=(b-.30)/.70,zahn=pow(.5+.5*cos(an*11.+e*1.4),5.);k.z=e*(auf+u*.70-.30*zahn*exp(-u*9.)-.12*exp(-u*14.));k.xy*=(1.+.10*step(.55,fract(u*3.2))*(1.-u))*mix(1.12,1.,u);}
  else{float u=b/.30,zug=.5+.5*sin(uHerz.z*1.7+e*u*3.+an*2.),h=mix(.018+(.09+.06*uHerz.x)*pow(.5+.5*cos(e*u*17.-uHerz.z*2.6),2.),.90,smoothstep(.70,.95,u));k.xy*=h/max(r,.001);k.z=e*auf*min(1.,u*1.42);}
  vN=position;vec3 q=vec3(k.x*cos(w)-k.y*sin(w),k.x*sin(w)+k.y*cos(w),k.z);vP=MM*${(1304+KERN).toFixed(1)}+(MX*q.x+MY*q.y+MM*q.z)*${RK}*(1.+.035*uHerz.x);gl_Position=viewProjection*vec4(vP,1.);}`
Effect.ShadersStore.herzFragmentShader=`precision highp float;uniform vec3 eye;uniform vec4 uHerz;varying vec3 vN,vP;${NOISE}
void main(){vec3 n=normalize(vN);float a=atan(n.y,n.x),b=n.z;float r=vn3(n*3.1+uHerz.z*.02),s=abs(vn3(vec3(n.xy*5.,n.z*2.2)+r*1.4)-.5)*2.,f=abs(vn3(vec3(n.xy*13.,n.z*4.)+7.)-.5)*2.;
  float hals=smoothstep(.31,.27,abs(b)),rille=exp(-abs(fract(a*11./6.2831+.5)-.5)*16.)*smoothstep(1.,.5,abs(b)),spalt=.55*exp(-s*11.)*smoothstep(.95,.4,abs(b))+.55*rille+hals*(.05*r+3.0*smoothstep(.22,.19,abs(b)))+.5*smoothstep(.40,.31,abs(b))*(1.-hals);float rand=pow(1.-abs(dot(normalize(vP-MITTE),normalize(eye-vP))),2.5);
  vec3 c=vec3(.030,.022,.030)*(1.+f)+vec3(4.2,1.05,.16)*spalt*(.55+.75*uHerz.x)+vec3(2.6,.42,.12)*rand*(1.-.97*hals)*(.25+.5*uHerz.x);gl_FragColor=vec4(c*uHerz.w,1.);}`.replace('MITTE',`${v3(MAG)}*${(1304+KERN).toFixed(1)}`)
Effect.ShadersStore.kleinVertexShader=`precision highp float;uniform mat4 viewProjection;uniform vec3 eye;uniform vec4 uHerz,uTon;attribute vec3 position;attribute vec4 tang,lage;varying vec3 vL;varying float vX,vA;${ACHSEN}
vec3 welt(vec3 p){float w=uHerz.y*.6;return MX*(p.x*cos(w)-p.y*sin(w))+MY*(p.x*sin(w)+p.y*cos(w))+MM*p.z;}
void main(){float g=1.+(length(position)-1.)*uTon.z;vec3 p=MM*${(1304+KERN).toFixed(1)}+welt(position)*g*${RK},z=p-eye,t=welt(tang.xyz);float d=length(z),b=max(.13,d*.0035);p+=normalize(cross(t,z))*tang.w*b;vX=tang.w;vL=lage.xyz;vA=.13/b;gl_Position=viewProjection*vec4(p,1.);}`
Effect.ShadersStore.kleinFragmentShader=`precision highp float;uniform vec4 uHerz,uTon;varying vec3 vL;varying float vX,vA;
void main(){float z=fract(vL.x*.8-uHerz.z*.23+vL.z*9.),p=exp(-pow((z-.5)*9.,2.));vec3 c=mix(vec3(2.1,.62,.14),mix(vec3(1.25,.55,.30),vec3(.62,.38,1.05),vL.y),smoothstep(.0,.5,vL.y+.25));gl_FragColor=vec4(c*exp(-vX*vX*4.)*(1.-vX*vX)*smoothstep(.10,.42,abs(fract(vL.x*13.+vL.z*5.-uHerz.z*.35)-.5))*(.10+1.5*p+.35*uHerz.x)*vA*uHerz.w*uTon.w,1.);}`
Effect.ShadersStore.steigVertexShader=`precision highp float;uniform mat4 viewProjection;uniform vec3 eye;uniform vec4 uHerz,uTon;attribute vec3 position;attribute vec4 saat;attribute vec2 uv;varying vec4 vS;${ACHSEN}
vec3 bahn(float q){float h=q*q*430.+5.,r=(3.+position.x*22.)*(1.+pow(h/210.,1.5)*1.3),a=position.y*6.2831+h*.006*(1.+saat.x);return MM*(1304.+h)+(MX*cos(a)+MY*sin(a))*r;}
void main(){float q=fract(position.z+uHerz.z*(.022+.016*saat.x));vec3 p=bahn(q),t=normalize(bahn(q+.004)-p),z=p-eye;float d=length(z),b=max(.018,d*.0010);p+=t*(uv.y-.5)*(.5+q*7.)*(1.+uTon.y*3.)+normalize(cross(t,z))*(uv.x-.5)*2.*b;
  vS=vec4(uv,saat.z,q);gl_Position=viewProjection*vec4(p,1.);}`
Effect.ShadersStore.steigFragmentShader=`precision highp float;uniform vec3 uHell,uGrund;uniform vec4 uHerz,uTon;varying vec4 vS;
void main(){float x=1.-abs(vS.x*2.-1.),y=sin(vS.y*3.14159),g=pow(.5+.5*sin(uHerz.z*(7.+11.*vS.z)+vS.z*80.),5.),q=vS.w;vec3 c=mix(vec3(.06,.05,.08),mix(vec3(.95,.62,.30),vec3(.55,.50,1.),step(.5,fract(vS.z*7.))),.12+.8*g)*(uHell+uGrund*.5);
  c+=vec3(3.4,.85,.14)*exp(-q*9.)*(.6+.6*uHerz.x)*uHerz.w+vec3(.42,.34,1.2)*(uTon.x*(.25+g)+uTon.y*4.)*uHerz.w;gl_FragColor=vec4(c,x*y*smoothstep(0.,.05,q)*smoothstep(1.,.6,q)*.85);}`
Effect.ShadersStore.strahlVertexShader=`precision highp float;uniform mat4 viewProjection;uniform vec3 eye;attribute vec3 position;varying vec2 vQ;${ACHSEN}
void main(){float h=6.+position.y*position.y*640.;vec3 p=MM*(1304.+h),q=normalize(cross(MM,p-eye));p+=q*position.x*(17.+pow(h/100.,1.5)*5.);vQ=position.xy;gl_Position=viewProjection*vec4(p,1.);}`
Effect.ShadersStore.strahlFragmentShader=`precision highp float;uniform vec4 uHerz,uTon;varying vec2 vQ;${NOISE}
void main(){float x=vQ.x,y=vQ.y,f=.55+.45*vn(vec2(x*7.,y*5.-uHerz.z*.35))+.5*vn(vec2(x*19.,y*3.-uHerz.z*.6));vec3 c=mix(vec3(1.5,.40,.10),mix(vec3(.30,.85,.75),vec3(.45,.30,1.2),smoothstep(.2,.7,y)),smoothstep(.02,.30,y));
  gl_FragColor=vec4(c*f*exp(-x*x*5.)*(1.-x*x)*smoothstep(0.,.05,y)*smoothstep(1.,.35,y)*(uTon.x*.16+uTon.y*1.6)*uHerz.w,1.);}`

export class Schlund{
  constructor(w){
    this.w=w;const s=w.scene,add=(m,name,at,un)=>{m.material=mat(s,name,at,un);m.material.alphaMode=Constants.ALPHA_ONEONE;m.alphaIndex=34;return m}
    {const m=Mesh.CreateSphere('Herz',48,2,s),q=m.material=new ShaderMaterial('herz',s,'herz',{attributes:['position'],uniforms:['viewProjection','eye','uHerz']});q.backFaceCulling=false;m.alwaysSelectAsActiveMesh=true;m.isPickable=false;this.herz=m}
    {const P=[],T=[],L=[],I=[];for(let i=0;i<34;i++){const ph=i*2.39996,q=1.12+1.9*Math.pow(hash(i,91),1.6),N=40,a0=Math.asin(Math.sqrt(.97/q));let l=0,v=null;for(let j=0;j<=N;j++){const pt=j=>{const a=mix(a0,Math.PI-a0,j/N),r=q*Math.sin(a)**2;return new Vector3(Math.sin(a)*Math.cos(ph)*r,Math.sin(a)*Math.sin(ph)*r,Math.cos(a)*r)},p=pt(j),t=pt(j+.5).subtract(pt(j-.5)).normalize(),o=P.length/3;if(v)l+=Vector3.Distance(p,v);v=p;for(const e of[-1,1]){P.push(p.x,p.y,p.z);T.push(t.x,t.y,t.z,e);L.push(l,smooth(p.length(),1.1,2.6),hash(i,92),0)}if(j)I.push(o-2,o-1,o,o-1,o+1,o)}}
      this.klein=add(netz(s,'Kleinfeld',P,I,{tang:[T,4],lage:[L,4]}),'klein',['position','tang','lage'],['uHerz','uTon'])}
    {const n=1500,P=[],S=[],U=[],I=[];for(let i=0;i<n;i++){const p=[Math.sqrt(hash(i,94)),hash(i,95),hash(i,96)],q=[hash(i,97),hash(i,98),hash(i,99),0];for(const e of ecken){P.push(...p);S.push(...q);U.push(...e)}const o=i*4;I.push(o,o+1,o+2,o,o+2,o+3)}
      const m=this.steig=netz(s,'Steigende',P,I,{saat:[S,4],uv:[U,2]});m.alphaIndex=35;m.material=mat(s,'steig',['position','saat','uv'],['uHerz','uTon'])}
    {const P=[],I=[];for(let j=0;j<=24;j++){P.push(-1,j/24,0,1,j/24,0);if(j){const o=j*2;I.push(o-2,o-1,o,o-1,o+1,o)}}this.strahl=add(netz(s,'Strahl',P,I,{}),'strahl',['position'],['uHerz','uTon']);this.strahl.alphaIndex=26}
    this.lanzen(s);this.teile=[this.herz,this.klein,this.steig,this.strahl,this.lanze]
  }
  // a grown spindle of iron: seven faces that step in and out, one half tempered blue like the needle of a compass
  lanzen(s){
    const S=7,N=26,p=[],c=[],I=[],P=[];for(let j=0;j<=N;j++){const y=j/N*2-1,dick=Math.pow(1-Math.abs(y),.72)*.062+.0015;P.push(Array.from({length:S},(_,k)=>{const st=Math.floor((j+hash(k,1)*3)/3),r=dick*(1+.36*(hash(k,st,2)-.5)),a=(k+.35*(hash(k,5)-.5))/S*TAU;return[Math.cos(a)*r,y*.5,Math.sin(a)*r]}))}
    const farbe=(y,z)=>{const k=clamp(y*.5+.5+.10*(z-.5)),F=[[.10,.09,.10],[.20,.13,.07],[.46,.27,.08],[.40,.13,.16],[.20,.09,.36],[.07,.13,.42],[.12,.28,.50]],q=k*5.99,i=Math.floor(q),f=q-i;return F[i].map((v,n)=>mix(v,F[i+1][n],f))}
    for(let j=0;j<N;j++)for(let k=0;k<S;k++){const a=P[j][k],b=P[j][(k+1)%S],d=P[j+1][k],e=P[j+1][(k+1)%S],o=p.length/3;p.push(...a,...b,...d,...e);const g=.75+.5*hash(j,k,7);for(const q of[a,b,d,e])c.push(...farbe(q[1]*2,hash(j>>1,k,8)).map(v=>v*g),1);I.push(o,o+2,o+1,o+1,o+2,o+3)}
    const m=this.lanze=new Mesh('Lanzen',s),v=new VertexData(),n=[];VertexData.ComputeNormals(p,I,n);v.positions=p;v.indices=I;v.normals=n;v.colors=c;v.applyToMesh(m)
    const q=m.material=new PBRMaterial('Lanze',s);q.metallic=.72;q.roughness=.40;q.albedoColor=new Color3(1.5,1.5,1.5);q.backFaceCulling=false;q.twoSidedLighting=true;m.useVertexColors=true;m.hasVertexAlpha=false;m.alwaysSelectAsActiveMesh=true;m.isPickable=false;m.receiveShadows=false
    this.n=RINGE.reduce((a,r)=>a+r[0],0);this.M=new Float32Array(this.n*16);m.thinInstanceSetBuffer('matrix',this.M,16,false)
  }
  update(t){
    const w=this.w,h=w.him,c=w.cam.position,da=!w.tief&&Vector3.Distance(c,MAG.scale(1304+90))<1500;for(const m of this.teile)m.setEnabled(da);if(!da||!w.teil.alle)return
    const s=w.puls[0]/.052,puls=w.puls[0]<3.6&&s>-6&&(w.p0||!w.festerPuls)?s:null,schlag=((t*.42)%1),b=Math.exp(-(((schlag-.12)/.06)**2))+.65*Math.exp(-(((schlag-.36)/.08)**2)),wu=puls==null?0:smooth(puls,-6,0)*smooth(puls,34,8)
    const herz={x:Math.min(2.2,b+1.6*wu),y:t*.11,z:t,w:w.gel.zeit[3]},zu=puls==null?1:1-smooth(puls,-6,-1)*(1-smooth(puls,1.5,7)),ton={x:h.nacht,y:wu,z:zu,w:.35+.65*zu}
    for(const m of[this.herz.material,this.klein.material,this.steig.material,this.strahl.material]){w.teil.alle(m);m.setVector4('uHerz',herz);if(m!==this.herz.material)m.setVector4('uTon',ton)}
    const L=w.gel.feuer[0],k=MAG.scale(1304+KERN);L[0]=k.x;L[1]=k.y;L[2]=k.z;L[3]=Vector3.DistanceSquared(c,k)<400**2?15+7*herz.x:0
    let i=0;RINGE.forEach(([n,r,y,l,lehn,v],ri)=>{for(let j=0;j<n;j++,i++){
      const a=(j+.3*(hash(i,61)-.5))/n*TAU+t*v,g=l*(.72+.5*hash(i,62)),R=r*(1+.10*(hash(i,63)-.5)),o=X.scale(Math.cos(a)).add(Y.scale(Math.sin(a))),ta=Vector3.Cross(MAG,o)
      const d=puls==null?0:TAU*smooth(puls-1.2*ri-2.6*j/n,.2,7.5),nk=lehn*(.85+.3*hash(i,64))+.035*Math.sin(t*(.5+.2*hash(i,65))+i)+d,sx=.030*Math.sin(t*.37+i*2),A=MAG.scale(Math.cos(nk)).add(o.scale(Math.sin(nk))).add(ta.scale(sx)).normalize(),Q=Vector3.Cross(A,ta).normalize(),W=Vector3.Cross(Q,A),dr=t*.06*(hash(i,66)-.5)+i,B=Q.scale(Math.cos(dr)).add(W.scale(Math.sin(dr))),C=Vector3.Cross(B,A)
      const p=MAG.scale(1304+y+l*.18*(hash(i,67)-.5)+.9*Math.sin(t*.29+i*1.7)).add(o.scale(R)),m=this.M,e=i*16;m[e]=B.x*g;m[e+1]=B.y*g;m[e+2]=B.z*g;m[e+3]=0;m[e+4]=A.x*g;m[e+5]=A.y*g;m[e+6]=A.z*g;m[e+7]=0;m[e+8]=C.x*g;m[e+9]=C.y*g;m[e+10]=C.z*g;m[e+11]=0;m[e+12]=p.x;m[e+13]=p.y;m[e+14]=p.z;m[e+15]=1}})
    this.lanze.thinInstanceBufferUpdated('matrix')
  }
}
