// The round planet of the lab: walk, swim, fly and look at it from above.  Rendered with Babylon like the game.
import {Engine,Scene,Vector3,Quaternion,Matrix,Color3,Color4,FreeCamera,DirectionalLight,SpotLight,ColorCurves,CascadedShadowGenerator,ImageProcessingConfiguration,DefaultRenderingPipeline,
  LoadAssetContainerAsync,TransformNode,MeshBuilder,PBRMaterial} from '@babylonjs/core'
import '@babylonjs/loaders/glTF'
import {Erde,Ort,clamp,smooth,mix,richtung,hash,rausch,json,TAU,MAG} from './kugel.js'
import {Gelaende} from './gelaende.js'
import {Himmel} from './himmel.js'
import {Dinge} from './dinge.js'
import {Leben,Actor} from './leben.js'
import {Haende} from './haende.js'
import {Teilchen,Faelle} from './teilchen.js'
import {TRITTE,windschatten} from './shader.js'
import {WEHEN2} from './stil.js'
import {Glut} from './glut.js'
import {Faeden} from './faeden.js'
import {Regen} from './regen.js'
import {Schlund} from './schlund.js'
import {Klang} from './klang.js'
import {Sand} from './sand.js'
import {Nadelvolk} from './nadelvolk.js'
import {Fest} from './fest.js'
import {Zug} from './zug.js'
import {Schauer} from './schauer.js'
import {Aufwind} from './aufwind.js'
import {Kontakt} from './kontakt.js'
import {schattenkopie} from './schattenkopie.js'
import {Bluete} from './bluete.js'
import {start as aussen} from './aussen.js'
import {fahren} from './reise.js'
import {ID,ANDERER,TAG,planet,ort as umrechnen,wohin,fahrt,anker,sonnenwinkel,seitFinsternis} from './system.js'
const EINS=ID===1

const RAD=Math.PI/180
// what the air of a region glows with at night: every land can be told by it in the dark
const NACHTTON=ID===2?{anger:[.30,.36,.50],forst:[.26,.33,.48],hochland:[.28,.36,.55],marsch:[.25,.38,.50],steppe:[.36,.35,.48],heide:[.30,.28,.52],firn:[.26,.40,.64],kueste:[.24,.37,.58],lagune:[.22,.42,.56],see:[.22,.36,.60]}:{wald:[.40,.225,.52],moor:[.19,.43,.46],glut:[.50,.245,.33],wueste:[.35,.36,.50],eis:[.20,.42,.66],kristall:[.44,.31,.60],himmel:[.29,.36,.66],gebirge:[.27,.36,.55],steinwald:[.36,.34,.47],kueste:[.22,.37,.62],see:[.22,.34,.64]}
// haze per biome: density, colour, share of that colour
const DUNST=ID===2?{anger:[.0017,[.80,.86,.90],.25],forst:[.0032,[.74,.82,.72],.3],hochland:[.0014],marsch:[.0050,[.86,.84,.78],.4],steppe:[.0018,[.95,.84,.66],.35],heide:[.0024,[.80,.76,.88],.35],firn:[.0026,[.88,.93,1.0],.35],kueste:[.0018],lagune:[.0018],see:[.0018]}:{wald:[.0030,[.78,.66,.62],.3],himmel:[.0016,[.74,.72,.70],.25],moor:[.0085,[.62,.62,.78],.5],glut:[.0034,[.62,.42,.34],.55],wueste:[.0022,[.66,.80,.84],.4],eis:[.0030,[.94,.86,.66],.4],kristall:[.0026,[.90,.80,.84],.35],gebirge:[.0016],kueste:[.0022]}

export class Welt{
  constructor(engine,canvas){this.engine=engine;this.canvas=canvas;this.t=0;this.zeit=0;this.da=true;this.modus='gehen';this.v=0;this.pos=new Vector3();this.fwd=new Vector3(1,0,0);this.nick=0;this.fov=52;this.tempo=0;this.puls=[0,0,0,0];this.dunst=[.003,1,1,1,0]}
  // The time of the game is the only clock of the sky.  Setting the angle of the sun moves it to the nearest moment at which the sun stands there.
  get phi(){return sonnenwinkel(this.zeit)}
  set phi(p){const a=(this.phi-p)/TAU;this.zeit+=(a-Math.round(a))*TAG}
  async load(sage){
    // Babylon sends the matrices of all shadow steps again for every single thing it draws; a program keeps them, so once is enough
    const e=this.engine,senden=e.setMatrices;e.setMatrices=(u,m)=>{if(u){let i=u.alt?.length===m.length?0:-1;while(i>=0&&i<m.length&&u.alt[i]===m[i])i++;if(i===m.length)return true;u.alt=Float32Array.from(m)}return senden.call(e,u,m)}
    const s=this.scene=new Scene(e);s.detachControl();s.useRightHandedSystem=true;s.skipPointerMovePicking=true;s.autoClear=true;s.clearColor=new Color4(0,0,0,1)
    // the ground is the dearest thing to shade: it comes last and from near to far, so that nothing of it is worked out behind a plant or a hill
    const boden=q=>q.getMesh().name==='Boden'?1:0;s.setRenderingOrder(0,(a,b)=>boden(a)-boden(b)||a._distanceToCamera-b._distanceToCamera)
    // Babylon asks every single patch of ground in every picture whether its program still fits.  Once in thirty pictures is enough, and at once when it was told that something changed
    this.seltener=m=>{const fragt=m.isReadyForSubMesh.bind(m);m.isReadyForSubMesh=(n,q,i)=>{const d=q.materialDefines,jetzt=s.getFrameId();if(d&&!d.isDirty&&q.effect?.isReady()&&jetzt-q.gefragt<30)return true;const r=fragt(n,q,i);q.gefragt=r?jetzt+(n.uniqueId%15):-99;return r}}
    // and only what is switched on needs to be looked at: most patches rest
    const an={data:[],length:0};s.getActiveMeshCandidates=()=>{const L=s.meshes;let k=0;for(let i=0;i<L.length;i++)if(L[i]._nodeDataStorage._isEnabled)an.data[k++]=L[i];an.length=k;return an}
    const cam=this.cam=new FreeCamera('Kamera',new Vector3(0,0,1400),s);cam.minZ=.08;cam.maxZ=5200;cam.inputs.clear();cam.rotationQuaternion=new Quaternion();cam.updateUpVectorFromRotation=true
    sage?.('Lädt den Planeten …');const erde=this.erde=await new Erde().load();erde.p.fabrikDir=new Vector3(...erde.p.fabrik)
    this.gel=new Gelaende(s,erde,this.puls);this.him=new Himmel(s,e);await Promise.all([this.gel.load(),this.him.load()]);this.seltener(this.gel.boden);this.seltener(this.gel.wasser)
    const lampe=this.lampe=new SpotLight('Helmlampe',new Vector3(0,1310,0),new Vector3(0,-1,0),1.25,7,s);lampe.diffuse.set(1,.93,.80);lampe.intensity=0;lampe.range=60;this.lampeAn=null   // null: switches itself on in deep water
    const sun=this.sonne=new DirectionalLight('Sonne',new Vector3(0,-1,0),s)
    const sh=this.schatten=new CascadedShadowGenerator(2048,sun);sh.numCascades=3;sh.lambda=.88;sh.shadowMaxZ=130;sh.cascadeBlendPercentage=.08;sh.usePercentageCloserFiltering=true;sh.bias=.006;sh.normalBias=.022;sh.stabilizeCascades=true;sh.depthClamp=true;sh.autoCalcDepthBounds=false
    this.dinge=this.gel.dinge=new Dinge(s,erde,this.puls);this.dinge.werfer={push:m=>sh.addShadowCaster(m,false)};windschatten(sh,()=>this.t??0,this.puls,WEHEN2);await this.dinge.load();if(!EINS){const{Schneeformen}=await import('./zwei/schneeformen.js');const q=new Schneeformen(this.gel);await q.load();this.gel.schnee=q}this.leben=new Leben(s,erde,this.dinge,sh);this.leben.welt=this;this.haende=new Haende(this);this.teil=new Teilchen(this)
    s.fogMode=Scene.FOGMODE_EXP2;s.environmentIntensity=.95
    const ip=s.imageProcessingConfiguration;ip.toneMappingEnabled=true;ip.toneMappingType=ImageProcessingConfiguration.TONEMAPPING_ACES;ip.contrast=1.06
    const pipe=this.pipe=new DefaultRenderingPipeline('Bild',true,s,[cam]);pipe.fxaaEnabled=true;pipe.bloomEnabled=true;pipe.bloomKernel=64;pipe.bloomScale=.5;pipe.sharpenEnabled=true;pipe.sharpen.edgeAmount=.22;this.kontakt=new Kontakt(cam,e,this.sonne);if(!schattenkopie(s,e,sh))console.warn('Schattenkarte ohne Kopie, der Wald wird langsamer')
    sage?.('Lädt Pflanzen und Tiere …');if(EINS){await this.dinge.schweben();this.faelle=new Faelle(this);this.glut=new Glut(this);this.faeden=new Faeden(this);this.regen=new Regen(this);this.schlund=new Schlund(this);this.bluete=new Bluete(this);this.sand=new Sand(this);this.volk=new Nadelvolk(this);this.zug=new Zug(this)}else{this.regen=new Schauer(this);ip.colorCurves=new ColorCurves();ip.colorCurvesEnabled=true}this.aufwind=new Aufwind(this);await this.fabrik()
  }
  async fabrik(){                                              // approved lab buildings as a size reference
    const o=new Ort(this.erde,this.erde.p.fabrikDir),node=new TransformNode('Fabrik',this.scene),m=o.c.scale(this.erde.R+this.erde.p.stand+.02);node.position=m
    node.rotationQuaternion=Quaternion.FromRotationMatrix(Matrix.FromValues(o.e.x,o.e.y,o.e.z,0,o.c.x,o.c.y,o.c.z,0,o.s.x,o.s.y,o.s.z,0,0,0,0,1));this.fabrikNetze=[]
    for(const[k,x,z=0]of[['miner',-12],['belt',-8],['belt',-4],['smelter',0],['belt',4],['constructor',8],['belt',12],['power_pole',-4,-5]]){
      const box=await LoadAssetContainerAsync('/spiel/'+k+'.glb',this.scene),e=box.instantiateModelsToScene(n=>n,false,{doNotInstantiate:true}),r=new TransformNode(k,this.scene);r.parent=node;for(const q of e.rootNodes)q.parent=r
      r.position.set(x,0,z);if(k==='belt')r.rotation.y=Math.PI/2
      for(const q of r.getChildMeshes(false)){if(q.name.includes('_Far')){q.setEnabled(false);continue}q.receiveShadows=true;q.isPickable=false;this.fabrikNetze.push(q);this.schatten.addShadowCaster(q,false);if(q.material?.emissiveTexture||q.name.includes('Lamp'))q.material.emissiveIntensity=1.6}}
    this.fabrikNode=node;this.fest=new Fest(this.dinge,this.leben);this.fest.haeuser(node,this.fabrikNetze)
  }
  // Puts the player somewhere: direction, compass course, pitch, height above the ground (or absolute altitude y).
  setze({lat,lon,d,kurs=0,nick=0,hoehe=1.75,y}){
    const u=d?d.clone():richtung(lat,lon),nord=new Vector3(0,1,0),n=nord.subtract(u.scale(u.y)).normalize(),o=Vector3.Cross(n,u);this.fwd=n.scale(Math.cos(kurs*RAD)).add(o.scale(Math.sin(kurs*RAD))).normalize();this.nick=nick*RAD
    const boden=this.erde.height(u);this.pos.copyFrom(u.scale(this.erde.R+(y??boden+hoehe)));this.v=0;this.modus=boden<-1.3&&(y??boden+hoehe)<.3?'schwimmen':y!=null||hoehe>3?'fliegen':'gehen'
  }
  kamera(){
    const p=this.pos,u=p.normalizeToNew();this.fwd.subtractInPlace(u.scale(Vector3.Dot(this.fwd,u))).normalize()
    const f=this.fwd.scale(Math.cos(this.nick)).add(u.scale(Math.sin(this.nick))),r=Vector3.Cross(this.fwd,u).normalize(),up=Vector3.Cross(r,f),b=f.scale(-1)
    Quaternion.FromRotationMatrixToRef(Matrix.FromValues(r.x,r.y,r.z,0,up.x,up.y,up.z,0,b.x,b.y,b.z,0,0,0,0,1),this.cam.rotationQuaternion);this.cam.position.copyFrom(p)
    if(this.dritte){const d=this.dritte===2?-3.1:3.4,q=p.subtract(f.scale(d)).add(u.scale(.35)).add(r.scale(.5)),h=this.erde.height(q.normalizeToNew()),l=q.length();if(l<this.erde.R+h+.3)q.scaleInPlace((this.erde.R+h+.3)/l)
      this.fest.umgebung(p);let k=1;while(k<18&&!this.fest.stoss(Vector3.LerpToRef(p,q,k/18,T),.18))k++;Vector3.LerpToRef(p,q,k<18?(k-1)/18:1,this.cam.position)   // stops in front of whatever is in between
      if(this.dritte===2)Quaternion.FromRotationMatrixToRef(Matrix.FromValues(-r.x,-r.y,-r.z,0,up.x,up.y,up.z,0,f.x,f.y,f.z,0,0,0,0,1),this.cam.rotationQuaternion)}
    this.cam.fov=this.fov*RAD
  }
  ziel(auge,punkt,oben){                                       // free camera for pictures
    const f=punkt.subtract(auge).normalize(),u=oben??auge.normalizeToNew(),r=Vector3.Cross(f,u).normalize(),up=Vector3.Cross(r,f),b=f.scale(-1);this.cam.position.copyFrom(auge);Quaternion.FromRotationMatrixToRef(Matrix.FromValues(r.x,r.y,r.z,0,up.x,up.y,up.z,0,b.x,b.y,b.z,0,0,0,0,1),this.cam.rotationQuaternion)}
  licht(sofort){                                               // sun, haze, exposure for where the camera is
    const c=this.cam.position,R=this.erde.R,alt=c.length()-R,u=c.normalizeToNew(),grund=this.erde.height(u),s=this.scene,tief=alt<-.05&&grund<-.3;this.tief=tief
    const bio=this.erde.biome(u),D=DUNST[bio]??[.0018],k=sofort?1:.02,ziel=[D[0],...(D[1]??[1,1,1]),D[1]?D[2]:0];this.dunst=this.dunst.map((v,i)=>v+(ziel[i]-v)*k);this.bio=bio;const nt=NACHTTON[bio]??[.255,.33,.64];this.nachtton=(this.nachtton??nt).map((v,i)=>v+(nt[i]-v)*k)
    const rg=this.regen?.k??0,ip0=s.imageProcessingConfiguration,h=this.him,wd=smooth(Vector3.Dot(u,h.sonne(this.phi)),-.10,.30),dk=Math.exp(Math.min(0,alt)*.045),wasser=(ID===2?[.008+.030*dk,.045+.165*dk,.085+.155*dk]:[.022+.202*dk,.014+.058*dk,.050+.026*dk]).map((x,i)=>(x*(.40+.60*wd)+[.030,.052,.150][i]*(1-wd)*dk)*(.26+.74*dk)+[.013,.044,.082][i]*(1-dk))
    h.update(c,this.t,this.phi,{zeit:this.zeit,tief,wasser,wolken:this.wolken??mix(bio==='wueste'?.85:bio==='moor'?1.15:1,1.75,rg),farbe:this.dunst.slice(1,4).map((v,i)=>mix(v,(EINS?[.62,.40,.44]:[.62,.66,.72])[i],rg)),nachtton:this.nachtton,anteil:mix(this.dunst[4],.62,rg)*(1-smooth(alt,80,240)),puls:this.puls,regen:this.regen?.richtung})
    this.wasser=wasser;const tag=h.staerke>.03,L=this.sonne,mond=h.ring,auf=smooth(Vector3.Dot(mond,u),.0,.25)*smooth(h.schein,.03,.30),sd=tag?h.s_:Vector3.Lerp(u.scale(.55).addInPlace(MAG.subtract(u.scale(Vector3.Dot(MAG,u))).normalize().scaleInPlace(.8)),mond,auf).normalize();   // when the other planet is dark or below the horizon the light comes from the knots of stars, low over the north
    L.direction.copyFrom(sd).scaleInPlace(-1);if(this.gel.sonne)sd.toArray(this.gel.sonne,0);L.position.copyFrom(c).addInPlace(sd.scale(150))
    if(tag){L.diffuse.set(...h.sonnenfarbe);L.intensity=h.staerke*(alt>250?1.1:1.6)*(1-.5*rg)}else{L.diffuse.set(.60,.66,1);L.intensity=(1.9+(EINS?1.9:3.2)*h.schein)*h.nacht}
    this.kontakt.wurf=tief?0:tag?.80*smooth(h.staerke,.03,.4):.42*h.nacht;this.kontakt.wurf*=smooth(Vector3.Dot(sd,u),.06,.30)   // in a grazing light it would draw the triangles of the ground
    const dampf=tief?Math.exp(Math.max(alt,-60)*.045):1;if(tief){L.diffuse.set(L.diffuse.r*.95,L.diffuse.g*(.25+.45*dampf**4),L.diffuse.b*(.35+.25*dampf));L.intensity*=dampf*.8}
    {const hell=!(tief&&alt<-26);if(hell!==(this.hell??true)){this.hell=hell;this.cam.maxZ=hell?5200:360;this.schatten.getShadowMap().refreshRate=hell?1:0;this.schatten.darkness=hell?0:1}if(!EINS&&hell)this.schatten.darkness=tag?.85*(1-smooth(Vector3.Dot(sd,u),.08,.26)):.75}   // on planet 2 a low sun would draw every single rock as a ruled dark strip over the whole slope; by night a whole planet or half a sky gives the light, and its shadows have no edge
      // no sun reaches the deep, so nobody misses its shadows there; the water ends all sight at 300 m
    {const f=this.cam.getDirection(new Vector3(0,0,-1)),soll=(this.lampeAn??(tief&&dk<.60))?(tief?120*Math.min(1,.16+.16*(alt-grund)):60):0;this.lampe.intensity+=(soll-this.lampe.intensity)*(sofort?1:.12);this.lampe.position.copyFrom(c).addInPlace(u.scale(.18));this.lampe.direction.copyFrom(f)}
    s.fogColor.set(...(tief?wasser:h.dunst)).toGammaSpaceToRef(s.fogColor);s.fogDensity=tief?mix(.019,.0095,smooth(-alt,8,45)):this.dunst[0]*(1-smooth(alt,60,300))*(1+.4*h.nacht+1.3*rg+2.2*(this.regen?.dampf??0))+(tief?0:.0009*Math.exp(-Math.pow((alt-360)/55,2)))
    const w=this.gel.zeit;w[1]=this.t;w[3]=1/ip0.exposure;w[2]=(h.staerke/5)*(tief?1.9:1.1);this.dinge.zeit[1]=this.t;this.dinge.zeit[2]=w[2];this.dinge.zeit[3]=h.nacht;for(const a of[this.gel.auge,this.dinge.auge]){a[0]=c.x;a[1]=c.y;a[2]=c.z}
    this.gel.seeArt[2]=tief?1:0;this.gel.stromArt[2]=this.gel.lavaArt[2]=this.gel.seeGlut[2]=rg;this.cam.minZ=alt>300?clamp((alt-200)*.25,.5,80):.08
    if(!EINS){this.gel.schauer[0]=this.regen.nass;const k=ip0.colorCurves,n=h.nacht*(tief?0:1);this.gel.schauer[1]=n;k.globalSaturation=-22*n;k.globalHue=222;k.globalDensity=72*n;k.highlightsExposure=30*n;k.shadowsExposure=-18*n}      // by the light of the sister the eye sees few colours
    const ip=s.imageProcessingConfiguration,ex=tief?1.45+2.3*(1-dampf)+2.6*h.nacht*dampf:mix(1.10,2.75+({wald:1.1,wueste:.8,moor:.3}[bio]??0),h.nacht)+.10*Math.exp(-Math.pow((h.mu-.04)/.12,2))+(bio==='wald'?.75*(1-h.nacht)*(1-smooth(alt-grund,10,24)):0);ip._exposure+=(ex-ip._exposure)*(sofort?1:.05)   // past the setter: it tells every material to build itself anew, sixty times a second; only the last pass over the picture uses the number, and that one reads it every time
    const p=this.pipe,n=Math.max(h.nacht,tief?.5:0);p.bloomThreshold=mix(.92,.55,n);p.sharpen.edgeAmount=.22-.20*n;p.bloomWeight=mix(.20,.42,n)
    for(const[m,f]of this.dinge.glueht)m.emissiveColor.copyFrom(f).scaleInPlace(mix(.75,2.6,Math.max(h.nacht,tief?.55+.45*(1-dampf):0,.5*Math.exp(-Math.pow((h.mu+.02)/.12,2)))))
  }
  // The pulse: when the other planet covers the sun, a wave of the field runs from the magnetic north pole to the south pole, once in every orbit, in about a minute.
  schlage(t){if(!EINS)return;this.pulsT=t-seitFinsternis(this.zeit);const x=(t-this.pulsT-6)*.052;this.puls[0]=x;this.puls[1]=x>0&&x<3.6?smooth(x,0,.05)*smooth(x,3.6,3.2):0;this.puls[3]=x<3.6?smooth(t-this.pulsT,0,3.5):0}
  // The belt of mountains goes round at walking pace and stands still while the sun is covered.  Whoever stands on it is carried along.
  gurt(t){const dt=t-(this.tG??t);this.tG=t;if(this.festerPuls)this.wG=t*GURT;else if(dt>0&&dt<1){const dw=dt*GURT*(1-(this.him.finst??0));this.wG=(this.wG??0)+dw
      if(this.modus==='gehen'&&this.erde.auf){const q=Quaternion.RotationAxis(MAG,dw);for(const v of[this.pos,this.fwd])v.rotateByQuaternionToRef(q,v)}}
    this.dinge.dreheGurt(this.wG??0)}
  // Iron in the hand of someone who stands still: the sand around them shows their own field.  A step, and it is gone.
  sandfeld(t){const c=this.cam.position,h=this.gel.hand,dt=this.sf?t-this.sf.t:0,ruhig=!this.sf||dt>.6||dt<=0||Vector3.Distance(c,this.sf.c)<.35*dt,iron=/hammer|bohrer/.test(this.haende?.was??''),u=c.normalizeToNew(),b=this.erde.height(u),nah=c.length()-this.erde.R-b<3.2,ziel=iron&&nah&&ruhig?1:0
    h[3]=dt>.6||dt<=0||!this.sf?ziel:clamp(h[3]+(ziel?dt/5:-dt/.7),0,1);if(ziel||h[3]<.01){const f=this.fwd.subtract(u.scale(Vector3.Dot(this.fwd,u)));if(f.lengthSquared()>1e-6)f.normalize();const p=u.scale(this.erde.R+b).addInPlace(f.scale(1.1));h[0]=p.x;h[1]=p.y;h[2]=p.z;const g=this.gel.hand2;[g[0],g[1],g[2]]=[f.x,f.y,f.z]}this.sf={t,c:c.clone()}}
  // Every step closes a circuit through the magnetic ground.  Who stands still or swims gives off a slow beat instead; in the air there is none.
  tritt(t){const s=this.sT,m=this.modus,alt=s?t-s.t:9;if(!this.da||m==='fliegen'||m==='gehen'&&this.steht===false&&this.pos.length()-this.erde.R-this.erde.floor(this.pos)>2.3)return
    if(s&&alt>=0&&alt<(m==='gehen'?2.8:1.7)&&(m!=='gehen'||Vector3.Distance(this.pos,s.p)<(this.tempo>3.5?1.7:.8)))return
    const u=this.pos.normalizeToNew(),p=this.pos.subtract(u.scale(m==='gehen'?1.75:.4)).addInPlace(Vector3.Cross(this.fwd,u).scale((this.fuss=-(this.fuss??.13))))
    for(const i of[2,1])TRITTE[i].splice(0,4,...TRITTE[i-1]);TRITTE[0].splice(0,4,p.x,p.y,p.z,s?t:t-.3);this.sT={t,p:this.pos.clone()}}
  tick(t){this.t=t;if(EINS){this.sandfeld(t);this.tritt(t);this.gurt(t)}if(!this.festerPuls)this.schlage(t);else if(this.p0)this.puls[0]=this.p0[0]+(t-this.p0[1])*.052;this.leben.update(t);this.fabrikNode?.setEnabled(Vector3.DistanceSquared(this.cam.position,this.fabrikNode.position)<900**2);for(const w of this.dinge.winds){w[0]=t;w[2]=this.him.nacht??0}this.teil.update(t);this.faelle?.update(t);this.glut?.update(t);this.faeden?.update(t);this.regen?.update(t);this.schlund?.update(t);this.sand?.update();this.volk?.update(t);this.zug?.update(t);this.aufwind?.update(t);this.bluete?.update(t)}
  async alles(zoom=1){                                         // everything for this spot at once, for pictures and after a journey
    const c=this.cam.position;this.gel.alles(c,zoom);await this.dinge.sammle(c,zoom,true);await this.leben.sammle(c,true);while(await this.dinge.wiese(c,200));this.letzte=c.clone()}
  async bereit(s=60){const warten=()=>this.scene.meshes.filter(m=>m.isEnabled()&&m.getTotalVertices()&&!m.isReady(true))[0];for(let i=0;i<s*10&&warten();i++)await new Promise(r=>setTimeout(r,100));return warten()?.name}   // pictures and programs of everything in sight; asks all of them, not only up to the first, or the card translates one program after the other
  async nach(dt){                                              // small steps every frame while walking
    const c=this.cam.position;if(!this.wahl||Vector3.DistanceSquared(this.wahl,c)>1.5||this.gel.schlange.length){this.wahl=c.clone();this.gel.waehle(c)}
    this.gel.arbeite(3);if(!this.letzte||Vector3.DistanceSquared(this.letzte,c)>64){this.letzte=c.clone();this.dinge.sammle(c);this.leben.sammle(c)}
    if(!this.mäht){this.mäht=true;this.dinge.wiese(c,2.5).finally(()=>this.mäht=false)}
  }
  // ---------------------------------------------------------------- the player
  bewege(dt,taste){
    const R=this.erde.R,p=this.pos,r0=p.length(),u=p.scale(1/r0),alt=r0-R,boden=this.erde.floor(p),wahr=this.erde.height(u),re=Vector3.Cross(this.fwd,u).normalize()
    const vor=taste('KeyW','ArrowUp')-taste('KeyS','ArrowDown'),seit=taste('KeyD','ArrowRight')-taste('KeyA','ArrowLeft'),schnell=taste('ShiftLeft','ShiftRight'),hoch=taste('Space')-taste('KeyC','ControlLeft')
    const auge=1.75,fuss=alt-auge;let nass=wahr<-1.25&&alt<.35&&boden<0
    if(this.modus!=='fliegen')this.modus=nass?'schwimmen':this.modus==='schwimmen'&&boden>-1.25?'gehen':this.modus
    const m=this.modus,V=m==='fliegen'?(schnell?70:14):m==='schwimmen'?(schnell?4.2:2.0):(schnell?6.4:2.2),blick=m==='gehen'?this.fwd:this.fwd.scale(Math.cos(this.nick)).add(u.scale(Math.sin(this.nick)))
    const l=Math.hypot(vor,seit)||1,want=blick.scale(vor/l*V).add(re.scale(seit/l*V));if(m!=='gehen')want.addInPlace(u.scale(hoch*V*.7))
    this.lauf??=new Vector3();const zaeh=m==='gehen'?11:m==='schwimmen'?2.6:4;Vector3.LerpToRef(this.lauf,want,Math.min(1,dt*zaeh),this.lauf);if(m==='gehen')this.lauf.subtractInPlace(u.scale(Vector3.Dot(this.lauf,u)))
    const n=p.add(this.lauf.scale(dt)),d=n.normalizeToNew();let a=m==='gehen'?alt:n.length()-R
    const b=this.erde.floor(T.copyFrom(d).scaleInPlace(R+a));this.tempo=mix(this.tempo,this.lauf.length(),Math.min(1,dt*8))
    if(m==='gehen'){this.v-=16*dt;a+=this.v*dt;const w=Math.max(b,-1.25);if(a<=w+auge+(this.v<=0&&a-w-auge<.5?.25:0)){a+=(w+auge-a)*Math.min(1,dt*14);if(a<w+auge-.35)a=clamp(a+8*dt,w+auge-1.2,w+auge-.35);this.v=0;this.steht=true;if(hoch>0){this.v=5.6;this.steht=false}}else this.steht=false}
    else{a=Math.max(a,b+(m==='schwimmen'?.55:.9));if(m==='schwimmen')a=Math.min(a,.07+.10*rausch(this.t*.5,6));if(m==='fliegen'&&wahr<0&&b<0)a=Math.max(a,b+.6);a=Math.min(a,2600)}
    const von=p.clone();p.copyFrom(d).scaleInPlace(R+a);if(this.stosse(von,u)&&this.v<=0){this.v=0;this.steht=true;if(hoch>0){this.v=5.6;this.steht=false}}
  }
  // Trunks, rocks and buildings: the body goes its way in steps shorter than it is thick and is pushed out of everything solid.  True when it stands on something.
  stosse(von,u){
    const p=this.pos,F=this.fest,m=this.modus==='gehen';F.umgebung(p);if(!F.nah.length&&!F.leb.length)return false
    const weg=p.subtract(von),n=Math.max(1,Math.ceil(weg.length()/.2)),koerper=q=>{let t=null;for(const h of m?[1.37,.8,.25]:[.6,.1]){const k=F.stoss(T.copyFrom(u).scaleInPlace(-h).addInPlace(q),.33);if(k&&k.tiefe>(t?.tiefe??.002))t=k}return t}
    const ab=(q,r,k)=>{q.addInPlace(r.scale(k));const l=Vector3.Dot(this.lauf,r);if(l<0)this.lauf.subtractInPlace(r.scale(l))};let auf=false,steig=0;p.copyFrom(von)
    for(let i=0;i<n;i++){
      const alt=p.clone();p.addInPlace(weg.scale(1/n));let t
      for(let j=0;j<10&&(t=koerper(p));j++){const h=Vector3.Dot(t.n,u),k=Math.min(t.tiefe,.1)             // in small pieces, or the feet push the head through a roof
        if(m&&h>.5){if((steig+=k/h)>.25)break;p.addInPlace(u.scale(k/h));auf=true}                                         // a step or a slope: up, not back; too high for one stride is a wall
        else if(m&&h>-.85){const s=t.n.subtract(u.scale(h)),l=s.length();ab(p,s.scale(1/l),k/l)}
        else if(m&&this.steht)break                                                                    // too low to walk under
        else{ab(p,t.n,k);if(m)this.v=Math.min(0,this.v)}}
      if(t&&(t=koerper(p))&&t.tiefe>.06&&t.tiefe>(koerper(alt)?.tiefe??0)+.01){p.copyFrom(alt);break}}
    return auf
  }
  async koerper(an){                                           // own figure, seen from behind or in front
    this.dritte=an;if(an&&!this.figur){await this.leben.art('figur_a');this.figur=new Actor(this.leben,'figur_a',new Ort(this.erde,this.pos.normalizeToNew()));this.leben.schattenwurf(this.figur)}
    this.figur?.root.setEnabled(!!an);this.haende.zeige(!an)}
  figurTick(dt){
    if(!this.dritte||!this.figur)return;const f=this.figur,c=f.info.clips,u=this.pos.normalizeToNew(),o=f.ort=new Ort(this.erde,u),alt=this.pos.length()-this.erde.R-1.75,v=this.tempo,nass=this.modus==='schwimmen',luft=this.modus==='fliegen'
    const lauf=smooth(v,2.6,5),geh=smooth(v,.15,1)*(1-lauf);this.schritt=(this.schritt??0)+dt*(v<.05?0:mix(v/f.info.speed/c.Gehen,v/f.info.run/c.Laufen,lauf))
    const ziel=[nass?1:0,luft?1:0,smooth(v,2,10)];this.lage=(this.lage??ziel).map((x,i)=>mix(x,ziel[i],Math.min(1,dt*[5,5,3][i])));const[n,l,s]=this.lage,b=(1-n)*(1-l),z=l*(1-n)   // in the water, in the air, stretched out in the air
    f.pose([['Stehen',this.t/c.Stehen,(1-lauf-geh)*b],['Gehen',this.schritt,geh*b],['Laufen',this.schritt,lauf*b],['Schwimmen',this.t/c.Schwimmen,n],['Schweben',this.t/c.Schweben,z*(1-s)],['Fliegen',this.t/c.Fliegen,z*s]])
    const L=this.lauf??Vector3.Zero(),dir=v>.4?L.normalizeToNew():this.fwd;this.figR??=this.fwd.clone();Vector3.LerpToRef(this.figR,dir,Math.min(1,dt*7),this.figR)
    // Swimming and flying the body points where it goes, in the air less than fully: straight up or down it would lose its heading.
    const q=new Vector3(Vector3.Dot(this.figR,o.e),Math.max(n,z*s*.6)*Vector3.Dot(this.figR,u),Vector3.Dot(this.figR,o.s));if(Math.hypot(q.x,q.z)<.2){q.x+=.3*Vector3.Dot(this.fwd,o.e);q.z+=.3*Vector3.Dot(this.fwd,o.s)}
    f.place(0,alt+(n+z*s*.9)*.75,0,q.normalize(),Vector3.Up())}
}
const T=new Vector3(),GURT=.0016

export const REISE=ID===2?[['anger','Anger',-40.3658,23.6192,314,15,10],['ebene','Weite Ebene',-41.2682,-35.5481,35,14,15],['fabrik','Versuchsanlage',3,4.3,45,0,10],['forst','Forst',24,38,20,4,10],['hochland','Hochland',35.8308,-31.1445,122,14,10],['marsch','Marsch',-38.6199,-30.9897,58,14,9],['steppe','Steppe',-25.8212,46.1822,303,9,10],['heide','Heide',8,168,30,3,10],['firn','Firn',77.9869,116.6341,46,2,13],['kueste','Küste',-26.6283,18.5844,337,16,10],['lagune','Lagune',-33,17,331,14,11]]:[
  ['grasland','Grasland',19.0,-3.6,70,-1,10],['wald','Wald',43.2943,24.3986,15,3,10],['gebirge','Gebirge',42.1,-21,340,2,10],['wueste','Wüste',5.8443,39.3303,75,1,17],['kueste','Küste',2.5,-10,200,-3,10],['himmel','Schwebende Berge',20.3,84.6,75,16,10],['moor','Nebelmoor',-3.742,122.309,283,2,9],
  ['glut','Glutfelder',-39.75,54.0,64,6,15],['kristall','Kristallfelder',-23.4,138.6,200,3,15],['steinwald','Steinwald',14.5075,-142.6248,120,6,9],['eis','Polareis',74,40,120,2,16],['riff','Riff',-8.813,-34.806,40,4,16.5,{hoehe:3}],['tief','Tiefsee',-4.3,-80.62,300,-4,11,{hoehe:5}]]
const NAMEN={...Object.fromEntries(REISE.map(r=>[r[0],r[1]])),see:'Offenes Meer'}

async function start(){
  const canvas=document.querySelector('canvas'),engine=new Engine(canvas,false,{alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:true,stencil:false,useHighPrecisionMatrix:true}),q=new URLSearchParams(location.search),fest=q.has('fest'),w=new Welt(engine,canvas)
  const say=document.querySelector('#stand'),sage=t=>{say.hidden=!t;say.textContent=t??''};await w.load(sage)
  let last=performance.now(),pause=false,dreh=null;const keys=new Set(),taste=(...k)=>k.some(x=>keys.has(x))?1:0
  const reise=async(d,o={})=>{sage('Reise …');engine.stopRenderLoop();w.setze({d,...o});w.kamera();w.licht(true);await w.alles();await w.bereit();sage();lauf()}
  const hin=([,,lat,lon,kurs,nick,stunde,mehr])=>{const d=richtung(lat,lon);dreh=null;w.phi=w.him.hell(d,stunde);return reise(d,{kurs,nick,...mehr})}   // arrives by daylight
  function lauf(){engine.stopRenderLoop();last=performance.now();engine.runRenderLoop(()=>{const now=performance.now(),dt=Math.min(.05,(now-last)/1000);last=now
    if(!fest){
      if(!pause){w.zeit+=dt;w.tick(w.t+dt)}
      if(dreh){const k=Math.min(1,dt*2.2);w.phi+=(dreh.phi-w.phi)*k;if(Math.abs(dreh.phi-w.phi)<.002)dreh=null}
      w.bewege(dt,taste);w.kamera();w.figurTick(dt);w.haende.update(dt);w.licht();w.nach(dt);w.klang?.update(w.t,pause?0:dt)}
    w.scene.render()})}
  if(!fest){
    const liste=document.querySelector('#reise');for(const r of REISE){const b=document.createElement('button');b.textContent=r[1];b.onclick=()=>{liste.hidden=true;hin(r);canvas.focus()};liste.append(b)}
    const orbit=document.createElement('button');orbit.textContent='Von oben';orbit.onclick=()=>{liste.hidden=true;reise(w.pos.normalizeToNew(),{y:1900,nick:-70,kurs:0});canvas.focus()};liste.append(orbit)
    const knopf=(t,f)=>{const b=document.createElement('button');b.textContent=t;b.onclick=()=>{liste.hidden=true;f()};liste.append(b)}
    knopf('Zum Ankerplatz',()=>{hin(['anker','',-1.6*(EINS?1:.8),planet(ID).anker.laenge-3.4,64,16,9]);canvas.focus()});if(!window.PAKET)knopf('Fahrt hinüber zum '+planet(ANDERER).name+'en',async()=>{await hin(['anker','',0,planet(ID).anker.laenge,20,4,9]);await new Promise(r=>setTimeout(r,1200));top.leben.fahren(window).catch(e=>{console.error(e);sage('Die Fahrt ist abgebrochen: '+e.message)})})
    if(!window.PAKET){knopf('Gleich zum '+planet(ANDERER).name+'en',()=>top.location.href='/?planet='+ANDERER);knopf('Beide von außen',()=>top.location.href='/?system')}                    // a package in the game holds one planet only
    const zeug=['leer','hammer','bohrer','kabel'];
    const ton=()=>w.klang??=new Klang(w);addEventListener('pointerdown',ton);   // browsers allow sound only after a first touch
    addEventListener('keydown',e=>{if(e.repeat)return;ton();keys.add(e.code);if(e.code==='KeyN')w.klang.an=!w.klang.an;if(e.code==='Space')e.preventDefault()
      if(e.code==='KeyT'){const u=w.pos.normalizeToNew(),h=w.him.stunde(u,w.phi),TAGE=[9.5,13,w.him.abend(u),23],z=TAGE.find(x=>x>h+.3)??TAGE[0],p=w.him.winkel(u,z);dreh={phi:p-Math.ceil((p-w.phi)/TAU)*TAU}}
      if(e.code==='KeyF'){w.modus=w.modus==='fliegen'?'gehen':'fliegen';w.v=0}
      if(e.code==='KeyH')w.haende.nimm(zeug[(zeug.indexOf(w.haende.was)+1)%4]);if(e.code==='KeyV')w.koerper(((w.dritte??0)+1)%3)
      if(e.code==='KeyL')w.lampeAn=!(w.lampeAn??w.lampe.intensity>1)
      if(e.code==='KeyK')w.him.linie=w.him.linie?0:1;if(e.code==='KeyP')pause=!pause;if(e.code==='KeyM'){liste.hidden=!liste.hidden;if(!liste.hidden){document.exitPointerLock?.();liste.querySelector('button').focus()}}})
    addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>keys.clear());canvas.addEventListener('mousedown',()=>{if(document.pointerLockElement!==canvas)canvas.requestPointerLock()?.catch(()=>{});else w.haende.schlag(true)});addEventListener('mouseup',()=>w.haende.schlag(false))
    addEventListener('mousemove',e=>{if(document.pointerLockElement!==canvas&&!(e.buttons&1))return;const u=w.pos.normalizeToNew(),a=-e.movementX*.0022;w.fwd=w.fwd.scale(Math.cos(a)).add(Vector3.Cross(u,w.fwd).scale(Math.sin(a)));w.nick=clamp(w.nick-e.movementY*.0022,-1.5,1.5);w.haende.stoss(e.movementX,e.movementY)})
    if(q.has('ankunft')){w.haende.zeige(false);const d=new Vector3(...anker(ID));await reise(d,{kurs:0,y:400});engine.stopRenderLoop();await reise(d);engine.stopRenderLoop()}else await hin(REISE.find(r=>r[0]===q.get('ort'))??REISE[0]);await w.haende.nimm('leer')
    const ort=document.querySelector('#ort'),z=(x,a,b)=>Math.abs(x).toFixed(1).replace('.',',')+'° '+(x<0?b:a);setInterval(()=>{const u=w.pos.normalizeToNew(),h=w.him.stunde(u,w.phi);ort.textContent=`${NAMEN[w.erde.biome(u)]} · ${z(Math.asin(u.y)/RAD,'Nord','Süd')}, ${z(Math.atan2(u.x,u.z)/RAD,'Ost','West')} · ${h|0}:${String(h%1*60|0).padStart(2,'0')} Uhr`},500)
  }
  addEventListener('resize',()=>engine.resize())
  const gl=canvas.getContext('webgl2'),px=new Uint8Array(4),fertig=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px)
  const A3=v=>[v.x,v.y,v.z]
  window.leben={w,reise,ID,fahren,da:q.has('ankunft'),
    // the ride: what this world has to do for it.  All places and directions come and go in the coordinates of planet 1
    richtungHier:()=>wohin(A3(w.fwd),ID,1),halt(){engine.stopRenderLoop();w.haende.zeige(false);w.haende.update(0);document.body.classList.add('fahrt')},weg(){engine.stopRenderLoop();w.klang?.ende?.();w.scene.dispose();engine.dispose();canvas.hidden=true;for(const n of document.querySelectorAll('#hilfe,#ort,#reise,#stand'))n.hidden=true},
    fahrtbild(q,zeit,dt){const p=umrechnen(q.ort,1,ID),b=wohin(q.blick,1,ID),o=wohin(q.oben,1,ID);w.zeit=zeit;w.pos.set(...p);w.modus='fliegen';w.tick(w.t+dt);const e=new Vector3(...p);w.cam.fov=w.fov*RAD;w.ziel(e,e.add(new Vector3(...b)),new Vector3(...o));w.licht();w.nach(dt);w.haende.zeige(false);w.haende.update(0);document.body.classList.add('fahrt');w.scene.render()
      const n=v=>wohin(A3(w.cam.getDirection(v)),ID,1);return{ort:umrechnen(A3(w.cam.position),ID,1),blick:n(new Vector3(0,0,-1)),oben:n(new Vector3(0,1,0))}},
    weiter(f){w.fwd.set(...wohin(f,1,ID));w.nick=0;w.modus='gehen';w.v=0;w.haende.zeige(true);document.body.classList.remove('fahrt');canvas.focus();lauf()},Ort,Vector3,Quaternion,MAG,richtung,REISE,
    async shot(s){                                             // one deterministic picture
      engine.stopRenderLoop();say.hidden=true;w.leben.leer();w.t=s.t??6;w.da=!!(s.dritte||s.spiel);w.sT=null;for(const x of TRITTE)x[3]=-99;const d=this.platz(s);w.setze({...s,d});w.bluete?.neu(d,s.bluete);w.zeit=s.zeit??0;w.phi=s.finster!=null?sonnenwinkel(0)+s.finster:s.zeit!=null?w.phi:w.him.hell(d,s.stunde??10);w.festerPuls=true;w.puls[0]=99;w.puls[1]=w.puls[3]=0;if(w.regen){w.regen.ruf=[0,0,-1];w.regen.t2=null}w.p0=null;if(s.frei){w.setze({...s,d});w.kamera();await w.dinge.sammle(w.cam.position,1,true);w.fest.an.setAll(0);d.copyFrom(this.frei(d));w.setze({...s,d});w.kamera()}if(s.puls){w.puls.splice(0,2,...s.puls);w.puls[3]=1;w.p0=[s.puls[0],s.t??6]}w.fov=s.fov??50;w.wolken=s.wolken;w.lampeAn=s.lampe??null;w.him.linie=s.linie??0;w.kamera();if(s.zoom)w.gel.fein=2.3*s.zoom
      const ort=new Ort(w.erde,d);if(!s.leer)await w.leben.sammle(w.cam.position,true);for(const x of s.extra??[])await w.leben.dazu(x,ort)
      await w.haende.nimm(s.haende??null,true);w.lauf=null;w.tempo=0;await w.koerper(s.dritte??0);w.tick(w.t);if(s.dritte)for(let i=0;i<60;i++)w.figurTick(.05)
      this.vs=0;if(s.auftritt){this.vs=w.leben.aktiv.get(w.erde.p.herden.filter(h=>h.kind===s.herde[0])[s.herde[1]]).list[0].auftritt(w.t)-w.t;w.t+=this.vs;w.tick(w.t)}   // a film that waits for the moment of its animal
      if(s.treffen){const[i,az,r]=s.treffen,[o,m,kurs]=this.gruppe(s,i),frei=th=>[1,.8,.6,.4].every(k=>{const x=m[0]+Math.sin(th)*r*k,z=m[2]+Math.cos(th)*r*k,p=o.point(x,o.height(x,z)+1.6,z);w.fest.umgebung(p);return!w.fest.stoss(p,1.2)});let th=kurs+az*RAD;for(let k=0;k<12&&!frei(th);k++)th+=.55;   // from the first side where nothing stands in the way
        w.setze({d:o.point(m[0]+Math.sin(th)*r,0,m[2]+Math.cos(th)*r).normalize()});this.sieh(s,1);w.kamera();w.licht(true);w.tick(w.t)}
      this.blick(s,ort);if(s.regen)w.regen.rufe(w.cam.position,w.t,s.regen);w.licht(true);if(s.leer){w.gel.alles(w.cam.position);await w.dinge.sammle(w.cam.position,1,true);while(await w.dinge.wiese(w.cam.position,200));}else await w.alles()
      if(s.pflanzen)await w.dinge.stell(ort,s.pflanzen);
      w.tick(w.t);w.haende.update(.016,s.griff);
      await w.bereit(60);w.licht(true);w.tick(w.t);w.scene.render();const fehlt=await w.bereit(60);if(fehlt)throw new Error('nicht fertig geladen: '+fehlt);for(let i=0;i<(s.frames??8);i++){   // again: the first render can switch lights on, which asks for new programs; and what glows must know the light of this place, not of the last one
        w.licht(true);w.scene.render();await new Promise(requestAnimationFrame)}
      w.gel.fein=2.3;return{bio:w.bio,h:w.erde.height(w.cam.position.normalizeToNew()),kern:w.scene.getActiveMeshes().length}},
    // the nearest place to stand on with no rock around or above it: the walker is pushed out of a stone, a picture is not
    frei(d){const o=new Ort(w.erde,d);for(let i=0;i<900;i++){const r=.7*Math.sqrt(i),x=Math.cos(i*2.4)*r,z=Math.sin(i*2.4)*r,h=o.height(x,z);w.fest.umgebung(o.point(x,h,z));if(!w.fest.stoss(o.point(x,h+1.6,z),.8)&&![...Array(24).keys()].some(k=>w.fest.stoss(o.point(x,h+.7+k*.5,z),.3)))return o.dir(x,z)}console.warn('kein freier Platz');return d},
    platz:s=>s.herde?new Vector3(...w.erde.p.herden.filter(h=>h.kind===s.herde[0])[s.herde[1]].d):richtung(s.lat,s.lon),   // a place by its angles or by its herd
    // the camera walks along with one animal of the herd (or with its middle): mit: [number or null, angle from its front, elevation, distance, height of the aim]
    tier:(s,i)=>w.leben.aktiv.get(w.erde.p.herden.filter(h=>h.kind===s.herde[0])[s.herde[1]]).list.flatMap(a=>a.list?a.list.map(q=>q.a):[a])[i],
    gruppe(s,i){const H=w.leben.aktiv.get(w.erde.p.herden.filter(h=>h.kind===s.herde[0])[s.herde[1]]),l=H.list.flatMap(a=>a.list?a.list.map(q=>q.a):[a]),L=i==null?l:[l[i]];return[H.ort,[0,1,2].map(j=>L.reduce((n,a)=>n+a.lokal[j],0)/L.length),L[0].kurs]},
    // the player turns the eyes to one animal of the herd (or to its middle): treffen: [number or null, angle from its front, distance at the start, height of the aim]
    sieh(s,k){const[i,,,up=.5]=s.treffen,[o,m]=this.gruppe(s,i),u=w.pos.normalizeToNew(),v=o.point(m[0],m[1]+up,m[2]).subtract(w.pos),h=Vector3.Dot(v,u),f=v.subtract(u.scale(h)),l=f.length();if(l>1)Vector3.LerpToRef(w.fwd,f.scale(1/l),k,w.fwd);w.nick+=(clamp(Math.atan2(h,l),-.7,.9)-w.nick)*k},
    mitgehen(s,dt){
      const[i,az,el,r,up=.5]=s.mit,[o,m,kurs]=this.gruppe(s,i),e=el*RAD
      if(!dt)this.geht={p:m,th:kurs+az*RAD};const g=this.geht,k=1-Math.exp(-dt*(s.auftritt?9:2.6));g.p=g.p.map((v,j)=>v+(m[j]-v)*k)
      const[x,y,z]=g.p,a=x+Math.sin(g.th)*Math.cos(e)*r,b=z+Math.cos(g.th)*Math.cos(e)*r;let auge=o.point(a,Math.max(y+up+Math.sin(e)*r,o.height(a,b)+.3),b),ziel=[x,y+up,z];
      if(s.folgt!=null){auge=g.auge??=auge;const q=this.gruppe(s,s.folgt)[1];ziel=g.ziel=g.ziel?.map((v,j)=>v+(q[j]-v)*k)??q}   // stands still and only turns after one animal
      w.ziel(auge,o.point(...ziel))},
    blick(s,ort){
      if(s.kopf){                                              // the face of one animal, wherever it holds it: kopf: [number, angle from its front, elevation, distance]
        const[i,az,el,r]=s.kopf,a=this.tier(s,i),k=a.root.getDescendants().filter(n=>/lid[lr]$/.test(n.name)&&n.getAbsolutePosition),[o,,kurs]=this.gruppe(s,i);if(!k.length)throw new Error('kein Auge: '+s.herde)
        a.root.computeWorldMatrix(true);const z=k.reduce((m,n)=>{n.computeWorldMatrix(true);return m.addInPlace(n.getAbsolutePosition())},new Vector3()).scale(1/k.length),[x,c]=o.local(z.normalizeToNew()),y=z.length()-o.R,th=kurs+az*RAD
        return w.ziel(o.point(x+Math.sin(th)*Math.cos(el*RAD)*r,y+Math.sin(el*RAD)*r,c+Math.cos(th)*Math.cos(el*RAD)*r),z)}
      if(s.mit)return this.mitgehen(s,0)
      if(s.folge!=null){const a=w.leben.extra.at(s.folge),[az,el,r,up=.5,vor=0]=s.von,he=s.extra?.at(s.folge)?.heading??0,th=he+az*RAD,x=a.lokal[0]+Math.sin(he)*vor,y=a.lokal[1],z=a.lokal[2]+Math.cos(he)*vor,ex=x+Math.sin(th)*Math.cos(el*RAD)*r,ez=z+Math.cos(th)*Math.cos(el*RAD)*r;let ey=y+up+Math.sin(el*RAD)*r;ey=Math.max(ey,ort.height(ex,ez)+.18);w.ziel(ort.point(ex,ey,ez),ort.point(x,y+up,z))}
      else if(s.mitte){                                        // the middle of a herd, seen from an offset
        if(!s.punkt){const h=w.erde.p.herden.filter(h=>h.kind===s.herde[0])[s.herde[1]],l=w.leben.aktiv.get(h).list.flatMap(a=>a.list?a.list.map(q=>q.a):[a]);s.punkt=l.reduce((m,a)=>m.addInPlace(a.root.position),new Vector3()).scale(1/l.length)}
        const o=new Ort(w.erde,s.punkt.normalizeToNew()),y=s.punkt.length()-o.R,[a,b,c]=s.mitte;w.ziel(o.point(a,Math.max(y+b,o.height(a,c)+.3),c),o.point(0,y+(s.hub??0),0))}
      else if(s.auge){const h=(a)=>a.length>3?a[1]:ort.height(a[0],a[2])+a[1];w.ziel(ort.point(s.auge[0],h(s.auge),s.auge[2]),ort.point(s.ziel[0],h(s.ziel),s.ziel[2]))}
      else w.kamera()},
    // one frame of a film: played with keys and mouse (spiel: [from, to, key], maus: [from, to, turn, pitch per second]) or along a line (bis)
    async frame(t,dt,s,k){
      w.tick(t+(this.vs??0));const z=t-(s.t??6),an=(...k)=>s.spiel.some(([a,b,c])=>z>=a&&z<b&&k.includes(c))?1:0;w.phi+=(s.phi??0)*dt
      if(s.spiel){w.fwd.normalize();for(const[a,b,x,y]of s.maus??[])if(z>=a&&z<b){const h=.5-.5*Math.cos((z-a)/(b-a)*TAU),u=w.pos.normalizeToNew(),q=-x*dt*h*2*RAD;w.fwd=w.fwd.scale(Math.cos(q)).add(Vector3.Cross(u,w.fwd).scale(Math.sin(q)));w.nick+=y*dt*h*2*RAD;w.haende.stoss(x*dt*h*14,-y*dt*h*14)}
        if(s.treffen)this.sieh(s,1-Math.exp(-dt*2.5));w.haende.schlag(!!an('Maus'));w.bewege(dt,an);w.kamera();w.figurTick(dt);w.haende.update(dt)}
      else if(s.mit)this.mitgehen(s,dt)
      else{const e=smooth(k),m=(a,b)=>a.map((v,i)=>v+((b[i]??v)-v)*e);if(s.bis?.y!=null){w.setze({...s,y:s.y*(s.bis.y/s.y)**e,nick:mix(s.nick,s.bis.nick,e),kurs:mix(s.kurs,s.bis.kurs??s.kurs,e)});w.kamera()}else if(s.auge)this.blick(s.bis?{...s,auge:m(s.auge,s.bis.auge),ziel:m(s.ziel,s.bis.ziel)}:s,new Ort(w.erde,this.platz(s)));w.haende.update(dt,s.griff)}
      const c=w.cam.position;if(Vector3.Distance(c,w.letzte)>Math.max(4,(c.length()-w.erde.R)*.03))await w.alles();w.licht(!!s.bis||!!s.phi);w.scene.render();fertig()},
    // Twelve pictures over exactly one cycle with a camera that stands still: of one animal and clip, or of a place over some seconds.
    async gang(was,clip){
      let s=was,T=+clip,t0=s.t??6;const tier=typeof was==='string'
      if(tier){await w.leben.art(was);const i=w.leben.infos[was];clip??=['Gehen','Rollen','Gleiten','Schwimmen','Fliegen','Pulsen','Flattern'].find(c=>i.clips[c])??Object.keys(i.clips)[0];T=i.clips[clip];t0=0
        const v=({Laufen:i.run,Springen:i.leap??i.schritt/T,Rollen:i.roll}[clip]??(/^(Gehen|Gleiten|Fliegen|Schwimmen|Flattern)$/.test(clip)?i.speed:0))??0,h=i.height??1,r=1.5*Math.max(h,i.laenge??0)+v*T*.9+.4,luft=i.luft??(clip==='Fliegen'?2.5:0),nass=/^tiefen/.test(was)
        for(const q of w.fabrikNetze)q.isVisible=false   // walkers go on the level place of the factory, where nothing stands in the way
        const f=w.erde.p.fabrik,platz=nass?{herde:[was,0]}:{lat:Math.asin(f[1])/RAD,lon:Math.atan2(f[0],f[2])/RAD};s={...platz,leer:true,stunde:11,t:0,fov:26,extra:[{kind:was,clip,x:0,z:-v*T/2,heading:0,walk:v>0,satz:!EINS&&clip==='Springen',lift:luft+(i.radius&&clip==='Rollen'?i.radius:0),...(nass?{y:-8-h}:{})}],auge:nass?[r*1.25,-8-h*.5,r*.7,1]:[r*1.25,luft+h*.75,r*.7],ziel:nass?[0,-8-h,0,1]:[0,luft+h*.45,0]}}
      await this.shot(s);const c=new OffscreenCanvas(1920,810),g=c.getContext('2d');g.font='600 20px Segoe UI';g.fillStyle='#fff'
      for(let k=0;k<12;k++){if(k)for(let u=.2;u<T/12;u+=.2)w.tick(t0+T*(k-1)/12+u);w.tick(t0+T*k/12);if(s.mit&&T>15)this.mitgehen(s,T/12);w.licht(true);w.scene.render();fertig();g.drawImage(canvas,k%4*480,(k/4|0)*270,480,270);g.fillText(k+1,k%4*480+10,(k/4|0)*270+26)}
      const b=new Uint8Array(await(await c.convertToBlob({type:'image/jpeg',quality:.9})).arrayBuffer());let q='';for(let i=0;i<b.length;i+=8192)q+=String.fromCharCode(...b.subarray(i,i+8192));return{bild:btoa(q),dauer:T,clip:tier?clip:''}},
    // the sound of a place, computed without a loudspeaker: samples of both sides
    async klang(sek,dreh=0,rate=24000){const c=new OfflineAudioContext(2,sek*rate,rate),k=new Klang(w,c);let n=0;const schritt=()=>{if(dreh){const u=w.pos.normalizeToNew();w.fwd=w.fwd.scale(Math.cos(dreh*.1)).add(Vector3.Cross(u,w.fwd).scale(Math.sin(dreh*.1)));w.kamera()}w.tick(w.t+.1);k.update(w.t,.1)};k.update(w.t,0)
      for(let t=.1;t<sek-.05;t+=.1)c.suspend(t).then(()=>{schritt();c.resume()});const b=await c.startRendering();return[0,1].map(i=>Array.from(b.getChannelData(i),x=>Math.round(clamp(x,-1,1)*32767)))},
    // the card idles while a place loads: the first frames would measure its clock, not the picture
    speed(n=90,warm=150){engine.stopRenderLoop();const lauf=n=>{for(let i=0;i<n;i++){w.tick(w.t+.016);w.licht();w.scene.render()}fertig()};lauf(warm);const a=performance.now();lauf(n);return(performance.now()-a)/n}}
}
const los=new URLSearchParams(location.search).has('system')?()=>aussen(document.querySelector('canvas')):start
los().catch(e=>{window.lebenFehler=String(e?.stack??e);console.error(e);const s=document.querySelector('#stand');s.hidden=false;s.textContent='Fehler: '+e})
