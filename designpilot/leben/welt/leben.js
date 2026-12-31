// Animals and the figure.  Every pose is a pure function of the time; paths are drawn on a flat patch around the herd and laid onto the sphere.
import {Vector3,Quaternion,Matrix,TransformNode,Color3,PBRMaterial} from '@babylonjs/core'
import {Ort,hash,rausch,json,TAU} from './kugel.js'
import {Plugin} from './shader.js'
import {HAUT} from './stil.js'
import {ID} from './system.js'
import {TIERE2,ZWEITES,satz} from './zwei/tiere.js'
import {Kompass} from './kompass.js'
import {FELDTIERE as ALTE,OHNE_MODELL,splitter,bandhaut} from './feldtiere.js'
import {NEUE} from './feldtiere2.js'
const FELDTIERE=ID===1?{...ALTE,...NEUE}:TIERE2
// grain of the hide: cells per metre, colour, depth
const NARBE=[80,.4,.4]

export class Actor{
  constructor(leben,kind,ort,scale=1){
    const e=leben.boxen[kind].instantiateModelsToScene(n=>n,false,{doNotInstantiate:true})
    this.l=leben;this.kind=kind;this.ort=ort;this.scale=scale;this.info=leben.infos[kind]
    this.root=new TransformNode(kind,leben.s);this.root.rotationQuaternion=new Quaternion()
    for(const r of e.rootNodes)r.parent=this.root
    this.meshes=e.rootNodes.flatMap(r=>r.getChildMeshes(false))
    for(const m of this.meshes){m.alwaysSelectAsActiveMesh=true;m.receiveShadows=true;m.isPickable=false}
    this.clips={};for(const g of e.animationGroups){g.stop();this.clips[g.name]={from:g.from,to:g.to,tracks:g.targetedAnimations}}
    if(kind==='figur_a'){const k=n=>this.root.getChildTransformNodes(false).find(q=>q.name===n),a=k('la2'),b=k('lh');this.meshes.push(...new Kompass(leben.welt,a,b,new Vector3(Math.sign(a.getAbsolutePosition().x)||1,1,0),0,.98).meshes)}
    this.root.scaling.setAll(scale);this.fwd=new Vector3(0,0,1);this.up=new Vector3(0,1,0)
  }
  weg(){this.root.dispose()}
  pose(list){                                                  // [[clip, share 0..1 of the clip, weight], ...]
    const sum=new Map()
    for(const[name,u,weight]of list){
      if(weight<.001)continue
      const c=this.clips[name];if(!c)throw new Error(this.kind+': '+name)
      const f=c.from+(c.to-c.from)*(u-Math.floor(u))
      for(const{animation:a,target}of c.tracks){
        const key=a.targetProperty,v=a.evaluate(f);let row=sum.get(target);if(!row)sum.set(target,row={})
        const o=row[key];if(!o)row[key]={v:v.clone(),n:weight}
        else{o.n+=weight;const k=weight/o.n;o.v=key==='rotationQuaternion'?Quaternion.Slerp(o.v,v,k):Vector3.Lerp(o.v,v,k)}
      }}
    for(const[t,row]of sum)for(const key in row)t[key]=row[key].v
  }
  stand(x,z,heading,lift=0,tilt=1){                            // on the slope under the feet
    const L=.15*this.scale,sx=Math.sin(heading),cz=Math.cos(heading),h=(a,b)=>this.ort.height(a,b)
    const f=h(x+sx*L,z+cz*L),b=h(x-sx*L,z-cz*L),r=h(x+cz*L*.4,z-sx*L*.4),l=h(x-cz*L*.4,z+sx*L*.4)
    const fwd=new Vector3(sx*2*L,(f-b)*tilt,cz*2*L).normalize(),side=new Vector3(cz*.8*L,(r-l)*tilt,-sx*.8*L).normalize()
    this.place(x,(f+b+l+r)/4+lift,z,fwd,Vector3.Cross(fwd,side).normalize())
  }
  place(x,y,z,fwd,up){                                         // height above sea level, vectors of the patch
    const right=Vector3.Cross(up,fwd).normalize(),u=Vector3.Cross(fwd,right),o=this.ort,X=o.turn(x,z,right,V1),Y=o.turn(x,z,u,V2),Z=o.turn(x,z,fwd,V3)
    this.lokal=[x,y,z];this.kurs=Math.atan2(fwd.x,fwd.z);o.dir(x,z,this.root.position).scaleInPlace(o.R+y)
    Quaternion.FromRotationMatrixToRef(Matrix.FromValues(X.x,X.y,X.z,0,Y.x,Y.y,Y.z,0,Z.x,Z.y,Z.z,0,0,0,0,1),this.root.rotationQuaternion)
  }
}
const V1=new Vector3(),V2=new Vector3(),V3=new Vector3()
export const along=(x,z,th,k,s)=>Math.abs(k)<1e-4?[x+Math.sin(th)*s,z+Math.cos(th)*s,th]:[x+(Math.cos(th)-Math.cos(th+k*s))/k,z+(Math.sin(th+k*s)-Math.sin(th))/k,th+k*s]

// Every herd has a clock of its own that hurries and dawdles: they stop to look and set off again.  Ways and feet both hang on it, so nobody slides.  Whoever rides the arches of iron keeps their time, and nobody may dawdle in the air.
const takt=(h,t)=>/^(bogenreiter|segler)$/.test(h.kind)?t:t+5*rausch(t*.05,h.seed,71)+1.1*rausch(t*.21,h.seed,72)
export class Leben{
  constructor(scene,erde,dinge,schatten){this.s=scene;this.e=erde;this.d=dinge;this.schatten=schatten;this.boxen={};this.infos={};this.aktiv=new Map();this.extra=[];this.zeit=dinge.zeit}
  // the splinter mesh is copied for every swarm; ribbons wear the skin of the film plant
  span(nass){const k=nass?'n':'l',m=(this.spane??={})[k]??=splitter(this.s,this.zeit,nass);m.setEnabled(false);const c=m.clone('Schwarm');c.makeGeometryUnique();c.setEnabled(true);return c}
  async art(kind){return this.boxen['_'+kind]??=(async()=>{
    if(OHNE_MODELL.test(kind)||/^(falter|fischchen)$/.test(kind)){this.infos[kind]={clips:{}};if(kind==='straehne'){this.film??=bandhaut(this.s,this.zeit);const a=this.auge=new PBRMaterial('Auge',this.s);a.albedoColor=new Color3(.01,.01,.012);a.metallic=0;a.roughness=.06}return}
    const box=await this.d.modell(kind);this.infos[kind]=await json('/modelle/'+kind+'.json')
    for(const m of box.materials)if(!m.haut&&!/^(Haar|Laub|Glut|Glas)/.test(m.name)&&!/^(figur|arm|hammer|meissel|bohr|stecker|kabel)/.test(kind)){m.haut=true;new Plugin(m,'Haut',{hArt:[...NARBE,0],hBasis:this.zeit},{},HAUT)}
    const durch=(m,k)=>{m.subSurface.isTranslucencyEnabled=true;m.subSurface.translucencyIntensity=k;m.subSurface.useAlbedoToTintTranslucency=true;m.subSurface.tintColor=new Color3(1,1,1)}
    for(const m of box.materials)if(m.name.startsWith('Fell_'))m.twoSidedLighting=false   // a tuft is lit like the skin it grows from, from both sides
    for(const m of box.materials){if(m.name.startsWith('Haar')){m.backFaceCulling=false;m.twoSidedLighting=false;m.specularIntensity=.25;durch(m,.35)}else if(kind==='angler'){durch(m,.45);m.subSurface.translucencyColor=new Color3(1,.36,.22);m.subSurface.useAlbedoToTintTranslucency=false}}
    this.boxen[kind]=box})()}
  schattenwurf(a,an=true){for(const m of a.meshes)an?this.schatten.addShadowCaster(m,false):this.schatten.removeShadowCaster(m,false)}
  async herde(h){                                              // turns a herd of the map into animals with their own ways
    await Promise.all([h.kind,...ZWEITES.includes(h.kind)?[h.kind+'_b']:[]].map(k=>this.art(k)));const ort=new Ort(this.e,new Vector3(...h.d),h.dreh??hash(h.seed,1)*TAU),y=ort.height(0,0),H={h,ort,y,hart:/^(tiefen|straehne|spansch|nadelsch|ringauge|angler)/.test(h.kind)?[]:this.d.hart(ort,h.kind==='reifling'?28:20),streams:[],list:[]}
    for(const f of Object.values(this.e.p.fluss))f.p.forEach((p,i)=>{const d=new Vector3(...p);if(Vector3.Distance(d,ort.c)*this.e.R<36)H.streams.push([...ort.local(d),f.w[i]+.8])})
    for(const q of Object.values(this.e.p.seen)){const d=new Vector3(...q.d);if(Vector3.Distance(d,ort.c)*this.e.R<70)H.streams.push([...ort.local(d),q.r*1.6,q.level])}
    H.list.push(FELDTIERE[h.kind](this,H))
    for(const a of H.list)this.schattenwurf(a);return H
  }
  // Herds wake up when the player comes near and vanish far behind.
  async sammle(cam,warten=false,weit=1){
    const R=this.e.R,jobs=[];for(const h of this.e.p.herden){const p=P1.set(h.d[0],h.d[1],h.d[2]).scaleInPlace(R+Math.max(h.y,h.kind==='ringauge'?20:h.y)),d=Vector3.Distance(p,cam),r=weit*(h.g?1.7:1)*(({straehne:240,spanschwarm:80,nadelschwarm:60,stapfer:95,nordling:125,kreisel:75,reifling:115,kettling:115,tiefenreif:120,ringauge:200,angler:140,wolkenhals:280,sanftling:110,segler:260,falter:48,fischchen:45,huepfer:85,schneehase:80,firnfuchs:85,zottel:130,stelzer:120,sandschreiber:110,blaetterer:130,bogenreiter:120})[h.kind]??150)
      if(d<r&&!this.aktiv.has(h)){this.aktiv.set(h,null);jobs.push(this.herde(h).then(H=>this.aktiv.has(h)?this.aktiv.set(h,H):this.los(H),e=>console.warn(h.kind+' fehlt: '+e.message)))}
      else if(d>r*1.25&&this.aktiv.get(h)){const H=this.aktiv.get(h);this.aktiv.delete(h);this.los(H)}
      const H=this.aktiv.get(h);if(H)H.fern=d/(h.g??1);const an=d<(/^tiefen/.test(h.kind)?200:/^(straehne|ringauge|wolkenhals)/.test(h.kind)?110:/^(huepfer|schneehase|firnfuchs)$/.test(h.kind)?25:50);if(H&&(H.wirft??true)!==an){H.wirft=an;for(const a of H.list)this.schattenwurf(a,an)}}   // shadows of small bodies far away cost more than they show
    if(warten)await Promise.all(jobs)
  }
  los(H){for(const a of H.list){this.schattenwurf(a,false);a.weg()}}
  leer(){for(const[h,H]of this.aktiv)if(H)this.los(H);this.aktiv.clear();for(const a of this.extra){this.schattenwurf(a,false);a.weg()}this.extra=[]}
  // Far animals move every second or third frame: nobody sees it from there, and the processor has many of them.  A jump in time always counts.
  // Herds outside the picture move every eighth: their place depends on the time alone, so they are right again at once when the look turns to them.
  sicht(H,k){if(!k)return true;const v=H.ort.c.scaleToRef(H.ort.R+H.y,P1).subtractInPlace(k.position),d=v.length(),r=/^(straehne|ringauge|segler)/.test(H.h.kind)?75:30*(H.h.g??1);return d<r+20||Vector3.Dot(v,k.getDirection(VORN))/d>Math.cos(Math.min(Math.PI,.96+Math.asin(Math.min(1,r/d))))}
  update(t){const bild=Math.floor(t*60),k=this.s.activeCamera;for(const H of this.aktiv.values()){if(!H)continue;const n=!this.sicht(H,k)?8:H.fern>110?6:H.fern>70?4:H.fern>30?2:1;if(n>1&&Math.abs(t-H.t)<.09&&(bild+H.h.seed)%n)continue;H.t=t;const z=takt(H.h,t);for(const a of H.list)a.update(z)}for(const a of this.extra)a.update(t)}
  async dazu(spec,ort){                                        // one animal or figure for a picture
    await this.art(spec.kind);const a=new Actor(this,spec.kind,ort,spec.scale??1)
    a.update=t=>{if(!spec.clip)return a.stand(spec.x,spec.z,spec.heading,spec.lift);const c=a.info.clips[spec.clip],[x,z,th]=spec.satz?along(spec.x,spec.z,spec.heading,0,(Math.floor(t/c)+satz(t/c%1))*a.info.schritt):spec.walk?along(spec.x,spec.z,spec.heading,spec.bend??0,({Laufen:a.info.run,Springen:a.info.leap}[spec.clip]??a.info.speed)*t):[spec.x,spec.z,spec.heading]
      a.pose([[spec.clip,t/c+(spec.phase??0),1]]);if(spec.y!=null)a.place(x,spec.y,z,new Vector3(Math.sin(th),spec.neig??0,Math.cos(th)).normalize(),Vector3.Up());else a.stand(x,z,th,(spec.lift??0)+(spec.sprung?spec.sprung(t/c%1):0),spec.kind.startsWith('figur')?0:1)}
    this.extra.push(a);this.schattenwurf(a);return a
  }
}
const P1=new Vector3(),VORN=new Vector3(0,0,-1)   // right-handed: the camera looks along -z
