// Rivers of sand in the air.  Over the magnetic equator the field lies flat, so iron sand that the wind lifts off one crest flies along the lines to the next one: braided streams overhead, from which a fine curtain keeps falling.
import {Vector3,Effect} from '@babylonjs/core'
import {hash,mix,smooth,clamp,TAU,MAG} from './kugel.js'
import {NOISE} from './shader.js'
import {netz,mat} from './teilchen.js'

Effect.ShadersStore.sandVertexShader=`precision highp float;uniform mat4 viewProjection;uniform vec3 eye;uniform float uZeit;uniform vec4 uPuls,uMag;attribute vec3 position;attribute vec4 tang,lage,mass;varying float vAb,vSink;varying vec4 vL;varying vec4 vM;varying vec3 vP;varying float vE;${NOISE}
void main(){vec3 U=normalize(position),T=tang.xyz,S=normalize(cross(T,U));float hin=(uPuls.x-acos(clamp(dot(U,uMag.xyz),-1.,1.)))*uMag.w;vAb=uPuls.y*smoothstep(-20.,60.,hin)*smoothstep(1300.,760.,hin);float sink=uPuls.y*pow(smoothstep(60.,1000.,hin),1.6)*smoothstep(1900.,1300.,hin);vSink=sink;float e=tang.w,s=lage.x,k=lage.y,w=mass.x*(.45+.75*smoothstep(0.,.25,k)+1.1*smoothstep(.80,1.,k));vec3 p=position;
  float a=s*.13-uZeit*1.1+lage.w*40.,b=s*.071-uZeit*.63+lage.w*70.;p+=(S*(sin(a)*.8+sin(b)*1.1)+U*(sin(b*1.3+1.)*.55+sin(a*.7)*.35))*smoothstep(0.,.18,k)*smoothstep(1.,.85,k);
  if(lage.z<.5)p+=normalize(S+U*.55*sin(s*.10-uZeit*.7+lage.w*20.))*e*w;else if(lage.z<1.5)p+=normalize(U-S*.45*sin(s*.12-uZeit*.5+lage.w*9.))*e*w*.55;else p-=U*(e*.5+.5)*mass.z-T*(e*.5+.5)*mass.z*.35*(1.-vAb)+U*(.5-.5*e)*mass.z*sink;
  if(lage.z<1.5)p-=U*vAb*mass.z*.55;   // when the wave has turned the field over, nothing carries the sand: it comes down all at once
  vE=e;vL=lage;vM=mass;vP=p;gl_Position=viewProjection*vec4(p,1.);}`
Effect.ShadersStore.sandFragmentShader=`precision highp float;varying float vAb,vSink;uniform vec3 eye,uSonne,uHell,uGrund,uNebel;uniform float uZeit,uDichte;varying vec4 vL,vM;varying vec3 vP;varying float vE;${NOISE}
float korn(vec2 q){vec2 i=floor(q),f=fract(q)-.5;float h=h21(i);f+=(vec2(h,h21(i+7.3))-.5)*.6;return step(.45,h21(i+3.1))*smoothstep(.34,.05,length(f*vec2(1.,.55)));}
void main(){float s=vL.x,k=vL.y,ph=vL.w,t=uZeit,d=distance(vP,eye),L=vM.y,a,g=0.;
  float z=t*.058+ph*9.-vM.w,f=fract(z)*1.9,da=smoothstep(f-.02,f-.30,k)*smoothstep(f-1.28,f-.95,k);   // a stream sets out from its crest, reaches the next one, and runs dry from behind
  if(vL.z<1.5){float x=vE*vM.x,l=s-t*8.5,b=.5*vn(vec2(vE*2.2+ph*30.,l*.11))+.5*vn(vec2(vE*7.+ph*11.,l*.33)),n=smoothstep(60.,14.,d);
    if(n>.01)g=n*max(korn(vec2(x*9.,l*3.1)),korn(vec2(x*17.+4.,(s-t*10.5)*6.)));
    float c=(1.-vE*vE);a=c*c*(1.-.97*vAb)*(smoothstep(.30,.78,b)*mix(.85,.42,n)+g*.8*smoothstep(.2,.55,b));}
  else{float y=vE*.5+.5,x=s*1.;float str=1.,st=vn(vec2(x*2.6+ph*20.,y*vM.z*.35-t*2.4))*.6+vn(vec2(x*9.,y*vM.z*.8-t*4.1))*.4;if(vAb>.01){float yy=y*vM.z,fa=vn(vec2(x*7.+ph*9.,yy*.55-t*3.2))*.55+vn(vec2(x*23.,yy*1.3-t*6.5))*.45;float ob=vn(vec2(x*.9+ph*31.,t*.35))*.6+vn(vec2(x*3.7,ph*7.))*.4;str=mix(1.,smoothstep(.30,.66,vn(vec2(x*.42+ph*13.,t*.12+y*.5))*.62+vn(vec2(x*1.7+.8*y,ph*3.))*.38)*smoothstep(.02,.30,y-.34*ob*(1.-vSink)),vAb);g=max(korn(vec2(x*15.,yy*.95-t*7.)),korn(vec2(x*29.+3.,yy*1.7-t*12.)))*smoothstep(70.,20.,d)*vAb;st=mix(st,fa*1.12+.35*g,vAb);}
    a=str*smoothstep(.48,.85,st)*mix((1.-y)*(1.-y)*.42*(1.-vSink),.95*(1.-vSink*vSink),vAb)*smoothstep(0.,.1,k)*smoothstep(1.,.9,k);}
  a*=da*smoothstep(0.,.05,k)*smoothstep(1.,.93,k)*smoothstep(.6,3.5,d);if(a<.004)discard;
  float gl=pow(vn(vec2(vE*31.+ph*50.,(s-t*8.5)*2.7)),5.),mu=max(dot(normalize(vP-eye),uSonne),0.);vec3 c=mix(vec3(.20,.10,.09),vec3(1.02,.58,.24),.34+.45*g+1.8*gl)*(uHell*(.62+1.1*pow(mu,6.))+uGrund*.9)+vec3(1.0,.46,.13)*vAb*(.10+.9*g+1.6*gl);
  float nb=exp(-d*d*uDichte*uDichte);gl_FragColor=vec4(mix(uNebel,c,nb),clamp(a,0.,.92));}`

export class Sand{
  constructor(w){
    this.w=w;const E=w.erde,R=E.R,M=new Vector3(...E.p.mitte.wueste),O=Vector3.Cross(new Vector3(0,1,0),M).normalize(),N=Vector3.Cross(M,O),h=d=>E.height(d),list=[],mitten=[],P=[],T=[],L=[],W=[],I=[]
    const geh=(d,m,q)=>d.add(q.scale(m/R)).normalize()
    const nordOf=d=>MAG.subtract(d.scale(Vector3.Dot(MAG,d))).normalize(),kamm=(d,von,bis)=>{const no=nordOf(d);let b=null;for(let m=von;m<=bis;m+=2.5){const q=geh(d,m,no),y=h(q);if(!b||y>b[1])b=[m,y,q]}return b}
    for(let i=0;i<2600&&list.length<110;i++){                       // a river starts on a crest and leaps from dune to dune as far as crests are within reach
      const r=660*Math.sqrt(hash(i,201)),a=hash(i,202)*TAU,d=geh(geh(M,Math.cos(a)*r,O),Math.sin(a)*r,N);if(E.biome(d)!=='wueste')continue
      const ph=hash(i,203),breit=1.2+2.2*hash(i,204)**2,zahl=1+Math.floor(3.4*hash(i,205));let A=kamm(d,-24,24)
      for(let hop=0;hop<7;hop++){
        const B=kamm(A[2],-86,-34),l=-B[0],nord=nordOf(A[2]),tal=Math.min(...[.3,.5,.7].map(k=>h(geh(A[2],-l*k,nord))));if(Math.min(A[1],B[1])-tal<4.5||l>84||l<36||E.biome(B[2])!=='wueste'||list.some(q=>Vector3.Distance(q,A[2])*R<19))break
        list.push(A[2]);const H=l*(.12+.15*hash(i,hop,206)),n=26,quer=Vector3.Cross(nord,A[2]).normalize()
        mitten.push(geh(A[2],-l*.5,nord).scale(R+mix(A[1],B[1],.5)+H*.7));for(let z=0;z<zahl;z++){const off=(z-(zahl-1)/2)*breit*2.6+2*hash(i,z,207),Q=[],br=breit*(.6+.7*hash(i,z,208));for(let j=0;j<=n;j++){const k=j/n,c=geh(geh(A[2],-l*k,nord),off*(.25+Math.sin(Math.PI*k)),quer);Q.push(c.scale(R+Math.max(mix(A[1],B[1],k)+H*(1+.30*z)*Math.pow(Math.sin(Math.PI*Math.min(1,k*1.04)),.85)-.3,h(c)+(k<.04||k>.94?-.3:.6))))}
          for(const typ of[0,1,2]){let s=hop*60;for(let j=0;j<=n;j++){if(j)s+=Vector3.Distance(Q[j],Q[j-1]);const t=Q[Math.min(n,j+1)].subtract(Q[Math.max(0,j-1)]).normalize(),o=P.length/3,fall=Q[j].length()-R-h(Q[j].normalizeToNew());for(const e of[-1,1]){P.push(Q[j].x,Q[j].y,Q[j].z);T.push(t.x,t.y,t.z,e);L.push(s,j/n,typ,(ph+z*.013)%1);W.push(br,l,Math.max(.2,fall),hop*.526)}if(j)I.push(o-2,o-1,o,o-1,o+1,o)}}}
        A=[0,B[1],B[2]]}}
    this.list=list;this.mitten=mitten;const m=this.netz=netz(w.scene,'Sandfluss',P,I,{tang:[T,4],lage:[L,4],mass:[W,4]});m.alphaIndex=30;m.material=mat(w.scene,'sand',['position','tang','lage','mass'],['uPuls','uMag']);this.mitte=M.scale(R)
  }
  update(){const w=this.w,da=!w.tief&&Vector3.DistanceSquared(w.cam.position,this.mitte)<1300**2;this.netz.setEnabled(da);if(da&&w.teil.alle){const m=this.netz.material;w.teil.alle(m);m.setVector4('uPuls',{x:w.puls[0],y:w.puls[1],z:0,w:0});m.setVector4('uMag',{x:MAG.x,y:MAG.y,z:MAG.z,w:w.erde.R})}
    if(!da)this.nah=0;else if(!(this.takt=((this.takt??0)+1)%20)){let b=60;for(const q of this.mitten)b=Math.min(b,Vector3.Distance(q,w.cam.position));this.nah=(1-b/60)**2}}
}
