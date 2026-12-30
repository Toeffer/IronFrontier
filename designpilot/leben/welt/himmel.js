// Sky: air by single scattering around the real sphere, clouds, ringed planet, moons, stars with their own constellations, polar light.
import {Vector3,Color3,Color4,Effect,ShaderMaterial,MeshBuilder,Mesh,VertexData,VertexBuffer,RawTexture3D,Texture,Engine,ReflectionProbe,RenderTargetTexture,Constants,Matrix,SphericalPolynomial} from '@babylonjs/core'
import {clamp,smooth,richtung,hash,TAU,bytes,MAG} from './kugel.js'
import {NOISE,SCHLEIER} from './shader.js'

// Optical depths are lifted because the horizon of a small planet is short.
const LUFT=[.085,.300,.235],DUNST=.050,HOCH=74,DECK=74*5.2
const SUN=[21,20,18.6]
const AIR=`
const vec3 BR=vec3(${LUFT.map(x=>(x/HOCH).toFixed(7)).join(',')});const float BM=${(DUNST/26).toFixed(7)},HR=${HOCH.toFixed(1)},HM=26.;
vec2 kugel(vec3 o,vec3 d,float r){float b=dot(o,d),c=dot(o,o)-r*r,h=b*b-c;if(h<0.)return vec2(1.,-1.);h=sqrt(h);return vec2(-b-h,-b+h);}
vec2 dichte(vec3 p){float h=max(length(p)-R,0.);return vec2(exp(-h/HR),exp(-h/HM));}
vec2 weg(vec3 p,vec3 s){float r=length(p),mu=dot(p,s)/r,h=max(r-R,0.);vec2 H=vec2(HR,HM),x=r/H;
  vec2 c=sqrt(1.5708*x);if(mu>=0.)return H*exp(-h/H)*c/((c-1.)*mu+1.);
  float t=r*sqrt(max(1.-mu*mu,0.));float unten=smoothstep(R-30.,R+2.,t);vec2 x0=t/H,c0=sqrt(1.5708*x0);
  return H*(2.*c0*exp(-(max(t,R-20.)-R)/H)-exp(-h/H)*c/((c-1.)*-mu+1.))+(1.-unten)*40000.;}
// The dip of the horizon is huge on a small planet; without this the sun would light the high air all night.
float tagt(vec3 p,vec3 s){return smoothstep(-.34,-.04,dot(p,s)/length(p));}
vec4 luft(vec3 o,vec3 d,vec3 s,float t1,out vec3 T){
  vec2 k=kugel(o,d,R+${DECK.toFixed(1)});T=vec3(1.);if(k.y<0.)return vec4(0.);
  float a=max(k.x,0.),b=min(k.y,t1);if(b<=a)return vec4(0.);
  vec3 L=vec3(0.),A=vec3(0.);vec2 od=vec2(0.);float mu=dot(d,s);
  float pr=.0597*(1.+mu*mu),pm=.1194*(1.-.5776)*(1.+mu*mu)/pow(1.+.5776-1.52*mu,1.5)/(2.5776)*1.6;
  const int n=12;float alt=a;
  for(int i=0;i<n;i++){float q=float(i+1)/float(n);float z=a+(b-a)*q*q,dt=z-alt;vec3 p=o+d*(alt+dt*.5);alt=z;
    vec2 r=dichte(p)*dt;od+=r*.5;vec2 w=weg(p,s);float hell=tagt(p,s);vec3 Tp=hell*exp(-(BR*(od.x+w.x)+BM*1.1*(od.y+w.y)));
    vec3 Ta=hell*exp(-(BR*od.x+BM*1.1*od.y));
    L+=Tp*(BR*r.x*pr+BM*r.y*pm);A+=Ta*(BR*r.x+BM*r.y)*exp(-BR*w.x*.35)*.030;od+=r*.5;}
  L*=1.-.975*uFinst;A*=1.-.90*uFinst;A+=uFinst*(1.-exp(-od.x*.003))*vec3(.0030,.0013,.0046)*(.45+1.6*pow(max(mu,0.),5.));
  T=exp(-(BR*od.x+BM*1.1*od.y));return vec4((L+A)*vec3(${SUN.join(',')}),1.);}`
const CLOUD=`
uniform highp sampler3D tWolke;
const float W0=228.,W1=360.;
// Clouds of iron dust.  They are combed along the lines of the field: long strands from north to south over the magnetic equator, slanting veils further off, standing pillars near the poles.
// xy names the line of the field (dipole), z runs along it; noise is stretched along z.
vec3 feldort(vec3 p){float r=length(p);vec3 u=p/r;float m=dot(u,MAGN),k=mix(sqrt(R/r),1.,uFern)*R;vec2 q=vec2(dot(u,MQX),dot(u,MQY))*k;float w=uZeit*.0016,c=cos(w),s=sin(w);return vec3(q.x*c-q.y*s,q.x*s+q.y*c,R*m*R*R/(r*r));}
float gFein=1.;   // how much of the finest strands a step can still resolve
float gDecke,gKn;vec2 gWirr;   // the wide shapes of the last fine sample: they hold for the short way towards the sun as well
float wolke(vec3 p,bool fein){float r=length(p)-R;float h=(r-W0)/((W1-W0)*(1.-.62*uFern));if(h<0.||h>1.)return 0.;vec3 q=feldort(p);
  if(fein){vec3 u=q*vec3(1.,1.,.45)/R;gDecke=texture(tWolke,u*1.31+.2).g*.62+texture(tWolke,u*3.1).g*.38;}
  float form=smoothstep(0.,.22,h)*smoothstep(1.,.45,h),ss=smoothstep(.32,.74,gDecke);if(ss*uWolken*1.1+form<=1.)return 0.;
  // the strands braid and part, and where the field is torn they curl up into tufts: no two stretches of sky are combed alike
  if(fein)gWirr=(texture(tWolke,q*vec3(.0019,.0019,.0012)+.31).rg-.5)*170.;q.xy+=gWirr;if(fein)gKn=smoothstep(.40,.66,texture(tWolke,q*vec3(.0012,.0012,.0010)+.7).r)*(1.-.75*uFern);
  float g=texture(tWolke,q*vec3(.0062,.0062,.0013)).r,n=.30*g+.95*mix(texture(tWolke,q*vec3(.0150,.0150,.0011)+.4).r,texture(tWolke,q*vec3(.0088,.0088,.0060)+.1).r,gKn);float d=(n*form-1.+uWolken*ss*(.34+.76*g));
  if(d<=0.)return 0.;if(fein)d-=(1.-mix(.5,texture(tWolke,q*mix(vec3(.052,.052,.0042),vec3(.034,.034,.026),gKn)+uZeit*.0006).r,gFein))*.55*(1.-.45*uFern)*(1.-d);return clamp(d*3.6,0.,1.);}
float streu(vec2 p){vec2 i=mod(floor(p),3.);return(mod(i.x+i.y,3.)*3.+mod(i.x+2.*i.y,3.)+fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453))/9.;}   // nine offsets in a square of 3 x 3: the filter that lays the small picture over the large one takes in each of them once, so no pattern is left
// rgb = light, a = what is left of the view behind
vec4 wolken(vec3 o,vec3 d,vec3 s,float t1,vec3 himmel){
  vec2 a=kugel(o,d,R+W1),i=kugel(o,d,R+W0);if(a.y<0.)return vec4(0.,0.,0.,1.);float ro=length(o)-R;float t0,te;
  if(ro<W0){t0=i.y;te=a.y;}else if(ro<W1){t0=0.;te=i.x>0.?i.x:a.y;}else{if(a.x<0.)return vec4(0.,0.,0.,1.);t0=a.x;te=i.x>0.&&i.y>i.x?i.x:a.y;}
  te=min(te,t1);if(te<=t0)return vec4(0.,0.,0.,1.);te=min(te,t0+900.);
  float S0=tagt(o+d*t0,s)*(1.-.95*uFinst);int n=int(mix(30.,46.,smoothstep(.0,.16,S0))+streu(gl_FragCoord.xy));float dt=(te-t0)/float(n),t=t0+dt*streu(gl_FragCoord.xy),T=1.;gFein=smoothstep(17.,6.,dt);vec3 L=vec3(0.);float mu=dot(d,s);
  float hg=mix(.55,1.,.5+.5*mu)+1.6*pow(max(mu,0.),12.);float mitte=0.,sw=0.;
  for(int k=0;k<n&&T>.03;k++,t+=dt){vec3 p=o+d*t;float w=wolke(p,true);if(w<=0.)continue;
    float h=(length(p)-R-W0)/(W1-W0);vec2 ws=weg(p,s);vec3 S=vec3(${SUN.join(',')})*.085*(1.-.95*uFinst)*tagt(p,s)*exp(-(BR*ws.x+BM*ws.y));
    float l=0.;if(S.x+S.y+S.z>.004)for(int j=1;j<4;j++)l+=wolke(p+s*float(j*j)*6.5,false)*float(2*j-1)*6.5*smoothstep(.004,.03,S.x+S.y+S.z);   // no sun, no shadow
    vec3 li=S*hg*(exp(-l*.085)+.28*exp(-l*.02))*(1.-.55*exp(-w*dt*.12))+himmel*(.30+.60*h);li*=mix(vec3(.52,.34,.56),vec3(1.12,.80,.62),clamp(exp(-l*.05)*.8+.3*h,0.,1.));
    float e=exp(-w*dt*.075);L+=T*(1.-e)*li;mitte+=t*T*(1.-e);sw+=T*(1.-e);T*=e;}
  if(sw<.001)return vec4(0.,0.,0.,1.);mitte/=sw;vec3 Tl;vec4 il=luft(o,d,s,mitte,Tl);return vec4(L*Tl+il.rgb*(1.-T),T);}`
const KOPF=`precision highp float;precision highp sampler3D;varying vec3 vD;const float R=1304.;uniform vec3 eye,uSonne,uHimmel,uDunst;uniform float uProbe,uFern,uZeit,uWolken,uNacht,uTief,uModus,uPol,uFinst;uniform vec3 uRing;uniform vec2 uPuls;uniform vec4 uRegen;uniform vec2 uGurt;const vec3 MAGN=vec3(${[MAG.x,MAG.y,MAG.z].map(v=>v.toFixed(6)).join(',')}),MQX=normalize(cross(MAGN,vec3(0.,1.,0.))),MQY=cross(MAGN,MQX);${NOISE}${SCHLEIER}${AIR}${CLOUD}`
const VERTEX='precision highp float;attribute vec3 position;uniform mat4 viewProjection;uniform vec3 eye;varying vec3 vD;void main(){vD=position;vec4 q=viewProjection*vec4(eye+position*200.,1.);gl_Position=vec4(q.xy,q.w*.9999995,q.w);}'
Effect.ShadersStore.himmelVertexShader=VERTEX
Effect.ShadersStore.himmelFragmentShader=`${KOPF}
float licht(vec3 o,vec3 d,out vec3 c){                         // curtains of polar light
  c=vec3(0.);vec2 a=kugel(o,d,R+470.),b=kugel(o,d,R+640.);if(a.y<0.)return 0.;float s=0.;
  for(int i=0;i<24;i++){float q=(float(i)+streu(gl_FragCoord.xy))/24.;vec3 p=o+d*mix(a.y,b.y,q);vec3 u=normalize(p);float mw=abs(dot(u,MAGN)),la=smoothstep(.62,.86,mw)*smoothstep(1.,.93,mw);if(la<.01)continue;
    vec3 az=normalize(u-MAGN*dot(u,MAGN));float br=dot(u,MAGN)*7.+.55*vn3(az*2.3+uZeit*.03),band=abs(vn3(az*.9+MAGN*br*1.6+vec3(0.,uZeit*.02,0.))-.5)+.30*abs(vn3(az*5.+MAGN*br*3.+vec3(uZeit*.05,0.,0.))-.5);
    float r1=vn3(az*70.+uZeit*.10),r2=vn3(az*230.-uZeit*.22),st=pow(r1*.55+r2*.45,2.2)*2.6,h=(length(p)-R-470.)/170.,hoch=.16+.95*r1*r1+.25*r2;   // thin sheets, folded, and in every sheet the rays stand along the field, each of its own height
    float v=(exp(-band*band*900.)+.16*exp(-band*band*60.))*la*st*smoothstep(.25,.55,vn3(az*2.1-uZeit*.013))*smoothstep(0.,.035,h)*exp(-h/hoch*1.5);
    c+=v*mix(mix(vec3(1.9,1.1,1.0),vec3(.95,.14,.46),smoothstep(.01,.09,h)),vec3(.24,.16,1.05),smoothstep(.10,.60,h))/8.;}
  return 1.;}
vec3 welle(vec3 o,vec3 d){                                    // the front of the daily wave: a curtain of light from horizon to horizon, rays behind it along the lines of the field
  vec2 a=kugel(o,d,R+130.),b=kugel(o,d,R+470.);if(b.y<0.)return vec3(0.);float von=length(o)<R+130.?a.y:0.;vec3 c=vec3(0.);
  vec3 X=normalize(cross(MAGN,vec3(0.,1.,0.))),Y=cross(MAGN,X);
  for(int i=0;i<17;i++){float q=(float(i)+streu(gl_FragCoord.xy))/17.;vec3 p=o+d*mix(von,min(b.y,von+1500.),q);float r=length(p);vec3 u=p/r;float w=acos(clamp(dot(u,MAGN),-1.,1.)),az=atan(dot(u,X),dot(u,Y)),h=(r-R-130.)/340.;
    float falt=.030*(vn3(vec3(cos(az)*9.,sin(az)*9.,uZeit*.12))-.5)+.008*sin(az*60.+uZeit*.9),x=(uPuls.x-w+falt)*R;
    float strahl=vn(vec2(az*340.,uZeit*.7))*.6+vn(vec2(az*1100.,uZeit*1.3+7.))*.4;
    float v=exp(-sq(x/26.))*(.35+.9*strahl)+smoothstep(0.,40.,x)*exp(-x/230.)*.42*smoothstep(.45,.85,strahl);
    c+=v*mix(vec3(.45,.50,1.25),vec3(1.0,.18,.62),smoothstep(.10,.75,h))*exp(-h*2.6)*smoothstep(0.,.05,h)/17.;}
  return c*uPuls.y*min(b.y-von,1500.)/260.;}
// seen from far above, the belt of mountains drags a veil of mist round the planet, torn by every mountain in it
vec4 schleier(vec3 o,vec3 d,float bis){
  vec2 e=kugel(o,d,R+215.);if(e.y<0.)return vec4(0.);float x0=max(e.x,0.),x1=min(bis,e.y),dt=(x1-x0)/24.,s0=x0+dt*streu(gl_FragCoord.xy),A=0.;if(dt<=0.)return vec4(0.);vec3 S=vec3(0.);
  for(int i=0;i<24;i++){vec3 p=o+d*(s0+dt*float(i));float r=length(p),h=r-R,m=(dot(p/r,MAGN)-uGurt.x)/uGurt.y,b=exp(-m*m)*smoothstep(20.,70.,h)*smoothstep(190.,95.,h);if(b<.02)continue;
    vec3 q=vec3(feldort(p).xy/R*r,dot(p,MAGN));float n=texture(tWolke,q*.0021).g,n2=.6*texture(tWolke,q*vec3(.0155,.0155,.0022)+.3).r+.4*texture(tWolke,q*vec3(.036,.036,.0046)+.7).r,w=b*smoothstep(.47,.80,.50*n+.55*n2),da=1.-exp(-w*dt*.020);
    S+=(1.-A)*da*(vec3(1.,.70,.66)*tagt(p,uSonne)*(.22+.62*max(dot(p/r,uSonne),0.))*(.62+.5*n2)+vec3(.020,.015,.040));A+=(1.-A)*da;}
  return vec4(S,A);}
void main(){vec3 d=normalize(vD),o=eye;float alt=length(o)-R;vec2 g=kugel(o,d,R-2.+uModus*uFern*9.);float trifft=step(0.,g.x)*step(g.x,g.y);
  if(uTief>.5){                                                // under water: light from above near the surface, and in the deep the veils of small life that hang along the lines of the field
    vec3 U=normalize(eye),V=normalize(vD),M=normalize(MAGN-U*dot(MAGN,U)),Q=cross(U,M);float h=dot(V,U),tf=smoothstep(-9.,-34.,length(eye)-R);vec3 c=uDunst*(1.+(1.-tf)*.9*smoothstep(-.05,.9,h)+tf*1.5*smoothstep(.42,-.02,abs(h+.04)));
    gl_FragColor=vec4(c+tiefschleier(V,U,uZeit)*tf,1.);return;}
  if(uModus>.5){                                               // from above: air and clouds over the disc of the planet
    if(trifft<.5)discard;float k=smoothstep(240.,900.,alt);vec3 T;vec4 l=luft(o,d,uSonne,g.x,T);vec4 w=wolken(o,d,uSonne,g.x,uHimmel);
    vec4 v=schleier(o,d,g.x)*k;w.rgb+=w.a*v.rgb;w.a*=1.-v.a;
    vec3 krone=vec3(0.);if(k>.01){vec3 u=normalize(o+d*g.x);float m=dot(u,MAGN),cw=sqrt(max(1.-m*m,1e-5)),fa=vn3(u*5.+uZeit*.02);vec3 az=(u-MAGN*m)/cw;float ov=exp(-sq((abs(m)-.875-.05*(fa-.5))/.016))+.45*exp(-sq((abs(m)-.835-.09*(fa-.5))/.010));   // the crowns of light round both poles of the field
      krone=w.a*k*ov*(.25+1.1*pow(vn3(az*38.+uZeit*.15),2.))*mix(vec3(.16,.95,.72),vec3(1.05,.22,.95),smoothstep(.3,.7,vn3(az*3.+4.)))*mix(1.5,.30,smoothstep(-.05,.35,dot(u,uSonne)));}
    l.rgb*=mix(.10,.17,k);float ts=mix(1.,pow(dot(T,vec3(.333)),.45),k);w.a=mix(1.,w.a,smoothstep(330.,640.,alt));gl_FragColor=vec4(l.rgb*k*w.a+w.rgb*(1.-w.a>0.?smoothstep(330.,640.,alt):0.)+krone,1.-ts*w.a);return;}
  if(trifft>.5&&alt<150.&&uFern<.01){float un=dot(d,normalize(o))+sqrt(max(alt,0.)*2./R);gl_FragColor=vec4(uDunst*mix(1.,mix(1.,.30,smoothstep(0.,-.30,un)),uProbe),1.);return;}   // below the horizon land or sea covers everything
  vec3 T;vec4 l=luft(o,d,uSonne,trifft>.5?g.x:1e6,T);float mu0=dot(normalize(o),uSonne),dw=exp(-sq((mu0-.03)/(mu0>.03?.25:.15)))*(1.-uFinst)*(1.-smoothstep(150.,600.,alt));vec3 c=l.rgb*mix(vec3(1.),vec3(1.24,.60,.96),dw*.80);float a=dot(T,vec3(.25,.45,.30));
  if(uFern>.01){float th=length(o-d*dot(o,d))-R,q=mix(1.,exp(-max(th,0.)/62.)*1.25,uFern);c*=q;a=mix(1.,a,min(q,1.));}   // from space the air is a thin skin
  // rust hangs in the air towards magnetic north, a violet cold towards the south: the sky itself is a compass
  {vec3 U=normalize(o),Q=MAGN-U*dot(MAGN,U),F=d-U*dot(d,U);float nl=length(Q),hoch=max(dot(d,U),0.),n=dot(F,Q)/max(length(F)*nl,.001)*smoothstep(.08,.35,nl),st=1.+.35*(vn3(d*vec3(3.)+uZeit*.004)-.5);
    c*=mix(vec3(1.),n>0.?vec3(1.62,.80,.70):vec3(1.02,.60,1.22),smoothstep(.10,.95,abs(n)*st)*exp(-hoch*1.7)*(1.-.75*dw)*(1.-uFinst)*(1.-smoothstep(150.,600.,alt)));}
  if(uPol*uNacht>.01){vec3 q;licht(o,d,q);c+=q*2.6*uNacht*uPol*a;}
  if(uPuls.y>.01&&trifft<.5)c+=welle(o,d)*a*1.5;
  float mu=dot(d,uSonne),rw=acos(clamp(dot(d,uRing),-1.,1.)),frei=smoothstep(.1545,.1565,rw);c+=vec3(${SUN.join(',')})*T*(smoothstep(.99955,.99985,mu)*3.*frei+.02*pow(max(mu,0.),900.)*(1.-uFinst));
  if(uFinst>.01){c*=1.-.93*uFinst*(1.-frei);float r=max(rw-.155,0.);c+=T*uFinst*frei*vec3(3.4,1.5,2.2)*(exp(-r*160.)+.16*exp(-r*22.))*(.12+pow(max(mu,0.),40.));}
  vec4 w=alt<W1+40.||trifft<.5?wolken(o,d,uSonne,1e6,uHimmel):vec4(0.,0.,0.,1.);if(uFern>.01){float th=length(o-d*dot(o,d))-R,q=mix(1.,smoothstep(150.,10.,th),uFern);w.rgb*=q;w.a=1.-(1.-w.a)*q;}   // from far away no ring of clouds stands off the limb
  if(uNacht>.01&&uFern<.5){float ho=max(dot(d,normalize(o)),0.);c+=uHimmel*uNacht*(1.-uFern*2.)*(.34*exp(-ho*7.)+.11*exp(-ho*2.2))*(.70+.60*vn3(d*vec3(2.3)+uZeit*.003));}   // the night air glows low down in the colour of its land: whatever stands there stands dark before it
  c=c*w.a+w.rgb;a*=w.a;
  c*=mix(vec3(1.),vec3(1.02,.93,.84),(1.-uFinst)*pow(max(mu,0.),5.)*(1.-dw));{float gl=dot(c,vec3(.35,.45,.20)),ho=max(dot(d,normalize(o)),0.),so=smoothstep(-.35,.95,mu)*exp(-ho*1.9);c=mix(c,gl*mix(mix(vec3(.86,.56,1.10),vec3(.46,.62,1.12),smoothstep(.05,.60,ho)),vec3(1.95,.70,.30),so),.80*dw)*(1.-dw*mix(.52,.16,so));}   // the day ends in two halves: copper where the sun goes, indigo behind one's back
  {float m=max(max(c.r,max(c.g,c.b)),1e-4),u=max(m-.55,0.);c=pow(c/m,vec3(1.+.75*smoothstep(.35,2.2,m)))*(m-u+.48*(1.-exp(-u/.8))+.02*u);}   // around the low sun the sky keeps its colour, it does not burn out to white
  c*=1.-.76*smoothstep(300.,1300.,alt);float up=dot(d,normalize(o)),tal=-sqrt(max(alt,0.)*2./R);float rand=smoothstep(tal+.085,tal-.01,up)*(1.-smoothstep(120.,300.,alt));
  if(uRegen.w>.01){                                            // under a shower of iron: a dark ceiling, and falling filings that all run to the vanishing point of the field
    vec3 F=uRegen.xyz,A=normalize(cross(F,abs(F.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))),B=cross(F,A);float az=atan(dot(d,A),dot(d,B)),l=dot(d,F),q=l/max(sqrt(1.-l*l),.04),s=vn(vec2(az*38.,q*1.1-uZeit*.5))*.55+vn(vec2(az*121.,q*2.3-uZeit*1.1+5.))*.45;
    vec3 n=uDunst*mix(vec3(1.10,.95,.93),vec3(.50,.35,.40),smoothstep(-.05,.75,up))*(1.18-.62*smoothstep(.42,.72,s));float g=uRegen.w*(.52-.26*smoothstep(.35,.95,vn3(d*2.2+vec3(uZeit*.02))));c=mix(c,n,g);a*=1.-g;}
  if(uFern>.01&&trifft<.5){vec4 v=schleier(o,d,1e6)*uFern;c=c*(1.-v.a)+v.rgb;a*=1.-v.a;}
  {vec3 g=uDunst*exp(-max(up-tal,0.)*3.6)*.92,L=vec3(.33);float q=smoothstep(1.05,.25,dot(c,L)/max(dot(g,L),1e-4))*(1.-smoothstep(120.,300.,alt));c=mix(c,g,q);a*=1.-.7*q;}   // the shadow of the planet rises behind the haze, it leaves no black gap above the horizon
  c=mix(c,uDunst,rand);a*=1.-rand;gl_FragColor=vec4(c,1.-a*(1.-trifft));}`
// The sky is drawn at half size and laid over the picture softly: every step of the clouds starts at a random depth, and nine neighbours together hold all depths, so no grain is left
Effect.ShadersStore.himmelsbildVertexShader=VERTEX
Effect.ShadersStore.himmelsbildFragmentShader=`precision highp float;uniform sampler2D tBild;uniform vec2 uPx;
void main(){vec2 k=1./vec2(textureSize(tBild,0)),u=gl_FragCoord.xy*uPx;vec4 c=vec4(0.);for(int j=-1;j<2;j++)for(int i=-1;i<2;i++)c+=texture2D(tBild,u+vec2(float(i),float(j))*k);gl_FragColor=c/9.;}`
// Beyond the air: two knots of stars and the threads between them, ringed planet, two moons.
Effect.ShadersStore.weltraumVertexShader=VERTEX
Effect.ShadersStore.weltraumFragmentShader=`precision highp float;varying vec3 vD;uniform vec3 uSonne,uRing,uMondA,uMondB;uniform mat4 uStern;uniform float uZeit,uNacht;${NOISE}
float kreis(vec3 d,vec3 c,float r,out vec3 n,out vec2 q){float m=dot(d,c);vec3 e=normalize(cross(vec3(0.,1.,0.),c)),f=cross(c,e);float t=.42;vec3 X=e*cos(t)+f*sin(t),Y=-e*sin(t)+f*cos(t);
  q=vec2(dot(d,X),dot(d,Y))/max(m,.05)/r;float l=dot(q,q);float z=sqrt(max(1.-l,0.));n=q.x*X+q.y*Y-z*c;return m<.3?0.:smoothstep(1.,1.-fwidth(length(q))*1.5,length(q));}
void main(){vec3 d=normalize(vD),s=(uStern*vec4(d,0.)).xyz;
  vec3 K1=normalize(vec3(.60,-.25,-.80)),K2=normalize(vec3(-.97,.45,-.22)),pol=normalize(cross(K1,K2));float b=dot(s,pol);   // both stand in the sky at midnight

  // no band of milk: two knots of stars a third of the sky apart, and between them the gas hangs in threads along the lines of a field, as iron does between the poles of a magnet
  vec3 X1=normalize(K2-K1*dot(K1,K2)),X2=normalize(K1-K2*dot(K1,K2));
  float w1=acos(clamp(dot(s,K1),-1.,1.)),w2=acos(clamp(dot(s,K2),-1.,1.)),psi=atan(b,dot(s,X1))+atan(b,dot(s,X2)),u=log(tan(min(w1*.5+.004,1.56))/tan(min(w2*.5+.004,1.56))),n=fbm3(s*3.);psi+=.22*(n-.5)*smoothstep(.1,.5,min(w1,w2));
  float strang=fbm2(vec2(psi*8.,u*.55+3.)),fad=vn(vec2(psi*46.,u*1.3)),grob=.5+.5*cos(psi*17.),band=(exp(-sq(psi/1.15))+.45*exp(-sq(psi/2.8)))*smoothstep(3.05,1.9,abs(psi)),riss=1.-.75*exp(-sq((u-.25-.5*(n-.5))/.28));
  vec3 c=band*riss*(.10+2.3*strang*strang*(.35+.9*fad)*(.35+.65*grob))*mix(vec3(.36,.50,1.05),vec3(1.10,.52,.34),smoothstep(-1.1,1.3,u+1.4*(n-.5)))*.21;
  c+=vec3(.55,.66,1.2)*(exp(-w1*11.)*.10+exp(-w1*48.)*.9)+vec3(1.25,.70,.42)*(exp(-w2*11.)*.10+exp(-w2*48.)*.9);
  c+=vec3(.55,.16,.42)*.05*smoothstep(.56,.86,fbm3(s*3.1+20.))+vec3(.05,.32,.40)*.05*smoothstep(.58,.86,fbm3(s*2.7+40.));
  float fein=pow(h31(floor(s*420.)),240.);c+=fein*vec3(.5,.55,.65)*(.4+band*2.);c*=uNacht;
  vec3 N;vec2 q;float S=mix(4.6,.60,uNacht);
  float k=kreis(d,uRing,.155,N,q);
  if(dot(d,uRing)>.80){                                         // no flat ring: its dust hangs on the lines of its own field, in shells one inside the other, open at both poles
    vec3 e0=normalize(cross(vec3(0.,1.,0.),uRing)),f0=cross(uRing,e0),X=e0*cos(.42)+f0*sin(.42),Y=-e0*sin(.42)+f0*cos(.42),so=vec3(dot(uSonne,X),dot(uSonne,Y),dot(uSonne,uRing));
    float ll=dot(q,q),z1=ll<1.?-sqrt(1.-ll):2.9,A=0.,B=0.,z0=-2.9,jit=h31(vec3(gl_FragCoord.xy,3.));
    if(abs(q.x)<3.&&abs(q.y)<1.6)for(int i=0;i<44;i++){float z=mix(z0,z1,(float(i)+jit)/44.);vec3 p=vec3(q,z);p.yz=vec2(p.y*.955-p.z*.296,p.y*.296+p.z*.955);   // tipped towards us a little
      float ro=dot(p.xz,p.xz),r2=ro+p.y*p.y;if(r2<1.||ro<.02)continue;float L=r2*sqrt(r2)/ro,az=atan(p.x,p.z);if(L>3.1)continue;
      float w=smoothstep(1.22,1.34,L)*smoothstep(3.05,2.5,L),sch=pow(.5+.5*cos((L+.05*sin(az*3.+L*2.))*15.7),7.),fa=vn(vec2(az*14.+L*2.,3.))*.55+vn(vec2(az*47.,L*2.+9.))*.65;w*=(.025+2.5*sch)*smoothstep(.25,.90,fa)/(.55+.45*r2);
      float ls=dot(p,so);w*=ls<0.&&dot(p-so*ls,p-so*ls)<1.?.06:1.;A+=w*(z1-z0)/44.;B+=w*smoothstep(1.3,2.8,L)*(z1-z0)/44.;}
    if(k>0.){float li=pow(clamp(dot(N,uSonne)*1.15+.08,0.,1.),.8);vec3 Q=vec3(q.x*.35,q.y,sqrt(max(1.-dot(q,q),0.))*.35);
      float g=clamp(.5+.46*sin((q.y+.05*fbm3(Q*3.))*19.)+.60*(fbm3(Q*vec3(3.,10.,3.)+vec3(uZeit*.004,0.,0.))-.5),0.,1.);
      vec3 t=mix(vec3(.98,.56,.30),vec3(.30,.52,.72),g);t=mix(t,vec3(.95,.90,.82),smoothstep(.62,.80,fbm3(Q*vec3(5.,22.,5.)))*.6);
      float sch=1.-.35*pow(.5+.5*cos(q.x*15.7),3.)*smoothstep(.95,.3,abs(q.y));c=mix(c,t*(li*sch+.004)*S*(1.-.3*dot(q,q)),k);}
    float sr=.35+.75*pow(max(dot(uSonne,uRing),0.),6.)+.65*smoothstep(.4,-.6,dot(uSonne,uRing)),o1=1.-exp(-A*1.15);c=mix(c,mix(vec3(1.,.86,.70),vec3(.80,.62,.98),clamp(B/max(A,1e-3),0.,1.))*S*.60*sr,o1*.85);}
  k=kreis(d,uMondA,.030,N,q);if(k>0.)c=mix(c,vec3(.80,.78,.74)*(clamp(dot(N,uSonne)*1.3,0.,1.)*(.55+.75*fbm3(N*5.))+.004)*S,k);
  k=kreis(d,uMondB,.082,N,q);if(k>0.){float t=fbm3(N*3.+7.),z=fbm3(N*9.);c=mix(c,mix(vec3(.72,.36,.24),vec3(.95,.74,.58),smoothstep(.35,.65,t*.7+z*.3))*(clamp(dot(N,uSonne)*1.25,0.,1.)*(.7+.5*z)+.004)*S,k);}
  gl_FragColor=vec4(c,1.);}`
Effect.ShadersStore.sterneVertexShader=`precision highp float;attribute vec3 position;attribute vec2 uv;attribute vec4 color;uniform mat4 viewProjection,uStern;uniform vec3 eye;uniform vec3 uRing;uniform vec2 uPx;uniform float uZeit,uLinie,uNacht;varying vec2 vU;varying vec4 vC;
void main(){vec3 d=(uStern*vec4(position,0.)).xyz;vec4 q=viewProjection*vec4(eye+d*200.,1.);float s=color.a;q.xy+=(uv*2.-1.)*uPx*s*q.w;gl_Position=vec4(q.xy,q.w*.9999999,q.w);vU=uv*2.-1.;
  vC=vec4(color.rgb*smoothstep(.45,.95,uNacht)*(.75+.25*sin(uZeit*(2.+3.*fract(position.x*91.))+position.y*400.))*smoothstep(.155,.158,acos(clamp(dot(normalize(d),uRing),-1.,1.))),1.);}`
Effect.ShadersStore.sterneFragmentShader='precision highp float;varying vec2 vU;varying vec4 vC;void main(){float r=dot(vU,vU);gl_FragColor=vec4(vC.rgb*(exp(-r*7.)*1.6+exp(-r*2.2)*.25)*step(r,1.),1.);}'
Effect.ShadersStore.linieVertexShader='precision highp float;attribute vec3 position;uniform mat4 viewProjection,uStern;uniform vec3 eye;void main(){vec3 d=(uStern*vec4(position,0.)).xyz;vec4 q=viewProjection*vec4(eye+d*200.,1.);gl_Position=vec4(q.xy,q.w*.9999999,q.w);}'
Effect.ShadersStore.linieFragmentShader='precision highp float;uniform float uLinie;void main(){gl_FragColor=vec4(vec3(.30,.62,.72)*uLinie,1.);}'

// Constellations: name, centre (declination, hour angle in degrees), size, points in the plane, lines.
export const BILDER=[
  ['Der Hammer',38,10,15,[[-1,.9],[.2,1.1],[1.1,.8],[1.0,.35],[.15,.55],[-.9,.45],[.1,.1],[0,-.5],[-.05,-1.1]],[[0,1],[1,2],[2,3],[3,4],[4,5],[5,0],[4,6],[6,7],[7,8]]],
  ['Die Schlafende',14,52,19,[[-1.3,-.1],[-.95,.25],[-.4,.65],[.2,.75],[.8,.5],[1.3,.1],[-.6,-.6],[-.1,-.65],[.55,-.6],[-.5,.1],[.4,.1]],[[0,1],[1,2],[2,3],[3,4],[4,5],[1,9],[9,10],[10,4],[9,6],[9,7],[10,8]]],
  ['Das Zahnrad',58,-70,13,[[0,1],[.71,.71],[1,0],[.71,-.71],[0,-1],[-.71,-.71],[-1,0],[-.71,.71],[0,0]],[[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,7],[7,0],[8,0],[8,3],[8,5]]],
  ['Der Angler',-8,-28,18,[[0,.6],[-1.2,.1],[-.35,-.1],[0,-.35],[.35,-.1],[1.2,.1],[.1,-.8],[-.05,-1.3]],[[0,1],[1,2],[2,3],[3,4],[4,5],[5,0],[3,6],[6,7]]],
  ['Der Letzte seiner Art',-42,40,21,[[-1.4,.1],[-.8,.45],[0,.5],[.7,.25],[1.2,.45],[1.4,.0],[.75,-.05],[0,-.35],[-.8,-.3],[-.3,-.8]],[[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,7],[7,8],[8,0],[7,9]]],
  ['Die Laterne',4,120,14,[[0,1.2],[0,.7],[-.5,.4],[-.45,-.4],[0,-.65],[.45,-.4],[.5,.4],[0,0]],[[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,1],[7,4]]],
  ['Der Wanderer',30,160,18,[[0,1.2],[0,.75],[-.55,.35],[.6,.45],[0,-.05],[-.45,-1.1],[.5,-1.0],[.95,.9]],[[0,1],[1,2],[1,3],[3,7],[1,4],[4,5],[4,6]]],
  ['Die Drei Brüder',-30,-120,12,[[-.9,-.4],[0,.05],[.9,.5]],[[0,1],[1,2]]],
  ['Der Kelch',-58,-150,14,[[-.9,.9],[.9,.9],[.45,.1],[-.45,.1],[0,-.5],[-.4,-1],[.4,-1]],[[0,1],[1,2],[2,3],[3,0],[2,4],[3,4],[4,5],[4,6],[5,6]]]]

export class Himmel{
  constructor(scene,engine){this.s=scene;this.e=engine;this.zeit=0;this.linie=0;this.richtungen()}
  richtungen(){this.ring=richtung(10,-64);this.mondB=richtung(16,163)}
  async load(){
    const scene=this.s,data=new Uint8Array(await bytes('/planet/wolke.bin')),n=96
    this.vol=new RawTexture3D(data,n,n,n,Constants.TEXTUREFORMAT_RG,scene,true,false,Texture.TRILINEAR_SAMPLINGMODE);this.vol.wrapU=this.vol.wrapV=this.vol.wrapR=Texture.WRAP_ADDRESSMODE
    const u=['viewProjection','eye','uSonne','uHimmel','uDunst','uZeit','uWolken','uNacht','uTief','uModus','uPol','uFinst','uPuls','uRegen','uRing','uFern','uGurt','uMondA','uMondB','uStern','uPx','uLinie','uProbe'],mats=this.mats=[]
    const mat=(name,attributes,samplers,mode,index,mesh)=>{const m=new ShaderMaterial(name,scene,name,{attributes,uniforms:u,samplers,needAlphaBlending:true});m.backFaceCulling=false;m.disableDepthWrite=true;m.alphaMode=mode;m.alpha=.999
      if(samplers.length)m.setTexture('tWolke',this.vol);mesh.material=m;mesh.alwaysSelectAsActiveMesh=true;mesh.isPickable=false;mesh.alphaIndex=index;mats.push(m);mesh.onBeforeRenderObservable.add(()=>m.setVector3('eye',scene.activeCamera?.globalPosition??scene._mirroredCameraPosition??this.auge));return m}
    const dome=n=>MeshBuilder.CreateBox(n,{size:2},scene)
    this.raum=dome('Weltraum');mat('weltraum',['position'],[],Constants.ALPHA_ONEONE,0,this.raum)
    this.sterne=this.punkte();mat('sterne',['position','uv','color'],[],Constants.ALPHA_ONEONE,1,this.sterne)
    this.linien=this.striche();mat('linie',['position'],[],Constants.ALPHA_ONEONE,2,this.linien);this.linien.setEnabled(false)
    this.dom=dome('Himmel');mat('himmel',['position'],['tWolke'],Constants.ALPHA_DISABLE,3,this.dom)
    this.decke=dome('Decke');mat('himmel',['position'],['tWolke'],Constants.ALPHA_DISABLE,1000,this.decke)
    this.bilder2=[[this.dom,3],[this.decke,1000]].map(([d,index])=>{d.layerMask=0x10000000   // seen by the small picture only
      const b=new RenderTargetTexture(d.name+'sbild',{ratio:.42},scene,{generateMipMaps:false,type:Constants.TEXTURETYPE_HALF_FLOAT,samplingMode:Texture.BILINEAR_SAMPLINGMODE,generateDepthBuffer:false});b.wrapU=b.wrapV=Texture.CLAMP_ADDRESSMODE;b.renderList=[d];b.clearColor=new Color4(0,0,0,0);b.ignoreCameraViewport=true;scene.customRenderTargets.push(b)
      const q=dome(d.name+'fläche'),m=new ShaderMaterial(q.name,scene,'himmelsbild',{attributes:['position'],uniforms:['viewProjection','eye','uPx'],samplers:['tBild'],needAlphaBlending:true});m.backFaceCulling=false;m.disableDepthWrite=true;m.alphaMode=Constants.ALPHA_PREMULTIPLIED;m.alpha=.999;m.setTexture('tBild',b)
      if(index===1000)m.depthFunction=Constants.ALWAYS;q.material=m;q.alwaysSelectAsActiveMesh=true;q.isPickable=false;q.alphaIndex=index;q.onBeforeRenderObservable.add(()=>{m.setVector3('eye',scene.activeCamera.globalPosition);m.setVector2('uPx',{x:1/this.e.getRenderWidth(true),y:1/this.e.getRenderHeight(true)})});return{q,b,d}})
    // light of the sky for all materials
    const probe=this.probe=new ReflectionProbe('Himmelslicht',256,scene,true,true);probe.renderList.push(this.dom);probe.refreshRate=0;scene.environmentTexture=probe.cubeTexture;probe.cubeTexture.lodGenerationScale=.8;{const c=probe.cubeTexture;c.coordinatesMode=Texture.CUBIC_MODE;Matrix.ScalingToRef(1,-1,-1,c.getReflectionTextureMatrix())}   // left alone Babylon looks it up mirrored: gleaming things show the ground below instead of the sky above, and of its two ways to the ambient light only one turns y round
    probe.cubeTexture.onBeforeRenderObservable.add(()=>{this.imLicht=true;mats[3].setFloat('uWolken',.75*this.wolken);mats[3].setFloat('uProbe',1)});probe.cubeTexture.onAfterRenderObservable.add(()=>{mats[3].setFloat('uWolken',this.wolken);mats[3].setFloat('uProbe',0)})
  }
  punkte(){
    const P=[],U=[],C=[],I=[];let k=0
    const add=(d,s,c)=>{for(const[a,b]of[[0,0],[1,0],[1,1],[0,1]]){P.push(d.x,d.y,d.z);U.push(a,b);C.push(...c,s)}I.push(k,k+1,k+2,k,k+2,k+3);k+=4}
    const tone=q=>q<.2?[.62,.74,1.15]:q<.7?[.95,.97,1.05]:q<.9?[1.1,.92,.66]:[1.2,.62,.40]
    for(let i=0;i<3400;i++){const z=hash(i,1)*2-1,a=hash(i,2)*TAU,r=Math.sqrt(1-z*z),m=Math.pow(hash(i,3),7);const v=.35+2.4*m;add(new Vector3(r*Math.cos(a),z,r*Math.sin(a)),1.5+2.6*m,tone(hash(i,4)).map(x=>x*v))}
    this.bilder=BILDER.map(([name,la,lo,size,pts,lines],b)=>{const c=richtung(la,lo),e=Vector3.Cross(new Vector3(0,1,0),c).normalize(),n=Vector3.Cross(c,e),k=size*Math.PI/180
      const p=pts.map(([x,y],i)=>{const d=c.add(e.scale(x*k)).add(n.scale(y*k)).normalize();add(d,4.2+1.6*hash(b,i,5),tone(hash(b,i)).map(q=>q*(2.6+1.6*hash(b,i,7))));return d});return{name,c,p,lines}})
    return this.mesh('Sterne',P,I,{uv:U,color:C})
  }
  striche(){const P=[],I=[];for(const b of this.bilder)for(const[i,j]of b.lines){const p=b.p[i],q=b.p[j],d=q.subtract(p),l=d.length();d.scaleInPlace(1/l);const w=Vector3.Cross(p,d).normalize().scale(.0011),g=Math.min(.022,l*.2),a=p.add(d.scale(g)),z=q.subtract(d.scale(g)),k=P.length/3
      for(const v of[a.add(w),a.subtract(w),z.subtract(w),z.add(w)])P.push(v.x,v.y,v.z);I.push(k,k+1,k+2,k,k+2,k+3)}
    return this.mesh('Sternbilder',P,I,{})}
  mesh(name,P,I,{uv,color}){const m=new Mesh(name,this.s),d=new VertexData();d.positions=P;d.indices=I;if(uv)d.uvs=uv;d.applyToMesh(m);if(color)m.setVerticesBuffer(new VertexBuffer(this.e,color,'color',false,false,4));return m}
  sonne(phi){const t=.31,x=Math.cos(t);return new Vector3(x*Math.sin(phi),Math.sin(t)*.55,x*Math.cos(phi)).normalize()}
  // Local hour of the sun at a place, and the angle that gives a wanted hour there.
  stunde(d,phi){return((12+(Math.atan2(d.x,d.z)-phi)/TAU*24)%24+24)%24}
  abend(d){const c=(.02-.1735*d.y)/(.9848*Math.sqrt(Math.max(1-d.y*d.y,1e-6)));return 12+Math.acos(clamp(c,-1,1))/TAU*24}   // the hour when the sun touches the horizon: further north later
  winkel(d,stunde){return Math.atan2(d.x,d.z)-(stunde-12)/24*TAU}
  update(cam,t,phi,o){                                          // o: tief (under water), wolken, dunst override
    const up=cam.normalizeToNew(),s=this.sonne(phi),mu=Vector3.Dot(up,s),alt=cam.length()-1304
    this.auge=cam;this.mu=mu;this.s_=s;this.nacht=smooth(mu,.02,-.18);this.wolken=(o.wolken??1)*(1-.58*smooth(alt,350,900))
    const winkel=Math.acos(clamp(Vector3.Dot(s,this.ring),-1,1)),f=this.finst=1-smooth(winkel,.126,.184),dawn=Math.exp(-Math.pow((mu-.04)/(mu>.04?.27:.17),2))*(1-f),day=smooth(mu,-.12,.35)*(1-.93*f)   // f: how far the ringed planet covers the sun
    // Colours of light and haze follow the height of the sun.
    const L=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k)
    const pol=smooth(Math.abs(Vector3.Dot(up,MAG)),.42,.70),nl=(o.nachtton??[.255,.330,.640]).map((v,i)=>v+[.010,.090,.020][i]*pol)   // the night is never black: light of the galaxy, near the poles the polar light
    this.himmelLicht=L(L(nl,[.28,.43,.40],day),[.37,.24,.45],dawn*.75)
    this.dunst=L(L([.098+.004*pol,.105+.034*pol,.270+.006*pol],[.60,.72,.62],day),[.40,.23,.31],dawn*.80)
    this.boden=L([.075,.060,.100],[.13,.105,.10],day).map((x,i)=>x*(1+.35*this.nacht)+dawn*[.115,.060,.070][i])
    this.sonnenfarbe=L([1,.43,.26],[1,.93,.84],smooth(mu,-.02,.38));this.staerke=5.0*smooth(mu,-.055,.16)*smooth(mu,-.05,.10)*(1-.985*f);this.nacht=Math.max(this.nacht,.72*f)
    if(o.farbe)this.dunst=L(this.dunst,o.farbe.map(c=>c*(this.dunst[0]+this.dunst[1]+this.dunst[2])/1.6),o.anteil*(1-.65*dawn))
    const c=Math.cos(phi),q=Math.sin(phi),stern=[c,0,q,0,0,1,0,0,-q,0,c,0,0,0,0,1],back=[c,0,-q,0,0,1,0,0,q,0,c,0,0,0,0,1]
    const ma=phi*.93+1.1,mond=new Vector3(.94*Math.sin(-ma),.30,.94*Math.cos(-ma)).normalize();this.mondA=mond
    const px=this.e.getRenderHeight(),as=this.e.getRenderWidth()/px
    for(const[i,m]of this.mats.entries()){
      m.setVector3('uSonne',s);m.setVector3('uHimmel',new Vector3(...this.himmelLicht));m.setVector3('uDunst',new Vector3(...(o.tief?o.wasser:this.dunst)));m.setFloat('uZeit',t);m.setFloat('uWolken',this.wolken);m.setFloat('uNacht',i?this.nacht:Math.max(this.nacht,smooth(alt,150,600)));m.setFloat('uTief',o.tief?1:0);m.setVector2('uGurt',GURTBAND);m.setVector4('uRegen',{x:o.regen?.[0]??0,y:o.regen?.[1]??1,z:o.regen?.[2]??0,w:o.tief?0:o.regen?.[3]??0})
      m.setFloat('uModus',i===4?1:0);m.setFloat('uFinst',f);m.setFloat('uFern',smooth(alt,420,900));m.setVector2('uPuls',{x:o.puls?.[0]??0,y:o.tief?0:o.puls?.[1]??0});m.setFloat('uPol',smooth(Math.abs(Vector3.Dot(up,MAG)),.42,.70));m.setVector3('uRing',this.ring);m.setVector3('uMondA',mond);m.setVector3('uMondB',this.mondB);m.setMatrix('uStern',MAT(i===0?back:stern));m.setVector2('uPx',{x:1.05/px/as*1.6,y:1.05/px*1.6});m.setFloat('uLinie',this.linie*(.15+.85*this.nacht))}
    for(const[i,b]of this.bilder2.entries()){const an=i?alt>170:true;b.d.setEnabled(an);b.q.setEnabled(an);b.b.refreshRate=an?1:0}this.linien.setEnabled(this.linie>.01&&!o.tief);this.raum.setEnabled(!o.tief);this.sterne.setEnabled(!o.tief&&(this.nacht>.01||alt>200))
    // Ambient light as a smooth function of the direction: sky above, ground below, a little more towards the sun.
    const S=o.tief?o.wasser.map(x=>x*3.3):this.himmelLicht.map((x,i)=>x*[1.14,.88,1.10][i]*(1+.40*dawn+.28*this.nacht)),G=o.tief?o.wasser.map(x=>x*1.5):this.boden,p=new SphericalPolynomial()
    // y and z are turned round because the matrix of the sky picture turns them round
    const set=(v,k)=>{const a=(S[k]+G[k])/2,b=(S[k]-G[k])/2,e=.16*this.sonnenfarbe[k]*day*(o.tief?0:1);v.x[ACH[k]]=up.x*b+s.x*e;v.y[ACH[k]]=-up.y*b-s.y*e;v.z[ACH[k]]=-up.z*b-s.z*e;v.xx[ACH[k]]=v.yy[ACH[k]]=v.zz[ACH[k]]=a+.02}
    for(let k=0;k<3;k++)set(p,k)
    this.probe.cubeTexture.sphericalPolynomial=p
    if(!this.letzte||t-this.letzte>1.2||t<this.letzte||Vector3.DistanceSquared(this.letzteOrt,cam)>900||Math.abs(this.letztePhi-phi)>.02||this.letzteTief!==o.tief){this.letzte=t;this.letzteOrt=cam.clone();this.letztePhi=phi;this.letzteTief=o.tief;this.probe.position.copyFrom(cam);this.probe.cubeTexture.resetRefreshCounter()}
  }
}
const ACH=['x','y','z'],GURTBAND={x:0,y:.13}   // middle and half width of the belt, as sines of the magnetic latitude
const MAT=a=>Matrix.FromArray(a)
