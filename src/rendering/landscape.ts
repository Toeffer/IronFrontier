import {Scene} from '@babylonjs/core/scene'
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera'
import {Color3,Color4} from '@babylonjs/core/Maths/math.color'
import {Vector3,Matrix,Quaternion} from '@babylonjs/core/Maths/math.vector'
import {Mesh} from '@babylonjs/core/Meshes/mesh'
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData'
import {CreateBox} from '@babylonjs/core/Meshes/Builders/boxBuilder'
import {CreateCylinder} from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import {CreateIcoSphere} from '@babylonjs/core/Meshes/Builders/icoSphereBuilder'
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial'
import {HemisphericLight} from '@babylonjs/core/Lights/hemisphericLight'
import {DirectionalLight} from '@babylonjs/core/Lights/directionalLight'
import '@babylonjs/core/Meshes/thinInstanceMesh'
import '@babylonjs/core/Culling/ray'
import '@babylonjs/core/Rendering/outlineRenderer'
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent'
import {ShadowGenerator} from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import {skyDome} from './sky'
import {groundDetail,sign} from './surfaces'
import {random,vertexHeight,ground,props,SEED,station,spawn} from '../core/terrain'
export {Vector3,Color3,Mesh,CreateBox,CreateCylinder,CreateIcoSphere}
export function material(s:Scene,name:string,hex:string,glow=false){
  const m=new StandardMaterial(name,s)
  m.diffuseColor=Color3.FromHexString(hex)
  m.specularColor.set(.09,.1,.09)
  if(glow)m.emissiveColor=m.diffuseColor.scale(.65)
  return m
}
export function landscape(s:Scene) {
  const camera=new FreeCamera('Ego',new Vector3(spawn.x,spawn.y,spawn.z),s)
  camera.minZ=.08;camera.maxZ=360;camera.fov=1.12;camera.rotation.set(spawn.pitch,spawn.yaw,0)
  const sky=new Color3(.69,.82,.83)
  s.clearColor=new Color4(sky.r,sky.g,sky.b,1);s.fogMode=Scene.FOGMODE_EXP2;s.fogColor=sky;s.fogDensity=.0045
  const ambient=new HemisphericLight('Himmel',Vector3.Up(),s)
  ambient.intensity=.84;ambient.groundColor=new Color3(.43,.39,.29)
  const sun=new DirectionalLight('Sonne',new Vector3(.42,-.8,.34),s)
  sun.position.set(65,115,74);sun.intensity=1.27;sun.diffuse=new Color3(1,.93,.78)
  const shadow=new ShadowGenerator(1024,sun);shadow.usePercentageCloserFiltering=true;shadow.bias=.001
  const rand=random(SEED),pos:number[]=[],idx:number[]=[],colors:number[]=[],normals:number[]=[],uv:number[]=[]
  skyDome(s)
  for(let z=0;z<=64;z++)for(let x=0;x<=64;x++){
    pos.push(x*4,vertexHeight(x*4,z*4),z*4)
    uv.push(x*.75,z*.75)
    const lane=Math.exp(-((z-31+Math.sin(x*.28)*.7)**2)*.6)
    const v=.07*rand()+.04*Math.sin(x*.4+z*.2)
    colors.push(.37+v+lane*.13,.43+v+lane*.015,.245+v+lane*.085,1)
    if(x<64&&z<64){const i=z*65+x;idx.push(i,i+1,i+65,i+1,i+66,i+65)}
  }
  VertexData.ComputeNormals(pos,idx,normals)
  const terrain=new Mesh('Baugrund',s),data=new VertexData()
  data.positions=pos;data.indices=idx;data.normals=normals;data.colors=colors;data.uvs=uv;data.applyToMesh(terrain)
  const grass=material(s,'Wiese','#ffffff');grass.diffuseTexture=groundDetail(s)
  terrain.material=grass;terrain.receiveShadows=true;terrain.metadata={ground:true}
  function box(name:string,w:number,h:number,d:number,x:number,y:number,z:number,m:StandardMaterial){
    const b=CreateBox(name,{width:w,height:h,depth:d},s);b.position.set(x,y,z);b.material=m;b.receiveShadows=true;return b
  }
  function batch(mesh:Mesh,mat:StandardMaterial,entries:number[][],cast=false,blockRay=false){
    mesh.material=mat;mesh.isPickable=blockRay;mesh.thinInstanceEnablePicking=blockRay
    const buf=new Float32Array(entries.length*16)
    entries.forEach(([x,y,z,w,h,d,r],i)=>Matrix.Compose(new Vector3(w,h,d),Quaternion.FromEulerAngles(0,r,0),new Vector3(x,y,z)).copyToArray(buf,i*16))
    mesh.thinInstanceSetBuffer('matrix',buf);mesh.receiveShadows=true;if(cast)shadow.addShadowCaster(mesh)
  }
  const rock=material(s,'Granit','#6d746a'),pine=material(s,'Tanne','#315549'),leaf=material(s,'Nadelspitzen','#51715b')
  const trunks:number[][]=[],tops:number[][]=[],crowns:number[][]=[],rocks:number[][]=[]
  const decor=props(SEED)
  for(const p of decor){const {x,z,size:k,angle:r}=p,y=ground(x,z)
    if(p.tree){trunks.push([x,y+k,z,.45*k,2.2*k,.45*k,r]);crowns.push([x,y+3*k,z,2.8*k,3.8*k,2.8*k,r]);tops.push([x,y+4.4*k,z,2*k,3.2*k,2*k,r+.5])}
    else rocks.push([x,y+.6*k,z,1.45*k,1.25*k,1.7*k,r])
  }
  const cone=(n:string)=>CreateCylinder(n,{height:1,diameterTop:0,diameterBottom:1,tessellation:7},s)
  batch(CreateBox('Stämme',{},s),material(s,'Rinde','#5d493b'),trunks,false,true)
  batch(cone('Nadelwald'),pine,crowns,true);batch(cone('Baumkronen'),leaf,tops,true)
  batch(CreateIcoSphere('Felsblöcke',{radius:1,subdivisions:1,flat:true},s),rock,rocks,true,true)
  const markers:number[][]=[]
  for(let i=2;i<256;i+=8)for(const [x,z] of [[i,.3],[i,255.7],[.3,i],[255.7,i]])markers.push([x,ground(x,z)+.65,z,.24,1.3,.24,0])
  batch(CreateBox('Grenzmarken',{},s),material(s,'Grenzocker','#dfae50'),markers)
  const grasses:number[][]=[]
  for(let i=0;i<2300;i++){const x=rand()*256,z=rand()*256,k=rand();grasses.push([x,ground(x,z)+.12,z,.2+k*.22,.28+k*.35,.27,k*7])}
  batch(cone('Gräser'),material(s,'Gras','#80894b'),grasses)
  const ridges:number[][]=[]
  for(let i=0;i<83;i++){const a=i*.23,d=151+rand()*57; ridges.push([128+Math.sin(a)*d,-5,128+Math.cos(a)*d,16+rand()*33,14+rand()*34,20+rand()*23,a])}
  batch(CreateIcoSphere('Bergkamm',{subdivisions:2,flat:true},s),material(s,'Felsflanken','#647981'),ridges)
  const steel=material(s,'Stahl','#334a4c'),amber=material(s,'Lack','#db963e'),ivory=material(s,'Keramik','#dad1ab')
  const sx=station.x*4+2,sz=station.z*4+2
  for(const b of [box('Station',3.6,.32,3.6,sx,.16,sz,steel),box('Leitzentrale',2.55,2.15,2.35,sx,1.3,sz,ivory),box('Fensterband',2.63,.67,2.43,sx,1.8,sz,steel),box('Vordach',3.5,.24,3,sx,2.55,sz,amber),box('Funkmast',.13,3.7,.13,sx-.9,3.1,sz+.7,steel),box('Positionslicht',.25,.25,.25,sx-.9,5,sz+.7,material(s,'Signal','#ffbb67',true))]){b.metadata={station:true};shadow.addShadowCaster(b)}
  sign(s,'VERSORGUNG','ANNAHME  /  01',2.2,.73,sx+1.285,.95,sz,-Math.PI/2,'#eeb45d')
  for(const side of [-1,1])for(const offset of [-.8,-.4,0,.4,.8]){
    const grille=box('Lüftung',.08,.07,.29,sx+side*1.3,1.35,sz+offset,steel);grille.metadata={station:true}
  }
  for(const x of [24,38]){
    const px=x*4+2,pz=30*4+.4
    const mast=box('Messpfahl',.13,2.4,.13,px,1.2,pz,amber);mast.isPickable=false
    sign(s,x===24?'Fe  /  01':'Cu  /  02',x===24?'EISENFLÖZ':'KUPFERFLÖZ',1.8,.66,px,2.27,pz,Math.PI,x===24?'#9bbab5':'#e5a56a')
  }
  for(const x of [24,38])for(const z of [30,31]){
    const m=material(s,'Erz'+x+z,x===24?'#857e79':'#b77141')
    const patch=box('Flöz',3.72,.1,3.72,x*4+2,.045,z*4+2,m);patch.metadata={ore:true}
    for(let i=0;i<10;i++){const b=CreateIcoSphere('Erzader',{radius:.52+rand()*.28,subdivisions:1,flat:true},s);b.scaling.y=.65;b.position.set(x*4+.7+rand()*2.6,.14,z*4+.7+rand()*2.6);b.material=m;b.metadata={ore:true}}
  }
  return {camera,shadow,decor,terrain}
}
export type Landscape=ReturnType<typeof landscape>
