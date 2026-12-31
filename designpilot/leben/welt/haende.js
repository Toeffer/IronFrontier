// The own arms in first person.  View space: x right, y up, z forward, metres from the eye.  Wrists follow the tool or the gait,
// elbows are solved from the shoulder, fingers are blended from grip poses one by one.
import {Vector3,Quaternion,Matrix,TransformNode} from '@babylonjs/core'
import {clamp,smooth,mix,hash,json,TAU} from './kugel.js'
import {Spaene} from './spaene.js'
import {Kompass} from './kompass.js'
import {Kabel} from './kabel.js'

const S=(x,y,z)=>new Vector3(x,y,-z),V=a=>new Vector3(a[0],a[1],a[2]),nrm=a=>{const l=Math.hypot(...a);return a.map(x=>x/l)},dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const plus=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],misch=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t),senk=(a,n)=>nrm(plus(a,n,-dot(a,n)))
const kreuz=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const dreh=(v,n,w)=>{const c=Math.cos(w),s=Math.sin(w),k=kreuz(n,v),d=dot(n,v)*(1-c);return v.map((x,i)=>x*c+k[i]*s+n[i]*d)}   // about a unit axis
const FINGER=['d','z','m','r','k'],OBER=.290,UNTER=.263,Y=new Vector3(0,1,0)
const rausch1=x=>{const i=Math.floor(x),f=x-i,a=hash(i,3),b=hash(i+1,3);return a+(b-a)*f*f*(3-2*f)}
const weich=t=>t*t*(3-2*t),raus=t=>1-(1-t)**3
class Feder{constructor(n,k,c){this.x=Array(n).fill(0);this.v=Array(n).fill(0);this.k=k;this.c=c}
  zu(z,dt){for(let i=0;i<z.length;i++){const n=Math.max(1,Math.ceil(dt/.008)),h=dt/n;for(let j=0;j<n;j++){this.v[i]+=((z[i]-this.x[i])*this.k-this.v[i]*this.c)*h;this.x[i]+=this.v[i]*h}}return this.x}}

class Arm{
  constructor(h,seite){
    const l=h.w.leben,kind=seite>0?'arm_r':'arm_l',e=l.boxen[kind].instantiateModelsToScene(n=>n,false,{doNotInstantiate:true});this.s=seite
    this.root=new TransformNode(kind,h.w.scene);this.root.parent=h.node;this.root.rotationQuaternion=new Quaternion();for(const r of e.rootNodes)r.parent=this.root
    this.meshes=e.rootNodes.flatMap(r=>r.getChildMeshes(false));for(const m of this.meshes){m.alwaysSelectAsActiveMesh=true;m.isPickable=false;m.renderingGroupId=1;m.receiveShadows=true}
    const teile={};for(const n of this.root.getChildTransformNodes(false))teile[n.name]=n;this.teile=teile
    this.posen={};for(const g of e.animationGroups){g.stop();const p=this.posen[g.name]={};for(const{animation:a,target}of g.targetedAnimations)if(a.targetProperty==='rotationQuaternion')p[target.name]=a.evaluate(g.from).clone()}
    this.posen.ruhe={};for(const n in teile){teile[n].rotationQuaternion??=Quaternion.Identity();this.posen.ruhe[n]=teile[n].rotationQuaternion.clone()}
    this.ell=null;if(seite<0)this.meshes.push(...new Kompass(h.w,teile.unter,teile.ober,Vector3.TransformNormal(Y,this.root.computeWorldMatrix(true)),1).meshes)
  }
  finger(wie){                                                 // wie(finger) -> [[pose, weight], ...]
    for(const[i,f]of FINGER.entries()){const list=wie(f,i).filter(x=>x[1]>.001);for(let j=0;j<3;j++){const n=f+(f==='d'?j:j+1),t=this.teile[n];if(!t)continue;let q=null,w=0
      for(const[p,g]of list){const r=this.posen[p][n]??this.posen.ruhe[n];w+=g;q=q?Quaternion.Slerp(q,r,g/w):r.clone()}if(q)t.rotationQuaternion.copyFrom(q)}}
  }
  // wrist p, direction of the hand f, back of the hand h, all in view space
  setze({p,f,h}){
    f=nrm(f);h=senk(h,f);const Z=S(...f),U=S(...h),X=Vector3.Cross(U,Z);this.root.position.copyFrom(S(...p));Quaternion.FromRotationMatrixToRef(Matrix.FromValues(X.x,X.y,X.z,0,U.x,U.y,U.z,0,Z.x,Z.y,Z.z,0,0,0,0,1),this.root.rotationQuaternion)
    // shoulder behind and below the eye; it gives way when the hand reaches far
    let sch=[this.s*.205,-.285,-.10];const d=plus(p,sch,-1),L=Math.hypot(...d),max=(OBER+UNTER)*.985;if(L>max)sch=plus(sch,d,(L-max)/L)
    const a=plus(p,sch,-1),l=Math.hypot(...a),n=nrm(a),x=(OBER*OBER-UNTER*UNTER+l*l)/(2*l),y=Math.sqrt(Math.max(0,OBER*OBER-x*x)),pol=senk([this.s*.75,-1,-.15],n),ziel=plus(plus(sch,n,x),pol,y)
    const T=this.teile,w=v=>Vector3.TransformNormal(S(...v),this.root.parent.getWorldMatrix());this.root.parent.computeWorldMatrix(true)
    this.richte(T.unter,w(nrm(plus(ziel,p,-1))));this.richte(T.ober,w(nrm(plus(sch,ziel,-1))))
  }
  richte(n,dir){let k=n.parent;const kette=[];while(k){kette.push(k);k=k.parent}for(const q of kette.reverse())q.computeWorldMatrix(true)
    const P=n.parent.absoluteRotationQuaternion,q0=this.posen.ruhe[n.name],a=Y.applyRotationQuaternion(q0),b=dir.applyRotationQuaternion(Quaternion.Inverse(P)).normalize();n.rotationQuaternion=Quaternion.FromUnitVectorsToRef(a,b,new Quaternion()).multiply(q0)}
  an(on){for(const m of this.meshes)m.isVisible=on}
}

// Hand around an upright handle: point on the handle, axis towards the thumb, direction the knuckles look.
const griff=(s,punkt,achse,vor,schraeg=.22)=>{const t=nrm(achse),f0=senk(vor,t),h0=kreuz(t,f0).map(x=>x*-s*-1),h=nrm(h0),f=dreh(f0,h,s*schraeg);return{p:plus(plus(punkt,f,-.079),h,.033),f,h}}
const HAU=[-.045,-.31,1],BLICK=[-.12,-.40,1]                                      // where a tool works, seen from the eye
const GERAET={hammer:['hammer','meissel'],bohrer:['bohrer','bohrspitze'],kabel:['stecker','kabelrolle'],leer:[]}

export class Haende{
  constructor(w){this.w=w;this.was=null;this.t=0;this.gang=0;this.schau=new Feder(2,150,17);this.stossen=new Feder(3,420,24);this.puls=0;this.hub=1;this.takt=0;this.modus=new Feder(3,60,15);this.sichtbar=true;this.dreher=0;this.zug=new Feder(1,90,16);this.hiebe=0;this.weit=new Feder(1,120,18);this.weit.x[0]=1.3}
  async lade(){return this.da??=(async()=>{const l=this.w.leben;this.w.scene.setRenderingAutoClearDepthStencil(1,true,true,false);this.spaene=new Spaene(this.w);this.node=new TransformNode('Haende',this.w.scene);this.node.parent=this.w.cam
    await Promise.all(['arm_r','arm_l','hammer','meissel','bohrer','bohrspitze','kabelrolle','stecker'].map(k=>l.art(k)));for(const k of['arm_r','arm_l'])for(const m of l.boxen[k].materials){if(m.bumpTexture)m.bumpTexture.level=.45;if(m.albedoTexture)m.albedoTexture.anisotropicFilteringLevel=1}   // the weave of the sleeve would flicker at a slant
    this.r=new Arm(this,1);this.l=new Arm(this,-1);this.geraete={}
    for(const k of['hammer','meissel','bohrer','bohrspitze','kabelrolle','stecker']){const n=new TransformNode(k,this.w.scene);n.parent=this.node;n.rotationQuaternion=new Quaternion();const e=l.boxen[k].instantiateModelsToScene(q=>q,false,{doNotInstantiate:true});for(const r of e.rootNodes)r.parent=n;const m=n.getChildMeshes(false);for(const q of m){q.renderingGroupId=1;q.alwaysSelectAsActiveMesh=true;q.isPickable=false;q.receiveShadows=true;q.isVisible=false}this.geraete[k]={n,m}}this.kabel=new Kabel(this.w,this.node,l.boxen.stecker)})()}
  async nimm(was,sofort=false){await this.lade();if(was===this.was&&!sofort)return;if(sofort||!this.was){this.was=was;this.hub=sofort?0:1;this.neu=null}else this.neu=was??'keine'}
  zeige(an){this.sichtbar=an}
  // what one hears of the tools (klang.js); rolle = metres of cable that left the cassette
  ton(){const da=this.sichtbar&&!this.hub?this.was:null;return{was:da,druck:da==='hammer'||da==='bohrer'?this.zug.x[0]:0,beisst:!!this.beisst&&this.reich!=null,hieb:this.hiebe,takt:da==='kabel'?this.takt:0,rolle:this.rolle??0}}
  schlag(an){this.halt=an;if(an){this.bis=this.t+.32;if(this.takt===0)this.takt=1e-4}}   // even a short click gives a few blows
  stoss(dx,dy){this.schau.v[0]+=clamp(dx,-60,60)*.0011*9;this.schau.v[1]+=clamp(dy,-60,60)*.0011*9}
  stelle(k,p,y,z){const g=this.geraete[k];y=nrm(y);z=senk(z,y);const Yv=S(...y),Zv=S(...z),X=Vector3.Cross(Yv,Zv);g.n.position.copyFrom(S(...p));Quaternion.FromRotationMatrixToRef(Matrix.FromValues(X.x,X.y,X.z,0,Yv.x,Yv.y,Yv.z,0,Zv.x,Zv.y,Zv.z,0,0,0,0,1),g.n.rotationQuaternion);g.an=true}
  // fest: {takt, gang, tempo, t} freezes a moment for pictures; halten/tempo drive films
  update(dt,fest){
    if(!this.l)return;const w=this.w
    if(fest?.t!=null)this.t=fest.t;else this.t+=dt;const t=this.t,tempo=fest?.tempo??w.tempo??0;if(fest?.halten!=null)this.schlag(fest.halten)
    // changing tools: arms sink out of sight and come back with the next one
    if(this.neu!=null){this.hub=Math.min(1,this.hub+dt*4.2);if(this.hub>=1){this.was=this.neu==='keine'?null:this.neu;this.neu=null;this.takt=0}}else if(this.was)this.hub=Math.max(0,this.hub-dt*2.7);if(fest)this.hub=0
    const an=this.sichtbar&&!!this.was;this.r.an(an);this.l.an(an);this.kabel.an(an&&this.was==='kabel');for(const g of Object.values(this.geraete))g.an=false
    if(!an){this.spaene.m.setEnabled(false);for(const g of Object.values(this.geraete))for(const m of g.m)m.isVisible=false;return}
    const nass=w.modus==='schwimmen',lauf=smooth(tempo,2.8,5.2),geh=smooth(tempo,.2,1.6),art=[w.modus==='gehen'||fest?geh:0,w.modus==='gehen'||fest?lauf:0,nass||fest?.nass?1:0],[mg,ml,mn]=fest?art:this.modus.zu(art,dt)
    this.gang=fest?.gang??this.gang+(fest?.nass?.62:w.modus==='gehen'||fest?tempo/mix(1.45,2.5,lauf):nass?.55+.20*Math.min(1.6,tempo/2):0)*TAU*dt;this.puls+=((lauf>.5?1:0)-this.puls)*Math.min(1,dt*.25)
    const a=this.gang,atem=Math.sin(t*mix(1.5,2.9,this.puls))*mix(.0024,.0065,this.puls),ruh=(k,f)=>Math.sin(t*f+k)*.6+Math.sin(t*f*1.73+k*2.1)*.4
    const[lx,ly]=this.schau.zu([0,0],dt),[jx,jy,jz]=this.stossen.zu([0,0,0],dt)
    if(w.steht&&this.luft)this.stossen.v[1]-=.55;this.luft=w.modus==='gehen'&&!w.steht&&!fest
    // gait: two dips per step cycle, one swing to the side; stronger while running
    const wip=[Math.sin(a)*(.009*mg+.012*ml),-(Math.abs(Math.sin(a))**1.4)*(.012*mg+.026*ml)+.006*mg,Math.cos(2*a+.6)*(.004*mg+.012*ml)],senkt=-.42*weich(this.hub)
    const all=[wip[0]+lx*.030+jx+.0014*ruh(1,.8),wip[1]+atem-ly*.026+jy+senkt+.0012*ruh(2,.9),wip[2]+jz-.05*this.hub],roll=lx*.10+Math.sin(a)*(.012*mg+.03*ml),nick=ly*.10+this.hub*.5+Math.cos(2*a)*.010*ml
    const sicht=Math.tan(w.cam.fov/2)/.554;this.node.scaling.set(sicht,sicht,1);this.node.position.copyFrom(S(...all));   // arms look the same at every field of view
    this.node.rotationQuaternion??=new Quaternion();Quaternion.RotationYawPitchRollToRef(-lx*.12,-nick,-roll,this.node.rotationQuaternion)
    // the working stroke
    const dauer={hammer:0,bohrer:0,kabel:.80,leer:1.5}[this.was];let k=0
    if(fest?.takt!=null)k=fest.takt;else if(dauer&&this.takt>0){const alt=this.takt;this.takt+=dt/dauer;if(this.was==='kabel'&&alt<.55&&this.takt>=.55){const n=this.geraete.stecker.n;n.computeWorldMatrix(true);this.kabel.wirf(n.getAbsolutePosition(),w.fwd,t)}if(this.takt>=1)this.takt=this.halt?this.takt-1:0;k=this.takt}
    const wk=this.was,dir=wk==='bohrer'||wk==='hammer'?Vector3.TransformNormal(S(...nrm(wk==='hammer'?HAU:BLICK)),w.cam.getWorldMatrix()).normalize():null
    if(dir&&(!(t-this.reichT<.25)||t<this.reichT||fest)){this.reichT=t;this.reich=this.spaene.ziel(w.cam.position,dir,1.75)}
    const lauschen=x=>.5+.5*ruh(x,.55);let R,L
    // breaker and drill stay on the spot in the middle of the view for as long as the button is held
    const druck=wk==='bohrer'||wk==='hammer'?fest?this.zug.x[0]=fest.halten||fest.takt>0?1:0:this.zug.zu([this.halt||t<this.bis?1:0],dt)[0]:0
    if(wk==='hammer'){
      // about fifteen blows a second, never quite even; every few blows the chisel bites and the housing jumps in its bellows
      const eil=.75+.5*rausch1(t*2.3);this.hiebe=fest&&!dt?37.2:this.hiebe+dt*druck*15*eil;const ph=this.hiebe%1,hub=ph<.22?weich(ph/.22):1-weich((ph-.22)/.78),biss=rausch1(this.hiebe*.31+7),z=druck>.05?druck*(.0022+.0034*biss):0,ry=[Math.sin(t*233)*z*.6,Math.sin(t*271+1)*z*.6,0]
      const s0=this.reich??1.3,ziel=nrm(HAU).map(x=>x*Math.max(.70,s0)),p0=[.160+.115*druck,-.205+.075*druck,.310],vor=nrm(plus(ziel,p0,-1)),auf=senk([.22,1,0],vor),frei=Math.hypot(...plus(ziel,p0,-1))-.448
      const p=plus(plus(p0,ry),vor,clamp(frei+.014-.010*hub*druck-.012*biss*druck,-.12,.50)*druck+.02*(1-druck));this.beisst=frei<.50
      this.stelle('hammer',p,auf,vor);this.stelle('meissel',plus(p,vor,.296-.020*(1-hub)*druck-.012*(1-druck)),auf,vor);R=griff(1,plus(p,auf,-.002),auf,plus(vor,[-.10,0,0]),.12)
      const f=nrm([.66,.16,.73]),h=senk([-.30,-.95,.05],f);L={p:plus(plus(plus(plus(p,vor,.150),auf,-.052),f,-.074),h,.022),f,h};this.r.finger(f=>f==='z'?[['griff',.55+.4*druck],['zeigen',.45-.4*druck]]:[['griff',.5],['fest',.5]]);this.l.finger(()=>[['stuetze',.8],['griff',.2]])
    }else if(wk==='bohrer'){
      this.dreher+=dt*druck*31;const z=druck>.05?druck*.0040:0,ry=[Math.sin(t*251)*z,Math.sin(t*287+1)*z,Math.sin(t*173)*z*1.5]
      // the bit always looks at the spot in the middle of the view, a little below; pressed, it reaches for it
      const s0=this.reich??1.3,ziel=nrm(BLICK).map(x=>x*Math.max(.62,s0)),p0=[.205,-.262,.40],vor=nrm(plus(ziel,plus(p0,[0,.110,0]),-1)),auf=senk([.10,1,0],vor),frei=Math.hypot(...plus(ziel,plus(p0,[0,.110,0]),-1))-.315,p=plus(plus(p0,ry),vor,clamp(frei+.012+.010*Math.sin(t*6.3)*Math.sin(t*2.1),-.12,.56)*druck+.03*(1-druck));this.beisst=frei<.56
      this.stelle('bohrer',p,auf,vor);const s=plus(plus(p,auf,.110),vor,.128);this.stelle('bohrspitze',s,dreh(auf,vor,this.dreher),vor);R=griff(1,plus(p,auf,-.018),auf,plus(vor,[-.10,0,0]),.16)
      const f=nrm([.62,.18,.76]),h=senk([-.36,-.93,.05],f);L={p:plus(plus(plus(plus(p,auf,.108),vor,-.030),f,-.074),h,.060),f,h};this.r.finger(f=>f==='z'?[['griff',.45+.5*druck],['zeigen',.55-.5*druck]]:[['griff',.6],['fest',.4]]);this.l.finger(()=>[['stuetze',.8],['griff',.2]])
    }else if(wk==='kabel'){
      const s=k<=0?0:k<.30?weich(k/.30):k<.55?1+.02*Math.sin(k*90):1-weich((k-.55)/.45),hol=k>0&&k<.12?-.03*Math.sin(k/.12*Math.PI):0,vor=nrm([-.16,.02,1]),auf=senk([.10,1,-.05],vor),p=plus(plus([.175,-.170,.450],vor,.135*s+hol),[-.045*s,.035*s,0]),lp=plus([-.180,-.185,.450],[.004*ruh(3,.7),.004*ruh(4,.8),0]),lv=nrm([.10,.02,1]),la=senk([-.12,1,.04],lv)
      this.stelle('stecker',p,auf,vor);this.stelle('kabelrolle',lp,la,lv);R=griff(1,plus(p,auf,-.028),auf,plus(vor,[-.12,0,0]),.16);L=griff(-1,plus(lp,la,-.022),la,plus(lv,[.12,0,0]),.16)
      this.r.finger(()=>[['griff',1-.6*s],['fest',.02+.6*s]]);this.l.finger((f,i)=>[['griff',1],['locker',.12*lauschen(i)]])
      const im=(k,...a)=>{const n=this.geraete[k].n;n.computeWorldMatrix(true);return Vector3.TransformCoordinates(new Vector3(...a),Matrix.Compose(n.scaling,n.rotationQuaternion,n.position))};this.kabelende=[im('stecker',.012,-.19,-.055),im('kabelrolle',0,-.070,.155)]
    }else{                                                     // empty hands: loose fingers, arms swing against each other
      const zeig=k<=0?0:k<.26?weich(k/.26):k<.70?1:1-weich((k-.70)/.30),arm=(s,ph)=>{
        const sw=Math.sin(ph),bal=Math.max(0,sw),g=mg*(1-ml),aussen=(s>0?.242:.252)-.005*g-.030*ml,p=[s*(aussen-.020*bal*g-.055*bal*ml)+s*.004*ruh(5+s,.5),(s>0?-.232:-.243)+.022*g+.022*ml+.034*g*sw+.035*g*bal+.070*ml+.070*ml*sw+.004*ruh(7+s,.6),.452-.012*g-.022*ml+.085*g*sw+.090*ml*sw-.03*ml]
        const f=nrm([-s*(.21+.12*bal),mix(s>0?.15:.10,-.10,Math.max(g,ml))+.24*g*sw+.45*ml+.35*ml*sw+.03*ruh(9+s,.45),.94]),h=[s*mix(.82,.93,ml),mix(.53,.30,ml)+.08*Math.sin(ph-.7)*g,mix(-.05,.20,ml)];return{p,f,h}}
      R=arm(1,a);L=arm(-1,a+Math.PI)
      if(zeig>0){const z={p:[.120,-.135,.450],f:[-.10,.10,1],h:[.42,.90,0]};for(const q of['p','f','h'])R[q]=misch(R[q],z[q],zeig)}
      const locker=(s,ph)=>(f,i)=>{const v=.5+.5*Math.sin(t*.62+i*.55+s*2)*.8,sch=.5+.5*Math.sin(ph-.5-i*.18);return[['locker',(.55+.35*v)*(1-.75*ml)+.25*mg*sch],['offen',.22*(1-v)*(1-ml)],['ruhe',.35*(1-ml)],['griff',.75*ml]]}
      const lr=locker(1,a);this.r.finger((f,i)=>[...lr(f,i).map(([p,g])=>[p,g*(1-zeig)]),['zeigen',zeig]]);this.l.finger(locker(-1,a+Math.PI))}
    if(mn>.01){                                                // breast stroke: reach, sweep, gather
      const u=((a/TAU)%1+1)%1,vor=u<.34?weich(u/.34):u<.80?1-weich((u-.34)/.46):0,weit=u<.30?0:u<.68?weich((u-.30)/.38):1-weich((u-.68)/.32),zug=(s)=>({p:[s*(.075+.30*weit),-.200-.10*weit+.055*vor,.26+.20*vor-.05*weit],f:nrm([-s*(.10-.85*weit*(u<.68?1:0)),.02-.25*weit,1]),h:nrm([s*(.10+.55*weit),1,.30*weit])})
      for(const[A,q,s]of[[this.r,R,1],[this.l,L,-1]]){const z=zug(s),bes=wk==='leer'?mn:0;for(const n of['p','f','h'])q[n]=misch(q[n],z[n],bes);if(bes>.5)A.finger(()=>[['flach',.75],['ruhe',.25]])}}
    this.r.setze(R);this.l.setze(L)
    // what the tool bites into: looked for four times a second while it works
    if(dir){
      const nah=this.reich!=null&&this.beisst,kraft=nah?this.zug.x[0]:0,aus=dir.scale(-1);if(nah){this.ort??=new Vector3();w.cam.position.addToRef(dir.scale(this.reich-.03),this.ort)}
      if(this.ort){this.spaene.update(w.t,wk==='hammer'?kraft*.55:kraft,-1,this.ort,aus);this.spaene.brand(dt??0,wk==='bohrer'?kraft:0,this.ort,aus,wk==='hammer'&&kraft>.3?Math.floor(this.hiebe/4):null)}else this.spaene.m.setEnabled(false)}
    else this.spaene.m.setEnabled(false)
    if(wk==='kabel'&&this.kabel.spur&&w.modus==='gehen')this.rolle=(this.rolle??0)+tempo*(dt??0)
    if(wk==='kabel'||this.kabel.spur){this.node.computeWorldMatrix(true);const da=wk==='kabel',M=this.node.getWorldMatrix();this.kabel.update(t,tempo,da?Vector3.TransformCoordinates(this.kabelende[1],M):null,da&&this.kabelende[0],da&&this.kabelende[1])}
    for(const g of Object.values(this.geraete))for(const m of g.m)m.isVisible=g.an
    // the head moves with the steps, too, but only a little
    if(!fest&&w.modus==='gehen'){const u=w.pos.normalizeToNew();w.cam.position.addInPlace(u.scale(-(Math.abs(Math.sin(a))**1.3)*(.010*mg+.020*ml)+atem*.4))}
  }
}
