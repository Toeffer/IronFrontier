// The throat at the magnetic north pole.  All lines of the field run together here and go down into the planet: a crater with a winding way, in its floor the mouth of a shaft, and far below, in the very middle of the planet, a heart of hot iron that wears the field of the whole planet, filings that fall upwards, and lances that hover above the rim and spread like the hair of a magnet.
import {Vector3,Effect,ShaderMaterial,Mesh,VertexData,Constants,PBRMaterial,Color3} from '@babylonjs/core'
import {hash,mix,smooth,clamp,rausch,TAU,MAG,LOCH,rohr} from './kugel.js'
import {NOISE,ANLASS} from './shader.js'
import {netz,mat,ecken} from './teilchen.js'

const X=Vector3.Cross(MAG,new Vector3(0,1,0)).normalize(),Y=Vector3.Cross(MAG,X),v3=v=>`vec3(${[v.x,v.y,v.z].map(q=>q.toFixed(6)).join(',')})`
const RK=330,RINGE=[[11,47,122,17,.20,.026],[14,78,160,26,.34,-.019],[17,118,212,38,.50,.0145]]   // lances: how many, radius, height, length, lean, speed
const ACHSEN=`const vec3 MM=${v3(MAG)},MX=${v3(X)},MY=${v3(Y)};`
Effect.ShadersStore.herzVertexShader=`precision highp float;uniform mat4 viewProjection;uniform vec4 uHerz;attribute vec3 position;varying vec3 vN,vP;${ACHSEN}
void main(){float w=uHerz.y,z=position.z,b=abs(z),e=sign(z),auf=.62+.055*uHerz.x,an=atan(position.y,position.x);vec3 k=position;float r=length(position.xy);
  if(b>.30){float u=(b-.30)/.70,zahn=pow(.5+.5*cos(an*11.+e*1.4),5.);k.z=e*(auf+u*.70-.30*zahn*exp(-u*9.)-.12*exp(-u*14.));k.xy*=(1.+.10*step(.55,fract(u*3.2))*(1.-u))*mix(1.12,1.,u);}
  else{float u=b/.30,zug=.5+.5*sin(uHerz.z*1.7+e*u*3.+an*2.),h=mix(.018+(.09+.06*uHerz.x)*pow(.5+.5*cos(e*u*17.-uHerz.z*.9),2.),.90,smoothstep(.70,.95,u));k.xy*=h/max(r,.001);k.z=e*auf*min(1.,u*1.42);}
  vN=position;vec3 q=vec3(k.x*cos(w)-k.y*sin(w),k.x*sin(w)+k.y*cos(w),k.z);vP=(MX*q.x+MY*q.y+MM*q.z)*${RK}.*(1.+.012*uHerz.x);gl_Position=viewProjection*vec4(vP,1.);}`
Effect.ShadersStore.herzFragmentShader=`precision highp float;uniform vec3 eye;uniform vec4 uHerz;varying vec3 vN,vP;${NOISE}
void main(){vec3 n=normalize(vN);float a=atan(n.y,n.x),b=n.z;float r=vn3(n*3.1+uHerz.z*.02),s=abs(vn3(vec3(n.xy*5.,n.z*2.2)+r*1.4)-.5)*2.,f=abs(vn3(vec3(n.xy*13.,n.z*4.)+7.)-.5)*2.;
  float hals=smoothstep(.31,.27,abs(b)),rille=exp(-abs(fract(a*11./6.2831+.5)-.5)*16.)*smoothstep(1.,.5,abs(b)),spalt=.55*exp(-s*11.)*smoothstep(1.02,.5,abs(b))+.55*rille+hals*(.05*r+3.0*smoothstep(.22,.19,abs(b)))+.5*smoothstep(.40,.31,abs(b))*(1.-hals);float pol=smoothstep(.62,1.,abs(b)),adern=exp(-abs(vn3(n*9.+vec3(0.,0.,uHerz.z*.03))-.5)*26.)+.6*exp(-abs(vn3(n*23.+3.)-.5)*20.);spalt+=pol*(.10+1.05*adern+1.7*pol*pol*(.55+.45*r));float rand=pow(1.-abs(dot(normalize(vP),normalize(eye-vP))),2.5);
  vec3 c=vec3(.030,.022,.030)*(1.+f)+vec3(4.2,1.05,.16)*spalt*(.55+.75*uHerz.x)+vec3(2.6,.42,.12)*rand*(1.-.97*hals)*(.25+.5*uHerz.x);gl_FragColor=vec4(c*uHerz.w,1.);}`
Effect.ShadersStore.kleinVertexShader=`precision highp float;uniform mat4 viewProjection;uniform vec3 eye;uniform vec4 uHerz,uTon;attribute vec3 position;attribute vec4 tang,lage;varying vec3 vL;varying float vX,vA;${ACHSEN}
vec3 welt(vec3 p){float w=uHerz.y*.6;return MX*(p.x*cos(w)-p.y*sin(w))+MY*(p.x*sin(w)+p.y*cos(w))+MM*p.z;}
void main(){float g=1.+(length(position)-1.)*uTon.z;vec3 p=welt(position)*g*${RK}.,z=p-eye,t=welt(tang.xyz);float d=length(z),b=max(1.1,d*.0030);p+=normalize(cross(t,z))*tang.w*b;vX=tang.w;vL=lage.xyz;vA=min(1.,1.6/b);gl_Position=viewProjection*vec4(p,1.);}`
Effect.ShadersStore.kleinFragmentShader=`precision highp float;uniform vec4 uHerz,uTon;varying vec3 vL;varying float vX,vA;
void main(){float z=fract(vL.x*.8-uHerz.z*(.05+.09*fract(vL.z*7.))+vL.z*9.),p=exp(-pow((z-.5)*9.,2.));vec3 c=mix(vec3(2.1,.62,.14),mix(vec3(1.25,.55,.30),vec3(.62,.38,1.05),vL.y),smoothstep(.0,.5,vL.y+.25));gl_FragColor=vec4(c*exp(-vX*vX*4.)*(1.-vX*vX)*smoothstep(.10,.42,abs(fract(vL.x*13.+vL.z*5.-uHerz.z*(.10+.16*vL.z))-.5))*(.10+1.5*p+.35*uHerz.x)*vA*uHerz.w*uTon.w,1.);}`
Effect.ShadersStore.steigVertexShader=`precision highp float;uniform mat4 viewProjection;uniform vec3 eye;uniform vec4 uHerz,uTon;attribute vec3 position;attribute vec4 saat;attribute vec2 uv;varying vec4 vS;${ACHSEN}
vec3 bahn(float q){float h=q*(.35+.65*q)*930.-500.,r=(2.+position.x*16.)*(1.+pow(max(h,0.)/210.,1.5)*1.6)*(1.+max(-h-60.,0.)*.004),a=position.y*6.2831+h*.006*(1.+saat.x);return MM*(1304.+h)+(MX*cos(a)+MY*sin(a))*r;}
void main(){float q=fract(position.z+uHerz.z*(.012+.012*saat.x));vec3 p=bahn(q),t=normalize(bahn(q+.004)-p),z=p-eye;float d=length(z),b=max(.018,d*.0010);p+=t*(uv.y-.5)*(.5+q*7.)*(1.+uTon.y*3.)+normalize(cross(t,z))*(uv.x-.5)*2.*b;
  vS=vec4(uv,saat.z,q);gl_Position=viewProjection*vec4(p,1.);}`
Effect.ShadersStore.steigFragmentShader=`precision highp float;uniform vec3 uHell,uGrund;uniform vec4 uHerz,uTon;varying vec4 vS;
void main(){float x=1.-abs(vS.x*2.-1.),y=sin(vS.y*3.14159),g=pow(.5+.5*sin(uHerz.z*(7.+11.*vS.z)+vS.z*80.),5.),q=vS.w;vec3 c=mix(vec3(.06,.05,.08),mix(vec3(.95,.62,.30),vec3(.55,.50,1.),step(.5,fract(vS.z*7.))),.12+.8*g)*(uHell+uGrund*.5);
  c+=vec3(3.4,.85,.14)*exp(-q*3.6)*(.6+.6*uHerz.x)*uHerz.w+vec3(.42,.34,1.2)*(uTon.x*(.25+g)+uTon.y*4.)*uHerz.w;gl_FragColor=vec4(c,x*y*smoothstep(0.,.05,q)*smoothstep(1.,.6,q)*.85);}`
Effect.ShadersStore.strahlVertexShader=`precision highp float;uniform mat4 viewProjection;uniform vec3 eye;attribute vec3 position;varying vec2 vQ;varying float vS;${ACHSEN}
void main(){float h=mix(-470.,650.,position.y);vec3 p=MM*(1304.+h),q=normalize(cross(MM,p-eye));vS=smoothstep(.10,.55,length(cross(normalize(p-eye),MM)));p+=q*position.x*(17.+pow(max(h,0.)/100.,1.5)*5.+max(-h-40.,0.)*.12);vQ=position.xy;gl_Position=viewProjection*vec4(p,1.);}`
Effect.ShadersStore.strahlFragmentShader=`precision highp float;uniform vec4 uHerz,uTon;varying vec2 vQ;varying float vS;${NOISE}
void main(){float x=vQ.x,y=vQ.y,f=.55+.45*vn(vec2(x*7.,y*5.-uHerz.z*.35))+.5*vn(vec2(x*19.,y*3.-uHerz.z*.6));vec3 c=mix(vec3(1.5,.40,.10),mix(vec3(.30,.85,.75),vec3(.45,.30,1.2),smoothstep(.2,.7,y)),smoothstep(.40,.60,y));
  gl_FragColor=vec4(c*f*exp(-x*x*5.)*(1.-x*x)*smoothstep(0.,.10,y)*smoothstep(1.,.60,y)*(uTon.x*.16+uTon.y*1.6+.10*smoothstep(.52,.25,y)*(.4+uHerz.x))*vS*uHerz.w,1.);}`

// The wall of the shaft and the cavern around the heart, seen from inside: iron that stiffened in ribs along the field, lit from below by the heart and from above by the sky.
Effect.ShadersStore.schachtVertexShader=`precision highp float;uniform mat4 viewProjection;attribute vec3 position,normal;varying vec3 vP,vN;void main(){vP=position;vN=normal;gl_Position=viewProjection*vec4(position,1.);}`
Effect.ShadersStore.schachtFragmentShader=`precision highp float;uniform vec3 eye,uHell,uGrund;uniform vec4 uHerz,uTon;varying vec3 vP,vN;${NOISE}${ANLASS}${ACHSEN}
float rippe(vec3 p){float h=dot(p,MM),a=atan(dot(p,MY),dot(p,MX)),w=vn3(p*.021);float f=abs(fract(a*13.+2.6*w+.7*vn3(p*.09))-.5)*2.;return .55*f*f+.30*vn3(vec3(a*9.,h*.045,3.)*vec3(3.,1.,1.))+.22*vn3(p*.31)+.10*vn3(p*1.7);}
void main(){float d=distance(vP,eye),tief=${LOCH.oben.toFixed(1)}+1304.-dot(vP,MM),e=.05+d*.0016;vec3 n=normalize(vN),V=normalize(eye-vP);float b=rippe(vP);n=normalize(n-(vec3(rippe(vP+vec3(e,0.,0.)),rippe(vP+vec3(0.,e,0.)),rippe(vP+vec3(0.,0.,e)))-b)/e*mix(.55,5.,smoothstep(20.,400.,d)));
  float schlag=.55+.45*uHerz.x,r=length(vP),nah=smoothstep(760.,430.,r),ob=exp(-max(tief,0.)/26.);vec3 zu=-vP/max(r,1.),fels=mix(vec3(.050,.042,.052),anlass(clamp(.18+.5*b+.35*(vn3(vP*.013)-.5),0.,1.))*.34,.55)*(.35+1.1*b);
  float hl=pow(max(dot(n,zu)*.5+.5,0.),2.)*(.10+1.25*smoothstep(0.,560.,tief)),wo=smoothstep(.42,.66,vn3(vP*.012+7.))*smoothstep(90.,460.,tief),a1=abs(vn3(vP*.055+b*.5+vec3(0.,0.,uHerz.z*.010))-.5),a2=abs(vn3(vP*.19+b*.8)-.5),strom=wo*(exp(-a1*70.)+.45*exp(-a1*11.)*exp(-a2*34.)+.10*exp(-a1*9.)),gross=.30+1.15*smoothstep(.25,.75,vn3(vP*.0085+3.));
  vec3 c=fels*(vec3(3.6,1.05,.24)*hl*schlag*1.5*gross+vec3(.42,.34,1.1)*(uTon.x*.25+uTon.y*3.)*(.3+.7*exp(-tief/300.)))*uHerz.w+fels*(uHell*max(dot(n,MM)*.5+.5,0.)+uGrund*.4)*ob*2.2+mix(vec3(2.4,.30,.03),vec3(4.4,1.9,.42),min(1.,strom))*strom*(.45+.8*uHerz.x)*uHerz.w;
  c+=vec3(1.3,.34,.07)*(1.-exp(-d*.0011))*smoothstep(30.,620.,tief)*schlag*.20*uHerz.w;gl_FragColor=vec4(c,1.);}`

export class Schlund{
  achse=MAG.asArray()
  constructor(w){
    this.w=w;const s=w.scene,add=(m,name,at,un)=>{m.material=mat(s,name,at,un);m.material.alphaMode=Constants.ALPHA_ONEONE;m.alphaIndex=34;return m}
    {const m=Mesh.CreateSphere('Herz',48,2,s),q=m.material=new ShaderMaterial('herz',s,'herz',{attributes:['position'],uniforms:['viewProjection','eye','uHerz']});q.backFaceCulling=false;m.alwaysSelectAsActiveMesh=true;m.isPickable=false;this.herz=m}
    this.schacht=this.wand(s)
    {const P=[],T=[],L=[],I=[];for(let i=0;i<34;i++){const ph=i*2.39996,q=1.12+1.05*Math.pow(hash(i,91),1.3),N=40,a0=Math.asin(Math.sqrt(.97/q));let l=0,v=null;for(let j=0;j<=N;j++){const pt=j=>{const a=mix(a0,Math.PI-a0,j/N),r=q*Math.sin(a)**2;return new Vector3(Math.sin(a)*Math.cos(ph)*r,Math.sin(a)*Math.sin(ph)*r,Math.cos(a)*r)},p=pt(j),t=pt(j+.5).subtract(pt(j-.5)).normalize(),o=P.length/3;if(v)l+=Vector3.Distance(p,v);v=p;for(const e of[-1,1]){P.push(p.x,p.y,p.z);T.push(t.x,t.y,t.z,e);L.push(l,smooth(p.length(),1.1,2.6),hash(i,92),0)}if(j)I.push(o-2,o-1,o,o-1,o+1,o)}}
      this.klein=add(netz(s,'Kleinfeld',P,I,{tang:[T,4],lage:[L,4]}),'klein',['position','tang','lage'],['uHerz','uTon'])}
    {const n=1500,P=[],S=[],U=[],I=[];for(let i=0;i<n;i++){const p=[Math.sqrt(hash(i,94)),hash(i,95),hash(i,96)],q=[hash(i,97),hash(i,98),hash(i,99),0];for(const e of ecken){P.push(...p);S.push(...q);U.push(...e)}const o=i*4;I.push(o,o+1,o+2,o,o+2,o+3)}
      const m=this.steig=netz(s,'Steigende',P,I,{saat:[S,4],uv:[U,2]});m.alphaIndex=35;m.material=mat(s,'steig',['position','saat','uv'],['uHerz','uTon'])}
    {const P=[],I=[];for(let j=0;j<=24;j++){P.push(-1,j/24,0,1,j/24,0);if(j){const o=j*2;I.push(o-2,o-1,o,o-1,o+1,o)}}this.strahl=add(netz(s,'Strahl',P,I,{}),'strahl',['position'],['uHerz','uTon']);this.strahl.alphaIndex=26}
    this.lanzen(s);this.teile=[this.herz,this.schacht,this.klein,this.steig,this.strahl,this.lanze]
  }
  // the wall turned around the axis: a lip in the floor of the crater, the shaft that widens, then the hollow in which the heart hangs
  wand(s){
    const A=120,J=[],P=[],I=[],N=[];for(let i=0;i<=70;i++)J.push([rohr(-560*(i/70)**1.5),-560*(i/70)**1.5]);J.unshift([LOCH.r+2.6,-.5],[LOCH.r+1.5,.55],[LOCH.r+.5,.6]);
    const r0=Math.hypot(1304+LOCH.oben-560,J.at(-1)[0]),a0=Math.asin(J.at(-1)[0]/r0);for(let i=1;i<=60;i++){const a=mix(a0,Math.PI,i/60);J.push([Math.sin(a)*r0,Math.cos(a)*r0-1304-LOCH.oben])}
    for(const[j,[r,h]]of J.entries())for(let i=0;i<=A;i++){const a=i%A/A*TAU,t=smooth(-h,0,60),k=1+t*(.045*Math.sin(a*3+1+h*.013)+.030*Math.sin(a*7+2+h*.021)+.022*Math.sin(a*13+h*-.034)+.05*(rausch(h*.05,85)-.5))+.05*(1-t)*(hash(i%A,3,5)-.5)*(j>2),q=MAG.scale(1304+LOCH.oben+h).add(X.scale(Math.cos(a)*r*k)).add(Y.scale(Math.sin(a)*r*k));P.push(q.x,q.y,q.z);if(j&&i){const o=j*(A+1)+i;I.push(o-A-2,o-1,o-A-1,o-A-1,o-1,o)}}
    VertexData.ComputeNormals(P,I,N);{const v=new Vector3(N[90*(A+1)*3],N[90*(A+1)*3+1],N[90*(A+1)*3+2]),p=new Vector3(P[90*(A+1)*3],P[90*(A+1)*3+1],P[90*(A+1)*3+2]);if(Vector3.Dot(v,p)>0)for(let i=0;i<N.length;i++)N[i]=-N[i]}   // towards the heart
    for(let j=0;j<J.length;j++)for(let a=0;a<3;a++){const o=j*(A+1)*3+a,m=(N[o]+N[o+A*3])/2;N[o]=N[o+A*3]=m}
    const m=new Mesh('Schacht',s),v=new VertexData();v.positions=P;v.indices=I;v.normals=N;v.applyToMesh(m);const q=m.material=new ShaderMaterial('schacht',s,'schacht',{attributes:['position','normal'],uniforms:['viewProjection','eye','uHell','uGrund','uHerz','uTon','uZeit','uSonne','uNebel','uDichte','world']});q.backFaceCulling=false;m.alwaysSelectAsActiveMesh=true;m.isPickable=false;return m}
  // The beat of the heart, counted: it never comes quite on time, and now and then it waits
  takt(t){return t*.27+1.5*rausch(t*.09,81)}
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
    const s=w.puls[0]/.052,puls=w.puls[0]<3.6&&s>-6&&(w.p0||!w.festerPuls)?s:null,n=this.takt(t),schlag=n-Math.floor(n),b=(.7+.6*hash(Math.floor(n),82))*Math.exp(-(((schlag-.14)/.07)**2))+(.35+.5*hash(Math.floor(n),83))*Math.exp(-(((schlag-.36-.08*hash(Math.floor(n),84))/.09)**2)),wu=puls==null?0:smooth(puls,-6,0)*smooth(puls,34,8)
    const herz={x:Math.min(2.2,b+1.6*wu),y:t*.012,z:t,w:w.gel.zeit[3]},zu=puls==null?1:1-smooth(puls,-6,-1)*(1-smooth(puls,1.5,7)),ton={x:h.nacht,y:wu,z:zu,w:.35+.65*zu}
    for(const m of[this.herz.material,this.schacht.material,this.klein.material,this.steig.material,this.strahl.material]){w.teil.alle(m);m.setVector4('uHerz',herz);if(m!==this.herz.material)m.setVector4('uTon',ton)}
    const L=w.gel.feuer[0],k=MAG.scale(1304+LOCH.oben-3);L[0]=k.x;L[1]=k.y;L[2]=k.z;L[3]=Vector3.DistanceSquared(c,k)<400**2?11+6*herz.x:0
    let i=0;RINGE.forEach(([n,r,y,l,lehn,v],ri)=>{for(let j=0;j<n;j++,i++){
      const a=(j+.3*(hash(i,61)-.5))/n*TAU+t*v,g=l*(.72+.5*hash(i,62)),R=r*(1+.10*(hash(i,63)-.5)),o=X.scale(Math.cos(a)).add(Y.scale(Math.sin(a))),ta=Vector3.Cross(MAG,o)
      const d=puls==null?0:TAU*smooth(puls-1.2*ri-2.6*j/n,.2,7.5),nk=lehn*(.85+.3*hash(i,64))+.035*Math.sin(t*(.5+.2*hash(i,65))+i)+d,sx=.030*Math.sin(t*.37+i*2),A=MAG.scale(Math.cos(nk)).add(o.scale(Math.sin(nk))).add(ta.scale(sx)).normalize(),Q=Vector3.Cross(A,ta).normalize(),W=Vector3.Cross(Q,A),dr=t*.06*(hash(i,66)-.5)+i,B=Q.scale(Math.cos(dr)).add(W.scale(Math.sin(dr))),C=Vector3.Cross(B,A)
      const p=MAG.scale(1304+y+l*.18*(hash(i,67)-.5)+.9*Math.sin(t*.29+i*1.7)).add(o.scale(R)),m=this.M,e=i*16;m[e]=B.x*g;m[e+1]=B.y*g;m[e+2]=B.z*g;m[e+3]=0;m[e+4]=A.x*g;m[e+5]=A.y*g;m[e+6]=A.z*g;m[e+7]=0;m[e+8]=C.x*g;m[e+9]=C.y*g;m[e+10]=C.z*g;m[e+11]=0;m[e+12]=p.x;m[e+13]=p.y;m[e+14]=p.z;m[e+15]=1}})
    this.lanze.thinInstanceBufferUpdated('matrix')
  }
}
