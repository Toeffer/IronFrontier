import type {Scene} from '@babylonjs/core/scene'
import type {AbstractMesh} from '@babylonjs/core/Meshes/abstractMesh'
import type {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial'
import {CreateLines} from '@babylonjs/core/Meshes/Builders/linesBuilder'
import '@babylonjs/core/Meshes/instancedMesh'
import {Mesh,CreateBox,CreateCylinder,Vector3,material} from './landscape'
import type {Landscape} from './landscape'
import {catalog,kinds} from '../data/catalog'
import {outputs,type Placement,type World} from '../simulation/world'
export class FactoryView {
 private templates=new Map<string,Mesh>()
 private units=new Map<number,AbstractMesh>()
 private revision=-1
 private owner:World|null=null
 private ghost:Mesh|null=null
 private ghostKey=''
 private ring
 private green
 private red
 constructor(readonly scene:Scene,readonly land:Landscape) {
   const steel=material(scene,'Chassis','#34474a'),ochre=material(scene,'Schutzlack','#e1a044'),light=material(scene,'Kantenschutz','#d9ceaa'),hot=material(scene,'Ofen','#ff8441',true),rubber=material(scene,'Gurt','#273239'),teal=material(scene,'Gehäuse','#437476')
   this.green=material(scene,'Freigabe','#53ffc6',true);this.red=material(scene,'Gesperrt','#ff6959',true)
   this.green.alpha=this.red.alpha=.48
   for(const kind of kinds)for(const left of (kind==='curve'?[false,true]:[false])){
     const parts:Mesh[]=[]
     function box(w:number,h:number,d:number,x:number,y:number,z:number,m:StandardMaterial,angle=0){
       const b=CreateBox(kind,{width:w,height:h,depth:d},scene);b.position.set(x,y,z);b.rotation.y=angle;b.material=m;parts.push(b);return b
     }
     function cyl(w:number,h:number,x:number,y:number,z:number,m:StandardMaterial,top=w){
       const b=CreateCylinder(kind,{diameterBottom:w,diameterTop:top,height:h,tessellation:12},scene);b.position.set(x,y,z);b.material=m;parts.push(b);return b
     }
     const conveyor=kind==='belt'||kind==='curve'||kind==='splitter'
     if(conveyor){
       const sign=left?-1:1
       if(kind==='curve'){box(1.46,.36,2.1,0,.42,-.95,rubber);box(2.07,.36,1.46,sign*.97,.42,0,rubber);for(const d of [-1,1]){box(.12,.18,1.5,d*.77,.62,-1.23,ochre);box(1.5,.18,.12,sign*1.23,.62,d*.77,ochre)}}
       else{box(1.55,.38,4,0,.42,0,rubber);for(const x of [-.84,.84])box(.13,.22,4,x,.61,0,ochre)}
       for(const z of [-1.4,-.78])box(1.35,.025,.1,0,.625,z,steel)
       if(kind==='splitter'){box(4,.35,1.45,0,.43,0,rubber);box(1.7,.45,1.65,0,.76,0,teal)}
     }else{
       box(3.55,.24,3.55,0,.13,0,steel)
       for(const x of [-1.35,1.35])for(const z of [-1.35,1.35])box(.37,.45,.37,x,.34,z,ochre)
       if(kind==='miner'){box(2.6,.64,2.75,0,.76,0,teal);for(const x of [-1.03,1.03])box(.29,3.1,.38,x,2.04,-.2,ochre);box(2.55,.46,.91,0,3.6,-.2,ochre);cyl(.24,2.65,0,2.15,-.2,light);for(let n=0;n<4;n++)cyl(.85,.28,0,1.35+n*.39,-.2,steel,.26)}
       if(kind==='smelter'){cyl(2.65,1.8,0,1.35,0,teal);cyl(2.45,.29,0,2.32,0,ochre);cyl(2.3,.8,0,2.84,0,steel,1.15);cyl(.9,1.23,0,3.8,0,steel);cyl(1.13,.14,0,4.45,0,ochre);for(const z of [-1.31,1.31])box(1.22,.55,.18,0,1.2,z,hot)}
       if(kind==='constructor'){box(2.88,1.1,2.6,0,.89,0,teal);for(const x of [-1.1,1.1])box(.34,1.73,.65,x,2.15,0,light);box(2.77,.56,1.05,0,3,0,ochre);cyl(.58,.85,0,2.4,0,steel);box(1.16,.22,.96,0,1.91,0,ochre)}
       if(kind==='storage'){box(2.95,2.27,2.94,0,1.52,0,teal);for(const z of [-1.12,-.38,.38,1.12])box(3.04,2.39,.14,0,1.52,z,ochre);box(3.15,.22,3.18,0,2.76,0,steel)}
       if(kind==='generator'){for(const x of [-.77,.77]){cyl(1.26,2.25,x,1.62,0,teal);for(const y of [.8,1.2,1.6,2])cyl(1.4,.15,x,y,0,light);cyl(1.37,.35,x,2.87,0,ochre)}box(.9,.65,.82,0,.85,1.13,ochre)}
       if(kind!=='generator'){box(1.5,.65,.48,0,.64,-1.55,rubber);if(kind!=='storage')box(1.5,.65,.48,0,.64,1.55,rubber)}
       for(const side of [-1,1]){
         const x=side*1.48
         box(.13,.12,2.66,x,.5,0,light)
         for(const z of [-1.12,-.87,-.62])box(.15,.16,.12,x,.65,z,ochre)
         if(kind==='storage'||kind==='constructor'){
           box(.09,.6,1.23,x,1.09,0,steel)
           for(let j=0;j<5;j++)box(.12,.055,.87,x, .89+j*.1,0,light)
         }
       }
     }
     for(const d of outputs({kind,left,rotation:0,x:0,z:0})){
       const angle=d*Math.PI/2,sz=Math.cos(angle),sx=Math.sin(angle)
       for(const side of [-1,1])box(.105,.055,.58,sx*1.53+side*sz*.16,conveyor?.69:1.02,sz*1.53-side*sx*.16,light,angle-side*.64)
     }
     const groups=new Map<StandardMaterial,Mesh[]>()
     for(const part of parts){const m=part.material as StandardMaterial
       if(!groups.has(m))groups.set(m,[]);groups.get(m)!.push(part)}
     const batches=Array.from(groups.values(),group=>Mesh.MergeMeshes(group,true,true)!)
     const merged=Mesh.MergeMeshes(batches,true,true,undefined,false,true)!
     merged.name=catalog[kind].label;merged.isVisible=false;merged.isPickable=false
     this.templates.set(kind+(left?'L':''),merged)
   }
   const points=Array.from({length:97},(_,i)=>new Vector3(Math.sin(i*Math.PI/48)*64,.12,Math.cos(i*Math.PI/48)*64))
   this.ring=CreateLines('64 m',{points},scene);this.ring.isPickable=false;this.ring.setEnabled(false)
 }
 private model(p:Placement){return this.templates.get(p.kind+(p.kind==='curve'&&p.left?'L':''))!}
 private position(mesh:AbstractMesh,p:Placement){mesh.position.set(p.x*4+2,0,p.z*4+2);mesh.rotation.y=p.rotation*Math.PI/2}
 sync(w:World){
   if(this.owner!==w){for(const m of this.units.values()){this.land.shadow.removeShadowCaster(m);m.dispose()}this.units.clear();this.revision=-1;this.owner=w}
   if(w.revision===this.revision)return
   this.revision=w.revision
   for(const [id,m] of this.units)if(!w.buildings.has(id)){this.land.shadow.removeShadowCaster(m);m.dispose();this.units.delete(id)}
   for(const b of w.sorted())if(!this.units.has(b.id)){const m=this.model(b).createInstance('Maschine '+b.id);m.metadata={building:b.id};m.isPickable=true;this.position(m,b);m.receiveShadows=true;this.land.shadow.addShadowCaster(m);this.units.set(b.id,m)}
 }
 preview(p:Placement|null,ok=false){
   const key=p?p.kind+(p.left?'L':''):''
   if(key!==this.ghostKey){this.ghost?.dispose();this.ghost=null;this.ghostKey=key
     if(p){this.ghost=this.model(p).clone('Bauvorschau');this.ghost.isVisible=true;this.ghost.isPickable=false}}
   if(this.ghost&&p){this.position(this.ghost,p);this.ghost.material=ok?this.green:this.red}
   this.ring.setEnabled(p?.kind==='generator');if(p)this.ring.position.set(p.x*4+2,0,p.z*4+2)
 }
}
