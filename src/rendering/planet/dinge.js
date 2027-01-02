// Plants and rocks of the planet: only what is near the camera is drawn, as thin instances in three levels of detail.
// Taken over from the design lab (designpilot/leben/welt/dinge.js, D-114), without what only its first planet has.
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import '@babylonjs/core/Meshes/thinInstanceMesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader'
import {clamp,smooth,mix,hash,TAU,vn3,schneerest} from './mathe.js'
import {Plugin} from './kern.js'
import {FELS as STEINHAUT,SCHNEEHAUBE,WIND} from './shader.js'
import {RASEN,rasen} from './gras.js'
import {ARTEN2} from './arten.js'
import {ORT} from './system.js'

// range in metres, reach of the full model, lift (negative = sunk), radius for walking
const ART={fels_block1:[170,170,0,1.3],fels_block2:[170,170,0,1.3],fels_platte:[300,60,-.5,3.6],...ARTEN2.ART}
const NEIGT=/^(gras|fels_platte)/,FELS=/^(fels|findling)/,NASS=/^tang/
const STUFEN=/^(findling|fels_platte|fels_bank|fels_pfeiler|fels_schutt|fels_kuppe|fels_findling)/,HAUBE=/^fels_(bank2?|pfeiler|kuppe|findling|schutt)$/
// half width of the large rocks, which the lab gives no radius for walking
const HART={fels_kuppe:1.5,fels_pfeiler:2.5,fels_bank:2.5,fels_bank2:2.5}
const {EIGEN,SCHATTEN,GRAS,BIEGE}=ARTEN2,FELD=8,GRASWEIT=42

export class Dinge{
  // stell puts a mesh into the space of the planet; frei(x, z, near) tells whether the factory leaves a cell of the atlas to nature
  constructor(scene,erde,stell,frei){this.s=scene;this.e=erde;this.stell=stell;this.frei=frei;this.modelle={};this.arten={};this.winds=[];this.glueht=[];this.gemeinsam={};this.zeit=[erde.R,0,0,0];this.auge=[0,0,0,0];this.zellen=new Map();this.gras=new Map();this.werfer=[]}
  load(b){this.vor={};const n=6*this.e.p.cells**2
    for(const[k,q]of Object.entries(this.e.p.items))this.vor[k]={n:new Uint32Array(b,q.at,n+1),a:new Uint16Array(b,q.at+(n+1)*4,q.count*3),s:q.scale}
    const C=this.e.p.cells,w=(this.e.N-1)/C;this.mitten=[];for(let f=0;f<6;f++)for(let j=0;j<C;j++)for(let i=0;i<C;i++)this.mitten.push(this.e.dir(f,(i+.5)*w,(j+.5)*w,new Vector3()))
    this.felsBild=new Texture(ORT+'quellen/cliff_side_d.jpg',this.s)
  }
  async modell(name){return this.modelle[name]??=(async()=>{
    if(RASEN.includes(name))return rasen(name,this.s)
    const box=await LoadAssetContainerAsync(ORT+'modelle/'+name+'.glb',this.s)
    for(const m of box.materials){
      if(/^(Laub|Glut|Rinde|Film)$/.test(m.name)){                    // all plants share one leaf atlas in memory
        const first=this.gemeinsam[m.name]??=m
        if(first!==m)for(const k of['albedoTexture','bumpTexture','metallicTexture','emissiveTexture'])if(first[k]&&m[k]&&m[k]!==first[k]){const old=m[k];m[k]=first[k];old.dispose()}
        m.twoSidedLighting=false;m.backFaceCulling=false
        if(m.name==='Laub'||m.name==='Film'){m.subSurface.isTranslucencyEnabled=true;m.subSurface.translucencyIntensity=.50;m.subSurface.useAlbedoToTintTranslucency=true;m.subSurface.tintColor=new Color3(1,1,.80);m.specularIntensity=.12}
      }
      if(m.emissiveTexture||m.name==='Glut'||m.name==='Leuchten')this.glueht.push([m,m.emissiveColor.multiply(m.name==='Glut'||m.name==='Leuchten'?new Color3(2.1,.72,1.55):Color3.White())])
    }
    for(const m of box.meshes)if(!m.getTotalVertices()){m.scaling.setAll(1);m.rotationQuaternion=null;m.rotation.setAll(0)}   // the numbers as they stand in the file: the planet is mirrored as a whole
    return box})()}
  async teil(name){const b=await LoadAssetContainerAsync(ORT+'modelle/'+name+'.glb',this.s);for(const m of b.meshes)if(!m.getTotalVertices()){m.scaling.setAll(1);m.rotationQuaternion=null;m.rotation.setAll(0)}return b}
  // Registers a kind: three levels of detail as thin instances.
  async art(name){return this.arten[name]??=(async()=>{
    const box=await this.modell(name).catch(()=>null),nass=NASS.test(name);if(!box){console.warn('fehlt: '+name);return{name,wurf:[],stufen:[[],[],[]],zahl:[0,0,0],werte:ART[name]??[60,60,0,0],puffer:[],fels:false}}
    const fels=FELS.test(name),q={name,fels,stufen:[[],[],[]],wurf:[],zahl:[0,0,0],werte:ART[name]??[60,60,0,0],puffer:[]}
    const lod=q.werte[0]>q.werte[1],eigen=EIGEN.test(name),fern=lod&&(eigen||STUFEN.test(name))?await Promise.all([1,2].map(i=>this.teil(`${name}_${i}`))):[]   // everything is loaded before the first mesh enters the scene
    if(fels)for(const m of box.materials){m.albedoColor=new Color3(1,1,1);m.specularIntensity=.5;new Plugin(m,'Fels',{fBasis:this.zeit,fArt:[.8,0,0,box.meshes.reduce((h,m)=>m.getTotalVertices()?Math.max(h,m.getBoundingInfo().boundingBox.maximum.y):h,.5)]},{tFels:this.felsBild,tStein:this.steinBild??=new Texture(ORT+'quellen/Rock058_p.jpg',this.s),tSchnee:this.schneeBild??=new Texture(ORT+'quellen/Snow010A_p.jpg',this.s)},STEINHAUT)}
    const netze=box.meshes.filter(m=>m.getTotalVertices());let H=.1,weit=.02;for(const m of netze){m.setParent(null);m.bakeCurrentTransformIntoVertices();const P=m.getVerticesData('position'),W=m.getVerticesData('uv2');for(let i=1;i<P.length;i+=3)H=Math.max(H,Math.abs(P[i]));for(let i=0;W&&i<W.length;i+=2)weit=Math.max(weit,W[i])}
    const biegt=(BIEGE[name]??(H>3?.022:H>1?.07:.16))*H,schwung=(nass?.06+.08*H:.05+.03*H)/weit,takt=nass?-1:clamp(3.6/Math.sqrt(H),1,4)   // tall trees rock slowly, herbs quickly
    const windig=m=>{const uv=m.getVerticesData('uv2');if(!uv||fels)return
        const P=m.getVerticesData('position'),n=uv.length/2,w=new Float32Array(n*4);for(let i=0;i<n;i++){w[i*4]=uv[i*2]<0?uv[i*2]:uv[i*2]*schwung;w[i*4+1]=uv[i*2+1]*2.4;w[i*4+2]=biegt*Math.pow(Math.abs(P[i*3+1])/H,1.6);w[i*4+3]=takt}
        m.setVerticesData('wind',w,false,4)
        if(!m.material.windy){m.material.windy=true;const u=[0,m.material.name!=='Rinde'?4:0,0,name==='gras_kurz'?17:GRAS[name]?GRASWEIT:q.werte[0]<=100?q.werte[0]:0];this.winds.push(u);new Plugin(m.material,'Wind',{wt:u,wEye:this.auge},{},WIND,['wind'])}}
    if(box.fern&&GRAS[name]){windig(box.fern);q.fern=box.fern}
    for(const m of netze){
      windig(m)
      this.s.addMesh(m);this.stell(m);q.stufen[0].push(m)
      if(fern.length)continue
      if(lod){q.stufen[1].push(leichter(m,name+'1',m.material.name==='Laub'||m.material.name==='Glut'?.16:.30,this.s));q.stufen[2].push(leichter(m,name+'2',m.material.name==='Laub'||m.material.name==='Glut'?.018:1.4,this.s))}
    }
    for(const[i,b]of fern.entries())for(const m of b.meshes)if(m.getTotalVertices()){m.setParent(null);m.bakeCurrentTransformIntoVertices();m.material=q.stufen[0].find(k=>k.material.name===m.material?.name)?.material??q.stufen[0][0].material;if(eigen)windig(m);this.s.addMesh(m);this.stell(m);q.stufen[i+1].push(m)}
    for(const[i,l]of q.stufen.entries())for(const m of l){m.receiveShadows=i<2;m.isPickable=false;m.alwaysSelectAsActiveMesh=true;m.setEnabled(false);if(!SCHATTEN.test(name))continue
      if((fels||!lod)&&!/^fels_(bank|pfeiler|kuppe|schutt)/.test(name)){if(i<1)this.werfer.push(m)}
      else if(i===1){const k=m.clone(name+'_schatten');k.makeGeometryUnique();if(HAUBE.test(name)){const P=k.getVerticesData('position'),n=k.getVerticesData('normal');for(let i=0;i<P.length;i++)P[i]-=.13*n[i];k.setVerticesData('position',P)}   // the coarse body stays inside of the fine one, or it would throw triangles on it
        this.stell(k);this.s.removeMesh(k);q.wurf.push(k);this.werfer.push(k)}}   // plants cast the shadow of their light version: outside the scene, only in the shadow map
    if(HAUBE.test(name))for(const[i,b]of(await Promise.all(['','_1','_2'].map(i=>this.teil(`${name}_schnee${i}`)))).entries())for(const m of b.meshes)if(m.getTotalVertices()){   // the snow that lies on it: a body of its own
      m.setParent(null);m.bakeCurrentTransformIntoVertices();if(!this.schnee){const k=this.schnee=new PBRMaterial('Schneehaube',this.s);k.metallic=0;k.roughness=.85;k.specularIntensity=.5;new Plugin(k,'Haube',{fBasis:this.zeit},{tSchnee:this.schneeBild??=new Texture(ORT+'quellen/Snow010A_p.jpg',this.s)},SCHNEEHAUBE,['uv'])}
      m.material=this.schnee;m.receiveShadows=true;m.isPickable=false;m.alwaysSelectAsActiveMesh=true;m.setEnabled(false);this.s.addMesh(m);this.stell(m);q.stufen[i].push(m)}
    for(const m of box.materials)if(!this.s.materials.includes(m))this.s.addMaterial(m)
    for(const t of box.textures)if(!this.s.textures.includes(t))this.s.addTexture(t)
    return q})()}
  // Matrices of one storage cell (64 m) of a kind.
  zelle(name,c){
    const key=name+c;let z=this.zellen.get(key);if(z)return z
    const v=this.vor[name],a=v.n[c],b=v.n[c+1],n=b-a,f=Math.floor(c/this.e.p.cells**2),e=this.e,mats=new Float32Array(n*16),tint=new Float32Array(n*4),pos=new Float32Array(n*4),platz=new Float32Array(n*2),N=e.N-1,w=ART[name]??[60,60,0,0],fels=FELS.test(name),neigt=NEIGT.test(name)
    const wand=/^fels_(bank|pfeiler)/.test(name),block=name.startsWith('fels_block'),d=new Vector3()
    for(let i=0;i<n;i++){
      const o=(a+i)*3,gx=v.a[o]/65535*N,gy=v.a[o+1]/65535*N,sr=v.a[o+2],s0=v.s[0]+(v.s[1]-v.s[0])*Math.pow((sr>>8)/255,1.4),rot=(sr&255)/255*TAU
      e.dir(f,gx,gy,d);let h=e.raw(f,gx,gy);const r1=hash(o,1),r2=hash(o,2),r3=hash(o,3),gr=e.ground(d),bio=e.p.biome[gr[3]]
      const reach=name==='fels_schutt'?.8*s0:fels&&w[3]?Math.max(.8,w[3]*s0):0;let s=s0;if(reach){let lo=h;for(let k=0;k<24;k++){const t=k/24*TAU,q=reach*[1,.5,1.15,.75][k%4];lo=Math.min(lo,e.raw(f,clamp(gx+Math.cos(t)*q,0,N),clamp(gy+Math.sin(t)*q,0,N)))}if((h-lo)/reach>(block?.58:.75))s=0;h=h*.12+lo*.88}                       // no stone on a wall, and none that shows its underside
      if(name==='fels_schutt'&&gr[0]===10&&s<.16&&r3<.7)s=0;   // small chips lie under the snow
      const y=h+w[2]*(name==='fels_schutt'&&bio==='firn'?.3:1)*s*(block?0:1)-(block?(name==='fels_block2'?.60:.36)*s:0),rund=block||name==='fels_schutt',kuppe=name==='fels_kuppe',x=rund?s*(.85+.5*r1):kuppe?s*(.8+.8*r1):s,yy=name==='fels_schutt'&&bio==='firn'?s*(1.+.5*r2):rund?s*(.7+.4*r2):kuppe?s*(.7+.6*r2):s,zz=rund?s*(.9+.3*r3):s
      setze(mats,i*16,e,f,gx,gy,d,y,rot,x,yy,zz,wand||neigt?1:rund?.8:0,rund?(r2-.5)*(block?1.4:.6):0,0,wand?2.2:.7,wand)
      if(wand)this.anlegen(mats,i*16);else if(kuppe)this.senken(mats,i*16)
      pos[i*4]=mats[i*16+12];pos[i*4+1]=mats[i*16+13];pos[i*4+2]=mats[i*16+14];pos[i*4+3]=w[3]*s;e.platz(d,PL);platz[i*2]=PL.x;platz[i*2+1]=PL.z
      // how cold it is around a stone: .1 snow heaped against its foot, .5 snow only on top
      const k=.86+.28*r1;if(fels){tint.fill(k,i*4,i*4+3);tint[i*4+3]=bio!=='firn'?1:/^fels_(bank|pfeiler|kuppe)/.test(name)||name==='fels_schutt'&&!(s>.16&&gr[0]===10)?.3:gr[0]===10||gr[1]===10&&gr[2]>.45||name==='fels_findling'&&(gr[0]===11||gr[1]===11)?.1:.5}
      else{tint[i*4]=k*(1+.12*(r2-.5));tint[i*4+1]=k;tint[i*4+2]=k*(.95+.1*r3);tint[i*4+3]=1}
    }
    z={n,mats,tint,pos,platz};this.zellen.set(key,z);return z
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
  // Trunks and rocks that stop whoever walks: place in the space of the planet and radius
  harte(p,weit){const L=[],l=p.length(),R=this.e.R;for(let c=0;c<this.mitten.length;c++){if(Math.acos(clamp(Vector3.Dot(p,this.mitten[c])/l,-1,1))*R>weit+50)continue
      for(const name in this.vor){const fest=HART[name];if(!(fest||ART[name]?.[3]>.3)||this.vor[name].n[c+1]===this.vor[name].n[c])continue;const z=this.zelle(name,c);for(let i=0;i<z.n;i++){const r=fest?fest*Math.hypot(z.mats[i*16],z.mats[i*16+1],z.mats[i*16+2]):z.pos[i*4+3];if(r&&this.frei(z.platz[i*2],z.platz[i*2+1],true)&&Math.hypot(z.pos[i*4]-p.x,z.pos[i*4+1]-p.y,z.pos[i*4+2]-p.z)<weit+8)L.push([z.pos[i*4],z.pos[i*4+1],z.pos[i*4+2],r])}}}
    return L}
  // Collects what the camera can see; returns after everything is loaded when asked to wait.
  async sammle(cam,zoom=1,warten=false){
    const R=this.e.R,rc=cam.length(),alt=Math.max(1,rc-R),u=cam.scale(1/rc),near=[],hor=Math.sqrt(2*R*alt)
    for(let c=0;c<this.mitten.length;c++){const a=Math.acos(clamp(Vector3.Dot(u,this.mitten[c]),-1,1))*R;if(a<860)near.push([c,a])}
    near.sort((a,b)=>a[1]-b[1]);const jobs=[]
    for(const name in this.vor){
      const w=ART[name]??[60,60,0,0],far=Math.min(w[0],alt>60?w[0]*1.25:Math.max(120,hor+Math.sqrt(2*R*14*(FELS.test(name)?1.6:1))+30)),list=near.filter(([c,a])=>a<far+46&&this.vor[name].n[c+1]>this.vor[name].n[c])
      if(!list.length&&!this.arten[name])continue
      const q=this.arten[name],fertig=q?.name?q:q?.fertig;const job=this.art(name).then(q=>{this.arten[name].fertig=q;this.fuelle(q,list,cam,far,w)});if(warten||!this.arten[name].fertig)jobs.push(job)}
    if(warten)await Promise.all(jobs)
    if(this.zellen.size>9000)this.zellen.clear()
  }
  fuelle(q,list,cam,far,w){                                  // the count goes first: Babylon uploads only as many as it knows of
    const zahl=[0,0,0,0],lod=w[0]>w[1],stufen=[...q.stufen,q.wurf],gross=HAUBE.test(q.name),gras=q.werte[3]<.3;let total=0,kalt=false;   // broken rock comes in all sizes: a small piece is drawn as far as it can be seen
    for(const[c]of list)total+=this.vor[q.name].n[c+1]-this.vor[q.name].n[c]
    for(let i=0;i<4;i++)if(!q.puffer[i]||q.puffer[i].m.length<total*16){if(i&&!lod||i>2&&!q.wurf.length)continue;q.puffer[i]={m:new Float32Array(Math.ceil(total*1.4+16)*16),t:new Float32Array(Math.ceil(total*1.4+16)*4),neu:true}}
    for(const[c]of list){const z=this.zelle(q.name,c)
      for(let i=0;i<z.n;i++){const d=Math.hypot(z.pos[i*4]-cam.x,z.pos[i*4+1]-cam.y,z.pos[i*4+2]-cam.z);if(d>far||!this.frei(z.platz[i*2],z.platz[i*2+1],!gras))continue;let nah=w[1];if(gross){const o=i*16,k=Math.hypot(z.mats[o+8],z.mats[o+9],z.mats[o+10]);if(d>k*190||!k)continue;nah*=clamp(k,.45,1.3)}if(z.tint[i*4+3]<.9)kalt=true;for(const s of[!lod||d<nah?0:d<nah*2.7?1:2,q.wurf.length&&d<w[1]*1.6?3:-1]){if(s<0)continue;const p=q.puffer[s],o=zahl[s]++;p.m.set(z.mats.subarray(i*16,i*16+16),o*16);p.t.set(z.tint.subarray(i*4,i*4+4),o*4)}}}
    for(let i=0;i<4;i++){const p=q.puffer[i];if(!p)continue
      for(const m of stufen[i]){
        if(p.neu){m.thinInstanceSetBuffer('matrix',p.m,16,false);m.thinInstanceSetBuffer('color',p.t,4,false)}else if(zahl[i]){m.thinInstanceCount=zahl[i];m.thinInstanceBufferUpdated('matrix');m.thinInstanceBufferUpdated('color')}
        m.thinInstanceCount=zahl[i];m.setEnabled(zahl[i]>0&&(kalt||m.material!==this.schnee||!gross))}
      p.neu=false}
    q.zahl=zahl
  }
  // The squares of grass around this place grow anew; until then the old ones stay.
  altern(d){const c=this.e.chart(new Vector3(d[0],d[1],d[2])),a=Math.floor(c.x/FELD),b=Math.floor(c.y/FELD);for(let j=-1;j<2;j++)for(let i=-1;i<2;i++){const z=this.gras.get(c.f+'/'+(a+i)+'/'+(b+j));if(z)z.alt=true}}
  // Grass grows in squares of eight metres around the player and is forgotten again behind him.
  async wiese(cam,ms){
    const e=this.e,N=e.N-1,alt=cam.length()-e.R,c=e.chart(cam.normalizeToNew()),arten=Object.keys(GRAS);if(!this.grasda){this.grasda=true;for(const k of arten)(await this.art(k)).fertig=1}
    const t0=performance.now(),want=[],n=N/FELD;if(alt<60)for(let j=-7;j<=7;j++)for(let i=-7;i<=7;i++){const a=Math.floor(c.x/FELD)+i,b=Math.floor(c.y/FELD)+j;if(a<0||b<0||a>=n||b>=n){const d=e.dir(c.f,clamp((a+.5)*FELD,-60,N+60),(b+.5)*FELD,new Vector3()),q=e.chart(d,{});want.push([q.f,Math.floor(q.x/FELD),Math.floor(q.y/FELD),Math.hypot(i,j)]);continue}want.push([c.f,a,b,Math.hypot(i,j)])}
    want.sort((a,b)=>a[3]-b[3]);const da=[],keys=new Set();let offen=false
    for(const[f,a,b,r]of want){if(r*FELD>GRASWEIT+6)continue;const k=f+'/'+a+'/'+b;if(keys.has(k))continue;keys.add(k);let z=this.gras.get(k);if(!z||z.alt){if(performance.now()-t0>ms){offen=true;if(!z)continue}else{z=this.halme(f,a,b);this.gras.set(k,z);this.grasSig=''}}z.r=r;da.push(z)}
    const sig=[...keys].join()+da.length,weit=r=>r*FELD>18;if(sig!==this.grasSig){this.grasSig=sig
      for(const name of arten){const q=await this.art(name);if(!q.stufen[1].length){const l=q.fern;this.s.addMesh(l);this.stell(l);l.receiveShadows=true;l.isPickable=false;l.alwaysSelectAsActiveMesh=true;q.stufen[1].push(l)}   // beyond 18 m fewer, broader parts
        for(const st of[0,1]){const L=st&&name==='gras_kurz'?[]:da.filter(z=>weit(z.r)===(st>0));let n=0;for(const z of L)n+=z[name].length/16;const p=q.puffer[st]&&q.puffer[st].m.length>=n*16?q.puffer[st]:q.puffer[st]={m:new Float32Array(Math.ceil(n*1.3+64)*16),t:new Float32Array(Math.ceil(n*1.3+64)*4),neu:true};let o=0
          for(const z of L){p.m.set(z[name],o*16);p.t.set(z[name+'t'],o*4);o+=z[name].length/16}
          for(const m of q.stufen[st]){if(p.neu){m.thinInstanceSetBuffer('matrix',p.m,16,false);m.thinInstanceSetBuffer('color',p.t,4,false)}else if(n){m.thinInstanceCount=n;m.thinInstanceBufferUpdated('matrix');m.thinInstanceBufferUpdated('color')}m.thinInstanceCount=n;m.setEnabled(n>0)}p.neu=false}}}
    if(this.gras.size>900)for(const k of this.gras.keys())if(!keys.has(k)){this.gras.delete(k);if(this.gras.size<500)break}
    return offen
  }
  // Which tuft grows where is told by its own table
  // whether snow is drawn at a place: the rim of zwei/shader.js, with the same noise.  No blade pierces closed snow
  verschneit(f,x,y,d,r){const M=this.e.M,b=this.e.b[f],i=Math.min(x/2,M-1.001),j=Math.min(y/2,M-1.001),p=i|0,q=j|0,u=i-p,v=j-q;let s=0;for(let t=0;t<4;t++){const o=((q+(t>>1))*M+p+(t&1))*4,w=(t&1?u:1-u)*(t>>1?v:1-v),k=b[o+1]/255;s+=w*((b[o]>>4===10?1-k:0)+((b[o]&15)===10?k:0))}
    if(s<.02)return false;const n=(k,a)=>vn3(d.x*r*k+a,d.y*r*k+a,d.z*r*k+a);return s+.55*n(.8,61)+.34*n(1.7,4)+.16*n(3.1,9)-.525+.30*smooth(s,.55,.90)+schneerest(d.x*r,d.y*r,d.z*r,s)>.47}
  halme(f,a,b){
    const e=this.e,out={},d=new Vector3()
    for(const[name,[t,dichte,wo,gr0,gr1,horstig]]of Object.entries(GRAS)){const m=[],c=[]
      for(let i=0;i<dichte;i++){const s=a*4099+b*131+f*17+t*7919,r=k=>hash(s,i,k),gx=(a+r(1))*FELD,gy=(b+r(2))*FELD;e.dir(f,gx,gy,d);const g=e.ground(d);let p=0;
        for(const k in wo){const n=e.p.ground.indexOf(k);if(g[0]===n)p+=wo[k]*(1-g[2]);if(g[1]===n)p+=wo[k]*g[2]}if(r(3)>p*1.5)continue
        const R=e.R,horst=smooth(vn3(d.x*R*.23+t*9,d.y*R*.23,d.z*R*.23),.30,.70),feld=smooth(vn3(d.x*R*.05+t*5,d.y*R*.05,d.z*R*.05),.30,.62);if(r(3)>p*mix(1,(.12+1.5*horst)*(.10+1.3*feld),horstig))continue
        const h=e.raw(f,gx,gy);if(h<.28||this.verschneit(f,gx,gy,d,R+h))continue;e.platz(d,PL);if(!this.frei(PL.x,PL.z,false))continue
        const sc=mix(gr0,gr1,r(4)**1.5)*(.75+.5*horst),o=new Float32Array(16);if(!setze(o,0,e,f,gx,gy,d,h-.02,r(5)*TAU,sc*1.05,sc*(.8+.45*r(6)),sc*1.05,1,0,.95))continue;for(const v of o)m.push(v);const k=.84+.32*r(7);c.push(k*(1+.10*(r(8)-.5)),k,k*.98,1)}
      out[name]=new Float32Array(m);out[name+'t']=new Float32Array(c)}
    return out}
}
const PL={x:0,z:0,k:1}
// Writes a matrix that stands on the ground; tilt 0 = upright, 1 = with the slope.  Returns false when the slope is steeper than the limit.
function setze(m,o,e,f,gx,gy,d,y,rot,sx,sy,sz,tilt,kipp,limit,weit=.7,wand=false){
  const N=e.N-1,R=e.R;let ux=d.x,uy=d.y,uz=d.z
  const a=e.p.faces[f][0];let ax=a[0]-ux*(a[0]*ux+a[1]*uy+a[2]*uz),ay=a[1]-uy*(a[0]*ux+a[1]*uy+a[2]*uz),az=a[2]-uz*(a[0]*ux+a[1]*uy+a[2]*uz),l=1/Math.hypot(ax,ay,az);ax*=l;ay*=l;az*=l
  let bx=uy*az-uz*ay,by=uz*ax-ux*az,bz=ux*ay-uy*ax                              // b = up x a, along the second axis of the face
  if(tilt){const k=weit,h=e.raw(f,gx,gy),gu=(e.raw(f,Math.min(N,gx+k),gy)-e.raw(f,Math.max(0,gx-k),gy))/(2*k)*tilt,gv=(e.raw(f,gx,Math.min(N,gy+k))-e.raw(f,gx,Math.max(0,gy-k)))/(2*k)*tilt;if(limit&&Math.hypot(gu,gv)>limit)return false
    ux-=ax*gu+bx*gv;uy-=ay*gu+by*gv;uz-=az*gu+bz*gv;l=1/Math.hypot(ux,uy,uz);ux*=l;uy*=l;uz*=l;const t=ax*ux+ay*uy+az*uz;ax-=ux*t;ay-=uy*t;az-=uz*t;l=1/Math.hypot(ax,ay,az);ax*=l;ay*=l;az*=l;bx=uy*az-uz*ay;by=uz*ax-ux*az;bz=ux*ay-uy*ax}
  if(wand)rot=Math.atan2(d.x*ax+d.y*ay+d.z*az,d.x*bx+d.y*by+d.z*bz)+(rot/TAU-.5)*.25                       // its back is up the wall
  // rot is the chart angle of the back (-z) of the model: atan2(along a, along b)
  const c=Math.cos(rot),s=Math.sin(rot);let zx=-(ax*s+bx*c),zy=-(ay*s+by*c),zz=-(az*s+bz*c),xx=uy*zz-uz*zy,xy=uz*zx-ux*zz,xz=ux*zy-uy*zx
  if(kipp){const p=Math.cos(kipp),q=Math.sin(kipp),nx=ux*p+zx*q,ny=uy*p+zy*q,nz=uz*p+zz*q;zx=zx*p-ux*q;zy=zy*p-uy*q;zz=zz*p-uz*q;ux=nx;uy=ny;uz=nz}
  m[o]=xx*sx;m[o+1]=xy*sx;m[o+2]=xz*sx;m[o+4]=ux*sy;m[o+5]=uy*sy;m[o+6]=uz*sy;m[o+8]=zx*sz;m[o+9]=zy*sz;m[o+10]=zz*sz;m[o+12]=d.x*(R+y);m[o+13]=d.y*(R+y);m[o+14]=d.z*(R+y);m[o+15]=1;return true
}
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
