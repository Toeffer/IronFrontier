// The cable: its plug leaps out of the hand to the ground, drawn by the field, and what the walker unrolls stays lying there and glimmers as long as they move.
import {Vector3,Quaternion,Matrix,TransformNode,Mesh,VertexData,PBRMaterial,Color3} from '@babylonjs/core'
import {clamp,hash,TAU} from './kugel.js'
import {Plugin} from './shader.js'

const S=8,DICK=.0155,MAX=240,ab=(a,b)=>Vector3.Distance(a,b)
const FARBE={vertex:{CUSTOM_VERTEX_DEFINITIONS:'attribute float lauf;varying float vLauf;',CUSTOM_VERTEX_MAIN_END:'vLauf=lauf;'},fragment:{CUSTOM_FRAGMENT_DEFINITIONS:'varying float vLauf;',
  CUSTOM_FRAGMENT_UPDATE_ALBEDO:'{float r=abs(fract(vLauf*3.)-.5);surfaceAlbedo=mix(vec3(.30,.09,.035),vec3(.62,.44,.16),smoothstep(.36,.40,r));surfaceAlbedo*=.82+.18*sin(vLauf*420.);}',
  CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION:'{float q=fract(vLauf*.55-kZeit.x*1.7),g=exp(-pow((q-.5)*9.,2.));finalEmissive+=vec3(.95,.42,.08)*g*kZeit.y*kZeit.z;}'}}

class Schnur{                                                  // a tube through points that change
  constructor(scene,gruppe,zeit,n){
    this.n=n;this.p=new Float32Array(n*S*3);this.q=new Float32Array(n*S*3);this.l=new Float32Array(n*S);const I=[];for(let j=1;j<n;j++)for(let k=0;k<S;k++){const m=(k+1)%S,o=j*S;I.push(o-S+k,o+k,o+m,o-S+k,o+m,o-S+m)}
    const m=this.mesh=new Mesh('Schnur',scene),d=new VertexData();d.positions=this.p;d.normals=this.q;d.indices=I;d.applyToMesh(m,true);m.setVerticesData('lauf',this.l,true,1);m.renderingGroupId=gruppe;m.alwaysSelectAsActiveMesh=true;m.isPickable=false;m.receiveShadows=true
    const a=m.material=new PBRMaterial('Schnur',scene);a.metallic=.1;a.roughness=.55;a.albedoColor=new Color3(1,1,1);a.backFaceCulling=false;new Plugin(a,'Schnur',{kZeit:zeit},{},FARBE,['lauf'])}
  durch(P,l0=0){let l=l0,r=new Vector3(.31,.80,.52);const n=Math.min(this.n,P.length)
    for(let j=0;j<this.n;j++){const i=Math.min(j,n-1),t=P[Math.min(n-1,i+1)].subtract(P[Math.max(0,i-1)]).normalize();r=r.subtract(t.scale(Vector3.Dot(r,t))).normalize();const b=Vector3.Cross(t,r);if(j&&j<n)l+=ab(P[j],P[j-1])
      for(let k=0;k<S;k++){const w=k/S*TAU,c=Math.cos(w),s=Math.sin(w),o=(j*S+k)*3;for(const[z,x]of['x','y','z'].entries()){const e=r[x]*c+b[x]*s;this.q[o+z]=e;this.p[o+z]=P[i][x]+e*DICK}this.l[j*S+k]=l}}
    this.mesh.updateVerticesData('position',this.p);this.mesh.updateVerticesData('normal',this.q);this.mesh.updateVerticesData('lauf',this.l);return l}
}
const haengt=(a,b,durch,unten,n)=>Array.from({length:n+1},(_,i)=>{const s=i/n;return a.scale(1-s).add(b.scale(s)).add(unten.scale(durch*4*s*(1-s)))})

export class Kabel{
  constructor(w,node,stecker){
    this.w=w;this.zeit=[0,0,1,0];this.hand=new Schnur(w.scene,1,this.zeit,18);this.hand.mesh.parent=node;this.boden=new Schnur(w.scene,0,this.zeit,MAX+24);this.boden.mesh.setEnabled(false)
    const n=this.stecker=new TransformNode('SteckerImBoden',w.scene);n.rotationQuaternion=new Quaternion();for(const r of stecker.instantiateModelsToScene(q=>q,false,{doNotInstantiate:true}).rootNodes)r.parent=n;for(const m of n.getChildMeshes(false)){m.isPickable=false;m.receiveShadows=true}n.setEnabled(false);this.spur=null
  }
  an(on){this.hand.mesh.isVisible=on}
  auf(p){const E=this.w.erde,u=p.normalizeToNew();return u.scale(E.R+E.height(u)+DICK)}
  // the plug flies from the hand to the ground ahead
  wirf(von,fwd,t){const u=this.w.pos.normalizeToNew(),f=fwd.subtract(u.scale(Vector3.Dot(fwd,u))).normalize(),z=this.auf(this.w.pos.add(f.scale(1.55)));this.von=von.clone();this.ziel=z;this.weg=f.clone();this.t0=t;this.spur=[this.auf(z.subtract(f.scale(.42))),this.auf(z.subtract(f.scale(.72)))];this.nr=0}
  // rolle = where the cable leaves the spool (world; null: put away, the cable stays where it lies), ende/spule = plug and spool in the hands (view)
  update(t,tempo,rolle,ende,spule){
    this.zeit[0]=t;this.zeit[1]=clamp(tempo/2,0,1)*1.4+.12;this.zeit[2]=1.4-this.w.gel.zeit[3]*.9
    if(ende)this.hand.durch(haengt(ende,spule,.13,new Vector3(0,-1,0),17))
    if(!this.spur)return
    const u=this.ziel.normalizeToNew(),k=clamp((t-this.t0)/.30,0,1),s=k*k,nach=k<1?0:Math.exp(-(t-this.t0-.3)*7)*Math.sin((t-this.t0-.3)*38)*.16
    const Y=this.weg.add(u.scale(.30+nach)).normalize(),Z=u.scale(-1).subtract(Y.scale(-Vector3.Dot(u,Y))).normalize(),X=Vector3.Cross(Y,Z),p=Vector3.Lerp(this.von,this.ziel.add(u.scale(.062)),s).addInPlace(u.scale(.35*4*s*(1-s)*.5)),n=this.stecker;n.setEnabled(true);n.position.copyFrom(p);Quaternion.FromRotationMatrixToRef(Matrix.FromValues(X.x,X.y,X.z,0,Y.x,Y.y,Y.z,0,Z.x,Z.y,Z.z,0,0,0,0,1),n.rotationQuaternion)
    const sp=this.spur,E=this.w.erde,fuss=this.auf(this.w.pos),l=sp.at(-1);if(rolle&&ab(fuss,l)<60){while(sp.length>2&&ab(fuss,sp.at(-2))<ab(sp.at(-1),sp.at(-2))+.35)sp.pop()
      const c=sp.at(-1).subtract(fuss),d=c.length();if(d>.95){const q=fuss.add(c.scale(.62/d)),v=Vector3.Cross(c,u).scale(1/d);sp.push(this.auf(q.add(v.scale((hash(++this.nr,5)-.5)*.16))));if(sp.length>MAX)sp.splice(2,1)}}
    const heck=p.add(X.scale(.02)).subtractInPlace(Y.scale(.30)).subtractInPlace(Z.scale(.11)),A=[heck.add(Y.scale(.05)),heck,...haengt(heck,sp[0],.04,u.scale(-1),4).slice(1,-1)],frei=rolle&&ab(sp.at(-1),rolle)<9,B=frei?haengt(sp.at(-1),rolle,.16,u.scale(-1),12).slice(1).map(q=>{const h=q.length(),b=E.R+E.height(q.scale(1/h))+DICK;return h<b?q.scale(b/h):q}):[]
    // the laid part is rounded once
    const R=[];for(let i=0;i<sp.length;i++)R.push(i&&i<sp.length-1?sp[i-1].add(sp[i+1]).scale(.25).add(sp[i].scale(.5)):sp[i])
    this.boden.mesh.setEnabled(true);this.boden.durch([...A,...R,...B])
  }
}
