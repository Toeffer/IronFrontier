// How the second planet looks: ground, water, leaves, stone and hide.  Its one law: everything has two faces, one for the sun and one for the light of the sister.
import {hex} from '../kugel.js'
import {NOISE,CAUSTIC as ALTES} from '../shader.js'
import {anker} from '../system.js'
const ANKER2=`vec3(${anker(2).map(x=>x.toFixed(6)).join(',')})`
// the net of light on the ground of a shallow sea: bright seams between cells that wander, the same size in all directions
const CAUSTIC=ALTES.replace(/float kaustik.*\n?/,'')+`vec2 zelle(vec3 q,float t){vec3 z=floor(q),f=fract(q);float a=9.,b=9.;for(int i=0;i<27;i++){vec3 e=vec3(i%3,(i/3)%3,i/9)-1.,h=vec3(h31(z+e),h31(z+e+37.),h31(z+e+71.)),d=e+.5+.42*sin(t+h*6.283)-f;float l=dot(d,d);if(l<a){b=a;a=l;}else if(l<b)b=l;}return sqrt(vec2(a,b));}
float kaustik(vec3 p,vec3 u,float t){if(taucht(dot(p,u)-1630.)<=0.)return 0.;vec3 q=p*1.05;q+=.35*vec3(vn3(q*1.1+vec3(t*.21,0.,0.)),vn3(q.yzx*1.1+vec3(0.,t*.17,5.)),vn3(q.zxy*1.1+vec3(9.,0.,t*.19)));vec2 a=zelle(q,t*.8);float n=a.y-a.x;return .06+exp(-n*13.)*(.22+.75*a.x*a.x);}`
// ground: name, picture, metres per tile, colour, roughness, how much of the colour of the picture stays
// a mirror under a red sky shows red, but not signal red
const RUHIG='{float hr=dot(finalRadianceScaled,vec3(.35,.45,.20)),st=max(finalRadianceScaled.r-finalRadianceScaled.b,0.)/(hr+.02);finalRadianceScaled=mix(finalRadianceScaled,hr*vec3(1.12,.96,.92),.62*smoothstep(.7,2.2,st));}'
const BODEN=[['wiese','leafy_grass',2.3,'#50682f',.94,.25],['lichtgras','leafy_grass',2.9,'#7a8344',.94,.2],['waldboden','forest_ground_04',2.6,'#665038',.95,.45],['moos','mossy_rock',2.2,'#4d602b',.96,.2],['erde','brown_mud_leaves_01',2.4,'#64553c',.95,.35],['steppe','gravelly_sand',2.8,'#b99f66',.95,.3],
  ['strand','gravelly_sand',2.4,'#c6ae7e',.93,.3],['kies','dry_river_pebbles',2.0,'#8b8373',.80,.5],['geroell','rocky_gravel',2.6,'#857d6e',.88,.5],['fels','cliff_side',5.5,'#9b9285',.86,.4],['schnee','snow_02',3.2,'#aab7c8',.80,.1],['eis','snow_02',6.0,'#a9cfe6',.22,.1],
  ['marsch','brown_mud_leaves_01',2.6,'#454f2e',.80,.3],['heide','mossy_rock',2.4,'#5a4a50',.95,.12],['grund','coast_sand_rocks_02',3.0,'#8fa08a',.92,.4],['schlick','brown_mud_leaves_01',3.0,'#4f5a58',.85,.2]]
export const BILDER=[...new Set(BODEN.map(b=>b[1]).filter(b=>b!=='cliff_side')),'cliff_side']
const vec=(v,n=4)=>v.map(x=>x.toFixed(n)).join(',')
// The colour of living ground, the same for the soil, for the blades that stand in it and for the far hills: patches of old and young growth, a few hundred metres and a few metres wide
export const TON=`
// distance to the nearest edge between plates
float bruch(vec2 p){vec2 i=floor(p),f=p-i;float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(float(x),float(y)),q=i+g,h=fract(sin(vec2(dot(q,vec2(12.7,31.1)),dot(q,vec2(26.9,18.3))))*4375.85);float d=length(g+h-f);if(d<a){b=a;a=d;}else b=min(b,d);}return b-a;}
vec3 wuchs(vec3 P){float a=vn3(P*.0085+3.),b=vn3(P*.045+11.),c=vn3(P*.21+5.);return mix(vec3(.80,.95,.84),vec3(1.30,1.10,.66),smoothstep(.25,.80,a*.55+b*.30+c*.15))*(.80+.40*b);}`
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
const float SCHRITT=${(1630*Math.PI/2/2560).toFixed(4)};vec3 gN,gGlut,gS=vec3(0.);float gRough;float lu(vec3 c){return dot(c,vec3(.3,.59,.11));}
// one kind of ground: its picture twice, turned and at another size, so that no tile can be counted.  rgb, a = height for the seams; n = slope
vec4 lage(int i,vec2 p,vec2 dx,vec2 dy,float misch,out vec2 n){vec3 A=ART[i];float s=A.y;mat2 m=mat2(.788,-.616,.616,.788)*.43;vec2 u=p*s,v=m*p*s+.37;
  vec4 a=textureGrad(tFarbe,vec3(u,A.x),dx*s,dy*s),b=textureGrad(tFarbe,vec3(v,A.x),m*dx*s,m*dy*s);vec2 na=textureGrad(tNormal,vec3(u,A.x),dx*s,dy*s).xy*2.-1.,nb=(textureGrad(tNormal,vec3(v,A.x),m*dx*s,m*dy*s).xy*2.-1.)*m;
  float k=smoothstep(.30,.70,misch);vec3 c=mix(a.rgb,b.rgb,k);c*=c;vec3 mitte=textureLod(tFarbe,vec3(.5,.5,A.x),9.).rgb;mitte*=mitte;n=mix(na,nb,k);
  float l=lu(c)/max(lu(mitte),.004);vec3 T=TONE[i].rgb;return vec4(mix(T*pow(clamp(l,.05,4.),.85),T*c/max(mitte,vec3(.004)),A.z),l);}
vec4 wand(vec3 p,vec3 k,vec3 a,vec3 b,float s,float F,out vec3 g){vec4 o=vec4(0.);g=vec3(0.);a*=s;b*=s;
  if(k.x>.04){vec3 u=vec3(p.zy*s,F);vec2 n=textureGrad(tNormal,u,a.zy,b.zy).xy*2.-1.;o+=textureGrad(tFarbe,u,a.zy,b.zy)*k.x;g+=vec3(0.,n.y,n.x)*k.x;}
  if(k.y>.04){vec3 u=vec3(p.xz*s,F);vec2 n=textureGrad(tNormal,u,a.xz,b.xz).xy*2.-1.;o+=textureGrad(tFarbe,u,a.xz,b.xz)*k.y;g+=vec3(n.x,0.,n.y)*k.y;}
  if(k.z>.04){vec3 u=vec3(p.xy*s,F);vec2 n=textureGrad(tNormal,u,a.xy,b.xy).xy*2.-1.;o+=textureGrad(tFarbe,u,a.xy,b.xy)*k.z;g+=vec3(n.x,n.y,0.)*k.z;}return o;}
// the same picture without its repeat: every patch of the wall shows another piece of it, and the patches melt into each other
vec4 wandfrei(vec3 p,float z,vec3 k,vec3 a,vec3 b,float s,float F,out vec3 g){float i=floor(z),f=smoothstep(.30,.70,fract(z));
  #define STUECK(i) (vec3(sin(i*3.7+1.),sin(i*7.3+2.),sin(i*5.1+4.))*(3./s))
  if(f<=0.)return wand(p+STUECK(i),k,a,b,s,F,g);if(f>=1.)return wand(p+STUECK(i+1.),k,a,b,s,F,g);
  vec3 g2;vec4 u=wand(p+STUECK(i),k,a,b,s,F,g),v=wand(p+STUECK(i+1.),k,a,b,s,F,g2);f=smoothstep(.2,.8,f+.35*(dot(v.rgb,vec3(1.))-dot(u.rgb,vec3(1.))));g=mix(g,g2,f);return mix(u,v,f);}`,
  CUSTOM_FRAGMENT_UPDATE_ALBEDO:`
  {vec3 P=vPositionW,U=normalize(P),N=normalize(vNormalW),dPx=dFdx(P),dPy=dFdy(P);float alt=length(P)-gBasis.x,dist=distance(P,vEyePosition.xyz),steil=1.-dot(N,U);
  vec2 q=vKarte,dx=dFdx(q),dy=dFdy(q);float det=dx.x*dy.y-dx.y*dy.x;vec3 TX=(dPx*dy.y-dPy*dx.y)/(abs(det)<1e-9?1e-9:det),TY=(dPy*dx.x-dPx*dy.x)/(abs(det)<1e-9?1e-9:det);
  float W[16]=float[16](vW0.x,vW0.y,vW0.z,vW0.w,vW1.x,vW1.y,vW1.z,vW1.w,vW2.x,vW2.y,vW2.z,vW2.w,vW3.x,vW3.y,vW3.z,vW3.w);
  float n1=vn3(P*.33),n2=vn3(P*.071+9.),n3=vn3(P*1.7+4.),misch=n1*.6+n2*.4;{float k=max(.03,1.-smoothstep(.14,.30,steil+.30*(n3-.5)+.20*(n1-.5)));float vor=W[0]+W[1]+W[3];W[0]*=k;W[1]*=k;W[3]*=mix(k,1.,.25);W[8]+=vor-W[0]-W[1]-W[3];}   // turf does not hold on a steep slope: it breaks up between the stones
  // the three strongest kinds of ground are drawn, chosen first, so that the graphics card gets no pictures inside of a loop
  vec3 c=vec3(0.);vec2 sl=vec2(0.);float ws=0.,ro=0.,leb=0.;ivec3 I=ivec3(0);vec3 G=vec3(0.);
  for(int i=0;i<16;i++){float w=W[i];if(w>G.x){G=vec3(w,G.xy);I=ivec3(i,I.xy);}else if(w>G.y){G=vec3(G.x,w,G.y);I=ivec3(I.x,i,I.y);}else if(w>G.z){G.z=w;I.z=i;}}
  vec4 L0,L1=vec4(0.),L2=vec4(0.);vec2 S0,S1=vec2(0.),S2=vec2(0.);L0=lage(I.x,q,dx,dy,misch,S0);if(G.y>.03)L1=lage(I.y,q,dx,dy,misch,S1);if(G.z>.06)L2=lage(I.z,q,dx,dy,misch,S2);else G.z=0.;
  G+=.60*G*(1.-G)*(min(vec3(L0.a,L1.a,L2.a),2.)-1.)+G*(1.-G)*(.45*(n3-.5)+1.3*(n1-.5));vec3 lb=vec3(LEBT[I.x],LEBT[I.y],LEBT[I.z]),wu=wuchs(P);G=max(G-max(G.x,max(G.y,G.z))+mix(.40,.80,smoothstep(.2,.7,min(lb.x,lb.y))),0.)*step(.03,G);
  c=L0.rgb*mix(vec3(1.),wu,lb.x)*G.x+L1.rgb*mix(vec3(1.),wu,lb.y)*G.y+L2.rgb*mix(vec3(1.),wu,lb.z)*G.z;sl=S0*G.x+S1*G.y+S2*G.z;ro=dot(vec3(TONE[I.x].a,TONE[I.y].a,TONE[I.z].a),G);leb=dot(lb,G);ws=G.x+G.y+G.z;
  c/=max(ws,1e-4);sl/=max(ws,1e-4);ro/=max(ws,1e-4);leb/=max(ws,1e-4);
  // scree is no carpet of equal pebbles: fine earth fills the gaps first and then whole patches, and the stones stand out of it
  {float kw=(I.x==7||I.x==8?G.x:0.)+(I.y==7||I.y==8?G.y:0.)+(I.z==7||I.z==8?G.z:0.);kw/=max(ws,1e-4);if(kw>.05){float hl=lu(c)/.235,fuell=smoothstep(.46,.60,vn3(P*.9+3.)*.5+vn3(P*3.7)*.3+vn3(P*13.)*.2-.16*(hl-1.));c*=mix(1.,.62+.40*hl,kw*smoothstep(70.,20.,dist));c=mix(c,vec3(.335,.285,.215)*(.62+.5*n1+.35*vn3(P*27.)*smoothstep(20.,6.,dist)),fuell*kw*.88);sl*=mix(1.,mix(1.7,.35,fuell),kw);}}
  // snow: the wind has cut it into long steps with sharp edges, blue in the hollows; near the eye it has a grain and single crystals flash
  float wehe=W[11]>.01?smoothstep(.50,.68,vn3(P*vec3(.09,.13,.09)+5.)*.7+.3*vn3(P*.8+2.)):0.,sn=W[10]+W[11]*wehe;if(sn>.03){vec3 wd=normalize(cross(U,vec3(.3,.8,-.52))),wq=cross(wd,U);float e=.09;
    #define GRAT(p) (1.-abs(vn3(vec3(dot(p,wd)*.55+n1*1.6,dot(p,wq)*2.3,dot(p,U)*.6))*2.-1.))
    #define KORN(p) (vn3(p*9.)*.5+vn3(p*23.)*.5)
    float g0=GRAT(P),gx=GRAT(P+wd*e),gz=GRAT(P+wq*e),nah=smoothstep(14.,2.,dist);vec3 gr=(wd*(gx-g0)+wq*(gz-g0))*3.4;if(nah>.01){float k0=KORN(P);gr+=(wd*(KORN(P+wd*.03)-k0)+wq*(KORN(P+wq*.03)-k0))*.62*nah;}
    float h1=smoothstep(.25,.95,g0)*.62+.38*(vn3(P*.21+3.)*.25+vn3(P*.83+n2*2.)*.35+n3*.4);c=mix(c,mix(vec3(.25,.33,.47),vec3(.47,.51,.57),h1),sn*.9);gS=gr*smoothstep(110.,10.,dist)*sn;c*=mix(1.,(.70+.46*g0)*(nah>.01?mix(1.,.60+.80*KORN(P),nah):1.)*mix(1.,mix(.84,1.12,smoothstep(.76,.84,g0+.10*(n3-.5))),smoothstep(60.,20.,dist)),sn*smoothstep(160.,30.,dist));   // seen in a soft light too, when no edge throws a shadow
    
    vec3 zf=floor(P*42.);float fz=fract(sin(dot(zf,vec3(12.99,78.23,37.72)))*4375.85),bl=fract(fz*7.3+dot(normalize(vEyePosition.xyz-P),vec3(3.1,2.3,4.7)));c+=sn*step(.985,fz)*smoothstep(.90,1.,bl)*smoothstep(16.,3.,dist)*2.2;}
  // ice: dark and clear where the wind keeps it bare, bubbles below, thin drifts on top.  A crack is a sheet that goes down slantwise: bright at its upper edge, fading below; it swells and thins out, and many end in the open
  if(W[11]>.03){vec3 V=normalize(vEyePosition.xyz-P),tief=(V-U*dot(V,U))/max(dot(V,U),.25);float fern=smoothstep(160.,25.,dist);vec3 aP=abs(P),wirr=vec3(vn3(P*.38),vn3(P.yzx*.38+8.),vn3(P.zxy*.38+17.))-.5,fein=vec3(vn3(P*2.1),vn3(P.yzx*2.1+5.),vn3(P.zxy*2.1+9.))-.5,Q=P+2.6*wirr+.30*fein;
    #define EBEN(q) (aP.y>max(aP.x,aP.z)?(q).xz:aP.x>aP.z?(q).yz:(q).xy)
    float kr=vn3(P*.055+21.),da=smoothstep(.28,.52,kr*.6+vn3(P*.17+4.)*.4),da2=smoothstep(.38,.60,vn3(P*.13+30.)*.6+vn3(P*.6+3.)*.4),dick=.006+.034*pow(vn3(P*.24+50.),2.),r1=bruch(EBEN(Q)*vec2(.085,.13)),wand=0.;
    for(int i=1;i<4;i++){float z=float(i)*.16;wand=max(wand,smoothstep(.034,.0,bruch(EBEN(Q-tief*z+wirr*z*2.2)*vec2(.085,.13)))*(1.-float(i)*.27));}
    float r2=fern>.01?bruch(EBEN(P-tief*.10+1.1*wirr+.5*fein)*.36+7.):1.,riss=max(smoothstep(dick,dick*.25,r1)*(.45+.55*vn3(P*3.1))*da,.50*smoothstep(.022,.0,r2)*fern*da2),hof=.30*wand*da*fern+.22*smoothstep(.30,.0,r1)*da,blase=smoothstep(.76,.81,vn3(P*13.-tief*2.4))*smoothstep(.55,.7,vn3(P*.9+4.))*smoothstep(12.,3.,dist);
    vec3 e=mix(vec3(.022,.060,.085),vec3(.085,.170,.205),vn3(P*.21+13.)*.7+hof);e=mix(e,vec3(.36,.45,.50),clamp(riss*.8+blase*.4,0.,1.));
    float bar=W[11]*(1.-wehe);c=mix(c,e,bar);ro=mix(ro,.18+.25*riss,bar);}
  c*=.82+.36*n2;c*=mix(1.,.80+.42*n3,smoothstep(60.,12.,dist));
  // far away a meadow is not lawn: tufts and hollows give it a grain that stays visible
  float korn=vn3(P*.62)*.6+vn3(P*1.9)*.4;c*=mix(1.,.72+.56*korn,leb*smoothstep(8.,40.,dist)*smoothstep(400.,90.,dist));
  // and it keeps the tone of the blades, which show their dry tips and their shadows
  {float w=leb*smoothstep(16.,42.,dist),halm=mix(.5,vn3(P*5.3)*.55+vn3(P*11.7)*.45,smoothstep(150.,60.,dist)),g=lu(c);c=mix(c,mix(g*vec3(.86,1.16,.40),g*vec3(1.06,1.12,.46),smoothstep(.40,.72,n2*.5+halm*.5))*(.66+.76*halm),w*.70);}
  c*=mix(1.,.62,leb*smoothstep(34.,10.,dist));                   // between the blades it is darker
  float kraft=smoothstep(140.,20.,dist)*.85;gN=normalize(N-(normalize(TX)*sl.x+normalize(TY)*sl.y)*kraft*.75-gS);
  // stone: walls show the picture of a cliff from three sides, in layers, with moss where it can hold
  float fw=W[9];if(fw>.02){
    // the layers lie level where they are, not along the axes of the world, and sag a little
    vec3 T1=normalize(TX-U*dot(TX,U)),T2=normalize(TY-U*dot(TY,U)),F=vec3(q.x*SCHRITT,alt+1.6*n2+.25*n1+3.2*vn3(vec3(alt*.085,P.xz*.004)),q.y*SCHRITT),Fx=dFdx(F),Fy=dFdy(F),k=pow(abs(vec3(dot(N,T1),dot(N,U)*.62,dot(N,T2))),vec3(6.));k/=k.x+k.y+k.z;vec3 g1,g2;const float FW=${(BILDER.length-1).toFixed(1)};float zf=vn3(P*vec3(.075)+60.)*7.+n1*.5;vec4 a=wandfrei(F,zf,k,Fx,Fy,.115,FW,g1),b=wandfrei(F+7.,zf*.45+3.,k,Fx,Fy,.031,FW,g2);float l=lu(a.rgb*a.rgb)*5.2*.55+lu(b.rgb*b.rgb)*5.2*.6,schicht=vn3(vec3(alt*.13+3.*n2,n2*3.,2.))*.7+vn3(vec3(alt*.55+2.*n1,5.,1.))*.3,rinne=vn3(P*.23+40.),bank=smoothstep(.36,.62,vn3(vec3(alt*.17+2.2*n2,n2*4.+9.,3.))*.65+vn3(P*.028+50.)*.35);   // thick smooth beds between thin crumbling ones

    vec3 st=mix(vec3(.30,.275,.245),vec3(.46,.40,.32),smoothstep(.3,.7,schicht))*mix(1.,l,mix(.26,.70,bank))*mix(1.10,.80,bank)*(.55+.45*n1+.45*rinne)*.64;float moos=smoothstep(.60,.16,steil+.55*(n1-.5)+.30*(n3-.5)+.25*(n2-.5))*smoothstep(95.,70.,alt);vec3 mt=vec3(.098,.128,.045)*mix(vec3(1.),wuchs(P),.6)*(.55+.9*n3);
    float nahe=smoothstep(26.,9.,dist);if(nahe>.01){vec3 g3,g4;vec4 e=wand(F,k,Fx,Fy,.47,FW,g3),m=wand(F,k,Fx,Fy,.55,${BILDER.indexOf('mossy_rock')}.,g4);float le=lu(e.rgb*e.rgb)*5.2,lm=lu(m.rgb*m.rgb)*6.;st*=mix(1.,.45+.62*le,nahe);mt*=mix(1.,(.30+.60*lm)*(.45+1.1*vn3(P*31.)),nahe);moos=mix(moos,smoothstep(.50,.76,moos*.9*smoothstep(.45,.95,fw)+.30*(lm-1.)+1.1*(vn3(P*2.9)*.5+vn3(P*8.3)*.5-.5)),nahe);g1+=mix(g3,g4,moos)*nahe*.9;}
    st=mix(st,mt,moos*.9);st=mix(st,vec3(.42,.43,.30),.30*smoothstep(.62,.80,vn3(P*.9+20.)*.6+.25*vn3(P*5.3)+.15*vn3(P*17.)+.12*(l-1.)));
    vec3 gf=g1*mix(.75,1.35,bank)+g2*1.1;float f=smoothstep(.02,.5,fw);c=mix(c,st,f);gN=normalize(mix(gN,normalize(N-(T1*gf.x+U*gf.y+T2*gf.z)*smoothstep(700.,90.,dist)),f));ro=mix(ro,.86,f);leb*=1.-f;}
  // wet along the water, and a dark hem where the last wave has been
  float nass=max(max(vStein.a*smoothstep(-3.,-1.,alt)*.9,smoothstep(.75,.15,alt+.25*(n1-.5))),gNass.x*(.55+.45*smoothstep(.35,.65,n1*.6+n2*.4))*step(0.,alt)*smoothstep(1.2,.3,steil));c*=1.-.45*nass;ro=mix(ro,.32,nass*.75);
  if(alt<0.){c*=mix(vec3(1.),vec3(.55,.85,.9),smoothstep(0.,-7.,alt));}
  gGlut=c*kaustik(P,U,gBasis.y)*taucht(alt)*gBasis.z*max(dot(gN,U),0.)*1.2;
  c=mix(c,dot(c,vec3(.3,.55,.15))*vec3(.80,.95,1.30),.72*gNass.y);   // by night the eye sees no colours in the ground
  surfaceAlbedo=c;gRough=ro;}`,
  CUSTOM_FRAGMENT_BEFORE_LIGHTS:'normalW=gN;',
  CUSTOM_FRAGMENT_UPDATE_METALLICROUGHNESS:'metallicRoughness.g=gRough;',
  CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION:`${RUHIG}finalRadianceScaled*=.55;finalEmissive+=gGlut;`,
  CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR:NACHT+`
#ifdef FOG
  {vec3 U=normalize(vPositionW),L=-normalize(light0.vLightData.xyz),n=normalize(vNormalW);finalColor.rgb+=vFogColor*(1.-fog)*step(-1.,length(vPositionW)-gBasis.x)*(.55*clamp(dot(n,L)-dot(U,L),-.5,.4));}
#endif
`
}}
const WELLEN=`
vec4 dwelle(vec3 p,vec3 d,float k,float a,float t){float f=dot(p,d)*k-t*sqrt(9.8*k);return vec4(d*cos(f),sin(f))*a;}
float brand(vec3 p,float tief,float t){float ph=tief*4.4+t*.95+1.6*sin(dot(p,vec3(.047,.039,.055)))+.7*sin(dot(p,vec3(-.13,.11,.09)));return ph;}`
export const SEA={vertex:{
  CUSTOM_VERTEX_DEFINITIONS:`${NOISE}
attribute vec2 tief;varying float vTief,vHub,vOffen;varying vec3 vRuh;${WELLEN}`,
  CUSTOM_VERTEX_UPDATE_WORLDPOS:`
  {vTief=tief.x;vOffen=tief.y;vRuh=worldPos.xyz;vec3 U=normalize(worldPos.xyz);float t=mBasis.y,nah=1.-smoothstep(90.,260.,distance(worldPos.xyz,mEye.xyz));
  vec4 s=dwelle(vRuh,vec3(.42,.61,-.67),.19,.17,t)+dwelle(vRuh,vec3(-.71,.35,.61),.34,.10,t)+dwelle(vRuh,vec3(.58,-.55,.60),.68,.05,t)+dwelle(vRuh,vec3(-.32,-.80,-.51),1.25,.022,t);
  float amp=nah*mix(.15,1.,smoothstep(.3,5.,tief.x));float b=brand(vRuh,tief.x,t),env=smoothstep(1.7,.5,tief.x)*smoothstep(-.3,.1,tief.x);float k=pow(.5+.5*sin(b),3.)*.24*env*nah*mix(.25,1.,tief.y);
  worldPos.xyz+=s.xyz*amp*.7+U*(s.w*amp+k+.07*sin(t*.4)*nah);vHub=s.w*amp+k;}`
},fragment:{
  CUSTOM_FRAGMENT_DEFINITIONS:`${NOISE}varying float vTief,vHub,vOffen;varying vec3 vRuh;vec3 wN;float wRough,wF;${WELLEN}
vec3 hang(vec3 p,vec3 d,float k,float a,float t){return d*(a*k*cos(dot(p,d)*k-t*sqrt(9.8*k)));}
vec3 kraus(vec3 p,vec3 A,vec3 B,float t,float f){vec3 g=vec3(0.);float k=1.9,a=.060;vec2 q=vec2(dot(p,A),dot(p,B));for(int i=0;i<9;i++){float w=float(i)*2.4;vec2 d=vec2(cos(w),sin(w));float x=dot(q,d)*k+t*sqrt(9.8*k)*.75+w*3.1,e=exp(sin(x)-1.)*cos(x)*a*exp(-sq(k*f*.40));g+=(A*d.x+B*d.y)*e;q+=d*e*1.7/k;k*=1.38;a*=.88;}return g;}`,
  CUSTOM_FRAGMENT_UPDATE_ALBEDO:`
  {vec3 p=vRuh,U=normalize(p),V=normalize(vEyePosition.xyz-vPositionW);float t=mBasis.y,dist=distance(vPositionW,vEyePosition.xyz);vec3 A=normalize(cross(U,abs(U.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))),B=cross(U,A);
  float px=dist*.0011/max(dot(V,U),.12),boe=.45+.95*fbm3(p*.021+A*t*.03);
  vec3 g=(hang(p,vec3(.42,.61,-.67),.19,.17,t)+hang(p,vec3(-.71,.35,.61),.34,.10,t)+hang(p,vec3(.58,-.55,.60),.68,.05,t)+hang(p,vec3(-.32,-.80,-.51),1.25,.022,t))*smoothstep(500.,120.,dist)*mix(.2,1.,smoothstep(.3,5.,vTief));
  // the plane is turned slowly from place to place, so no direction of the ripples rules a whole sea
  g+=kraus(p,A,B,t,px)*boe*mix(.35,1.,smoothstep(.2,2.5,vTief));g-=U*dot(g,U);
  wN=normalize(U-g);{vec3 r=reflect(-V,wN);float u=min(dot(r,U)-.04,0.);wN=normalize(V+normalize(r-U*u*1.1));}
  float d=max(vTief+vHub,0.);wF=pow(1.-max(dot(V,wN),0.),3.);
  vec3 flach=vec3(.055,.27,.235),mittel=vec3(.012,.125,.165),dunkel=vec3(.0045,.030,.075);
  vec3 w=mix(mix(flach,mittel,1.-exp(-d*.30)),dunkel,1.-exp(-d*.075));
  // foam: a hem that breathes on the sand, lace behind every breaker, a few white horses far out
  float b=brand(p,vTief,t),env=smoothstep(1.7,.35,vTief)*smoothstep(-.12,.10,vTief+vHub),netz=vn3(p*1.35+A*t*.13)*.5+vn3(p*3.7-B*t*.17)*.32+vn3(p*9.)*.18,wol=abs(netz*2.-1.);
  float kamm=smoothstep(.55,1.,.5+.5*sin(b))*env,saum=smoothstep(.20,.02,vTief+vHub+.10*(netz-.5)),lauf=pow(fract(b/6.2832-.27),2.)*env;
  float schaum=clamp(max(kamm*smoothstep(.55,.34,netz+.15*(1.-kamm)),max(saum*smoothstep(.70,.42,netz),lauf*.8*smoothstep(.16,.03,wol))),0.,1.)*smoothstep(150.,30.,dist);
  float ross=smoothstep(.70,.78,fbm3(p*.045+A*t*.05))*smoothstep(.60,.72,vn3(p*.62+A*t*.4))*smoothstep(3.,9.,vTief);schaum*=mix(.12,1.,vOffen);schaum=max(schaum,.55*ross*smoothstep(900.,200.,dist));
  surfaceAlbedo=mix(w,vec3(.86,.93,.95),schaum);wRough=mix(.045+.10*smoothstep(40.,500.,dist),.7,schaum);
  float see=1.-exp(-d*.62);alpha=clamp(max(mix(.10,1.,see),schaum),0.,.985);alpha=mix(alpha,1.,wF*.6)*smoothstep(-.02,.05,vTief+vHub);
  if(mArt.z>.5){wN=-wN;float ct=abs(dot(V,U)),f=smoothstep(.62,.74,ct+.09*(vn3(p*1.2+A*t*.5)-.5));surfaceAlbedo=mix(vec3(.01,.09,.13),vec3(.35,.75,.85),f)*.6;alpha=.9;wRough=.3;}}`,
  CUSTOM_FRAGMENT_BEFORE_LIGHTS:'normalW=wN;',
  CUSTOM_FRAGMENT_UPDATE_METALLICROUGHNESS:'metallicRoughness.g=wRough;',
  CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION:`if(mArt.z>.5)finalEmissive+=surfaceAlbedo*mBasis.z*.5;${RUHIG}{float gs=max(finalSpecularScaled.r,max(finalSpecularScaled.g,finalSpecularScaled.b));finalSpecularScaled/=1.+.35*max(gs-.4,0.);}`
}}
// rivers and lakes: clear water that runs over the stones; vWeg = (across, along) in metres, vLauf = (depth, pace, fall, half width)
export const STROM={vertex:{CUSTOM_VERTEX_DEFINITIONS:'attribute vec4 lauf;attribute vec2 weg;varying vec4 vLauf;varying vec2 vWeg;',CUSTOM_VERTEX_MAIN_END:'vLauf=lauf;vWeg=weg;'},fragment:{
  CUSTOM_FRAGMENT_DEFINITIONS:`${NOISE}varying vec4 vLauf;varying vec2 vWeg;vec3 wN;float wRough;
float hoch(vec2 q,float t,float v){return vn(vec2(q.x*2.1,q.y*.85-t*v))*.55+vn(vec2(q.x*4.7+3.,q.y*2.1-t*v*2.1))*.30+vn(vec2(q.x*11.,q.y*5.3-t*v*4.6))*.15;}`,
  CUSTOM_FRAGMENT_UPDATE_ALBEDO:`
  {vec3 P=vPositionW,U=normalize(P),V=normalize(vEyePosition.xyz-P),N=normalize(vNormalW);float t=sBasis.y,v=vLauf.y,dist=distance(P,vEyePosition.xyz);vec2 q=vWeg,dx=dFdx(q),dy=dFdy(q);float det=dx.x*dy.y-dx.y*dy.x;det=abs(det)<1e-9?1e-9:det;vec3 X=normalize((dFdx(P)*dy.y-dFdy(P)*dx.y)/det),Y=normalize((dFdy(P)*dx.x-dFdx(P)*dy.x)/det);
  float e=.05,h=hoch(q,t,v),a=(hoch(q+vec2(e,0.),t,v)-h)/e,b=(hoch(q+vec2(0.,e),t,v)-h)/e,st=(.07+.26*smoothstep(.02,.35,vLauf.z))*smoothstep(110.,15.,dist);wN=normalize(N-(X*a+Y*b)*st);
  float d=max(vLauf.x,0.),se=1.-exp(-d*.85);surfaceAlbedo=mix(vec3(.05,.17,.13),vec3(.010,.062,.066),se);
  float weiss=smoothstep(.10,.55,vLauf.z)*smoothstep(.42,.70,h+.25*vLauf.z)+smoothstep(.12,.0,vLauf.x)*.35*smoothstep(.45,.65,h);weiss=clamp(weiss,0.,1.);surfaceAlbedo=mix(surfaceAlbedo,vec3(.85,.92,.94),weiss);wRough=mix(.05,.6,weiss);
  float fr=pow(1.-max(dot(V,wN),0.),3.);alpha=max(mix(.12+.75*se,1.,fr*.6),weiss)*smoothstep(-.01,.06,vLauf.x);}`,
  CUSTOM_FRAGMENT_BEFORE_LIGHTS:'normalW=wN;',CUSTOM_FRAGMENT_UPDATE_METALLICROUGHNESS:'metallicRoughness.g=wRough;'
}}
// How a plant moves: the whole stem bends in slow gusts that cross the land as fronts, leaves flutter.  wind = (flutter, phase, bend, pace)
export const WEHEN=`
attribute vec4 wind;
const vec3 WEHT=vec3(.62,.21,.755),QUER=vec3(-.60,.74,.29);
float boe(vec3 o,float t){float f=dot(o,WEHT)*.075-t*.42+.9*sin(dot(o,QUER)*.031+t*.05);return pow(.5+.5*sin(f),3.)*.75+.25*(.5+.5*sin(f*2.7+1.3));}
vec3 wehen(mat4 W,vec3 ro,vec3 pu,vec3 p,float t,vec4 P){vec3 U=normalize(ro);float e=fract(sin(dot(ro,vec3(12.9898,78.233,37.719)))*43758.5453)*6.2832,s=length(W[1].xyz),b=boe(ro,t),w=t*abs(wind.w);
  vec3 S=normalize(WEHT-U*dot(WEHT,U)),E=cross(U,S);float nass=step(wind.w,0.);
  vec3 d=mix(S*(wind.z*(.25+1.25*b)+wind.z*.35*sin(w*.8+e))+E*wind.z*.28*sin(w*.63+e*2.),S*wind.z*sin(t*.55+e*.3+dot(ro,S)*.12)+E*wind.z*.4*sin(t*.38+e),nass);
  d+=(S*sin(w*2.1+wind.y+e)+U*.7*sin(w*2.7+wind.y*1.7+e)+E*.6*cos(w*1.9+wind.y*2.3))*max(wind.x,0.)*(.30+1.1*b);
  float l=max(abs(pu.y),.05);d-=U*sign(pu.y)*min(dot(d,d)/(2.*l),.4*l);return d*s;}`
// wt = (time, kind of cloth, night, reach).  kinds: 0 bark, 1 leaf with two faces, 1.25 grass, 2 keeps its colour, 3 glows by night
export const WIND={vertex:{
  CUSTOM_VERTEX_DEFINITIONS:NOISE+TON+WEHEN+'\nvarying float vBoe,vEigen,vHoch;varying vec3 vWuchs;',
  CUSTOM_VERTEX_UPDATE_POSITION:`
#ifdef VERTEXCOLOR
  if(color.a>1.5){float q=color.a-2.;vec2 o=vec2(floor(q/512.),mod(q,512.))/4096.-.0625;float zu=smoothstep(.25+.3*fract(wind.y*7.3),.70,wt.z);positionUpdated.xz-=o*zu*.78;positionUpdated.y+=length(o)*zu*.85;}   // when it gets dark, by night or at noon, the blossom closes
#endif
`,
  CUSTOM_VERTEX_UPDATE_NORMAL:'{float a=wt.x*abs(wind.w)*1.9+wind.y;normalUpdated=normalize(normalUpdated+clamp(wind.x*2.,0.,.35)*vec3(sin(a),.4*cos(a*1.4),cos(a*1.13)));}',
  CUSTOM_VERTEX_UPDATE_WORLDPOS:`
  {vec3 o=finalWorld[3].xyz,ro=o;
#ifdef INSTANCES
  ro=world3.xyz;
#endif
  worldPos.xyz+=wehen(finalWorld,ro,positionUpdated,position,wt.x,vec4(0.));vBoe=boe(ro,wt.x);vEigen=fract(sin(dot(ro,vec3(5.13,9.71,2.37)))*917.3+wind.y*.37);vWuchs=wuchs(ro);vHoch=positionUpdated.y*length(finalWorld[1].xyz);
  // right under the sister the grass feels her: it stands up straight and long, and slow rings of lifting run in towards the middle
  if(wt.y>1.1&&wt.y<1.5){vec3 U=normalize(ro);float r=length(cross(U,${ANKER2}))*1630.,zu=smoothstep(78.,8.,r)*step(0.,dot(U,${ANKER2}));if(zu>0.)worldPos.xyz+=U*vHoch*zu*(.50+.55*pow(.5+.5*sin(wt.x*1.1+r*.21),3.));}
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
  CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION:'finalRadianceScaled*=.6;if(gGlimm>0.)finalEmissive+=surfaceAlbedo*wt.z*(1.3+.7*sin(wt.x*.7+vEigen*20.));',
  CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR:NACHT
}}
export const FELS={vertex:{CUSTOM_VERTEX_DEFINITIONS:'varying float vGr;',CUSTOM_VERTEX_MAIN_BEGIN:'vGr=1.;\n#ifdef INSTANCES\nvGr=length(world1.xyz);\n#endif\n'},fragment:{
  CUSTOM_FRAGMENT_DEFINITIONS:NOISE+CAUSTIC+TON+'uniform sampler2D tFels;varying float vGr;vec3 rN,rLicht;',
  CUSTOM_FRAGMENT_UPDATE_ALBEDO:`{vec3 P=vPositionW,U=normalize(P),N=normalize(vNormalW),a=dFdx(P),b=dFdy(P),k=pow(abs(N),vec3(5.));k/=k.x+k.y+k.z;float dist=distance(P,vEyePosition.xyz),alt=length(P)-fBasis.x;
  #define BILD(s) (textureGrad(tFels,P.zy*s,a.zy*s,b.zy*s).rgb*k.x+textureGrad(tFels,P.xz*s,a.xz*s,b.xz*s).rgb*k.y+textureGrad(tFels,P.xy*s,a.xy*s,b.xy*s).rgb*k.z)
  vec3 c1=BILD(.31),c2=BILD(.083);float h=dot(c1,vec3(.33))*.6+dot(c2,vec3(.33))*.7,n1=vn3(P*.8),n2=vn3(P*3.3+4.),n3=vn3(P*.11);float gx=dFdx(h),gy=dFdy(h);vec3 r1=cross(b,N),r2=cross(N,a);float det=dot(a,r1);rN=-sign(det)*(gx*r1+gy*r2)/max(abs(det),1e-6)*.10*smoothstep(60.,8.,dist);
  vec3 st=mix(vec3(.36,.335,.30),vec3(.50,.45,.37),n3)*pow(h*1.35,1.5);
  // lichens in rings, orange and grey-green, and a cap of moss on whatever looks up
  float fl=vn3(P*1.9+31.)*.6+vn3(P*7.)*.4;st=mix(st,vec3(.46,.47,.36)*(.6+.6*n2),.75*smoothstep(.56,.64,fl));st=mix(st,vec3(.55,.30,.06)*(.6+.6*n2),.7*smoothstep(.66,.70,vn3(P*2.7+70.)*.7+n2*.3));
  float ob=dot(N,U),mo=smoothstep(.45,.85,ob+.45*(n1-.5)+.2*(n2-.5))*smoothstep(88.,66.,alt)*step(.3,alt);st=mix(st,vec3(.10,.155,.035)*wuchs(P)*(.5+1.1*n2),mo);st=mix(st,vec3(.80,.86,.92),smoothstep(.45,.75,ob+.3*(n1-.5))*smoothstep(84.,98.,alt));
  st*=mix(.55,1.,smoothstep(-.2,.8,ob*.5+.5*n1+.2));if(alt<.6)st*=mix(.5,1.,smoothstep(-.1,.6,alt));
  st=mix(st,dot(st,vec3(.3,.55,.15))*vec3(.80,.95,1.30),.72*fBasis.w);surfaceAlbedo=st;rLicht=st*kaustik(P,U,fBasis.y)*taucht(alt)*fBasis.z*max(ob,0.);}`,
  CUSTOM_FRAGMENT_BEFORE_LIGHTS:'normalW=normalize(normalW+rN);',
  CUSTOM_FRAGMENT_UPDATE_METALLICROUGHNESS:'metallicRoughness=vec2(0.,.88);',
  CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION:'finalRadianceScaled*=.5;finalEmissive+=rLicht;',
  CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR:NACHT
}}
// skin and fur: the baked picture, a grain, and light that goes through the edge of the coat
export const HAUT={vertex:{CUSTOM_VERTEX_DEFINITIONS:'varying vec3 vRuhe;',CUSTOM_VERTEX_MAIN_BEGIN:'vRuhe=position;'},fragment:{
  CUSTOM_FRAGMENT_DEFINITIONS:NOISE+CAUSTIC+'varying vec3 vRuhe;vec3 hLicht;float hRand;',
  CUSTOM_FRAGMENT_UPDATE_ALBEDO:`{float w=fwidth(vRuhe.x)+fwidth(vRuhe.y)+fwidth(vRuhe.z),f=smoothstep(.030,.004,w);surfaceAlbedo*=mix(1.,.72+.56*(vn3(vRuhe*vec3(90.,34.,34.))*.6+vn3(vRuhe*vec3(38.,15.,15.))*.4),f);hRand=pow(1.-abs(dot(normalize(vNormalW),normalize(vEyePosition.xyz-vPositionW))),3.);surfaceAlbedo*=1.+.9*hRand;hLicht=surfaceAlbedo*kaustik(vPositionW,normalize(vPositionW),hBasis.y)*taucht(length(vPositionW)-hBasis.x)*hBasis.z;}`,
  CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION:'finalRadianceScaled*=.5;finalIrradiance*=1.15;finalEmissive+=hLicht;'
}}
