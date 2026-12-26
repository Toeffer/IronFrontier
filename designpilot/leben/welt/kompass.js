// The one thing on the suit that knows where it is: a needle that hovers over the forearm in a hoop and always lies along the field of the planet, also in depth.  A wave of the field spins it.
import {Vector3,Quaternion,Mesh,TransformNode,PBRMaterial,Color3,VertexData} from '@babylonjs/core'
import {MAG,TAU,mix} from './kugel.js'
import {seit} from './feldtiere.js'

const LANG=.043,DICK=.0074
function nadelform(m){                                         // six faces, thin at both ends: one half tempered blue, the other the colour of straw
  const p=[],c=[],ix=[],n=[],R=[[-1,.02],[-.30,.8],[-.04,1],[-.04,.55],[.04,.55],[.04,1],[.30,.8],[1,.02]]
  for(let j=0;j<R.length-1;j++)for(let k=0;k<6;k++){const o=p.length/3;for(const[y,r]of[R[j],R[j+1]])for(const e of[0,1]){const a=(k+e)/6*TAU;p.push(Math.cos(a)*r*DICK,y*LANG,Math.sin(a)*r*DICK*.55);const h=(R[j][0]+R[j+1][0])/2;c.push(...(Math.abs(h)<.05?[.9,.9,.95]:h>0?[mix(.10,.05,h),mix(.28,.12,h),mix(.95,.55,h)]:[1.0,mix(.62,.40,-h),mix(.22,.10,-h)]),1)}ix.push(o,o+2,o+1,o+1,o+2,o+3)}
  VertexData.ComputeNormals(p,ix,n);const v=new VertexData();v.positions=p;v.indices=ix;v.normals=n;v.colors=c;v.applyToMesh(m);m.hasVertexAlpha=false
}
const stoff=(s,name,farbe,rauh)=>s.getMaterialByName(name)??Object.assign(new PBRMaterial(name,s),{metallic:.65,roughness:rauh,albedoColor:farbe,backFaceCulling:false,twoSidedLighting:true})

export class Kompass{
  // unter: bone of the forearm, ende: the next one, hoch: away from the arm in the world while the model stands in its rest pose
  constructor(welt,unter,ende,hoch,gruppe=0,mass=1){
    const s=welt.scene;let n=unter;const kette=[];while(n){kette.push(n);n=n.parent}for(const k of kette.reverse())k.computeWorldMatrix(true);ende.computeWorldMatrix(true)
    const a=unter.getAbsolutePosition(),b=ende.getAbsolutePosition(),l=b.subtract(a).normalize(),h=hoch.subtract(l.scale(Vector3.Dot(hoch,l))).normalize(),x=Vector3.Cross(l,h)
    this.welt=welt;this.k=new TransformNode('Kompass',s);this.k.position=a.add(b.subtract(a).scale(.5)).add(h.scale(.086*mass));this.k.rotationQuaternion=Quaternion.RotationQuaternionFromAxis(x,h,Vector3.Cross(x,h));this.k.setParent(unter)
    const reif=Mesh.CreateTorus('Kompassreif',.098*mass,.0046*mass,40,s);reif.rotation.z=Math.PI/2;reif.material=stoff(s,'Kompassreif',new Color3(.75,.10,.05),.40)
    this.nadel=new Mesh('Kompassnadel',s);nadelform(this.nadel);this.nadel.scaling.setAll(mass);this.nadel.rotationQuaternion=new Quaternion();this.nadel.material=stoff(s,'Kompassnadel',new Color3(1.3,1.3,1.3),.28)
    this.meshes=[reif,this.nadel];for(const m of this.meshes){m.parent=this.k;m.alwaysSelectAsActiveMesh=true;m.isPickable=false;m.renderingGroupId=gruppe}
    const o=s.onBeforeActiveMeshesEvaluationObservable.add(()=>this.zeige());this.k.onDisposeObservable.addOnce(()=>s.onBeforeActiveMeshesEvaluationObservable.remove(o))
  }
  zeige(){
    if(!this.nadel.isEnabled()||!this.nadel.isVisible)return;const w=this.welt,t=w.t??0,u=this.k.getAbsolutePosition().normalizeToNew(),B=MAG.subtract(u.scale(3*Vector3.Dot(MAG,u))).normalize()   // field of a dipole
    const q=Vector3.Cross(B,Math.abs(Vector3.Dot(B,u))>.95?new Vector3(.3,.9,.2):u).normalize(),r=Vector3.Cross(B,q),s=seit(w.puls,u),dreh=s>0&&s<14?TAU*4*Math.exp(-s*.55)*Math.min(1,s*3):0,z=.045*Math.sin(t*2.1)+.03*Math.sin(t*5.3+1)+dreh
    const Y=B.scale(Math.cos(z)).add(q.scale(Math.sin(z))).add(r.scale(.03*Math.sin(t*3.1))).normalize(),X=Vector3.Cross(Y,r).normalize(),Z=Vector3.Cross(X,Y)
    Quaternion.Inverse(this.k.absoluteRotationQuaternion).multiplyToRef(Quaternion.RotationQuaternionFromAxis(X,Y,Z),this.nadel.rotationQuaternion)
  }
}
