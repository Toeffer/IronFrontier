// Plants, rocks and floating mountains: only what is near the camera is drawn, far trees use light versions made here from the full model.
import {Vector3,Quaternion,Matrix,Mesh,VertexData,VertexBuffer,LoadAssetContainerAsync,Color3,Texture,TransformNode,PBRMaterial} from '@babylonjs/core'
import {clamp,smooth,mix,hash,bytes,json,TAU,feld,MAG,DATEN} from './kugel.js'
import {Plugin,TRITTE} from './shader.js'
import {ROCK,SCHNEEHAUBE,SCHEIBE,WIND,RASEN,rasen,EIGENE} from './stil.js'
import {ID} from './system.js'
import {ARTEN2} from './zwei/arten.js'
import {STEIN} from './gelaende.js'
import {strang,vn3,schneerest} from './rasen.js'

// range in metres, reach of the full model, lift (negative = sunk), radius for walking, how the thing leans on the ground (0 upright, 1 with the slope)
const ART={filmbaum:[620,60,-.1,.6],trommelbaum:[620,60,-.1,.6],ringbaum:[620,34,-.15,.6],spulenbaum:[460,46,-.1,1.1],nadelwaage:[460,46,-.1,.5],perlenstab:[460,46,-.1,.6],bogenlaeufer:[560,50,-.1,0],schirmkrone:[430,60,-.1,1.0],harfe:[420,34,-.15,.5],federturm:[460,33,-.2,.7],segel:[460,34,-.15,.7],riesenpilz:[380,44,-.15,.9],tonnenbaum:[380,70,-.1,1.0],windfaecher:[380,60,-.1,.6],stelzwurz:[380,60,-.25,1.6],
  rutenholz2:[180,34,-.05,.4],jakob:[320,40,-.1,.5],tonteller:[260,30,-.05,.35],kugelkette:[120,11,-.2,.1],silberfarn1:[150,26,-.2,.3],silberfarn2:[70,9,-.05,0],stachelball:[90,12,.18,.8],oelkrone1:[520,42,.30,3.4],oelkrone2:[170,16,.10,1.0],
  fels_block1:[170,170,0,1.3],fels_block2:[170,170,0,1.3],obsidian:[260,260,-1.75,.9],scheibe1:[760,46,-.1,2.4],reifkrone:[620,46,-.05,.5],scheibe2:[240,30,-.05,.6],wismut1:[620,60,.15,1.5],wismut2:[320,34,.05,.5],riffblock:[80,80,-.8,1.5],karst1:[620,75,-1,3.6],karst2:[620,75,-1,3.2],
  fels_platte:[300,60,-.5,3.6],pilzfels:[520,75,-.4,1.6],basalt:[420,420,-.7,3.8],raucher:[110,110,-.4,1.2],sinterkegel:[300,34,.12,1.6],rippe1:[900,85,-3.3,0],rippe2:[700,70,-.7,0],feldbogen:[1800,170,-.8,0],spangrat:[420,60,-.2,1.5],fels_nadel:[800,95,-.6,2.6],fels_bogen:[800,95,-.6,0],fels_wand:[800,75,-1.4,0],schwebe1:[3200,190,0,0],schwebe2:[3200,190,0,0],schwebe3:[3200,190,0,0],fels_block1_frei:[1200,45,0,0],uhrfeder_weit:[200,30,0,0],gras_buegel_weit:[200,200,0,0],haengeranke:[900,70,0,0],
  laternenschilf:[95,95,0,0],uhrfeder:[62,20,-.02,0],polsterstern:[62,62,-.05,0],anemone:[50,50,-.02,0],seegras:[46,46,-.15,0],leuchtlilie:[75,75,-.03,0]}
if(EIGENE)ART.spulenbaum=[460,125,-.1,1.1]      // over there it grows four times as tall, so its light version would show too early
const ZWEI=n=>n in ARTEN2.ART;for(const k in ARTEN2.ART)if(EIGENE||!(k in ART))ART[k]=ARTEN2.ART[k]      // each planet carries a little of what grows on the other, at its anchor
const NEIGT=/^(polster|gras|riffblock|fels_platte|uhrfeder|silberfarn|seegras)/,FELS=/^(fels|findling|rippe|spangrat|feldbogen|basalt|karst|obsidian|pilzfels|raucher|riffblock|schwebe)/,NASS=/^(tang|kugelkette|silberfarn|stachelball|seegras|anemone|leuchtlilie)/
const FUSS={rippe1:6.6,rippe2:3.8,obsidian:2.2,spangrat:4.2,scheibe1:5.2,scheibe2:1.3,sinterkegel:4.6}      // ground that must carry the stone, where that is more than its radius for walking
const EISEN=/^(rippe|spangrat|feldbogen)/                      // stone that follows the field: always in line with it
// share of the angle of the field that a stem takes on, the most it leans in radians, and how far it may turn out of the line of the field (nothing: as it likes)
// how much of the slope of the field a plant follows, how far at most, how loosely it is turned to it, 1 = only what stands up leans, the feet stay on the ground
const NEIGUNG={filmbaum:[.55,.5,.35],trommelbaum:[.55,.5,.35],ringbaum:[.8,.5],spulenbaum:[.5,.4],nadelwaage:[0,0,.12],perlenstab:[.6,.4],bogenlaeufer:[0,0,.25],gras_wiese:[.55,.42,.10,1],gras_buegel:[0,0,.10,1],gras_trocken:[.8,.7,.16,1],gras_reif:[.8,.5,TAU/2,1],gras_federreif:[.8,.5,TAU/2,1],gras_blase:[0,0,TAU,1],gras_perlen:[0,0,.22,1],gras_glas:[.5,.4,.4,1],laternenschilf:[.9,.8],uhrfeder:[.5,.35,.15],segel:[.25,.2],harfe:[.45,.35,.25],jakob:[.5,.4],tonteller:[.9,.75],scheibe1:[.55,.40,.10,1],scheibe2:[.8,.6,.10,1],reifkrone:[.5,.35],wismut1:[0,0],sinterkegel:[0,0],wismut2:[0,0],rutenholz2:[.5,.4,.3],seegras:[0,0,.5,1],silberfarn1:[.35,.3,.3,1],silberfarn2:[.35,.3,.5,1],stachelball:[1,1.35],oelkrone1:[.35,.22],oelkrone2:[.3,.12],kugelkette:[.7,.62],basalt:[.6,.5,.4],polsterstern:[0,0],obsidian:[.6,.5]},HOLZ=[.75,.56],KEINE=[0,0]
const EIGEN={test:n=>(ZWEI(n)?ARTEN2.EIGEN:EIGEN1).test(n)},EIGEN1=/^(segel|uhrfeder|harfe|jakob|tonteller|oelkrone[12]|scheibe[12]|silberfarn[12]|stachelball|kugelkette|bogenlaeufer|filmbaum|trommelbaum|ringbaum|spulenbaum|nadelwaage|perlenstab|wismut[12]|rutenholz2|reifkrone|sinterkegel)/           // plants that bring their own light versions
const GRUND=/^(kristall[12]|scheibe|sinterkegel)/,STUFEN=/^(findling|rippe|spangrat|feldbogen|karst|fels_platte|pilzfels|fels_nadel|fels_bogen|fels_wand|fels_bank|fels_pfeiler|fels_schutt|fels_kuppe|fels_findling|schwebe|fels_block1_frei)/      // also need firm ground; light versions made by stufen.py
const HAUBE=/^fels_(bank2?|pfeiler|kuppe|findling|schutt)$/
const RIFF=/^anemone/,EINS=[1,1,1],EIGENTON={seegras:[1.15,1,1.1]},KORALLEN=[[2.5,.85,.95],[2.6,1.35,.45],[1.35,.75,2.3],[2.3,2.0,.7],[1,1,1],[.8,1.3,2.1]]
const SCHATTEN={test:n=>(ZWEI(n)?ARTEN2.SCHATTEN:SCHATTEN1).test(n)},SCHATTEN1=/^(bogen|film|trommel|ring|spulen|nadelw|perlen|rippe|spangrat|feldbogen|schirm|harfe|feder|segel|riesen|tonnen|wind|stelz|ruten|jakob|tonteller|fels|basalt|karst|obsidian|eis|kristall[12]|pilzfels|sinter|flammen|wismut1|silberfarn1|stachelball|kugelkette|oelkrone|reifkrone)/
// How far a stem leans in a gust or in the current, as a share of its height; the rest follows from the height
const BIEGE={filmbaum:.048,trommelbaum:.052,ringbaum:.034,windfaecher:.050,harfe:.003,jakob:0,tonteller:0,riesenpilz:.012,tonnenbaum:.007,stelzwurz:.014,segel:.085,uhrfeder:0,haengeranke:.22,kugelkette:.13,silberfarn1:.004,reifkrone:0,sinterkegel:0,silberfarn2:.004,stachelball:0,oelkrone1:0,oelkrone2:0,seegras:.34,leuchtlilie:.15,anemone:.10,gras_wiese:.13,gras_buegel:.05,gras_trocken:.15,gras_reif:.01,gras_perlen:0,gras_glas:.12,laternenschilf:.16}
const KRANZ=EIGENE?{}:{filmbaum:.5,trommelbaum:.5,ringbaum:.75,nadelwaage:.4,perlenstab:.5,segel:.5,kugelkette:.42,silberfarn1:.26,silberfarn2:.30,seegras:.14,leuchtlilie:.10,uhrfeder:.15,laternenschilf:.40,tonteller:.27,anemone:.10},KRANZWEIT=70   // what gets a collar of filings, the radius of its foot, and how far away the collar is still drawn
const GRAS=EIGENE?EIGENE.GRAS:{gras_wiese:[0,330],gras_trocken:[1,220],gras_buegel:[3,270],gras_reif:[4,120],gras_federreif:[7,150],gras_perlen:[5,62],gras_glas:[6,150]},FELD=8,GRASWEIT=42

for(const k in ARTEN2.BIEGE)if(EIGENE||!(k in BIEGE))BIEGE[k]=ARTEN2.BIEGE[k]
if(EIGENE){Object.assign(NEIGUNG,EIGENE.NEIGUNG)}

export class Dinge{
  constructor(scene,erde,puls){this.s=scene;this.e=erde;this.modelle={};this.arten={};this.winds=[];this.glueht=[];this.gemeinsam={};this.zeit=[erde.R,0,0,0];this.puls=puls;this.auge=[0,0,0,0];this.zellen=new Map();this.gras=new Map();this.werfer=[];this.unter=0}
  async load(){const b=this.daten=await bytes(DATEN+'gegenstaende.bin');this.vor={};const n=6*this.e.p.cells**2
    for(const[k,q]of Object.entries(this.e.p.items))this.vor[k]={n:new Uint32Array(b,q.at,n+1),a:new Uint16Array(b,q.at+(n+1)*4,q.count*3),s:q.scale}
    const C=this.e.p.cells,w=(this.e.N-1)/C;this.mitten=[];for(let f=0;f<6;f++)for(let j=0;j<C;j++)for(let i=0;i<C;i++)this.mitten.push(this.e.dir(f,(i+.5)*w,(j+.5)*w,new Vector3()))
    this.felsBild=new Texture('/quellen/cliff_side_d.jpg',this.s)
  }
  async modell(name){return this.modelle[name]??=(async()=>{
    if(RASEN.includes(name.replace(/_weit$/,'')))return rasen(name.replace(/_weit$/,''),this.s)
    const box=await LoadAssetContainerAsync('/modelle/'+name.replace(/_(weit|frei)$/,'')+'.glb',this.s)
    for(const m of box.materials){
      if(/^(Laub|Glut|Rinde|Film)$/.test(m.name)){                    // all plants share one leaf atlas in memory
        const first=this.gemeinsam[m.name+(ZWEI(name)===!EIGENE)]??=m   // the two planets have an atlas each
        if(first!==m)for(const k of['albedoTexture','bumpTexture','metallicTexture','emissiveTexture'])if(first[k]&&m[k]&&m[k]!==first[k]){const old=m[k];m[k]=first[k];old.dispose()}
        m.twoSidedLighting=false;m.backFaceCulling=false
        if(m.name==='Laub'||m.name==='Film'){m.subSurface.isTranslucencyEnabled=true;m.subSurface.translucencyIntensity=.50;m.subSurface.useAlbedoToTintTranslucency=true;m.subSurface.tintColor=new Color3(1,1,.80);m.specularIntensity=.12}
      }
      if(m.name==='Wismut'){m.metallic=.72;m.roughness=.36;m.specularIntensity=.7;m.backFaceCulling=true}
      if(m.name==='Eishaut'){m.metallic=.9;m.roughness=.16;m.directIntensity=.3;m.backFaceCulling=false;m.twoSidedLighting=true;m.transparencyMode=2;m.alpha=.99}
      if(m.name==='Silber'){m.metallic=/^silber/.test(name)?.25:.9;m.roughness=.30}
      if(m.name==='Oel'){m.metallic=.65;m.roughness=.13}
      if(m.name==='Teller'){m.metallic=.55;m.roughness=.46;m.backFaceCulling=true}
      if(m.name==='Blitz'){m.metallic=0;m.roughness=1;m.backFaceCulling=false}
      if(/^kristall[12]/.test(name)){m.subSurface.isTranslucencyEnabled=true;m.subSurface.translucencyIntensity=.85;m.subSurface.useAlbedoToTintTranslucency=true;m.subSurface.tintColor=new Color3(1,1,1);m.albedoColor=new Color3(.95,1.02,1.10);m.roughness=.42}   // light passes through ice and crystal
      if(m.emissiveTexture||m.name==='Glut'||m.name==='Leuchten')this.glueht.push([m,m.emissiveColor.multiply(m.name==='Glut'||m.name==='Leuchten'?new Color3(2.1,.72,1.55):Color3.White()).scale(/^kristall[12]/.test(name)?.38:1)])
    }
    return box})()}
  // Registers a kind: three levels of detail as thin instances.
  async art(name){return this.arten[name]??=(async()=>{
    const box=await this.modell(name).catch(()=>null),nass=NASS.test(name);if(!box){console.warn('fehlt: '+name);return{name,wurf:[],stufen:[[],[],[]],zahl:[0,0,0],werte:ART[name]??[60,60,0,0],puffer:[],fels:false}}
    const fels=FELS.test(name),q={name,fels,stufen:[[],[],[]],wurf:[],zahl:[0,0,0],werte:ART[name]??[60,60,0,0],puffer:[]}
    if(EIGENE)for(const m of box.materials)EIGENE.stoff?.(m,name)
    const lod=q.werte[0]>q.werte[1],eigen=EIGEN.test(name),fern=lod&&(eigen||STUFEN.test(name))?await Promise.all([1,2].map(i=>LoadAssetContainerAsync(`/modelle/${name.replace(/_(frei|weit)$/,'')}_${i}.glb`,this.s))):[]   // everything is loaded before the first mesh enters the scene
    if(fels)for(const m of box.materials){m.albedoColor=new Color3(1,1,1);m.specularIntensity=.5;if(name.startsWith('schwebe')){m.transparencyMode=2;m.alphaMode=7;m.forceDepthWrite=true;m.useRadianceOverAlpha=m.useSpecularOverAlpha=false}new Plugin(m,'Fels',{fBasis:this.zeit,fArt:[EISEN.test(name)?.05:/^(basalt|obsidian|karst|raucher|riff|sinter)/.test(name)?.12:name.startsWith('schwebe')?.35:.8,name.startsWith('schwebe')?1:name==='fels_block1_frei'?.3:0,name==='spangrat'?1:name==='basalt'?2:name==='obsidian'?3:0,box.meshes.reduce((h,m)=>m.getTotalVertices()?Math.max(h,m.getBoundingInfo().boundingBox.maximum.y):h,.5)]},EIGENE?{tFels:this.felsBild,tStein:this.steinBild??=new Texture('/quellen/Rock058_p.jpg',this.s),tSchnee:this.schneeBild??=new Texture('/quellen/Snow010A_p.jpg',this.s)}:{tFels:this.felsBild},ROCK)}
    const netze=box.meshes.filter(m=>m.getTotalVertices());if(name.startsWith('schwebe'))for(const m of netze)m.alphaIndex=4;let H=.1,weit=.02;for(const m of netze){m.setParent(null);m.bakeCurrentTransformIntoVertices();const P=m.getVerticesData('position'),W=m.getVerticesData('uv2');if(name==='basalt')faecher(m,P);for(let i=1;i<P.length;i+=3)H=Math.max(H,Math.abs(P[i]));for(let i=0;W&&i<W.length;i+=2)weit=Math.max(weit,W[i])}
    const art=name.replace(/_(weit|frei)$/,''),biegt=(BIEGE[art]??(H>3?.022:H>1?.07:.16))*H,schwung=(nass?.06+.08*H:.05+.03*H)/weit,takt=nass?-1:clamp(3.6/Math.sqrt(H),1,4)   // tall trees rock slowly, herbs quickly
    const windig=m=>{const uv=m.getVerticesData('uv2');if(!uv||fels)return
        const P=m.getVerticesData('position'),n=uv.length/2,w=new Float32Array(n*4);for(let i=0;i<n;i++){w[i*4]=uv[i*2]<0?uv[i*2]:uv[i*2]*schwung;w[i*4+1]=uv[i*2+1]*2.4;w[i*4+2]=biegt*Math.pow(Math.abs(P[i*3+1])/H,1.6);w[i*4+3]=takt}
        m.setVerticesData('wind',w,false,4)
        if(!m.material.windy){m.material.windy=true;const u=[0,ZWEI(name)===!EIGENE&&m.material.name!=='Rinde'?(EIGENE?4:5.9):m.material.name==='Silber'?6:m.material.name==='Oel'?7:m.material.name==='Blitz'?8:m.material.name==='Teller'?9:m.material.name==='Film'?3:nass?(m.material.name==='Glut'?2.05:2):m.material.name==='Wismut'?4:m.material.name==='Eishaut'?5:m.material.name==='Span'?1.25:m.material.name==='Laub'?1:m.material.name==='Glut'?(EIGENE?3:1.05):0,0,name==='gras_kurz'?17:GRAS[name]?GRASWEIT:ART[name]?.[0]<=100?q.werte[0]:0];this.winds.push(u);new Plugin(m.material,name==='gras_wiese'?'Scheibe':'Wind',EIGENE?{wt:u,wEye:this.auge}:{wt:u,wEye:this.auge,wPuls:this.puls,wTritt0:TRITTE[0],wTritt1:TRITTE[1],wTritt2:TRITTE[2]},{},name==='gras_wiese'?SCHEIBE:WIND,['wind'])}}
    if(box.fern&&GRAS[name]){windig(box.fern);q.fern=box.fern}
    for(const m of netze){
      windig(m)
      this.s.addMesh(m);q.stufen[0].push(m)
      if(fern.length)continue
      if(lod){q.stufen[1].push(leichter(m,name+'1',m.material.name==='Laub'||m.material.name==='Glut'?.16:.30,this.s));q.stufen[2].push(leichter(m,name+'2',m.material.name==='Laub'||m.material.name==='Glut'?.018:1.4,this.s))}
    }
    for(const[i,b]of fern.entries())for(const m of b.meshes)if(m.getTotalVertices()){m.setParent(null);m.bakeCurrentTransformIntoVertices();m.material=q.stufen[0].find(k=>k.material.name===m.material?.name)?.material??q.stufen[0][0].material;if(eigen)windig(m);this.s.addMesh(m);q.stufen[i+1].push(m)}
    if(name.startsWith('scheibe')){                            // what is thick enough to be opaque is drawn first and hides what stands behind it; the clear part of all panes follows
      const e=new PBRMaterial('Eishaut',this.s),u=[0,5,0,0];Object.assign(e,{metallic:.9,roughness:.16,directIntensity:.3,backFaceCulling:false,twoSidedLighting:true,transparencyMode:1});this.winds.push(u);new Plugin(e,'Wind',{wt:u,wEye:this.auge,wPuls:this.puls,wTritt0:TRITTE[0],wTritt1:TRITTE[1],wTritt2:TRITTE[2]},{},WIND,['wind'])
      for(const l of q.stufen)for(const m of[...l])if(m.material.name==='Eishaut'){const k=m.clone(m.name+'_dicht');k.makeGeometryUnique();k.material=e;l.push(k)}}
    for(const[i,l]of q.stufen.entries())for(const m of l){m.receiveShadows=i<2;m.isPickable=false;m.alwaysSelectAsActiveMesh=true;m.setEnabled(false);if(!SCHATTEN.test(name))continue
      if((fels||!lod)&&!/^fels_(bank|pfeiler|kuppe|schutt)/.test(name)){if(i<1)this.werfer.push(m)}
      else if(i===1){const k=m.clone(name+'_schatten');k.makeGeometryUnique();if(HAUBE.test(name)){const P=k.getVerticesData('position'),n=k.getVerticesData('normal');for(let i=0;i<P.length;i++)P[i]-=.13*n[i];k.setVerticesData('position',P)}   // the coarse body stays inside of the fine one, or it would throw triangles on it
        this.s.removeMesh(k);q.wurf.push(k);this.werfer.push(k)}}   // plants cast the shadow of their light version: outside the scene, only in the shadow map
    if(HAUBE.test(name))for(const[i,b]of(await Promise.all(['','_1','_2'].map(i=>LoadAssetContainerAsync(`/modelle/${name}_schnee${i}.glb`,this.s)))).entries())for(const m of b.meshes)if(m.getTotalVertices()){   // the snow that lies on it: a body of its own
      m.setParent(null);m.bakeCurrentTransformIntoVertices();if(!this.schnee){const k=this.schnee=new PBRMaterial('Schneehaube',this.s);k.metallic=0;k.roughness=.85;k.specularIntensity=.5;new Plugin(k,'Haube',{fBasis:this.zeit},{tSchnee:this.schneeBild??=new Texture('/quellen/Snow010A_p.jpg',this.s)},SCHNEEHAUBE,['uv'])}
      m.material=this.schnee;m.receiveShadows=true;m.isPickable=false;m.alwaysSelectAsActiveMesh=true;m.setEnabled(false);this.s.addMesh(m);q.stufen[i].push(m)}
    for(const m of box.materials)if(!this.s.materials.includes(m))this.s.addMaterial(m)
    for(const t of box.textures)if(!this.s.textures.includes(t))this.s.addTexture(t)
    return q})()}
  // How low the mountains of the belt hang over a place, whenever they come by
  unten(d){const R=this.e.R,b=d=>Math.asin(clamp(Vector3.Dot(d,MAG),-1,1)),w=b(d);this.tiefen??=this.e.p.schwebe.map(q=>[b(new Vector3(...q.d)),q.y-[0,58,38,74][q.m]*q.s,(26*q.s+9)/R]);let y=1e9;for(const[m,h,r]of this.tiefen)if(Math.abs(m-w)<r&&h<y)y=h;return y}
  // the stones of a cell that stand in snow: place and radius of the foot
  kalteSteine(c){return(this.kalt??=new Map()).get(c)??(()=>{const L=[];for(const n in this.vor)if(FELS.test(n)&&this.vor[n].n[c+1]>this.vor[n].n[c]){const z=this.zelle(n,c),w=(ART[n]??[60,60,0,0])[3];for(let i=0;i<z.n;i++){const s=z.pos[i*4+3]||(n==='fels_schutt'?.8*Math.hypot(z.mats[i*16],z.mats[i*16+1],z.mats[i*16+2]):0);if(z.tint[i*4+3]<.2&&s>.12&&Math.hypot(z.mats[i*16],z.mats[i*16+1],z.mats[i*16+2])>.05)L.push([z.pos[i*4],z.pos[i*4+1],z.pos[i*4+2],s,n,z.mats.subarray(i*16,i*16+16)])}}this.kalt.set(c,L);return L})()}
  // Matrices of one storage cell (64 m) of a kind.
  zelle(name,c){
    const key=name+c;let z=this.zellen.get(key);if(z)return z
    const v=this.vor[name],a=v.n[c],b=v.n[c+1],n=b-a,f=Math.floor(c/this.e.p.cells**2),e=this.e,mats=new Float32Array(n*16),kranz=KRANZ[name]?new Float32Array(n*16):null,tint=new Float32Array(n*4),pos=new Float32Array(n*4),N=e.N-1,w=ART[name]??[60,60,0,0],fels=FELS.test(name),neigt=NEIGT.test(name)
    const wand=/^fels_(bank|pfeiler)/.test(name),block=name.startsWith('fels_block'),d=new Vector3(),lehnt=EISEN.test(name)?null:NEIGUNG[name]??(EIGENE||fels||NASS.test(name)?KEINE:HOLZ)
    for(let i=0;i<n;i++){
      const o=(a+i)*3,gx=v.a[o]/65535*N,gy=v.a[o+1]/65535*N,sr=v.a[o+2],s0=v.s[0]+(v.s[1]-v.s[0])*Math.pow((sr>>8)/255,1.4),rot=/^(wismut|sinterkegel)/.test(name)?0:(sr&255)/255*TAU      // bismuth keeps to the grid of its terraces
      e.dir(f,gx,gy,d);let h=e.raw(f,gx,gy);const r1=hash(o,1),r2=hash(o,2),r3=hash(o,3),gr=e.ground(d),bio=e.p.biome[gr[3]]
      const fuss=FUSS[name]??w[3],reach=name==='fels_schutt'?.8*s0:(fels||GRUND.test(name))&&fuss?Math.max(.8,fuss*s0):0;let s=s0;if(reach){let lo=h;for(let k=0,K=EIGENE?24:6;k<K;k++){const t=k/K*TAU,q=EIGENE?reach*[1,.5,1.15,.75][k%4]:reach;lo=Math.min(lo,e.raw(f,clamp(gx+Math.cos(t)*q,0,N),clamp(gy+Math.sin(t)*q,0,N)))}if((h-lo)/reach>(EISEN.test(name)||name==='sinterkegel'?.38:block?.58:name.startsWith('karst')?1.15:.75)||lo<.25&&name.startsWith('scheibe'))s=0;h=h*.12+lo*.88}                       // no stone on a wall, and none that shows its underside
      if(name==='scheibe1'&&s)s=Math.min(s,Math.max(0,(this.unten(d)-h-3)/18.5))   // no pane reaches into a mountain that passes over it
      if(name==='fels_schutt'&&gr[0]===10&&s<.16&&r3<.7)s=0;   // small chips lie under the snow
      const y=h+w[2]*(name==='fels_schutt'&&bio==='firn'?.3:1)*s*(block?0:1)-(block?(name==='fels_block2'?.60:.36)*s:0),rund=block||name==='fels_schutt',kuppe=name==='fels_kuppe',x=rund?s*(.85+.5*r1):kuppe?s*(.8+.8*r1):s,yy=name==='fels_schutt'&&bio==='firn'?s*(1.+.5*r2):rund?s*(.7+.4*r2):kuppe?s*(.7+.6*r2):name==='fels_wand'?s*(.8+.5*r2):s,zz=rund?s*(.9+.3*r3):s
      setze(mats,i*16,e,f,gx,gy,d,y,rot,x,yy,zz,wand||neigt?1:rund?.8:0,rund?(r2-.5)*(block?1.4:.6):0,0,lehnt,wand?2.2:.7,wand)
      if(wand)this.anlegen(mats,i*16);else if(kuppe)this.senken(mats,i*16)
      if(kranz){const k=Math.max(1,2.4*KRANZ[name]*s),g=(x,y)=>e.raw(f,clamp(gx+x*k,0,N),clamp(gy+y*k,0,N)),a=g(1,0),b=g(-1,0),c=g(0,1),l=g(0,-1),h0=e.raw(f,gx,gy),kr=Math.max(Math.abs(a+b-2*h0),Math.abs(c+l-2*h0))>.16*k||Math.hypot(a-b,c-l)/(2*k)>.5?0:s;setze(kranz,i*16,e,f,gx,gy,d,h,r1*TAU,kr,kr,kr,1,0,0)}   // no collar on a steep or bent slope, it would hang in the air there
      pos[i*4]=mats[i*16+12];pos[i*4+1]=mats[i*16+13];pos[i*4+2]=mats[i*16+14];pos[i*4+3]=w[3]*s
      // how cold it is around a stone: .1 snow heaped against its foot, .5 snow only on top
      const k=.86+.28*r1;if(fels&&EIGENE){tint.fill(k,i*4,i*4+3);tint[i*4+3]=bio!=='firn'?1:/^fels_(bank|pfeiler|kuppe)/.test(name)||name==='fels_schutt'&&!(s>.16&&gr[0]===10)?.3:gr[0]===10||gr[1]===10&&gr[2]>.45||name==='fels_findling'&&(gr[0]===11||gr[1]===11)?.1:.5}else if(fels){const c=STEIN[bio==='kueste'&&name!=='basalt'?'kueste':bio]??STEIN.see,l=EISEN.test(name)?[1,1,1]:name==='obsidian'?[.10,.09,.11]:name==='basalt'?[.36,.37,.38]:name.startsWith('karst')?[.62,.61,.56]:name==='raucher'?[.16,.15,.14]:name==='sinterkegel'?[.82,.70,.55]:c.map(x=>x*(bio==='tief'?1.6:3.4)),
        g=EISEN.test(name)||name==='raucher'||name==='obsidian'||name==='sinterkegel'?0:DECKEN[bio]??0;tint[i*4]=l[0]*k;tint[i*4+1]=l[1]*k;tint[i*4+2]=l[2]*k;tint[i*4+3]=(g+.1)/8}
      else if(EIGENE){tint[i*4]=k*(1+.12*(r2-.5));tint[i*4+1]=k;tint[i*4+2]=k*(.95+.1*r3);tint[i*4+3]=1}
      else{const c=RIFF.test(name)?KORALLEN[hash(o,7)*KORALLEN.length|0]:EIGENTON[name]??EINS;tint[i*4]=k*(1+.10*(r2-.5))*c[0];tint[i*4+1]=k*c[1];tint[i*4+2]=k*.95*c[2];tint[i*4+3]=1}
    }
    z={n,mats,tint,pos,kranz};this.zellen.set(key,z);return z
  }
  // A shell of rock is pushed into its wall until its rim is under the ground all around; where that would take it in altogether, a smaller one
  anlegen(m,o){let s=Math.hypot(m[o+4],m[o+5],m[o+6]);const e=this.e,R=e.R,p=new Vector3(),n=[m[o+4]/s,m[o+5]/s,m[o+6]/s],l=1/Math.hypot(m[o+12],m[o+13],m[o+14]),steil=(n[0]*m[o+12]+n[1]*m[o+13]+n[2]*m[o+14])*l,ort=[m[o+12],m[o+13],m[o+14]]
    for(const klein of[1,.68,.68,.68]){let tief=0;s*=klein;for(let i=0;i<11;i++)m[o+i]*=klein;for(let i=0;i<3;i++)m[o+12+i]=ort[i]
    for(let v=0;v<5;v++){let frei=0;for(const[r,y]of[[4.6,-1.25],[3.7,-1.38],[2.4,-1.38]])for(let k=0;k<24;k++){const x=Math.cos(k*TAU/24)*r,z=Math.sin(k*TAU/24)*r;p.set(m[o]*x+m[o+4]*y+m[o+8]*z+m[o+12],m[o+1]*x+m[o+5]*y+m[o+9]*z+m[o+13],m[o+2]*x+m[o+6]*y+m[o+10]*z+m[o+14]);const q=p.length();frei=Math.max(frei,(q-R-e.height(p.scaleInPlace(1/q)))*steil)}
      if(frei<.02)return;tief+=frei*1.1;if(tief>s)break;for(let i=0;i<3;i++)m[o+12+i]-=n[i]*frei*1.1}}
    for(let i=0;i<11;i++)m[o+i]=0}
  // A knoll sinks straight down until its root is in the ground on the low side too; on a steep wall it is drawn out to a pillar first, or it would sink in altogether
  senken(m,o){const e=this.e,p=new Vector3(),l=1/Math.hypot(m[o+12],m[o+13],m[o+14]);let frei=0;for(const lauf of[0,1]){frei=0
    for(const[a,b,y]of[[1.8,1.5,-2.05],[1.08,.9,-2.05],[1.84,1.84,-2.53]])for(let k=0;k<24;k++){const x=Math.cos(k*TAU/24)*a,z=Math.sin(k*TAU/24)*b;p.set(m[o]*x+m[o+4]*y+m[o+8]*z+m[o+12],m[o+1]*x+m[o+5]*y+m[o+9]*z+m[o+13],m[o+2]*x+m[o+6]*y+m[o+10]*z+m[o+14]);const q=p.length();frei=Math.max(frei,q-e.R-e.height(p.scaleInPlace(1/q)))}
      if(!lauf){const k=Math.min(1.7,1+.8*frei/(2.05*Math.hypot(m[o+4],m[o+5],m[o+6])+1e-6));for(let i=4;i<7;i++)m[o+i]*=k}}
    for(let i=0;i<3;i++)m[o+12+i]-=m[o+12+i]*l*frei}
  // Collects what the camera can see; returns after everything is loaded when asked to wait.
  async sammle(cam,zoom=1,warten=false){
    const R=this.e.R,rc=cam.length(),alt=Math.max(1,rc-R),u=cam.scale(1/rc),near=[],hor=Math.sqrt(2*R*alt)
    for(let c=0;c<this.mitten.length;c++){const a=Math.acos(clamp(Vector3.Dot(u,this.mitten[c]),-1,1))*R;if(a<860)near.push([c,a])}
    near.sort((a,b)=>a[1]-b[1]);const jobs=[]
    for(const name in this.vor){
      const w=ART[name]??[60,60,0,0],far=Math.min(w[0],alt>60?w[0]*1.25:Math.max(120,hor+Math.sqrt(2*R*14*(FELS.test(name)?1.6:1))+30)),list=near.filter(([c,a])=>a<far+46&&this.vor[name].n[c+1]>this.vor[name].n[c])
      if(!list.length&&!this.arten[name])continue
      const q=this.arten[name],fertig=q?.name?q:q?.fertig;const job=this.art(name).then(q=>{this.arten[name].fertig=q;this.fuelle(q,list,cam,far,w)});if(warten||!this.arten[name].fertig)jobs.push(job)}
    this.inselFuelle(cam,alt)
    if(warten)await Promise.all(jobs)
    await this.kraenze(near,cam)
    if(this.zellen.size>9000)this.zellen.clear()
  }
  // the collars of all stems around are one drawing
  async kraenze(near,cam){
    if(ID!==1)return;const q=await this.art('spankranz'),M=[],C=[];for(const name in KRANZ){if(!this.vor[name])continue;const weit=Math.min(KRANZWEIT,(ART[name]?.[0]??60));for(const[c,w]of near){if(w>weit+46)break;const z=this.zelle(name,c);for(let i=0;i<z.n;i++){if(Math.hypot(z.pos[i*4]-cam.x,z.pos[i*4+1]-cam.y,z.pos[i*4+2]-cam.z)>weit)continue;const o=i*16;for(let k=0;k<16;k++)M.push(k<12?z.kranz[o+k]*KRANZ[name]:z.kranz[o+k]);C.push(1,1,1,1);if(NASS.test(name))C[C.length-4]=1.7}}}
    const m=q.stufen[0][0],n=C.length/4;m.thinInstanceSetBuffer('matrix',new Float32Array(n?M:16),16,false);m.thinInstanceSetBuffer('color',new Float32Array(n?C:4),4,false);m.thinInstanceCount=n;m.setEnabled(n>0)
  }
  fuelle(q,list,cam,far,w){                                  // the count goes first: Babylon uploads only as many as it knows of
    const zahl=[0,0,0,0],lod=w[0]>w[1],stufen=[...q.stufen,q.wurf],gross=HAUBE.test(q.name);let total=0,kalt=false;   // broken rock comes in all sizes: a small piece is drawn as far as it can be seen
    for(const[c]of list)total+=this.vor[q.name].n[c+1]-this.vor[q.name].n[c]
    for(let i=0;i<4;i++)if(!q.puffer[i]||q.puffer[i].m.length<total*16){if(i&&!lod||i>2&&!q.wurf.length)continue;q.puffer[i]={m:new Float32Array(Math.ceil(total*1.4+16)*16),t:new Float32Array(Math.ceil(total*1.4+16)*4),neu:true}}
    for(const[c]of list){const z=this.zelle(q.name,c)
      for(let i=0;i<z.n;i++){const d=Math.hypot(z.pos[i*4]-cam.x,z.pos[i*4+1]-cam.y,z.pos[i*4+2]-cam.z);if(d>far)continue;let nah=w[1];if(gross){const o=i*16,k=Math.hypot(z.mats[o+8],z.mats[o+9],z.mats[o+10]);if(d>k*190||!k)continue;nah*=clamp(k,.45,1.3)}if(z.tint[i*4+3]<.9)kalt=true;for(const s of[!lod||d<nah?0:d<nah*2.7?1:2,q.wurf.length&&d<w[1]*1.6?3:-1]){if(s<0)continue;const p=q.puffer[s],o=zahl[s]++;p.m.set(z.mats.subarray(i*16,i*16+16),o*16);p.t.set(z.tint.subarray(i*4,i*4+4),o*4)}}}
    for(let i=0;i<4;i++){const p=q.puffer[i];if(!p)continue
      for(const m of stufen[i]){
        if(p.neu){m.thinInstanceSetBuffer('matrix',p.m,16,false);m.thinInstanceSetBuffer('color',p.t,4,false)}else if(zahl[i]){m.thinInstanceCount=zahl[i];m.thinInstanceBufferUpdated('matrix');m.thinInstanceBufferUpdated('color')}
        m.thinInstanceCount=zahl[i];m.setEnabled(zahl[i]>0&&(kalt||m.material!==this.schnee||!gross))}
      p.neu=false}
    q.zahl=zahl
  }
  // Single plants at a place, for trial pictures: [{name, x, z, rot, s, stufe}]
  async stell(ort,liste){
    for(const name of new Set(liste.map(p=>p.name))){const q=await this.art(name),L=liste.filter(p=>p.name===name),m=new Float32Array(L.length*16),t=new Float32Array(L.length*4).fill(1),d=new Vector3(),w=ART[name]
      for(const[i,p]of L.entries()){ort.dir(p.x,p.z,d);const c=this.e.chart(d,{}),s=p.s??1;setze(m,i*16,this.e,c.f,c.x,c.y,d,this.e.raw(c.f,c.x,c.y)+w[2]*s,p.rot??0,s,s,s,0,0,0,EISEN.test(name)?null:NEIGUNG[name]??KEINE)}
      for(const k of[...q.stufen[L[0].stufe??0],...q.wurf]){k.thinInstanceSetBuffer('matrix',m,16,false);k.thinInstanceSetBuffer('color',t,4,false);k.thinInstanceCount=L.length;k.setEnabled(true)}}
  }
  hartes(name){return(ART[name]?.[3]??0)>.25||FELS.test(name)||name==='bogenlaeufer'}      // stops whoever walks, swims or flies into it
  // Trunks and rocks around a point, in the coordinates of a place: [x, z, radius]
  hart(ort,reach){const out=[],p=ort.c.scale(this.e.R+ort.height(0,0));for(let c=0;c<this.mitten.length;c++){if(Math.acos(clamp(Vector3.Dot(ort.c,this.mitten[c]),-1,1))*this.e.R>reach+50)continue
      for(const name in this.vor){if(!((ART[name]?.[3]??0)>.3)||this.vor[name].n[c+1]===this.vor[name].n[c])continue;const z=this.zelle(name,c);for(let i=0;i<z.n;i++){const v=T4.set(z.pos[i*4],z.pos[i*4+1],z.pos[i*4+2]);if(Vector3.Distance(v,p)>reach+8)continue;const l=ort.local(v.normalizeToNew());out.push([l[0],l[1],z.pos[i*4+3]])}}}
    return out}
  // Grass grows in squares of eight metres around the player and is forgotten again behind him.
  async wiese(cam,ms){
    const e=this.e,N=e.N-1,alt=cam.length()-e.R,c=e.chart(cam.normalizeToNew()),arten=Object.keys(GRAS);if(!this.grasda){this.grasda=true;for(const k of arten)(await this.art(k)).fertig=1}
    const t0=performance.now(),want=[],n=N/FELD;if(alt<60)for(let j=-7;j<=7;j++)for(let i=-7;i<=7;i++){const a=Math.floor(c.x/FELD)+i,b=Math.floor(c.y/FELD)+j;if(a<0||b<0||a>=n||b>=n){const d=e.dir(c.f,clamp((a+.5)*FELD,-60,N+60),(b+.5)*FELD,new Vector3()),q=e.chart(d,{});want.push([q.f,Math.floor(q.x/FELD),Math.floor(q.y/FELD),Math.hypot(i,j)]);continue}want.push([c.f,a,b,Math.hypot(i,j)])}
    want.sort((a,b)=>a[3]-b[3]);const da=[],keys=new Set();let offen=false
    for(const[f,a,b,r]of want){if(r*FELD>GRASWEIT+6)continue;const k=f+'/'+a+'/'+b;if(keys.has(k))continue;keys.add(k);let z=this.gras.get(k);if(!z){if(performance.now()-t0>ms){offen=true;continue}z=this.halme(f,a,b);this.gras.set(k,z)}z.r=r;da.push(z)}
    const sig=[...keys].join()+da.length,weit=r=>r*FELD>18;if(sig!==this.grasSig){this.grasSig=sig
      for(const name of arten){const q=await this.art(name);if(!q.stufen[1].length){const l=q.fern;this.s.addMesh(l);l.receiveShadows=true;l.isPickable=false;l.alwaysSelectAsActiveMesh=true;q.stufen[1].push(l)}   // beyond 18 m fewer, broader parts
        for(const st of[0,1]){const L=st&&name==='gras_kurz'?[]:da.filter(z=>weit(z.r)===(st>0));let n=0;for(const z of L)n+=z[name].length/16;const p=q.puffer[st]&&q.puffer[st].m.length>=n*16?q.puffer[st]:q.puffer[st]={m:new Float32Array(Math.ceil(n*1.3+64)*16),t:new Float32Array(Math.ceil(n*1.3+64)*4),neu:true};let o=0
          for(const z of L){p.m.set(z[name],o*16);p.t.set(z[name+'t'],o*4);o+=z[name].length/16}
          for(const m of q.stufen[st]){if(p.neu){m.thinInstanceSetBuffer('matrix',p.m,16,false);m.thinInstanceSetBuffer('color',p.t,4,false)}else if(n){m.thinInstanceCount=n;m.thinInstanceBufferUpdated('matrix');m.thinInstanceBufferUpdated('color')}m.thinInstanceCount=n;m.setEnabled(n>0)}p.neu=false}}}
    if(this.gras.size>900)for(const k of this.gras.keys())if(!keys.has(k)){this.gras.delete(k);if(this.gras.size<500)break}
    return offen
  }
  halme(f,a,b){
    if(EIGENE)return this.halme2(f,a,b)
    const e=this.e,bios=e.p.biome,out={},d=new Vector3(),frei=e.p.fabrikDir;for(const[name,[t,dichte]]of Object.entries(GRAS)){
      const m=[],c=[],heiss=Math.cos(78/e.R);for(let i=0;i<dichte;i++){
        const s=a*4099+b*131+f*17+t*7919,r=k=>hash(s,i,k),gx=(a+r(1))*FELD,gy=(b+r(2))*FELD;e.dir(f,gx,gy,d);if(Vector3.Dot(d,MAG)>heiss)continue;const g=e.ground(d),q=g[0],z=g[1],w=k=>(q===k?1-g[2]:0)+(z===k?g[2]:0)
        const s0=Math.abs(Vector3.Dot(d,MAG)),pol=smooth(s0,.36,.52);const zone=t>6?vn3(d.x*24,d.y*24,d.z*24):0;let p=t===0||t===3?(w(0)*1.25+w(2)*(t===3?1.15:.55)+w(3)*(t===3?.55:.30)+w(12)*(t===3?1.1:.5)+w(5)*(t===3?.20:.10))*(t===3?1-pol:pol):t===1?w(13)*1.1+w(1)*.75+w(4)*.05+w(3)*.10:t===4?(w(8)*.55+w(9)*.16)*smooth(Math.abs(vn3(d.x*31+5,d.y*31,d.z*31)-.5),.10,.18):t===5?w(4)*.50+w(5)*.60+w(6)*.45+w(7)*.45+w(11)*.30+w(12)*.75+w(2)*.20:t===6?w(10)*.75+w(11)*.10:t===7?w(8)*.85*smooth(zone,.50,.62)+w(9)*.55*smooth(zone,.56,.40):0;if(r(3)>p*1.9)continue
        const horst=smooth(vn3(d.x*231+t*9,d.y*231,d.z*231),.30,.70),feld=t===4||t===7?1:smooth(vn3(d.x*52,d.y*52,d.z*52),.29,.50);p*=(.10+1.9*horst**1.5)*(.05+1.25*feld)   // everything grows in clumps, the tallest in their middle, and the clumps in wide nests with bare ground between them: GROUND in shader.js draws the same nests
        if(r(3)>p*(t>3?.55+.9*strang(d):.16+1.75*strang(d)))continue
        const h=e.raw(f,gx,gy);if(h<.3||bios[g[3]]==='moor'&&h<.55+.5*r(9))continue
        if(frei&&Vector3.Distance(d,frei)*e.R<30&&Math.abs(kurz(d,frei,e.R))<5)continue
        const sc=((t===0?.60:t===3?.50:t>3?.62:.42)+(t===0?.95:.72)*r(4)**(t===0?3.2:2))*(.62+.80*horst)*(.70+.30*feld),o=new Float32Array(16);if(!setze(o,0,e,f,gx,gy,d,h-.014-.045*sc,r(5)*TAU,sc,sc*(.8+.5*r(6)),sc,1,0,.8,NEIGUNG[name]))continue;for(const v of o)m.push(v);const k=.80+.36*r(7);c.push(k*(1+.16*(r(8)-.3)),k,1,1)}
      out[name]=new Float32Array(m);out[name+'t']=new Float32Array(c)}
    return out}
  // the same squares for the second planet: which tuft grows where is told by its own table
  // whether snow is drawn at a place: the rim of zwei/shader.js, with the same noise.  No blade pierces closed snow
  verschneit(f,x,y,d,r){const M=this.e.M,b=this.e.b[f],i=Math.min(x/2,M-1.001),j=Math.min(y/2,M-1.001),p=i|0,q=j|0,u=i-p,v=j-q;let s=0;for(let t=0;t<4;t++){const o=((q+(t>>1))*M+p+(t&1))*4,w=(t&1?u:1-u)*(t>>1?v:1-v),k=b[o+1]/255;s+=w*((b[o]>>4===10?1-k:0)+((b[o]&15)===10?k:0))}
    if(s<.02)return false;const n=(k,a)=>vn3(d.x*r*k+a,d.y*r*k+a,d.z*r*k+a);return s+.55*n(.8,61)+.34*n(1.7,4)+.16*n(3.1,9)-.525+.30*smooth(s,.55,.90)+schneerest(d.x*r,d.y*r,d.z*r,s)>.47}
  halme2(f,a,b){
    const e=this.e,out={},d=new Vector3(),frei=e.p.fabrikDir
    for(const[name,[t,dichte,wo,gr0,gr1,horstig]]of Object.entries(GRAS)){const m=[],c=[]
      for(let i=0;i<dichte;i++){const s=a*4099+b*131+f*17+t*7919,r=k=>hash(s,i,k),gx=(a+r(1))*FELD,gy=(b+r(2))*FELD;e.dir(f,gx,gy,d);const g=e.ground(d);let p=0;
        for(const k in wo){const n=e.p.ground.indexOf(k);if(g[0]===n)p+=wo[k]*(1-g[2]);if(g[1]===n)p+=wo[k]*g[2]}if(r(3)>p*1.5)continue
        const R=e.R,horst=smooth(vn3(d.x*R*.23+t*9,d.y*R*.23,d.z*R*.23),.30,.70),feld=smooth(vn3(d.x*R*.05+t*5,d.y*R*.05,d.z*R*.05),.30,.62);if(r(3)>p*mix(1,(.12+1.5*horst)*(.10+1.3*feld),horstig))continue
        const h=e.raw(f,gx,gy);if(h<.28||this.verschneit(f,gx,gy,d,R+h))continue;if(frei&&Vector3.Distance(d,frei)*R<27&&(t!==7||Math.abs(kurz(d,frei,R))<9))continue   // between the buildings only the short sward grows, and not in the middle
        const sc=mix(gr0,gr1,r(4)**1.5)*(.75+.5*horst),o=new Float32Array(16);if(!setze(o,0,e,f,gx,gy,d,h-.02,r(5)*TAU,sc*1.05,sc*(.8+.45*r(6)),sc*1.05,1,0,.95,KEINE))continue;for(const v of o)m.push(v);const k=.84+.32*r(7);c.push(k*(1+.10*(r(8)-.5)),k,k*.98,1)}
      out[name]=new Float32Array(m);out[name+'t']=new Float32Array(c)}
    return out}
  // The floating mountains with everything that grows, hangs and falls on them.
  // The belt is one body that turns around the magnetic axis at walking pace; here its angle.
  dreheGurt(w){const g=this.gurt;if(!g||g.w===w)return;g.w=w;Quaternion.RotationAxisToRef(MAG,w,g.rotationQuaternion);g.rotationQuaternion.conjugateToRef(g.zurueck)
    if(this.gCam&&Math.abs(w-(g.fuell??9))*this.e.R>9){g.fuell=w;this.inselFuelle(...this.gCam)}}
  async schweben(){
    const g=this.gurt=new TransformNode('Gurt',this.s);g.rotationQuaternion=Quaternion.Identity();g.zurueck=Quaternion.Identity();g.w=0;this.e.gurt=p=>p.rotateByQuaternionToRef(g.zurueck,GP)
    const e=this.e,R=e.R,liste=e.p.schwebe,infos=await Promise.all([1,2,3].map(i=>json(`/modelle/schwebe${i}.json`).catch(()=>null))),je={},put=(name,m,t)=>{const q=je[name]??={m:[],t:[]};q.m.push(...m);q.t.push(...t)};this.faelle=[];if(infos.includes(null))return
    for(const[n,b]of liste.entries()){
      const info=infos[b.m-1],c=new Vector3(...b.d),x=Vector3.Cross(new Vector3(0,1,0),c).normalize(),z=Vector3.Cross(x,c),co=Math.cos(b.rot),si=Math.sin(b.rot),s=b.s,ex=x.scale(co).add(z.scale(-si)),ez=x.scale(si).add(z.scale(co)),o=c.scale(R+b.y)
      const M=[ex.x*s,ex.y*s,ex.z*s,0,c.x*s,c.y*s,c.z*s,0,ez.x*s,ez.y*s,ez.z*s,0,o.x,o.y,o.z,1],k=.92+.16*hash(n,1);put('schwebe'+b.m,M,[.50*k,.50*k,.47*k,7.1/8])
      const welt=(px,py,pz)=>new Vector3(o.x+(ex.x*px+c.x*py+ez.x*pz)*s,o.y+(ex.y*px+c.y*py+ez.y*pz)*s,o.z+(ex.z*px+c.z*py+ez.z*pz)*s)
      const g=info.top,topAt=(px,pz)=>{const i=(px/g.step+g.n/2),j=(pz/g.step+g.n/2);if(i<0||j<0||i>=g.n-1||j>=g.n-1)return null;const a=i|0,b=j|0,u=i-a,v=j-b,h=[g.h[b*g.n+a],g.h[b*g.n+a+1],g.h[(b+1)*g.n+a],g.h[(b+1)*g.n+a+1]];if(h.some(q=>q==null))return null;return(h[0]*(1-u)+h[1]*u)*(1-v)+(h[2]*(1-u)+h[3]*u)*v}
      e.inseln.push({top:p=>{const dx=p.x-o.x,dy=p.y-o.y,dz=p.z-o.z,px=(dx*ex.x+dy*ex.y+dz*ex.z)/s,pz=(dx*ez.x+dy*ez.y+dz*ez.z)/s;if(Math.abs(px)>40||Math.abs(pz)>40)return null;const h=topAt(px,pz);return h==null?null:welt(px,h,pz).length()-R},o,s,welt,topAt,info})
      const steh=(name,px,py,pz,sc,rot,hang)=>{const p=welt(px,py,pz),a=Math.cos(rot)*sc,q=Math.sin(rot)*sc,u=c,y=hang?-1:1;put(name,[ex.x*a-ez.x*q,ex.y*a-ez.y*q,ex.z*a-ez.z*q,0,u.x*sc,u.y*sc,u.z*sc,0,ex.x*q+ez.x*a,ex.y*q+ez.y*a,ex.z*q+ez.z*a,0,p.x,p.y,p.z,1],[k,k,k*.95,1])}
      const klein=n>=liste.length-7,area=klein?5:Math.round(34*s*s+6);for(let i=0,got=0;i<area*7&&got<area;i++){const a=hash(n,i,3)*TAU,r=Math.sqrt(hash(n,i,4))*30,px=Math.cos(a)*r,pz=Math.sin(a)*r,h=topAt(px,pz);if(h==null)continue;const h2=topAt(px+1.5,pz),h3=topAt(px,pz+1.5);if(h2==null||h3==null||Math.hypot(h2-h,h3-h)>1.6)continue;got++
        const w=hash(n,i,5);steh(w<.42?'segel':w<.55?'harfe':'uhrfeder_weit',px,h-.12/s,pz,(w<.55?.62+.55*hash(n,i,6):.9+.8*hash(n,i,6)),hash(n,i,7)*TAU)
        for(let j=0;j<4;j++){const qx=px+(hash(n,i,20+j)-.5)*7,qz=pz+(hash(n,i,30+j)-.5)*7,qh=topAt(qx,qz);if(qh!=null)steh(j<2?'uhrfeder_weit':'gras_buegel_weit',qx,qh-.04/s,qz,.8+.9*hash(n,i,40+j),hash(n,i,50+j)*TAU)}}
      for(const[j,[y,r,weit]]of(info.spalten??[]).entries())for(let i=0;i<5+4*s;i++){const a=hash(n,i,60+j)*TAU,l=r*(.15+.95*hash(n,i,70+j)),g=(.16+.30*hash(n,i,80+j)**2)*weit/3.4,q=Quaternion.RotationYawPitchRoll(hash(n,i,90+j)*6,.35*(hash(n,i,91+j)-.5),.35*(hash(n,i,92+j)-.5))   // splinters that found no place hang in the gaps between the slabs
        const T=Matrix.Compose(new Vector3(g*1.3,g*.42,g*.9),q,new Vector3(Math.cos(a)*l,y+(hash(n,i,93+j)-.5)*weit*.45,Math.sin(a)*l)).multiply(Matrix.FromArray(M));put('fels_block1_frei',T.asArray(),[.80,.78,.80,7.1/8])}
      for(const[i,p]of info.rand.entries()){if(hash(n,i,9)<.25)continue;steh('haengeranke',p[0],p[1],p[2],(.8+1.3*hash(n,i,10))*Math.max(.7,Math.sqrt(s)),hash(n,i,11)*TAU)}
      if(s>.5)for(const p of info.fall.slice(0,s>.8?2:1))this.faelle.push({tief:b.y-34,p:welt(...p),up:c,out:ex.scale(p[0]).add(ez.scale(p[2])).normalize(),w:1.1+1.5*s})
    }
    for(let i=0;i<150;i++){const b=liste[i%liste.length],s=.6+2.6*hash(i,1)**2,a=hash(i,2)*TAU,r=(26+30*hash(i,3))*b.s,c=new Vector3(...b.d),x=Vector3.Cross(new Vector3(0,1,0),c).normalize(),z=Vector3.Cross(x,c),d=c.scale(R).add(x.scale(Math.cos(a)*r)).add(z.scale(Math.sin(a)*r)).normalize(),q=Quaternion.RotationYawPitchRoll(hash(i,4)*6,hash(i,5)*6,hash(i,6)*6),p=d.scale(R+b.y+(hash(i,7)*46-34)*b.s)
      put('fels_block1_frei',Matrix.Compose(new Vector3(s,s*.9,s*1.1),q,p).asArray(),[.95,.95,.90,7.1/8])}
    this.inseln=[];for(const[name,q]of Object.entries(je)){const box=await this.art(name),n=q.m.length/16
      this.inseln.push({art:box,far:box.werte[0],nah:box.werte[1],n,m:new Float32Array(q.m),t:new Float32Array(q.t),stufen:box.stufen.map((L,i)=>L.length?{m:new Float32Array(n*16),t:new Float32Array(n*4),netze:L.map(m=>{const k=m.clone(name);k.makeGeometryUnique();k.alwaysSelectAsActiveMesh=k.doNotSyncBoundingInfo=true;k.isPickable=false;k.receiveShadows=true;k.parent=g;k.setEnabled(false);if(i<2&&/^(schwebe|segel|kelch)/.test(name))this.werfer.push(k);return k})}:null)})}
  }
  inselFuelle(cam,alt){                                        // near islands in full detail, far ones and their trees light
    this.gCam=[cam.clone(),alt];cam=this.gurt?cam.rotateByQuaternionToRef(this.gurt.zurueck,new Vector3()):cam
    for(const q of this.inseln??[]){const zahl=[0,0,0],far=alt>250?q.far:Math.min(q.far,1300)
      for(let i=0;i<q.n;i++){const d=Math.hypot(q.m[i*16+12]-cam.x,q.m[i*16+13]-cam.y,q.m[i*16+14]-cam.z);if(d>far)continue;const s=d<q.nah?0:d<q.nah*2.7?1:2,p=q.stufen[s],o=zahl[s]++;p.m.set(q.m.subarray(i*16,i*16+16),o*16);p.t.set(q.t.subarray(i*4,i*4+4),o*4)}
      for(const[i,p]of q.stufen.entries())if(p)for(const m of p.netze){if(!p.da){m.thinInstanceSetBuffer('matrix',p.m,16,false);m.thinInstanceSetBuffer('color',p.t,4,false)}else if(zahl[i]){m.thinInstanceCount=zahl[i];m.thinInstanceBufferUpdated('matrix');m.thinInstanceBufferUpdated('color')}m.thinInstanceCount=zahl[i];m.setEnabled(zahl[i]>0)}
      for(const p of q.stufen)if(p)p.da=true}
  }
}
const DECKEN={grasland:1,wald:2,gebirge:1,wueste:3,himmel:7,moor:2,glut:5,kristall:0,steinwald:1,eis:4,kueste:2,riff:6}
const kurz=(d,c,R)=>{const e=Vector3.Cross(new Vector3(0,1,0),c).normalize();return Vector3.Dot(d,Vector3.Cross(e,c))*R}
const GP=new Vector3(),T4=new Vector3(),TF=new Vector3(),A1=new Vector3(),A2=new Vector3()
// Writes a matrix that stands on the ground; tilt 0 = upright, 1 = with the slope.  Returns false when the slope is steeper than the limit.
// lehnt: [share, most] of the field a stem follows; null = stone of the field, whose x-axis lies along the field instead.
function setze(m,o,e,f,gx,gy,d,y,rot,sx,sy,sz,tilt,kipp,limit,lehnt,weit=.7,wand=false){
  const N=e.N-1,R=e.R;let ux=d.x,uy=d.y,uz=d.z
  const a=e.p.faces[f][0];let ax=a[0]-ux*(a[0]*ux+a[1]*uy+a[2]*uz),ay=a[1]-uy*(a[0]*ux+a[1]*uy+a[2]*uz),az=a[2]-uz*(a[0]*ux+a[1]*uy+a[2]*uz),l=1/Math.hypot(ax,ay,az);ax*=l;ay*=l;az*=l
  let bx=uy*az-uz*ay,by=uz*ax-ux*az,bz=ux*ay-uy*ax                              // b = up x a, along the second axis of the face
  if(tilt){const k=weit,h=e.raw(f,gx,gy),gu=(e.raw(f,Math.min(N,gx+k),gy)-e.raw(f,Math.max(0,gx-k),gy))/(2*k)*tilt,gv=(e.raw(f,gx,Math.min(N,gy+k))-e.raw(f,gx,Math.max(0,gy-k)))/(2*k)*tilt;if(limit&&Math.hypot(gu,gv)>limit)return false
    ux-=ax*gu+bx*gv;uy-=ay*gu+by*gv;uz-=az*gu+bz*gv;l=1/Math.hypot(ux,uy,uz);ux*=l;uy*=l;uz*=l;const t=ax*ux+ay*uy+az*uz;ax-=ux*t;ay-=uy*t;az-=uz*t;l=1/Math.hypot(ax,ay,az);ax*=l;ay*=l;az*=l;bx=uy*az-uz*ay;by=uz*ax-ux*az;bz=ux*ay-uy*ax}
  if(wand)rot=Math.atan2(d.x*ax+d.y*ay+d.z*az,d.x*bx+d.y*by+d.z*bz)+(rot/TAU-.5)*.25                       // its back is up the wall
  const nx0=ux,ny0=uy,nz0=uz,schub=lehnt?.[3];
  if(lehnt!==undefined&&lehnt!==KEINE){const[s,w]=feld(d,TF)
    const z=rot/TAU;if(!lehnt||lehnt[2])rot=Math.atan2(-(TF.x*bx+TF.y*by+TF.z*bz),TF.x*ax+TF.y*ay+TF.z*az)+(z-.5)*(lehnt?.[2]??.16)
    if(lehnt){const g=Math.min(w*lehnt[0],lehnt[1])*smooth(Math.abs(s),.02,.16)*(.86+.28*z),c=Math.cos(g),q=Math.sin(g);ux=ux*c+TF.x*q;uy=uy*c+TF.y*q;uz=uz*c+TF.z*q;l=1/Math.hypot(ux,uy,uz);ux*=l;uy*=l;uz*=l
      if(!schub){const t=ax*ux+ay*uy+az*uz;ax-=ux*t;ay-=uy*t;az-=uz*t;l=1/Math.hypot(ax,ay,az);ax*=l;ay*=l;az*=l;bx=uy*az-uz*ay;by=uz*ax-ux*az;bz=ux*ay-uy*ax}}}
  // rot is the chart angle of the back (-z) of the model: atan2(along a, along b)
  const c=Math.cos(rot),s=Math.sin(rot);let zx=-(ax*s+bx*c),zy=-(ay*s+by*c),zz=-(az*s+bz*c),xx=ny0*zz-nz0*zy,xy=nz0*zx-nx0*zz,xz=nx0*zy-ny0*zx;if(!schub){xx=uy*zz-uz*zy;xy=uz*zx-ux*zz;xz=ux*zy-uy*zx}
  if(kipp){const p=Math.cos(kipp),q=Math.sin(kipp),nx=ux*p+zx*q,ny=uy*p+zy*q,nz=uz*p+zz*q;zx=zx*p-ux*q;zy=zy*p-uy*q;zz=zz*p-uz*q;ux=nx;uy=ny;uz=nz}
  m[o]=xx*sx;m[o+1]=xy*sx;m[o+2]=xz*sx;m[o+4]=ux*sy;m[o+5]=uy*sy;m[o+6]=uz*sy;m[o+8]=zx*sz;m[o+9]=zy*sz;m[o+10]=zz*sz;m[o+12]=d.x*(R+y);m[o+13]=d.y*(R+y);m[o+14]=d.z*(R+y);m[o+15]=1;return true
}
// Columns that grew in the field: from the foot they part and lean over to both sides, like filings on a pole
function faecher(m,P){
  for(let i=0;i<P.length;i+=3){const y=Math.max(0,P[i+1]),z=P[i+2],x=P[i],a=clamp(z*.26,-.9,.9)*Math.min(1.25,y*.30)+.10*Math.sin(x*1.3+z*.7)*y*.3,r=y;P[i+1]=P[i+1]<0?P[i+1]:r*Math.cos(a)*(1+.10*Math.cos(z*1.7));P[i+2]=z+r*Math.sin(a);P[i]=x*(1+.05*y)}
  m.setVerticesData('position',P);const N=[];VertexData.ComputeNormals(P,m.getIndices(),N);const alt=m.getVerticesData('normal');for(let i=0;i<N.length;i+=3)if(N[i]*alt[i]+N[i+1]*alt[i+1]+N[i+2]*alt[i+2]<0){N[i]*=-1;N[i+1]*=-1;N[i+2]*=-1}m.setVerticesData('normal',N)}
// Light copy: of leaves every n-th loose piece stays and grows, bark is snapped to a coarse grid.
function leichter(m,name,anteil,scene){
  const P=m.getVerticesData('position'),N=m.getVerticesData('normal'),U=m.getVerticesData('uv'),C=m.getVerticesData('color'),W=m.getVerticesData('wind'),I=m.getIndices(),n=P.length/3,blatt=/^(Laub|Glut|Span)$/.test(m.material.name)
  let map=new Int32Array(n),idx=[];const pos=Float32Array.from(P)
  if(blatt){
    const root=Int32Array.from({length:n},(_,i)=>i),find=i=>{while(root[i]!==i)i=root[i]=root[root[i]];return i};for(let i=0;i<I.length;i+=3){const a=find(I[i]);root[find(I[i+1])]=a;root[find(I[i+2])]=a}
    const s=new Map();for(let i=0;i<n;i++){const r=find(i);let q=s.get(r);if(!q)s.set(r,q=[0,0,0,0]);q[0]+=P[i*3];q[1]+=P[i*3+1];q[2]+=P[i*3+2];q[3]++}
    let k=0;const keep=new Set(),step=Math.max(1,Math.round(1/anteil));for(const r of s.keys())if(k++%step===0)keep.add(r)
    const f=Math.min(3.4,Math.pow(step,.42));for(let i=0;i<n;i++){const r=find(i);if(!keep.has(r))continue;const q=s.get(r);for(let a=0;a<3;a++){const c=q[a]/q[3];pos[i*3+a]=c+(P[i*3+a]-c)*f}}
    for(let i=0;i<I.length;i+=3)if(keep.has(find(I[i])))idx.push(I[i],I[i+1],I[i+2])
  }else{
    const z=anteil,cell=new Map();for(let i=0;i<n;i++){const k=Math.round(P[i*3]/z)+'/'+Math.round(P[i*3+1]/(z*1.6))+'/'+Math.round(P[i*3+2]/z);if(!cell.has(k))cell.set(k,i);map[i]=cell.get(k)}
    for(let i=0;i<I.length;i+=3){const a=map[I[i]],b=map[I[i+1]],c=map[I[i+2]];if(a!==b&&b!==c&&a!==c)idx.push(a,b,c)}
  }
  if(idx.length<12)idx=Array.from(I)                          // too small to thin out: keep the original
  const used=new Map(),J=idx.map(i=>{if(!used.has(i))used.set(i,used.size);return used.get(i)}),old=[...used.keys()],pick=(a,k)=>{const o=new Float32Array(old.length*k);old.forEach((i,j)=>{for(let q=0;q<k;q++)o[j*k+q]=a[i*k+q]});return o}
  const v=new VertexData(),q=new Mesh(name,scene);v.positions=pick(pos,3);v.normals=pick(N,3);if(U)v.uvs=pick(U,2);if(C)v.colors=pick(C,4);v.indices=J;v.applyToMesh(q);if(W)q.setVerticesData('wind',pick(W,4),false,4);q.material=m.material;return q
}
