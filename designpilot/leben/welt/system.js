// The double planet: where both worlds, the sun and the moon stand.  Plain maths without the engine, a pure function of the time of the game.
// Everything turns once a day, so in a space that turns with it both planets (and one day the lift between them) stand still and only sun, moon and stars go round.
import SYSTEM from '../system.json'
const RAD=Math.PI/180,TAU=Math.PI*2
export {SYSTEM}
export const ID=typeof location!=='undefined'&&new URLSearchParams(location.search).get('planet')==='2'?2:1
export const ANDERER=3-ID,TAG=SYSTEM.tag,ABSTAND=SYSTEM.abstand
export const planet=id=>SYSTEM.planeten[id]
export const RADIUS=planet(ID).radius
const dir=(lat,lon)=>{const a=lat*RAD,o=lon*RAD;return[Math.cos(a)*Math.sin(o),Math.sin(a),Math.cos(a)*Math.cos(o)]}
export const anker=id=>dir(planet(id).anker.breite,planet(id).anker.laenge)          // in the coordinates of that planet
// Planet 2 has coordinates of its own: turned about the axis of both, so that its anchor looks at planet 1.  Added to a longitude of planet 1 this gives the longitude there.
export const DREHUNG=(planet(2).anker.laenge-planet(1).anker.laenge-180)*RAD
const drehe=([x,y,z],w)=>{const c=Math.cos(w),s=Math.sin(w);return[x*c+z*s,y,z*c-x*s]}
export const wohin=(v,von,nach)=>von===nach?v:drehe(v,nach===2?DREHUNG:-DREHUNG)       // a direction in the coordinates of the other planet
export const partner=id=>anker(id).map(x=>x*ABSTAND)                                 // centre of the other planet, seen from the centre of this one
export const ort=(p,von,nach)=>von===nach?p:wohin(p.map((x,i)=>x-partner(von)[i]),von,nach)  // a point in the coordinates of the other planet
// Time 0: planet 2 stands right before the sun, seen from the middle of planet 1.  Half a day later it is the other way round.
export const anteil=zeit=>{const x=zeit/TAG;return x-Math.floor(x)}
export const sonnenwinkel=(zeit,id=ID)=>planet(1).anker.laenge*RAD-TAU*anteil(zeit)+(id===2?DREHUNG:0)
export const zeitZu=(phi,nach=0,id=ID)=>{const a=(sonnenwinkel(0,id)-phi)/TAU,x=a-Math.floor(a),n=Math.ceil(nach/TAG-x-1e-9);return(x+n)*TAG}   // the next moment after a given one at which the sun stands there
export const sonne=phi=>{const t=.31,x=Math.cos(t),v=[x*Math.sin(phi),Math.sin(t)*.55,x*Math.cos(phi)],l=Math.hypot(...v);return v.map(q=>q/l)}
export const mond=(zeit,id=ID)=>{const m=SYSTEM.mond,w=m.anfang_grad*RAD-TAU*((zeit/TAG*(1-m.umlaeufe_je_tag))%1)+(id===2?DREHUNG:0),n=m.bahnneigung*RAD;return[Math.cos(n)*Math.sin(w),Math.sin(n),Math.cos(n)*Math.cos(w)]}   // far away and small: the same for both worlds
// The other planet from a point of this one: direction, half its width as an angle
export function sicht(p,id=ID){const c=partner(id),v=c.map((x,i)=>x-p[i]),l=Math.hypot(...v);return{d:v.map(x=>x/l),r:Math.asin(Math.min(1,planet(3-id).radius/l)),l}}
// How much of the sun it covers there: 0 to 1, with the width of the sun as the soft edge
const SONNE=.0245
export function bedeckt(p,phi,id=ID){const q=sicht(p,id),s=sonne(phi),w=Math.acos(Math.max(-1,Math.min(1,s[0]*q.d[0]+s[1]*q.d[1]+s[2]*q.d[2]))),x=Math.max(0,Math.min(1,(q.r+SONNE-w)/(2*SONNE)));return x*x*(3-2*x)}
// Share of the lit half of the other planet that faces this one: 0 new, 1 full
export const phase=(phi,id=ID)=>{const s=sonne(phi),a=anker(id);return .5-.5*(s[0]*a[0]+s[1]*a[1]+s[2]*a[2])}
// The pulse of planet 1 starts when the shadow has just become full at its anchor: seconds since then, once in every orbit
const VOLL=(()=>{const p=anker(1).map(x=>x*planet(1).radius);let s=0;while(s<TAG/4&&bedeckt(p,sonnenwinkel(TAG-s,1),1)>.97)s++;return s-1})()
export const seitFinsternis=zeit=>((anteil(zeit)*TAG+VOLL)%TAG+TAG)%TAG
// The trial ride from anchor to anchor, s from 0 to 1, for someone who leaves planet `von` looking along f (level, in the coordinates of planet 1, like everything that comes back).
// Up is always the way the feet do not point.  It turns over once, about the axis across the look: first the eyes rise to the world overhead, in the middle they rest on it, then it comes up from below as the new ground.
export const STRECKE=ABSTAND-[1,2].reduce((n,i)=>n+planet(i).radius+planet(i).anker.hoehe,0),FAHRZEIT=80
const weich=x=>{x=Math.max(0,Math.min(1,x));return x*x*x*(x*(x*6-15)+10)}
export function fahrt(s,von,f){
  const a1=anker(1),z=von===1?a1:a1.map(x=>-x),k=f[0]*z[0]+f[1]*z[1]+f[2]*z[2],v=f.map((x,i)=>x-z[i]*k),l=Math.hypot(...v)||1,n=v.map(x=>x/l),h=1.75+(STRECKE-3.5)*weich(s)
  const w=Math.PI*.5*(weich((s-.08)/.36)+weich((s-.56)/.36)),c=Math.cos(w),q=Math.sin(w),fuss=von===1?0:ABSTAND
  return{hoehe:h,drueben:STRECKE-h,ort:z.map((x,i)=>x*(planet(von).radius+planet(von).anker.hoehe+h)+a1[i]*fuss),blick:z.map((x,i)=>n[i]*c+x*q),oben:z.map((x,i)=>x*c-n[i]*q),kippen:w}}
export const MATRIX=(von,nach)=>[[1,0,0],[0,1,0],[0,0,1]].map(v=>wohin(v,von,nach))     // columns

// ---------------------------------------------------------------- both of them as a picture: used by the sky of either planet and by the view from outside
// Six squares of a cube as layers 0-5 (colour; alpha: 1 = water) and 6-11 (direction of the ground; alpha: height above the sea in 200 m)
export const KOERPER=`
uniform highp sampler2DArray tFern1,tFern2;uniform vec3 uAnker[2];
vec4 feld6(highp sampler2DArray t,vec3 d,float lage,vec3 gx,vec3 gy){
  vec3 a=abs(d),A,B,C;float f;
  if(a.x>=a.y&&a.x>=a.z){if(d.x>0.){f=0.;A=vec3(0,1,0);B=vec3(0,0,1);C=vec3(1,0,0);}else{f=1.;A=vec3(0,0,1);B=vec3(0,1,0);C=vec3(-1,0,0);}}
  else if(a.y>=a.z){if(d.y>0.){f=2.;A=vec3(0,0,1);B=vec3(1,0,0);C=vec3(0,1,0);}else{f=3.;A=vec3(1,0,0);B=vec3(0,0,1);C=vec3(0,-1,0);}}
  else if(d.z>0.){f=4.;A=vec3(1,0,0);B=vec3(0,1,0);C=vec3(0,0,1);}else{f=5.;A=vec3(0,1,0);B=vec3(1,0,0);C=vec3(0,0,-1);}
  float w=1./dot(d,C);const float K=.63661977;vec2 q=vec2(dot(d,A),dot(d,B))*w;vec2 uv=atan(q)*K+.5;
  vec2 dx=vec2(dot(gx,A),dot(gx,B))*w*K/(1.+q*q),dy=vec2(dot(gy,A),dot(gy,B))*w*K/(1.+q*q);
  return textureGrad(t,vec3(clamp(uv,.0006,.9994),f+lage),dx,dy);}
float schattenkugel(vec3 p,vec3 s,vec3 C,float Rb){vec3 q=C-p;float t=dot(q,s);if(t<0.)return 1.;float a=length(q-s*t);return smoothstep(Rb-.0245*t,Rb+.0245*t,a);}   // sun behind another ball, the sun has a width
float wolke6(vec3 u,float art,float t,out float dick){                         // clouds from afar.  1: combed along the lines of a field, 2: heaps and whirls of a wet world
  vec3 q=u;if(art<1.5){float m=dot(u,vec3(-.30176,.76604,.56755));vec3 a=normalize(u-vec3(-.30176,.76604,.56755)*m);float n=fbm3(a*17.+vec3(m*2.2)+t*.0011),b=fbm3(u*3.1+4.);dick=smoothstep(.52,.80,n*.62+b*.50);return dick*.62;}
  vec3 w=vec3(vn3(u*2.1+t*.0009),vn3(u*2.1+31.),vn3(u*2.1+57.))-.5;q=u*vec3(1.,1.5,1.)+w*.85;float g=fbm3(q*2.7+t*.0012),f=fbm3(q*11.+w*3.),h=vn3(q*39.);dick=smoothstep(.50,.76,g*.80+f*.27+h*.06-.035);return dick;}
// o, d: eye and look, C, Rk: the ball, M: into its own coordinates, s: sun, C2, R2: the other ball that may throw its shadow.  rgb = light, a = how much of the view behind it hides
vec4 koerper(vec3 o,vec3 d,vec3 C,float Rk,mat3 M,float art,vec3 s,vec3 C2,float R2,float t,float grau){
  vec3 oc=o-C;float b=dot(oc,d),l=length(oc);if(b>0.)return vec4(0.);float tief=sqrt(max(dot(oc,oc)-b*b,0.)),px=fwidth(tief)+.01,H=art<1.5?21.:27.;
  if(tief>Rk+H*7.)return vec4(0.);
  vec3 L=art<1.5?vec3(.42,.95,.74):vec3(.30,.58,1.25),rand=normalize(oc-d*b);            // colour of the air, and where the look grazes the ball
  float tag=smoothstep(-.18,.35,dot(rand,s))*schattenkugel(C+rand*Rk,s,C2,R2),saum=exp(-max(tief-Rk,0.)/H)*smoothstep(Rk+H*7.,Rk+H*3.,tief);
  float mu=max(dot(d,s),0.);vec3 hof=L*saum*(tag*(.34+1.3*pow(mu,7.))+.55*pow(mu,18.)*smoothstep(-.5,.2,dot(rand,s)));   // the air lights up from behind as well
  float k=1.-smoothstep(Rk-px,Rk+px*.2,tief);if(k<=0.)return vec4(hof,saum*.35);
  float h=sqrt(max(Rk*Rk-tief*tief,0.));vec3 n=normalize(oc+d*(-b-h)),u=M*n;vec3 gx=dFdx(u),gy=dFdy(u);
  vec4 F=vec4(.5,.5,.5,0.),G=vec4(0.);vec3 N=n;
  if(grau>.5){vec2 g=vec2(atan(u.x,u.z),asin(clamp(u.y,-1.,1.)))*3.8197186,z=abs(fract(g-.5)-.5),w=vec2(length(vec2(dot(gx,vec3(u.z,0.,-u.x)),dot(gy,vec3(u.z,0.,-u.x))))/max(dot(u.xz,u.xz),.01),length(vec2(gx.y,gy.y)))*3.8+.01;F.rgb*=mix(1.,.6,max(smoothstep(w.x*1.5,0.,z.x),smoothstep(w.y*1.5,0.,z.y)));F.rgb=mix(F.rgb,u.y>0.?vec3(.95,.6,.5):vec3(.5,.6,.95),.35);   // grey stage: a net of 15 degrees, north warm, south cold, the anchor red
    F.rgb=mix(F.rgb,vec3(1.,.05,.02),smoothstep(.9985,.9988,dot(u,uAnker[art<1.5?0:1])));}
  if(grau<.5){if(art<1.5){F=feld6(tFern1,u,0.,gx,gy);G=feld6(tFern1,u,6.,gx,gy);}else{F=feld6(tFern2,u,0.,gx,gy);G=feld6(tFern2,u,6.,gx,gy);}if(art<1.5){vec4 W=feld6(tFern1,u,0.,gx*12.,gy*12.),V=feld6(tFern1,u,6.,gx*12.,gy*12.);float eis=smoothstep(.02,.16,W.b-W.r);F.rgb=mix(F.rgb,W.rgb*1.04,eis*.72);G=mix(G,V,eis*.92);}   // the ridges of the ice sea, seen from another world, are a shimmer and not a scribble
  F.rgb*=F.rgb;N=normalize(mix(n,(G.xyz*2.-1.)*M,art<1.5?1.35:1.6));}
  float mu0=dot(n,s),hell=smoothstep(-.06,.10,mu0),sch=schattenkugel(C+n*Rk,s,C2,R2),v=max(-dot(n,d),0.);
  vec3 abend=mix(vec3(1.35,.62,.32),vec3(1.,.97,.92),smoothstep(-.02,.38,mu0));
  vec3 li=abend*max(dot(N,s),0.)*hell*sch+L*.10*smoothstep(-.20,.4,mu0)*mix(.10,1.,sch)+vec3(.55,.16,.06)*.030*(1.-sch)*hell;   // where the shadow lies the light comes through the air of the other one: copper
  vec3 z=normalize(C2-(C+n*Rk));li+=(art<1.5?vec3(.62,.78,1.):vec3(.95,.85,.66))*.020*max(dot(N,z),0.)*(.5-.5*dot(z,-s))*2.*step(.5,R2);             // the night there is lit by the other world
  vec3 c=F.rgb*li;
  if(grau<.5){
    vec3 hw=normalize(s-d);float wa=F.a,gl=pow(max(dot(n,hw),0.),art<1.5?90.:160.);c+=wa*abend*gl*hell*sch*(art<1.5?.9:1.5);      // the sun in the sea
    float dk,ds,w=wolke6(u,art,t,dk);vec3 us=normalize(n+s*.022);float w2=wolke6(M*us,art,t,ds);c*=1.-.62*w2*hell;
    float form=clamp(.5+(dk-ds)*1.6,0.,1.);vec3 wf=art<1.5?vec3(.80,.60,.54):vec3(.93,.94,.95);c=mix(c,wf*(abend*(pow(max(mu0*.92+.08,0.),.8)*hell*sch*mix(.62,1.12,form))+L*.07*smoothstep(-.2,.4,mu0)*mix(.1,1.,sch)+li*.05),w*(art<1.5?.72:.95));}
  float duft=pow(1.-v,3.);c=mix(c,L*(.62*tag*mix(vec3(1.),abend,.5)),clamp(.10*hell*sch+.72*duft*smoothstep(-.15,.3,mu0)*mix(.1,1.,sch),0.,1.));
  return vec4(mix(hof,c,k),max(k,saum*.35));}`
