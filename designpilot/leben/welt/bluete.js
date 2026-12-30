// The ground answers whoever walks on it: every few seconds iron filings rise somewhere ahead and draw the lines of a small field, as a bundle of arches along the big one,
// as a fountain or as a twisted rope.  Then the field tears, a spark runs through it, and the filings fall.  Where and what depends only on the place and the time.
import {Vector3,Effect} from '@babylonjs/core'
import {hash,MAG,smooth} from './kugel.js'
import {NOISE,ANLASS} from './shader.js'
import {netz,mat} from './teilchen.js'

const N=4600,LINIEN=52,LEBEN=17,PAUSE=5
Effect.ShadersStore.blueteVertexShader=`precision highp float;uniform mat4 viewProjection;uniform vec3 eye,uOrt,uX,uY,uZ;uniform vec4 uArt;uniform float uZeit;attribute vec3 position;attribute vec4 saat;attribute vec2 uv;varying vec3 vP,vN;varying vec4 vS;${NOISE}
// a point of line l at u (0..1), already swollen to its present size
vec3 linie(float l,float u,float art,float g,float t){float h=fract(l*7.13+.17),r=mix(.30,1.,sqrt(h));
  if(art<.5){float th=u*3.14159,w=(l-.5)*2.7+.10*sin(t*1.3+l*30.),q=r*pow(sin(th),2.);return vec3(q*cos(th)*1.25,q*sin(th)*cos(w),q*sin(th)*sin(w))*g;}
  if(art<1.5){float th=u*1.62,w=l*6.28318*13.+t*.10,q=r*pow(sin(th),2.)*1.5;return vec3(q*sin(th)*cos(w),q*cos(th)*1.45,q*sin(th)*sin(w))*g;}
  float w=l*6.28318*5.+u*7.5+t*.7,q=.10+.16*r*(1.-.6*u)+.55*pow(u,5.)*r+.20*exp(-u*9.);return vec3(q*cos(w),u*1.75*(.7+.3*r),q*sin(w))*vec3(min(g*1.3,1.),g,min(g*1.3,1.));}
void main(){float L=uArt.w,art=uArt.y,t=uZeit,s=saat.y,g=smoothstep(0.,.34,L-.10*saat.x);g=g*(1.+.10*sin(L*16.)*(1.-L));float ab=max(0.,L-.78-.05*saat.z)/.15;   // grown, torn, fallen
  float u=clamp(s+.012*sin(t*2.+saat.x*40.),.004,.996);vec3 p=linie(saat.x,u,art,g,t),d=normalize(linie(saat.x,min(u+.012,1.),art,g,t)-linie(saat.x,max(u-.012,0.),art,g,t)+vec3(1e-4,0.,0.));
  vec3 r=vec3(h21(saat.xy*97.),h21(saat.yz*83.),h21(saat.zw*71.))*2.-1.;p+=r*vec3(.045,.030,.045)*(1.+2.*(1.-g))+r*vec3(.55,.0,.55)*(1.-smoothstep(0.,.30,g));
  p*=uArt.x;float fall=ab*ab*9.;p+=r*vec3(1.4,.0,1.4)*ab*uArt.x*.4;p.y=max(p.y-fall,.0);d=normalize(mix(d,normalize(r+vec3(0.,-.4,0.)),clamp(ab*.9,0.,.7)));float liegt=1.-smoothstep(.0,.10,p.y);d=normalize(mix(d,normalize(vec3(1.,.04,.16*r.z)),liegt*step(.001,ab)+liegt*(1.-g)));
  p.y+=.012+.02*saat.w;vec3 P=uOrt+uX*p.x+uY*p.y+uZ*p.z,D=uX*d.x+uY*d.y+uZ*d.z,V=normalize(P-eye),X=normalize(cross(V,D)+1e-5);float da=smoothstep(0.,.05,L)*smoothstep(1.,.95,L),lg=(.10+.20*saat.w)*mix(.30,1.,smoothstep(4.,22.,distance(P,eye)))*mix(.75,1.25,saat.z)*da*(.45+.17*uArt.x)*(1.-.45*min(ab,1.));
  P+=D*uv.y*lg+X*uv.x*lg*.115;vP=P;vN=normalize(-V*.75+X*uv.x*.9);vS=vec4(u,saat.x,L,p.y);gl_Position=viewProjection*vec4(P,1.);}`
Effect.ShadersStore.blueteFragmentShader=`precision highp float;uniform vec3 eye,uHell,uGrund,uNebel,uSonne,uLicht;uniform vec4 uArt;uniform float uZeit,uDichte,uNacht;varying vec3 vP,vN;varying vec4 vS;${NOISE}${ANLASS}
void main(){vec3 n=normalize(vN),U=normalize(vP);float ton=clamp(waerme(vP)+.45*(vS.x-.5)*(vS.x-.5)*4.-.20+.2*(vS.y-.5),0.,1.);vec3 c=mix(vec3(.105,.10,.135),anlass(ton)*.85,.42);float so=max(dot(n,uSonne),0.),h=pow(max(dot(normalize(uSonne+normalize(eye-vP)),n),0.),42.);
  c=c*(mix(uGrund,uHell,.5+.5*dot(n,U))*.85+uLicht*so*.40)+uLicht*h*1.1*mix(vec3(1.),anlass(ton)*2.2,.5);
  float riss=exp(-pow((vS.z-.785)*34.,2.)),lauf=pow(.5+.5*cos(6.28318*(vS.x*1.5-uZeit*.55+vS.y*5.)),26.);c+=mix(vec3(.42,.28,1.35),vec3(.20,1.05,1.10),fract(vS.y*9.))*(lauf*(.10+1.25*uNacht)*smoothstep(.12,.3,vS.z)*smoothstep(.78,.70,vS.z)+riss*(1.1+2.2*uNacht));   // a light goes along each line, faint by day
  float d=distance(vP,eye);gl_FragColor=vec4(mix(uNebel,c,exp(-pow(d*uDichte,2.))),1.);}`

export class Bluete{
  constructor(w){this.w=w;const P=[],S=[],U=[],I=[]
    for(let i=0;i<N;i++){const l=(Math.floor(hash(i,1)*LINIEN)+.5)/LINIEN;for(const e of[[0,1],[.5,.12],[0,-1],[-.5,.12]]){P.push(0,0,0);S.push(l,(i+hash(i,2))/N,hash(i,3),hash(i,4));U.push(...e)}const o=i*4;I.push(o,o+1,o+2,o,o+2,o+3)}
    this.b=[0,1].map(i=>{const m=netz(w.scene,'Bluete'+i,P,I,{saat:[S,4],uv:[U,2]}),q=m.material=mat(w.scene,'bluete',['position','saat','uv'],['uOrt','uX','uY','uZ','uArt','uLicht','uNacht']);q.needAlphaBlending=()=>false;q.alpha=1;q.disableDepthWrite=false;m.setEnabled(false);return{m,q,art:{x:0,y:0,z:0,w:0},n:null}})}
  // where the next one rises: ahead, but beside the way, on dry level ground, a few strides or a stone's throw away
  suche(b,n,k){const w=this.w,E=w.erde,c=w.cam.position,u=c.normalizeToNew(),f=w.cam.getDirection(new Vector3(0,0,-1));f.subtractInPlace(u.scale(Vector3.Dot(f,u)));b.n=n;b.da=false;if(hash(n,k,9)>.26||f.lengthSquared()<.02||c.length()-E.R-E.height(u)>32||Vector3.Dot(u,MAG)>.992)return;f.normalize();const s=Vector3.Cross(u,f),tiere=[];for(const H of w.leben.aktiv.values())if(H)for(const a of H.list.flatMap(a=>a.list?a.list.map(q=>q.a):[a]))if(a.lokal)tiere.push(H.ort.point(...a.lokal))   // never in the middle of a herd
    for(let i=0;i<7;i++){const z=hash(n*31+i,k,1)-.5,a=z*.70+Math.sign(z)*.34,r=13+13*hash(n*31+i,k,2),g=(2.4+4.0*Math.pow(hash(n*31+i,k,3),1.3))*Math.min(1,r/14),p=c.add(f.scale(Math.cos(a)*r)).add(s.scale(Math.sin(a)*r)).normalize(),h=E.height(p);if(h<.35)continue
      const N0=Vector3.Cross(MAG,p).normalize(),X=Vector3.Cross(p,N0),e=1.5,hx=E.height(p.add(X.scale(e/E.R)).normalize()),hz=E.height(p.add(N0.scale(e/E.R)).normalize());if(Math.hypot(hx-h,hz-h)/e>.42)continue
      const Y=p.subtract(X.scale((hx-h)/e)).subtract(N0.scale((hz-h)/e)).normalize(),x=X.subtract(Y.scale(Vector3.Dot(X,Y))).normalize(),ort=p.scale(E.R+h);if(tiere.some(q=>Vector3.Distance(q,ort)<7+g)||Vector3.Distance(w.pos,ort)<5+g)continue;w.fest.umgebung(ort);if(w.fest.stoss(ort.add(p.scale(1.2)),1.1))continue
      b.da=true;b.ort=ort;b.art.x=g;b.art.y=Math.floor(hash(n*31+i,k,4)*3);b.q.setVector3('uOrt',ort);b.q.setVector3('uX',x);b.q.setVector3('uY',Y);b.q.setVector3('uZ',Vector3.Cross(x,Y));return}}
  update(t){const w=this.w,T=(LEBEN+PAUSE),c=w.cam.position;if(!w.teil.alle||!w.fest)return;const B=w.gel.blitz;B[3]=0
    if(this.wunsch){const[x,art]=this.wunsch,b=this.b[0],k=Math.round(c.x+c.z*3);for(let m=0;m<90;m++){this.suche(b,m*2,k);if(b.da&&b.art.y===art&&b.art.x>4){this.platz=m+(x-t)/T;break}}this.wunsch=null;for(const q of this.b)q.n=null}   // a picture may wait for one of a certain shape: [seconds since it began, shape]
    this.b.forEach((b,i)=>{const x=t/T+i*.5+(this.platz??0),n=Math.floor(x)*2+i,L=(x-Math.floor(x))*T/LEBEN;if(b.n!==n)this.suche(b,n,Math.round(c.x+c.z*3));const an=b.da&&L<1&&!w.tief;b.m.setEnabled(an);if(!an)return
      b.art.w=L;w.teil.alle(b.q);const h=w.him,L0=w.sonne;b.q.setVector4('uArt',b.art);b.q.setVector3('uSonne',L0.direction.scale(-1));b.q.setVector3('uLicht',new Vector3(L0.diffuse.r,L0.diffuse.g,L0.diffuse.b).scale(L0.intensity*.32));b.q.setFloat('uNacht',h.nacht??0)
      const nz=h.nacht??0,k=.5*nz*smooth(L,.12,.3)*(1-smooth(L,.7,.79))+(.8+4*nz)*Math.exp(-Math.pow((L-.785)*34,2));if(k>B[3]){const p=b.ort,s=1+b.art.x*.45/p.length();B[0]=p.x*s;B[1]=p.y*s;B[2]=p.z*s;B[3]=k}})}
  neu(d,wunsch){this.wunsch=wunsch;this.platz=hash(Math.round(d.x*5e4),Math.round(d.y*5e4),Math.round(d.z*5e4));for(const b of this.b)b.n=null}   // a picture starts at the hour of its own place
}
