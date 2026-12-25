// Shader parts.  Up is the direction away from the centre of the planet, so nothing here depends on a flat ground.
import {MaterialPluginBase,ShaderStore} from '@babylonjs/core'
import '@babylonjs/core/Shaders/shadowMap.vertex'
import '@babylonjs/core/Shaders/shadowMap.fragment'
import {hex,MAG} from './kugel.js'
export const NOISE=`
float h21(vec2 p){uvec2 q=uvec2(ivec2(p))*uvec2(1597334673u,3812015801u);uint n=(q.x^q.y)*1597334673u;n^=n>>15;return float(n)*(1./4294967295.);}
float h31(vec3 p){uvec3 q=uvec3(ivec3(p))*uvec3(1597334673u,3812015801u,2798796415u);uint n=(q.x^q.y^q.z)*1597334673u;n^=n>>15;return float(n)*(1./4294967295.);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float vn3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm2(vec2 p){return vn(p)*.55+vn(p*2.13+7.1)*.29+vn(p*4.31+3.7)*.16;}
float fbm3(vec3 p){return vn3(p)*.55+vn3(p*2.13+7.1)*.29+vn3(p*4.31+3.7)*.16;}`
// The colours of the planet: skins of oxide on iron, like tempered steel, from straw (cold) over bronze and purple to steel blue (hot).
export const ANLASS=`
vec3 anlass(float h){h=clamp(h,0.,1.);const vec3 F[7]=vec3[7](vec3(.74,.58,.29),vec3(.60,.33,.09),vec3(.40,.115,.065),vec3(.235,.050,.165),vec3(.095,.070,.330),vec3(.075,.215,.430),vec3(.33,.50,.55));
  float x=h*6.;int i=int(min(x,5.));float f=x-float(i);return mix(F[i],F[i+1],f*f*(3.-2.*f));}
float waerme(vec3 p){float r=length(p);return 1.02-.95*abs(p.y)/r-max(r-1304.,0.)*.0024+.30*(vn3(p*.011)-.5)+.12*(vn3(p*.05+7.)-.5);}`
// Light that waves throw on everything under water.
export const CAUSTIC=`
float kaustik(vec3 p,vec3 u,float t){vec3 q=p*.55+u*t*.02;float a=vn3(q+vec3(t*.21,t*.13,0.)),b=vn3(q*1.7-vec3(0.,t*.27,t*.17));return pow(1.-abs(a-b)*1.9,7.);}
float taucht(float alt){return smoothstep(.0,-.5,alt)*exp(alt*.055);}`

export class Plugin extends MaterialPluginBase{
  constructor(mat,name,uniforms,textures,code,attributes=[]){
    super(mat,name,200,{[name.toUpperCase()]:false},false)
    this.u=uniforms;this.t=textures;this.code=code;this.a=attributes
    this._pluginManager._addPlugin(this)                       // only now: the manager reads the fields above
    this.registerForExtraEvents='wTakt'in uniforms            // without it Babylon never calls hardBindForSubMesh
    this._enable(true)
  }
  getClassName(){return this.name}
  isReadyForSubMesh(){return Object.values(this.t).every(t=>t.isReady())}
  prepareDefines(d){d[this.name.toUpperCase()]=true}
  getSamplers(s){s.push(...Object.keys(this.t))}
  getAttributes(a){a.push(...this.a)}
  getUniforms(){return{ubo:Object.keys(this.u).map(name=>({name,size:4,type:'vec4'}))}}
  bindForSubMesh(ubo){
    for(const[k,v]of Object.entries(this.u))if(k!=='wTakt')ubo.updateFloat4(k,...v)   // the beat comes from the animal, below
    for(const[k,t]of Object.entries(this.t))ubo.setTexture(k,t)
  }
  hardBindForSubMesh(ubo,_s,_e,teil){ubo.updateFloat4('wTakt',...(teil.getMesh().takt??this.u.wTakt))}   // every animal has its own beat
  getCustomCode(type){return type==='vertex'?this.code.vertex??null:this.code.fragment??null}
}

// name, picture, metres per tile, colour, roughness
export const BODEN=[['wiese','leafy_grass',2.6,'#66605a',.82],['waldboden','forest_ground_04',3.4,'#4a4048',.90],['moos','brown_mud_leaves_01',3.2,'#544a52',.85],['erde','gravelly_sand',2.8,'#4c3f40',.90],
  ['wsand','coast_sand_rocks_02',3.6,'#43506c',.60],['strand','coast_sand_rocks_02',3.4,'#4a434c',.70],['geroell','rocky_gravel',3.0,'#544f57',.85],['kiesel','dry_river_pebbles',2.4,'#5c5358',.70],
  ['schnee','snow_02',4.5,'#ece3cc',.62],['eis','snow_02',7.0,'#cdb98a',.16],['lava','rocky_gravel',4.2,'#29262b',.80],['sinter','mossy_rock',3.6,'#c9b7b4',.55],
  ['moor','brown_mud_leaves_01',3.0,'#322d3a',.45],['alm','forest_ground_04',3.4,'#5c5560',.88],['riff','mossy_rock',2.8,'#8a6a6c',.80],['schlick','gravelly_sand',3.2,'#4a444c',.85]]
export const BILDER=[...new Set(BODEN.map(b=>b[1])),'cliff_side']
const v3=c=>`vec3(${c.map(x=>x.toFixed(4)).join(',')})`
const table=BODEN.map(([,pic,size,c,r])=>`vec4(${hex(c).map(x=>x.toFixed(4)).join(',')},${size.toFixed(2)})`).join(',')
const extra=BODEN.map(([,pic,,,r])=>`vec2(${BILDER.indexOf(pic)}.,${r.toFixed(2)})`).join(',')

export const GROUND={vertex:{
  CUSTOM_VERTEX_DEFINITIONS:'attribute vec4 w0,w1,w2,w3,stein;attribute vec2 karte;varying vec4 vW0,vW1,vW2,vW3,vStein;varying vec2 vKarte;',
  CUSTOM_VERTEX_MAIN_END:'vW0=w0;vW1=w1;vW2=w2;vW3=w3;vStein=stein;vKarte=karte;'
},fragment:{
  CUSTOM_FRAGMENT_DEFINITIONS:`uniform highp sampler2DArray tFarbe,tNormal;varying vec4 vW0,vW1,vW2,vW3,vStein;varying vec2 vKarte;${NOISE}${CAUSTIC}${ANLASS}
const vec3 MAGB=vec3(${[MAG.x,MAG.y,MAG.z].map(x=>x.toFixed(6)).join(',')});
const float LEBT[16]=float[16](.80,.45,.85,.10,0.,0.,0.,0.,0.,0.,0.,0.,.45,.80,0.,0.);
const vec4 TON[16]=vec4[16](${table});const vec2 ART[16]=vec2[16](${extra});const float FELS=${BILDER.length-1}.;
vec3 gN,gGlut;float gRough;
struct Lay{vec3 c;float h;vec2 n;};
float grau(vec3 c){return dot(c,vec3(.3,.6,.1));}
Lay lay(float s,float size,vec3 tint,vec2 q,vec2 dx,vec2 dy,float nah,float keep){
  vec2 uv=q/size;vec3 a=pow(textureLod(tFarbe,vec3(uv,s),11.).rgb,vec3(2.2));float la=grau(a);
  vec3 x=pow(textureGrad(tFarbe,vec3(uv,s),dx/size,dy/size).rgb,vec3(2.2)),y=pow(textureGrad(tFarbe,vec3(uv.yx*.31+.37,s),dy.yx*.31/size,dx.yx*.31/size).rgb,vec3(2.2));
  vec3 r=mix(vec3(1.),mix(vec3(grau(x)/la),x/a,keep),.80);r=mix(vec3(1.),r,nah);
  Lay o;o.h=grau(x)/la;o.c=tint*r*mix(1.,mix(1.,grau(y)/la,nah),.45);o.n=textureGrad(tNormal,vec3(uv,s),dx/size,dy/size).xy*2.-1.;return o;}`,
  CUSTOM_FRAGMENT_UPDATE_ALBEDO:`
  {vec3 p=vPositionW;float rad=length(p),alt=rad-gBasis.x;vec3 U=p/rad,N=normalize(vNormalW);
  float dist=distance(p,vEyePosition.xyz),nah=1.-smoothstep(70.,320.,dist);
  vec2 q=vKarte,dx=dFdx(q),dy=dFdy(q);vec3 px=dFdx(p),py=dFdy(p);
  vec3 T=normalize(px*dy.y-py*dx.y+1e-9),B=normalize(cross(U,T));if(dot(px*dy.x-py*dx.x,B)>0.)B=-B;
  float W[16]=float[16](vW0.x,vW0.y,vW0.z,vW0.w,vW1.x,vW1.y,vW1.z,vW1.w,vW2.x,vW2.y,vW2.z,vW2.w,vW3.x,vW3.y,vW3.z,vW3.w);
  int i0=0,i1=1,i2=2;float a0=-1.,a1=-1.,a2=-1.;
  for(int i=0;i<16;i++){float v=W[i];if(v>a0){a2=a1;i2=i1;a1=a0;i1=i0;a0=v;i0=i;}else if(v>a1){a2=a1;i2=i1;a1=v;i1=i;}else if(v>a2){a2=v;i2=i;}}
  float big=fbm2(q*.035),mid=fbm2(q*.21+9.);
  float steil=length(N-U*dot(N,U))/max(dot(N,U),.05),wr=smoothstep(.62,1.02,steil+.35*(mid-.5))*(1.-.5*W[8])*(1.-.92*W[4]);
  vec3 bunt=anlass(waerme(p)+.10*(mid-.5))*.62;
  Lay A=lay(ART[i0].x,TON[i0].w,mix(TON[i0].rgb,bunt,LEBT[i0]),q,dx,dy,nah,i0==4?.05:.5),C=A,D=A;
  if(a1>.01)C=lay(ART[i1].x,TON[i1].w,mix(TON[i1].rgb,bunt,LEBT[i1]),q,dx,dy,nah,.5);
  if(a2>.01)D=lay(ART[i2].x,TON[i2].w,mix(TON[i2].rgb,bunt,LEBT[i2]),q,dx,dy,nah,.5);
  vec3 h=vec3(a0,a1,a2)+.55*(vec3(A.h,C.h,D.h)-1.)*smoothstep(vec3(0.),vec3(.25),vec3(a0,a1,a2));h*=step(.01,vec3(a0,a1,a2));
  float m=max(h.x,max(h.y,h.z))-.22;h=max(h-m,0.);h/=h.x+h.y+h.z;
  surfaceAlbedo=A.c*h.x+C.c*h.y+D.c*h.z;gRough=ART[i0].y*h.x+ART[i1].y*h.y+ART[i2].y*h.z;
  vec2 g=A.n*h.x+C.n*h.y+D.n*h.z;float hoch=A.h*h.x+C.h*h.y+D.h*h.z;vec3 fn=vec3(0.);
  if(wr>.001){                                                 // rock on steep ground, projected from the side
    // iron walls: flutes run down the slope, the high tips are tempered like a blade
    vec3 E0=normalize(cross(vec3(.36,.8,-.48),U)),fl=vec3(dot(N,E0),dot(N,cross(U,E0)),0.);fl/=max(length(fl),.05);float rille=fbm3(vec3(fl.xy*2.6,alt*.030+.6*big));
    float korn=vn3(p*.83),fk=vn3(p*3.7),nr=1.-smoothstep(12.,70.,dist),hr=.62*rille+.26*korn+.07*fk*nr;
    vec3 cr=vStein.rgb*(.30+1.5*hr)*mix(vec3(1.),vec3(1.22,.92,.78),smoothstep(.55,.75,vn3(p*vec3(.21))));float spitz=smoothstep(28.,115.,alt+18.*(big-.5));
    cr=mix(cr,anlass(.98-.85*spitz+.35*(rille-.5))*(.30+.55*rille),.62*spitz);
    float f=clamp(wr*1.4-.2+.5*(hr-hoch)*wr*(1.-wr)*4.,0.,1.);
    surfaceAlbedo=mix(surfaceAlbedo,cr,f);gRough=mix(gRough,mix(.62,.30,spitz),f);g*=1.-f;hoch=mix(hoch,hr,f);vec3 r1=cross(py,N),r2=cross(N,px);float det=dot(px,r1);fn=-f*sign(det)*(dFdx(hr)*r1+dFdy(hr)*r2)/max(abs(det),1e-9)*.9;fn/=max(1.,length(fn)/.9);}
  surfaceAlbedo*=(.74+.52*big)*(.86+.28*mid);
  float sand=W[4]*(1.-wr);vec3 riffel=vec3(0.);
  if(sand>.02){                                                // iron sand: ripples across the field, crests of bright dust
    vec3 F=normalize(MAGB-U*dot(MAGB,U));float v=asin(dot(MAGB,U))*gBasis.x,o=2.6*fbm2(q*.045)+.5*fbm2(q*.33),w1=v*4.4+o*7.,w2=v*.62+o*3.1,n1=1.-smoothstep(16.,60.,dist),k1=pow(.5+.5*sin(w1),2.),k2=pow(.5+.5*sin(w2),3.);
    surfaceAlbedo*=mix(vec3(1.),mix(vec3(.62,.60,.70),vec3(1.22,1.20,1.16),mix(.42,k1,n1)*.8+.2*k2),sand);
    surfaceAlbedo+=vec3(.36,.235,.085)*sand*k2*smoothstep(.42,.72,big+.3*mid);riffel=F*(cos(w1)*.30*n1+cos(w2)*.10)*sand;}
  surfaceAlbedo=mix(surfaceAlbedo,surfaceAlbedo*vec3(1.35,.98,.95),W[14]*smoothstep(.40,.65,fbm2(q*.11+3.)));
  float fein=1.-smoothstep(60.,240.,dist);
  gN=normalize(N+fein*((T*g.x+B*g.y)*1.1+fn)-riffel);gGlut=vec3(0.);
  // hot springs: the flat steps hold shallow turquoise water
  float becken=W[11]*smoothstep(.10,.04,steil)*smoothstep(.40,.55,fbm2(q*.045+5.));
  if(becken>.01){float t=gBasis.y,r0=fbm2(q*1.7+t*.25),rx=fbm2(q*1.7+vec2(.12,0.)+t*.25),ry=fbm2(q*1.7+vec2(0.,.12)+t*.25);
    surfaceAlbedo=mix(surfaceAlbedo,mix(vec3(.62,.40,.30),vec3(.36,.12,.20),smoothstep(.5,.8,becken)),becken);gRough=mix(gRough,.05,becken);gN=normalize(mix(gN,U+(T*(r0-rx)+B*(r0-ry))*.35*fein,becken));}
  surfaceAlbedo=mix(surfaceAlbedo,vec3(.50,.22,.20),W[11]*(1.-becken)*.55*smoothstep(.55,.75,fbm2(q*.09+vec2(alt*.8,0.))));
  // glow in the cracks near lava
  float heiss=W[10]*vStein.a;
  if(heiss>.01){float riss=abs(fbm2(q*.55)-.5)+.6*abs(fbm2(q*1.3+4.)-.5);gGlut=gBasis.w*vec3(2.4,.36,.03)*heiss*smoothstep(.10,.0,riss)*(.75+.25*sin(gBasis.y*1.3+q.x*.4));}
  float nass=max(smoothstep(.34,.04,alt+.22*(mid-.5)+.10*(1.-hoch)),vStein.a*(1.-W[10]))*(1.-W[8]);
  surfaceAlbedo*=mix(1.,.46,nass*(1.-.7*W[5]*smoothstep(0.,-.6,alt)));gRough=mix(gRough,.30,nass*.85);
  float eis=W[9]*h.x*step(9.-float(i0),.5)*step(float(i0)-9.,.5);
  surfaceAlbedo=mix(surfaceAlbedo,surfaceAlbedo*vec3(1.05,.92,.70)*(.7+.6*fbm2(q*.3)),eis);
  gGlut+=surfaceAlbedo*kaustik(p,U,gBasis.y)*taucht(alt)*gBasis.z*max(dot(gN,U),0.);
  }`,
  CUSTOM_FRAGMENT_BEFORE_LIGHTS:'normalW=gN;',
  CUSTOM_FRAGMENT_UPDATE_METALLICROUGHNESS:'metallicRoughness.g=gRough;',
  CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION:'finalEmissive+=gGlut;'
}}

// What lies on top of a rock, chosen per instance by the alpha of its colour (0..1 times 8).
const DECKE=[[0,0,0,0],[...hex('#8a6a3c'),.6],[...hex('#4b2c44'),.9],[...hex('#7d97ad'),.6],[...hex('#efe6cf'),1],[...hex('#3a3230'),.5],[...hex('#7a4650'),.8],[...hex('#5b3152'),.9]]
export const ROCK={fragment:{
  CUSTOM_FRAGMENT_DEFINITIONS:NOISE+CAUSTIC+`const vec4 DECKE[8]=vec4[8](${DECKE.map(d=>`vec4(${d.map(x=>x.toFixed(4)).join(',')})`).join(',')});vec3 rLicht;`,
  CUSTOM_FRAGMENT_UPDATE_ALBEDO:`
  {vec3 p=vPositionW;float rad=length(p),alt=rad-fBasis.x;vec3 U=p/rad,N=normalize(vNormalW);
  vec4 decke=DECKE[int(clamp(vColor.a*8.+.5,0.,7.))];
  float n=fbm3(p*1.3),up=dot(N,U);
  float ja=smoothstep(.60,.82,up+.55*(n-.5))*decke.a;
  surfaceAlbedo=mix(surfaceAlbedo,decke.rgb*(.55+.9*fbm3(p*6.)),ja);
  float y=alt+1.6*fbm3(p*.06),st=fbm2(vec2(y*.62,3.)),fine=vn(vec2(y*3.7,7.));
  surfaceAlbedo*=mix(vec3(1.),mix(vec3(1.02,1.02,1.10),vec3(1.15,.62,.46),smoothstep(.46,.60,st)),fArt.x*(1.-ja))*(1.-.22*fArt.x*fine);
  surfaceAlbedo*=.80+.40*fbm3(p*.11);
  if(fArt.y>.5){                                               // large bodies need fine detail that no baked map can hold
    float d=distance(p,vEyePosition.xyz),nah=1.-smoothstep(30.,140.,d);vec3 k=pow(abs(N),vec3(4.));k/=k.x+k.y+k.z;
    vec3 c=texture(tFels,p.zy*.14).rgb*k.x+texture(tFels,p.xz*.14).rgb*k.y+texture(tFels,p.xy*.14).rgb*k.z;
    vec3 e=texture(tFels,p.zy*.031).rgb*k.x+texture(tFels,p.xz*.031).rgb*k.y+texture(tFels,p.xy*.031).rgb*k.z;
    float l=dot(c,vec3(.33))*mix(1.,dot(e,vec3(.33))*2.2,.6);surfaceAlbedo*=mix(1.,.35+1.7*l,(1.-ja*.7)*mix(.55,1.,nah));}
  float wet=smoothstep(.40,.05,alt+.3*(n-.5));surfaceAlbedo*=mix(1.,.55,wet);
  float moos=smoothstep(-.6,-3.,alt)*smoothstep(.45,.7,fbm3(p*.9+4.))*max(up,.2);surfaceAlbedo=mix(surfaceAlbedo,mix(vec3(.16,.20,.07),vec3(.30,.10,.14),step(.5,vn3(p*.5))),moos*.8);
  rLicht=surfaceAlbedo*kaustik(p,U,fBasis.y)*taucht(alt)*fBasis.z*max(up,0.);}`,
  CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION:'finalEmissive+=rLicht;',
  CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR:'finalColor.a=1.;'            // the alpha of the instance colour is only the kind of cover
}}
ROCK.fragment.CUSTOM_FRAGMENT_DEFINITIONS+='uniform sampler2D tFels;'

// Wind on land, current under water.  Every vertex carries wind = (metres its leaf may swing, phase, metres the stem leans here, pace; pace below 0 = under water).
// Gusts travel over the land as fronts about 28 m wide, so a meadow or a forest moves in waves and not all at once.  The shadows use the same function.
// The pulse of the field: a wave that runs from the magnetic north pole to the south pole.  P = [angle of the front from the north pole, strength]
const PULS=`
const vec3 MAGN=vec3(${[MAG.x,MAG.y,MAG.z].map(x=>x.toFixed(6)).join(',')});
float pulsen(vec3 U,vec4 P){if(P.y<=0.)return 0.;float q=(P.x-acos(clamp(dot(U,MAGN),-1.,1.)))*1304.;return P.y*(q<0.?exp(q/16.):exp(-q/210.)*cos(q*.050));}
float pulslicht(vec3 U,vec4 P){if(P.y<=0.)return 0.;float q=(P.x-acos(clamp(dot(U,MAGN),-1.,1.)))*1304.;return P.y*(q<0.?exp(q/9.):exp(-q/75.));}
`
const WEHEN=PULS+`
attribute vec4 wind;
const vec3 WEHT=vec3(.6247,.2519,.7391),QUER=vec3(-.7639,.0000,.6457);
vec3 wehen(mat4 W,vec3 pu,vec3 p,float t,vec4 P){                // wind.x below zero: floats along the stem, or swings around it
  vec3 o=W[3].xyz;float s=length(W[1].xyz),y=pu.y;
  vec3 U=normalize(o),E=normalize(WEHT-U*dot(WEHT,U)),S=cross(U,E),d;
  float h=dot(o,WEHT),q=dot(o,QUER),e=fract(sin(dot(o,vec3(12.9898,78.233,37.719)))*43758.5453)*6.2832,w=wind.w,pk=pulsen(U,P),wx=max(wind.x,0.);
  if(w>0.){
    float f=h*.22-t*1.5+1.3*sin(q*.11+t*.13),g=.5+.5*sin(f);g=.14+.86*g*g*(.62+.38*sin(f*.37+1.));
    float r=t*w+e,a=t*w*1.7+wind.y+e;
    d=(E*(g+.30*sin(r)*(.35+g))+S*.34*sin(r*.73+2.)*(.3+g))*wind.z
     +(E*(.55*g+.55*sin(a))+U*.50*sin(a*1.37+1.)+S*.45*cos(a*1.13)+(U*.22+S*.16)*sin(a*3.7+dot(p,vec3(7.,5.,9.))))*wx*(.25+.75*g);
  }else{
    float f=t*.85-h*.15,z=abs(y),a=t*1.15+wind.y+e*.3-z*1.2;
    d=(E*(.22+.85*sin(f-z*.75))+S*.42*cos(f*.71+e-z*.6))*wind.z+(E*.75*sin(a)+S*.60*cos(a*.83)+U*.30*sin(a*1.31))*wx;
  }
  if(pk!=0.)d+=(U*dot(U,MAGN)-MAGN)*pk*(wind.z*6.+wx*1.6);
  if(wind.x<-50.){float a=(-wind.x-100.)*(.65*sin(t*.55+e)+.35*sin(t*1.27+e*2.))+pk*2.4,c=cos(a)-1.,q=sin(a);d+=mat3(W)*vec3(pu.x*c+pu.z*q,0.,pu.z*c-pu.x*q)/s;}
  else if(wind.x<0.)d+=W[1].xyz/s*(-1.-wind.x)*(sin(t*.95+wind.y+e)+3.*pk);
  float l=max(abs(y),.05);d-=U*sign(y)*min(dot(d,d)/(2.*l),.45*l);   // a bent stem does not grow longer
  return d*s;}`
export const WIND={vertex:{
  CUSTOM_VERTEX_DEFINITIONS:NOISE+ANLASS+'\n'+WEHEN+'\nvarying float vWarm,vPuls;',
  CUSTOM_VERTEX_UPDATE_NORMAL:'{float a=wt.x*abs(wind.w)*1.7+wind.y;normalUpdated=normalize(normalUpdated+clamp(wind.x*1.6,0.,.30)*vec3(sin(a),.4*cos(a*1.4),cos(a*1.13)));}',   // leaves glint as they turn
  CUSTOM_VERTEX_UPDATE_WORLDPOS:`
  {vec3 o=finalWorld[3].xyz;vWarm=waerme(o)+.16*(fract(sin(dot(o,vec3(3.17,7.91,5.33)))*1731.7)-.5)+.05*sin(wind.y*3.);worldPos.xyz+=wehen(finalWorld,positionUpdated,position,wt.x,wPuls);vPuls=pulslicht(normalize(o),wPuls)*smoothstep(.0,2.2,abs(positionUpdated.y)*length(finalWorld[1].xyz));
  if(wind.x>0.&&wind.w>0.){vec3 v=worldPos.xyz-wEye.xyz;float l=length(v);worldPos.xyz+=v/max(l,.05)*1.5*pow(max(0.,1.-l/2.4),1.3);}   // leaves in front of the eyes bend aside
  if(wt.w>0.){float k=smoothstep(wt.w,wt.w*.80,distance(o,wEye.xyz));worldPos.xyz=mix(o,worldPos.xyz,k);}}`   // plants shrink into the ground at the edge of their range instead of popping
},fragment:{                                                   // wt.y: 0 = bark, 1 = leaf, 2 = keeps its own colour
  CUSTOM_FRAGMENT_DEFINITIONS:NOISE+ANLASS+'\nvarying float vWarm,vPuls;',
  CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION:'if(vPuls>.01)finalEmissive+=vec3(.50,.34,1.25)*vPuls*(.25+3.*pow(vn3(vPositionW*5.+vec3(0.,wt.x*9.,0.)),4.));',
  CUSTOM_FRAGMENT_UPDATE_ALBEDO:`{float l=dot(surfaceAlbedo,vec3(.30,.55,.15));
  if(wt.y<.5)surfaceAlbedo=mix(vec3(.62,.60,.74),vec3(1.15,.66,.50),smoothstep(.42,.62,vn3(vPositionW*.9)))*l*1.1;
  else if(wt.y<1.5){float k=abs(dot(normalize(vNormalW),normalize(vEyePosition.xyz-vPositionW)));surfaceAlbedo=anlass(vWarm+.55*(l-.16)-.26*(1.-k)*(1.-k))*(.30+4.2*l);}
  else if(wt.y>2.5){float k=abs(dot(normalize(vNormalW),normalize(vEyePosition.xyz-vPositionW))),t=1.-fract(vMainUV1.y*4.);   // a skin runs through all the colours of heated steel, from the rim inwards
    surfaceAlbedo=anlass(.10+.55*t+.42*(vWarm-.35)+.10*(vn3(vPositionW*1.7)-.5)-.30*(1.-k)*(1.-k))*(.35+3.4*l);}}`
}}
// The shadow of a moving tree moves with it: Babylon's own shadow program plus the wind.
export function windschatten(schatten,zeit,puls){
  const V=ShaderStore.ShadersStore,zeile='vec4 worldPos=finalWorld*vec4(positionUpdated,1.0);'
  if(!V.shadowMapVertexShader.includes(zeile))throw new Error('Babylon hat den Schatten-Shader geändert')
  V.windSchattenVertexShader=V.shadowMapVertexShader.replace('#define CUSTOM_VERTEX_DEFINITIONS',WEHEN+'\nuniform float windZeit;uniform vec4 windPuls;').replace(zeile,zeile+'if(wind.w!=0.&&wind.x+wind.z!=0.)worldPos.xyz+=wehen(finalWorld,positionUpdated,position,windZeit,windPuls);')
  V.windSchattenPixelShader=V.shadowMapPixelShader
  schatten.customShaderOptions={shaderName:'windSchatten',attributes:['wind'],uniforms:['windZeit','windPuls']}
  schatten.onBeforeShadowMapRenderObservable.add(e=>{e.setFloat('windZeit',zeit());e.setFloat4('windPuls',...puls)})
}
// Arms and threads of the jellies: a wave runs from the bell to the tips with every beat.  wTakt = (beats so far); wForm = (height of the rim, radius of the bell, strength)
export const WELLE={vertex:{CUSTOM_VERTEX_UPDATE_POSITION:`
  {float q=max(0.,wForm.x-positionUpdated.y)/wForm.y;
  if(q>0.){vec2 g=positionUpdated.xz/wForm.y;float r=length(g),u=wTakt.x*6.2832,A=wForm.z*wForm.y*pow(q,1.15),f=q*2.6-u+dot(g,vec2(1.1,.7));
  vec2 d=vec2(sin(f),cos(f*.85+1.))*A;
  if(r>.01)d+=g/r*smoothstep(.45,.85,r)*A*(.9*sin(q*2.2-u+.6)+.25*sin(q*6.5-u*2.+atan(g.y,g.x)*3.));
  positionUpdated.xz+=d;positionUpdated.y+=wForm.y*.05*q*q;}}`}}
// Barbels: the root holds still, the wave grows towards the tip and the way through the water sweeps them back.
export const BARTELN={vertex:{CUSTOM_VERTEX_UPDATE_POSITION:`
  {float q=clamp((.98-uv.y)/.96,0.,1.),A=wForm.z*pow(q,1.05),f=q*wForm.y-wTakt.x*12.5664+dot(positionUpdated.xz,vec2(1.7,.6));
  positionUpdated+=vec3(sin(f),.35*cos(f*.8),.75*cos(f*.9+.7)-wForm.x*q)*A;}`}}
// Fine hide: bump and colour grain in the rest pose, so it sticks to the moving skin at any distance.
export const HAUT={vertex:{CUSTOM_VERTEX_DEFINITIONS:'varying vec3 vRuhe;',CUSTOM_VERTEX_MAIN_BEGIN:'vRuhe=position;'},fragment:{
  CUSTOM_FRAGMENT_DEFINITIONS:NOISE+CAUSTIC+`varying vec3 vRuhe;vec3 hLicht,hFarbe;float hTon,hFern;
float narbe(vec3 p){vec3 i=floor(p),f=fract(p);float a=9.,b=9.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){vec3 g=vec3(x,y,z);vec3 o=vec3(h31(i+g),h31(i+g+57.),h31(i+g+113.));float d=dot(g+o-f,g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return sqrt(b)-sqrt(a);}`,
  CUSTOM_FRAGMENT_UPDATE_ALBEDO:`{float w=fwidth(vRuhe.x)+fwidth(vRuhe.y)+fwidth(vRuhe.z);hFern=smoothstep(.6,.12,w*hArt.x);hTon=0.;
  if(hFern>.01){hTon=smoothstep(.0,.30,narbe(vRuhe*hArt.x))*.75+.25*vn3(vRuhe*hArt.x*3.3);surfaceAlbedo*=mix(1.,.62+.50*hTon,hFern*hArt.y);}hFarbe=surfaceAlbedo;}`,
  CUSTOM_FRAGMENT_BEFORE_LIGHTS:`{vec3 U=normalize(vPositionW),dpx=dFdx(vPositionW),dpy=dFdy(vPositionW),r1=cross(dpy,normalW),r2=cross(normalW,dpx);float det=dot(dpx,r1);
    vec3 gr=sign(det)*(dFdx(hTon)*r1+dFdy(hTon)*r2);normalW=normalize(abs(det)*normalW-hArt.z*hFern/hArt.x*gr+1e-12);
    hLicht=hFarbe*kaustik(vPositionW,U,hBasis.y)*taucht(length(vPositionW)-hBasis.x)*hBasis.z*max(dot(normalW,U),0.);}`,
  CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION:'finalEmissive+=hLicht;'
}}

// Open water.  Real swell moves the surface near the player, breakers run up the beach, foam streaks drift with the wind.
export const SEA={vertex:{
  CUSTOM_VERTEX_DEFINITIONS:`attribute vec2 tief;varying float vTief;varying float vOffen;varying vec3 vRuh;varying float vHub;
vec4 welle(vec3 p,vec3 d,float k,float a,float t){float f=dot(p,d)*k-t*sqrt(9.8*k);return vec4(d*cos(f),sin(f))*a;}`,
  CUSTOM_VERTEX_UPDATE_WORLDPOS:`
  {vTief=tief.x;vOffen=tief.y;vRuh=worldPos.xyz;vec3 U=normalize(worldPos.xyz);float t=mBasis.y,nah=1.-smoothstep(90.,260.,distance(worldPos.xyz,mEye.xyz));
  vec4 s=vec4(0.);s+=welle(vRuh,normalize(cross(U,vec3(.2,.9,.4))),.21,.20,t);s+=welle(vRuh,normalize(cross(U,vec3(.7,.6,-.3))),.37,.115,t);s+=welle(vRuh,normalize(cross(U,vec3(-.4,.8,.5))),.71,.055,t);s+=welle(vRuh,normalize(cross(U,vec3(.5,.5,.9))),1.33,.026,t);
  float amp=nah*vOffen*mix(.22,1.,smoothstep(.3,5.,tief.x));
  float brand=vOffen*smoothstep(2.2,.5,tief.x)*smoothstep(-.4,.25,tief.x)*pow(.5+.5*sin(tief.x*2.6+t*.85+.8*sin(dot(vRuh,vec3(.06,.05,.07)))),3.)*.30*nah;
  worldPos.xyz+=s.xyz*amp*.8+U*(s.w*amp+brand+.07*sin(t*.45)*nah);vHub=s.w*amp*2.2+brand;}`
},fragment:{
  CUSTOM_FRAGMENT_DEFINITIONS:`${NOISE}
varying float vTief;varying float vOffen;varying vec3 vRuh;varying float vHub;vec3 wN,wGlow;float wRough;
float kraus(vec3 p,vec3 a,vec3 b,float t){return vn3(p*.8+a*t*.9)*.50+vn3(p*1.9-b*t*1.2+4.)*.30+vn3(p*4.7+(a+b)*t*1.9)*.16+vn3(p*10.+a*t*2.6)*.07;}`,
  CUSTOM_FRAGMENT_UPDATE_ALBEDO:`
  {vec3 p=vRuh,U=normalize(p),a=normalize(cross(U,vec3(.31,.80,.52))),b=cross(U,a);float t=mBasis.y,dist=distance(vPositionW,vEyePosition.xyz);
  float e=.04+dist*.004,r0=kraus(p,a,b,t),rx=kraus(p+a*e,a,b,t),rz=kraus(p+b*e,a,b,t),boe=.55+.75*fbm3(p*.035+a*t*.03);
  vec3 g=normalize(cross(dFdx(vPositionW),dFdy(vPositionW)));if(dot(g,U)<0.)g=-g;
  float amp=.34*boe/(1.+dist*.018)*(.25+.75*vOffen);
  wN=normalize(mix(U,g,.85*(1.-smoothstep(60.,200.,dist)))-(a*(rx-r0)+b*(rz-r0))/e*amp);wRough=.04+.09*smoothstep(20.,260.,dist)+.22*smoothstep(3.,60.,dist)*(1.-vOffen);
  float d=max(vTief+vHub,0.);float see=1.-exp(-d*mix(1.5,.50,mArt.x));
  vec3 flach=vec3(.30,.085,.075),dunkel=vec3(.050,.008,.030);surfaceAlbedo=mix(flach,dunkel,1.-exp(-d*.16));
  surfaceAlbedo+=vec3(.14,.035,.045)*smoothstep(.05,.45,vHub);
  float lace=fbm3(p*2.4+a*t*.30),fein=vn3(p*9.-b*t*.7);
  float lauf=sin(d*2.6+t*.85+.8*sin(dot(p,vec3(.06,.05,.07))));
  float foam=smoothstep(.16,.02,vTief+.12*(lace-.5))*smoothstep(.30,.60,lace+.25*fein);
  foam+=.95*smoothstep(.55,.98,lauf)*smoothstep(1.9,.10,vTief)*smoothstep(.42,.66,lace+.22*fein);
  foam+=.55*smoothstep(.30,.55,vHub)*smoothstep(.50,.70,lace+.2*fein)+.16*smoothstep(.62,.74,fbm3(p*vec3(.10)+b*t*.05))*smoothstep(.45,.65,lace);
  float hang=length(vec2(dFdx(vTief),dFdy(vTief)))/max(length(dFdx(vRuh))+length(dFdy(vRuh)),1e-5);foam=clamp(foam*smoothstep(.012,.05,hang),0.,1.)*vOffen;      // still, flat water has no surf
  surfaceAlbedo=mix(surfaceAlbedo,vec3(.88,.82,.80),foam);wRough=mix(wRough,.7,foam);wN=normalize(mix(wN,U,foam*.6));
  alpha=max(clamp(see*.96+.05,0.,mArt.y)*smoothstep(-.02,.05,vTief+vHub),foam*step(-.05,vTief+vHub));
  if(mArt.z>.5){wN=-wN;alpha=.90;surfaceAlbedo=vec3(.22,.05,.07);}
  wGlow=vec3(0.);}`,
  CUSTOM_FRAGMENT_BEFORE_LIGHTS:'normalW=wN;',
  CUSTOM_FRAGMENT_UPDATE_METALLICROUGHNESS:'metallicRoughness.g=wRough;'
}}
// Rivers, falls and lava: a ribbon whose second coordinate is the way along the current in metres.
export const STROM={vertex:{
  CUSTOM_VERTEX_DEFINITIONS:'attribute vec4 lauf;attribute vec2 weg;varying vec4 vLauf;varying vec2 vWeg;',
  CUSTOM_VERTEX_MAIN_END:'vLauf=lauf;vWeg=weg;'
},fragment:{
  CUSTOM_FRAGMENT_DEFINITIONS:`${NOISE}
varying vec4 vLauf;varying vec2 vWeg;vec3 wN,wGlow;float wRough;
float zug(vec2 q,float t,float v){vec2 s=vec2(q.x*1.5,q.y*.42);return fbm2(s-vec2(0.,t*v*.42))*.6+fbm2(s*vec2(2.6,2.2)+9.-vec2(.1*sin(t*.3),t*v*1.10))*.4;}`,
  CUSTOM_FRAGMENT_UPDATE_ALBEDO:`
  {float t=sBasis.y,v=vLauf.y,steil=vLauf.z,d=vLauf.x;vec2 q=vWeg;vec3 U=normalize(vPositionW),N=normalize(vNormalW);
  vec2 dx=dFdx(q),dy=dFdy(q);vec3 px=dFdx(vPositionW),py=dFdy(vPositionW);float det=dx.x*dy.y-dx.y*dy.x;
  vec3 T=normalize((px*dy.y-py*dx.y)*sign(det)+1e-9),B=normalize((py*dx.x-px*dy.x)*sign(det)+1e-9);
  float dist=distance(vPositionW,vEyePosition.xyz),e=.05+dist*.004,v1=1.4+v;
  float r0=zug(q,t,v1),rx=zug(q+vec2(e,0.),t,v1),ry=zug(q+vec2(0.,e),t,v1);
  if(sArt.x<.5){
    float wild=smoothstep(.05,.55,steil);
    wN=normalize(N-(T*(rx-r0)+B*(ry-r0))/e*(.075+.45*wild)/(1.+dist*.02));wRough=.05+.05*wild;
    float see=1.-exp(-max(d,0.)*1.5);surfaceAlbedo=mix(vec3(.24,.085,.050),vec3(.070,.014,.030),smoothstep(.1,1.6,d));
    float strei=smoothstep(.50,.72,zug(q*vec2(2.2,.55)+3.,t,v1*1.5)+.18*vn(q*vec2(9.,3.)-vec2(0.,t*v1*3.)));
    float rand=smoothstep(.34,.06,d+.18*(r0-.5))*smoothstep(.38,.60,r0+.2*vn(q*7.-vec2(0.,t*v1*2.)));
    float foam=clamp(rand*.7+strei*(.05+1.2*wild)+smoothstep(.55,1.,wild)*.55,0.,1.);
    surfaceAlbedo=mix(surfaceAlbedo,vec3(.88,.82,.80),foam);wRough=mix(wRough,.75,foam);
    alpha=max(clamp(see+.12,0.,.95)*smoothstep(-.03,.06,d),foam*smoothstep(-.06,.03,d));wGlow=vec3(0.);
  }else{
    float z=t*(.10+.10*v),haut=fbm2(q*vec2(.9,.5)-vec2(0.,z))*.65+fbm2(q*vec2(2.7,1.6)+5.-vec2(0.,z*2.4))*.35;
    float riss=1.-smoothstep(.0,.10,abs(haut-.5)),glut=clamp(riss+.55*smoothstep(.35,.0,abs(q.x)/sArt.y)*smoothstep(.50,.72,haut)+wildheit,0.,1.);
    surfaceAlbedo=mix(vec3(.022,.018,.016),vec3(.20,.04,.01),glut);wRough=mix(.85,.45,glut);wN=normalize(N-(T*(rx-r0)+B*(ry-r0))/e*.4/(1.+dist*.02));
    wGlow=sBasis.w*mix(vec3(1.1,.085,.006),vec3(2.2,.55,.06),glut*glut)*glut*(.85+.15*sin(t*1.7+q.y*.3));alpha=smoothstep(-.05,.12,d);
  }}`.replace('wildheit','.8*smoothstep(.4,1.2,steil)'),
  CUSTOM_FRAGMENT_BEFORE_LIGHTS:'normalW=wN;',
  CUSTOM_FRAGMENT_UPDATE_METALLICROUGHNESS:'metallicRoughness.g=wRough;',
  CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION:'finalEmissive+=wGlow;'
}}
