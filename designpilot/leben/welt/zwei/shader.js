// How the second planet looks: ground, water, leaves, stone and hide.  Its one law: everything has two faces, one for the sun and one for the light of the sister.
import {hex} from '../kugel.js'
import {NOISE,CAUSTIC as ALTES,WETTER as WETTER1,DUENUNG} from '../shader.js'
import {anker} from '../system.js'
// the clock of the breakers: slower than on the first planet, and the pauses between them are longer and more uneven.  The sand dries slowly, it only follows the big sets
const WETTER=WETTER1.replace('2.*wr(vec2(t*.047-h*.004,q*.006+31.))-1.','sin(t*.05-h*.004+4.*lage)')+`float ruhig(vec3 p,float t){return t*.8+1.3*wr(vec2(t*.23,dot(p,QUER)*.01+50.));}`
const ANKER2=`vec3(${anker(2).map(x=>x.toFixed(6)).join(',')})`
// the net of light on the ground of a shallow sea: bright seams between cells that wander, each at a pace of its own, the same size in all directions
const CAUSTIC=ALTES.replace(/float kaustik.*\n?/,'')+`vec2 zelle(vec3 q,float t){vec3 z=floor(q),f=fract(q);float a=9.,b=9.;for(int i=0;i<27;i++){vec3 e=vec3(i%3,(i/3)%3,i/9)-1.,h=vec3(h31(z+e),h31(z+e+37.),h31(z+e+71.)),d=e+.5+.42*sin(t*(.55+.95*h.zxy)+h*6.283)-f;float l=dot(d,d);if(l<a){b=a;a=l;}else if(l<b)b=l;}return sqrt(vec2(a,b));}
float kaustik(vec3 p,vec3 u,float t){if(taucht(dot(p,u)-1630.)<=0.)return 0.;vec3 q=p*1.05;q+=.35*vec3(vn3(q*1.1+vec3(t*.21,0.,0.)),vn3(q.yzx*1.1+vec3(0.,t*.17,5.)),vn3(q.zxy*1.1+vec3(9.,0.,t*.19)));vec2 a=zelle(q,t*.8);float n=a.y-a.x;return .06+exp(-n*13.)*(.22+.75*a.x*a.x);}`
// ground: name, picture, metres per tile, colour, roughness, how much of the colour of the picture stays
// a mirror under a red sky shows red, but not signal red
const RUHIG='{float hr=dot(finalRadianceScaled,vec3(.35,.45,.20)),st=max(finalRadianceScaled.r-finalRadianceScaled.b,0.)/(hr+.02);finalRadianceScaled=mix(finalRadianceScaled,hr*vec3(1.12,.96,.92),.62*smoothstep(.7,2.2,st));}'
const BODEN=[['wiese','leafy_grass',2.3,'#50682f',.94,.25],['lichtgras','leafy_grass',2.9,'#7a8344',.94,.2],['waldboden','forest_ground_04',2.6,'#665038',.95,.45],['moos','mossy_rock',2.2,'#4d602b',.96,.2],['erde','brown_mud_leaves_01',2.4,'#64553c',.95,.35],['steppe','gravelly_sand',2.8,'#b99f66',.95,.3],
  ['strand','gravelly_sand',2.4,'#c6ae7e',.93,.3],['kies','dry_river_pebbles',2.0,'#8b8373',.80,.5],['geroell','rocky_gravel',2.6,'#857d6e',.88,.5],['fels','cliff_side',5.5,'#9b9285',.86,.4],['schnee','Snow008A',5.2,'#aab7c8',.80,.1],['eis','snow_02',6.0,'#3a5563',.22,.1],
  ['marsch','brown_mud_leaves_01',2.6,'#454f2e',.80,.3],['heide','mossy_rock',2.4,'#5a4a50',.95,.12],['grund','coast_sand_rocks_02',3.0,'#8fa08a',.92,.4],['schlick','brown_mud_leaves_01',3.0,'#4f5a58',.85,.2]]
export const BILDER=[...new Set(BODEN.map(b=>b[1]).filter(b=>b!=='cliff_side')),'Snow010A','cliff_side']
const vec=(v,n=4)=>v.map(x=>x.toFixed(n)).join(',')
// The colour of living ground, the same for the soil, for the blades that stand in it and for the far hills: patches of old and young growth, a few hundred metres and a few metres wide
export const TON=`
// distance to the nearest edge between plates
float bruch(vec2 p){vec2 i=floor(p),f=p-i;float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(float(x),float(y)),q=i+g,h=fract(sin(vec2(dot(q,vec2(12.7,31.1)),dot(q,vec2(26.9,18.3))))*4375.85);float d=length(g+h-f);if(d<a){b=a;a=d;}else b=min(b,d);}return b-a;}
vec3 wuchs(vec3 P){float a=vn3(P*.0085+3.),b=vn3(P*.045+11.),c=vn3(P*.21+5.);return mix(vec3(.80,.95,.84),vec3(1.30,1.10,.66),smoothstep(.25,.80,a*.55+b*.30+c*.15))*(.80+.40*b);}`
export const BLOCK=`
// stone within reach of the hand: a sharp picture from three sides at two sizes.  g = its slope
uniform sampler2D tStein;
const mat2 LAGER=mat2(.574,.819,-.819,.574);   // turned against the axes of the world, or its rows would show
float nahstein(vec3 P,vec3 N,vec3 a,vec3 b,int lagen,out vec3 g){vec3 k=pow(abs(N)*vec3(1.,.66,1.),vec3(10.));k/=k.x+k.y+k.z;k=max(k-.03,0.);k/=k.x+k.y+k.z;g=vec3(0.);float l=0.;for(int i=0;i<lagen;i++){float s=i==0?.62:.173;vec3 Q=i==0?P:P+3.7;mat2 L=i==0?LAGER:mat2(LAGER[1],-LAGER[0]),M=L*s;
  vec3 X=vec3(.33,.5,.5),Y=X,Z=X;if(k.x>0.)X=textureGrad(tStein,M*Q.zy,M*a.zy,M*b.zy).rgb;if(k.y>0.)Y=textureGrad(tStein,M*Q.xz,M*a.xz,M*b.xz).rgb;if(k.z>0.)Z=textureGrad(tStein,M*Q.xy,M*a.xy,M*b.xy).rgb;vec2 x=(X.yz*2.-1.)*L,y=(Y.yz*2.-1.)*L,z=(Z.yz*2.-1.)*L;
  g+=(vec3(0.,x.y,x.x)*k.x+vec3(y.x,0.,y.y)*k.y+vec3(z.xy,0.)*k.z)*(i==0?1.7:.45);l+=(X.r*k.x+Y.r*k.y+Z.r*k.z)*3.*(i==0?.86:.14);}return l;}   // one picture leads, the large one only tints it: two of equal strength across each other are a felt of fibres
// the cold stone close by: the same for the ground and for all that lies on it
vec3 baenke(vec3 P,float alt,float n2,float dist,float steh){float z=alt+1.6*(vn3(P*.035+9.)-.5)+.10*(n2-.5);z=z*.62+.45*vn3(vec3(z*.9,3.,7.));float l=floor(z),r=z-l,fu=min(r,1.-r),t=mix(fract(sin(l*12.99)*4375.85),fract(sin((l+(r<.5?-1.:1.))*12.99)*4375.85),.5*smoothstep(.22,.0,fu)),j=floor(z+.5),breit=.018+.05*vn3(P*.7+j*3.);   // j = the joint, the same number seen from both sides
 
  return mix(vec3(1.),mix(mix(vec3(.74,.76,.80),vec3(1.18,1.14,1.06),t),vec3(1.),.25),steh)*(1.-.55*steh*smoothstep(breit+.0012*dist,breit*.3,fu)*smoothstep(.42,.62,vn3(P*.16+j*7.)*.6+vn3(P*.5+j*3.)*.4)*step(.3,fract(j*.618)))*(.82+.36*vn3(P*.06+31.));}
vec3 kaltstein(vec3 P,float l){float a=vn3(P*.8),b=vn3(P*13.)*.5+vn3(P.yzx*37.+5.)*.5;vec3 c=mix(vec3(.285,.280,.270),vec3(.37,.35,.315),smoothstep(.25,.75,vn3(P*.11)*.5+a*.5))*.64*(.03+.97*pow(l,1.7))*(.80+.40*b);
  return mix(c,vec3(.33,.235,.14)*(.35+.75*l),.42*smoothstep(.56,.72,vn3(P*1.3+70.)*.6+b*.4));}
// stone breaks into blocks: which block this is (three numbers of its own) and how far the nearest joint is
// (eight cells are enough: a ninth cannot be nearer than g, so the joint is never drawn wrong)
vec4 block(vec3 p){vec3 i=floor(p-.5),f=p-i,w=vec3(0.),r2=abs(fract(p-.5)-.5);float a=9.,b=9.,g=1.25-max(r2.x,max(r2.y,r2.z));for(int k=0;k<8;k++){vec3 e=vec3(k&1,(k>>1)&1,k>>2);float h=h31(i+e);vec3 r=fract(h*vec3(1.,57.3,911.7)),d=e+.25+.5*r-f;float l=dot(d,d);if(l<a){b=a;a=l;w=r;}else if(l<b)b=l;}return vec4(w,max(0.,min(sqrt(b),g)-sqrt(a)));}
`
// What stands in the way of the night: the haze in front of a dark hill is dark
const NACHT=`
#ifdef FOG
{vec3 v=normalize(vPositionW-vEyePosition.xyz),U=normalize(vPositionW);finalColor.rgb-=vFogColor*(1.-fog)*.35*smoothstep(.03,.4,dot(v,U));}
#endif
`
export const GROUND={vertex:{
  CUSTOM_VERTEX_DEFINITIONS:'attribute vec4 w0,w1,w2,w3,stein;attribute vec2 karte;varying vec4 vW0,vW1,vW2,vW3,vStein;varying vec2 vKarte;',
  CUSTOM_VERTEX_MAIN_END:'vW0=w0;vW1=w1;vW2=w2;vW3=w3;vStein=stein;vKarte=karte;'
},fragment:{
  CUSTOM_FRAGMENT_DEFINITIONS:`uniform highp sampler2DArray tFarbe,tNormal;varying vec4 vW0,vW1,vW2,vW3,vStein;varying vec2 vKarte;${NOISE}${CAUSTIC}${TON}
const vec4 TONE[16]=vec4[16](${BODEN.map(b=>`vec4(${vec(hex(b[3]))},${b[4].toFixed(2)})`).join(',')});
const vec3 ART[16]=vec3[16](${BODEN.map(b=>`vec3(${BILDER.indexOf(b[1])}.,${(1/b[2]).toFixed(4)},${b[5].toFixed(2)})`).join(',')});
const float LEBT[16]=float[16](1.,1.,.25,.8,.1,.35,0.,0.,0.,0.,0.,0.,.8,.55,0.,0.);
const float SCHRITT=${(1630*Math.PI/2/2560).toFixed(4)};float gEisig=0.;vec3 gN,gGlut,gS=vec3(0.);float gRough;float lu(vec3 c){return dot(c,vec3(.3,.59,.11));}
// the two directions of the map on this side of the cube.  Taken from the neighbouring point of the screen they would be a raster of dots close by: a world this large has no digits left there
const vec3 SX[6]=vec3[6](vec3(0.,1.,0.),vec3(0.,0.,1.),vec3(0.,0.,1.),vec3(1.,0.,0.),vec3(1.,0.,0.),vec3(0.,1.,0.)),SY[6]=vec3[6](vec3(0.,0.,1.),vec3(0.,1.,0.),vec3(1.,0.,0.),vec3(0.,0.,1.),vec3(0.,1.,0.),vec3(1.,0.,0.)),SC[6]=vec3[6](vec3(1.,0.,0.),vec3(-1.,0.,0.),vec3(0.,1.,0.),vec3(0.,-1.,0.),vec3(0.,0.,1.),vec3(0.,0.,-1.));
void achsen(vec3 U,out vec3 a,out vec3 b){int s=0;float m=-2.;for(int i=0;i<6;i++){float d=dot(U,SC[i]);if(d>m){m=d;s=i;}}a=normalize(SX[s]-U*dot(SX[s],U));b=normalize(SY[s]-U*dot(SY[s],U));}
${BLOCK}// one kind of ground: its picture twice, turned and at another size, so that no tile can be counted.  rgb, a = height for the seams; n = slope
vec4 lage(int i,vec2 p,vec2 dx,vec2 dy,float misch,out vec2 n){vec3 A=ART[i];float s=A.y;mat2 m=mat2(.788,-.616,.616,.788)*.43;vec2 u=p*s,v=m*p*s+.37;
  vec4 a=textureGrad(tFarbe,vec3(u,A.x),dx*s,dy*s),b=textureGrad(tFarbe,vec3(v,A.x),m*dx*s,m*dy*s);float schief=i==11?1.153:1.;vec2 na=textureGrad(tNormal,vec3(u,A.x),dx*s,dy*s).xy*2.-schief,nb=(textureGrad(tNormal,vec3(v,A.x),m*dx*s,m*dy*s).xy*2.-schief)*m;
  float k=smoothstep(.30,.70,misch);vec3 c=mix(a.rgb,b.rgb,k);c*=c;vec3 mitte=textureLod(tFarbe,vec3(.5,.5,A.x),9.).rgb;mitte*=mitte;n=mix(na,nb,k);
  float l=lu(c)/max(lu(mitte),.004);vec3 T=TONE[i].rgb;return vec4(mix(T*pow(clamp(l,.05,4.),.85),T*c/max(mitte,vec3(.004)),A.z),l);}
// snow: ledges that the wind has cut, all in one direction (so the second picture is not turned, only shifted and larger), and close by the grain of the crust.  a = height, n = slope
// On a slope the ledges give way to a grain without direction, and where it is steep the picture is laid on from the side, not from above
float korn(vec2 p,vec2 dx,vec2 dy,float s,out vec2 n){const mat2 m=mat2(.788,-.616,.616,.788)*.37;const float B=${BILDER.indexOf('Snow010A')}.;
  n=textureGrad(tNormal,vec3(p*s,B),dx*s,dy*s).xy*2.-1.+(textureGrad(tNormal,vec3(m*p*s+.4,B),m*dx*s,m*dy*s).xy*2.-1.)*m*2.7;
  return lu(textureGrad(tFarbe,vec3(p*s,B),dx*s,dy*s).rgb)*.5+lu(textureGrad(tFarbe,vec3(m*p*s+.4,B),m*dx*s,m*dy*s).rgb)*.5;}
float schneelage(vec2 p,vec2 dx,vec2 dy,float misch,float dist,vec3 hang,float h0,vec2 dh,float hng,out vec2 n){
  if(hng>=1.){vec3 k=pow(abs(hang),vec3(4.));k/=k.x+k.y+k.z;vec2 a=vec2(0.),b=vec2(0.),c=vec2(0.);float h=0.;const float t=.31;
    if(k.y>.03)h+=k.y*korn(p,dx,dy,t,a);if(k.x>.03)h+=k.x*korn(vec2(p.y,h0),vec2(dx.y,dh.x),vec2(dy.y,dh.y),t,b);if(k.z>.03)h+=k.z*korn(vec2(p.x,h0),vec2(dx.x,dh.x),vec2(dy.x,dh.y),t,c);
    n=(a*k.y+vec2(-sign(hang.x)*b.y,b.x)*k.x+vec2(c.x,-sign(hang.z)*c.y)*k.z)*.75;return mix(1.,h/.70,.85);}
const float A=${BILDER.indexOf('Snow008A')}.,B=${BILDER.indexOf('Snow010A')}.;float s=.192,t=.113,k=smoothstep(.40,.60,misch),nah=smoothstep(30.,8.,dist);vec2 ex=dx,ey=dy;{float w=1.+6.5*nah;dx*=w;dy*=w;}   // a little out of focus: its hairline cracks would shine like foil
 
  float h=lu(mix(textureGrad(tFarbe,vec3(p*s,A),dx*s,dy*s).rgb,textureGrad(tFarbe,vec3(p*t+.37,A),dx*t,dy*t).rgb,k));n=mix(textureGrad(tNormal,vec3(p*s,A),dx*s,dy*s).xy,textureGrad(tNormal,vec3(p*t+.37,A),dx*t,dy*t).xy,k)*2.-1.;n*=mix(1.,.72,nah);h=mix(h,.70,.40*nah);   // its ledges end in points like torn paper: close by they are only a hint, the long ridges of WIND carry the snow
  if(nah>.01){const float f=.71;float w=mix(.45,1.,smoothstep(.36,.60,misch));h+=(lu(textureGrad(tFarbe,vec3(p.yx*f,B),ex.yx*f,ey.yx*f).rgb)-.70)*nah*.74*w;n+=.90*w*(textureGrad(tNormal,vec3(p.yx*f,B),ex.yx*f,ey.yx*f).yx*2.-1.)*nah;}
  if(hng>0.){vec2 m;float g=korn(p,dx,dy,.31,m);h=mix(h,.105+.85*g,hng);n=mix(n,m*.75,hng);}return h/.70;}
vec4 wand(vec3 p,vec3 k,vec3 a,vec3 b,float s,float F,out vec3 g){vec4 o=vec4(0.);g=vec3(0.);a*=s;b*=s;
  if(k.x>.04){vec3 u=vec3(p.zy*s,F);vec2 n=textureGrad(tNormal,u,a.zy,b.zy).xy*2.-1.;o+=textureGrad(tFarbe,u,a.zy,b.zy)*k.x;g+=vec3(0.,n.y,n.x)*k.x;}
  if(k.y>.04){vec3 u=vec3(p.xz*s,F);vec2 n=textureGrad(tNormal,u,a.xz,b.xz).xy*2.-1.;o+=textureGrad(tFarbe,u,a.xz,b.xz)*k.y;g+=vec3(n.x,0.,n.y)*k.y;}
  if(k.z>.04){vec3 u=vec3(p.xy*s,F);vec2 n=textureGrad(tNormal,u,a.xy,b.xy).xy*2.-1.;o+=textureGrad(tFarbe,u,a.xy,b.xy)*k.z;g+=vec3(n.x,n.y,0.)*k.z;}return o;}
// the same picture without its repeat: every patch of the wall shows another piece of it, and the patches melt into each other
vec4 wandfrei(vec3 p,float z,vec3 k,vec3 a,vec3 b,float s,float F,out vec3 g){float i=floor(z),f=smoothstep(.30,.70,fract(z));
  #define STUECK(i) (vec3(sin((i)*3.7+1.),sin((i)*7.3+2.),sin((i)*5.1+4.))*(3./s))
  if(f<=0.)return wand(p+STUECK(i),k,a,b,s,F,g);if(f>=1.)return wand(p+STUECK(i+1.),k,a,b,s,F,g);
  vec3 g2;vec4 u=wand(p+STUECK(i),k,a,b,s,F,g),v=wand(p+STUECK(i+1.),k,a,b,s,F,g2);f=smoothstep(.0,1.,f+1.4*f*(1.-f)*(dot(v.rgb,vec3(1.))-dot(u.rgb,vec3(1.))));g=mix(g,g2,f);return mix(u,v,f);}`,
  CUSTOM_FRAGMENT_UPDATE_ALBEDO:`
  {vec3 P=vPositionW,U=normalize(P),N=normalize(vNormalW),dPx=dFdx(P),dPy=dFdy(P);float alt=length(P)-gBasis.x,dist=distance(P,vEyePosition.xyz),steil=1.-dot(N,U);
  vec2 q=vKarte,dx=dFdx(q),dy=dFdy(q);float det=dx.x*dy.y-dx.y*dy.x;vec3 TX=(dPx*dy.y-dPy*dx.y)/(abs(det)<1e-9?1e-9:det),TY=(dPy*dx.x-dPx*dy.x)/(abs(det)<1e-9?1e-9:det);
  float W[16]=float[16](vW0.x,vW0.y,vW0.z,vW0.w,vW1.x,vW1.y,vW1.z,vW1.w,vW2.x,vW2.y,vW2.z,vW2.w,vW3.x,vW3.y,vW3.z,vW3.w);
  float n1=vn3(P*.33),n2=vn3(P*.071+9.),n3=vn3(P*1.7+4.),misch=n1*.6+n2*.4;{float k=max(.03,1.-smoothstep(.14,.30,steil+.30*(n3-.5)+.20*(n1-.5)));float vor=W[0]+W[1]+W[3];W[0]*=k;W[1]*=k;W[3]*=mix(k,1.,.25);W[8]+=vor-W[0]-W[1]-W[3];}   // turf does not hold on a steep slope: it breaks up between the stones
  // the sea has eaten the snow away above its highest wave: there it ends with the same rim as everywhere, over wet pebbles
  if(W[10]>0.&&alt<2.4&&W[11]<.02){float k=W[10]*smoothstep(1.9,.6,alt+1.5*(n1-.5)+.7*(n3-.5)+.35*(vn3(P*4.3)-.5));W[10]-=k;W[7]+=k;}
  // snow lies on the ground, it does not fade into it: a ragged rim, a shadow at its foot
  float saum=0.,w9=W[9],s0=W[10],schneeig=smoothstep(.03,.30,s0),kalt=max(smoothstep(.02,.30,s0),smoothstep(.86,.91,abs(U.y))),fuss=0.,matsch=0.;vec3 rand=vec3(0.),schnee;vec2 sF=vec2(0.);if(s0>.004&&s0<.996){
    #define RAUH(p) (.55*vn3((p)*.8+61.)+.34*vn3((p)*1.7+4.)+.16*vn3((p)*3.1+9.)-.08+(.17*vn3((p)*5.3)+.055*vn3((p)*17.)+.02*vn3((p).yzx*43.)-.122)*rn0)
    #define REST(p,s) (.42*smoothstep(.57,.69,vn3((p)*2.1+33.)*.62+.38*vn3((p)*6.1+7.))*smoothstep(.02,.14,s))   // schneerest() in rasen.js
    float rn0=smoothstep(50.,12.,dist),q0=RAUH(P),r=s0+q0+REST(P-vec3(.8,0.,.6)*(.62*dot(P,vec3(.8,0.,.6))),s0)-.445+.30*smoothstep(.55,.90,s0),br=max(mix(.025,.055,smoothstep(.45,.65,vn3(P*.9+7.))*rn0),.0022*dist),staub=(vn3(P*83.)*.5+vn3(P.yzx*190.+3.)*.5-.5)*.20*smoothstep(15.,3.,dist)+(vn3(P*11.+3.)*.6+vn3(P.zxy*27.)*.4-.5)*.22*smoothstep(28.,9.,dist),s=smoothstep(.5-br,.5+br,r+staub);fuss=smoothstep(.30,.5,r)*(1.-s);if(dist<40.&&r>.24&&r<.52){float kn=vn3(P*13.)*.5+vn3(P.yzx*31.+5.)*.5;s=max(s,smoothstep(.0,.05,kn-.68-(.50-r)*1.6)*smoothstep(40.,25.,dist)*smoothstep(.24,.12,steil));}matsch=smoothstep(.12,.42,r)*(1.-s);{float z=smoothstep(.15,.5,w9/(1.-s0));matsch*=1.-z;fuss*=1.-.8*z;}
    if(dist<40.&&r>.40&&r<.80){vec3 a=normalize(cross(U,vec3(.3,.8,-.52))),b=cross(a,U),g=a*(RAUH(P+a*.05)-q0)+b*(RAUH(P+b*.05)-q0);g*=20.;rand=g/max(length(g),.6)*.62*smoothstep(.66,.51,r)*s*smoothstep(40.,18.,dist);}
    {float tief=smoothstep(.97,.80,s0);saum=s*smoothstep(.62,.5,r)*tief;rand*=tief;}float m=(1.-s)/(1.-s0);for(int i=0;i<16;i++)W[i]*=m;W[10]=s;}
  // between the blocks of a cold wall (fels_kuppe, fels_bank) there is no bare ground: snow fills the gullies up to sixty degrees
  {float k=smoothstep(.86,.91,abs(U.y))*step(1.5,alt)*(1.-smoothstep(.44,.52,steil+.12*(n3-.5)+.20*(vn3(P*4.3)-.5)+.16*(vn3(P*11.)-.5)+.12*(vn3(P*31.)-.5)))*W[9];W[9]-=k;W[10]+=k;}
  s0=W[11];if(s0>.004&&s0<.996){float r=s0+.40*(vn3(P*1.1+17.)-.5)+.25*(n3-.5)+.14*(vn3(P*9.)-.5)*smoothstep(50.,12.,dist),s=smoothstep(.44,.56,r),m=(1.-s)/(1.-s0);for(int i=0;i<16;i++)W[i]*=m;W[11]=s;}
  // the three strongest kinds of ground are drawn, chosen first, so that the graphics card gets no pictures inside of a loop
  vec3 c=vec3(0.);vec2 sl=vec2(0.);float ws=0.,ro=0.,leb=0.;ivec3 I=ivec3(0);vec3 G=vec3(0.);
  for(int i=0;i<16;i++){float w=W[i];if(w>G.x){G=vec3(w,G.xy);I=ivec3(i,I.xy);}else if(w>G.y){G=vec3(G.x,w,G.y);I=ivec3(I.x,i,I.y);}else if(w>G.z){G.z=w;I.z=i;}}
  {float h=W[10]*(1.-smoothstep(.52,.44,steil+.07*(n3-.5)+.05*(n1-.5)+(dist<60.?.055*(vn3(P*6.1)-.5)+.030*(vn3(P*19.)-.5):0.)))*smoothstep(.02,.15,w9)*max(0.,1.-2.*vStein.b);W[10]-=h;W[9]+=h;}   // steeper than thirty-five degrees it has slid off
  float fw=W[9],fb=mix(.025,.07,smoothstep(15.,60.,dist)),fg=fw+.30*(n3-.5)+.24*(n1-.5),f=fw>.0?smoothstep(.33-fb,.33+fb,fg+(kalt>0.&&dist<60.&&abs(fg-.33)<.21?(.16*(vn3(P*6.7+2.)-.5)+.10*(vn3(P*21.)-.5))*smoothstep(60.,20.,dist)*smoothstep(.30,.12,steil):0.)+.20*smoothstep(.22,.40,steil)*kalt):0.;bool frei=f<.999;   // bare rock covers the ground altogether: its pictures are not looked up there, but for the snow, which the ledges share
  vec4 L0=vec4(0.),L1=vec4(0.),L2=vec4(0.);vec2 S0=vec2(0.),S1=vec2(0.),S2=vec2(0.);if(frei||I.x==10)L0=lage(I.x,q,dx,dy,misch,S0);if(G.y>.03&&(frei||I.y==10))L1=lage(I.y,q,dx,dy,misch,S1);if(G.z>.06&&(frei||I.z==10))L2=lage(I.z,q,dx,dy,misch,S2);else G.z=0.;
  G+=.60*G*(1.-G)*(min(vec3(L0.a,L1.a,L2.a),2.)-1.)+G*(1.-G)*(.45*(n3-.5)+1.3*(n1-.5));vec3 lb=vec3(LEBT[I.x],LEBT[I.y],LEBT[I.z]),wu=wuchs(P);G=max(G-max(G.x,max(G.y,G.z))+mix(.40,.80,smoothstep(.2,.7,min(lb.x,lb.y))),0.)*step(.03,G);
  c=L0.rgb*mix(vec3(1.),wu,lb.x)*G.x+L1.rgb*mix(vec3(1.),wu,lb.y)*G.y+L2.rgb*mix(vec3(1.),wu,lb.z)*G.z;sl=S0*G.x+S1*G.y+S2*G.z;ro=dot(vec3(TONE[I.x].a,TONE[I.y].a,TONE[I.z].a),G);leb=dot(lb,G);ws=G.x+G.y+G.z;
  c/=max(ws,1e-4);sl/=max(ws,1e-4);ro/=max(ws,1e-4);leb/=max(ws,1e-4);
  // scree is no carpet of equal pebbles: fine earth fills the gaps first and then whole patches, and the stones stand out of it
  {float kw=(I.x==7||I.x==8?G.x:0.)+(I.y==7||I.y==8?G.y:0.)+(I.z==7||I.z==8?G.z:0.);kw/=max(ws,1e-4);if(kw>.05){float hl=lu(c)/.235,fuell=smoothstep(.46,.60,vn3(P*.9+3.)*.5+vn3(P*3.7)*.3+vn3(P*13.)*.2-.16*(hl-1.));c*=mix(1.,.62+.40*hl,kw*smoothstep(70.,20.,dist));c=mix(c,vec3(.335,.285,.215)*(.62+.5*n1+.35*vn3(P*27.)*smoothstep(20.,6.,dist)),fuell*kw*.88);c*=mix(1.,min(1.,.30/max(lu(c),.01)),kw*.8);sl*=mix(1.,mix(1.7,.35,fuell),kw);}}
  // snow: the wind has pressed it into slabs and undercut them.  Each slab ends in a sharp step of a hand's breadth, bright above and blue below; between the steps the snow is even and has a fine grain
  {float g=lu(c);c=mix(c,mix(vec3(.30,.255,.175),vec3(.20,.165,.12),smoothstep(.35,.65,vn3(P*2.3+12.)))*(.45+3.2*g),matsch*.80*(1.-W[11]));}c*=1.-.35*fuss;schnee=vec3(.42,.46,.53);float wehr=0.,wehe=0.;if(W[11]>.01){   // the wind has laid it down in tongues that thin out to a veil of grains, thicker where it is broken off
    #define WEH(p) (vn3((p)*vec3(.09,.13,.09)+5.)*.54+.24*vn3(vec3(dot(p,vec3(.8,0.,.6))*.34,dot(p,vec3(-.6,0.,.8))*1.5,(p).y*1.5+2.))+.13*vn3(vec3(dot(p,vec3(.8,0.,.6))*1.3,dot(p,vec3(-.6,0.,.8))*5.7,(p).y*5.7+4.))+.03*vn3((p)*11.+7.)+.01)
    float fr=smoothstep(45.,12.,dist);wehr=WEH(P)-.555+fr*(.020*(vn3(P*41.)-.5)+.016*(vn3(P.yzx*97.)-.5));wehe=smoothstep(-.012-.02*fr,.022+.02*fr,wehr);
    if(fr>.01&&abs(wehr)<.10){vec3 a=normalize(cross(U,vec3(.3,.8,-.52))),b=cross(a,U);float w0=WEH(P);vec3 g=(a*(WEH(P+a*.06)-w0)+b*(WEH(P+b*.06)-w0))*14.;rand+=g/max(length(g),.5)*.55*smoothstep(.085,.02,wehr)*wehe*fr*smoothstep(.5,1.,W[11]);}}
  float sn=W[10]+W[11]*wehe,fk=W[9]>.02?kalt:0.,sa=max(sn,fk);if(sa>.03){const vec3 wd=vec3(.8,0.,.6),wq=vec3(-.6,0.,.8);   // fixed axes: measured along the ground at P itself every place would lie at nought
    float streif=smoothstep(.0,.30,dot(N,gSonne.xyz));   // light goes through snow: where the sun only grazes it no grain is half black, half white
    #define WIND(p) (vn3(vec3(dot(p,wd)*.17+1.6*n2,dot(p,wq)*.95+.5*n1,3.+n2))*.66+vn3(vec3(dot(p,wd)*.42,dot(p,wq)*2.9+.6*n1,9.))*.34)
    float g0=WIND(P),hier=smoothstep(.36,.60,vn3(P*.13+33.)*.75+n1*.25)*smoothstep(110.,22.,dist)*mix(.35,1.,smoothstep(3.,14.,dist)),fein=smoothstep(90.,25.,dist),kamm=smoothstep(.22,.80,g0);vec2 g=vec2(WIND(P+wd*.07)-g0,WIND(P+wq*.07)-g0)*(1.5/.07);g.y*=g.y>0.?1.5:.6;float stufe=0.,platte=0.;if(dist<42.&&steil<.30){float w=smoothstep(42.,16.,dist)*smoothstep(.36,.54,vn3(P*.37+5.)*.7+vn3(P*1.1+2.)*.3)*smoothstep(.30,.16,steil),x=dot(P,wd),y=dot(P,wq),z=x*.40+1.5*vn3(vec3(x*.10,y*.42,17.))+.36*vn3(vec3(x*.35,y*1.4,4.))+.07*vn3(vec3(x*1.2,y*4.6,8.)),t=fract(z),k=.010+.0025*dist+.09*smoothstep(.42,.70,vn3(P*.55+51.));platte=floor(z);stufe=w*(smoothstep(0.,k,t)*exp(-t*6.5)-.32*exp((t-1.)*16.));}   // the crust breaks off in ledges that face the wind: a sharp edge, below it a shade that fades, and gaps between them.  The noise climbs more slowly than x does: no edge closes to the outline of a puddle
      // close by it has ripples a hand wide, in patches; they fade before they would flicker
    float riefe=0.;if(dist<16.&&steil<.35){float w=smoothstep(16.,6.,dist)*smoothstep(.40,.56,vn3(P*.8+61.)*.7+vn3(P*2.3+6.)*.3)*smoothstep(.55,.18,(abs(dot(dPx,wd))+abs(dot(dPy,wd)))*5.5);w*=.35+.9*fract(platte*.618);if(w>0.){float d=.55*(fract(platte*.381)-.5),x=dot(P,wd)+d*dot(P,wq),y=dot(P,wq)-d*dot(P,wd),t=fract(x*5.5+platte*.37+1.7*vn3(vec3(x*1.1,y*2.1,3.))+.5*vn3(vec3(x*3.,y*7.,8.)));riefe=w*(.25+1.1*vn3(vec3(x*.9,y*1.7,21.)))*(smoothstep(0.,.18,t)*exp(-t*4.)-.45*smoothstep(.35,1.,t)*smoothstep(1.,.94,t));}}
    // the wind planes long ridges: steep on one side, drawn out on the other
    vec3 H1,H2;achsen(U,H1,H2);float hng=smoothstep(.10,.24,steil+.03*(n1-.5)),ls=schneelage(q,dx,dy,misch,dist,vec3(dot(N,H1),dot(N,U),dot(N,H2)),alt,vec2(dot(dPx,U),dot(dPy,U)),hng,sF);float relief=clamp(dot(sF,vec2(.8,.6)),-.5,.5)*smoothstep(16.,5.,dist)*(1.-.35*hng);sF*=mix(.35,1.,streif)*mix(.12,1.,smoothstep(48.,9.,dist));
    float mulde=mix(.5,vn3(P*.21+3.),smoothstep(3.,14.,dist))*.45+vn3(P*.071+20.)*.55;   // at arm's length clouds of tone are no snow, its grain is
    vec3 weiss=mix(vec3(.465,.50,.56),vec3(.53,.55,.575),smoothstep(.25,.72,mulde))*mix(1.,pow(clamp(ls,.78,1.25),1.4),smoothstep(48.,9.,dist)*.75+.10);
    weiss*=mix(vec3(1.),mix(vec3(.86,.90,.96),vec3(1.05),kamm),hier*mix(.5,1.,streif));weiss*=mix(1.,.80,saum*fein);weiss*=1.-vec3(.026,.021,.014)*clamp(g.y+.5*g.x,-3.,3.5)*mix(.5,1.,hier)*smoothstep(40.,8.,dist)*(1.-.6*hng);weiss*=1.-vec3(.30,.25,.17)*stufe-vec3(.25,.21,.15)*riefe;weiss*=1.-vec3(1.15,1.,.76)*relief*(1.-.55*streif);   // without the sun the bend of the normal shows nothing: the sky is brighter on one side
    vec3 kruste=vec3(0.);{float glatt=mix(.45,1.,smoothstep(.40,.66,vn3(P*.9+21.)*.6+vn3(P*vec3(.35,.9,.6)+40.)*.4)),nm=smoothstep(30.,8.,dist)*glatt,nk=smoothstep(12.,3.5,dist)*glatt;if(nm>.0){const mat3 D3=mat3(.36,.48,-.80,-.80,.60,0.,.48,.64,.60);vec3 p=D3*P,a=vec3(vn3(p*15.),vn3(p.yzx*15.+3.),vn3(p.zxy*15.+7.))-.5;kruste=a*.05*nm;weiss*=1.+.03*a.x*nm;if(nk>.0){vec3 b=vec3(vn3(p*118.),vn3(p.yzx*118.+3.),vn3(p.zxy*118.+7.))-.5;kruste+=b*.17*nk;weiss*=1.+.12*b.y*nk;float na=smoothstep(3.2,1.,dist)*glatt;if(na>.0){vec3 d=vec3(vn3(p*230.),vn3(p.yzx*230.+3.),vn3(p.zxy*230.+7.))-.5;kruste+=d*.38*na;weiss*=1.+.18*d.x*na;}}}}
    weiss*=mix(.87,1.,gNass.y)*(1.-vec3(.48,.42,.33)*max(0.,2.*vStein.b-1.));schnee=weiss;c=mix(c,weiss,sn);ro=mix(mix(ro,.42,matsch*.65),.82,sn);sl=mix(sl,sF*1.45,sn);
    gS=(wd*g.x+wq*g.y)*.24*mix(.25*fein,1.,hier)*(1.-.45*hng)*sa*mix(.5,1.,streif)+wd*((.75*stufe+.33*riefe)*sa)+rand*mix(.15,1.,streif)+kruste*sa*mix(.45,1.15,streif);
    {vec3 q=P*vec3(.035,.05,.035)+40.;float w0=vn3(q),e=.5;gS+=(wd*(vn3(q+wd*e*.04)-w0)+wq*(vn3(q+wq*e*.04)-w0))*(9.*sa*smoothstep(900.,200.,dist));}

    vec3 zf=floor(P*60.);float fz=fract(sin(dot(zf,vec3(12.99,78.23,37.72)))*4375.85),bl=fract(fz*7.3+dot(normalize(vEyePosition.xyz-P),vec3(3.1,2.3,4.7)));c+=sn*step(.988,fz)*smoothstep(.90,1.,bl)*smoothstep(13.,3.,dist)*2.0;}
  // ice: dark and clear where the wind keeps it bare, bubbles below, thin drifts on top.  A crack is a sheet that goes down slantwise: bright at its upper edge, fading below; it swells and thins out, and many end in the open
  if(W[11]>.03){vec3 V=normalize(vEyePosition.xyz-P),tief=(V-U*dot(V,U))/max(dot(V,U),.25);float fern=smoothstep(160.,25.,dist);vec3 aP=abs(P),wirr=vec3(vn3(P*.38),vn3(P.yzx*.38+8.),vn3(P.zxy*.38+17.))-.5,fein=vec3(vn3(P*2.9),vn3(P.yzx*2.9+5.),vn3(P.zxy*2.9+9.))-.5,zack=.7*(abs(fract(P.yzx*.63+P.zxy*.27+.5*wirr)-.5)-.25)+.34*smoothstep(-.12,.22,fein.y+.6*wirr.z)*(abs(fract(P.zxy*1.7-P.yzx*.8+1.3*fein+2.*wirr)-.5)-.25)+.12*smoothstep(.15,-.2,fein.x)*(abs(fract(P.yzx*5.1+P.zxy*2.2+2.*fein.zxy)-.5)-.25),Q=P+.6*wirr+.05*fein+zack;
    #define EBEN(q) (aP.y>max(aP.x,aP.z)?(q).xz:aP.x>aP.z?(q).yz:(q).xy)
    float kr=vn3(P*.055+21.),da=smoothstep(.28,.52,kr*.6+vn3(P*.17+4.)*.4),da2=smoothstep(.38,.60,vn3(P*.13+30.)*.6+vn3(P*.6+3.)*.4),pb=dist*.00016/max(dot(V,U),.12),dick=.0008+.0095*pow(vn3(P*.24+50.)*.6+vn3(P*1.7+31.)*.4,3.)+pb,r1=bruch(EBEN(Q)*vec2(.085,.13)),wand=0.;
    for(int i=1;i<5;i++){float z=float(i)*.11;wand=max(wand,smoothstep(.026,.0,bruch(EBEN(Q-tief*z+wirr*z*1.6)*vec2(.085,.13)))*(1.-float(i)*.21));}
    float r2=fern>.01?bruch(EBEN(P-tief*.06+.45*wirr+.06*fein+.8*zack)*.36+7.):1.,riss=max(smoothstep(dick,dick*.45,r1)*(.25+.75*smoothstep(.3,.7,vn3(P*1.3+77.)))*mix(1.,.45+.75*vn3(P*21.),smoothstep(14.,4.,dist))*da,.50*smoothstep((.003+.016*pow(vn3(P*1.1+3.),2.))+pb*2.,.0,r2)*smoothstep(.22,.62,vn3(P*.8+44.))*mix(1.,.4+.9*vn3(P*17.),smoothstep(12.,3.,dist))*fern*da2),hof=.62*wand*smoothstep(.25,.75,vn3(P*.7+15.))*(.45+.85*vn3(P*5.3))*da*fern+.05*smoothstep(.22,.0,r1)*da,blase=0.;
    // bubbles of gas froze in one above the other while they rose: round, small, in swarms
    float schwarm=smoothstep(.52,.68,vn3(P*.55+4.))*smoothstep(13.,5.,dist);if(schwarm>.01)for(int i=0;i<3;i++){vec2 b=EBEN(P-tief*(.03+.19*float(i))+.05*fein)*(6.+2.*float(i)),k=floor(b);float h=h31(vec3(k,float(i)+3.)),rb=.03+.27*pow(fract(h*37.),2.2);vec2 m=b-k-.32-.36*fract(h*vec2(91.7,513.1));float d=length(m*vec2(1.,.75+.5*fract(h*77.)))/rb*(.85+.3*vn3(P*16.));blase=max(blase,step(h,.42)*schwarm*(1.-.36*float(i))*smoothstep(1.,.45+.1*float(i),d)*(.45+.55*fract(h*911.))*(.75+.5*clamp(m.x/rb,-.5,.5)));}
    vec3 e=mix(vec3(.018,.040,.054),vec3(.075,.128,.150),vn3(P*.21+13.)*.7+hof);e=mix(e,vec3(.36,.45,.50),clamp(riss*.85+blase*.45,0.,1.));e*=mix(1.,.62,smoothstep(-.045,-.005,wehr)*smoothstep(45.,12.,dist));
    // loose snow drives over it in thin veils and catches on every roughness
    {vec3 wd=normalize(cross(U,vec3(.3,.8,-.52))),wq=cross(wd,U);float sch=vn3(vec3(dot(P,wd)*.22,dot(P,wq)*1.5,3.)+wirr)*.5+vn3(vec3(dot(P,wd)*1.1,dot(P,wq)*7.,9.)+fein)*.3+vn3(P*23.)*.2*smoothstep(25.,6.,dist)+.1*smoothstep(6.,25.,dist),v=smoothstep(.43,.60,sch+.22*(vn3(P*.09+70.)-.5));e=mix(e,vec3(.52,.57,.63),v*.55);riss=max(riss,v*.6);}
    float bar=W[11]*(1.-wehe);gEisig=bar;c=mix(c,e,bar);ro=mix(ro,.18+.25*riss,bar);}
  c*=.82+.36*n2;c*=mix(1.,.80+.42*n3,smoothstep(60.,12.,dist));
  // far away a meadow is not lawn: tufts and hollows give it a grain that stays visible
  if(leb>.001){float korn=vn3(P*.62)*.6+vn3(P*1.9)*.4;c*=mix(1.,.72+.56*korn,leb*smoothstep(8.,40.,dist)*smoothstep(400.,90.,dist));}
  // and it keeps the tone of the blades, which show their dry tips and their shadows
  if(leb>.001&&dist>16.){float w=leb*smoothstep(16.,42.,dist),halm=mix(.5,vn3(P*5.3)*.55+vn3(P*11.7)*.45,smoothstep(150.,60.,dist)),g=lu(c);c=mix(c,mix(g*vec3(.86,1.16,.40),g*vec3(1.06,1.12,.46),smoothstep(.40,.72,n2*.5+halm*.5))*(.66+.76*halm),w*.70);}
  c*=mix(1.,.62,leb*smoothstep(34.,10.,dist));                   // between the blades it is darker
  vec3 K1,K2;achsen(U,K1,K2);TX=K1-N*dot(K1,N);TY=K2-N*dot(K2,N);float kraft=smoothstep(140.,20.,dist)*.85;gN=normalize(N-(normalize(TX)*sl.x+normalize(TY)*sl.y)*kraft*.75-gS);
  // stone: walls show the picture of a cliff from three sides, in layers, with moss where it can hold
  if(f>.002){   // where no rock will show, none is worked out
    // the layers lie level where they are, not along the axes of the world, and sag a little
    vec3 T1=K1,T2=K2;   // no derivative is taken in here: inside of a branch neighbouring pixels may not have run, and the rim got black specks
    vec3 F=vec3(q.x*SCHRITT+1.1*vn3(P*.31+80.)+.22*vn3(P*1.3+81.),alt+1.6*n2+.25*n1+3.2*vn3(vec3(alt*.085,P.xz*.004))+16.*vn3(P*.0105+50.),q.y*SCHRITT+1.1*vn3(P*.31+90.)+.22*vn3(P*1.3+91.)),Fx=vec3(dx.x*SCHRITT,dot(dPx,U),dx.y*SCHRITT),Fy=vec3(dy.x*SCHRITT,dot(dPy,U),dy.y*SCHRITT),k=pow(abs(vec3(dot(N,T1),dot(N,U)*.82,dot(N,T2))),vec3(6.));k/=k.x+k.y+k.z;vec3 g1,g2;const float FW=${(BILDER.length-1).toFixed(1)};float zf=vn3(P*vec3(.075)+60.)*7.+n1*.5;g1=vec3(0.);vec4 a=vec4(.44);if(kalt>0.||dist<80.)a=wandfrei(F,zf,k,Fx,Fy,.115,FW,g1);vec4 b=wandfrei(F+7.,zf*.45+3.,k,Fx,Fy,.031,FW,g2);float l=lu(a.rgb*a.rgb)*5.2*.55+mix(.18,lu(b.rgb*b.rgb)*5.2,mix(.35,1.,smoothstep(8.,45.,dist)))*.6,schicht=mix(vn3(vec3(alt*.13+3.*n2,n2*3.,2.))*.7+vn3(vec3(alt*.55+2.*n1,5.,1.))*.3,.25+.5*vn3(P*.045+70.),smoothstep(60.,220.,dist)*.65),rinne=vn3(P*.23+40.),hs=smoothstep(mix(20.,75.,kalt),mix(6.,30.,kalt),dist),bank=smoothstep(.36,.62,vn3(vec3(alt*.17+2.2*n2,n2*4.+9.,3.))*.65+vn3(P*.028+50.)*.35);   // thick smooth beds between thin crumbling ones

    vec3 st=mix(vec3(.30,.275,.245),vec3(.46,.40,.32),smoothstep(.3,.7,schicht))*mix(1.,l,mix(.26,.70,bank)*(1.-.65*(1.-kalt)*smoothstep(25.,80.,dist)))*mix(1.10,.80,bank)*(.55+.45*n1+.45*rinne)*.64;float moos=smoothstep(.60,.16,steil+.55*(n1-.5)+.30*(n3-.5)+.25*(n2-.5))*smoothstep(95.,70.,alt)*(1.-.8*kalt);vec3 mt=vec3(.098,.128,.045)*mix(vec3(1.),wu,.6)*(.55+.9*n3);
    vec3 gh=vec3(0.),kst=vec3(0.);if(hs>0.){vec3 NG=cross(dPx,dPy);NG*=(dot(NG,N)<0.?-1.:1.)/max(length(NG),1e-12);float gl=nahstein(P,normalize(N+.9*NG),dPx,dPy,2,gh);kst=kaltstein(P,gl);st*=mix(1.,(.40+.62*gl)/max(.35,l*.9+.1),hs);g1*=1.-.6*hs;}vec3 grob=g1;float nahe=smoothstep(26.,9.,dist)*(1.-.75*hs);if(nahe>.01){vec3 g3,g4;vec4 e=wand(F,k,Fx,Fy,.47,FW,g3),m=wand(F,k,Fx,Fy,.55,${BILDER.indexOf('mossy_rock')}.,g4);float le=lu(e.rgb*e.rgb)*5.2,lm=lu(m.rgb*m.rgb)*6.;st*=mix(1.,.24+.86*le,nahe);mt*=mix(1.,(.30+.60*lm)*(.45+1.1*vn3(P*31.)),nahe);moos=mix(moos,smoothstep(.50,.76,moos*.9*smoothstep(.45,.95,fw)+.30*(lm-1.)+1.1*(vn3(P*2.9)*.5+vn3(P*8.3)*.5-.5)),nahe);g1+=mix(g3,g4,moos)*nahe*1.35;float arm=0.;if(arm>.01){vec3 g5;vec4 z=wand(F.yzx+3.,k.yzx,Fx.yzx,Fy.yzx,1.45,FW,g5);st*=mix(1.,.40+3.4*lu(z.rgb*z.rgb),arm);g1+=g5.zxy*arm*.8;}}
    st=mix(st,mt,moos*.9);st=mix(st,vec3(.42,.43,.30),.30*smoothstep(.62,.80,vn3(P*.9+20.)*.6+(dist<200.?.25*vn3(P*5.3)+.15*vn3(P*17.):.2)+.12*(l-1.)));
    vec3 gf=g1*mix(.75,1.35,bank)+g2*mix(.12,1.1,smoothstep(8.,45.,dist));   // the coarse picture is blown up tenfold: close by one of its cracks would be a ruled line
    // it has broken along its beds and across them: every block stands a little askew, has a tone of its own, and a dark joint around it
    float kf=.5;vec3 kn=N;{vec3 B=F+vec3(1.4*n1+.5*n3,.45*n3,1.4*n2+.5*n3);vec4 gr=block(B*vec3(.10,.38,.10)+7.);float fern=(1.-kalt)*smoothstep(25.,80.,dist),nk=smoothstep(260.,120.,dist)*(1.-fern);vec4 kl=nk>.01?block(B*vec3(.30,1.15,.30)):vec4(.5,.5,.5,1.);float mg=smoothstep(.0,.30,gr.w),mk=smoothstep(.0,.30,kl.w);vec3 r=(gr.xyz-.5)*.75*mg+(kl.xyz-.5)*.65*nk*mk;float mn=0.,offen=0.;vec4 kk=vec4(.5,.5,.5,1.);if(kalt>0.&&dist<26.){vec3 w3=vec3(q.x*SCHRITT,alt+1.6*n2,q.y*SCHRITT);w3+=.05*(vec3(vn3(P*7.),vn3(P.yzx*7.+4.),vn3(P.zxy*7.+8.))-.5);kk=block(w3*vec3(1.05,2.6,1.05)+3.);mn=smoothstep(26.,12.,dist)*kalt;r+=(kk.xyz-.5)*1.25*mn*smoothstep(.0,.10,kk.w);offen=smoothstep(.42,.62,vn3(P*.85+15.)*.6+vn3(P*2.7+6.)*.4);kf=kk.x;}   // a joint opens and closes again: no net of closed cells
      r*=1.+1.1*fern;if(fern>0.){   // seen from afar a high wall is cut by gullies with ribs between them: light and shade, not paint
        #define RINNE(q) (abs(vn3((q)*vec3(.055,.012,.055)+3.)-.5)*2.)
        float w=fern*smoothstep(.16,.40,steil),g0=RINNE(F);r.x-=(RINNE(F+vec3(1.5,0.,0.))-g0)*9.*w;r.z-=(RINNE(F+vec3(0.,0.,1.5))-g0)*9.*w;st*=mix(1.,.58+.95*min(g0,.55),w);
        vec3 gb;float gl=nahstein(F*vec3(.030,.021,.030),vec3(dot(N,T1),dot(N,U),dot(N,T2)),Fx*vec3(.030,.021,.030),Fy*vec3(.030,.021,.030),1,gb);r+=gb*2.*w;st*=mix(1.,clamp(.05+1.*pow(gl,2.4),.25,1.7),w);float z=alt*.075+2.2*n2+.35*n1,j=floor(z+.5);st*=1.-w*(.50*smoothstep(.10,.02,abs(z-j))*smoothstep(.35,.55,n1*.6+rinne*.4)-.16*(fract(sin(floor(z)*12.99)*4375.85)-.5));}   // and broken: the picture of the stone, fifty metres wide
      if(fern>0.)st*=1.-.26*fern*max(smoothstep(.045,.0,gr.w)*smoothstep(.30,.5,vn3(P*.05+3.)),.7*nk*smoothstep(.05,.0,kl.w)*smoothstep(.4,.6,vn3(P*.09+8.)));   // from afar the steps of the land itself shall be seen, not what is painted on them
      kn=normalize(N+(T1*r.x+U*r.y*.8+T2*r.z)*smoothstep(900.,250.,dist));st*=(.82+.36*kk.x*mn+.18*(1.-mn))*(1.-.45*mn*offen*smoothstep(.012+.05*offen,.0,kk.w))*(1.-.30*mn*(1.-offen)*smoothstep(.06,.0,kl.w));
      st*=mix(1.,mix(.86,.84,fern)+mix(.28,.32,fern)*gr.x,mg)*mix(1.,.90+.20*kl.y,nk*mk)*(1.-.16*nk*smoothstep(.12,.0,kl.w)*smoothstep(.50,.85,kl.z*.6+n3*.6));}
    {float w=(1.-kalt)*smoothstep(25.,80.,dist);if(w>0.)st=mix(st,vec3(.245,.222,.190)*(.80+.40*n2),.34*w*(1.-moos*.9));if(w>0.&&dot(N,U)<.30)st*=1.-.12*w*smoothstep(.0,-.12,dot(N,U)-.30)*smoothstep(.42,.60,vn3(vec3(F.x*.42,alt*.045,F.z*.42))*.65+vn3(vec3(F.x*1.5,alt*.11,F.z*1.5))*.35);}   // and what is dark on them has run down from the ledges
    vec3 rn=normalize(kn-(T1*gf.x+U*gf.y+T2*gf.z)*smoothstep(700.,90.,dist)+gh*1.4*hs);
    // in the cold land the stone is grey, and melting water has drawn dark runnels down its walls
    if(kalt>0.){st=mix(st,mix(vec3(.36,.335,.30),vec3(.50,.45,.37),n3)*(.25+.70*l)*(.75+.4*n1),.75*kalt*(1.-hs));float lauf=smoothstep(.52,.70,vn3(vec3(F.x*.42,alt*.045,F.z*.42))*.65+vn3(vec3(F.x*1.5,alt*.11,F.z*1.5))*.35)*smoothstep(.12,.40,steil)*smoothstep(10.,45.,dist);st*=mix(vec3(1.),vec3(.70,.77,.88)*(1.-.16*lauf)*(.80+.40*smoothstep(.3,.7,n2)),kalt);st=mix(st,kst*(.72+.18*kf),hs*kalt)*(1.-.20*kalt*smoothstep(.22,.40,steil))*baenke(P,alt,n2,dist,smoothstep(.18,.34,steil)*kalt);}   // between the blocks that stand out it is a joint, and lies in shade
    // where it is cold, snow stays on every ledge that looks up, and no moss
    vec3 gk=grob*mix(.75,1.35,bank)+g2*mix(.12,1.1,smoothstep(8.,45.,dist));float sh=0.,sims=0.,lip=0.;if(kalt>0.){sh=dot(normalize(mix(N,kn,.5)-(T1*gk.x+U*gk.y+T2*gk.z)*.30*smoothstep(700.,90.,dist)),U)+.14*(n3-.5)+.20*(n1-.5)+.07*(vn3(P*7.3)-.5);sh+=(vn3(P*57.)*.5+vn3(P.yzx*139.+3.)*.5-.5)*.30*smoothstep(11.,2.5,dist);float sb=.012+.0012*dist;sims=kalt*smoothstep(.70-sb,.70+sb,sh)*smoothstep(.20,.13,steil+.08*(n3-.5))*max(schneeig,smoothstep(.72,.95,fw+.12*(n3-.5))*smoothstep(.47,.56,n1*.4+n2*.6));   // not on the hem of a rock that stands in bare gravel
    lip=smoothstep(.78,.70,sh);st*=1.-.10*kalt*smoothstep(.62,.70,sh);}float fk1=smoothstep(30.,6.,dist);if(sims>0.&&fk1>0.)schnee*=mix(1.,.86+.10*vn3(P*47.)+.18*vn3(P*130.),fk1*smoothstep(.08,.30,steil));   // on a slope the picture is drawn out, grains are not
    st=mix(st,schnee*mix(vec3(1.),vec3(.80,.86,.95),lip),sims);vec3 rd=vec3(0.);if(sims>0.&&sh<.77&&dist<45.){
      #define SAUM(p) (.14*vn3((p)*1.7+4.)+.20*vn3((p)*.33)+.07*vn3((p)*7.3))
      vec3 e1=normalize(TX),e2=normalize(TY);float s1=SAUM(P);vec3 gr=(e1*(SAUM(P+e1*.03)-s1)+e2*(SAUM(P+e2*.03)-s1))*33.;rd=gr/max(length(gr),.25)*.75*smoothstep(.77,.71,sh)*smoothstep(45.,20.,dist);}   // its rim is as thick as a hand and falls off outwards
    rn=normalize(mix(rn,normalize(N+U*.35-rd-gS-(normalize(TX)*sF.x+normalize(TY)*sF.y)*.35*smoothstep(60.,10.,dist)),sims));
    c=mix(c,st,f);gN=normalize(mix(gN,rn,f));ro=mix(ro,.86,f);leb*=1.-f;}
  // wet along the water, and a dark hem where the last wave has been
  float nass=max(max(vStein.a*smoothstep(-3.,-1.,alt)*.9,smoothstep(.80,.20,alt+.25*(n1-.5)-.15*(.4+sin(gBasis.y*.071+dot(P,vec3(-.0076,0.,.0065))+2.*sin(gBasis.y*.029))))),gNass.x*(.55+.45*smoothstep(.35,.65,n1*.6+n2*.4))*step(0.,alt)*smoothstep(1.2,.3,steil));nass*=1.-.75*clamp(sn,0.,1.);c*=1.-.45*nass;ro=mix(ro,.32,nass*.75);
  if(alt<0.){c*=mix(vec3(1.),vec3(.55,.85,.9),smoothstep(0.,-7.,alt));}
  gGlut=c*kaustik(P,U,gBasis.y)*taucht(alt)*gBasis.z*max(dot(gN,U),0.)*1.2;
  c=mix(c,dot(c,vec3(.3,.55,.15))*vec3(.80,.95,1.30),.72*gNass.y);   // by night the eye sees no colours in the ground
  surfaceAlbedo=c;gRough=ro;}`,
  CUSTOM_FRAGMENT_BEFORE_LIGHTS:'{vec3 L=gSonne.xyz;float d=max(dot(normalize(vNormalW),L),0.);float x=dot(gN,L);normalW=normalize(gN-L*max(0.,x-1.5*d-.015)+L*max(0.,.45*d-x));}',
  CUSTOM_FRAGMENT_UPDATE_METALLICROUGHNESS:'metallicRoughness.g=gRough;',
  CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION:`${RUHIG}finalRadianceScaled=mix(finalRadianceScaled,dot(finalRadianceScaled,vec3(.3,.4,.3))*vec3(.92,1.,1.10),.75*gEisig)*.55;finalDiffuse*=1.-.62*gEisig;finalIrradiance*=mix(vec3(1.),vec3(2.9,2.6,2.25),gEisig);finalEmissive+=gGlut;`,
  CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR:NACHT+`
#ifdef FOG
  {vec3 U=normalize(vPositionW),L=-normalize(light0.vLightData.xyz),n=normalize(vNormalW);finalColor.rgb+=vFogColor*(1.-fog)*step(-1.,length(vPositionW)-gBasis.x)*(.55*clamp(dot(n,L)-dot(U,L),-.5,.4));}
#endif
`
}}
const WELLEN=`
vec4 dwelle(vec3 p,vec3 d,float k,float a,float t){a*=gruppe(p,d,k,t);float f=dot(p,d)*k-t*sqrt(9.8*k);return vec4(d*cos(f),sin(f))*a;}
// Breakers as on the first planet, but slower and lower: when the next one comes, how high it stands and how far it runs up differ every time
const float FLACH=.6;
float brand(vec3 p,float tief,float t){return tief*4.4+wphase(p,ruhig(p,t));}
float hoehe(vec3 p,float n){return min(.55*wog(p,n)*(.2+1.9*wh(vec2(n,3.))),1.8);}`
export const SEA={vertex:{
  CUSTOM_VERTEX_DEFINITIONS:`${NOISE}${WETTER}${DUENUNG}
attribute vec2 tief;varying float vTief,vHub,vOffen;varying vec3 vRuh;${WELLEN}`,
  CUSTOM_VERTEX_UPDATE_WORLDPOS:`
  {vTief=tief.x;vOffen=tief.y;vRuh=worldPos.xyz;vec3 U=normalize(worldPos.xyz);float t=mBasis.y,nah=1.-smoothstep(90.,260.,distance(worldPos.xyz,mEye.xyz));
  vec4 s=dwelle(vRuh,vec3(.42,.61,-.67),.19,.17,t)+dwelle(vRuh,vec3(-.71,.35,.61),.34,.10,t)+dwelle(vRuh,vec3(.58,-.55,.60),.68,.05,t)+dwelle(vRuh,vec3(-.32,-.80,-.51),1.25,.022,t);
  float amp=nah*mix(.15,1.,smoothstep(.3,5.,tief.x));float b=brand(vRuh,tief.x,t),a=hoehe(vRuh,floor(b/6.2831853+.25)),env=smoothstep(.9+.8*a,.5,tief.x)*smoothstep(-.3,.1,tief.x);float k=(pow(.5+.5*sin(b),3.)*.24*a*env+FLACH*auflauf(vRuh,ruhig(vRuh,t))*smoothstep(1.6,.2,tief.x))*nah*mix(.25,1.,tief.y);
  worldPos.xyz+=s.xyz*amp*.7+U*(s.w*amp+k+.14*(wr(vec2(t*.11,dot(vRuh,QUER)*.004+3.))-.5)*nah);vHub=s.w*amp+k;}`
},fragment:{
  CUSTOM_FRAGMENT_DEFINITIONS:`${NOISE}${WETTER}${DUENUNG}varying float vTief,vHub,vOffen;varying vec3 vRuh;vec3 wN;float wRough,wF;${WELLEN}
vec3 hang(vec3 p,vec3 d,float k,float a,float t){return d*(gruppe(p,d,k,t)*a*k*cos(dot(p,d)*k-t*sqrt(9.8*k)));}
vec3 kraus(vec3 p,vec3 A,vec3 B,float t,float f){vec3 g=vec3(0.);float k=1.9,a=.060;vec2 q=vec2(dot(p,A),dot(p,B));for(int i=0;i<9;i++){float w=float(i)*2.4;vec2 d=vec2(cos(w),sin(w));float x=dot(q,d)*k+t*sqrt(9.8*k)*.75+w*3.1,e=exp(sin(x)-1.)*cos(x)*a*exp(-sq(k*f*.40));g+=(A*d.x+B*d.y)*e;q+=d*e*1.7/k;k*=1.38;a*=.88;}return g;}`,
  CUSTOM_FRAGMENT_UPDATE_ALBEDO:`
  {vec3 p=vRuh,U=normalize(p),V=normalize(vEyePosition.xyz-vPositionW);float t=mBasis.y,dist=distance(vPositionW,vEyePosition.xyz);vec3 A=normalize(cross(U,abs(U.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))),B=cross(U,A);
  float px=dist*.0011/max(dot(V,U),.12),wind=wetter(p,t).x,boe=(.45+.95*fbm3(p*.021+A*t*.03))*(.45+1.3*wind);
  vec3 g=(hang(p,vec3(.42,.61,-.67),.19,.17,t)+hang(p,vec3(-.71,.35,.61),.34,.10,t)+hang(p,vec3(.58,-.55,.60),.68,.05,t)+hang(p,vec3(-.32,-.80,-.51),1.25,.022,t))*smoothstep(500.,120.,dist)*mix(.2,1.,smoothstep(.3,5.,vTief));
  // the plane is turned slowly from place to place, so no direction of the ripples rules a whole sea
  g+=kraus(p,A,B,t,px)*boe*mix(.35,1.,smoothstep(.2,2.5,vTief));g-=U*dot(g,U);
  wN=normalize(U-g);{vec3 r=reflect(-V,wN);float u=min(dot(r,U)-.04,0.);wN=normalize(V+normalize(r-U*u*1.1));}
  float d=max(vTief+vHub,0.);wF=pow(1.-max(dot(V,wN),0.),3.);
  vec3 flach=vec3(.055,.27,.235),mittel=vec3(.012,.125,.165),dunkel=vec3(.0045,.030,.075);
  vec3 w=mix(mix(flach,mittel,1.-exp(-d*.30)),dunkel,1.-exp(-d*.075));
  // foam: a hem that breathes on the sand, lace behind every breaker, a few white horses far out
  float b=brand(p,vTief,t),a=hoehe(p,floor(b/6.2831853+.25)),env=smoothstep(.9+.8*a,.35,vTief)*smoothstep(-.12,.10,vTief+vHub),netz=vn3(p*1.35+A*t*.13)*.5+vn3(p*3.7-B*t*.17)*.32+vn3(p*9.)*.18,wol=abs(netz*2.-1.);
  float kamm=smoothstep(.55,1.,.5+.5*sin(b))*env*smoothstep(.15,.7,a),saum=smoothstep(.20,.02,vTief+vHub+.10*(netz-.5)),lauf=pow(fract(b/6.2831853-.27),2.)*env*min(.35+.8*hoehe(p,floor(b/6.2831853-.27)),1.3);
  float schaum=clamp(max(kamm*smoothstep(.55,.34,netz+.15*(1.-kamm)),max(saum*smoothstep(.70,.42,netz),lauf*.8*smoothstep(.16,.03,wol))),0.,1.)*smoothstep(150.,30.,dist);
  float ross=smoothstep(.15,.75,wind)*1.5*smoothstep(.70,.78,fbm3(p*.045+A*t*.05))*smoothstep(.60,.72,vn3(p*.62+A*t*.4))*smoothstep(3.,9.,vTief);schaum*=mix(.12,1.,vOffen);schaum=max(schaum,.55*ross*smoothstep(900.,200.,dist));
  surfaceAlbedo=mix(w,vec3(.86,.93,.95),schaum);wRough=mix(.045+.10*smoothstep(40.,500.,dist),.7,schaum);
  float see=1.-exp(-d*.62);alpha=clamp(max(mix(.10,1.,see),schaum),0.,.985);alpha=mix(alpha,1.,wF*.6)*smoothstep(-.02,.05,vTief+vHub);
  if(mArt.z>.5){wN=-wN;float ct=abs(dot(V,U)),f=smoothstep(.62,.74,ct+.09*(vn3(p*1.2+A*t*.5)-.5));surfaceAlbedo=mix(vec3(.01,.09,.13),vec3(.35,.75,.85),f)*.6;alpha=.9;wRough=.3;}}`,
  CUSTOM_FRAGMENT_BEFORE_LIGHTS:'normalW=wN;',
  CUSTOM_FRAGMENT_UPDATE_METALLICROUGHNESS:'metallicRoughness.g=wRough;',
  CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION:`if(mArt.z>.5)finalEmissive+=surfaceAlbedo*mBasis.z*.5;${RUHIG}{float gs=max(finalSpecularScaled.r,max(finalSpecularScaled.g,finalSpecularScaled.b));finalSpecularScaled/=1.+.35*max(gs-.4,0.);}`
}}
// rivers and lakes: clear water that runs over the stones; vWeg = (across, along) in metres, vLauf = (depth, pace, fall, half width)
export const STROM={vertex:{CUSTOM_VERTEX_DEFINITIONS:'attribute vec4 lauf;attribute vec2 weg;varying vec4 vLauf;varying vec2 vWeg;',CUSTOM_VERTEX_MAIN_END:'vLauf=lauf;vWeg=weg;'},fragment:{
  CUSTOM_FRAGMENT_DEFINITIONS:`${NOISE}${WETTER}varying vec4 vLauf;varying vec2 vWeg;vec3 wN;float wRough;
float hoch(vec2 q,float t,float v){return vn(vec2(q.x*2.1,q.y*.85-t*v))*.55+vn(vec2(q.x*4.7+3.,q.y*2.1-t*v*2.1))*.30+vn(vec2(q.x*11.,q.y*5.3-t*v*4.6))*.15;}`,
  CUSTOM_FRAGMENT_UPDATE_ALBEDO:`
  {vec3 P=vPositionW,U=normalize(P),V=normalize(vEyePosition.xyz-P),N=normalize(vNormalW);float t=sBasis.y,v=vLauf.y,dist=distance(P,vEyePosition.xyz);vec2 q=vWeg,dx=dFdx(q),dy=dFdy(q);float det=dx.x*dy.y-dx.y*dy.x;det=abs(det)<1e-9?1e-9:det;vec3 X=normalize((dFdx(P)*dy.y-dFdy(P)*dx.y)/det),Y=normalize((dFdy(P)*dx.x-dFdx(P)*dy.x)/det);
  float wind=wetter(P,t).x;t+=1.5*vn(vec2(t*.21-q.y*.03,q.x*.15))+.5*vn(vec2(t*.57-q.y*.11,q.x*.3+5.));   // it comes in surges, never evenly
  float e=.05,h=hoch(q,t,v),a=(hoch(q+vec2(e,0.),t,v)-h)/e,b=(hoch(q+vec2(0.,e),t,v)-h)/e,st=(.07*(.5+1.3*wind)+.26*smoothstep(.02,.35,vLauf.z))*smoothstep(110.,15.,dist);wN=normalize(N-(X*a+Y*b)*st);
  float d=max(vLauf.x,0.),se=1.-exp(-d*.85);surfaceAlbedo=mix(vec3(.05,.17,.13),vec3(.010,.062,.066),se);
  float weiss=smoothstep(.10,.55,vLauf.z)*smoothstep(.42,.70,h+.25*vLauf.z+.22*(vn(vec2(t*.6-q.y*.35,q.x*.5+9.))-.5))+smoothstep(.12,.0,vLauf.x)*.35*smoothstep(.45,.65,h);weiss=clamp(weiss,0.,1.);surfaceAlbedo=mix(surfaceAlbedo,vec3(.85,.92,.94),weiss);wRough=mix(.05,.6,weiss);
  float fr=pow(1.-max(dot(V,wN),0.),3.);alpha=max(mix(.12+.75*se,1.,fr*.6),weiss)*smoothstep(-.01,.06,vLauf.x);}`,
  CUSTOM_FRAGMENT_BEFORE_LIGHTS:'normalW=wN;',CUSTOM_FRAGMENT_UPDATE_METALLICROUGHNESS:'metallicRoughness.g=wRough;'
}}
// How a plant moves: the whole stem bends in slow gusts that cross the land as fronts, leaves flutter.  wind = (flutter, phase, bend, pace)
export const WEHEN=`
attribute vec4 wind;${WETTER}
float gBoe=.4;
vec3 wehen(mat4 W,vec3 ro,vec3 pu,vec3 p,float t,vec4 P){vec3 U=normalize(ro);float e=fract(sin(dot(ro,vec3(12.9898,78.233,37.719)))*43758.5453)*6.2832,s=length(W[1].xyz),nass=step(wind.w,0.);
  vec2 wx=wetter(ro,t);vec3 S=normalize(WEHT-U*dot(WEHT,U)),E=cross(U,S),S0=S;S+=E*wx.y*.6;E-=S0*wx.y*.6;   // the wind veers
  // each plant swings at a pace of its own, now hardly, now wide.  Under water (nass) it is the surge of the swell that moves it
  float g=gBoe=min(wx.x,1.15),kn=.5+.42*sin(t*.19+e*5.),k=.15+2.2*kn*kn,w=t*abs(wind.w)*(.86+.045*e)+3.4*sin(t*.11+e*7.),f=mix(w*.8,t*.55+dot(ro,S0)*.12+2.2*wx.y-abs(pu.y)*.4,nass)+e;
  vec3 d=wind.z*(S*(mix(.20+1.35*g,.15,nass)+mix(.35*(.35+1.1*g),.9,nass)*k*sin(f))+E*mix(.30*(.3+g),.4,nass)*k*sin(f*.79+e));
  d+=(S0*sin(w*2.1+wind.y+e)+U*.7*sin(w*2.7+wind.y*1.7+e)+E*.6*cos(w*1.9+wind.y*2.3))*max(wind.x,0.)*(.25+1.2*g);
  float l=max(abs(pu.y),.05);d-=U*sign(pu.y)*min(dot(d,d)/(2.*l),.4*l);return d*s;}`
// wt = (time, kind of cloth, night, reach).  kinds: 0 bark, 1 leaf with two faces, 1.25 grass, 2 keeps its colour, 3 glows by night
export const WIND={vertex:{
  CUSTOM_VERTEX_DEFINITIONS:NOISE+TON+WEHEN+'\nvarying float vBoe,vEigen,vHoch;varying vec3 vWuchs;',
  CUSTOM_VERTEX_UPDATE_POSITION:`
#ifdef VERTEXCOLOR
  if(color.a>1.5){float q=color.a-2.;vec2 o=vec2(floor(q/512.),mod(q,512.))/4096.-.0625;float zu=smoothstep(.25+.3*fract(wind.y*7.3),.70,wt.z);positionUpdated.xz-=o*zu*.78;positionUpdated.y+=length(o)*zu*.85;}   // when it gets dark, by night or at noon, the blossom closes
#endif
`,
  CUSTOM_VERTEX_UPDATE_NORMAL:'{float a=wt.x*abs(wind.w)*(1.5+.8*fract(wind.y*3.7))+wind.y;normalUpdated=normalize(normalUpdated+clamp(wind.x*2.,0.,.35)*vec3(sin(a),.4*cos(a*1.4),cos(a*1.13)));}',
  CUSTOM_VERTEX_UPDATE_WORLDPOS:`
  {vec3 o=finalWorld[3].xyz,ro=o;
#ifdef INSTANCES
  ro=world3.xyz;
#endif
  worldPos.xyz+=wehen(finalWorld,ro,positionUpdated,position,wt.x,vec4(0.));vBoe=gBoe;vEigen=fract(sin(dot(ro,vec3(5.13,9.71,2.37)))*917.3+wind.y*.37);vWuchs=wuchs(ro);vHoch=positionUpdated.y*length(finalWorld[1].xyz);
  // right under the sister the grass feels her: it stands up straight and long, and slow rings of lifting run in towards the middle
  if(wt.y>1.1&&wt.y<1.5){vec3 U=normalize(ro);float r=length(cross(U,${ANKER2}))*1630.,zu=smoothstep(78.,8.,r)*step(0.,dot(U,${ANKER2}));if(zu>0.){float ph=wt.x*.9+r*.21+1.7*sin(wt.x*.13)+1.1*sin(wt.x*.071+2.),st=fract(sin(floor(ph/6.2831853+.25)*12.99)*4375.85);worldPos.xyz+=U*vHoch*zu*(.42+(.15+.85*st)*pow(.5+.5*sin(ph),3.));}}   // no ring as high as the last
  if(wind.w>0.){vec3 v=worldPos.xyz-wEye.xyz;float l=length(v);worldPos.xyz+=v/max(l,.05)*1.5*pow(max(0.,1.-l/2.4),1.3)*smoothstep(.10,.55,vHoch)*step(.0001,wind.x+wind.z*.02);}
  if(wt.w>0.){float k=smoothstep(wt.w,wt.w*.72,distance(o,wEye.xyz));worldPos.xyz=mix(o,worldPos.xyz,k);}}`
},fragment:{
  CUSTOM_FRAGMENT_DEFINITIONS:NOISE+`varying float vBoe,vEigen,vHoch;varying vec3 vWuchs;float gWende=0.,gGlimm=0.;`,
  CUSTOM_FRAGMENT_UPDATE_ALBEDO:`{float l=dot(surfaceAlbedo,vec3(.30,.55,.15));vec3 V=normalize(vEyePosition.xyz-vPositionW);
  float na=distance(vPositionW,vEyePosition.xyz);if(wt.y>.5&&na<1.25&&fract(52.9829*fract(dot(floor(gl_FragCoord.xy),vec2(.06711,.00584))))>smoothstep(1.02,1.10,wt.y<1.1?na:na+.42))discard;
  if(wt.y>.9&&wt.y<1.5){                                       // the leaf turns: by day its green face looks up, a gust shows the pale one, and at dusk all of them turn over, not all at once
    float g=smoothstep(.62,1.,vBoe+.30*(vEigen-.5))*.55,n=smoothstep(vEigen*.7,vEigen*.7+.3,wt.z);gWende=max(g*(1.-n*.7),n);
    vec3 gr=surfaceAlbedo*mix(vec3(1.),vWuchs,wt.y>1.1?.95:.55),si=mix(vec3(.62,.66,.60),vec3(.80,.72,.74),vEigen)*(.25+1.9*l);surfaceAlbedo=mix(gr,si,gWende*(wt.y>1.1?.55*smoothstep(.05,.45,vHoch)*(1.-step(l,.16)*step(surfaceAlbedo.g*1.35,surfaceAlbedo.r)):.85));}   // the brown cobs of the reed have one face only
  else if(wt.y>3.5){float k=abs(dot(normalize(vNormalW),V)),w=vHoch*.16+1.4*(1.-k)+vEigen*.8;surfaceAlbedo=mix(vec3(l),mix(mix(vec3(.62,.27,.12),vec3(.34,.14,.42),smoothstep(.2,.8,.5+.5*sin(w*3.1))),vec3(.10,.34,.40),.75*smoothstep(.55,1.,.5+.5*sin(w*2.3+2.)))*(.25+2.4*l),.88);surfaceAlbedo=mix(vec3(.23,.125,.065)*(.55+.9*vn3(vPositionW*vec3(2.3))),surfaceAlbedo,smoothstep(.02,.09,l));
    // they have stood here long: dulled and pitted, rain has drawn streaks, and the moss of this land climbs them from the foot and lies on every ledge
    vec3 P=vPositionW,U=normalize(P),N=normalize(vNormalW);float ob=dot(N,U)*(gl_FrontFacing?1.:-1.),n1=vn3(P*1.3+vEigen*9.),n2=vn3(P*6.1),n3=vn3(P*27.),nah=smoothstep(30.,6.,na),alt=smoothstep(.40,.66,n1*.55+n2*.45);
    vec3 Q=P-U*dot(P,U)*.93;surfaceAlbedo*=mix(1.,.62+.50*vn3(Q*9.),.8)*mix(1.,.70+.60*n3,nah);surfaceAlbedo=mix(surfaceAlbedo,vec3(.15,.115,.085)*(.6+.8*n2),.72*alt);
    float fl=smoothstep(.60,.68,vn3(P*3.1+40.)*.65+n2*.2+n3*.15);surfaceAlbedo=mix(surfaceAlbedo,vec3(.40,.42,.30)*(.6+.6*n3),fl*.75);
    float mo=smoothstep(.35,.75,1.05-vHoch*.62+.9*(n1-.5)+.5*(n2-.5))+smoothstep(.55,.85,ob+.5*(n2-.5))*smoothstep(.38,.60,n1)*.9;surfaceAlbedo=mix(surfaceAlbedo,vec3(.085,.135,.030)*(.45+1.2*n3)*vWuchs,clamp(mo,0.,1.)*.92);}   // came over from the sister: metal in the colours of heated steel
  else if(wt.y<.5){                                            // bark: its picture repeats every two metres, so weather, damp and moss are laid over it in patches of their own size
    vec3 P=vPositionW,U=normalize(P),Q=P-U*dot(P,U)*.75;float a=vn3(P*.31+vEigen*7.),b=vn3(Q*1.4+3.),f=vn3(P*5.7),fuss=smoothstep(5.,.2,vHoch);surfaceAlbedo*=(.55+.75*a)*(.78+.44*b);surfaceAlbedo=mix(surfaceAlbedo,vec3(l*1.25),.35*smoothstep(.45,.70,b));
    float mo=smoothstep(.50,.66,a*.5+f*.28+vn3(P*1.1+20.)*.22+.12*fuss);surfaceAlbedo=mix(surfaceAlbedo,vec3(.082,.118,.030)*(.45+1.1*f)*(.5+3.*l),mo*(.35+.45*fuss));}
  if(wt.y<2.5||wt.y>3.5)surfaceAlbedo=mix(surfaceAlbedo,dot(surfaceAlbedo,vec3(.3,.55,.15))*(wt.y>1.1&&wt.y<1.5?vec3(.80,.95,1.30):vec3(.90,.98,1.12)),.72*wt.z);   // the eye sees no green by night, as little as in the ground
  gGlimm=wt.y>2.5&&wt.y<3.5?l*wt.z:0.;}`,
  CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION:'finalRadianceScaled*=.6;if(gGlimm>0.)finalEmissive+=surfaceAlbedo*wt.z*(1.3+.8*sin(wt.x*(.35+.45*fract(vEigen*7.))+vEigen*20.+1.7*sin(wt.x*.21+vEigen*47.)));',
  CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR:NACHT
}}
// snow on stone, painted (FELS) or lying on it (SCHNEEHAUBE): colour, and the grain as a bend of the normal
const AUFLAGE=`uniform sampler2D tSchnee;vec3 auflage(vec3 P,vec3 a,vec3 b,float dist,float nacht,out vec3 g){const mat3 D3=mat3(.36,.48,-.80,-.80,.60,0.,.48,.64,.60);vec3 p=D3*P;float glatt=mix(.45,1.,smoothstep(.40,.66,vn3(P*.9+21.)*.6+vn3(P*vec3(.35,.9,.6)+40.)*.4)),nm=smoothstep(30.,8.,dist)*glatt,nk=smoothstep(12.,3.5,dist)*glatt,na=smoothstep(3.2,1.,dist)*glatt;
  vec3 w=mix(vec3(.465,.50,.56),vec3(.53,.55,.575),smoothstep(.25,.72,vn3(P*.21+3.)*.45+vn3(P*.071+20.)*.55));g=(vec3(vn3(p*2.3),vn3(p.yzx*2.3+3.),vn3(p.zxy*2.3+7.))-.5)*.35;
  if(nm>.0){vec3 a=vec3(vn3(p*15.),vn3(p.yzx*15.+3.),vn3(p.zxy*15.+7.))-.5;g+=a*.12*nm;w*=1.+.03*a.x*nm;}
  if(nk>.0){vec3 b=vec3(vn3(p*118.),vn3(p.yzx*118.+3.),vn3(p.zxy*118.+7.))-.5;g+=b*.21*nk;w*=1.+.12*b.y*nk;}
  if(na>.0){vec3 d=vec3(vn3(p*230.),vn3(p.yzx*230.+3.),vn3(p.zxy*230.+7.))-.5;g+=d*.38*na;w*=1.+.18*d.x*na;}
  {float v=smoothstep(14.,5.,dist)*smoothstep(.42,.62,vn3(P*.7+61.)*.7+vn3(P*2.3+6.)*.3);if(v>0.){vec3 U=normalize(P),wd=normalize(cross(U,vec3(.3,.8,-.52)));float x=dot(P,wd),y=dot(P,cross(wd,U)),t=fract(x*6.5+1.7*vn3(vec3(x*1.1,y*2.1,3.))+.5*vn3(vec3(x*3.,y*7.,8.))),r=v*(.25+1.1*vn3(vec3(x*.9,y*1.7,21.)))*(smoothstep(0.,.18,t)*exp(-t*4.)-.45*smoothstep(.35,1.,t)*smoothstep(1.,.94,t));w*=1.-vec3(.22,.18,.12)*r;g+=wd*.40*r;}}   // the ripples of the ground run on over the stones
  {float nah=smoothstep(24.,7.,dist);if(nah>0.){const vec3 e=vec3(.8,0.,.6),f=vec3(-.6,0.,.8);vec3 s=textureGrad(tSchnee,vec2(dot(P,e),dot(P,f))*.71,vec2(dot(a,e),dot(a,f))*.71,vec2(dot(b,e),dot(b,f))*.71).rgb;vec2 n=(s.gb*2.-1.)*nah;w*=1.+(s.r-0.699)*.9*nah-clamp(dot(n,vec2(.8,.6)),-.5,.5)*.42;g+=(e*n.x+f*n.y)*.45;}}   // the photograph of the snow on the ground
  return w*.96*mix(.87,1.,nacht);}`
export const FELS={vertex:{CUSTOM_VERTEX_DEFINITIONS:'varying float vGr,vKalt;',CUSTOM_VERTEX_MAIN_BEGIN:'vGr=1.;vKalt=0.;\n#ifdef INSTANCES\nvGr=length(world1.xyz);\n#endif\n',
  // the snow heaped against its foot belongs to the ground: haufen() in gelaende.js
  CUSTOM_VERTEX_UPDATE_WORLDPOS:'\n#ifdef INSTANCES\n#ifdef INSTANCESCOLOR\nvKalt=1.-instanceColor.a;\n#endif\n#endif\n'},fragment:{
  CUSTOM_FRAGMENT_DEFINITIONS:NOISE+CAUSTIC+TON+BLOCK+AUFLAGE+'uniform sampler2D tFels;varying float vGr,vKalt;vec3 rN,rLicht;float rSchnee,rUnten,rKalt;',
  CUSTOM_FRAGMENT_UPDATE_ALBEDO:`{vec3 P=vPositionW,U=normalize(P),N=normalize(vNormalW),N0=N,a=dFdx(P),b=dFdy(P);{vec3 g=cross(a,b);g*=(dot(g,N)<0.?-1.:1.)/max(length(g),1e-12);N=normalize(N+2.5*smoothstep(.3,.6,vKalt)*g);}vec3 k=pow(abs(N),vec3(5.));k/=k.x+k.y+k.z;float dist=distance(P,vEyePosition.xyz),alt=length(P)-fBasis.x;
  #define BILD(s) (textureGrad(tFels,P.zy*s,a.zy*s,b.zy*s).rgb*k.x+textureGrad(tFels,P.xz*s,a.xz*s,b.xz*s).rgb*k.y+textureGrad(tFels,P.xy*s,a.xy*s,b.xy*s).rgb*k.z)
  vec3 c1=BILD(.31),c2=BILD(.083);float h=dot(c1,vec3(.33))*.6+dot(c2,vec3(.33))*.7,n1=vn3(P*.8),n2=vn3(P*3.3+4.),n3=vn3(P*.11);
  // the relief of the picture, read a finger's breadth further on along the surface, not from the neighbouring point of the screen
  {vec3 A=normalize(cross(N,abs(N.y)<.8?vec3(0.,1.,0.):vec3(1.,0.,0.))),B=cross(N,A),p0=P;float h0=dot(c1,vec3(.33)),hA,hB;const float e=.022;
    #define BEI(p) (dot(textureGrad(tFels,(p).zy*.31,a.zy*.31,b.zy*.31).rgb*k.x+textureGrad(tFels,(p).xz*.31,a.xz*.31,b.xz*.31).rgb*k.y+textureGrad(tFels,(p).xy*.31,a.xy*.31,b.xy*.31).rgb*k.z,vec3(.33)))
    hA=BEI(p0+A*e);hB=BEI(p0+B*e);rN=-(A*(hA-h0)+B*(hB-h0))*2.1*smoothstep(50.,8.,dist);}
  // at arm's length the picture is blown up: the same stone once more, four times as fine
  const float arm=0.;if(arm>.01){float hf=dot(BILD(1.37),vec3(.33))/max(.06,dot(textureLod(tFels,vec2(.5),9.).rgb,vec3(.33)));h*=mix(1.,clamp(hf,.35,1.7),.75*arm);rN+=arm*.55*(vec3(vn3(P*29.),vn3(P.yzx*29.+3.),vn3(P.zxy*29.+7.))+.6*vec3(vn3(P*71.),vn3(P.yzx*71.+3.),vn3(P.zxy*71.+7.))-.8);}
  vec3 st=mix(vec3(.36,.335,.30),vec3(.50,.45,.37),n3)*pow(h*1.35,1.5);
  // small crusts of lichen, grey and here and there rust, that follow the grain of the stone; moss on what looks up, or snow where it is cold
  float n4=vn3(P*37.)*.6+vn3(P*83.)*.4,nah=smoothstep(14.,4.,dist),ob=dot(normalize(N0+.35*N),U),kx=.5,kalt=smoothstep(.3,.6,vKalt)*step(.3,alt);if(kalt>0.&&dist<40.){float m=kalt*smoothstep(40.,16.,dist);vec4 kk=block(P*1.25+.12*vec3(n1,n2,n3)+11.);kx=kk.x;rN+=(kk.xyz-.5)*.85*m*smoothstep(.0,.12,kk.w);st*=(1.-.10*m+.20*m*kk.x)*(1.-.50*m*smoothstep(.035,.0,kk.w)*smoothstep(.3,.6,kk.z)*smoothstep(.3,.6,vn3(P*1.9+8.)));vec4 kg=block(P*.42+.16*vec3(n2,n1,n3)+3.);rN+=(kg.xyz-.5)*.35*m;st*=(.86+.28*kg.y)*(1.-.45*m*smoothstep(.02,.0,kg.w)*smoothstep(.35,.6,vn3(P*.9+2.)));}
  st*=1.-.20*kalt;float sims=0.;{float hs=smoothstep(mix(20.,75.,kalt),mix(6.,30.,kalt),dist);if(hs>0.){vec3 g;float gl=nahstein(P,N,a,b,2,g);sims=hs*kalt*smoothstep(.50,.66,dot(normalize(N+1.1*g),U)+.30*(n2-.5)+.22*(n1-.5))*smoothstep(-.15,.15,dot(N0,U));st*=mix(1.,(.40+.62*gl)/max(.35,pow(h*1.6,.9)),hs);rN=rN*(1.-.6*hs)+g*mix(.95,.85,kalt)*hs;st=mix(st,kaltstein(P,gl)*(.86+.28*kx),hs*kalt);}}st*=mix(1.,.80+.40*n4,nah*(1.-kalt));
  const mat3 D3=mat3(.36,.48,-.80,-.80,.60,0.,.48,.64,.60);vec3 Pf=D3*P+.16*(vec3(vn3(P*6.),vn3(P.yzx*6.+5.),vn3(P.zxy*6.+9.))-.5)+.05*(vec3(n4,vn3(P.yzx*31.),vn3(P.zxy*31.+4.))-.5);   // drawn out of the raster of the noise, or the crusts would be squares
  float fl=vn3(Pf*9.+31.)*.34+vn3(Pf*23.)*.26+vn3(Pf*2.1+7.)*.40+.25*(h-.45);st=mix(st,vec3(.40,.40,.35)*(.5+.9*h),.50*smoothstep(.54,.66,fl));st=mix(st,vec3(.40,.24,.09)*(.5+.8*h),.45*smoothstep(.64,.72,vn3(Pf*3.1+70.)*.5+vn3(Pf*17.+5.)*.3+vn3(Pf*41.)*.2));
  // the beds run level through the whole wall, from one block into the next: each has its own tone, a dark joint parts them
  if(kalt>0.&&abs(vKalt-.7)<.1)st*=baenke(P,alt,n2,dist,smoothstep(.75,.35,ob)*kalt);
  float mo=smoothstep(.50,.90,ob+.30*(n1-.5)+.30*(n2-.5)+.35*(vn3(P*13.)-.5)+.5*(h-.45))*smoothstep(88.,66.,alt)*step(.3,alt)*(1.-kalt);st=mix(st,vec3(.085,.105,.038)*wuchs(P)*(.4+.7*n2+.7*h)*mix(1.,.5+n4,nah),mo*.85);
  float weit=smoothstep(12.,34.,dist);   // far away the body has few and large faces: snow only on what is nearly level, broken by the grain of the stone
  float weiss=smoothstep(.57,.64,ob+.26*(smoothstep(.42,.62,vn3(P*.10+5.))-.35)*kalt+.26*(n1-.5)+.20*(n2-.5)+mix(.08,.03,nah)*(vn3(P.zxy*29.+n2)-.5)+.22*(vn3(P*7.1+3.)-.5)*nah+.34*(vn3(P*1.7+9.)-.5)*(1.-nah))*max(kalt*smoothstep(mix(.40,.60,weit),mix(.58,.84,weit),dot(N0,U)+weit*(.9*(.42-h)+.30*(n2-.5))),smoothstep(84.,98.,alt));weiss=max(weiss,.92*sims);   // and on every small ledge the picture has
  vec3 sg=vec3(0.),sw=vec3(1.);if(weiss>0.)sw=auflage(P,a,b,dist,1.,sg);st=mix(st,sw,weiss);rN=mix(rN,sg*.5,weiss);
  st*=mix(mix(mix(.55,.95,kalt),1.,smoothstep(-.2,.8,ob*.5+.5*n1+.2)),1.,weiss);st*=1.+kalt*.9*smoothstep(.0,-.7,ob);st=mix(st,vec3(.36,.335,.285)*(.80+.40*n1),.70*(1.-kalt)*smoothstep(40.,150.,dist));   // snow throws light up under the ledges
  st*=mix(1.,mix(.87,1.,fBasis.w),weiss);if(alt<.6)st*=mix(.5,1.,smoothstep(-.1,.6,alt));
  st=mix(st,dot(st,vec3(.3,.55,.15))*vec3(.80,.95,1.30),.72*fBasis.w);rSchnee=weiss;rUnten=kalt*smoothstep(-.05,-.35,ob);surfaceAlbedo=st;rKalt=kalt*smoothstep(.6,-.2,ob);rLicht=st*kaustik(P,U,fBasis.y)*taucht(alt)*fBasis.z*max(ob,0.);}`,
  CUSTOM_FRAGMENT_BEFORE_LIGHTS:'normalW=normalize(mix(mix(normalW,normalize(vNormalW),rUnten),normalize(normalize(vNormalW)*.75+normalize(vPositionW)*1.6),rSchnee)+rN);',
  CUSTOM_FRAGMENT_UPDATE_METALLICROUGHNESS:'metallicRoughness=vec2(0.,.88);',
  CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION:'aoOut.ambientOcclusionColor=mix(aoOut.ambientOcclusionColor,vec3(1.),max(rSchnee,.7*rUnten));finalRadianceScaled*=.5;finalIrradiance=mix(finalIrradiance,dot(finalIrradiance,vec3(.3,.5,.2))*vec3(.93,.99,1.12),rKalt)*(1.3+.9*rUnten-.32*fBasis.w*rSchnee);finalEmissive+=rLicht;',
  CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR:NACHT
}}
// the snow that lies on broken rock, a body of its own (land.py <kind> schnee): the colour and the grain of the snow on the ground
export const SCHNEEHAUBE={vertex:{CUSTOM_VERTEX_DEFINITIONS:'\n#ifndef UV1\nattribute vec2 uv;\n#endif\nvarying vec2 vDick;\n',CUSTOM_VERTEX_MAIN_BEGIN:'vDick=vec2(uv.x*.4,0.);',CUSTOM_VERTEX_UPDATE_WORLDPOS:'\n#ifdef INSTANCES\n#ifdef INSTANCESCOLOR\nvDick.y=fract(instanceColor.r*37.);\nworldPos.xyz-=normalize(worldPos.xyz)*vDick.x*max(0.,length(world1.xyz)-.9);\nif(instanceColor.a>.9)worldPos=vec4(0.,0.,0.,1.);\n#endif\n#endif\n'},fragment:{
  CUSTOM_FRAGMENT_DEFINITIONS:NOISE+AUFLAGE+'varying vec2 vDick;vec3 rN;',
  CUSTOM_FRAGMENT_UPDATE_ALBEDO:`{vec3 P=vPositionW,U=normalize(P),w=auflage(P,dFdx(P),dFdy(P),distance(P,vEyePosition.xyz),fBasis.w,rN);if(vDick.x<.002+.006*vDick.y*vn3(P*1.9)+.006*vn3(P*9.))discard;w*=mix(.95,1.,max(smoothstep(-.3,.6,dot(normalize(vNormalW),U)),smoothstep(.12,.0,vDick.x)));
  surfaceAlbedo=mix(w,dot(w,vec3(.3,.55,.15))*vec3(.80,.95,1.30),.72*fBasis.w);}`,
  CUSTOM_FRAGMENT_BEFORE_LIGHTS:'normalW=normalize(normalize(vNormalW)*mix(.5,.8,smoothstep(.02,.15,vDick.x))+normalize(vPositionW)*mix(1.6,1.1,smoothstep(.02,.15,vDick.x))+rN*.5);',
  CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION:'finalRadianceScaled*=.5;aoOut.ambientOcclusionColor=vec3(1.);finalIrradiance*=(1.3-.32*fBasis.w);',
  CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR:NACHT
}}
// skin and fur: the baked picture, a grain, and light that goes through the edge of the coat
export const HAUT={vertex:{CUSTOM_VERTEX_DEFINITIONS:'varying vec3 vRuhe;',CUSTOM_VERTEX_MAIN_BEGIN:'vRuhe=position;'},fragment:{
  CUSTOM_FRAGMENT_DEFINITIONS:NOISE+CAUSTIC+'varying vec3 vRuhe;vec3 hLicht;float hRand;',
  CUSTOM_FRAGMENT_UPDATE_ALBEDO:`{float w=fwidth(vRuhe.x)+fwidth(vRuhe.y)+fwidth(vRuhe.z),f=smoothstep(.030,.004,w);surfaceAlbedo*=mix(1.,.72+.56*(vn3(vRuhe*vec3(90.,34.,34.))*.6+vn3(vRuhe*vec3(38.,15.,15.))*.4),f);hRand=pow(1.-abs(dot(normalize(vNormalW),normalize(vEyePosition.xyz-vPositionW))),3.);surfaceAlbedo*=1.+.9*hRand;hLicht=surfaceAlbedo*kaustik(vPositionW,normalize(vPositionW),hBasis.y)*taucht(length(vPositionW)-hBasis.x)*hBasis.z;}`,
  CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION:'finalRadianceScaled*=.5;finalIrradiance*=1.15;finalEmissive+=hLicht;'
}}
