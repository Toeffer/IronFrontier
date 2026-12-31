// The ground answers whoever walks on it: every few seconds iron filings rise somewhere ahead and draw the lines of a small field, as a bundle of arches along the big one,
// as a fountain or as a twisted rope.  Then the field tears, a spark runs through it, and the filings fall.  Where and what depends only on the place and the time.
import {Vector3,Effect} from '@babylonjs/core'
import {hash,mix,MAG,smooth,wetter} from './kugel.js'
import {NOISE,ANLASS} from './shader.js'
import {netz,mat} from './teilchen.js'

const N=4600,LINIEN=52,TAKT=27   // one place rises at most once in this many seconds; how long it lives and when it begins is up to each
Effect.ShadersStore.blueteVertexShader=`precision highp float;uniform mat4 viewProjection;uniform vec3 eye,uOrt,uX,uY,uZ;uniform vec4 uArt,uForm,uForm2;uniform float uZeit;attribute vec3 position;attribute vec4 saat;attribute vec2 uv;varying vec3 vP,vN;varying vec4 vS;${NOISE}
// uForm = (number of this blossom, how many of the lines it has, how wide it is, how far it leans to one side), uForm2 = (wind along, wind across, how evenly its lines grow, twist)
float ru(float x,float y){return vn(vec2(x,y+uForm.x*173.))-.5;}
// a point of line l at u (0..1), already swollen to its present size.  Every line has its own height and width, grows at its own time and breathes for itself
vec3 linie(float l,float u,float art,float g,float t){float h=h21(vec2(l*977.,uForm.x*631.)),h2=h21(vec2(l*577.,uForm.x*431.+7.)),r=mix(.22,1.,sqrt(h))*(1.+.34*ru(t*.33,l*61.)+.16*ru(t*1.1,l*37.+5.)),br=uForm.z*(.75+.5*h2);
  if(art<.5){float th=u*3.14159,w=(h2-.5)*2.9*(.5+uForm.y)+uForm.w*.5+.9*ru(t*.41,l*83.),q=r*pow(sin(th),2.);vec3 p=vec3(q*cos(th)*1.25*br,q*sin(th)*cos(w),q*sin(th)*sin(w));p.x+=p.y*(uForm.w*.8+.35*ru(t*.27,l*29.))+(h2-.5)*.35;return p*g;}
  if(art<1.5){float th=u*1.62,w=l*6.28318*13.+uForm.w*3.+1.3*ru(t*.23,l*47.),q=r*pow(sin(th),2.)*1.5;vec3 p=vec3(q*sin(th)*cos(w)*br,q*cos(th)*1.45/sqrt(br),q*sin(th)*sin(w)*br);p.xz+=vec2(uForm.w,uForm2.w-.5)*p.y*.35;return p*g;}
  float w=l*6.28318*5.+u*(3.5+8.*uForm2.w)+t*(.25+.7*uForm2.w)+1.6*ru(t*.37,3.),q=.10+.16*r*(1.-.6*u)+.55*pow(u,5.)*r*br+.20*exp(-u*9.);vec3 p=vec3(q*cos(w),u*1.75*(.55+.45*r),q*sin(w))*vec3(min(g*1.3,1.),g,min(g*1.3,1.));p.xz+=vec2(ru(t*.31+u*.8,9.),ru(t*.27+u*.8,15.))*u*u*.9*g;return p;}
void main(){float L=uArt.w,art=uArt.y,t=uZeit,s=saat.y,n0=floor(4.+uForm.y*48.),l=(floor(h21(vec2(saat.x*911.,uForm.x*877.+floor(saat.z*7.)))*n0)+.5)/n0,k1=h21(vec2(l*313.,uForm.x*199.)),k2=h21(vec2(l*719.,uForm.x*83.));   // the filings share themselves out among the lines there are
  float g=smoothstep(0.,.18+.26*k2,L-.30*k1*uForm2.z);g*=1.+.16*ru(t*.9,l*71.)*(1.-L);float ab=max(0.,L-.70-.15*k2-.05*saat.z)/.15;   // grown, torn, fallen: one line before the other
  float u=clamp(s+.035*ru(t*.8,saat.x*40.+saat.y*9.),.004,.996);vec3 p=linie(l,u,art,g,t),d=normalize(linie(l,min(u+.012,1.),art,g,t)-linie(l,max(u-.012,0.),art,g,t)+vec3(1e-4,0.,0.));
  p.xz+=uForm2.xy*p.y*p.y*.16;d.xz+=uForm2.xy*p.y*.32*d.y;d=normalize(d);   // the wind leans on it
  vec3 r=vec3(h21(saat.xy*97.),h21(saat.yz*83.),h21(saat.zw*71.))*2.-1.;p+=r*vec3(.045,.030,.045)*(1.+2.*(1.-g))+r*vec3(.55,.0,.55)*(1.-smoothstep(0.,.30,g));
  p*=uArt.x;float fall=ab*ab*9.;p+=(r*vec3(1.4,.0,1.4)+vec3(uForm2.x,0.,uForm2.y)*1.6)*ab*uArt.x*.4;p.y=max(p.y-fall,.0);d=normalize(mix(d,normalize(r+vec3(0.,-.4,0.)),clamp(ab*.9,0.,.7)));float liegt=1.-smoothstep(.0,.10,p.y);d=normalize(mix(d,normalize(vec3(1.,.04,.16*r.z)),liegt*step(.001,ab)+liegt*(1.-g)));
  p.y+=.012+.02*saat.w;vec3 P=uOrt+uX*p.x+uY*p.y+uZ*p.z,D=uX*d.x+uY*d.y+uZ*d.z,V=normalize(P-eye),X=normalize(cross(V,D)+1e-5);float da=smoothstep(0.,.05,L)*smoothstep(1.,.95,L)*step(saat.z,.30+.70*uForm.y+.15*k1),lg=(.10+.20*saat.w)*mix(.30,1.,smoothstep(4.,22.,distance(P,eye)))*mix(.75,1.25,saat.w)*da*(.45+.17*uArt.x)*(1.-.45*min(ab,1.));
  P+=D*uv.y*lg+X*uv.x*lg*.115;vP=P;vN=normalize(-V*.75+X*uv.x*.9);vS=vec4(u,l,L-.15*(k2-.5),p.y);gl_Position=viewProjection*vec4(P,1.);}`
Effect.ShadersStore.blueteFragmentShader=`precision highp float;uniform vec3 eye,uHell,uGrund,uNebel,uSonne,uLicht;uniform vec4 uArt;uniform float uZeit,uDichte,uNacht;varying vec3 vP,vN;varying vec4 vS;${NOISE}${ANLASS}
void main(){vec3 n=normalize(vN),U=normalize(vP);float ton=clamp(waerme(vP)+.45*(vS.x-.5)*(vS.x-.5)*4.-.20+.2*(vS.y-.5),0.,1.);vec3 c=mix(vec3(.105,.10,.135),anlass(ton)*.85,.42);float so=max(dot(n,uSonne),0.),h=pow(max(dot(normalize(uSonne+normalize(eye-vP)),n),0.),42.);
  c=c*(mix(uGrund,uHell,.5+.5*dot(n,U))*.85+uLicht*so*.40)+uLicht*h*1.1*mix(vec3(1.),anlass(ton)*2.2,.5);
  float riss=exp(-pow((vS.z-.785)*34.,2.)),lauf=pow(.5+.5*cos(6.28318*(vS.x*1.5-uZeit*.55+vS.y*5.)),26.);c+=mix(vec3(.42,.28,1.35),vec3(.20,1.05,1.10),fract(vS.y*9.))*(lauf*(.10+1.25*uNacht)*smoothstep(.12,.3,vS.z)*smoothstep(.78,.70,vS.z)+riss*(1.1+2.2*uNacht));   // a light goes along each line, faint by day
  float d=distance(vP,eye);gl_FragColor=vec4(mix(uNebel,c,exp(-pow(d*uDichte,2.))),1.);}`

export class Bluete{
  constructor(w){this.w=w;const P=[],S=[],U=[],I=[]
    for(let i=0;i<N;i++){const l=(Math.floor(hash(i,1)*LINIEN)+.5)/LINIEN;for(const e of[[0,1],[.5,.12],[0,-1],[-.5,.12]]){P.push(0,0,0);S.push(l,(i+hash(i,2))/N,hash(i,3),hash(i,4));U.push(...e)}const o=i*4;I.push(o,o+1,o+2,o,o+2,o+3)}
    this.b=[0,1].map(i=>{const m=netz(w.scene,'Bluete'+i,P,I,{saat:[S,4],uv:[U,2]}),q=m.material=mat(w.scene,'bluete',['position','saat','uv'],['uOrt','uX','uY','uZ','uArt','uForm','uForm2','uLicht','uNacht']);q.needAlphaBlending=()=>false;q.alpha=1;q.disableDepthWrite=false;m.setEnabled(false);return{m,q,art:{x:0,y:0,z:0,w:0},n:null}})}
  // where the next one rises: ahead, but beside the way, on dry level ground, a few strides or a stone's throw away
  suche(b,n,k){const w=this.w,E=w.erde,c=w.cam.position,u=c.normalizeToNew(),f=w.cam.getDirection(new Vector3(0,0,-1));f.subtractInPlace(u.scale(Vector3.Dot(f,u)));b.n=n;b.da=false;if(hash(n,k,9)>.30||f.lengthSquared()<.02||c.length()-E.R-E.height(u)>32||Vector3.Dot(u,MAG)>.992)return;f.normalize();const s=Vector3.Cross(u,f),tiere=[];for(const H of w.leben.aktiv.values())if(H)for(const a of H.list.flatMap(a=>a.list?a.list.map(q=>q.a):[a]))if(a.lokal)tiere.push(H.ort.point(...a.lokal))   // never in the middle of a herd
    for(let i=0;i<7;i++){const z=hash(n*31+i,k,1)-.5,a=z*.70+Math.sign(z)*.34,r=13+13*hash(n*31+i,k,2),g=(2.4+4.0*Math.pow(hash(n*31+i,k,3),1.3))*Math.min(1,r/14),p=c.add(f.scale(Math.cos(a)*r)).add(s.scale(Math.sin(a)*r)).normalize(),h=E.height(p);if(h<.35)continue
      const N0=Vector3.Cross(MAG,p).normalize(),X=Vector3.Cross(p,N0),e=1.5,hx=E.height(p.add(X.scale(e/E.R)).normalize()),hz=E.height(p.add(N0.scale(e/E.R)).normalize());if(Math.hypot(hx-h,hz-h)/e>.42)continue
      const Y=p.subtract(X.scale((hx-h)/e)).subtract(N0.scale((hz-h)/e)).normalize(),x=X.subtract(Y.scale(Vector3.Dot(X,Y))).normalize(),ort=p.scale(E.R+h);if(tiere.some(q=>Vector3.Distance(q,ort)<7+g)||Vector3.Distance(w.pos,ort)<5+g)continue;w.fest.umgebung(ort);if(w.fest.stoss(ort.add(p.scale(1.2)),1.1))continue
      b.da=true;b.ort=ort;b.y=Y;b.art.x=g;b.art.y=Math.floor(hash(n*31+i,k,4)*3);b.form=[hash(n,k,41),.10+.90*Math.pow(hash(n,k,42),1.2),.55+1.05*hash(n,k,43),hash(n,k,44)*2-1];b.form2=[0,0,hash(n,k,45),hash(n,k,46)];b.q.setVector3('uOrt',ort);const dr=(hash(n,k,47)-.5)*1.1,x2=x.scale(Math.cos(dr)).add(Vector3.Cross(x,Y).scale(Math.sin(dr)));b.x=x2;b.z=Vector3.Cross(x2,Y);b.q.setVector3('uX',x2);b.q.setVector3('uY',Y);b.q.setVector3('uZ',b.z);return}}
  update(t){const w=this.w,T=TAKT,c=w.cam.position;if(!w.teil.alle||!w.fest)return;const B=w.gel.blitz;B[3]=0
    if(this.wunsch){const[x,art]=this.wunsch,b=this.b[0],k=Math.round(c.x+c.z*3);for(let m=0;m<90;m++){this.suche(b,m*2,k);if(b.da&&b.art.y===art&&b.art.x>4){this.platz=m+(x-t+this.uhr(m*2,k)[0])/T;break}}this.wunsch=null;for(const q of this.b)q.n=null}   // a picture may wait for one of a certain shape: [seconds since it began, shape]
    this.b.forEach((b,i)=>{const x=t/T+i*.5+(this.platz??0),n=Math.floor(x)*2+i,[an0,dauer]=this.uhr(n,Math.round(c.x+c.z*3)),neu=b.n!==n;if(neu){this.suche(b,n,Math.round(c.x+c.z*3));[b.an0,b.dauer]=[an0,dauer]}const L=((x-Math.floor(x))*T-b.an0)/b.dauer,an=b.da&&L>0&&L<1&&!w.tief;b.m.setEnabled(an);if(!an)return
      b.art.w=L;w.teil.alle(b.q);{const[g,dreh]=wetter(b.ort,t),e=Vector3.Cross(b.y,new Vector3(.31,.80,.52)).normalize(),q=Vector3.Cross(b.y,e),v=e.scale(Math.cos(dreh*.7)).add(q.scale(Math.sin(dreh*.7))).scaleInPlace(g);b.form2[0]=Vector3.Dot(v,b.x);b.form2[1]=Vector3.Dot(v,b.z);const V=a=>({x:a[0],y:a[1],z:a[2],w:a[3]});b.q.setVector4('uForm',V(b.form));b.q.setVector4('uForm2',V(b.form2))}const h=w.him,L0=w.sonne;b.q.setVector4('uArt',b.art);b.q.setVector3('uSonne',L0.direction.scale(-1));b.q.setVector3('uLicht',new Vector3(L0.diffuse.r,L0.diffuse.g,L0.diffuse.b).scale(L0.intensity*.32));b.q.setFloat('uNacht',h.nacht??0)
      const nz=h.nacht??0,k=.5*nz*smooth(L,.12,.3)*(1-smooth(L,.7,.79))+(.8+4*nz)*Math.exp(-Math.pow((L-.785)*34,2));if(k>B[3]){const p=b.ort,s=1+b.art.x*.45/p.length();B[0]=p.x*s;B[1]=p.y*s;B[2]=p.z*s;B[3]=k}})}
  uhr(n,k){const d=8+17*Math.pow(hash(n,k,48),1.3);return[(TAKT-d)*hash(n,k,49),d]}   // [seconds until it begins, seconds it lives]
  neu(d,wunsch){this.wunsch=wunsch;this.platz=hash(Math.round(d.x*5e4),Math.round(d.y*5e4),Math.round(d.z*5e4));for(const b of this.b)b.n=null}   // a picture starts at the hour of its own place
}
