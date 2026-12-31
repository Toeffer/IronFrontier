// Shader parts.  Up is the direction away from the centre of the planet, so nothing here depends on a flat ground.
import {MaterialPluginBase,ShaderStore,Vector3,RawTexture,Texture} from '@babylonjs/core'
import '@babylonjs/core/Shaders/shadowMap.vertex'
import '@babylonjs/core/Shaders/shadowMap.fragment'
import {hex,hash,MAG} from './kugel.js'
// The last three steps of the player: place of the foot and the moment it touched
export const LAST=[0,1,2,3].map(()=>[0,0,0,0])                  // where animals weigh on the ground: place and radius, the four nearest
export const TRITTE=[0,1,2].map(()=>[0,0,0,-99])
export const NOISE=`
float sq(float x){return x*x;}
float h21(vec2 p){uvec2 q=uvec2(ivec2(p))*uvec2(1597334673u,3812015801u);uint n=(q.x^q.y)*1597334673u;n^=n>>15;return float(n)*(1./4294967295.);}
float h31(vec3 p){uvec3 q=uvec3(ivec3(p))*uvec3(1597334673u,3812015801u,2798796415u);uint n=(q.x^q.y^q.z)*1597334673u;n^=n>>15;return float(n)*(1./4294967295.);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float vn3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm2(vec2 p){return vn(p)*.55+vn(p*2.13+7.1)*.29+vn(p*4.31+3.7)*.16;}
float fbm3(vec3 p){return vn3(p)*.55+vn3(p*2.13+7.1)*.29+vn3(p*4.31+3.7)*.16;}`
// The same noise for the ground, which asks for it some two hundred times: one texel holds all four corners of a cell.  Worked out from hashes the program of the ground took twenty seconds to translate.
// Everything below this block gets it.  What must agree with plants and with rasen.js (waerme, strang) stands above it and keeps the hashes.
export const rauschbild=scene=>{const N=256,z=Uint8Array.from({length:N*N},(_,i)=>hash(i,17)*256),o=new Uint8Array(N*N*4);for(let y=0;y<N;y++)for(let x=0;x<N;x++)for(let k=0;k<4;k++)o[(y*N+x)*4+k]=z[(y+(k>>1)&255)*N+(x+(k&1)&255)];return RawTexture.CreateRGBATexture(o,N,N,scene,false,false,Texture.NEAREST_SAMPLINGMODE)}
const RAUSCH=`uniform highp sampler2D tRausch;
float vnT(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);vec4 h=texelFetch(tRausch,ivec2(i)&255,0);vec2 m=mix(h.xz,h.yw,f.x);return mix(m.x,m.y,f.y);}
float vn3T(vec3 p){vec3 i=floor(p),f=p-i;f=f*f*(3.-2.*f);ivec2 a=ivec2(i.xy)+int(i.z)*ivec2(37,113);vec4 h=mix(texelFetch(tRausch,a&255,0),texelFetch(tRausch,(a+ivec2(37,113))&255,0),f.z);vec2 m=mix(h.xz,h.yw,f.x);return mix(m.x,m.y,f.y);}
float fbm2T(vec2 p){return vnT(p)*.55+vnT(p*2.13+7.1)*.29+vnT(p*4.31+3.7)*.16;}
float fbm3T(vec3 p){return vn3T(p)*.55+vn3T(p*2.13+7.1)*.29+vn3T(p*4.31+3.7)*.16;}
#define vn vnT
#define vn3 vn3T
#define fbm2 fbm2T
#define fbm3 fbm3T
`
// The colours of the planet: skins of oxide on iron, like tempered steel, from straw (cold) over bronze and purple to steel blue (hot).
export const ANLASS=`
vec3 anlass(float h){h=clamp(h,0.,1.);const vec3 F[7]=vec3[7](vec3(.80,.53,.25),vec3(.63,.31,.085),vec3(.40,.115,.065),vec3(.235,.050,.165),vec3(.095,.070,.330),vec3(.080,.170,.430),vec3(.36,.42,.62));
  float x=h*6.;int i=int(min(x,5.));float f=x-float(i);return mix(F[i],F[i+1],f*f*(3.-2.*f));}
float waerme(vec3 p){float r=length(p);vec3 d=p/r;return 1.02-.95*abs(d.y)+.56*smoothstep(.36,.22,distance(d,vec3(.3358,.6428,.6885)))-.34*smoothstep(.46,.26,distance(d,vec3(0.,.3090,.9511)))-.38*smoothstep(.40,.26,distance(d,vec3(.913,.4067,-.0319)))-.50*smoothstep(.40,.26,distance(d,vec3(-.659,.1736,-.7319)))-max(r-1304.,0.)*.0024+.36*(vn3(p*.0042)-.5)+.05*(vn3(p*.05+7.)-.5);}`
// Everything that stands long enough in the field gets two sides: towards north it rusts to copper, towards south it turns violet.  So any stone and any leaf shows the way
const POLTON=`
vec3 polton(vec3 N,vec3 P){const vec3 K=vec3(${[MAG.x,MAG.y,MAG.z].map(x=>x.toFixed(6)).join(',')});vec3 U=normalize(P),Q=K-U*dot(K,U);return mix(vec3(.72,.70,1.26),vec3(1.38,.93,.60),smoothstep(-.55,.55,dot(N,Q/max(length(Q),.05))));}
vec3 zugewandt(vec3 N,vec3 V){return dot(N,V)<0.?-N:N;}`
// The pulse of the field: a wave that runs from the magnetic north pole to the south pole.  P = [angle of the front from the north pole, strength]
export const WETTER=`
// The weather.  Whatever the wind touches asks here, so grass, forest, sea, rivers and falls feel the same gust, and it never comes back the same: spells of calm and of wind that last a minute or so,
// in them fronts of unequal size that travel at some seven metres a second, and a direction that veers.  x = strength, about .1 in a lull and 1.3 in a squall, y = how far it has turned, -1 to 1
const vec3 WEHT=vec3(.6247,.2519,.7391),QUER=vec3(-.7639,.0000,.6457);
float wh(vec2 p){uvec2 q=uvec2(ivec2(p))*uvec2(1597334673u,3812015801u);uint n=(q.x^q.y)*1597334673u;n^=n>>15;return float(n)*(1./4294967295.);}
float wr(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(wh(i),wh(i+vec2(1,0)),f.x),mix(wh(i+vec2(0,1)),wh(i+vec2(1,1)),f.x),f.y);}
vec2 wetter(vec3 o,float t){float h=dot(o,WEHT),q=dot(o,QUER),lage=smoothstep(.22,.78,wr(vec2(t*.021-h*.0021,q*.0017+11.))),b=wr(vec2(h*.024-t*.165,q*.016+t*.013))*.60+wr(vec2(h*.057-t*.36+5.,q*.041-t*.031))*.40;
  return vec2(.09+.12*lage+(.22+lage)*smoothstep(.36,.82,b),2.*wr(vec2(t*.047-h*.004,q*.006+31.))-1.);}
// Everybody's own clock: it hurries and dawdles, so nothing that turns or swings keeps a beat.  e = a number of its own
float eig(float t,float e){return t+4.*wr(vec2(t*.083,e*41.));}
// The clock of a stretch of land, for lights that wander over it
float eigo(float t,vec3 p){return t+5.*wr(vec2(t*.07,dot(p,vec3(.013,.017,-.011))));}
// Breakers: when the next one comes, how high it stands, how far it runs up.  The sand asks too, for it is wet as far as the last one came.
float wphase(vec3 p,float t){return t*1.25+4.2*wr(vec2(t*.10,dot(p,QUER)*.006))+1.9*sin(dot(p,vec3(.047,.039,.055)))+.8*sin(dot(p,vec3(-.13,.11,.09)));}
float wog(vec3 p,float n){float h=wr(vec2(dot(p,vec3(.044,-.020,.036))+n*17.3,dot(p,vec3(-.018,.052,.027))+n*7.7)),s=wr(vec2(n*.29,dot(p,QUER)*.004+19.));return min((.24+2.3*h*h)*(.42+1.35*s),2.5);}
// how far the last one runs up the sand: fast up, slowly back
float auflauf(vec3 p,float t){float q=wphase(p,t)/6.2831853-.25,f=fract(q);float n=floor(q)+1.,l=wr(vec2(dot(p,WEHT)*.23+n*5.3,dot(p,QUER)*.23-n*3.1));return(.05+.21*wog(p,n))*(.40+1.15*l)*smoothstep(0.,.24,f)*smoothstep(1.,.28,f)-.06;}
`
const PULS=`
const vec3 MAGN=vec3(${[MAG.x,MAG.y,MAG.z].map(x=>x.toFixed(6)).join(',')}),MQX=normalize(cross(MAGN,vec3(0.,1.,0.))),MQY=cross(MAGN,MQX);
// A step closes a circuit: light runs out from the foot, fast along the lines of the field and slowly across them
float stromschritt(vec3 p,float t,vec4 F){float a=t-F.w;if(a<0.||a>2.6)return 0.;vec3 z=p-F.xyz,U=normalize(p),q=normalize(cross(MAGN,U)),l=cross(U,q);float s=length(vec3(dot(z,l)*.42,dot(z,q)*1.25,dot(z,U)*.8)),f=4.1*pow(a,.60),d=s-f;return (exp(-d*d*(d>0.?90.:14.))+.30*step(d,0.)*exp(d*1.1))*exp(-a*1.35)*smoothstep(0.,.08,a);}
float pulsen(vec3 U,vec4 P){if(P.y<=0.)return 0.;float q=(P.x-acos(clamp(dot(U,MAGN),-1.,1.)))*1304.;return P.y*(q<0.?exp(q/16.):exp(-q/210.)*cos(q*.050));}
// What the wave leaves behind: iron that was turned over is warm.  x = how bright it glows on its own, y = how far it has cooled
vec2 nachglut(vec3 U,vec4 P){if(P.y<=0.)return vec2(0.);float q=(P.x-acos(clamp(dot(U,MAGN),-1.,1.)))*1304.;return vec2(P.y*smoothstep(0.,55.,q)*exp(-q/850.),clamp(q/1500.,0.,1.));}
// Whole bodies are slower than their leaves, and every plant has one time of its own (a time per height would break a stem): drawn towards the wave first, thrown over by it, then they swing out
float kipp(vec3 U,vec4 P,float gross){if(P.y<=0.)return 0.;float q=(P.x-acos(clamp(dot(U,MAGN),-1.,1.)))*1304.,k=mix(.044,.019,gross);return P.y*(q<0.?-.45*exp(q/45.):exp(-q/mix(260.,430.,gross))*(1.45*cos(q*k-.9)-1.35*exp(-q*k)));}
// Before it comes nothing moves
float stille(vec3 U,vec4 P){return P.w*smoothstep(12.,-25.,(P.x-acos(clamp(dot(U,MAGN),-1.,1.)))*1304.);}
float pulslicht(vec3 U,vec4 P){if(P.y<=0.)return 0.;float q=(P.x-acos(clamp(dot(U,MAGN),-1.,1.)))*1304.;return P.y*(q<0.?exp(q/9.):exp(-q/75.));}
// Behind the front the land has been turned over: every leaf shows its other side, copper turns blue and steel turns gold.  It takes five minutes until the first ones turn back, one here, one there
float gewendet(vec3 U,vec4 P,float zu){float a=P.x-acos(clamp(dot(U,MAGN),-1.,1.));return a<=0.||a>30.?0.:smoothstep(0.,40.,a*1304.+zu*50.)*smoothstep(23.,15.,a+zu*8.);}
float wenden(float h,float w){return mix(h,clamp(.97-1.1*abs(h-.3),.08,1.),w);}
${WETTER}`
// Strands of life along the lines of the field, the same as strang() in rasen.js; n = strands around the whole planet at this latitude
const STRANG=`float strang(vec3 U){float m0=dot(U,MAGN),n=5120.*exp2(-floor(log2(1./sqrt(max(1.-m0*m0,1e-4)))+.5));return atan(dot(U,MQY),dot(U,MQX))/6.2831853*n+2.6*vn3(U*15.6)+.5*vn3(U*143.);}
`
// Light that waves throw on everything under water.  The ridges of the sea run along the field, so the light lies on the ground in long braided strands that point to the poles.
export const CAUSTIC=`
float kaustik(vec3 p,vec3 u,float t){const vec3 M=vec3(${[MAG.x,MAG.y,MAG.z].map(x=>x.toFixed(6)).join(',')});float m=dot(u,M);vec3 q=normalize(u-M*m)*760.+M*asin(clamp(m,-1.,1.))*92.;float a=vn3(q+vec3(t*.21,t*.13,0.)),b=vn3(q*1.7-vec3(0.,t*.27,t*.17));return pow(1.-abs(a-b)*1.9,7.);}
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
    for(const[k,v]of Object.entries(this.u))if(k!=='wTakt')ubo.updateFloat4(k,...v)   // the beat comes from the swarm, below
    for(const[k,t]of Object.entries(this.t))ubo.setTexture(k,t)
  }
  hardBindForSubMesh(ubo,_s,_e,teil){ubo.updateFloat4('wTakt',...(teil.getMesh().takt??this.u.wTakt))}   // every swarm has its own beat
  getCustomCode(type){return type==='vertex'?this.code.vertex??null:this.code.fragment??null}
}

// name, picture, metres per tile, colour, roughness
export const BODEN=[['wiese','leafy_grass',2.6,'#66605a',.82],['waldboden','forest_ground_04',3.4,'#4a4048',.90],['moos','brown_mud_leaves_01',3.2,'#544a52',.85],['erde','gravelly_sand',2.8,'#4c3f40',.90],
  ['wsand','coast_sand_rocks_02',3.6,'#4b3c4a',.60],['strand','coast_sand_rocks_02',3.4,'#4a434c',.70],['geroell','rocky_gravel',3.0,'#544f57',.85],['kiesel','dry_river_pebbles',2.4,'#5c5358',.70],
  ['schnee','snow_02',4.5,'#ece3cc',.62],['eis','snow_02',7.0,'#cdb98a',.16],['lava','rocky_gravel',4.2,'#29262b',.80],['sinter','mossy_rock',3.6,'#c9b7b4',.55],
  ['moor','brown_mud_leaves_01',3.0,'#322d3a',.45],['alm','forest_ground_04',3.4,'#5c5560',.88],['riff','mossy_rock',2.8,'#8a6a6c',.80],['schlick','gravelly_sand',3.2,'#4a444c',.85]]
export const BILDER=[...new Set(BODEN.map(b=>b[1])),'cliff_side']
const v3=c=>`vec3(${c.map(x=>x.toFixed(4)).join(',')})`
const table=BODEN.map(([,pic,size,c,r])=>`vec4(${hex(c).map(x=>x.toFixed(4)).join(',')},${size.toFixed(2)})`).join(',')
const extra=BODEN.map(([,pic,,,r])=>`vec2(${BILDER.indexOf(pic)}.,${r.toFixed(2)})`).join(',')

// Against the low sun a mirror may shine, but it may not wash out: strong reflections are rolled off, weak ones stay as they are
const GLANZ='{float gl=max(finalRadianceScaled.r,max(finalRadianceScaled.g,finalRadianceScaled.b));finalRadianceScaled/=1.+.55*max(gl-.35,0.);float gs=max(finalSpecularScaled.r,max(finalSpecularScaled.g,finalSpecularScaled.b));finalSpecularScaled/=1.+.60*max(gs-.25,0.);}'
export const GROUND={vertex:{
  CUSTOM_VERTEX_DEFINITIONS:'attribute vec4 w0,w1,w2,w3,stein;attribute vec2 karte;varying vec4 vW0,vW1,vW2,vW3,vStein;varying vec2 vKarte;',
  CUSTOM_VERTEX_MAIN_END:'vW0=w0;vW1=w1;vW2=w2;vW3=w3;vStein=stein;vKarte=karte;'
},fragment:{
  CUSTOM_FRAGMENT_DEFINITIONS:`${POLTON}uniform highp sampler2DArray tFarbe,tNormal;uniform highp sampler2D tSpur;varying vec4 vW0,vW1,vW2,vW3,vStein;varying vec2 vKarte;${NOISE}
float funke(vec2 p,float w){vec2 i=floor(p);float h=h21(i),r=max(.13,w*.6);return step(.78,h)*smoothstep(r,r*.3,length(p-i-.3-.4*vec2(fract(h*71.),fract(h*913.))))*min(1.,.04/(r*r));}   // single bright grains
${CAUSTIC}${ANLASS}
${PULS}${STRANG}${RAUSCH}
const float LEBT[16]=float[16](.80,.45,.85,.10,0.,0.,0.,0.,0.,0.,0.,0.,.45,.80,0.,0.);
const vec4 TON[16]=vec4[16](${table});const vec2 ART[16]=vec2[16](${extra});const float FELS=${BILDER.length-1}.;
vec3 gN,gGlut,gFern=vec3(0.);float gRough,gFuss=1.;
struct Lay{vec3 c;float h;vec2 n;};
float grau(vec3 c){return dot(c,vec3(.3,.6,.1));}
// broken rock seen from three sides: xyz = its relief, w = its brightness; a, b = how far the next pixel is
vec4 bruch(vec3 p,vec3 a,vec3 b,vec3 k,float s){vec4 o=vec4(0.);a*=s;b*=s;
  if(k.x>.02){vec3 u=vec3(p.zy*s,FELS);vec2 n=textureGrad(tNormal,u,a.zy,b.zy).xy*2.-1.;o+=vec4(0.,n.y,n.x,textureGrad(tFarbe,u,a.zy,b.zy).g)*k.x;}
  if(k.y>.02){vec3 u=vec3(p.xz*s,FELS);vec2 n=textureGrad(tNormal,u,a.xz,b.xz).xy*2.-1.;o+=vec4(n.x,0.,n.y,textureGrad(tFarbe,u,a.xz,b.xz).g)*k.y;}
  if(k.z>.02){vec3 u=vec3(p.xy*s,FELS);vec2 n=textureGrad(tNormal,u,a.xy,b.xy).xy*2.-1.;o+=vec4(n.x,n.y,0.,textureGrad(tFarbe,u,a.xy,b.xy).g)*k.z;}return o;}
// what lives on bare rock: skins of oxide that grow outwards in rings, one temper after the other.  rgb, a = cover
vec4 rosette(vec2 v,float gr){vec2 c=floor(v),f=v-c;vec4 o=vec4(0.);for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){vec2 g=vec2(float(i),float(j)),q=c+g;float z=h21(q+71.);if(z<.72)continue;
    vec2 d=g+.5+.6*(vec2(h21(q),h21(q+13.))-.5)-f;float r0=.12+.36*sq(fract(z*7.)),a=atan(d.y,d.x),r=length(d)*(1.+.13*sin(a*3.+z*40.)+.08*sin(a*7.+z*90.))/r0;if(r>1.)continue;
    float w=smoothstep(1.,.95,r);if(w>o.a)o=vec4(anlass(clamp(fract(z*3.)*.35+.65*r,0.,1.))*(.30+.62*smoothstep(.25,.6,abs(fract(r*5.5+.3*gr)*2.-1.)))*smoothstep(.10,.34,r+.1*gr)*mix(.15,1.,smoothstep(1.,.80,r)),w);}return o;}
// iron that lies in folded sheets, like the steel of an old blade: a = height in layers.  x = tone of the sheet, y = 0 in the seams, z = 1 where the sheet stands out, w = the shadow of the one above
vec4 lagen(vec3 p,float a,float w,float s){a+=.36*sin(a*1.9)+.24*sin(a*.73+2.);float li=floor(a),lf=a-li,o=h21(vec2(li,3.)),v0=vn3(p*s+li*5.3),v1=vn3(p*s+(li+1.)*5.3),z=smoothstep(.40,.40+.05,v0+.10*(lf-.5)),zo=smoothstep(.40,.45,v1);
  float fu=step(.5,lf);return vec4(o,mix(1.,smoothstep(0.,.05+min(w,.5)*1.5,min(lf,1.-lf)),smoothstep(.36,.66,vn3(p*s*.55+(li+fu)*3.7))),z,zo*(1.-z)*smoothstep(.35,1.,lf));}
// plates of ice: P in plates.  id = the plate, i2 = its neighbour, ri = the way there, ra = metres to the seam
void scholle(vec2 P,out vec2 id,out vec2 i2,out vec2 ri,out float ra){vec2 c=floor(P),f=P-c,r1=vec2(9.),r2=vec2(9.);float a=99.,b=99.;id=c;i2=c;for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){vec2 g=vec2(float(i),float(j)),z=g+.5+.92*(vec2(h21(c+g),h21(c+g+23.))-.5)-f;float d=dot(z,z);if(d<a){b=a;r2=r1;i2=id;a=d;r1=z;id=c+g;}else if(d<b){b=d;r2=z;i2=c+g;}}
  vec2 n=normalize(r2-r1),m=n/vec2(3.,6.4);float l=length(m);ra=dot(.5*(r1+r2),n)/l;ri=m/l;}
float stand(vec2 id,float t,float pw){float h=h21(id+7.);return smoothstep(-.012,.012,vn(id*.37+3.)*.55+vn(id*vec2(.045,.09)+7.)*.45+.42*(h-.5)+.05*sin(t*.13+h*40.)+.45*pw-.535);}
// floor of the crystal land: every crystal of this metal grows in square steps round a centre and is hollow in the middle.  x = how deep, y = which step (with its fraction), zw = number of the crystal
vec4 trichter(vec2 q){vec2 z=q/14.,id=floor(z),f0=z-id;if(h21(id+3.)>.45){z*=2.;id=floor(z)+57.;f0=fract(z);if(h21(id+9.)>.62){z*=2.;id=floor(z)+131.;f0=fract(z);}}
  vec2 c0=vec2(.5)+.22*(vec2(h21(id),h21(id+17.))-.5),d0=abs(f0-c0)/mix(1.-c0,c0,step(f0,c0));float n=5.+floor(h21(id+5.)*3.),r=max(d0.x,d0.y)*n;return vec4((n-1.-min(floor(r),n-1.))*.105*step(.30,h21(id+41.)),r,id);}
// skins of oxide that lie on each other like leaves of slate: x = number of the sheet, y = metres to its own rim, z = metres to the foot of the next one up; g = the way up
vec3 haut(vec2 P,out vec2 g){vec3 h=vec3(0.);for(int i=0;i<3;i++){vec2 p=P+(i==1?vec2(.07,0.):i==2?vec2(0.,.07):vec2(0.));h[i]=11.*(vn(p*.15)*.52+vn(p*.43+3.)*.31+vn(p*1.21+8.)*.13+vn(p*4.1+5.)*.04);}g=(h.yz-h.x)/.07;float l=max(length(g),.05),f=fract(h.x);g/=l;return vec3(floor(h.x),f/l,(1.-f)/l);}
Lay lay(float s,float size,vec3 tint,vec2 q,vec2 dx,vec2 dy,float nah,float keep){
  if(nah<.005){Lay o;o.c=tint;o.n=vec2(0.);o.h=1.;return o;}   // that far away nothing of the picture is left
  vec2 uv=q/size;vec3 a=pow(textureLod(tFarbe,vec3(uv,s),11.).rgb,vec3(2.2));float la=grau(a);
  vec3 x=pow(textureGrad(tFarbe,vec3(uv,s),dx/size,dy/size).rgb,vec3(2.2)),y=pow(textureGrad(tFarbe,vec3(uv.yx*.31+.37,s),dy.yx*.31/size,dx.yx*.31/size).rgb,vec3(2.2));
  vec3 r=mix(vec3(1.),mix(vec3(grau(x)/la),x/a,keep),.94);r=mix(vec3(1.),r,nah);
  Lay o;o.h=grau(x)/la;o.c=tint*r*mix(1.,mix(1.,grau(y)/la,nah),.45);o.n=textureGrad(tNormal,vec3(uv,s),dx/size,dy/size).xy*2.-1.;return o;}`,
  CUSTOM_FRAGMENT_UPDATE_ALBEDO:`
  {vec3 p=vPositionW;float rad=length(p),alt=rad-gBasis.x;vec3 U=p/rad,N=normalize(vNormalW);float WA=waerme(p);
  float dist=distance(p,vEyePosition.xyz),nah=1.-smoothstep(70.,320.,dist);
  vec2 q=vKarte,dx=dFdx(q),dy=dFdy(q);vec3 px=dFdx(p),py=dFdy(p);
  // The size of a pixel is worked out here, once.  Asked for inside an if, Direct3D could not skip that branch: every pixel would pay for the ice, the reef and the throat, and the program takes half a minute to translate.
  float pw0=length(abs(px)+abs(py)),pal=abs(dot(px,U))+abs(dot(py,U)),xs=strang(U),fxs=fwidth(xs);
  // along the field: metres eastwards (from one meridian to the next they narrow, so their number halves in steps, as in strang) and northwards
  float m9=dot(MAGN,U),q9=sqrt(max(1.-m9*m9,1e-4)),n9l=exp2(-floor(log2(1./q9)+.5)),lx=atan(dot(U,MQY),dot(U,MQX))*gBasis.x*n9l,vx=asin(clamp(m9,-1.,1.))*gBasis.x;vec3 e1=normalize(cross(MAGN,U)),e2=cross(U,e1);
  vec3 T=px*dy.y-py*dx.y+1e-9;T=normalize(T-U*dot(T,U));vec3 B=cross(U,T);   // level: with the slope of each triangle in it the ground would be faceted
  if(dot(px*dy.x-py*dx.x,B)>0.)B=-B;
  float W[16]=float[16](vW0.x,vW0.y,vW0.z,vW0.w,vW1.x,vW1.y,vW1.z,vW1.w,vW2.x,vW2.y,vW2.z,vW2.w,vW3.x,vW3.y,vW3.z,vW3.w);
  int i0=0,i1=1,i2=2;float a0=-1.,a1=-1.,a2=-1.,a3=0.;
  for(int i=0;i<16;i++){float v=W[i];if(v>a0){a3=a2;a2=a1;i2=i1;a1=a0;i1=i0;a0=v;i0=i;}else if(v>a1){a3=a2;a2=a1;i2=i1;a1=v;i1=i;}else if(v>a2){a3=a2;a2=v;i2=i;}else if(v>a3)a3=v;}
  float big=fbm2(q*.035),mid=fbm2(q*.21+9.);{vec3 wu=abs(U);float wm=max(wu.x,max(wu.y,wu.z)),wk=smoothstep(.050,.010,1.-(wu.x+wu.y+wu.z-wm-min(wu.x,min(wu.y,wu.z)))/wm);if(wk>0.){big=mix(big,fbm3(p*.035),wk);mid=mix(mid,fbm3(p*.21+9.),wk);}}   // the map is six squares: along their edges the noise is taken from space, or every layer of a wall would break there
  {float hs=smoothstep(.45,.95,length(N-U*dot(N,U))/max(dot(N,U),.05));if(hs>.01)mid=mix(mid,.68*vn3(p*.21+9.)+.32*vn3(p*.55+4.),hs);}   // on a slope the map is stretched
  WA=wenden(WA,gewendet(U,gPuls,mid-.5));
  float steil=length(N-U*dot(N,U))/max(dot(N,U),.05),wr=smoothstep(mix(.58,.20,W[11]),mix(.76,.42,W[11]),steil+(.35*(mid-.5)+.16*(vn(q*1.9)-.5))*(1.-W[11]))*(1.-.5*W[8]*(1.-smoothstep(.75,1.25,steil)))*(1.-.92*W[4]*(1.-smoothstep(1.2,1.9,steil)));
  vec3 wt0=anlass(WA+.06*(mid-.5)),bunt=mix(vec3(grau(wt0))*vec3(1.02,.96,1.06),wt0,.46)*mix(.24,.40,smoothstep(.12,.55,WA)),treppe=mix(vec3(.060,.050,.075)*(.6+.8*mid),anlass(abs(fract(alt*.083+.766+.05*big)*2.-1.)*.95)*(.55+.35*mid),smoothstep(.6,1.6,abs(alt-13.7)));   // terraces of bismuth: one colour for every ledge
  vec3 tritt=treppe;float wand=0.;
  if(W[11]>.02){vec3 sr=normalize(p-vEyePosition.xyz);float ab=max(-dot(sr,U),.10),tz=0.,nk0=(1.-smoothstep(22.,60.,dist))*(1.-wr)*smoothstep(.45,.75,W[11])*smoothstep(.17,.36,ab);vec2 id,sw;vec4 st0=trichter(q);
    if(nk0>.01){vec2 dq=vec2(dot(sr,T),dot(sr,B))/ab,q0=q;float lo=0.,hi=0.;bool da=false;for(int i=1;i<=14;i++){hi=float(i)*.055;if(trichter(q0+dq*hi).x*nk0<=hi){da=true;break;}lo=hi;}
      if(da)for(int i=0;i<4;i++){float mi=.5*(lo+hi);if(trichter(q0+dq*mi).x*nk0<=mi)hi=mi;else lo=mi;}
      vec4 st1=trichter(q0+dq*lo);st0=trichter(q0+dq*hi);wand=smoothstep(.02,.05,st1.x*nk0-hi);q=q0+dq*hi;wand*=step(.01,hi);q+=wand*hi*vec2(1.1,.7);}
    float ring=st0.y,k0=floor(ring);id=st0.zw;float nah0=1.-smoothstep(45.,140.,dist);   // the face of a ledge grew in square steps round many centres, like every crystal of this metal
    float fr=fract(ring),stufe=mix(1.,mix(1.,.42,smoothstep(.62,1.,fr))*(1.+.75*smoothstep(.11,.03,fr)*step(.5,k0)),nah0);
    tritt=mix(treppe,anlass(abs(fract(alt*.083+.766+.05*big+.026*k0+.030*k0+.20*h21(id+21.)*(1.-smoothstep(.6,1.6,abs(alt-13.7))))*2.-1.)*.95)*(.30+.42*mid),.80*nah0*mix(.75,1.,smoothstep(.6,1.6,abs(alt-13.7))))*stufe*mix(1.,.34,wand)*mix(.72,1.,nah0);
    float schutt=smoothstep(.60,.72,fbm2(q*.13+3.)+.30*(mid-.5)+.10*(vn(q*2.3)-.5));tritt=mix(tritt,vec3(.075,.062,.090)*(.45+1.1*vn(q*3.1)),schutt*.9);}
  float fuss9=1.;bool frei=wr<.999;   // under a wall nothing of the ground is to be seen
  Lay A;A.c=vec3(0.);A.n=vec2(0.);A.h=1.;if(frei)A=lay(ART[i0].x,TON[i0].w,i0==11?tritt:mix(TON[i0].rgb,bunt,LEBT[i0]),q,dx,dy,nah,i0==4?.05:.5);Lay C=A,D=A;
  if(frei&&a1>.05)C=lay(ART[i1].x,TON[i1].w,i1==11?tritt:mix(TON[i1].rgb,bunt,LEBT[i1]),q,dx,dy,nah,.5);
  if(frei&&a2>.05)D=lay(ART[i2].x,TON[i2].w,i2==11?tritt:mix(TON[i2].rgb,bunt,LEBT[i2]),q,dx,dy,nah,.5);
  vec3 h=vec3(a0,a1,a2)+.55*(vec3(A.h,C.h,D.h)-1.)*smoothstep(vec3(0.),vec3(.25),vec3(a0,a1,a2));h*=step(.05,vec3(a0,a1,a2));
  float m=max(h.x,max(h.y,h.z))-.22;h=max(h-m,0.)*smoothstep(vec3(-.001,0.,0.),vec3(.10),vec3(a0,a1,a2)-max(a3,0.));h/=h.x+h.y+h.z+1e-5;   // the weakest fades out before a fourth one takes its place, or the change would be a straight edge
  surfaceAlbedo=A.c*h.x+C.c*h.y+D.c*h.z;gRough=ART[i0].y*h.x+ART[i1].y*h.y+ART[i2].y*h.z;
  vec2 g=A.n*h.x+C.n*h.y+D.n*h.z;float hoch=A.h*h.x+C.h*h.y+D.h*h.z,fels=0.;vec3 eisl=vec3(0.);vec3 fn=vec3(0.);
  if(wr>.02){                                                 // rock on steep ground, projected from the side
    // iron walls: flutes run down the slope, the high tips are tempered like a blade
    vec3 E0=normalize(cross(vec3(.36,.8,-.48),U)),fl=vec3(dot(N,E0),dot(N,cross(U,E0)),0.);fl/=max(length(fl),.05);float rille=fbm3(vec3(fl.xy*2.6,alt*.030+.6*big));
    float nr=1.-smoothstep(12.,52.,dist),korn=vn3(p*.83),fk=nr>.0?vn3(p*3.7):.5,hr=.62*rille+.26*korn+.07*fk*nr;
    vec3 cr=vStein.rgb*(.30+1.5*hr)*mix(vec3(1.),vec3(1.22,.92,.78),smoothstep(.55,.75,vn3(p*vec3(.21))));float pol=smoothstep(.945,.965,abs(dot(U,MAGN))),spitz=smoothstep(28.,115.,alt+18.*(big-.5))*(1.-.9*smoothstep(.05,.4,W[10])*(1.-pol));
    float zeile=abs(fract(alt*1.7)*2.-1.);if(W[11]>.02){float qw=abs(dot(N,T))>abs(dot(N,B))?q.y:q.x;vec4 k1=trichter(vec2(qw+2.*alt,alt-qw*.03)*3.3);float f1=1.-smoothstep(.06,.26,pw0),r1=fract(k1.y),k0=floor(k1.y),z1=h21(k1.zw+3.);   // the wall grew as the floor did: square on square round many centres
      cr=mix(cr,anlass(abs(fract(alt*.083+.766+.05*big+(.034*k0+.22*(z1-.5))*f1)*2.-1.)*.95)*(.46+.12*z1)*mix(1.,mix(1.,.40,smoothstep(.60,1.,r1))*(1.+.7*smoothstep(.12,.03,r1)*step(.5,k0)),f1),W[11]);}hr=mix(hr,.5*smoothstep(.05,.4,zeile)+.1*korn,W[11]*nr);
    cr=mix(cr,anlass(.98-.85*spitz+.35*(rille-.5))*(.30+.55*rille),.62*spitz);
    float glr=acos(clamp(dot(U,vec3(0.77473,-0.52992,0.34493)),-1.,1.))*1304.,ring=1.-smoothstep(260.,370.,glr);if(ring>.01)cr=mix(cr,anlass((glr-55.)/265.+.30*(rille-.5)+.22*(big-.5))*(.34+.85*rille),.60*ring)*mix(1.,.62,ring);   // the heat of the crater has tinted its mountain in rings, like steel around a weld
    float ew=smoothstep(.05,.4,W[8]+W[9]),fa=mix(mix(1.,.16,W[11]),.10,ew),nL=(1.-smoothstep(22.,66.,dist))*(1.-.93*W[11]),w0=nL>.01?alt+fa*(9.*vn3(p*.043+2.)+2.6*vn3(p*.21)+.9*vn3(p*.71+4.)):alt,w1=w0+fa*.22*fk,n2=1.-smoothstep(5.,18.,dist);vec4 P=vec4(.5,1.,1.,0.),Q=P;   // the layers of a wall, for ice and for rock alike
    if(nL>.01){P=lagen(p,w0*1.35,(pal+.25*fa*pw0)*1.35,.42);if(n2>.01)Q=lagen(p+7.,w1*6.7,(pal+.60*fa*pw0)*6.7,1.15);}
    if(ew>.01){float px=dist*.0011,la=abs(fract(alt*.62+1.7*big+.30*korn)*2.-1.),lb=abs(fract(alt*2.9+4.*big+.5*korn)*2.-1.);   // walls of blue ice: years of dust, planes of fracture and the iron that was caught in them
      vec3 ein=refract(normalize(p-vEyePosition.xyz),N,.77),eis=mix(vec3(.018,.070,.115),vec3(.065,.260,.330),smoothstep(.30,.72,.55*vn3(p*.19+3.)+.45*korn));eis*=mix(.50,1.,smoothstep(.05,.09+px,la+.10*(korn-.5)))*mix(.82,1.,smoothstep(.06,.12+4.*px,lb));{float mu=vn3(p*.62+4.)*6.+vn3(p*2.1+9.)*1.7+vn3(p*7.)*.25,me=fract(mu),mz=h21(vec2(floor(mu),3.)),mn=1.-smoothstep(18.,70.,dist);eis*=mix(1.,(.84+.26*me)*(.92+.16*mz),mn);eis+=vec3(.30,.50,.56)*smoothstep(.014+px*3.,.0,me)*step(.62,mz)*smoothstep(.45,.65,vn3(p*.9+2.))*mn*.30;}float n6=1.-smoothstep(9.,42.,dist),nt=mix(.35,1.,n6);   // one looks into it: cracks, bubbles and iron hang at three depths behind the skin
      for(int i=0;i<3;i++){float ti=.05+.62*float(i)*(1.+.35*float(i)),ab=exp(-ti*.62);vec3 z=p+ein*ti,di=i==0?vec3(.80,.36,.48):i==1?vec3(-.42,.81,.41):i==2?vec3(.21,-.52,.83):vec3(.58,-.77,-.27);
        float s=dot(z,di)*(.20+.05*float(i))+.15*vn3(z*.33+float(i)*7.)+.05*vn3(z*1.4+float(i)*3.),fs=fract(s)-.5,da=smoothstep(.30,.45,h21(vec2(floor(s),float(i)*3.))),fe=smoothstep(.35,.70,vn3(z*.55+float(i)*11.)),br=.0018+px*.9;   // a crack is a sheet: sharp on one side, a veil on the other, and it ends somewhere
        eis+=vec3(.30,.52,.60)*ab*da*fe*((1.-smoothstep(br*.5,br*2.2,abs(fs)))*.55+step(0.,fs)*exp(-fs*34.)*.13*(.4+1.2*vn3(z*vec3(5.1))));
        if(n6>.01){vec3 bz=z*(4.2-.6*float(i)),bi=floor(bz),bo=vec3(h21(bi.xy+bi.z*17.),h21(bi.yz+bi.x*13.),h21(bi.zx+bi.y*11.));float rb=length(bz-bi-.25-.5*bo),bg=.05+.17*bo.x*bo.x;eis+=vec3(.42,.62,.70)*ab*smoothstep(bg,bg*.75,rb)*smoothstep(bg*.2,bg*.85,rb)*step(.60,bo.y)*smoothstep(.48,.60,vn3(z*.8+5.))*n6;}
}
      float nw=1.-smoothstep(20.,62.,dist);if(nw>.01){   // it broke along the years: every layer stands out a little, with a pale lip above and its own depth of blue
        vec3 cp=p*vec3(.62)+U*alt*.22+.35*vec3(vn3(p*2.1),vn3(p*2.1+9.),vn3(p*2.1+19.)),ci=floor(cp-.5),kn=vec3(0.);float a9=9.,b9=9.;for(int n=0;n<8;n++){vec3 c=ci+vec3(float(n&1),float((n>>1)&1),float(n>>2)),ho=vec3(h21(c.xy+c.z*17.),h21(c.yz+c.x*13.),h21(c.zx+c.y*11.)),r=cp-c-.5-.6*(ho-.5);float d=dot(r,r);if(d<a9){b9=a9;a9=d;kn=ho-.5;}else if(d<b9)b9=d;}   // shells of fracture, each one tilted its own way
        float kante=smoothstep(.0,.006+pw0*.9,sqrt(b9)-sqrt(a9)),steil9=1.-smoothstep(.70,.86,dot(N,U));eis*=mix(1.,mix(.50,1.55,P.x)*mix(.24,1.,P.y)*mix(1.,mix(.72,1.30,Q.x)*mix(.45,1.,Q.y),n2)*(.66+.68*(kn.x+.5)),nw);
        eis+=vec3(.05,.09,.10)*(1.-kante)*nw*steil9*n2*smoothstep(.45,.62,vn3(p*1.7+3.));fn+=(kn*.95+U*((P.x-.5)*.7+(Q.x-.5)*.5*n2))*nw*steil9;}
      float rf=smoothstep(.84,.88,dot(N,U)+.07*(vn3(p*.7)-.5)+.022*(vn3(p*6.1)-.5));eis+=vec3(.03,.13,.14)*smoothstep(.62,.86,dot(N,U)+.12*(korn-.5))*(1.-rf)*(.6+.8*fk);eis=mix(eis,vec3(.46,.50,.58)*(.55+.55*fk),rf*.90);cr=mix(cr,eis,ew);eisl=eis*ew;}
    float steh0=1.,nw=(1.-smoothstep(22.,66.,dist))*(1.-ew)*(1.-.93*W[11]);if(nw>.01){float bi=W[11];   // within reach a wall shows how it was folded, sheet upon sheet, and every sheet has kept the colour of its own heat
      float lu=grau(cr),ton=mix(P.x,mix(P.x,Q.x,.55),n2),steht=mix(P.z,P.z*.45+Q.z*.55,n2),n3=1.-smoothstep(2.5,11.,dist),st=vn(vec2(dot(p,MQX)*1.7+dot(p,MQY)*1.3,alt*38.))*n2;
      vec3 gl=mix(cr,mix(anlass(clamp(WA+.34*(ton-.5),0.,1.))*(lu*1.9+.015),anlass(abs(fract(alt*.083+.766+.05*big+.20*(ton-.5))*2.-1.)*.95)*.42,step(.3,bi)),mix(.62,.90,bi));
      steh0=smoothstep(.5,.9,steht);if(n3>.01){vec4 R=lagen(p+3.,w1*31.+1.2*fk,(pal+.60*fa*pw0)*31.+2.5*pw0,3.1);st=mix(st,R.x*.7+.3*st,n3);fn+=U*((R.x-.5)*.9-(1.-R.y)*.8)*n3+(T*(vn3(p*13.)-.5)+B*(vn3(p*13.+5.)-.5))*1.1*n3;steht=mix(steht,steht*(.55+.45*R.z),n3);gl*=mix(1.,.45,(1.-R.y)*n3)*mix(1.,.72+.56*vn3(p*21.),n3);}
      cr=mix(cr,1.38*mix(cr*.52+.010,gl*(.62+.75*ton)*(.80+.40*st),steht)*mix(.16,1.,P.y)*mix(1.,mix(.30,1.,Q.y),n2)*(1.-.65*max(P.w,Q.w*n2)),nw);fn+=(U*((ton-.5)*.9+(steht-.5)*.5)+T*(vn3(p*2.3+ton*9.)-.5)*1.2+B*(vn3(p*2.3+ton*9.+40.)-.5)*1.2)*nw;hr+=(steht-.5)*.35*nw;}
    vec3 k=pow(abs(N),vec3(4.));k=max(k/(k.x+k.y+k.z)-.10,0.);k/=k.x+k.y+k.z;float glatt=1.-W[11],ro=0.;
    if(nr>.04){vec4 b=bruch(p,px,py,k,.23);float c=b.w;   // broken iron up close, no satin
      cr*=mix(1.,.36+2.4*c,nr*(1.-.6*W[11])*(1.-.75*ew));hr+=(c-.27)*.5*nr*glatt;fn+=b.xyz*1.25*nr*glatt*(1.-.95*ew);spitz*=1.-.6*nr;
      float n3=1.-smoothstep(3.,11.,dist);if(n3>.01){vec4 e=bruch(p.zxy,px.zxy,py.zxy,k.zxy,.83);cr*=mix(1.,.55+1.7*e.w,n3*glatt*(1.-.8*ew));fn+=e.yzx*.75*n3*glatt*(1.-.8*ew);}
      float n4=(1.-smoothstep(12.,24.,dist))*glatt*(1.-ew);if(n4>.01){vec4 l=rosette((k.x>k.y&&k.x>k.z?p.zy:k.y>k.z?p.xz:p.xy)*1.35,(c-.27)*4.);l.a*=n4*smoothstep(.50,.56,big+.35*(mid-.5));l.a*=steh0;cr=mix(cr,l.rgb*(.25+1.4*c)*.8,l.a*.95);ro=l.a*.7;}}
    float mr=1.-smoothstep(160.,460.,dist);if(mr>.01){vec4 b=bruch(p,px,py,k,.043);float c=b.w;fn+=b.xyz*1.5*mr*(1.-W[11])*(1.-.93*ew);   // the same break again, five times as large: it carries from afar
      float ri=alt*.27+.95*sin(alt*.21+2.*big)+.8*sin(alt*.067+1.)+1.3*(big-.5)+.35*mid,rx=fract(ri)*2.-1.,rf=abs(rx),ton=h21(vec2(floor(ri+.5),7.)),re=mix(1.,smoothstep(.0,.05+.22*ton,rf),smoothstep(.40,.62,vn3(p*.045+floor(ri+.5)*3.7))),rippe=vn3((p-U*alt*.93)*.085)*.65+vn3((p-U*alt*.90)*.23+7.)*.35;cr*=mix(1.,.38+1.24*smoothstep(.28,.70,rippe),mr*(1.-W[11])*(1.-ew));hr+=(rippe-.5)*.5*mr*(1.-W[11]);cr*=mix(1.,(.40+2.2*c)*mix(.45,1.,re)*(.50+1.05*ton),mr*(1.-W[11])*(1.-.7*ew));cr=mix(cr,anlass(clamp(.06+.92*smoothstep(8.,125.,alt+26.*(ton-.5)+20.*(big-.5)),0.,1.))*(.20+.85*c)*mix(.45+.4*mid,1.,re)*(.70+.6*ton),pol*mr*(.52+.30*spitz+.2*(mid-.5))*smoothstep(14.,48.,alt+14.*(ton-.5)));gRough=mix(gRough,.60,pol*mr*.7);hr+=((c-.27)*1.1+.10*re)*mr*(1.-W[11]);fn-=U*sign(rx)*smoothstep(.20,.0,rf)*smoothstep(0.,.04,rf)*.9*mr*(1.-W[11])*(1.-smoothstep(.10,.5,.34*pal+.02*pw0));}   // it grew in layers, three metres each, and at the poles, drawn out hot, every layer has kept its own temper
    cr*=mix(vec3(1.),polton(N,p),.70*(1.-ew)*(1.-.6*W[11]));float f=clamp(wr*1.4-.2+.5*(hr-mix(hoch,1.,smoothstep(.5,1.,steil)))*wr*(1.-wr)*4.,0.,1.);float tritt9=0.;if(ew>.01){float f9=f+.26*(vn3(p*1.9)-.5)+.12*(fk-.5),b9=.010+min(pw0*.5,.12);tritt9=ew*(1.-smoothstep(.0,.17,abs(f9-.43)))*(1.-smoothstep(40.,120.,dist));f=mix(f,smoothstep(.43-b9,.43+b9,f9),ew);}   // the foot of the wall is an edge, and no light gets into the corner
    fuss9=1.-.40*tritt9;
    surfaceAlbedo=mix(mix(surfaceAlbedo,cr,ew),cr,f);gRough=mix(gRough,mix(mix(mix(.74,.50,spitz),.44,ro),.13,ew),f);g*=1.-f;hoch=mix(hoch,hr,f);fn*=f/max(1.,length(fn)/1.3);fels=f;}
  surfaceAlbedo*=(.74+.52*big)*(.86+.28*mid);
  float leb=(W[0]+W[1]*.6+W[2]*.7+W[12]*.5+W[13])*(1.-wr),feld=smoothstep(.30,.47,vn3(U*52.)+.09*(mid-.5));   // feld: where the ground is alive, and halme in dinge.js plants by the same number, so between the nests the bare iron shows
  if(leb>.02){                                                 // combed along the field: near the strands themselves, further off every eighth, so that north can be seen from any hill
    float x=xs,fw=pw0*.75,s1=pow(.5+.5*cos(x*6.2831853),3.),n1=1.-smoothstep(.25,1.1,fw),x8=x*.125+.35*vn3(U*60.),s8=pow(.5+.5*cos(x8*6.2831853),2.),n8=(1.-smoothstep(2.5,9.,fw));
    vec3 F=normalize(MAGN-U*dot(MAGN,U)),V=normalize(vEyePosition.xyz-p);V=normalize(V-U*dot(V,U)*.98);float laengs=sq(dot(V,F));   // the discs stand across the field: who looks along it sees their faces, who looks across sees their edges
    surfaceAlbedo*=mix(1.,mix(.82,1.16,s1),leb*n1*.75)*mix(1.,mix(.86,1.12,s8),leb*n8)*mix(1.,mix(.80,1.16,laengs),leb*smoothstep(12.,45.,dist));
    surfaceAlbedo=mix(surfaceAlbedo,anlass(WA+.10*(vn3(U*420.)-.5)+.06*(s1-.5)*n1)*grau(surfaceAlbedo)*3.0,leb*.30*smoothstep(8.,40.,dist)*(1.-smoothstep(300.,700.,dist)));
    float wf=smoothstep(34.,58.,dist)*(1.-smoothstep(700.,1500.,dist))*min(leb*1.4,1.);if(wf>.01){float pk=pw0*.7,ho=smoothstep(.34,.66,vn3(U*231.)*.7+vn(q*.19)*.3),ku=mix(smoothstep(.42,.66,vn(q*2.9)*.55+vn(q*6.7+3.)*.45),.40,smoothstep(.12,.50,pk)),k3=vn(q*.11+3.);   // where the cushions are too far to be drawn one by one, the ground wears their colour
      surfaceAlbedo=mix(surfaceAlbedo,anlass(clamp(WA-.10+.26*(k3-.5)+.08*(ku-.5),0.,1.))*(.22+.52*ku),wf*ho*(.25+.70*ku));surfaceAlbedo*=1.-.35*wf*ho*(1.-ku)*(1.-smoothstep(.12,.50,pk));}
    float n9=(1.-smoothstep(.024,.085,fw))*min(leb*1.6,1.)*feld;if(n9>.01){vec2 cc=vec2(x*15.,asin(dot(MAGN,U))*gBasis.x*6.5)+1.1*vec2(vn(q*.9),vn(q*.9+17.))+.30*vec2(vn(q*3.1+5.),vn(q*3.1+29.)),ci=floor(cc),cf=cc-ci,be=vec2(0.);float b1=9.,b2=9.,hz=0.;for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){vec2 ge=vec2(float(i),float(j)),oo=ge+.5+.96*(vec2(h21(ci+ge),h21(ci+ge+23.))-.5)-cf;float dd=dot(oo,oo);if(dd<b1){b2=b1;b1=dd;be=oo;hz=h21(ci+ge+61.);}else if(dd<b2)b2=dd;}
      float sp=smoothstep(.02,.24,sqrt(b2)-sqrt(b1)),da=smoothstep(.40,.54,vn(q*.37)*.55+mid*.45+.62*(hz-.5)),gl=grau(surfaceAlbedo);   // within reach the turf is a skin of small scales, each lifted at its northern edge
      surfaceAlbedo=mix(surfaceAlbedo,mix(vec3(gl)*vec3(.20,.16,.26),anlass(clamp(WA+.20*(hz-.5)-.12*be.y+.42*(step(.80,fract(hz*9.7+big))-.35*step(.80,fract(hz*7.1+mid))),0.,1.))*(.24+.44*gl/.2)*(.42+.55*fract(hz*5.3))*mix(.36,1.30,smoothstep(.55,-.45,be.y)),sp),n9*da*.88);fn+=(F*(-.55-be.y)+cross(U,F)*be.x*.8)*sp*da*n9*1.3;gRough=mix(gRough,mix(.22,.44,fract(hz*3.7)),sp*da*n9);}}
  if(leb>.02){float bo=min(wetter(p,gBasis.y).x,1.1);bo*=bo;   // gusts, the same as in WEHEN: the smallest leaves are too small to be drawn, but they turn and flash
    float bk=clamp(bo*leb*1.3,0.,1.)*(1.-smoothstep(160.,480.,dist))*smoothstep(.25,.62,mid+.25*vn(q*1.7));surfaceAlbedo=mix(surfaceAlbedo,anlass(clamp(WA-.10,.02,1.))*(.04+1.5*grau(surfaceAlbedo)),bk*.45);}
  float sand=W[4]*(1.-wr)*(1.-smoothstep(500.,1100.,dist));vec3 riffel=vec3(0.);
  if(sand>.02){                                                // iron sand: ripples across the field, crests of bright dust
    vec3 F=normalize(MAGN-U*dot(MAGN,U));float v=asin(dot(MAGN,U))*gBasis.x,o=2.6*fbm2(q*.045)+.5*fbm2(q*.33),w1=v*4.4+o*7.,w2=v*.62+o*3.1,n1=1.-smoothstep(16.,60.,dist),ko=vn(q*41.);surfaceAlbedo=mix(surfaceAlbedo,TON[4].rgb*(.70+.20*min(hoch,1.8)+.25*(ko-.5)*n1),sand*.85);g*=1.-.7*sand;
    float k1=pow(.5+.5*sin(w1),2.),k2=pow(.5+.5*sin(w2),3.);
    surfaceAlbedo*=mix(vec3(1.),mix(vec3(.62,.60,.70),vec3(1.22,1.20,1.16),mix(.42,k1,n1)*.8+.2*k2),sand);
    surfaceAlbedo+=vec3(.40,.25,.10)*sand*k2*smoothstep(.36,.70,big+.3*mid)+vec3(1.5,1.05,.62)*sand*n1*funke(q*31.,length(abs(dx)+abs(dy))*31.);riffel=F*(cos(w1)*.30*n1+cos(w2)*.10)*sand;
    if(gHand.w>.01){vec3 r3=p-gHand.xyz,ax=normalize(gHand2.xyz-U*dot(gHand2.xyz,U)),se=cross(U,ax);float hx=dot(r3,ax),hy=dot(r3,se),rr=length(vec2(hx,hy)),weg=smoothstep(.2,.7,rr)*(1.-smoothstep(1.2+3.2*gHand.w,2.4+3.2*gHand.w,rr))*gHand.w*sand;   // iron in the hand of someone who stands still: the sand lies down along their own lines
      if(weg>.01){vec2 P1=vec2(hx-.55,hy),P2=vec2(hx+.55,hy),Fh=P1/dot(P1,P1)-P2/dot(P2,P2),Fn=normalize(Fh+1e-5);float psi=(atan(P1.y,P1.x)-atan(P2.y,P2.x))/6.28318*46.+.14*(vn(q*2.3)-.5),lin=abs(fract(psi)*2.-1.),br=clamp(8.8*length(Fh)*pw0,0.,1.),kamm=mix(smoothstep(.45,1.,lin),.3,br)*(.35+.9*vn(vec2(dot(P1,Fn)*9.,psi*3.))*(.6+.8*vn(q*38.)));
        surfaceAlbedo=mix(surfaceAlbedo,mix(vec3(.050,.042,.056),vec3(.46,.33,.27),clamp(kamm,0.,1.)),weg*.88);vec3 quer=ax*(-Fn.y)+se*Fn.x;riffel=mix(riffel,quer*(fract(psi)-.5)*1.3*(1.-br),weg);gRough=mix(gRough,.60,weg);}}
    if(sAx.w>0.){                                              // what the writer has drawn: tSpur = (metres beside its way, metres along it, second it was drawn, 1)
      vec3 r4=p-sOrt.xyz;vec2 uv=vec2(dot(r4,sAx.xyz),dot(r4,sAz.xyz))*sAx.w+.5;vec4 z=textureLod(tSpur,uv,0.);float alt4=sOrt.w-z.z;
      if(z.w>.98&&alt4<240.&&abs(z.x)<1.45){float e4=sAz.w,gx=textureLod(tSpur,uv+vec2(e4,0.),0.).x-z.x,gy=textureLod(tSpur,uv+vec2(0.,e4),0.).x-z.x;vec3 qr=sAx.xyz*gx+sAz.xyz*gy;qr=length(vec2(gx,gy))<.4?normalize(qr+1e-6):vec3(0.);
        float weh=fbm2(q*.55+vec2(alt4*.012,3.)),da=smoothstep(-.10,.22,1.02-alt4/185.-1.5*(weh-.42)*smoothstep(8.,70.,alt4))*exp(-alt4/210.)*sand;   // the wind fills it in patches, the drier crests first
        float u=z.x*17.5+1.1*sin(z.y*1.9)+.7*sin(z.y*.73+2.),nz=1.-smoothstep(9.,34.,dist),punkt=smoothstep(.55,.9,sin(z.y*9.+2.*sin(u*.5)))*smoothstep(.2,.9,cos(u*.5)),huell=smoothstep(1.13,.96,abs(z.x)+.05*(ko-.5)),k4=mix(.45,(.5+.5*cos(u))*(1.-.8*punkt),nz),wq=abs(z.x)-1.22,wall=exp(-wq*wq*70.);
        surfaceAlbedo*=mix(1.,mix(.34,1.30,k4),huell*da);surfaceAlbedo+=vec3(.30,.20,.11)*wall*da*(.5+ko);gRough=mix(gRough,.55,huell*da*(1.-k4));
        riffel=mix(riffel,-qr*sin(u)*.62*nz,huell*da)-qr*sign(z.x)*wq*wall*9.*da;}}}
  float kies=min(1.,W[3]+W[5]+W[6]+W[7]+W[10]*.8+W[15]+min(leb*2.,1.)*(1.-feld)*.34)*(1.-wr)*(1.-smoothstep(90.,240.,dist))*smoothstep(-.5,.25,alt)*(1.-W[8]-W[9]);
  float ruhe=smoothstep(.40,.60,1.-big+.10*(mid-.5));{{float still=(1.-ruhe)*kies;surfaceAlbedo=mix(surfaceAlbedo,grau(surfaceAlbedo)*wt0/max(grau(wt0),.04)*vec3(.62,.58,.66),still*.72);}kies*=mix(.16,1.,ruhe);}   // half of every ground lies dark and still
  if(kies>.02){                                                // gravel is iron, too: it lies in strings along the field, and where a magnet is buried under it the strings bend, and close round it
    vec2 P=vec2(lx,vx),Z=P/8.,zi=floor(Z),B2=vec2(0.,1.);float psi=P.x,phi=P.y,nah=0.;
    for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){vec2 ge=zi+vec2(float(i),float(j));vec4 h4=fract(ge.xyxy*vec4(.1031,.1030,.0973,.1099));h4+=dot(h4,h4.wzxy+33.33);h4=fract((h4.xxyz+h4.yzzw)*h4.zywx);float h=h4.x;if(h<.40)continue;vec2 o=(Z-ge-.5-.6*(h4.yz-.5))*8.;float r2=dot(o,o),f=1.-r2/64.;if(f<=0.)continue;float a=1.57+(h4.w-.5)*2.2+(h>.72?3.1416:0.);f*=f;
      vec2 m=vec2(cos(a),sin(a))*(1.6+2.6*fract(h*37.));float ir=1./(r2+.30);psi+=(m.y*o.x-m.x*o.y)*ir*f*-1.;phi+=dot(m,o)*ir*f*-1.;B2+=(2.*dot(m,o)*o*ir-m)*ir*f;nah=max(nah,exp(-r2*.16)*(.4+.6*fract(h*37.)));}
    vec2 gp=vec2(B2.y,-B2.x);float fw=abs(gp.x*dot(px,e1)*n9l/q9+gp.y*dot(px,e2))+abs(gp.x*dot(py,e1)*n9l/q9+gp.y*dot(py,e2)),n1=1.-smoothstep(.040,.13,fw),n2=1.-smoothstep(.20,.62,fw),n3=1.-smoothstep(.9,2.6,fw),s1=vn(vec2(psi*8.5,phi*4.2)),s2=vn(vec2(psi*1.7+40.,phi*.50)),st=mix(.45,smoothstep(.22,.80,s1),n1),gr=mix(.5,smoothstep(.25,.75,s2),n2)*mix(1.,.55+.9*smoothstep(.25,.75,vn(vec2(psi*.41+80.,phi*.055))),n3);vec2 qu=normalize(gp+1e-5);
    surfaceAlbedo=mix(surfaceAlbedo,anlass(clamp(WA*.8+.10+.06*big-.24*nah+.08*(s2-.5),0.,1.))*(.16+.50*st*(.45+.75*gr)+.12*nah*st)*(.75+.5*hoch*.6)*mix(vec3(1.),vec3(.40,.36,.42),W[10]*(1.-.75*nah)),kies*mix(.62,.88,nah));gRough=mix(gRough,.62,kies*.8);g*=1.-.45*kies;
    float nk=(1.-smoothstep(.018,.058,fw))*kies*(1.-.94*smoothstep(.15,.6,W[10]));vec3 quer=e1*qu.x+e2*qu.y;
    if(nk>.01){vec2 cc=vec2(psi*10.,phi*6.6);cc+=1.2*vec2(vn(cc*.31),vn(cc*.31+9.))+.45*vec2(vn(cc*.83+4.),vn(cc*.83+17.));vec2 ci=floor(cc),cf=cc-ci,be=vec2(0.);float b1=9.,b2=9.,hz=0.;for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){vec2 ge=vec2(float(i),float(j)),oo=ge+.5+.8*(vec2(h21(ci+ge),h21(ci+ge+23.))-.5)-cf;float dd=dot(oo,oo);if(dd<b1){b2=b1;b1=dd;be=oo;hz=h21(ci+ge+61.);}else if(dd<b2)b2=dd;}
      float sp=smoothstep(.03,.20,sqrt(b2)-sqrt(b1)),da=step(mix(.30,1.01,smoothstep(.40,.60,vn(q*.31+11.)+.22*(vn(q*1.7)-.5))),hz);   // close by the strings are splinters of iron, a hand long, all of them lying along the field
      surfaceAlbedo=mix(surfaceAlbedo,mix(surfaceAlbedo*.30,anlass(clamp(WA*.8+.06*big-.36*nah+.16*(hz-.5),0.,1.))*(.24+.55*fract(hz*7.3)+.35*nah)*mix(vec3(1.),vec3(.45,.40,.48),W[10]*(1.-.75*nah)),sp*da),nk*.86);riffel+=quer*be.x*1.0*sp*da*nk;gRough=mix(gRough,mix(.74,.34,step(.90,fract(hz*3.3))),sp*da*nk);}
    riffel+=quer*((s1-.5)*1.1*n1+(s2-.5)*.7*n2)*kies*(1.-.6*nk);}
  {float bl=clamp(min(leb*1.7,1.)*(1.-feld)+(W[3]+W[6]+W[7]+W[5])*(1.-.75*ruhe),0.,1.)*(1.-wr)*(1.-smoothstep(45.,130.,dist))*smoothstep(.15,.6,alt)*(1.-W[8]-W[9])*(1.-.45*W[10])*(1.-W[11]);
   if(bl>.01){vec2 hg;vec3 ha=haut(vec2(lx,vx*.55)+.25*(vec2(vn(q*1.9),vn(q*1.9+7.))-.5),hg);float pq=pw0*.8,n6=1.-smoothstep(.02,.12,pq),z=h21(vec2(ha.x,5.)),rim=smoothstep(.030+pq,.0,ha.y),fuss=smoothstep(.13+pq,.0,ha.z),wolk=vn(q*.9+ha.x*5.)*.6+vn(q*3.7+ha.x)*.4;   // bare iron: calm sheets, one over the other, and only their rims catch the light
     vec3 c=anlass(clamp(WA+.60*(z-.5)+.10*(wolk-.5)-.20*rim*n6,0.,1.))*(.17+.46*z*z+.14*wolk);c=mix(c,vec3(grau(c))*vec3(1.05,.97,1.02),.18);c*=mix(1.,.30,fuss*n6)*(1.+1.1*rim*n6);
     surfaceAlbedo=mix(surfaceAlbedo,c,bl*.86);g*=1.-.85*bl;riffel*=1.-.85*bl;riffel+=(e1*hg.x+e2*hg.y)*rim*n6*1.1*bl;gRough=mix(gRough,mix(.58,.40,z),bl);}}
  vec3 riffl=vec3(0.);float st=vStein.a*(1.-W[10]),alt0=smoothstep(-1.2,-3.2,alt)*smoothstep(.12,.34,st)*(1.-W[12]);
  if(alt0>.01){                                                // stripes of the sea floor: iron from the times when the field pointed the other way, dark and fluted along it, or pale and fluted across
    float v=vx,l=lx,pol=smoothstep(.70,.80,st+.09*(mid-.5)),n1=1.-smoothstep(20.,90.,dist),
      r1=vn(vec2(l*2.3,v*.13)),r2=vn(vec2(l*.16,v*1.7)),ri=mix(r2,r1,pol),kn=vn(q*7.);
    vec3 dun=anlass(.98-.6*big-.2*r1)*(.08+.40*r1*r1),hel=mix(vec3(.30,.19,.15),vec3(.56,.47,.42),r2)*(.58+.46*mid);
    surfaceAlbedo=mix(surfaceAlbedo,mix(hel,dun,pol)*(.75+.35*kn*n1+.25*hoch*.6),alt0*.92);gRough=mix(gRough,mix(.80,.46,pol),alt0);g*=1.-.75*alt0;fn*=1.-.92*alt0;
    float n2=(1.-smoothstep(30.,110.,dist))*alt0,w1=l*2.6+2.2*vn(vec2(l*.3,v*.10)),w2=v*1.9+2.6*vn(vec2(l*.12,v*.25));
    riffel+=n2*(pol*.55*cos(w1)*e1+(1.-pol)*.30*cos(w2)*e2);surfaceAlbedo*=1.+n2*(pol*.55*sin(w1)+(1.-pol)*.16*sin(w2));
    float steil=smoothstep(.10,.40,1.-dot(N,U))*alt0*(1.-smoothstep(70.,150.,dist))*smoothstep(-19.,-15.,alt);   // the walls of the reef are bundles of upright rods, each with its own temper
    if(steil>.01){vec2 cc=vec2(l,v)*1.9,ci=floor(cc),be=vec2(0.);float bd=9.,bd2=9.,id=0.;for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){vec2 ge=ci+vec2(float(i),float(j)),oo=ge+.5+.7*(vec2(h21(ge),h21(ge+17.))-.5)-cc;float dd=dot(oo,oo);if(dd<bd){bd2=bd;bd=dd;be=oo;id=h21(ge+5.);}else if(dd<bd2)bd2=dd;}
      steil*=smoothstep(.03,-.05,sqrt(bd)-1.05*steil*(.55+.75*id));vec3 stab=anlass(abs(fract(.075+.275*id+.0225*alt+.1*big)*2.-1.))*(.40+1.05*id*id)+.03;surfaceAlbedo=mix(surfaceAlbedo,stab*(1.-.85*smoothstep(.06,.34,bd))*mix(1.,smoothstep(.0,.13+2.*pw0,sqrt(bd2)-sqrt(bd)),1.-smoothstep(25.,70.,dist)),steil);riffel+=(be.x*e1+be.y*e2)*2.6*steil;{float we=dot(p,vec3(.081,.053,-.066))+1.3*vn3(p*.045),tk=eigo(gBasis.y,p),la=pow(.5+.5*sin(we-tk*.55),7.)+.5*pow(.5+.5*sin(we*1.7+tk*.37+2.),9.);riffl=mix(vec3(.10,.95,1.05),vec3(1.05,.26,.95),smoothstep(.35,.65,vn3(p*.035+7.)))*steil*smoothstep(.16,.0,gBasis.z)*(la*(1.5*exp(-bd*24.)+.10)+.10*exp(-bd*60.)*step(.6,id));}   // by night waves of light run through the rods, each one a small lamp
      gRough=mix(gRough,.42,steil);g*=1.-.8*steil;}}
  float fein=1.-smoothstep(60.,240.,dist);
  gN=normalize(N+fein*((T*g.x+B*g.y)*1.5+fn)-riffel);gGlut=riffl;
  gFuss=fuss9;if(gLast0.w>0.){vec4 L[4]=vec4[4](gLast0,gLast1,gLast2,gLast3);for(int i=0;i<4;i++)if(L[i].w>0.)gFuss*=mix(1.,.16,smoothstep(L[i].w*.72,L[i].w*.12,distance(p,L[i].xyz)));}   // no light gets under a foot
  #ifdef FOG
  gGlut+=eisl*fels*vFogColor*1.15;   // light wanders through the ice, so no shadow on it is black
  #endif
  {float kS=length(cross(U,MAGN))*gBasis.x;if(kS<92.&&dot(U,MAGN)>0.){   // the throat at the magnetic pole: the deeper, the hotter it was, every level has kept its temper
    float h=alt+2.6*(vn3(p*.055)-.5)+.5*(vn3(p*.31)-.5),hl=h*.42+.9*vn(vec2(h*.19,3.)),st=floor(hl),ri=fract(hl),n=vn3(vec3(normalize(vec2(dot(U,MQX),dot(U,MQY))+1e-6)*9.,st*3.7)),innen=smoothstep(90.,70.,kS+9.*(big-.5));
    vec3 c=anlass(clamp(1.02-h/92.+.10*(n-.5),0.,1.))*(.22+.62*mid)*(.55+.75*n)*mix(.62,1.,smoothstep(0.,.10+.2*n,ri));c=mix(c,vec3(.060,.050,.064)*(.5+mid),smoothstep(76.,87.,alt));float eben=smoothstep(.72,.90,dot(N,U))*smoothstep(78.,66.,kS)*smoothstep(80.,66.,alt)*innen;if(eben>.01){float w9=atan(dot(U,MQY),dot(U,MQX))*11.4591559,lr=log(max(kS,1.2))*11.4591559,r0=floor(lr),nah9=smoothstep(.55,.16,8.6*pw0/max(kS,1.2));   // splinters that have lain down like the scales of a cone, every ring over the next one out
      float a1=w9+.5*mod(r0-1.,2.),f1=fract(a1)-.5,e1=1.+.80*(1.-3.4*f1*f1)-(lr-r0+1.),a0=w9+.5*mod(r0,2.),f0=fract(a0)-.5,e0=1.+.80*(1.-3.4*f0*f0)-(lr-r0);
      bool vorn=e1>0.;float ee=vorn?e1:e0,ff=vorn?f1:f0,rr=vorn?r0-1.:r0,id=h21(vec2(floor(vorn?a1:a0),rr)),len=1.8-ee,tief=vorn?1.:smoothstep(-.62,-.04,e1)*-1.+1.,rand9=smoothstep(.16,.02,ee)*nah9,strich=vn(vec2(ff*46.+id*30.,len*2.6)),heissz=smoothstep(34.,3.,kS);
      vec3 qr=normalize(cross(U,normalize(MAGN-U*dot(MAGN,U)+1e-5))),ra=cross(U,qr);
      c=anlass(clamp(.16+.42*id+kS/150.+.16*(strich-.5)-.22*smoothstep(.5,.0,ee),0.,1.))*(.10+.22*id+.16*strich)*(.55+.6*vn(q*.5));c=mix(c,vec3(.26,.24,.27),rand9*.55);c*=mix(1.,tief,.80*nah9);
      riffel=mix(riffel,nah9*(qr*(ff*.55+(strich-.5)*.16)+ra*(.10+.75*rand9)*sign(dot(ra,cross(MAGN,qr))+1e-5)),eben);gN=normalize(mix(gN,N-riffel,eben));
      gGlut+=gBasis.w*mix(vec3(1.2,.10,.01),vec3(3.0,.80,.09),heissz)*eben*heissz*heissz*(1.-tief)*nah9*smoothstep(.30,.75,vn(vec2(w9*.7,lr*.7-gBasis.y*.16)))*1.6;
      surfaceAlbedo=mix(surfaceAlbedo,c,eben);gRough=mix(gRough,.40,eben);innen*=1.-eben;}
    surfaceAlbedo=mix(surfaceAlbedo,c,innen*.96);gRough=mix(gRough,.40,innen);}}
  if(gPuls.z>.01){                                             // after a rain of iron: filings lie on the ground, every one along the field, and glint
    float v=vx,l=lx,nah=1.-smoothstep(12.,46.,dist),a=vn(vec2(v*5.,l*46.)+9.),b=vn(vec2(v*1.1,l*7.)+3.),fl=vn(q*.5+2.);
    float sp=mix(.45,smoothstep(.52,.74,a),nah)*smoothstep(.25,.6,b*.6+fl*.6)*gPuls.z*(1.-wr)*smoothstep(-.05,.2,alt);surfaceAlbedo=mix(surfaceAlbedo,vec3(.045,.040,.060)+vec3(.50,.36,.25)*pow(vn(vec2(v*17.,l*60.)+gBasis.y*.4),7.)*nah*2.,sp*.86);gRough=mix(gRough,.34,sp);}
  // liquid metal lies in the plain between the mounts, a dark mirror
  float becken=W[11]*smoothstep(.10,.04,steil)*smoothstep(.56,.575,fbm2(q*.045+5.))*smoothstep(.8,.5,abs(alt-13.8));
  if(becken>.01){float t=gBasis.y,r0=fbm2(q*1.7+t*.25),rx=fbm2(q*1.7+vec2(.12,0.)+t*.25),ry=fbm2(q*1.7+vec2(0.,.12)+t*.25);
    surfaceAlbedo=mix(surfaceAlbedo,vec3(.045,.045,.062),becken);gRough=mix(gRough,.05,becken);gN=normalize(mix(gN,U+(T*(r0-rx)+B*(r0-ry))*.35*fein,becken));}
  if(W[12]>.02){float z=alt*2.6+.55*(big-.5)+.30*mid,ri=fract(z),t0=smoothstep(.0,.10,ri)*smoothstep(1.,.80,ri);surfaceAlbedo=mix(surfaceAlbedo,anlass(clamp(.02+.30*floor(z)+.30*ri,0.,1.))*(.18+.30*mid)*mix(.35,1.,t0),W[12]*smoothstep(.62,.30,alt+.2*(mid-.5))*smoothstep(-.7,-.1,alt)*.80);gRough=mix(gRough,.38,W[12]*.6);}   // the pools of the moor breathe up and down, every level leaves a ring of its own colour
  // crust of the glow field: plates of iron that drift against each other, each with its own temper, warm in the seams
  float saum=0.,naht=0.,hof=0.;
  W[14]*=1.-alt0;if(W[10]+W[14]>.02){bool zink=W[14]>W[10];float W14=W[14];float WK=max(W[10],W[14]),mass=zink?1.35:.21;vec2 zd=vec2(0.);vec2 v=q*mass+vec2(.5*fbm2(q*.13),.5*fbm2(q*.13+7.)),i0v=floor(v),ff=fract(v),id=vec2(0.);float d1=9.,d2=9.;
    for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){vec2 g2=vec2(float(i),float(j)),z=g2+vec2(h21(i0v+g2),h21(i0v+g2+31.))*.86-ff;float d=dot(z,z);if(d<d1){d2=d1;d1=d;id=i0v+g2;zd=z;}else if(d<d2)d2=d;}
    if(zink){float da=clamp((W[14]+.35*(h21(id+23.)-.5)+.25*(mid-.5)-.42)*2.6,0.,1.);WK=W[14]=smoothstep(.0,.05,sqrt(d2)-sqrt(d1)-1.05*(1.-da)-.03);}   // towards the sand the crystals grow smaller, until the last ones are buried
    float klein=0.;if(!zink&&h21(id+61.)<.62&&dist<70.){float mk=h21(id+67.)<.5?2.3:4.4,e1=9.,e2=9.;vec2 v2=v*mk+.8*vec2(vn(v*mk*.6),vn(v*mk*.6+9.)),j0=floor(v2),fj=fract(v2),jd=vec2(0.),zj=vec2(0.);for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){vec2 g2=vec2(float(i),float(j)),z=g2+vec2(h21(j0+g2+3.),h21(j0+g2+41.))*.95-fj;float d=dot(z,z);if(d<e1){e2=e1;e1=d;jd=j0+g2;zj=z;}else if(d<e2)e2=d;}
      float rn=(sqrt(e2)-sqrt(e1))/mk*1.5;if(rn<sqrt(d2)-sqrt(d1)){d1=0.;d2=rn*rn;}id+=fract(jd*.37)*.9+.01;zd=zj/mk;klein=1.;}   // more than half of the plates have burst, some into slabs, some into shards
    float rand=sqrt(d2)-sqrt(d1),z1=h21(id+5.),weit=smoothstep(420.,160.,dist),platte=smoothstep(.03,.16,rand);if(!zink){float hs=1.-smoothstep(16.,60.,dist),rs=rand+hs*(.034*(vn(q*2.6+9.)-.30)+.030*(vn(q*8.3)-.4)+.016*(vn(q*23.)-.5));saum=(1.-smoothstep(mix(.0,.022,hs),mix(.07,.034,hs),rs))*weit*W[10]*(1.-wr);if(hs>.01){float sk=vn(q*4.1+vec2(gBasis.y*.06,0.))*.6+vn(q*12.7-vec2(0.,gBasis.y*.05))*.4;saum*=mix(1.,mix(1.15,.45,smoothstep(.40,.62,sk)),hs);surfaceAlbedo*=mix(1.,.30,hs*(1.-smoothstep(.02,.12,rs))*W[10]);}naht=(1.-smoothstep(.0,.018+.05*vStein.a,rand+.07*(vn(q*2.1)-.45)+.045*(vn(q*7.3)-.5)))*weit;naht=smoothstep(.0,.55,naht);hof=exp(-rs*7.)*weit*W[10]*(1.-wr);}
    vec3 pc=mix(vec3(.045,.040,.046),anlass(.30+.62*z1+.25*(mid-.5))*.42,.25+.6*z1*smoothstep(.35,.65,big));
    if(zink){vec2 rl=vec2(cos(z1*6.3),sin(z1*6.3));float la=dot(ff,rl),qa=dot(ff,vec2(-rl.y,rl.x)),nz=smoothstep(26.,6.,dist),str=mix(.95,.34+.62*vn(vec2(la*24.+2.*abs(qa-.5),z1*90.))+.62*vn(vec2(la*71.+9.*abs(fract(qa*3.)-.5),z1*50.+qa*2.)),nz);pc=mix(anlass(clamp(.10+.8*z1,0.,1.))*.42,vec3(.17,.15,.24),smoothstep(.40,.60,big+.25*(h21(id+3.)-.5)))*(.45+1.0*z1)*str*mix(.25,1.25,smoothstep(.0,.30,rand));gN=normalize(gN-(T*zd.x+B*zd.y)*1.1*W[14]*weit*smoothstep(60.,20.,dist));surfaceAlbedo=mix(surfaceAlbedo*mix(1.,.22,smoothstep(.28,.50,W14)*weit),pc,W[14]*.95*weit);gRough=mix(gRough,.30+.35*z1,W[14]*weit);}   // iron and copper settle in large crystals, like on zinc-coated sheet
    else surfaceAlbedo=mix(surfaceAlbedo,surfaceAlbedo*(.62+pc*16.)*mix(.25,1.,platte),W[10]*(1.-wr)*weit),gRough=mix(gRough,.42+.3*mid,W[10]*platte*weit);
    if(!zink){float rp=step(.30,h21(id+29.))*(1.-.65*klein)*(1.-smoothstep(9.,42.,dist))*platte*W[10]*(1.-wr);if(rp>.01){float an=z1*6.283;vec2 rd=vec2(cos(an),sin(an));float u=dot(zd,rd),w=dot(zd,vec2(-rd.y,rd.x)),ph=(u-1.5*w*w)*88.+5.*vn(q*1.3+z1*9.)+1.4*vn(q*4.1),ro=.5+.5*cos(ph);   // the skin of a melt that was still moving when it set: ropes, pushed together in bows
      surfaceAlbedo*=mix(1.,.55+1.25*ro*ro,rp);surfaceAlbedo+=rp*pow(ro,4.)*anlass(fract(z1*3.+.12*w))*.16;gN=normalize(gN-(T*rd.x+B*rd.y)*sin(ph)*.52*rp*(1.-3.*abs(w)*rp*.3));gRough=mix(gRough,.34,rp*ro);}}
    vec2 kip=(vec2(h21(id+11.),h21(id+17.))-.5)*(zink?.5:.60*platte*(1.-wr))*weit*WK;gN=normalize(gN+T*kip.x+B*kip.y);}
  // glow in the cracks near lava
  float heiss=W[10]*vStein.a*(1.-.85*smoothstep(.42,.72,1.-dot(N,U)));   // on a sheer wall the seams would be drawn out into streaks

  if(heiss>.01){float wach=smoothstep(.30,.62,fbm2(q*.11+vec2(gBasis.y*.015,3.))+.35*heiss);surfaceAlbedo*=mix(1.,.45,heiss);float ti9=naht*naht*heiss;gGlut=gBasis.w*mix(vec3(.75,.045,.004),vec3(4.4,1.15,.11),ti9*ti9)*heiss*wach*naht*(.75+.40*vn(vec2(gBasis.y*.45,q.x*.13)))+gBasis.w*heiss*wach*(1.-naht)*hof*hof*(surfaceAlbedo+.010)*vec3(7.,1.25,.16);
    float hn=1.-smoothstep(14.,50.,dist);if(hn>.01&&naht>.02){float kr=vn(q*3.7+vec2(gBasis.y*.05,0.)),k2=vn(q*11.-vec2(0.,gBasis.y*.09)),sch=smoothstep(.46,.60,kr*.62+k2*.42);gGlut*=mix(1.,mix(1.9,.10,sch)*(.6+.8*k2),hn);}
    if(hof>.02){float h7=1.-smoothstep(12.,40.,dist);if(h7>.01){float s7=vn(q*4.6+vec2(gBasis.y*.05,2.))*.6+vn(q*14.3-vec2(0.,gBasis.y*.07))*.4;saum*=mix(1.,mix(1.55,.06,smoothstep(.40,.56,s7)),h7);}}   // crusts drift on the melt
    gGlut*=.50+2.1*pow(smoothstep(.22,.86,.62*vn(q*.050+vec2(-gBasis.y*.17,gBasis.y*.11))+.38*vn(q*.17+vec2(gBasis.y*.23,-gBasis.y*.31))),2.);}   // near the stream the seams between the plates stay open
  if(hof>.02){float wo=smoothstep(.50,.72,fbm2(q*.045+vec2(gBasis.y*.012,0.)))*(.45+.9*vn(vec2(gBasis.y*.35,q.y*.07)));gGlut+=gBasis.w*wo*(mix(vec3(.55,.035,.004),vec3(4.6,1.00,.09),saum*saum)*saum+surfaceAlbedo*vec3(5.,1.1,.18)*hof*hof*(1.-saum));}   // white-yellow in the depth, red at the lips, and the plates beside it stand in its light
  float nass=max(smoothstep(.62,.40,alt+.16*(mid-.5)+.10*(1.-hoch)-.9*auflauf(p,gBasis.y)),vStein.a*(1.-W[10]))*(1.-W[8]);
  {float sb=alt+.34*(vn(q*.8)-.5)+.16*(vn(q*3.9)-.5),sa=smoothstep(.16,.26,sb)*smoothstep(.46,.32,sb)*(.35+.65*smoothstep(.02,.10,steil))*(1.-wr)*(1.-W[8]-W[9])*(1.-W[10])*(1.-smoothstep(60.,160.,dist));surfaceAlbedo=mix(surfaceAlbedo,mix(vec3(.020,.016,.026),vec3(.17,.070,.050),smoothstep(.40,.80,vn(q*17.)*.6+vn(q*47.)*.4))*(.6+.8*mid),.88*sa);}
  surfaceAlbedo*=mix(1.,.38,nass*(1.-.7*W[5]*smoothstep(0.,-.6,alt)));gRough=mix(gRough,.17,nass*.9);
  // frozen oxygen is magnetic: the plain is broken into plates, long ones that lie along the field, and each is one domain: bright hoar, or dark clear ice.  Now and then one of them flips
  float eisig=clamp((W[8]+W[9])*1.4-.2,0.,1.)*(1.-fels);
  if(eisig>.01){float t=gBasis.y,q1=n9l/q9,fs=max((abs(dot(px,e1))+abs(dot(py,e1)))*q1/3.,(abs(dot(px,e2))+abs(dot(py,e2)))/6.4),ns=1.-smoothstep(.20,.80,fs),pw=pulsen(U,gPuls);
    vec3 V=normalize(vEyePosition.xyz-p);vec2 P=vec2(lx/3.,vx/6.4)+(vec2(vn(q*.55),vn(q*.55+31.))-.5)*vec2(.34,.17)+ns*((vec2(vn(q*2.7+5.),vn(q*2.7+47.))-.5)*vec2(.085,.042)+(vec2(vn(q*9.1),vn(q*9.1+13.))-.5)*vec2(.026,.013)),id,i2,ri,ve=vec2(dot(V,e1),dot(V,e2))/max(dot(V,U),.22)*.13*smoothstep(.50,.22,steil)*smoothstep(45.,28.,dist);float ra;scholle(P+ve*vec2(q1/3.,1./6.4),id,i2,ri,ra);float hell=stand(id,t,pw),hn=stand(i2,t,pw),wand=0.,tf=0.;
    if(hell<.5&&dist<45.){vec2 j,j2,rj;float rb;scholle(P,j,j2,rj,rb);   // the plates of hoar are a hand thick and stand above the clear ones: one sees their flanks
      if(stand(j,t,pw)>.5){wand=1.;tf=clamp(1.-rb/max(abs(dot(ve,rj)),.004),0.,1.);}else{id=j;ra=rb;ri=rj;hn=stand(j2,t,pw);}}
    float bruchn=0.;if(h21(id+61.)<.11&&ns>.3&&wand<.5){vec2 j,j2,rj;float rb;vec2 zp=mat2(.83,.56,-.56,.83)*(P*vec2(5.2,3.4)+.35*vec2(vn(P*2.3),vn(P*2.3+9.)))+id*1.7;scholle(zp,j,j2,rj,rb);rb/=4.3;bruchn=1.;if(rb<ra){ra=rb;ri=rj;}id+=fract(j*.37)*.9+.01;hn=hell;}   // some plates were crushed: a field of splinters
    float z1=h21(id+5.),z2=h21(id+41.),fern=smoothstep(900.,260.,dist),anteil=mix(.62,mix(smoothstep(.36,.66,vn(P*.37+3.)*.55+vn(P*vec2(.045,.09)+7.)*.45),hell,ns),fern);
    float n5=smoothstep(75.,18.,dist),n4=smoothstep(26.,7.,dist),sl=dot(q,vec2(-ri.y,ri.x)),drift=0.,fl=smoothstep(.55,.25,steil),br=(.006+.055*pow(h21(id+i2),4.))*(1.-.55*bruchn)*(.35+1.1*vn(q*1.3+5.)),riss=smoothstep(br+pw0*.6,br*.4,ra)*smoothstep(.9,.15,pw0/br*.08),la=lx,qa=vx;vec3 klar=vec3(0.),reif=vec3(0.);
    if(anteil>.005){float nadel=vn(vec2(la*21.,qa*2.3))*.6+vn(vec2(la*57.,qa*6.))*.4,kamm=vn(vec2(la*2.9+z1*9.,qa*.31)),flo=smoothstep(.52,.70,vn(q*1.9)+.25*(nadel-.5));   // on each plate the needles of the hoar point along the field, or across
      // frozen oxygen settles along the lines of the field: long blades, all in one direction, flat on one side and steep on the other, and the steep side shows tempered iron
      float n7=smoothstep(.42,.10,pw0)*fl,rp=lx*.72+1.5*vn(vec2(lx*.19,vx*.045))+.30*vn(vec2(lx*.8,vx*.26))+.13*vn(vec2(lx*5.,vx*1.7))+.05*vn(vec2(lx*23.,vx*5.)),rf=fract(rp),hr0=h21(vec2(floor(rp),3.)),am=smoothstep(.34,.60,vn(vec2(floor(rp)*5.7,vx*.085)))*n7,wf=.05+pw0*.7,steilf=smoothstep(.80-wf,.80,rf)*smoothstep(1.,1.-wf*.6,rf)*am;drift=am*(.55*smoothstep(.80,.84,rf)-.10*step(rf,.80));kamm=.5;nadel=mix(.5,nadel,.55);
      reif=vec3(.47,.50,.66)*(.66+.40*z1)*mix(1.,.86+.24*rf,am)*mix(1.,(.76+.40*kamm)*(.82+.36*nadel),mix(smoothstep(150.,40.,dist)*.7,1.,n5)*fl)*mix(vec3(1.),.86+.26*cos(6.2832*(.45+.5*z1+.35*kamm+vec3(.0,.14,.34))),.55*ns)*mix(1.,1.10,flo*n5);reif=mix(reif,mix(vec3(.030,.040,.085),anlass(.15+.75*hr0)*.42,.65),steilf*(.30+.55*smoothstep(.80,.97,rf))*(.55+.75*nadel));reif*=1.+.35*am*smoothstep(.66,.80,rf)*smoothstep(.84,.79,rf);}
    if(anteil<.995){klar=mix(vec3(.022,.042,.080),vec3(.075,.155,.225),smoothstep(.30,.75,.55*fbm2(q*.31+3.)+.45*z1))*(.7+.6*z2);
      if(n5>.01){vec2 par=vec2(dot(V,T),dot(V,B))/max(dot(V,U),.22);for(int i=0;i<2;i++){float ti=.12+.62*float(i),rb;vec2 c=q-par*ti,j,j2,rj;scholle((mat2(.77,.64,-.64,.77)*c+.22*vec2(vn(c*1.3),vn(c*1.3+7.)))*(i==0?vec2(.50,.62):vec2(.27,.21))+id*3.7+float(i)*13.,j,j2,rj,rb);rb*=i==0?.6:1.4;   // one looks into it: sheets of fracture hang at two depths, sharp on one side, a veil on the other, some in the colours of strained glass
          float hs=h21(j+j2),da=step(.62,hs),blick=.55+.45*sin(hs*40.+dot(V,vec3(7.,5.,9.)));vec3 sf=mix(vec3(.34,.56,.66),anlass(fract(hs*7.+rb*1.4))*1.5,step(.72,hs)*.8);
          klar+=sf*da*(smoothstep(.022+pw0,.0,rb)*.42+exp(-rb*5.)*.26*blick*(.5+vn(c*vec2(3.1,7.3))))*n5/(1.+1.3*float(i));
          vec2 cb=c*2.7,ib=floor(cb);float hb=h21(ib+float(i)*7.+id);if(hb>.74){float rp=length(fract(cb)-.3-.4*vec2(fract(hb*91.),fract(hb*57.))),rg=.05+.12*fract(hb*37.);klar+=vec3(.34,.46,.52)*smoothstep(rg,rg*.8,rp)*(.25+.75*smoothstep(rg*.45,rg*.95,rp))*n4/(1.+1.6*float(i));}}
        // a narrow rim where the plate has been pushed up
        float nl=.06+.30*sq(vn(vec2(sl*1.1,z1*50.))),na=vn(vec2(sl*23.+id.x*7.,ra*2.2)),frost=smoothstep(.012+.016*nl+pw0,.004,ra)*.6;
        klar=mix(klar,vec3(.56,.63,.72)*(.70+.5*na),frost*mix(.45,.92,n4)*n5);}
      if(n5>.01)for(int i=0;i<2;i++){vec2 c=vec2(lx,vx)-ve*(1.5+4.*float(i))+float(i)*7.;float zs=h21(vec2(floor(lx*2.+float(i)*.5),7.)),na=smoothstep(.68,.80,vn(vec2(c.x*(120.-45.*float(i)),c.y*2.6)))*smoothstep(.40,.62,vn(vec2(c.x*2.3,c.y*.55)+float(i)*5.));na*=fl;klar=mix(klar,mix(vec3(.30,.31,.36),anlass(clamp(.25+.7*zs,0.,1.)),.45)*(i==0?.70:.34),na*n5*(i==0?.80:.55));}
      klar*=1.-.72*hn*exp(-ra*7.)*ns;}
    vec3 flanke=mix(vec3(.16,.36,.44),vec3(.020,.060,.095),smoothstep(.10,1.,tf))*(.45+1.1*vn(vec2(dot(q,vec2(23.,17.)),tf*1.4+z1*9.)))*(.8+.5*step(.52,vn(vec2(dot(q,vec2(5.,4.)),tf*5.))));flanke=mix(vec3(.72,.84,.92),flanke,smoothstep(.02,.16,tf));
    vec3 c=mix(klar,reif,anteil);float fase=hell*(1.-hn)*smoothstep(.055+pw0,.0,ra)*ns;c=mix(c,vec3(.74,.84,.92),fase*.75);c=mix(c,vec3(.006,.022,.040),.80*riss*ns*(1.-wand));
    if(n4>.01){vec2 cg=q*34.,ig=floor(cg);float hg=h21(ig),bl=fract(hg*13.+dot(V,vec3(5.1,3.7,6.3))*1.7);c+=vec3(1.5,1.7,2.)*step(.80,hg)*smoothstep(.93,1.,bl)*smoothstep(.34,.10,length(fract(cg)-.5))*n4*max(anteil,.25);}   // grains that flash as one walks by
    c=mix(c,flanke,wand);
    surfaceAlbedo=mix(surfaceAlbedo,c,eisig);gRough=mix(gRough,mix(.09,.62,max(anteil,wand)),eisig*fern);
    vec2 kip=(vec2(h21(id+11.),h21(id+17.))-.5)*mix(.10,.30,hell)*(1.+1.6*bruchn)*ns+ri*(fase*.9-.35*riss*ns)+ri*wand*-1.1+vec2(-1.,0.)*drift*1.3*anteil;vec3 ec=e1*kip.x+e2*kip.y;gN=normalize(mix(gN,normalize(U*.35+N*.65+(gN-N)*mix(.25,.8,anteil)),eisig)+ec*eisig);}
  float eis=0.;
  surfaceAlbedo=mix(surfaceAlbedo,surfaceAlbedo*vec3(1.05,.92,.70)*(.7+.6*fbm2(q*.3)),eis);
  if(gPuls.y>0.&&gPuls.x<1.8&&dot(U,MAGN)>.99){float ab=length(cross(U,MAGN))*gBasis.x;gGlut+=(surfaceAlbedo+.02)*vec3(1.6,3.1,3.6)*gPuls.y*smoothstep(1.8,.5,gPuls.x)*exp(-max(ab-26.,0.)/34.)*(.6+.8*mid);}   // the ground around the throat is lit by what shoots out of it
  vec2 na=nachglut(U,gPuls);if(na.x>.004)gGlut+=surfaceAlbedo*na.x*(.34+.34*mid)*(1.-.5*nass);   // the ground gives its own colours back
  float pl=pulslicht(U,gPuls);
  if(pl>.01){float ph=n9l*atan(dot(p,normalize(cross(MAGN,vec3(0.,1.,0.)))),dot(p,normalize(cross(MAGN,cross(MAGN,vec3(0.,1.,0.))))));   // sparks run along the lines of the field
    float um=dot(MAGN,p),l1=max(0.,1.-abs(fbm2(vec2(ph*1500.,um*.04))-.5)*19.),l2=max(0.,1.-abs(fbm2(vec2(ph*6500.,um*.10+5.))-.5)*11.),nk=1.-smoothstep(6.,34.,dist);
    float lauf=(pow(l1,2.)*(1.-.75*nk)+.9*pow(l2,2.)*nk)*(.25+.75*vn(vec2(ph*500.,um*.9+gBasis.y*14.)));gGlut+=vec3(.42,.30,1.25)*pl*(.05+2.2*lauf*fein);}
  if(gBasis.y-gTritt0.w<2.6&&distance(p,gTritt0.xyz)<18.){float s0=max(stromschritt(p,gBasis.y,gTritt0),max(stromschritt(p,gBasis.y,gTritt1),stromschritt(p,gBasis.y,gTritt2)));if(s0>.004){
    float z1=vn(vec2(lx*9.+1.2*vn(vec2(vx*1.7,lx*2.)),vx*.55)),z2=vn(vec2(lx*31.,vx*2.1+gBasis.y*1.5)),fad=pow(max(0.,1.-abs(z1-.5)*7.),2.)+.55*pow(max(0.,1.-abs(z2-.5)*5.),2.);
    surfaceAlbedo*=1.-.72*min(1.,s0*1.6)*smoothstep(.05,.7,fad+.35*s0);gGlut+=smoothstep(.16,.02,gBasis.z)*gBasis.w*mix(vec3(.30,.16,1.10),vec3(.35,1.05,1.15),smoothstep(.15,.6,s0))*s0*(.14+2.6*fad);}}
  {float fe=smoothstep(600.,1500.,dist);if(fe>0.){             // from space the whole planet is one piece of tempered iron, combed from pole to pole
    float m0=dot(MAGN,U),cw=sqrt(max(1.-m0*m0,1e-5));vec3 az=vec3(dot(U,MQX),dot(U,MQY),0.)/cw;float k1=vn3(az*34.+vec3(0.,0.,m0*4.)),k2=vn3(az*110.+vec3(0.,0.,m0*7.+3.)),kamm=mix(.5,.58*k1+.42*k2,smoothstep(.05,.28,cw)),l0=dot(surfaceAlbedo,vec3(.3,.5,.2));
    vec3 ton=anlass(clamp(WA+.55*(kamm-.5)+.9*(l0-.16),0.,1.));surfaceAlbedo=mix(surfaceAlbedo,ton*(.16+3.2*l0),.74*fe)*mix(1.,.30+1.45*kamm,fe);gFern=fe*mix(vec3(.10,.75,.62),vec3(.62,.16,1.05),smoothstep(.3,.7,k1))*(pow(k2,5.)*2.6+.05)*(.35+.65*vn3(U*7.+gBasis.y*.05));}}
  float nz=smoothstep(.14,.0,gBasis.z),ader=max(leb,.55*(W[3]+W[6]+W[7])*(1.-.6*wr)+.4*wr)*nz*smoothstep(.2,1.2,alt)*(1.-smoothstep(45.,150.,dist))*(1.-eisig)*smoothstep(70.,110.,length(cross(U,MAGN))*gBasis.x)+2.9*smoothstep(-20.,-42.,alt);   // in the deep it is always night
  if(ader>.02){float x=xs*.5,nr=floor(x),fx=(fract(x)-.5)*2.,fw=clamp(fxs*1.5,.0,1.),v=vx,h=h21(vec2(nr,3.)),pf=pow(vn(vec2(v*.21-gBasis.y*(.25+.5*h),nr*7.3)),3.)*step(.35,h),br=.03+.05*vn(vec2(v*1.7,nr)),kn=pow(vn(q*11.),2.)*2.2+.25;   // by night the ground shows what runs in it: slow lights that creep along the lines of the field
    gGlut+=mix(vec3(.16,.10,.62),vec3(.05,.42,.36),h21(vec2(nr,9.)))*ader*pf*(smoothstep(br+fw,br*.2,abs(fx))*mix(kn,.8,smoothstep(6.,30.,dist))+.07*smoothstep(.9,.0,abs(fx))*kn)*1.35/(1.+fw*2.5);}
  if(alt<-20.){float ko=smoothstep(.44,.70,vn(q*.24+3.)*.6+vn(q*.83)*.4)*(1.-smoothstep(16.,60.,dist))*smoothstep(-20.,-42.,alt);if(ko>.01)for(int i=0;i<2;i++){vec2 g9=q*(i==0?2.3:5.1)+float(i)*7.,z9=floor(g9);float h9=h21(z9),r9=length(fract(g9)-.25-.5*vec2(h9,fract(h9*57.)));gGlut+=mix(vec3(.10,.80,.95),vec3(.70,.24,1.10),step(.68,fract(h9*13.)))*step(1.-.8*ko,fract(h9*7.3))*(smoothstep(.10,.02,r9)*3.8+.16*exp(-r9*r9*40.))*(.25+.75*pow(.5+.5*sin(gBasis.y*(.6+h9)+h9*40.+5.*vn(vec2(gBasis.y*.21,h9*37.))),4.));}}   // what settles down there is alive
  gGlut+=surfaceAlbedo*kaustik(p,U,gBasis.y)*taucht(alt)*gBasis.z*max(dot(gN,U),0.);
  if(gBlitz.w>.002){vec3 l=gBlitz.xyz-p;float d2=dot(l,l);gGlut+=surfaceAlbedo*vec3(.75,1.05,2.1)*gBlitz.w*gBasis.w*(.3+.7*max(dot(gN,l)/sqrt(d2),0.))*9./(d2+4.);}
  if(gFeuer0.w>0.){vec4 F[4]=vec4[4](gFeuer0,gFeuer1,gFeuer2,gFeuer3);for(int i=0;i<4;i++)if(F[i].w>0.){vec3 l=F[i].xyz-p;float d2=dot(l,l);gGlut+=surfaceAlbedo*vec3(2.6,.62,.10)*F[i].w*gBasis.w*60.*(.25+.75*max(dot(gN,l)/sqrt(d2),0.))/(d2+30.);}}
  }`,
  CUSTOM_FRAGMENT_BEFORE_LIGHTS:'normalW=gN;',
  CUSTOM_FRAGMENT_UPDATE_METALLICROUGHNESS:'metallicRoughness.g=gRough;',
  CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION:'finalRadianceScaled=mix(finalRadianceScaled,vec3(dot(finalRadianceScaled,vec3(.35,.45,.20))),.62);finalSpecularScaled=mix(finalSpecularScaled,vec3(dot(finalSpecularScaled,vec3(.35,.45,.20))),.45);'+GLANZ+'finalDiffuse*=gFuss;finalIrradiance*=gFuss;finalRadianceScaled*=gFuss;finalSpecularScaled*=gFuss;gGlut*=gFuss;finalEmissive+=gGlut+gFern*(1.-smoothstep(.0,.22,dot(diffuseBase,vec3(.33))));',
  // a mountain in the haze keeps its lit and its shaded side, or a far range looks cut out of paper
  CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR:()=>NACHT('0.')+`
#ifdef FOG
  {vec3 U=normalize(vPositionW),L=-normalize(light0.vLightData.xyz),n=normalize(vNormalW);float alt=length(vPositionW)-gBasis.x,q=(1.-fog)*step(-1.,alt);finalColor.rgb+=vFogColor*q*(.62*clamp(dot(n,L)-dot(U,L),-.55,.40)-.16*smoothstep(.25,.75,1.-dot(n,U))*(.6+.8*vn(vec2(alt*.16,dot(vPositionW,vec3(.031))))));}
#endif
`
}}

// What lies on top of a rock, chosen per instance by the alpha of its colour (0..1 times 8).
const DECKE=[[0,0,0,0],[...hex('#8a6a3c'),.6],[...hex('#4b2c44'),.9],[...hex('#7d97ad'),.6],[...hex('#efe6cf'),1],[...hex('#3a3230'),.5],[...hex('#7a4650'),.8],[...hex('#5b3152'),.9]]
// At night the sky behind a mountain or a tree is black, so the haze in front of it must be too
const NACHT=n=>`\n#ifdef FOG\nif(${n}>.01){vec3 v=vPositionW-vEyePosition.xyz;finalColor.rgb-=vFogColor*(1.-fog)*${n}*.90*smoothstep(.04,.42,dot(normalize(v),normalize(vPositionW)));}\n{vec3 v=normalize(vPositionW-vEyePosition.xyz),U=normalize(vEyePosition.xyz),K=vec3(${[MAG.x,MAG.y,MAG.z].map(x=>x.toFixed(6)).join(',')}),Q=K-U*dot(K,U),F=v-U*dot(v,U);float ho=max(dot(v,U),0.),nl=length(Q),n=dot(F,Q)/max(length(F)*nl,.001)*smoothstep(.08,.35,nl);   // what stands against the sky fades into the sky behind it, which is not the haze of the horizon\n  finalColor.rgb+=vFogColor*(1.-fog)*(1.-clamp(${n},0.,1.))*(mix(vec3(1.),vec3(.58,.84,.82)*mix(vec3(1.),n>0.?vec3(1.62,.80,.70):vec3(1.02,.60,1.22),smoothstep(.10,.95,abs(n))*exp(-ho*1.7)),smoothstep(.02,.16,ho))-1.);}\n#endif\n`
GROUND.fragment.CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR=GROUND.fragment.CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR()
export const ROCK={vertex:{CUSTOM_VERTEX_DEFINITIONS:'varying vec3 vRuhe;varying float vGr;',CUSTOM_VERTEX_MAIN_BEGIN:'vRuhe=position;vGr=1.;\n#ifdef INSTANCES\nvGr=length(world1.xyz);\n#endif\n'},fragment:{
  CUSTOM_FRAGMENT_DEFINITIONS:NOISE+CAUSTIC+`const vec4 DECKE[8]=vec4[8](${DECKE.map(d=>`vec4(${d.map(x=>x.toFixed(4)).join(',')})`).join(',')});varying vec3 vRuhe;varying float vGr;vec3 rLicht,rN=vec3(0.);float rNah=0.;`,
  CUSTOM_FRAGMENT_UPDATE_ALBEDO:`
  {vec3 p=vPositionW;float rad=length(p),alt=rad-fBasis.x;vec3 U=p/rad,N=normalize(vNormalW);
  vec4 decke=DECKE[int(clamp(vColor.a*8.+.5,0.,7.))];
  float n=fbm3(p*1.3),up=dot(N,U);
  float ja=smoothstep(.60,.82,up+.55*(n-.5))*decke.a;
  surfaceAlbedo=mix(surfaceAlbedo,decke.rgb*(.55+.9*fbm3(p*6.)),ja);
  vec3 gx8=dFdx(p),gy8=dFdy(p);float pw=length(abs(gx8)+abs(gy8)),y=alt+1.6*fbm3(p*.06),st=fbm2(vec2(y*.62,3.)),fine=vn(vec2(y*3.7,7.));
  surfaceAlbedo*=mix(vec3(1.),mix(vec3(.88,.90,1.12),vec3(1.12,.66,.62),smoothstep(.46,.60,st)),fArt.x*(1.-ja))*(1.-.22*fArt.x*fine);
  surfaceAlbedo*=.80+.40*fbm3(p*.11);
  if(fArt.x>.2){float l0=dot(surfaceAlbedo,vec3(.3,.5,.2)),b0=fArt.y>.5?clamp(.5+.012*vRuhe.y,0.,1.):fbm2(vec2(y*.21,8.)),ba=fArt.y>.5?.62:.40;surfaceAlbedo=mix(surfaceAlbedo,anlass(clamp(mix(waerme(p)+.42*(.5-b0),1.12-1.15*b0,step(.5,fArt.y))+.16*(st-.5)+.10*(n-.5),0.,1.))*(.10+2.3*l0),ba*(1.-ja)*(.55+.45*smoothstep(.3,.6,fine)));}   // iron stone: every layer has been heated once and has kept its colour
  if(fArt.y>.5){                                               // large bodies need fine detail that no baked map can hold
    float d=distance(p,vEyePosition.xyz),nah=1.-smoothstep(30.,140.,d);vec3 k=pow(abs(N),vec3(4.));k/=k.x+k.y+k.z;
    vec3 c=texture(tFels,p.zy*.14).rgb*k.x+texture(tFels,p.xz*.14).rgb*k.y+texture(tFels,p.xy*.14).rgb*k.z;
    vec3 e=texture(tFels,p.zy*.031).rgb*k.x+texture(tFels,p.xz*.031).rgb*k.y+texture(tFels,p.xy*.031).rgb*k.z;
    float l=dot(c,vec3(.33))*mix(1.,dot(e,vec3(.33))*2.2,.6);surfaceAlbedo*=mix(1.,.35+1.7*l,(1.-ja*.7)*mix(.55,1.,nah));}
  {float d=distance(p,vEyePosition.xyz);if(d<16.){             // at arm's length: grain, pits and a skin of oxide in the hollows
    float na=1.-smoothstep(5.,16.,d),e=.007;vec3 T1=normalize(cross(N,vec3(.31,.80,.52))),T2=cross(N,T1);
    if(fArt.z>2.5)na*=.12;rNah=na;
#ifdef ALBEDO
    surfaceAlbedo*=mix(vec3(1.),pow(textureLod(albedoSampler,vAlbedoUV,fArt.x>.2&&fArt.y<.5?10.:5.).rgb/max(texture(albedoSampler,vAlbedoUV).rgb,vec3(.03)),vec3(2.2)),na*(fArt.x>.2&&fArt.y<.5?1.:.85));   // the baked picture is too coarse from here on
#endif
    float f0=1.-smoothstep(1.2,8.,d),h=korn(p,f0),hx=korn(p+T1*e,f0)-h,hy=korn(p+T2*e,f0)-h;rN=-(T1*hx+T2*hy)/e*.030*na;rN/=max(1.,length(rN)/.6);
    float b8=1.,n8=(1.-smoothstep(5.,13.,d))*(1.-ja)*step(fArt.y,.5)*step(fArt.z,.5);if(n8>.01){vec3 k8=pow(abs(N),vec3(4.));k8=max(k8/(k8.x+k8.y+k8.z)-.10,0.);k8/=k8.x+k8.y+k8.z;float a0=scharf(p*.47,k8,gx8*.47,gy8*.47),b0=scharf(p.yzx*1.9,k8.yzx,gx8.yzx*1.9,gy8.yzx*1.9);vec3 pa=p+T1*.012,pb=p+T2*.012;float H=a0+.45*b0;   // a photographed break, twice: as large as a man and as large as a hand
      rN-=(T1*(scharf(pa*.47,k8,gx8*.47,gy8*.47)+.45*scharf(pa.yzx*1.9,k8.yzx,gx8.yzx*1.9,gy8.yzx*1.9)-H)+T2*(scharf(pb*.47,k8,gx8*.47,gy8*.47)+.45*scharf(pb.yzx*1.9,k8.yzx,gx8.yzx*1.9,gy8.yzx*1.9)-H))*3.2*n8;b8=mix(1.,clamp(.12+2.35*H,.10,2.2),n8);surfaceAlbedo*=b8;h=mix(h,.5,.65*n8);}
    float mulde=1.;if(fArt.z<.5){vec3 rw=vRuhe*vGr;vec4 m1=mulden(rw*2.6+.5*vn3(rw*1.9));float r1=smoothstep(0.,.16+pw*3.,m1.w);rN-=(m1.xyz-N*dot(m1.xyz,N))*1.35*r1*na;mulde=mix(1.12,.62+1.1*dot(m1.xyz,m1.xyz),r1);float n2=1.-smoothstep(2.,7.,d);if(n2>.01){vec4 m2=mulden(rw*8.5+m1.xyz);float r2=smoothstep(0.,.20+pw*9.,m2.w);rN-=(m2.xyz-N*dot(m2.xyz,N))*.85*r2*n2;mulde*=mix(1.,mix(1.06,.66+1.*dot(m2.xyz,m2.xyz),r2),n2);}}   // iron that fell through air: the heat has pressed it full of hollows, like thumbs in clay, with worn rims between them
    surfaceAlbedo=mix(surfaceAlbedo,surfaceAlbedo*(.72+.95*h)*mulde+anlass(clamp(waerme(p)+.36*(fbm3(p*1.9)-.5)+.2*h,0.,1.))*.22*smoothstep(.36,.18,h),na*(1.-.6*ja));
    if(fArt.x>.2&&fArt.z<.5){                                 // meteoric iron: where the skin has broken off, the crystal shows.  Every grain is cut along its own plane and carries its own blades of nickel
      vec3 rw=vRuhe*vGr,q=rw*2.3+.20*vec3(vn3(rw*1.9),vn3(rw*1.9+5.),vn3(rw*1.9+9.))+.085*vec3(vn3(rw*13.),vn3(rw*13.+5.),vn3(rw*13.+9.))+.03*vec3(vn3(rw*47.),vn3(rw*47.+5.),vn3(rw*47.+9.));vec4 m=mulden(q);vec3 c=floor(q-m.xyz);float id=h31(c+3.),id2=h31(c+31.),frei=smoothstep(.745,.79,fbm3(rw*.75+3.)+.05*vn3(rw*7.))*na*(1.-ja);
      {float kr=vn3(rw*31.)*.6+vn3(rw*97.)*.4;surfaceAlbedo=mix(surfaceAlbedo,(anlass(clamp(waerme(p)+.10,0.,1.))*.12+.046)*mulde*(.75+.5*kr)*mix(.35,1.,smoothstep(.0,.05,m.w))*b8,.85*na*(1.-ja));rN*=mix(1.,.80,na);
        if(n8>.01){float sl=dot(rw,vec3(.16,.96,.23))*5.2+.9*vn3(rw*1.3)+.16*vn3(rw*7.),sf=fract(sl),sz=h21(vec2(floor(sl),fract(vGr*37.7)*9.)),fg=smoothstep(.0,.05+pw*8.,min(sf,1.-sf)),ad=abs(vn3(rw*1.15+11.)-.5+.05*(vn3(rw*9.)-.5)),erz=smoothstep(.022+pw*.5,.010,ad)*smoothstep(.42,.60,vn3(rw*2.1+7.));   // laid down in beds, each with its own temper, and veins of ore run across them
          surfaceAlbedo*=mix(vec3(1.),mix(.30,1.,fg)*(.62+.76*sz)*mix(vec3(1.),anlass(sz)*2.6,.40),n8);surfaceAlbedo=mix(surfaceAlbedo,mix(vec3(.50,.40,.30),anlass(.2+.5*sz)*1.6,.45)*(.35+.9*vn3(rw*61.)),erz*n8*.85);rN+=normalize(vec3(.16,.96,.23)+.001)*(sf-.5)*.34*n8*(1.-erz);}
        float n5=(1.-smoothstep(1.4,5.,d))*(1.-ja);if(n5>.01){vec3 sq=(rw*mat3(.80,.36,.48,-.60,.48,.64,.0,-.80,.60)+.055*vec3(vn3(rw*9.),vn3(rw*9.+5.),vn3(rw*9.+9.)))*vec3(7.,26.,9.);sq+=.22*vec3(vn3(rw*43.),vn3(rw*43.+5.),vn3(rw*43.+9.));vec4 s1=mulden(sq);vec3 sc=floor(sq-s1.xyz);float hs=h31(sc+5.),da=.45+.55*step(.42,hs),fu=mix(1.,smoothstep(.0,.05+pw*20.,s1.w),smoothstep(.35,.65,vn3(rw*5.+2.)));vec3 sn=normalize(vec3(h31(sc),h31(sc+3.),h31(sc+7.))-.5);rN+=(sn-N*dot(sn,N))*.14*da*n5-(s1.xyz-N*dot(s1.xyz,N))*.16*fu*n5;surfaceAlbedo*=mix(1.,mix(.90,1.,fu)*(.93+.14*hs)*(.62+.40*vn3(rw*151.)+.40*vn3(rw*vec3(39.,97.,61.))),n5);}}   // what is left of the skin: dull, burnt, with the marks of the fall
      if(frei>.01){
        const vec3 RI[4]=vec3[4](vec3(.57735),vec3(-.57735,.57735,.57735),vec3(.57735,-.57735,.57735),vec3(.57735,.57735,-.57735));
        float ig=fract(vGr*37.7);vec3 fl=normalize(vec3(ig,fract(ig*17.),fract(ig*71.))-.5);float w0=waerme(p)+.08*(id-.5),fuge=smoothstep(.006,.022+pw*2.,m.w),nb=1.-smoothstep(3.,9.,d);
        float ka=vn3(rw*39.+3.)-.5;vec3 an0=anlass(clamp(w0,0.,1.)),sch=mix(vec3(dot(an0,vec3(.3,.6,.1)))*vec3(.95,.97,1.06),an0,.42)*(.115+.03*id2)+.014,nk=(fl-N*dot(fl,N))*.10;int i0=int(ig*3.99);
        for(int i=0;i<2;i++){vec3 r=RI[(i0+i)&3];float u=dot(rw,r)*(i==0?47.:29.)+.20*ka,z=floor(u),lf=abs(u-z-.5),ln=h21(vec2(z,id*91.+float(i)*7.)),s=dot(rw,RI[(i0+i+1)&3])*(2.2+3.*ln)+ln*17.,le=h21(vec2(floor(s),z+id*31.)),fs=fract(s),fw=min(pw*20.,.4),
            br=.05+.20*ln*ln,an=step(i==0?.60:.88,le)*smoothstep(0.,.02+pw*3.,min(fs,1.-fs))*smoothstep(br+fw+.01,br-fw,lf);
          {vec3 an1=anlass(clamp(w0+.22*(ln-.5)+.10*float(i),0.,1.));sch=mix(sch,mix(vec3(.34,.35,.40),an1,.60)*(.12+.30*le*le*le),an*(1.-.6*smoothstep(.15,.4,fw)));}nk+=(r-N*dot(r,N))*(sign(u-z-.5)*smoothstep(br-.06,br,lf)*.40+(ln-.5)*.36)*an*nb;}
        float g=vn3(rw*83.)*.6+vn3(rw*211.)*.4;sch*=(.86+.28*mix(.5,g,nb))*mix(.90,1.,fuge);
        surfaceAlbedo=mix(surfaceAlbedo,sch,frei);rN=mix(rN*.8,nk-normalize(m.xyz-N*dot(m.xyz,N)+1e-4)*(1.-smoothstep(0.,.07,m.w))*.10,frei);rNah=mix(rNah,1.3333,frei);}}}}
  if(fArt.z>2.5){vec3 w=vRuhe*1.15,c0=floor(w)+vec3(h21(floor(w).xy+floor(w).z*7.),h21(floor(w).yz+3.),h21(floor(w).zx+9.));float r0=length(w-c0),wel=sin(r0*46.+3.*vn3(w*2.)),k0=1.-abs(dot(N,normalize(vEyePosition.xyz-p)));surfaceAlbedo=mix(vec3(.010,.009,.014),anlass(fract(r0*1.3+.35*k0))*.34,smoothstep(.30,.75,vn3(w*1.7+4.))*(.35+.65*k0));rN+=normalize(w-c0+1e-4)*wel*.10*(1.-smoothstep(10.,40.,distance(p,vEyePosition.xyz)));}
  else if(fArt.z>.5){float s=clamp(vRuhe.y/fArt.w,0.,1.);if(fArt.z<1.5)surfaceAlbedo=mix(surfaceAlbedo,anlass(clamp(1.02-1.06*s+.22*(n-.5),0.,1.))*(.10+1.15*s*s),.30+.65*s);   // needles of iron: black at the root, tempered to straw at the tip
    else{float id=h21(vec2(floor(vRuhe.y*7.+.5),3.)),top=smoothstep(.55,.85,up),rand=.5+.5*sin(length(fract(p.xz*1.3+p.y)-.5)*26.);float ker=abs(fract(vRuhe.y*1.9+.7*id+.10*n)*2.-1.),nb=1.-smoothstep(14.,50.,distance(p,vEyePosition.xyz));surfaceAlbedo=mix(surfaceAlbedo*(.8+.5*s),anlass(clamp(.12+.80*id+.10*(rand-.5)+.12*(n-.5)-.22*ker*nb,0.,1.))*(.62+.25*rand),max(top*.85,.34+.30*smoothstep(.15,.85,s)*(.4+.6*fine)))*mix(1.,mix(.55,1.12,smoothstep(.02,.22,ker)),nb*(1.-top));}}   // every column cooled at its own pace and has its own colour
  float wet=smoothstep(.40,.05,alt+.3*(n-.5));surfaceAlbedo*=mix(1.,.55,wet);
  float moos=smoothstep(-.6,-3.,alt)*smoothstep(.45,.7,fbm3(p*.9+4.))*max(up,.2);surfaceAlbedo=mix(surfaceAlbedo,mix(vec3(.17,.18,.23),vec3(.36,.16,.09),smoothstep(.45,.55,vn3(p*.5))),moos*.8);
  surfaceAlbedo*=mix(vec3(1.),polton(N,p),.70);rLicht=surfaceAlbedo*kaustik(p,U,fBasis.y)*taucht(alt)*fBasis.z*max(up,0.);
  #ifdef FOG
  rLicht+=(vFogColor+vec3(.004,.02,.022))*pow(1.-abs(dot(N,normalize(vEyePosition.xyz-p))),3.4)*.34*smoothstep(-5.,-24.,alt);
  #endif
  #ifdef FOG
  if(fArt.y>.1)rLicht+=(surfaceAlbedo+.012)*vFogColor*(.42+.25*up)*(1.-.6*fBasis.w);
  if(fArt.z>.5){rLicht+=surfaceAlbedo*vFogColor*(.20+.16*up);if(fArt.z>2.5){vec3 V=normalize(vEyePosition.xyz-p),G=normalize(N+rN*.6),r=reflect(-V,G);float o1=dot(r,U),fr=.07+.93*pow(1.-clamp(dot(G,V),0.,1.),4.);rLicht+=vFogColor*mix(vec3(.30,.20,.26),mix(vec3(1.05,.92,.88),vec3(.50,.80,.76),smoothstep(.05,.6,o1)),smoothstep(-.05,.06,o1))*fr*(1.-wet);}}
  #endif
  }`,
  CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION:'finalIrradiance*=1.7;finalEmissive+=rLicht;if(fArt.y>.5&&fBasis.w>.01){vec3 V=normalize(vEyePosition.xyz-vPositionW);finalEmissive+=mix(vec3(.10,.085,.21),vec3(.05,.16,.15),smoothstep(-.3,.6,dot(normalize(vNormalW),normalize(vPositionW))))*pow(1.-abs(dot(normalize(vNormalW),V)),2.2)*(.35+surfaceAlbedo.g*2.4)*fBasis.w*.25;}',
  CUSTOM_FRAGMENT_UPDATE_METALLICROUGHNESS:'if(fArt.z>2.5)metallicRoughness=vec2(.0,.07);',
  CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR:'finalColor.a=1.;if(fArt.y>.5){\n#ifdef FOG\nfloat dicht=smoothstep(.015,.26,fog);finalColor.rgb-=vFogColor*(1.-dicht+.92*max(dicht-fog,0.)*fBasis.w);finalColor.a=dicht;\n#endif\n}else{'+NACHT('fBasis.w')+'finalColor.a=0.;}'   // islands in the sky let the sky through, so that far ones melt into it
}}
ROCK.fragment.CUSTOM_FRAGMENT_BEFORE_LIGHTS='normalW=normalize(mix(normalW,normalize(vNormalW)*(fArt.z<.5?1.:sign(dot(normalW,vNormalW)+1e-6)),min(1.,rNah*(fArt.z<.5?1.:.75)))+rN);'
ROCK.fragment.CUSTOM_FRAGMENT_DEFINITIONS+=ANLASS+POLTON+`uniform sampler2D tFels;
float scharf(vec3 q,vec3 k,vec3 a,vec3 b){float o=0.;if(k.x>.02)o+=textureGrad(tFels,q.zy,a.zy,b.zy).g*k.x;if(k.y>.02)o+=textureGrad(tFels,q.xz,a.xz,b.xz).g*k.y;if(k.z>.02)o+=textureGrad(tFels,q.xy,a.xy,b.xy).g*k.z;return o;}
vec4 mulden(vec3 q){vec3 i=floor(q-.5),g=vec3(0.);float a=9.,b=9.;for(int n=0;n<8;n++){vec3 c=i+vec3(float(n&1),float((n>>1)&1),float(n>>2)),r=q-c-.5-.52*(vec3(h31(c),h31(c+17.),h31(c+31.))-.5);float d=dot(r,r);if(d<a){b=a;a=d;g=r;}else if(d<b)b=d;}return vec4(g,sqrt(b)-sqrt(a));}   // xyz = from the middle of the nearest hollow, w = 0 on the rim between two
float korn(vec3 p,float f){float g=smoothstep(.75,1.,f);return .62*mix(.5,vn3(p*17.)*.50+mix(.5,vn3(p*49.+7.),f)*.28+mix(.5,vn3(p*151.+3.),g)*.22,f*.5+.5);}`

// Wind on land, current under water.  Every vertex carries wind = (metres its leaf may swing, phase, metres the stem leans here, pace; pace below 0 = under water).
// ro is where the plant is rooted: on a floating mountain its place on the mountain, not in the world, or its random numbers would change with every step of the belt.
// Gusts travel over the land as fronts about 28 m wide, so a meadow or a forest moves in waves and not all at once.  The shadows use the same function.
const WEHEN=PULS+`
attribute vec4 wind;
float gBoe=.4;
float aufzug(float t,float e,float pk){t=eig(t,e);float T=7.+.9*e,p=fract(t/T+e),x=(p-.80)*T;return(x<0.?.46*smoothstep(0.,.80,p):.46*exp(-x*1.7)*cos(x*16.))+.5*pk;}   // how far a clock spring is wound
float kreist(float t,float e,float k,float pk){return eig(t,e)*(k<.05?.115:k<.15?-.19:.31)+e+1.9*pk*(k<.05||k>.15?1.:-1.);}   // the cages of frozen field turn against each other
vec3 wehen(mat4 W,vec3 ro,vec3 pu,vec3 p,float t,vec4 P){                // wind.x below zero: floats along the stem, or swings around it
  vec3 o=W[3].xyz;float s=length(W[1].xyz),y=pu.y;
  vec3 U=normalize(o),E=normalize(WEHT-U*dot(WEHT,U)),S=cross(U,E),d;
  float h=dot(o,WEHT),q=dot(o,QUER),e=fract(sin(dot(ro,vec3(12.9898,78.233,37.719)))*43758.5453)*6.2832,w=wind.w,pk=pulsen(U,P),wx=max(wind.x,0.);
  if(w>0.&&distance(ro,o)>.01){                                // on a floating mountain: it sails, so everything on it streams back like a flag, in slow waves from bow to stern
    vec3 F=normalize(cross(MAGN,U)),Q=cross(U,F),b=normalize(ro);float l=atan(dot(b,MQX),dot(b,MQY))*1304.,z=abs(y),f=l*.24+t*1.15-z*.32+3.*wr(vec2(t*.17,l*.05)),a=f*2.3+wind.y;
    float g=.36+.75*wetter(ro,t).x;vec3 fahne=-F*g+Q*.16*sin(f*.7+1.3);
    d=fahne*wind.z*1.25+(fahne*.55+(Q*.35*sin(a)+U*.28*sin(a*1.21+.8))*(.35+.65*g))*wx;
  }else if(w>0.){
    vec2 wx9=wetter(o,t);float g=gBoe=wx9.x,kn=wr(vec2(t*.23+e*5.,e*23.)),tw=t*w+6.5*wr(vec2(t*.17,e*9.)),k=.12+2.3*kn*kn;E=E*cos(wx9.y*.7)+S*sin(wx9.y*.7);S=cross(U,E);
    float r=tw+e,a=tw*1.7+wind.y+e;
    d=(E*(g+.30*k*sin(r)*(.35+g))+S*.34*k*sin(r*.73+2.)*(.3+g))*wind.z
     +(E*(.55*g+.55*sin(a))+U*.50*sin(a*1.37+1.)+S*.45*cos(a*1.13)+(U*.22+S*.16)*sin(a*3.7+dot(p,vec3(7.,5.,9.))))*wx*(.25+.75*g);
  }else{
    float k=.30+1.35*wr(vec2(t*.083-h*.006,q*.01+3.)),f=t*.85-h*.15+3.6*wr(vec2(t*.13,q*.02+7.)),z=abs(y),a=t*1.15+2.4*wr(vec2(t*.21,e*9.))+wind.y+e*.3-z*1.2;   // the surge of the swell above: now strong, now hardly there
    d=(E*(.22+.85*k*sin(f-z*.75))+S*.42*k*cos(f*.71+e-z*.6))*wind.z+(E*.75*sin(a)+S*.60*cos(a*.83)+U*.30*sin(a*1.31))*wx;
  }
  if(P.w>0.)d*=1.-.94*stille(U,P);
  if(pk!=0.)d+=(U*dot(U,MAGN)-MAGN)*(pk*(wind.z*4.+wx*2.6)+kipp(U,P,.4+.6*e/6.2832)*.42*max(y,0.));
  if(wind.x<-650.){float k=-700.-wind.x,a=kreist(t,e,k,pk),c=cos(a),q=sin(a),z=1.+.045*sin(t*.55+e+k*20.)-.35*max(pk,0.);vec3 r=pu;r.xz=mat2(c,q,-q,c)*r.xz*z;return mat3(W)*(r-pu);}
  if(wind.x<-550.){float a=aufzug(t,e,pk),w=(1.-wind.y/2.4)*a,c=cos(w),q=sin(w);vec2 r=pu.xy-vec2(0.,-600.-wind.x);return mat3(W)*vec3(mat2(c,q,-q,c)*r/(1.+a)-r,0.);}
  if(wind.x<0.&&wind.x>-550.)t=eig(t,e);
  if(wind.x<-450.){float a=-500.-wind.x,z=fract(t*.071+e*.159+wind.y*.043);return normalize(S+E*.35+U*.2*sin(wind.y))*a*s*.6*sin(t*(31.+4.*sin(wind.y*3.)))*(.10+exp(-z*7.)+1.5*max(pk,0.));}   // strings: now and then one is plucked by the wind and rings out
  if(wind.x<-350.)return-mat3(W)*pu;                            // sparks get their place in WIND and throw no shadow
  if(wind.x<-250.){float k=-300.-wind.x,z=.5+.5*sin(t*.42+e-wind.y),m=.42+.68*z*z*(.8+.2*sin(t*.23+e*2.))+.9*max(pk,0.);return W[1].xyz*max(y,0.)*(m-1.)+(E*sin(t*.6+e+wind.y)+S*cos(t*.47+e))*.05*k*k*s*(1.+m);}   // towers of black liquid breathe, from the middle outwards
  if(wind.x<-150.){vec3 n=normalize(pu-vec3(0.,1.,0.));float z=.5+.5*sin(t*1.1-abs(n.y)*7.+dot(n,vec3(1.1,0.,1.7))+e*2.),pol=smoothstep(.25,.95,abs(n.y));return mat3(W)*vec3(n.x*.5,sign(n.y),n.z*.5)*(-200.-wind.x)*(.75*z*z-.30+1.1*max(pk,0.))*pol+mat3(W)*vec3(0.,.06*sin(t*.7+e),0.);}   // spikes of a drop rise and fall in waves
  if(wind.x<-50.){float a=(-wind.x-100.)*(1.5*wr(vec2(t*.17+e*5.,e*13.))+.8*wr(vec2(t*.43+e,e*29.))-1.15)+pk*2.4,c=cos(a)-1.,q=sin(a);d+=mat3(W)*vec3(pu.x*c+pu.z*q,0.,pu.z*c-pu.x*q)/s;}
  else if(wind.x<0.)d+=W[1].xyz/s*(-1.-wind.x)*(1.9*wr(vec2(t*.21+wind.y*1.7,e*11.))+1.1*wr(vec2(t*.53+e*3.,wind.y*5.+e*7.))-1.5+3.*pk);
  float l=max(abs(y),.05);d-=U*sign(y)*min(dot(d,d)/(2.*l),.45*l);   // a bent stem does not grow longer
  return d*s;}`
// A pane of ice: colours of a thin skin, in rings from the rim inwards, clear in the middle
const EISHAUT=t=>`float k=abs(dot(normalize(vNormalW),normalize(vEyePosition.xyz-vPositionW))),e=vColor.r,firn=step(vColor.b,.03),d=e*(1.5+vColor.g)+.55*fbm3(vPositionW*vec3(.35))+.05*sin(${t}*.6+vColor.g*20.)-.45*(1.-k)+2.*vPuls;
    vec3 f=.5+.5*cos(6.2832*(d*vec3(1.,1.16,1.38)+vec3(.02,.12,.30)));float zunge=vn3(normalize(vPositionW)*1304.*2.+vColor.b*.9),reif=smoothstep(.43,.29,vColor.b+.09*(vn3(vPositionW*3.7)-.5)),fuss=smoothstep(.76,.33,vColor.b-.24*(zunge-.5)+.05*(vn3(vPositionW*vec3(2.1))-.5)),wachs=.5+.5*sin(e*31.+vColor.g*20.+2.4*vn3(vPositionW*vec3(1.3)));float bre=.030+.075*vn3(vPositionW*vec3(1.1)+vColor.g*7.),fas=smoothstep(bre*2.6,bre*2.2,e)*smoothstep(bre*.6,bre,e)*(1.-firn);gKante=pow(smoothstep(bre,.0,e),1.6)*(1.-firn)*(.25+.75*step(.45,vn3(vPositionW*vec3(2.3)+3.)));surfaceAlbedo=mix(mix(vec3(.80,.86,.92),f*vec3(.92,.86,1.),.52)*(.36+.52*vColor.g),mix(vec3(.022,.060,.100),vec3(.10,.20,.28),smoothstep(.30,.72,fbm3(vPositionW*vec3(5.1))))*(.72+.45*vn3(vPositionW*vec3(23.))),reif);surfaceAlbedo=mix(surfaceAlbedo,mix(vec3(.12,.24,.34),vec3(.50,.62,.72),fbm3(vPositionW*vec3(2.7)))*(.84+.14*wachs+.36*vn3(vPositionW*vec3(11.))),fuss*(1.-reif)*.85);gEis=clamp(.97*fuss*(2.-fuss)+.75*reif*smoothstep(.25,.75,vn3(vPositionW*4.3)+.45*reif-.1)+.26+.75*pow(1.-k,2.5)+.75*smoothstep(.12,.0,e)+.16*smoothstep(.35,1.,sin(d*18.)),0.,.96);float nb=1.-smoothstep(3.,16.,distance(vPositionW,vEyePosition.xyz));if(nb>.01&&firn<.5){float li=sin(e*150.+vColor.b*9.+3.*vn3(vPositionW*vec3(1.7))),sp=abs(vn3(vPositionW*vec3(1.9)+vColor.g*9.)-.5),sq0=abs(vn3(vPositionW*vec3(5.3)+3.)-.5),ri=smoothstep(.022,.002,sp)+.6*smoothstep(.030,.004,sq0)*step(.5,vn3(vPositionW*vec3(.9)));surfaceAlbedo=surfaceAlbedo*mix(1.,.74+.34*smoothstep(-.2,.9,li),nb)+vec3(.30,.42,.48)*ri*nb*.8;gEis=clamp(gEis+(.30*ri+.10*smoothstep(.5,1.,li))*nb,0.,.97);}   // close by it shows how it grew: a line for every night, and the cracks of its own weight
    if(firn<.5){surfaceAlbedo*=1.-.38*fas;gEis=min(.97,gEis+.4*fas);float ta=dot(vPositionW,normalize(vec3(.3,.8,-.5)+vColor.g*vec3(.5,-.4,.7)))*.23+.09*vn3(vPositionW*vec3(1.7)),spr=smoothstep(.007,.001,abs(fract(ta)-.5))*step(.62,h31(vec3(floor(ta),floor(vColor.g*40.),3.)))*smoothstep(.40,.55,vn3(vPositionW*vec3(.45)+7.));surfaceAlbedo+=vec3(.34,.46,.52)*spr;gEis=min(.97,gEis+.5*spr);}   // the ground edge of a pane: dark where one looks into its thickness, bright where it has splintered, and long cracks across it
    if(firn>.5){float fl=fbm3(vPositionW*2.1);surfaceAlbedo=mix(vec3(.10,.17,.25),vec3(.50,.55,.62),smoothstep(.30,.62,fl))*(.75+.5*vn3(vPositionW*vec3(19.)));gReif=1.;gEis=1.;}`
// Light that has passed through something thin takes its colour along, as through stained glass.  Babylon lets it through white.
const BUNTGLAS='\n#ifdef SS_TRANSLUCENCY\nfinalDiffuse=max(vec3(0.),finalDiffuse+diffuseTransmissionBase*vLightingIntensity.x*(min(surfaceAlbedo*2.8,vec3(1.4))-1.));\n#endif\n'
const MATT='if(gEis>=0.){finalIrradiance*=1.+.55*gReif;vec3 so=light0.vLightDiffuse.rgb;\n#ifdef LIGHT1\nso+=light1.vLightDiffuse.rgb;\n#endif\nfinalEmissive+=surfaceAlbedo*so*.20*gReif;finalRadianceScaled/=1.+.75*max(finalRadianceScaled.r,max(finalRadianceScaled.g,finalRadianceScaled.b));finalSpecularScaled/=1.+.75*finalSpecularScaled.g;finalRadianceScaled=mix(finalRadianceScaled,dot(finalRadianceScaled,vec3(.30,.50,.20))*vec3(.60,.98,1.20),.86);finalEmissive+=so*(vec3(.05,.09,.11)+.10*surfaceAlbedo)*gKante;}'
// the pages of the walking book
export const SEITE={vertex:{CUSTOM_VERTEX_DEFINITIONS:NOISE+WEHEN+'\nvarying float vPuls;',CUSTOM_VERTEX_MAIN_END:'vPuls=pulslicht(normalize(finalWorld[3].xyz),sPuls);'},fragment:{
  CUSTOM_FRAGMENT_DEFINITIONS:NOISE+'\nvarying float vPuls;float gEis=-1.,gReif=0.,gKante=0.;',
  CUSTOM_FRAGMENT_UPDATE_METALLICROUGHNESS:'metallicRoughness=mix(metallicRoughness,vec2(0.,.8),gReif);',
  CUSTOM_FRAGMENT_UPDATE_ALPHA:'if(gEis>=0.){alpha=gEis;\n#ifdef ALPHATEST\nif(gEis<.9)discard;\nalpha=1.;\n#endif\n}',
  CUSTOM_FRAGMENT_UPDATE_ALBEDO:`{${EISHAUT('sTakt.x')}}`,
  CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION:MATT
}}
const GLIMM='smoothstep(.45,1.3,vColor.r)'                      // at night the tips glimmer, and a slow wave of light runs through them
export const WIND={vertex:{
  CUSTOM_VERTEX_DEFINITIONS:NOISE+ANLASS+'\n'+WEHEN+'\nvarying float vWarm,vPuls,vWeg,vBoe;varying vec2 vNach;varying float vStaub;',
  CUSTOM_VERTEX_UPDATE_NORMAL:'{float a=wt.x*abs(wind.w)*1.7+wind.y;normalUpdated=normalize(normalUpdated+clamp(wind.x*1.6,0.,.30)*vec3(sin(a),.4*cos(a*1.4),cos(a*1.13)));}',   // leaves glint as they turn
  CUSTOM_VERTEX_UPDATE_WORLDPOS:`
  {vec3 o=finalWorld[3].xyz,ro=o;
#ifdef INSTANCES
  ro=world3.xyz;
#endif
  float zz=fract(sin(dot(ro,vec3(5.13,9.71,2.37)))*917.3)-.5;vWarm=wenden(waerme(ro),gewendet(normalize(o),wPuls,zz));vWarm=.10+abs(vWarm-.10+.24*(fract(sin(dot(ro,vec3(3.17,7.91,5.33)))*1731.7)-.5)+.17*(sin(dot(ro,vec3(.083,.047,-.061)))+sin(dot(ro,vec3(-.052,.091,.044))+1.7)))+.05*sin(wind.y*3.);vStaub=dot(worldPos.xyz-ro,normalize(o));worldPos.xyz+=wehen(finalWorld,ro,positionUpdated,position,wt.x,wPuls);vWeg=wind.y+13.*fract(sin(dot(ro,vec3(12.9898,78.233,37.719)))*43758.5453);vPuls=pulslicht(normalize(o),wPuls)*smoothstep(.0,2.2,abs(positionUpdated.y)*length(finalWorld[1].xyz));vNach=nachglut(normalize(o),wPuls);vBoe=2.*min(gBoe,1.)-1.;
  if(wt.x-wTritt0.w<2.6&&distance(worldPos.xyz,wTritt0.xyz)<18.)vPuls+=1.05*smoothstep(.3,.9,wt.z)*max(stromschritt(worldPos.xyz,wt.x,wTritt0),max(stromschritt(worldPos.xyz,wt.x,wTritt1),stromschritt(worldPos.xyz,wt.x,wTritt2)));   // it climbs whatever grows there.   the same gust that bends it lets it flash up
  if(wLast0.w>0.){vec3 U=normalize(o);float h=dot(worldPos.xyz-ro,U);if(h>0.&&h<2.5){vec4 L[4]=vec4[4](wLast0,wLast1,wLast2,wLast3);for(int i=0;i<4;i++)if(L[i].w>0.){vec3 v=worldPos.xyz-L[i].xyz;v-=U*dot(v,U);float l=length(v),k=smoothstep(L[i].w,L[i].w*.35,l);worldPos.xyz+=k*(v/max(l,.05)*min(h,.5)*.7-U*h*.78);}}}   // herbs lie down under whatever weighs on them
  if(wind.x>0.&&wind.w>0.){vec3 v=worldPos.xyz-wEye.xyz;float l=length(v);worldPos.xyz+=v/max(l,.05)*1.5*pow(max(0.,1.-l/2.4),1.3);}   // leaves in front of the eyes bend aside
  if(wind.x<-650.){float a=kreist(wt.x,fract(sin(dot(ro,vec3(12.9898,78.233,37.719)))*43758.5453)*6.2832,-700.-wind.x,pulsen(normalize(o),wPuls)),c=cos(a),q=sin(a);vec3 n=normalUpdated;n.xz=mat2(c,q,-q,c)*n.xz;vNormalW=normalize(mat3(finalWorld)*n);}
  else if(wind.x<-550.){float w=(1.-wind.y/2.4)*aufzug(wt.x,fract(sin(dot(ro,vec3(12.9898,78.233,37.719)))*43758.5453)*6.2832,pulsen(normalize(o),wPuls)),c=cos(w),q=sin(w);vec3 n=normalUpdated;n.xy=mat2(c,q,-q,c)*n.xy;vNormalW=normalize(mat3(finalWorld)*n);}
  else if(wind.x<-450.){vec3 v=worldPos.xyz-wEye.xyz;float k=smoothstep(6.,2.,length(v-normalize(o)*dot(v,normalize(o))));worldPos.xyz+=normalize(cross(normalize(o),v))*(-500.-wind.x)*k*.5*sin(wt.x*(31.+4.*sin(wind.y*3.))+wind.y)*(.4+.6*sin(wt.x*1.7+wind.y*2.));
    float e=fract(sin(dot(ro,vec3(12.9898,78.233,37.719)))*43758.5453),T=4.6+2.2*e,z=fract(wt.x/T+e*7.-wind.y*.030/T)*T,a=exp(-z*1.5),k0=-500.-wind.x;worldPos.xyz+=normalize(finalWorld[2].xyz)*k0*1.5*a*sin(wt.x*27.+wind.y)*length(finalWorld[1].xyz);vPuls=max(vPuls,a*a*k0*9.);}   // and they answer whoever walks between the poles, and left alone they are plucked one after the other, and light runs up with the sound
#ifdef VERTEXCOLOR
  if(wind.x<-350.&&wind.x>-450.){                              // a spark climbs between two horns and tears at the top
    float g=1.-wind.y/2.4,nr=floor(g*.1),yi=g-nr*10.-2.,s=color.r,tu=color.g*6.2832-3.1416,x0=color.b*4.-2.,e=fract(sin(dot(ro,vec3(12.9898,78.233,37.719)))*43758.5453),z=-400.-wind.x,q=wt.x/(1.7+.9*fract(e*7.+nr*.37))+e*9.+nr*.61,n=floor(q),f=fract(q)*1.3-z*.35,u=positionUpdated.x,h=pow(clamp(f,0.,1.),1.4),sp=.09+.62*pow(h,1.9),zt=floor(wt.x*22.);
    float an=step(0.,f)*step(f,1.)*step(.12,fract(sin(n*12.9+e*78.+nr*3.)*4375.5)),k=1.-u*u;vec2 j=(vec2(vn(vec2(u*2.6+zt*3.1,nr+zt*.7)),vn(vec2(u*2.6+zt*5.3,9.+zt)))-.5)*.8+.28*(vec2(vn(vec2(u*9.+zt,3.)),vn(vec2(u*9.-zt,5.)))-.5);
    float a=u*sp,b=j.x*k*(.10+.45*h),c=cos(tu),d=sin(tu),dick=max(1.,distance(o,wEye.xyz)*.11);vec3 P=vec3(x0+(a*c-b*d)*s,(.42+2.5*h+k*(.05+.55*h)+j.y*k*(.08+.35*h))*s,-(yi+(a*d+b*c)*s))+vec3(0.,positionUpdated.yz)*dick*(.6+.8*s);
    worldPos=finalWorld*vec4(an>.5?P:vec3(x0,-.2,-yi),1.);vWarm=.6+.5*fract(zt*.37);}
#endif
  if(wind.x<-250.&&wind.x>-350.){vec3 v=wEye.xyz-worldPos.xyz;float l=length(v),k=clamp(-300.-wind.x,0.,1.);v-=normalize(o)*dot(v,normalize(o));worldPos.xyz+=v/max(l,.5)*sqrt(k)*.36*max(positionUpdated.y,0.)*smoothstep(17.,5.,l)*length(finalWorld[1].xyz);}   // and bow to whoever stands at the pool
  if(wt.w>0.){float k=smoothstep(wt.w,wt.w*.80,distance(o,wEye.xyz));worldPos.xyz=mix(o,worldPos.xyz,k);}}`   // plants shrink into the ground at the edge of their range instead of popping
},fragment:{                                                   // wt.z: how much it is night, wt.y: 0 = bark, 1 = leaf, 2 = keeps its own colour
  CUSTOM_FRAGMENT_DEFINITIONS:NOISE+ANLASS+POLTON+WETTER+`
varying float vWarm,vPuls,vWeg,vBoe;varying vec2 vNach;varying float vStaub;float gEis=-1.,gReif=0.,gKante=0.;
float figur(vec2 q,float n){float a=fract(sin(n*91.7)*4375.5),b=fract(sin(n*37.3+2.)*7575.5),i=1.+floor(a*3.),j=i+1.+floor(b*3.),p=3.14159;   // figures of a humming plate
  if(fract(a*7.)<.6)return abs(cos(i*p*q.x)*cos(j*p*q.y)+(fract(b*5.)<.5?-1.:1.)*cos(j*p*q.x)*cos(i*p*q.y));float r=length(q),w=atan(q.y,q.x);return abs(cos((j+1.)*w)*smoothstep(0.,.5,r)*.9+cos(p*(i+.6)*r)*1.1);}`,
  CUSTOM_FRAGMENT_UPDATE_METALLICROUGHNESS:'metallicRoughness=mix(metallicRoughness,vec2(0.,.8),gReif);',
  CUSTOM_FRAGMENT_UPDATE_ALPHA:'if(gEis>=0.){alpha=gEis;\n#ifdef ALPHATEST\nif(gEis<.9)discard;\nalpha=1.;\n#endif\n}',
  CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR:NACHT('wt.z'),
  CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION:MATT+BUNTGLAS+'if(gKante>0.&&wt.z>.01)finalEmissive+=gKante*wt.z*mix(vec3(.05,.34,.40),vec3(.26,.12,.62),vColor.g)*(.25+1.3*pow(.5+.5*sin(vPositionW.y*.35+vPositionW.x*.2+vPositionW.z*.27-eigo(wt.x,vPositionW)*.6),6.));if(wt.y>.9&&wt.y<3.5&&abs(wt.y-2.)>.1&&gEis<0.){finalDiffuse.g=min(finalDiffuse.g,.76*max(finalDiffuse.r,finalDiffuse.b));finalIrradiance.g=min(finalIrradiance.g,.70*max(finalIrradiance.r,finalIrradiance.b));finalRadianceScaled.g=min(finalRadianceScaled.g,.80*max(finalRadianceScaled.r,finalRadianceScaled.b));}if(abs(fract(wt.y)-.05)<.02){float nv=abs(dot(normalize(vNormalW),normalize(vEyePosition.xyz-vPositionW)));float hm=max(finalEmissive.r,max(finalEmissive.g,finalEmissive.b));finalEmissive*=mix(1.,(.015+.13*nv*nv+1.5*pow(nv,9.))*min(1.,3.2/max(hm,.01)),smoothstep(.02,.004,fwidth(nv)));}if(wt.y>1.1&&wt.y<1.4){float wach=.30+.70*(1.-wt.z);if(wt.z>.02)wach+=1.6*pow(.5+.5*sin(dot(vPositionW,vec3(.062,.040,-.051))+.4*sin(dot(vPositionW,vec3(-.031,.047,.022)))+vWeg*.3-eigo(wt.x,vPositionW)*.55),11.)+exp(-dot(vPositionW-vEyePosition.xyz,vPositionW-vEyePosition.xyz)/26.);finalEmissive+=vec3(1.,.30,.05)*max(0.,vColor.r-2.)*2.2*wach*mix(1.,step(.62,fract(vWeg*.411)),wt.z);finalDiffuse/=1.+.5*max(finalDiffuse.r,max(finalDiffuse.g,finalDiffuse.b));finalSpecularScaled*=.5;if(wt.z>.02){float z=fract(vWeg*.173),la=pow(.5+.5*sin(dot(vPositionW,vec3(.062,.040,-.051))+.4*sin(dot(vPositionW,vec3(-.031,.047,.022)))+vWeg*.3-eigo(wt.x,vPositionW)*.55),11.)+.55*exp(-dot(vPositionW-vEyePosition.xyz,vPositionW-vEyePosition.xyz)/26.);finalEmissive+=mix(vec3(.06,.42,.50),vec3(.40,.16,.86),smoothstep(.35,.75,z))*'+GLIMM+'*(.02+1.9*la)*step(.70,fract(vWeg*.733))*wt.z;}}if(wt.y>8.5)finalRadianceScaled*=mix(vec3(.42,.16,.38),vec3(1.),vColor.b);if(wt.y>7.5&&wt.y<8.5)finalEmissive=vec3(3.4,2.5,8.5)*vWarm;if(wt.y>5.5&&wt.y<6.5){float z=fract(vWeg*.021-wt.x*.11);finalEmissive+=vec3(.45,.62,1.30)*(smoothstep(.965,.985,z)*smoothstep(1.,.985,z))*1.6+surfaceAlbedo*vec3(.30,.18,.22)*.5;}if(vNach.x>.004)finalEmissive+=(surfaceAlbedo*1.5+anlass(clamp(vNach.y*1.15+.25*(vWarm-.5),0.,1.))*(.10+.55*pow(1.-abs(dot(normalize(vNormalW),normalize(vEyePosition.xyz-vPositionW))),2.)))*vNach.x*.38;if(vPuls>.01)finalEmissive+=vec3(.50,.34,1.25)*vPuls*(.10+1.9*pow(max(0.,1.-abs(vn3(vPositionW*4.3+vec3(0.,wt.x*2.1,0.)+.8*vn3(vPositionW*11.))-.72)*8.),2.)+.5*pow(1.-abs(dot(normalize(vNormalW),normalize(vEyePosition.xyz-vPositionW))),3.));',
  CUSTOM_FRAGMENT_UPDATE_ALBEDO:`{float l=dot(surfaceAlbedo,vec3(.30,.55,.15));
  if(wt.y<.5)surfaceAlbedo=mix(vec3(.50,.50,.70),vec3(.92,.56,.56),smoothstep(.42,.62,vn3(vPositionW*.9)))*l*1.15;
  else if(wt.y>1.1&&wt.y<1.4){float bo=.5+.5*vBoe;float k=abs(dot(normalize(vNormalW),normalize(vEyePosition.xyz-vPositionW)));surfaceAlbedo=anlass(min(vWarm,.74)-.05*bo*bo*bo+.32*(vColor.g-.42)-.14*(1.-k)*(1.-k))*(.03+1.25*min(vColor.r,1.9))*(.84+.22*bo*bo*bo)*(1.-.32*step(.5,fract(vColor.g*13.))*smoothstep(.5,.15,fwidth(vColor.g*13.)));if(vColor.b<.99)surfaceAlbedo=mix(mix(vec3(.10,.17,.30),vec3(.50,.66,.86),clamp(vColor.r*2.,0.,1.))*(.66+.55*(1.-k)*(1.-k))*mix(1.,.74+.52*vn3(vPositionW*vec3(31.,90.,31.)),smoothstep(9.,3.,distance(vPositionW,vEyePosition.xyz)))*(.88+.24*bo*bo*bo),surfaceAlbedo,vColor.b);}   // what covers the ground: light and temper come from the shape
  else if(wt.y<1.5){float k=abs(dot(normalize(vNormalW),normalize(vEyePosition.xyz-vPositionW)));surfaceAlbedo=anlass(vWarm+.30*(l-.16)-.16*(1.-k)*(1.-k))*(.30+4.2*l);}
#ifdef MAINUV1
  else if(wt.y>2.5&&wt.y<3.5){float k=abs(dot(normalize(vNormalW),normalize(vEyePosition.xyz-vPositionW))),t=1.-fract(vMainUV1.y*4.);   // a skin runs through all the colours of heated steel, from the rim inwards
    surfaceAlbedo=anlass(max(.86-1.15*abs(vWarm-.86),.12)-.17+.34*t+.06*(vn3(vPositionW*1.7)-.5)-.16*(1.-k)*(1.-k))*(.35+3.4*l);
    float na=smoothstep(11.,3.,distance(vPositionW,vEyePosition.xyz));if(na>.01){float ad=pow(1.-abs(2.*vn3(vPositionW*2.7+2.*vn3(vPositionW*1.3))-1.),9.)+.7*pow(1.-abs(2.*vn3(vPositionW*7.9+5.)-1.),8.),po=vn3(vPositionW*31.);surfaceAlbedo*=mix(1.,(1.-.50*min(ad,1.))*(.72+.56*po)*(1.-.55*smoothstep(.80,.90,vn3(vPositionW*11.+3.)+.12*po)),na);}}
#endif
  if(wt.y<2.4&&vStaub<.7&&abs(wt.y-1.25)>.2){float fu=smoothstep(.55,.03,vStaub+.5*(vn3(vPositionW*vec3(5.3))-.5));surfaceAlbedo=mix(surfaceAlbedo,surfaceAlbedo*.30+vec3(.055,.034,.036)*(.5+vn3(vPositionW*vec3(37.))),fu*.85);}   // dust of the ground has climbed the foot
  if(wt.y>8.5){                                                // a plate that hums: dust gathers along the lines that stand still. After a while the tone changes and it dances to a new figure
    vec2 q=(vColor.rg-.5)*2.;float z=wt.x/11.+fract(vWeg*.731)*9.,n=floor(z),f=fract(z),um=smoothstep(.86,.97,f),tanz=smoothstep(.80,.86,f)*smoothstep(1.,.95,f),r=length(q),l=mix(figur(q,n+floor(vWeg*7.)),figur(q,n+1.+floor(vWeg*7.)),um);
    vec2 q1=mat2(.80,.60,-.60,.80)*q,q2=mat2(.28,.96,-.96,.28)*q;float px=fwidth(q.x)+fwidth(q.y),nk=1.-smoothstep(.002,.008,px),korn=.5*vn3(vec3(q1*57.,3.))+.5*mix(.5,vn3(vec3(q2*149.,9.)),nk),sand=mix(.5,vn3(vec3(q1*331.,5.))*.6+vn3(vec3(q2*587.,8.))*.4,1.-smoothstep(.0008,.003,px)),kw=fwidth(l)+.05,
      st=mix(smoothstep(kw,-kw,l+.16*(korn-.5)+.22*(sand-.5)-.13)*(.72+.56*sand)+.55*smoothstep(.60,.78,sand+.10*korn)*smoothstep(.50,.10,l)*nk,smoothstep(.50,.72,.5*vn3(vec3(q1*31.,wt.x*7.))+.5*vn3(vec3(q2*83.,wt.x*9.))),tanz)*step(.5,vColor.b)*smoothstep(1.,.93,r);st=min(st,1.);   // grains, not paint: thick where the plate stands still, single ones beside it
    vec3 pl=anlass(.76-.74*r*r+.18*(vWarm-.4)+.05*(korn-.5))*(.40+.20*korn+.16*sin(r*210.+3.*korn)*nk*smoothstep(.02,.1,r))*mix(.22,1.,vColor.b);gReif=st;surfaceAlbedo=mix(pl,vec3(.80,.83,.90)*(.45+.75*sand),st);}
  else if(wt.y>7.5)surfaceAlbedo=vec3(0.);
  else if(wt.y>6.5){float k=abs(dot(normalize(vNormalW),normalize(vEyePosition.xyz-vPositionW))),d=1.7*(1.-k)+.9*fbm3(vPositionW*.9+vec3(0.,wt.x*.05,0.));surfaceAlbedo=mix(surfaceAlbedo,(.5+.5*cos(6.2832*(d*vec3(1.,1.18,1.42)+vec3(.05,.30,.55))))*vec3(.62,.40,.70),.55*smoothstep(.72,.10,k)*smoothstep(.35,.62,fbm3(vPositionW*.55+3.)));}   // a film of petrol on the black liquid
  else if(wt.y>5.5)surfaceAlbedo=surfaceAlbedo*(.75+.5*vn3(vPositionW*5.));
  else if(wt.y>4.5){${EISHAUT('wt.x')}}
  else if(wt.y>3.5){float k=abs(dot(normalize(vNormalW),normalize(vEyePosition.xyz-vPositionW))),e=vColor.r;    // every step of the bismuth wears one colour of the oxide, and it shifts with the angle of view
    float t=abs(fract(vColor.g*.5+.5*vWarm)*2.-1.);surfaceAlbedo=anlass(.17+.80*t+.10*(vn3(vPositionW*3.)-.5)-.30*(1.-k)*(1.-k))*(.92+.60*smoothstep(.10,.0,e))*(.80+.35*vn3(vPositionW*vec3(1.9)));}
  if(wt.y>.5&&wt.y<3.6&&abs(wt.y-1.25)>.1){float na=distance(vPositionW,vEyePosition.xyz);if(na<1.25&&fract(52.9829*fract(dot(floor(gl_FragCoord.xy),vec2(.06711,.00584))))>smoothstep(.95,1.25,na))discard;}   // no leaf stands like a wall before the eyes
  if(wt.y<3.6||wt.y>8.5)surfaceAlbedo*=mix(vec3(1.),polton(zugewandt(normalize(vNormalW),vEyePosition.xyz-vPositionW),vPositionW),.80);}`
}}
// The discs of the compass turf, drawn on a bowl of a few triangles: pleats like a folded fan, rings of temper colour, two rows of holes and an edge where every pleat ends in its own small bow.
export const SCHEIBE={vertex:{...WIND.vertex,CUSTOM_VERTEX_DEFINITIONS:WIND.vertex.CUSTOM_VERTEX_DEFINITIONS+'varying vec2 vPlatz;',CUSTOM_VERTEX_UPDATE_WORLDPOS:WIND.vertex.CUSTOM_VERTEX_UPDATE_WORLDPOS+'\n#ifdef VERTEXCOLOR\nvPlatz=(color.ba-.5)/.45;\n#endif\n'},   // Babylon drops the alpha of a vertex colour
 fragment:{...WIND.fragment,CUSTOM_FRAGMENT_DEFINITIONS:WIND.fragment.CUSTOM_FRAGMENT_DEFINITIONS+'\nvarying vec2 vPlatz;float gRand=0.;',CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION:WIND.fragment.CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION.replace(GLIMM,'gRand'),CUSTOM_FRAGMENT_UPDATE_ALBEDO:`{vec2 q=vPlatz;float rd=length(q),px=length(fwidth(q))*.7,bo=.5+.5*vBoe,k=abs(dot(normalize(vNormalW),normalize(vEyePosition.xyz-vPositionW))),hell=vColor.r;
  if(rd>1.3)surfaceAlbedo=anlass(min(vWarm,.74)+.35)*.12*hell;                       // the crumbs around its foot
  else{float e=fract(vWeg*1.37),e2=fract(vWeg*3.71),n=20.+floor(e*4.)*5.,w=atan(q.y,q.x),s=w*n/6.28319+.012*n*sin(rd*7.+e*6.),fein=smoothstep(.55,.16,n/6.28319*px/max(rd,.05)),falte=mix(.5,abs(fract(s)-.5)*2.,fein);   // falte: 1 on the ridge of a pleat, 0 in the fold
    float R=1.-.07*(1.-sqrt(max(0.,1.-falte*falte*.96)))-.03*sin(w*3.+e*9.)-.02*sin(w*5.+e2*9.);if(rd>R)discard;
    float reihe=rd<.70?(rd-.58)/.075:(rd-.80)/.070,loch=length(vec2(falte*1.55,reihe));if(e2>.35&&fein>.5&&loch<1.)discard;
    float rand=smoothstep(.055+px,.02,R-rd),saum=e2>.35?fein*smoothstep(1.55,1.05,loch):0.,ring=.5+.5*sin(rd*31.+e*20.+.8*sin(w*2.+e*7.));
    float t=clamp(vWarm,.16,.88)+.24*(vColor.g-.42)+.24*(1.-pow(rd,1.5))-.14*rd*rd+.07*(ring-.5)*smoothstep(.12,.03,px)-.20*bo*bo*bo+.16*(1.-k)*(1.-k);
    surfaceAlbedo=anlass(mix(t,max(t-.30,.04),max(rand,saum*.7)))*(.05+hell*(.30+.62*falte*falte+.22*rd)+(rand*.85+saum*.35)*hell)*(.80+.60*bo*bo*bo);surfaceAlbedo*=.86+.28*vn3(vec3(q*9.,e*40.));gRand=(rand*1.1+saum*.8+.10*falte*falte*(1.-rd))*hell;}surfaceAlbedo*=mix(vec3(1.),polton(zugewandt(normalize(vNormalW),vEyePosition.xyz-vPositionW),vPositionW),.90);}`}}
// The shadow of a moving tree moves with it: Babylon's own shadow program plus the wind.
export function windschatten(schatten,zeit,puls){
  const V=ShaderStore.ShadersStore,zeile='vec4 worldPos=finalWorld*vec4(positionUpdated,1.0);'
  if(!V.shadowMapVertexShader.includes(zeile))throw new Error('Babylon hat den Schatten-Shader geändert')
  V.windSchattenVertexShader=V.shadowMapVertexShader.replace('#define CUSTOM_VERTEX_DEFINITIONS',WEHEN+'\nuniform float windZeit;uniform vec4 windPuls;').replace(zeile,zeile+'\n{vec3 ro=finalWorld[3].xyz;\n#ifdef INSTANCES\nro=world3.xyz;\n#endif\nif(wind.w!=0.&&wind.x+wind.z!=0.)worldPos.xyz+=wehen(finalWorld,ro,positionUpdated,position,windZeit,windPuls);}')
  V.windSchattenPixelShader=V.shadowMapPixelShader
  schatten.customShaderOptions={shaderName:'windSchatten',attributes:['wind'],uniforms:['windZeit','windPuls']}
  schatten.onBeforeShadowMapRenderObservable.add(e=>{e.setFloat('windZeit',zeit());e.setFloat4('windPuls',...puls)})
}
// Fine hide: bump and colour grain in the rest pose, so it sticks to the moving skin at any distance.
export const HAUT={vertex:{CUSTOM_VERTEX_DEFINITIONS:'varying vec3 vRuhe;',CUSTOM_VERTEX_MAIN_BEGIN:'vRuhe=position;'},fragment:{
  CUSTOM_FRAGMENT_DEFINITIONS:NOISE+ANLASS+CAUSTIC+`varying vec3 vRuhe;vec3 hLicht,hFarbe;float hTon,hFern;
float narbe(vec3 p){vec3 i=floor(p),f=fract(p);float a=9.,b=9.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){vec3 g=vec3(x,y,z);vec3 o=vec3(h31(i+g),h31(i+g+57.),h31(i+g+113.));float d=dot(g+o-f,g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return sqrt(b)-sqrt(a);}`,
  CUSTOM_FRAGMENT_UPDATE_ALBEDO:`{float w=fwidth(vRuhe.x)+fwidth(vRuhe.y)+fwidth(vRuhe.z);hFern=smoothstep(.6,.12,w*hArt.x);hTon=0.;
  if(hFern>.01){hTon=smoothstep(.0,.30,narbe(vRuhe*hArt.x))*.75+.25*vn3(vRuhe*hArt.x*3.3);surfaceAlbedo*=mix(1.,.62+.50*hTon,hFern*hArt.y);}
  {float k=1.-abs(dot(normalize(vNormalW),normalize(vEyePosition.xyz-vPositionW))),l=dot(surfaceAlbedo,vec3(.3,.5,.2));surfaceAlbedo=mix(surfaceAlbedo,anlass(clamp(.12+.95*k+.35*(vn3(vRuhe*2.3)-.5),0.,1.))*(.22+1.5*l),.46*smoothstep(.12,.85,k)*smoothstep(.012,.05,l));}   // a thin skin of oxide: towards the edge every hide shimmers in the colours of heated steel
  hFarbe=surfaceAlbedo;}`,
  CUSTOM_FRAGMENT_BEFORE_LIGHTS:`{vec3 U=normalize(vPositionW),dpx=dFdx(vPositionW),dpy=dFdy(vPositionW),r1=cross(dpy,normalW),r2=cross(normalW,dpx);float det=dot(dpx,r1);
    vec3 gr=sign(det)*(dFdx(hTon)*r1+dFdy(hTon)*r2);normalW=normalize(abs(det)*normalW-hArt.z*hFern/hArt.x*gr+1e-12);
    hLicht=hFarbe*kaustik(vPositionW,U,hBasis.y)*taucht(length(vPositionW)-hBasis.x)*hBasis.z*max(dot(normalW,U),0.);
    #ifdef FOG
    hLicht+=((vFogColor+vec3(.004,.02,.022))*pow(1.-abs(dot(normalW,normalize(vEyePosition.xyz-vPositionW))),2.2)*2.8+hFarbe*vec3(.10,.17,.22))*smoothstep(-5.,-24.,length(vPositionW)-hBasis.x);
    #endif
    }`,
  CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION:'finalIrradiance*=1.7;finalEmissive+=hLicht;'
}}

// Open water.  Real swell moves the surface near the player, breakers run up the beach, foam streaks drift with the wind.
// two directions across the axis of the field, 60 degrees apart
const[A1,A2]=(()=>{const e=Vector3.Cross(new Vector3(0,1,0),MAG).normalize(),n=Vector3.Cross(MAG,e);return[0,60].map(w=>{const a=w*Math.PI/180;return e.scale(Math.cos(a)).add(n.scale(Math.sin(a))).asArray().map(x=>x.toFixed(6)).join(',')})})()
// The sea is combed: along the lines of the field the magnetic liquid stands in long ridges, each with swellings that wander along it.  Gives height and slope across.
const FURCHE=`
vec2 furche(vec3 p,float t){vec3 U=normalize(p);float m=dot(U,MAGN),v=asin(m)*1304.,az=atan(dot(p,MQY),dot(p,MQX)),ph=1024.*az+2.6*sin(v*.017+1.7*sin(az*40.))+1.2*sin(v*.043+az*90.)+.10*t,r=floor(ph/6.28318+.5),h=fract(sin(r*12.9898)*43758.5453),
  c=.5+.5*cos(ph),a=.16+.84*pow(.5+.5*sin(v*(.13+.07*h)-t*(.8+.7*h)+h*40.),1.4);return vec2(c*c*c*a-.24,-1.5*c*c*sin(ph)*a*1024./(1304.*sqrt(max(1.-m*m,.05))));}`
// Swell comes in groups: each train grows and dies away while it runs, half as fast as its crests, and over minutes the whole sea rises and falls
export const DUENUNG=`
float gruppe(vec3 p,vec3 d,float k,float t){return(.15+1.7*wr(vec2((dot(p,d)-.5*sqrt(9.8/k)*t)*k*.16+k*97.,dot(p,cross(d,vec3(.36,.48,.80)))*k*.07+t*.012)))*(.6+.8*wr(vec2(t*.013,77.)));}`
const STACH=`float stach(vec3 p,float t){const vec3 a=vec3(${A1}),b=vec3(${A2});vec3 c=b-a;float k=2.1,h=(cos(dot(p,a)*k)+cos(dot(p,b)*k)+cos(dot(p,c)*k))/3.;return pow(clamp((h+.5)/1.5,0.,1.),2.6)*(.86+.14*sin(t*1.7+dot(p,a)*.31))*(.18+.82*smoothstep(-.25,.45,sin(dot(p,a)*.23+t*.11)*sin(dot(p,b)*.17-t*.08)+.35*sin(dot(p,c)*.41+t*.13)));}`
// Surf, x = height of the ridges that run up the shore, y = its slope along the depth
// Every breaker is one of its own: how high it stands changes along the shore and from one to the next, big ones come in sets and break further out, and the pauses between them differ.
const BRANDUNG=`
vec3 ost0(vec3 U){return normalize(cross(MAGN,U));}
// the ridge is notched like a comb: x = height of its teeth, y = their slope, z = phase; all of them stand along the field
vec3 zahn(vec3 p,vec3 U){float m0=dot(U,MAGN),ph=atan(dot(p,MQY),dot(p,MQX))*4096.*exp2(-floor(log2(1./sqrt(max(1.-m0*m0,1e-4)))+.5))+3.4*vn3(p*.33)+1.3*vn3(p*1.1+5.),s=.5+.5*cos(ph),h=h21(vec2(floor(ph/6.2831853+.5),floor(m0*40.))),A=.26+.55*h*h*h;return vec3(.50+1.25*A*s*s,-1.25*A*s*sin(ph)*3.14,ph);}   // here a low one, there one that towers over the others
// A wave that comes into water as shallow as it is high leans forward, falls over and runs on as a low broken front.  x = height, y = slope along the depth, z = how broken it is right here: whole at the front, worn to threads behind it
vec3 brandung(vec3 p,float tief,float t){float ph=tief*6.2+wphase(p,t),a=wog(p,floor(ph/6.2831853+.25)),bruch=smoothstep(.34+.62*a,.12+.42*a,tief)*smoothstep(.55,1.05,a),k=.35+.45*smoothstep(1.2+a,.4+.5*a,tief),q=ph+k*sin(ph),s=.5+.5*sin(q),env=smoothstep(.80+a,.30+.40*a,tief)*smoothstep(.02,.55,tief)*(1.-.42*bruch);
  float h=mod(q-1.5708+3.1416,6.2831853)-3.1416;return vec3(vec2(pow(s,4.),4.*pow(s,3.)*.5*cos(q)*6.2*(1.+k*cos(ph)))*.33*a*env,bruch*smoothstep(-1.15,-.55,h)*exp(-max(h+.2,0.)*.95)*smoothstep(.0,.08,tief));}`
// Veils of small life that hang in the deep along the lines of the field, seen from below.  V = where one looks, U = up; needs MAGN
export const SCHLEIER=`
vec3 tiefschleier(vec3 V,vec3 U,float t){float h=dot(V,U);vec3 l=vec3(0.);if(h<=0.)return l;vec3 M=normalize(MAGN-U*dot(MAGN,U)),Q=cross(U,M);vec2 q=vec2(dot(V,Q),dot(V,M))/(h+.20);
  for(int i=0;i<3;i++){float f=float(i),x=q.x*(.62+.35*f)+f*7.3+.55*sin(q.y*.55+f*2.+t*.05)+.25*sin(q.y*1.7-t*.09+f),n=vn(vec2(x*1.5,q.y*.13+f*3.+t*.021)),k=pow(1.-abs(2.*n-1.),7.),st=.35+.65*vn(vec2(x*26.,q.y*.5-t*.16));l+=k*st*mix(vec3(.05,.62,.58),vec3(.34,.22,.95),vn(vec2(x*.7,f+5.)))/(1.+f*.6);}
  return l*.20*smoothstep(0.,.22,h)*(1.-.45*h);}`
export const SEA={vertex:{
  CUSTOM_VERTEX_DEFINITIONS:`${NOISE}${PULS}${DUENUNG}${FURCHE}
attribute vec2 tief;varying float vTief;varying float vOffen;varying vec3 vRuh;varying float vHub,vStach,vHoch,vLicht;
// The sea is a magnetic liquid: where the field is strong it stands up in rows of spikes.
${STACH}${BRANDUNG}   // the spikes stand up in groups that wander
vec4 welle(vec3 p,vec3 d,float k,float a,float t){a*=gruppe(p,d,k,t);float f=dot(p,d)*k-t*sqrt(9.8*k);return vec4(d*cos(f),sin(f))*a;}`,
  CUSTOM_VERTEX_UPDATE_WORLDPOS:`
  {vTief=tief.x;vOffen=tief.y;vRuh=worldPos.xyz;vec3 U=normalize(worldPos.xyz);float t=mBasis.y,nah=1.-smoothstep(90.,260.,distance(worldPos.xyz,mEye.xyz));
  vec4 s=welle(vRuh,vec3(-.22,.66,-.72),.115,.26,t)+welle(vRuh,vec3(.42,.61,-.67),.21,.20,t)+welle(vRuh,vec3(-.71,.35,.61),.37,.115,t)+welle(vRuh,vec3(.58,-.55,.60),.71,.055,t)+welle(vRuh,vec3(-.32,-.80,-.51),1.33,.026,t);
  float amp=nah*vOffen*mix(.22,1.,smoothstep(.3,5.,tief.x));
  float brand=(brandung(vRuh,tief.x,t).x*mix(.97,zahn(vRuh,U).x,smoothstep(75.,35.,distance(worldPos.xyz,mEye.xyz)))+auflauf(vRuh,t)*smoothstep(1.6,.2,tief.x))*vOffen*nah;
  float pol=acos(clamp(-dot(U,MAGN),-1.,1.))*1304.,pk=pulsen(U,mPuls),st=vOffen*smoothstep(.4,5.,tief.x)*nah;
  float ho=(2.7*smoothstep(560.,140.,pol)*(.75+.25*sin(t*.4+pol*.02))+2.0*max(pk,0.))*st+1.15*smoothstep(13.,4.5,distance(worldPos.xyz,mEye.xyz))*smoothstep(.12,.7,tief.x)*mix(.22,1.,smoothstep(1.2,4.,tief.x))*step(.05,abs(length(mEye.xyz)-1304.));vStach=ho>.01?stach(vRuh,t)*ho:0.;vLicht=pulslicht(U,mPuls);float fk=furche(vRuh,t).x,de=distance(worldPos.xyz,mEye.xyz);
  worldPos.xyz+=s.xyz*amp*.8+U*(s.w*amp+brand+.16*(wr(vec2(t*.12,dot(vRuh,QUER)*.004+3.))-.5)*nah+vStach-ho*.25+pk*st*.9+(fk*1.05*smoothstep(.30,.62,fbm3(vRuh*.022+7.)))*vOffen*smoothstep(.8,4.5,tief.x)*(1.-smoothstep(22.,64.,de))*(1.-clamp(vLicht*2.,0.,1.)));vHub=s.w*amp*2.2+brand;vHoch=ho;}`
},fragment:{
  CUSTOM_FRAGMENT_DEFINITIONS:`${NOISE}${PULS}${DUENUNG}${FURCHE}
varying float vTief;varying float vOffen;varying vec3 vRuh;varying float vHub,vStach,vHoch,vLicht;vec3 wN,wGlow;float wKehl=1.,wHoch=0.,wKamm=0.,wRough,wMoor=0.,wF=0.,wNah=0.;
${STACH}${BRANDUNG}
${SCHLEIER}
vec3 hang(vec3 p,vec3 d,float k,float a,float t){return d*(gruppe(p,d,k,t)*a*k*cos(dot(p,d)*k-t*sqrt(9.8*k)));}
// short waves, each bent by the longer ones before it, with sharp crests; their slope eastwards and northwards.  f = size of a pixel in metres
vec2 kraus(vec2 q,float t,float f){vec2 g=vec2(0.);float e0=1.;float k=1.7,A=.085;for(int i=0;i<10;i++){float w=float(i)*2.4;vec2 d=vec2(cos(w),.62*sin(w));if(i>5)e0=.55;float x=dot(q,d)*k+t*sqrt(9.8*k)*.7+w*3.1,e=e0*exp(sin(x)-1.)*cos(x)*A*exp(-sq(k*f*.40));g+=d*e;q+=d*e*1.6/k;k*=1.36;A*=.90;}return g;}   // ripples, combed along the field like the ridges`,
  CUSTOM_FRAGMENT_UPDATE_ALBEDO:`
  {vec3 p=vRuh,U=normalize(p);float m0=dot(U,MAGN);vec3 a=normalize(cross(MAGN,U)),b=normalize(MAGN-U*m0),pk=(U-MAGN*m0+MAGN*asin(m0)*.22)*1304.;float t=mBasis.y,dist=distance(vPositionW,vEyePosition.xyz),fein=1.-smoothstep(5.,38.,dist);
  float q1=sqrt(max(1.-m0*m0,1e-4)),nl=exp2(-floor(log2(1./q1)+.5));vec2 gr=kraus(vec2(atan(dot(p,MQY),dot(p,MQX))*1304.*nl,asin(m0)*1304.),t,dist*.0011/max(dot(normalize(vEyePosition.xyz-vPositionW),U),.14));gr.x*=nl/q1;float nf=(1.-smoothstep(5.,22.,dist))*smoothstep(.02,.25,vTief);if(nf>.01){vec2 qf=vec2(atan(dot(p,MQY),dot(p,MQX))*1304.*nl,asin(m0)*1304.),gf=mat2(.8,-.6,.6,.8)*kraus(mat2(.8,.6,-.6,.8)*qf*5.1,t*2.26,dist*.0056/max(dot(normalize(vEyePosition.xyz-vPositionW),U),.14))*(.35+1.3*smoothstep(.35,.7,vn3(p*.31+a*t*.22)))*nf*(1.3+1.4*(1.-vOffen));gr+=vec2(gf.x*nl/q1,gf.y);}float boe=.55+.75*fbm3(p*.035+a*t*.03);
  // slope of the same waves as in the vertex program: the facets of the mesh are far too coarse for a swimmer
  vec3 g=(hang(p,vec3(-.22,.66,-.72),.115,.26,t)+hang(p,vec3(.42,.61,-.67),.21,.20,t)+hang(p,vec3(-.71,.35,.61),.37,.115,t)+hang(p,vec3(.58,-.55,.60),.71,.055,t)+hang(p,vec3(-.32,-.80,-.51),1.33,.026,t))*(1.-smoothstep(90.,260.,dist))*vOffen*mix(.22,1.,smoothstep(.3,5.,vTief));
  if(vHoch>.02){float s0=stach(p,t);g+=(a*(stach(p+a*.06,t)-s0)+b*(stach(p+b*.06,t)-s0))/.06*vHoch;}
  // surf: the ridges come in, stand up in spikes and run out on the shore in tongues that all point to the pole
  float zunge=0.,saum=0.,kr=0.,gischt=0.,perlen=0.,ufer=9.,feder=max(.045,dist*.0014/max(dot(normalize(vEyePosition.xyz-vPositionW),U),.10));if(vOffen>.01&&vTief<2.6&&mArt.z<.5){vec3 px=dFdx(vPositionW),py=dFdy(vPositionW),r1=cross(py,U),r2=cross(U,px);float de=dot(px,r1);vec3 gt=(dFdx(vTief)*r1+dFdy(vTief)*r2)/(abs(de)<1e-7?1e-7:de);gt/=max(1.,length(gt)*3.);
    vec3 br=brandung(p,vTief,t)*vOffen;kr=clamp(br.x*2.3,0.,1.);{vec3 pg=p+a*(vn3(p*.9+t*.21)-.5)*.5;float fx=1.-smoothstep(9.,34.,dist),b1=1.-2.*abs(vn3(pg*2.1)-.5),b2=1.-2.*abs(vn3(pg*6.3+3.)-.5),b3=mix(.62,1.-2.*abs(vn3(pg*19.+b*t*.3)-.5),fx),b4=mix(.62,vn3(pg*47.),fx*fx),netz=.40*b1+.30*b2+.20*b3+.10*b4;perlen=.25+.55*b2*b3+.75*b4*b4;gischt=smoothstep(.96-.62*br.z,1.10-.52*br.z,netz)*smoothstep(.03,.2,br.z)*(1.-smoothstep(70.,170.,dist));}g+=gt*br.y*zahn(p,U).x;float s0=stach(p*3.1,t*1.3);g+=(a*(stach((p+a*.03)*3.1,t*1.3)-s0)+b*(stach((p+b*.03)*3.1,t*1.3)-s0))/.03*.16*kr*kr*(1.-smoothstep(25.,70.,dist));
    vec3 za=zahn(p,U);g+=ost0(U)*br.x*za.y*mix(.75,.20,smoothstep(4.,24.,dist))*(1.-smoothstep(40.,110.,dist));float ph=za.z,sp=.5+.5*cos(ph),am=smoothstep(.55,.0,vTief)*(1.-smoothstep(30.,90.,dist))*(.45+.9*vn3(p*.21+9.));am*=.10+1.0*smoothstep(.42,.74,vn3(p*.13+3.));zunge=.17*(sp*sp-.40)*am+.13*(vn3(p*.36+4.)-.5)*smoothstep(.55,.0,vTief);g+=ost0(U)*(-.38*sin(ph)*sp*am*mix(.7,.12,smoothstep(3.,20.,dist)));
    float sa=vTief+vHub+zunge;ufer=sa/max(length(gt),.05);saum=smoothstep(.13+feder,.02,ufer)*smoothstep(-.02,.01,sa);g+=normalize(gt+1e-5)*.85*saum;}
  g-=U*dot(g,U);
  wNah=1.-smoothstep(30.,140.,dist);float amp=(1.25-.55*(1.-vOffen)*(1.-smoothstep(8.,40.,dist)))*boe*(.50+1.25*wetter(p,t).x)*mix(.6,1.,smoothstep(.3,.6,fbm3(p*.021-a*t*.012)))*(.25+.75*vOffen)*mix(1.,.45,wNah*smoothstep(3.5,1.2,vTief)*vOffen)*(1.+2.2*kr);
  vec2 fu=furche(p,t);float fk=vOffen*smoothstep(.8,4.5,vTief)*mix(.35,1.,smoothstep(900.,200.,dist));vec3 ost=normalize(cross(MAGN,U));
  wN=normalize(U-g-ost*fu.y*1.05*fk*smoothstep(.30,.62,fbm3(p*.022+7.))*(1.-.86*smoothstep(6.,60.,dist))*(1.-.75*smoothstep(260.,900.,dist))-(a*gr.x+b*gr.y)*amp*mix(.55,1.,smoothstep(1.,14.,dist)));if(fein>.01&&mArt.z<.5){float nn=32768.*exp2(-floor(log2(1./sqrt(max(1.-m0*m0,1e-4)))+.5)),q=atan(dot(p,MQY),dot(p,MQX))*nn+2.2*vn3(p*1.3)+2.*vn3(p*.8),k0=fein*smoothstep(1.9,.6,fwidth(q))*(.25+.75*smoothstep(.38,.62,fbm3(p*.13+a*t*.06))),z0=.35+.65*vn3(p*1.9-b*t*.9);wN=normalize(wN-ost*(sin(q)*.055+sin(q*2.+4.*vn3(p*2.7))*.030*(1.-smoothstep(3.,14.,dist)))*k0*z0);}   // close by the swell itself is combed: ripples a hand wide, all of them along the field
    wRough=.028+.055*smoothstep(20.,260.,dist)+.05*smoothstep(3.,60.,dist)*(1.-vOffen);wKehl=1.;
  wKamm=max(kr,gischt);wRough+=.40*gischt*perlen;float d=max(vTief+vHub+zunge,0.);float see=1.-exp(-d*(ufer<8.?110.:30.));
  vec3 flach=vec3(.020,.0026,.0065),dunkel=vec3(.005,.001,.0042);surfaceAlbedo=mix(flach,dunkel,1.-exp(-d*.16))+vec3(.060,.016,.022)*exp(-d*.65);
  surfaceAlbedo+=vec3(.018,.003,.006)*smoothstep(.05,.45,vHub)+vec3(.012,.002,.005)*kr*(.35+1.3*vn3(p*5.3+b*t*1.4));if(ufer<8.)surfaceAlbedo+=vec3(.42,.24,.30)*smoothstep(feder*.3,feder,ufer)*smoothstep(.07+feder*2.0,.02+feder,ufer)*smoothstep(.46,.72,vn3(p*.42+b*t*.10)*.55+vn3(p*2.6+a*t*.4)*.45)*1.25*(1.-.9*kr);surfaceAlbedo=mix(surfaceAlbedo,vec3(.36,.205,.26)*perlen,gischt*.94);   // the liquid ends in a thin bright rim, as mercury does
  see=max(see,gischt);float mo=smoothstep(430.,330.,acos(clamp(dot(U,vec3(.9135,0.,-.4067)),-1.,1.))*1304.);wMoor=mo;
  if(mo>.01){float k=max(dot(normalize(vEyePosition.xyz-vPositionW),U),0.),h=fbm3(p*.16+a*t*.02),fl=smoothstep(.50,.66,h);surfaceAlbedo=mix(surfaceAlbedo,vec3(.010,.008,.014)+fl*.34*vec3(.75,.55,.80)*(.5+.5*cos(6.2832*((3.6*h+1.1*k)*vec3(1.,1.18,1.42)+vec3(.05,.30,.55)))),mo);see=mix(see,1.,mo*smoothstep(.0,.10,d));wRough=mix(wRough,.05,mo);}
    if(mArt.z<.5){vec3 V=normalize(vEyePosition.xyz-vPositionW),r=reflect(-V,wN);float tief0=min(dot(r,U)-.05,0.);wN=normalize(V+normalize(r-U*tief0*1.15));wHoch=dot(reflect(-V,wN),U);}   // a wave never mirrors what lies under the horizon
  wF=pow(1.-max(dot(normalize(vEyePosition.xyz-vPositionW),wN),0.),2.2);
  surfaceAlbedo=mix(surfaceAlbedo,mix(vec3(.250,.072,.074),mix(vec3(.130,.020,.046),vec3(.042,.007,.036),smoothstep(9.,30.,vTief+9.*fbm3(p*.010))),smoothstep(1.,6.5,vTief+4.*(fbm3(p*.019)-.5))),smoothstep(350.,1500.,dist));   // from far above the wine red of the liquid itself
  alpha=clamp(see*.99+.05+.5*saum,0.,.985)*(ufer<8.?smoothstep(0.,feder,ufer):smoothstep(-.01,.025,vTief+vHub+zunge));   // a magnetic liquid has no foam
  wGlow=vLicht>.01?vec3(.42,.30,1.25)*vLicht*(.05+1.6*smoothstep(.5,1.9,vStach)):vec3(0.);
  float nz=smoothstep(.14,.0,mBasis.z);if(nz>.01&&mArt.z<.5){float sa=vTief+vHub+zunge,ko=vn3(p*2.3+a*t*.5),fa=pow(.5+.5*cos(sa*31.+7.*ko+5.*vn3(p*.42)-t*1.3),5.),li=exp(-max(sa,0.)*2.1)*smoothstep(-.02,.06,sa)*fa*smoothstep(.34,.66,vn3(p*.55-MAGN*t*.25+3.))*(.3+1.4*ko*ko);wGlow+=mix(vec3(.30,.20,.62),vec3(.10,.44,.46),exp(-max(sa,0.)*2.6))*li*nz*(1.-smoothstep(50.,200.,dist))*.85;}   // at night the edge of the water glimmers where it rubs on the iron of the shore
  if(mArt.z>.5){vec3 V=normalize(vPositionW-vEyePosition.xyz);float ct=abs(dot(V,normalize(U-ost*fu.y*.55*fk+(a*gr.x+b*gr.y)*.55))),win=smoothstep(.765,.785,ct),rand=smoothstep(.70,.766,ct)*smoothstep(.815,.780,ct),n1=vn3(p*1.1+a*t*.7),netz=pow(1.-abs(2.*vn3(p*2.3-a*t*.5+n1)-1.),9.)*smoothstep(.35,.7,n1);   // from below: overhead a round window to the jade sky, cut into slits by the ridges, beyond it the mirror of the deep
    wN=-wN;alpha=.93;surfaceAlbedo=mix(vec3(.16,.030,.045),vec3(.02,.03,.03),win);wGlow+=mBasis.z*(vec3(.020,.098,.078)*win*(.20+.9*max(-fu.x+.3,0.)+1.1*pow(fbm3(p*.30+a*t*.10),2.)*2.2+1.6*netz)+vec3(.060,.050,.030)*netz*(1.-win)*smoothstep(.45,.76,ct)+vec3(.10,.125,.085)*rand);}}`,
  CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION:'finalEmissive+=wGlow;finalRadianceScaled=mix(finalRadianceScaled,vec3(dot(finalRadianceScaled,vec3(.35,.45,.20))),.34);if(mArt.z<.5)finalRadianceScaled*=wKehl*mix(.52,.92,smoothstep(.02,.62,wF))*mix(1.45,mix(.40,.95,wKamm),smoothstep(.0,.55,wHoch));finalRadianceScaled*=mix(mix(mix(vec3(1.75,.50,.95),vec3(1.02,.74,1.12),smoothstep(.05,.60,wF)),vec3(.74,.36,.60),wMoor),vec3(2.1,2.0,2.3),smoothstep(.14,.0,mBasis.z)*step(mArt.z,.5));finalSpecularScaled*=mix(vec3(1.9,1.2,1.5),vec3(1.),wMoor);'+GLANZ,   // a metal in the liquid tints every reflection
  CUSTOM_FRAGMENT_BEFORE_LIGHTS:'normalW=wN;',
  CUSTOM_FRAGMENT_UPDATE_METALLICROUGHNESS:'metallicRoughness.g=wRough;',
  CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR:'if(mArt.z>.5)finalColor.rgb+=tiefschleier(normalize(vPositionW-vEyePosition.xyz),normalize(vEyePosition.xyz),mBasis.y)*smoothstep(-9.,-34.,length(vEyePosition.xyz)-1304.);'
}}
// Colours of hot iron: 0 = dark, .45 = red, .95 = orange, 1.35 = nearly white
const GLUEHT=`
vec3 glueht(float h){h=max(h,0.);return mix(mix(vec3(.10,.004,.001),vec3(1.5,.13,.008),smoothstep(0.,.45,h)),mix(vec3(3.0,.85,.09),vec3(5.2,3.2,1.1),smoothstep(.85,1.35,h)),smoothstep(.35,.95,h))*smoothstep(0.,.10,h);}`
// Rivers and lava: a ribbon whose second coordinate is the way along the current in metres.  lauf = (depth, pace, steepness, half width)
// Nothing here repeats: the pattern is carried along by two layers that take turns, and each comes back with new numbers.  Swells run down the bed, gusts (the same as in the grass) roughen the water, a rain of iron makes it rise.
const SCHWALL='float schwall(vec2 q,float b,float t){return vn(vec2(q.y*.040-t*.27,b*3.1))*.62+vn(vec2(q.y*.125-t*.61+q.x*.05,7.))*.38;}'
export const STROM={vertex:{
  CUSTOM_VERTEX_DEFINITIONS:`${NOISE}${SCHWALL}\nattribute vec4 lauf;attribute vec2 weg;varying vec4 vLauf;varying vec2 vWeg;`,
  CUSTOM_VERTEX_UPDATE_WORLDPOS:`{vLauf=lauf;vWeg=weg;if(sArt.x>.5){float r=clamp(weg.x/(lauf.w+.4),-1.,1.),h=(schwall(weg*vec2(1.,.8),lauf.w,sBasis.y*.35)-.45)*.75*(1.-r*r);worldPos.xyz+=normalize(worldPos.xyz)*h;vLauf.x+=h;}
  else{float r=clamp(weg.x/(lauf.w+.5),-1.,1.),h=(.20*(schwall(weg,lauf.w,sBasis.y)-.45)-.30*(1.-r*r*r*r))*smoothstep(.0,.35,lauf.x);worldPos.xyz+=normalize(worldPos.xyz)*h;vLauf.x+=h;}}`   // iron water clings to iron banks: it stands lower in the middle
},fragment:{
  CUSTOM_FRAGMENT_DEFINITIONS:`${NOISE}${ANLASS}${PULS}${SCHWALL}${GLUEHT}
varying vec4 vLauf;varying vec2 vWeg;vec3 wN,wGlow;float wRough,wSpiegel=0.,wF=0.;
vec3 vg(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f),d=6.*f*(1.-f);float a=h21(i),b=h21(i+vec2(1,0)),c=h21(i+vec2(0,1)),e=a-b-c+h21(i+vec2(1,1));return vec3(a+(b-a)*u.x+(c-a)*u.y+e*u.x*u.y,d*vec2(b-a+e*u.y,c-a+e*u.x));}   // value and slope
vec3 okt(vec2 q,vec2 k,float a){vec3 n=vg(q*k);return vec3(n.x,n.yz*k)*a;}
// what a mirror sees low above the banks: trunks and crowns in the forest, elsewhere a hill
float spiegelland(vec3 p,vec3 n,vec3 e){vec3 U=normalize(p),R=reflect(normalize(p-e),n),q=normalize(cross(MAGN,U));vec2 D=normalize(vec2(dot(R,q),dot(R,cross(U,q)))+1e-6);float h=dot(R,U),w=smoothstep(.36,.22,distance(U,vec3(.3358,.6428,.6885))),k=mix(.03+.05*vn3(vec3(D*5.,2.)),.16+.34*vn3(vec3(D*7.,2.))+.10*vn3(vec3(D*23.,5.)),w),stamm=w*smoothstep(.62,.70,vn3(vec3(D*37.,8.+h*2.)))*smoothstep(k+.22,k,h);return mix(2.3,1.25,smoothstep(.15,.75,h))*mix(.09,1.,smoothstep(k-.03,k+.05,h))*(1.-.75*stamm);}
vec3 zug(vec2 q){return okt(q,vec2(1.1,.42),.50)+okt(q+3.7,vec2(2.9,1.25),.30)+okt(q+9.1,vec2(6.1,3.4),.20);}
// one raft of crust: x = how far from the seam, y = its number, z = height of the ropes on it
vec3 scholle(vec2 q){vec2 w=q*vec2(.62,.40);w+=.55*(vec2(vn(w*1.7),vn(w*1.7+9.))-.5);vec2 i0=floor(w),f=fract(w);float a=9.,b=9.;vec2 id=vec2(0.);for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(float(x),float(y)),z=g+.12+.76*vec2(h21(i0+g),h21(i0+g+31.))-f;float d=dot(z,z);if(d<a){b=a;a=d;id=i0+g;}else if(d<b)b=d;}
  float n=h21(id+5.);vec2 r=q-vec2(0.,(q.x*q.x)*.10*(n-.3));return vec3(sqrt(b)-sqrt(a),n,.5+.5*sin(r.y*(7.+5.*n)+2.6*vn(q*vec2(1.3,2.1))));}`,
  CUSTOM_FRAGMENT_UPDATE_ALBEDO:`
  {float t=sBasis.y,v=vLauf.y,steil=vLauf.z,d=vLauf.x,B=max(vLauf.w,.5);vec2 q=vWeg;vec3 U=normalize(vPositionW),N=normalize(vNormalW);
  vec2 dx=dFdx(q),dy=dFdy(q);vec3 px=dFdx(vPositionW),py=dFdy(vPositionW);float det=dx.x*dy.y-dx.y*dy.x;
  vec3 T=normalize((px*dy.y-py*dx.y)*sign(det)+1e-9),L=normalize((py*dx.x-px*dy.x)*sign(det)+1e-9);
  float dist=distance(vPositionW,vEyePosition.xyz),rg=sArt.z;
  if(sArt.x<.5){
    float boe=wetter(vPositionW,t).x;   // the gust that bends the grass on the bank
    float sw=schwall(q,B,t),wild=smoothstep(.05,.55,steil);d+=.17*(sw-.45)+.10*rg;v=(.45+v)*(.55+.9*sw+.5*rg);
    {float Y=q.y-t*.42,i=floor(Y/6.),h=h21(vec2(i,B*9.));vec2 r=vec2(q.x-B*(h*1.5-.75),Y-(i+.3+.4*fract(h*7.))*6.);float a=(h>.35?2.8:0.)*sin(fract(h*13.)*6.3+t*.5)*exp(-dot(r,r)*.9);q+=vec2(-r.y,r.x)*a*.55;}   // eddies drift along
    float z=t/4.6+.45*vn(vWeg*.09),f1=fract(z),f2=fract(z+.5),w=abs(1.-2.*f1);vec2 q1=q-vec2(.25*sin(t*.4+q.y*.15),v*4.6*(f1-.5))+17.3*floor(z),q2=q-vec2(.25*sin(t*.4+q.y*.15),v*4.6*(f2-.5))+17.3*floor(z+.5)+5.;
    vec3 r0=(zug(q1)*(1.-w)+zug(q2)*w)/sqrt(w*w+(1.-w)*(1.-w));float hell=(r0.x-.5)*.8+.5;
    vec2 g=r0.yz*(.022+.016*sw+.40*wild)+(okt(q1,vec2(.55,.21),1.).yz*(1.-w)+okt(q2,vec2(.55,.21),1.).yz*w)*.17;   // heavy as mercury: long slow swells, hardly a ripple
    float nah=1.-smoothstep(14.,46.,dist);if(nah>.01){vec3 k=vg(q*vec2(8.,6.)+vec2(t*2.1,-t*1.7))+vg(q*vec2(15.,12.)-vec2(t*1.3,t*3.1))*.5;g+=k.yz*.09*nah*boe*boe*(1.-wild);   // cat's paws
      if(rg>.02)for(int j=0;j<2;j++){vec2 c=q*(1.7+1.1*float(j))+float(j)*7.3,i=floor(c);float h=h21(i),u=t*(1.1+.5*h)+h*9.,l=fract(u);vec2 r=fract(c)-.3-.4*vec2(h21(i+floor(u)),h21(i+floor(u)+17.));float e=length(r)+1e-3,k0=(e-l*.55)*16.;g+=r/e*cos(k0)*exp(-k0*k0*.5)*(1.-l)*rg*nah*.9;}}   // falling iron
    // now and then the liquid stands up in a tuft of spikes, somewhere else every time
    {vec2 c=(q-vec2(0.,t*.12*v))/vec2(1.5,1.9),i=floor(c);float h=h21(i+3.),u=t*.21+h*8.,n=floor(u),k=step(.62,h21(i+n*3.1))*sin(3.14159*fract(u));k*=k*smoothstep(.30,.8,d)*(1.-wild)*nah;if(k>.01){vec2 r=(fract(c)-.32-.36*vec2(h21(i+n),h21(i+n+9.)))*vec2(1.5,1.9);float m=length(r),e=exp(-m*m*7.)*sq(max(0.,1.-m*m*4.3)),a=atan(r.y,r.x);g+=-r*14.*e*(.6+.4*cos(a*3.+n))*.16*k;hell+=.25*e*k;}}
    // the field combs the liquid: in calm reaches it stands in fine ridges that point to the pole whichever way the river runs, between them it lies smooth as a mirror
    float az=atan(dot(vPositionW,MQY),dot(vPositionW,MQX)),m0=dot(U,MAGN),kamm=0.;vec3 ost=normalize(cross(MAGN,U)),gk=vec3(0.);
    {float fl=(vn(q1*vec2(.34,.16))*(1.-w)+vn(q2*vec2(.34,.16))*w),nn=16384.*exp2(-floor(log2(1./sqrt(max(1.-m0*m0,1e-4)))+.5)),ph=az*nn+7.5*vn(q*vec2(.31,.23)+vec2(0.,-t*.05))+3.4*(r0.x-.5)-t*.35,an=smoothstep(.58,.80,fl)*(1.-.8*wild)*smoothstep(.12,.45,d)*(1.-smoothstep(10.,38.,dist))*(.25+.95*smoothstep(.25,.75,vn(vec2(floor(ph/6.2831853+.5)*3.7,q.y*.55+q.x*.9-t*.2))));
      kamm=pow(.5+.5*cos(ph),1.6)*an;gk=ost*(-.40*sin(ph)*an);}
    gk+=T*(q.x>0.?1.:-1.)*.30*smoothstep(.13,.0,d)*smoothstep(-.02,.03,d);   // it climbs the bank a little
    wN=normalize(N-(T*g.x+L*g.y)/(1.+dist*.02)-gk);wRough=.035+.07*wild+.06*boe*boe*(.4+.6*nah)+.05*smoothstep(20.,120.,dist);
    float see=1.-exp(-max(d,0.)*60.);surfaceAlbedo=mix(vec3(.040,.006,.014),vec3(.010,.002,.008),smoothstep(.1,1.1,d))+vec3(.17,.075,.085)*kamm;
    float strei=smoothstep(.50,.72,hell*.75+.25*vn(q1*vec2(7.,2.))),rand=smoothstep(.34,.06,d+.18*(hell-.5))*smoothstep(.38,.60,hell);
    float foam=clamp(rand*.05+strei*.9*wild*wild+smoothstep(.75,1.,wild)*.5,0.,1.);
    surfaceAlbedo=mix(surfaceAlbedo+vec3(.035,.010,.018)*smoothstep(.62,.95,hell)*(.4+sw),vec3(.80,.62,.64),foam);{float fe=max(.02,fwidth(d)),sm=smoothstep(.02,.035+fe*.5,d)*smoothstep(.075+fe*2.,.045+fe,d)*(.35+.65*smoothstep(.40,.65,vn(vec2(q.y*.8-t*.5,B))))*(1.-smoothstep(30.,90.,dist));surfaceAlbedo+=vec3(.20,.13,.16)*sm*(1.-foam);wGlow=vec3(0.);}   // like the sea it ends in a bright bead
    wRough=mix(wRough,.75,foam);wSpiegel=1.-foam;
    alpha=max(clamp(see+.12,0.,.985)*smoothstep(.015,.03+min(fwidth(d),.10),d),foam*smoothstep(-.06,.03,d));wGlow=vec3(0.);
    {float nz=smoothstep(.14,.0,sBasis.z);if(nz>.01){float ko=vn(vec2(q.x*2.3,q.y*1.9-t*.5)),li=exp(-max(d,0.)*3.4)*smoothstep(.02,.16,d)*pow(.5+.5*cos(d*26.+5.*ko-t*1.1),4.)*smoothstep(.36,.66,vn(vec2(q.y*.45-t*.3,B*3.)));wGlow=mix(vec3(.30,.20,.62),vec3(.10,.44,.46),ko)*li*nz*(1.-smoothstep(45.,160.,dist));}}   // by night it glimmers where it rubs on the iron of its bank
    wF=pow(1.-max(dot(normalize(vEyePosition.xyz-vPositionW),wN),0.),2.2);
  }else{
    // lava: an open stream in the middle, on it rafts of crust that tear, grow together and pile up against the banks
    float alt=length(vPositionW)-sBasis.x,sw=schwall(q*vec2(1.,.8),B,t*.35),x=abs(q.x)/B,see=1.-smoothstep(.3,3.4,alt+1.2*(vn(q*.6)-.5)),rauh=vn(q*2.3)*.6+vn(q*5.9+4.)*.4,mitte=sArt.w>.5?.55:1.-smoothstep(.15,1.,x+.30*(vn(q*.45+3.)-.5));
    float heiss=clamp(.04+.50*mitte+.80*(sw-.45)+.30*smoothstep(.15,.7,steil)-1.2*see,0.,.95),vl=(.15+.75*v)*(.18+mitte)*(.6+.9*sw)*(1.-.8*see);
    float z=t/9.+.5*vn(vWeg*.07),f1=fract(z),f2=fract(z+.5),w=abs(1.-2.*f1);w=smoothstep(.12,.88,w);vec2 q1=q-vec2(0.,vl*9.*(f1-.5))+13.7*floor(z),q2=q-vec2(0.,vl*9.*(f2-.5))+13.7*floor(z+.5)+5.;
    vec3 s1=scholle(q1),s2=scholle(q2);float spalt=mix(-.02,.62,heiss*heiss),n1=vn(q1*vec2(2.2,1.1)),n2=vn(q2*vec2(2.2,1.1));
    float p1=smoothstep(spalt-.05,spalt+.16,s1.x+.22*(n1-.5)),p2=smoothstep(spalt-.05,spalt+.16,s2.x+.22*(n2-.5)),kr=mix(p1,p2,w),seil=mix(s1.z,s2.z,w),alter=mix(s1.y,s2.y,w),korn=mix(n1,n2,w);
    float seile=(1.-smoothstep(4.,26.,dist))*(mix(fbm2(q1*vec2(5.5,1.9)+3.*n1),fbm2(q2*vec2(5.5,1.9)+3.*n2),w)-.5);
    float hitz=.95*seile*(1.-.6*kr)+mix(.50+.42*heiss+.55*(korn-.5),.24*(1.-alter)*(.25+heiss)*(.4+.6*seil)+.07*heiss,kr);
    {vec2 c=q*.55,i=floor(c);float h=h21(i),u=t*(.10+.12*h)+h*9.,n=floor(u),l=fract(u);vec2 r=(fract(c)-.3-.4*vec2(h21(i+n),h21(i+n+5.)))/.55;float m=length(r),R=.20+.5*h21(i+n+8.),an=step(.45,h21(i+n+2.))*(1.-see);   // bubbles swell under the skin and burst
      hitz+=an*(smoothstep(R*.75,.0,m)*smoothstep(.25,.62,l)*smoothstep(.72,.70,l)*.35+exp(-sq((m-R*(1.+3.*max(l-.70,0.)))/.07))*step(.70,l)*exp(-(l-.70)*14.)*1.1);}
    float ufer=smoothstep(.0,.55,d+.55*(rauh-.5));hitz=mix(hitz*.20+.55*smoothstep(.14,.0,abs(d-.16+.4*(rauh-.5)))*smoothstep(.35,.7,vn(q*.7-vec2(0.,t*.05))),hitz,ufer);kr=mix(1.,kr,ufer);   // cold levees, a red line where the stream shears along them
    hitz*=1.-see*(.35+.65*smoothstep(.5,.0,alt));hitz+=see*.5*(1.-kr)*smoothstep(-.3,1.4,alt);
    if(rg>.02){vec2 i=floor(q*3.1);float u=t*1.4+h21(i)*9.;hitz-=rg*.45*step(.55,h21(i+floor(u)))*(1.-fract(u));}
    surfaceAlbedo=mix(vec3(.05,.012,.004),mix(vec3(.030,.026,.030),vec3(.085,.060,.070),alter)*(.45+.55*seil+.6*(rauh-.3)),kr);wRough=mix(.40,.50+.30*rauh,kr);
    float H=kr*.10+.030*seil*kr+.05*rauh*kr;vec3 r1=cross(py,N),r2=cross(N,px);float de=dot(px,r1);vec3 gr=sign(de)*(dFdx(H)*r1+dFdy(H)*r2)/max(abs(de),1e-9);gr*=(1.-smoothstep(.03,.2,length(px)+length(py)))/max(1.,length(gr)/1.2);wN=normalize(N-gr);
    wGlow=sBasis.w*glueht(hitz)*(.92+.08*sin(t*3.1+q.y));alpha=smoothstep(-.03,.07,d+.42*(rauh-.5)*smoothstep(1.1,.7,x+.4)+.10);if(sArt.w<.5)alpha*=smoothstep(1.0+.8/B,.94+.2/B,x+.26*(rauh-.5));
  }}`,
  CUSTOM_FRAGMENT_BEFORE_LIGHTS:'normalW=wN;',
  CUSTOM_FRAGMENT_UPDATE_METALLICROUGHNESS:'metallicRoughness.g=wRough;',
  CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION:'finalEmissive+=wGlow;finalRadianceScaled=mix(finalRadianceScaled,vec3(dot(finalRadianceScaled,vec3(.35,.45,.20))),sArt.x<.5?.66:.25);\n#ifdef FOG\nif(sArt.x<.5)finalRadianceScaled=mix(finalRadianceScaled,vFogColor*mix(.05,.50,wF),.14);\n#endif\nfinalRadianceScaled*=mix(vec3(1.),mix(vec3(1.22,.66,.84),vec3(1.12,.80,.98),smoothstep(.02,.36,wF))*(sArt.x<.5?mix(.42,1.,smoothstep(.04,.45,wF))*spiegelland(vPositionW,wN,vEyePosition.xyz)*mix(2.3,1.,smoothstep(.0,.14,sBasis.z)):1.),wSpiegel);'+GLANZ
}}

// Living filings: every splinter runs along a line of a small magnet, or strays in a loose cloud.  wTakt = (time, order, size, pulse); samen = four random numbers
export const SCHWARM={vertex:{
  CUSTOM_VERTEX_DEFINITIONS:NOISE+ANLASS+`
attribute vec4 samen;varying vec4 vSpan;
vec3 linie(float th,float L,float az){float s=sin(th),r=L*s*s;return vec3(r*cos(th),r*s*cos(az),r*s*sin(az));}
vec3 wolk(vec4 q,float t){vec3 c=(q.xyz-.5)*vec3(6.4,2.6,6.4);return c+vec3(sin(t*(.5+.6*q.w)+q.y*40.),.6*sin(t*(.7+.5*q.x)+q.z*40.),cos(t*(.45+.6*q.z)+q.x*40.))*(.7+.6*q.w);}`,
  CUSTOM_VERTEX_UPDATE_POSITION:`
  {float t=wTakt.x,L=.55+3.0*samen.x*samen.x,az=floor(samen.y*14.)/14.*6.2832+(samen.y*14.-floor(samen.y*14.)-.5)*.10,v=.085+.08*samen.w,th=3.14159*(.03+.94*fract(samen.z+t*v*(1.+2.*wTakt.w)));
  float o=smoothstep(samen.w*.35,samen.w*.35+.55,wTakt.y);vec3 a=linie(th,L,az),a2=linie(th+.05,L,az),b=wolk(samen,t),b2=wolk(samen,t+.08);
  a*=1.+.13*sin(t*1.25-L*1.7);vec3 p=mix(b,a,o),T=normalize(mix(normalize(b2-b+1e-5),normalize(a2-a+1e-5),o)+vec3(1e-4,0.,0.)),S=normalize(cross(T,vec3(.12,1.,.31))),Q=cross(S,T);
  float gr=(.75+.6*samen.w)*(1.+.6*wTakt.w)*(1.+.35*step(.5,nArt.x));p*=wTakt.z;if(nArt.x<.5)p.y+=.10*sin(t*3.+samen.x*50.)*(1.-o);
  float fl=sin(t*(nArt.x>.5?9.:23.)+samen.z*60.);vec3 l=positionUpdated*gr;l.z+=abs(l.y)*fl*.8;positionUpdated=p+T*l.x+Q*l.y+S*l.z;vSpan=vec4(color.r,samen.w,o,wTakt.w);}`,
  CUSTOM_VERTEX_UPDATE_NORMAL:'{float t=wTakt.x;vec3 n=normalUpdated;normalUpdated=normalize(n.y*vec3(.1,1.,.2)+n.z*vec3(sin(samen.y*6.3),.1,cos(samen.y*6.3)));}'
},fragment:{
  CUSTOM_FRAGMENT_DEFINITIONS:NOISE+ANLASS+'varying vec4 vSpan;',
  CUSTOM_FRAGMENT_UPDATE_ALBEDO:'surfaceAlbedo=anlass(.10+.75*vSpan.x+.25*(vSpan.y-.5))*2.1;',
  CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION:'finalEmissive+=vec3(.42,.30,1.25)*vSpan.w*.9+surfaceAlbedo*.10*vSpan.z;if(nArt.x>.5){float bl=pow(.5+.5*sin(wTakt.x*1.7+vSpan.y*1.5+dot(vPositionW,vec3(.9,.7,-.8))),10.);finalEmissive+=mix(vec3(.22,.70,.95),vec3(1.,.50,.22),step(.74,vSpan.y))*(.07+1.6*bl);}'   // under water their flanks flash one after the other when the swarm turns
}}

// Ribbon in the air: color = (head to tail, edge to edge, one number per animal)
export const BAND={vertex:{CUSTOM_VERTEX_DEFINITIONS:'varying vec3 vBand;',CUSTOM_VERTEX_MAIN_END:'vBand=vec3(color.x,color.y*2.-1.,color.z);'},fragment:{
  CUSTOM_FRAGMENT_DEFINITIONS:NOISE+ANLASS+'varying vec3 vBand;float gSchr;',
  CUSTOM_FRAGMENT_UPDATE_ALBEDO:`
  vec3 zuK=normalize(vEyePosition.xyz-vPositionW);float kq=vBand.x,ks=abs(vBand.y),kt=nBasis.w,schr=1.-abs(dot(zuK,normalize(vNormalW)));
  float ader=smoothstep(.55,1.,abs(sin(kq*74.-ks*3.2))),mitte=smoothstep(.10,.03,ks),saum=smoothstep(.80,.97,ks);
  float bnd=.5+.5*sin(kq*13.+ks*1.6-kt*.9+vBand.z*6.);
  surfaceAlbedo=anlass(clamp(.12+.62*bnd+.42*schr,0.,1.))*1.5*(1.-.55*ader)*(1.-.6*mitte);surfaceAlbedo=mix(surfaceAlbedo,vec3(.93,.86,.70),saum*.85);
  surfaceAlbedo=mix(surfaceAlbedo,vec3(.035,.03,.05),smoothstep(.055,.02,kq)*(1.-saum*.6));gSchr=schr;`,
  CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION:'finalEmissive+=surfaceAlbedo*(.12+.25*gSchr*gSchr);'
}}

// Molten iron on its way through the air.  bogen = (place along the arch 0..1, length, phase, half width), quer = (side, height)
const LAUF=`
float dauer(float H){return 26.+1.1*H;}
// No two rounds alike.  los(ph, round, n) = a number of this round (the same in glut.js); spaet = how much later it begins, ende = how long it flows, both as shares of a round
float los(float ph,float r,int n){uvec2 q=uvec2(ivec2(int(floor(ph*4096.)),int(r)*8+n))*uvec2(1597334673u,3812015801u);uint k=(q.x^q.y)*1597334673u;k^=k>>15;return float(k)*(1./4294967295.);}
float spaet(float ph,float r){return .15*los(ph,r,0);}
float ende(float ph,float r){return .30+.32*los(ph,r,1);}
float fluss(float s,float H,float L,float ph,float t){float T=dauer(H),q=t/T+ph,r=floor(q),z=(fract(q)-spaet(ph,r))*T,tau=L/(.7*sqrt(19.6*H)),k=z/tau,e=(z-T*ende(ph,r))/tau;return smoothstep(k,k-.05,s)*smoothstep(e-.02,e+.10,s);}`
export const BOGEN={vertex:{
  CUSTOM_VERTEX_DEFINITIONS:NOISE+PULS+LAUF+`
attribute vec4 bogen;attribute vec4 quer;attribute vec3 bahn;varying vec4 vBog;varying vec3 vRund;
// thick honey in the air: a jet that necks and parts into round drops.  x = radius, y = slope, z = number of the drop
vec3 perle(float u,float s,float R0,float ph,float runde){float l=R0*8.,c=u/l+ph*31.,o=0.,d=0.,nr=0.;for(int j=-1;j<2;j++){float i=floor(c)+float(j),h=h21(vec2(i+500.,ph*977.+runde)),k=h21(vec2(i+500.,ph*311.+runde+9.)),a=.30+.30*h,b=(.42+.62*k)*R0,x=(c-i-.5-.35*(h-.5))/a,q=1.-x*x;if(q>0.){float r=b*sqrt(q);if(r>o){o=r;d=-b*x/max(sqrt(q),.18)/(a*l);nr=k;}}}return vec3(o,d,nr);}`,
  CUSTOM_VERTEX_UPDATE_POSITION:`{
  float s=bogen.x,L=bogen.y,ph=bogen.z,R0=bogen.w,H=quer.w,t=bTakt.x,T=dauer(H),v=.7*sqrt(19.6*H),runde=floor(t/T+ph),z=(fract(t/T+ph)-spaet(ph,runde))*T,menge=mix(.42,1.45,los(ph,runde,2))*(.72+.56*vn(vec2((s*L-v*z)*.018+ph*19.,runde*3.7))),u=s*L-v*z,bau=sin(3.14159*min(s,1.));vec3 U=normalize(positionUpdated);float pp=pulsen(U,bPuls);
  float f=1./(R0*7.),b=vn(vec2(u*f+ph*91.,ph*37.+runde*7.3)),b2=vn(vec2(u*f*2.9+3.,ph*53.+runde*3.1)),satz=.70*b+.30*b2;
  vec3 pe=perle(u,s,R0,ph,runde);float strahl=R0*(.62+.40*satz)*smoothstep(.42,.10,s)+R0*.17*smoothstep(.30+.5*b,.10+.5*b,s),r=pow(pow(strahl,3.)+pow(pe.x,3.),1./3.),neig=pe.y*sq(pe.x/max(r,1e-3));r=max(r,R0*(.030+.05*b2)*smoothstep(.99,.90,s)*step(.30,vn(vec2(u*f*.9+ph*17.,runde+5.))));r*=.52+.96*vn3(normal*1.5+vec3(u/R0*.55,t*.5,ph*70.));
  r*=menge*fluss(s,H,L,ph,t)*(1.+.9*exp(-s*L/(R0*5.))+.7*exp(-(1.-s)*L/(R0*4.)))*(1.+1.2*max(pp,0.));
  float w1=u*.75/max(R0*9.,3.);vec3 weg=quer.xyz*bau*H*(.030*sin(w1+ph*50.)+.018*sin(w1*2.3+t*.9))+U*bau*H*(.022*sin(w1*1.4+1.)+.22*pp+.62*(los(ph,runde,3)-.42)+.07*(vn(vec2(t*.31,ph*83.))-.5))+quer.xyz*bau*H*(.60*(los(ph,runde,4)-.5)+.10*(vn(vec2(t*.23,ph*47.+3.))-.5));   // one round high and slim, the next low and wide, and it sways
  vec3 zu=bAuge.xyz-positionUpdated;zu-=U*dot(zu,U);float l=length(zu);weg+=zu/max(l,.1)*bau*min(H*.16,4.)*exp(-l/26.)*smoothstep(1.5,7.,l);   // the arches lean towards whoever comes near
  vec3 S0=normalize(cross(U,vec3(.31,.80,.52))),S1=cross(U,S0),irr=(S0*(vn(vec2(t*.55,ph*71.))-.5)+S1*(vn(vec2(t*.47,ph*31.+5.))-.5))*R0*3.4;weg+=irr*pow(clamp(s,0.,1.),7.);   // the jet never hits the mouth cleanly
  if(s>1.5){float an=fluss(.93,H,L,ph,t),kraft=2.4+.12*v,tq=t*(.55+.25*fract(s*7.))+s*13.,nr=floor(tq),tt=fract(tq)*1.5,w0=6.2832*h21(vec2(nr,s*977.)),h1=h21(vec2(nr+7.,s*411.)),h2=h21(vec2(nr+3.,s*733.));positionUpdated+=irr+(S0*cos(w0)+S1*sin(w0))*kraft*(.15+.95*h1*h1)*tt+U*(kraft*(.6+1.1*h2)*tt-4.9*tt*tt)+normal*an*(.6+.9*h1)*(1.-.5*tt);vBog=vec4(.55+.35*tt,u,R0,.5);vRund=normalize(normal);}
  else{vBog=vec4(s,u,R0,satz);vRund=normalize(normal-bahn*neig);positionUpdated+=weg+normal*r;}}`
},fragment:{
  CUSTOM_FRAGMENT_DEFINITIONS:NOISE+GLUEHT+'varying vec4 vBog;varying vec3 vRund;float ph9(){return bTakt.x*.05;}',
  CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION:`{vec3 V=normalize(vEyePosition.xyz-vPositionW);float k=abs(dot(normalize(vRund),V)),s=vBog.x;
  float weit=distance(vEyePosition.xyz,vPositionW),n=fbm3(vRund*1.5+vec3(vBog.y/vBog.z*.85,0.,s*2.)),haut=smoothstep(.40,.60,n+.16*s)*smoothstep(.02,.45,s),strom=fbm3(vRund*3.2+vec3(vBog.y/vBog.z*1.6,7.,0.))-.5,r9=fbm3(vRund*2.4+vec3(vBog.y/vBog.z*1.5,3.,ph9())),naht=smoothstep(.045,.0,abs(r9-.5));
  float h=1.36-.50*s+.25*(vBog.w-.5)-.62*pow(1.-k,1.7)+.30*strom*exp(-weit/90.)-(.62*haut+.30*smoothstep(.52,.70,r9)*smoothstep(.04,.3,s))*exp(-weit/260.)+.40*naht*haut*exp(-weit/80.);finalEmissive+=glueht(h)*bTakt.y*1.15*exp(-weit/1500.);}`
}}
export const SCHLACKE={vertex:{CUSTOM_VERTEX_DEFINITIONS:'attribute vec4 bogen;varying vec4 vSchl;',CUSTOM_VERTEX_MAIN_END:'vSchl=bogen;'},fragment:{
  CUSTOM_FRAGMENT_DEFINITIONS:NOISE+ANLASS+PULS+LAUF+GLUEHT+'varying vec4 vSchl;uniform sampler2D tFels;vec3 gHeiss;\nfloat strick(vec3 p){float w=fbm3(p*1.1);return abs(fract(p.y*2.6+p.x*.9+2.4*w)-.5)*.9+.42*fbm3(p*8.);}   // ropes of slag that ran down and stiffened one over the other',
  CUSTOM_FRAGMENT_BEFORE_LIGHTS:'{vec3 p=vPositionW;float d=distance(p,vEyePosition.xyz),e=.012+d*.0012;if(d<46.){float b=strick(p),nb=smoothstep(26.,9.,d);if(nb>0.){vec3 q=vec3(dot(p,vec3(.80,.36,.48)),dot(p,vec3(-.60,.48,.64)),dot(p,vec3(0.,-.80,.60)))+.62*vec3(vn3(p*1.7),vn3(p*1.7+5.),vn3(p*1.7+9.))+.10*vec3(vn3(p*7.),vn3(p*7.+5.),vn3(p*7.+9.));for(float s=2.6;s<14.;s*=3.7){vec3 z=floor(q*s);normalW+=(vec3(h21(z.xy+z.z*7.),h21(z.yz+z.x*3.+5.),h21(z.zx+z.y*5.+9.))-.5)*nb*(s<5.?.62:.36);}}normalW=normalize(normalW-(vec3(strick(p+vec3(e,0.,0.)),strick(p+vec3(0.,e,0.)),strick(p+vec3(0.,0.,e)))-b)/e*.075*smoothstep(46.,14.,d));}}',
  CUSTOM_FRAGMENT_UPDATE_ALBEDO:`{vec3 p=vPositionW,N=normalize(vNormalW),k=pow(abs(N),vec3(4.));k/=k.x+k.y+k.z;
  float c=dot(texture(tFels,p.zy*.21).rgb*k.x+texture(tFels,p.xz*.21).rgb*k.y+texture(tFels,p.xy*.21).rgb*k.z,vec3(.33)),n=fbm3(p*1.7),fein=fbm3(p*7.),H=vSchl.w*100.,T=dauer(H),q0=bTakt.x/T+vSchl.z,z=fract(q0)-spaet(vSchl.z,floor(q0)),en=ende(vSchl.z,floor(q0)),nahe=smoothstep(22.,6.,distance(p,vEyePosition.xyz));
  if(nahe>0.)c*=mix(1.,.25+2.4*dot(texture(tFels,p.zy*1.7).rgb*k.x+texture(tFels,p.xz*1.7).rgb*k.y+texture(tFels,p.xy*1.7).rgb*k.z,vec3(.33)),nahe);
  surfaceAlbedo=mix(vec3(.035,.030,.034),anlass(.30+.75*vSchl.y+.35*(n-.5))*.55,smoothstep(.40,.62,n)*.8)*(.35+1.9*c)*(.6+.7*fein)*(.30+1.15*strick(p));
  float an=max(smoothstep(.97,1.,fract(q0)),max(smoothstep(en,.0,z)*.35+.65*smoothstep(en+.04,en-.02,z),.16)),riss=smoothstep(.10,.0,abs(n-.5));
  gHeiss=vec3(0.);if(vSchl.x<-.01){float g=fbm3(p*.9+4.),zug=.5+.5*sin(vSchl.y*9.-bTakt.x*.55-4.*vn(vec2(bTakt.x*.13,vSchl.z*40.))+vSchl.z*40.+3.*g),ri=smoothstep(.055,.0,abs(n-.5))*.75+smoothstep(.03,.0,abs(g-.5))*.6;gHeiss=glueht(-vSchl.x*(.20+.22*zug+.10*fein+ri*(.55+.45*zug)))*bTakt.y;}   // iron that stiffened on its way: dark skin, the heat still walks along inside
  if(vSchl.x>.01)gHeiss=glueht(an*(vSchl.x*1.25+.35*riss*vSchl.x))*smoothstep(.05,.5,vSchl.x*an+.3*riss*vSchl.x)*bTakt.y;}`,
  CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION:'finalEmissive+=gHeiss+vec3(.50,.34,1.25)*pulslicht(normalize(vPositionW),bPuls)*.12;'
}}
// What misses the mouth: drops that fly, hit the ground, flatten and cool through all colours of tempered iron.  Three per round build a little tower at every spot; after some rounds the next jet melts it down again.
// position = place of rest, normal = way out of the drop, bogen = (round, second of the impact, phase, height of the arch), quer = (size, offset of the tower, seconds of flight, rounds until it melts), start = foot of the jet
export const SPRITZER={vertex:{
  CUSTOM_VERTEX_DEFINITIONS:NOISE+LAUF+`
attribute vec4 bogen;attribute vec4 quer;attribute vec3 start;varying vec3 vSpr;`,
  CUSTOM_VERTEX_UPDATE_POSITION:`{
  float T=dauer(bogen.w),q=bTakt.x/T+bogen.z,m=mod(floor(q)+quer.y,quer.w),z=fract(q)*T,r0=floor(q)-(m-bogen.x),al=(m-bogen.x)*T+z-T*spaet(bogen.z,r0)-bogen.y,fl=quer.z,g=quer.x,rest=(quer.w-m)*T-z;vec3 U=normalize(position),p=position;
  float da=step(-fl,al)*step(bogen.y-fl,T*ende(bogen.z,r0)+2.6*bogen.w/(.7*sqrt(19.6*bogen.w)))*smoothstep(0.,2.5,rest),f=clamp(1.+al/fl,0.,1.),platt=al<0.?1.:mix(1.,.52,1.-exp(-al*6.)),lump=.72+.56*vn3(normal*1.6+position*3.);
  if(al<0.){p=mix(start,position,f)+U*4.9*fl*fl*f*(1.-f);}
  vec3 n=normal-U*dot(normal,U);positionUpdated=p+(n*mix(1.35,1.,platt)+U*dot(normal,U)*platt)*g*lump*da;vSpr=vec3(max(al,0.),lump,h21(position.xz*7.));}`
},fragment:{
  CUSTOM_FRAGMENT_DEFINITIONS:NOISE+ANLASS+GLUEHT+'varying vec3 vSpr;vec3 gHeiss;\nfloat haut(vec3 p){float w=vn3(p*2.3+vSpr.z*9.);return .55*abs(fract(p.y*5.+2.1*w+vSpr.z*7.)-.5)+.30*vn3(p*14.)+.10*vn3(p*37.);}   // skin that wrinkled in rings while the drop shrank',
  CUSTOM_FRAGMENT_BEFORE_LIGHTS:'{vec3 p=vPositionW;float d=distance(p,vEyePosition.xyz),e=.006+d*.0012;if(d<30.){float b=haut(p);normalW=normalize(normalW-(vec3(haut(p+vec3(e,0.,0.)),haut(p+vec3(0.,e,0.)),haut(p+vec3(0.,0.,e)))-b)/e*.070*smoothstep(30.,8.,d));}}',
  CUSTOM_FRAGMENT_UPDATE_ALBEDO:`{float al=vSpr.x,n=fbm3(vPositionW*5.),k=1.-exp(-al/45.);surfaceAlbedo=mix(vec3(.04,.034,.036),anlass(clamp(1.05-k*(.9+.5*vSpr.z)+.3*(n-.5),0.,1.))*.55,.35+.5*smoothstep(.35,.65,n))*(.45+.9*n)*(.25+1.7*haut(vPositionW));
  float kruste=smoothstep(.0,9.,al)*smoothstep(.62,.38,abs(n-.5)*5.+.2),kv=abs(dot(normalize(vNormalW),normalize(vEyePosition.xyz-vPositionW))),h=(.88*exp(-al/7.)+.58*exp(-al/38.))*(.50+.50*kv)+.42*(n-.5)*exp(-al/20.);gHeiss=glueht(h*(1.-.55*kruste)+.25*exp(-al/60.)*smoothstep(.06,.0,abs(n-.5)))*bTakt.y;}`,
  CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION:'finalEmissive+=gHeiss;'
}}
