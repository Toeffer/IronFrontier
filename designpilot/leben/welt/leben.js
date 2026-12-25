// Animals and the figure.  Every pose is a pure function of the time; paths are drawn on a flat patch around the herd and laid onto the sphere.
import {Vector3,Quaternion,Matrix,TransformNode,Color3,PBRMaterial} from '@babylonjs/core'
import {Ort,clamp,smooth,hash,json,TAU} from './kugel.js'
import {Plugin,HAUT,WELLE,BARTELN} from './shader.js'
import {FELDTIERE as ALTE,OHNE_MODELL,splitter,bandhaut} from './feldtiere.js'
import {NEUE} from './feldtiere2.js'
const FELDTIERE={...ALTE,...NEUE}
const IDLE={moosruecken:'Grasen',kullerling:'Schnuppern',gratlaeufer:'Umsehen',uferstelzer:'Fischen',duenenpflug:'Waermen',firnruecken:'Scharren',schlackenkrebs:'Kosten',moorspringer:'Lauern',riffwanderer:'Kosten'}
const WALK={moorspringer:'Springen',duenenpflug:'Gleiten',segelrochen:'Fliegen',glimmer:'Flattern'}
export const LEN={moosruecken:2.4,kullerling:.5,gratlaeufer:1.3,uferstelzer:.9,duenenpflug:1.6,figur_a:.3,figur_b:.3,firnruecken:2.0,schlackenkrebs:1.0,moorspringer:.8,riffwanderer:1.6}
// grain of the hide: cells per metre, colour, depth
const NARBE={moosruecken:[42,.55,.7],kullerling:[260,.35,.4],gratlaeufer:[120,.45,.5],uferstelzer:[80,.35,.4],segelrochen:[95,.4,.4],duenenpflug:[58,.5,.7],firnruecken:[60,.25,.3],schlackenkrebs:[70,.5,.8],moorspringer:[110,.45,.5],wolkenqualle:[40,.15,.2],riffwanderer:[60,.5,.7],tiefensaenger:[14,.4,.6],splitterfisch:[220,.4,.3]}

// Soft parts that trail through air and water: height of the rim, radius of the bell, strength | barbels: sweep, waves along the length, metres
const WEICH={wolkenqualle:[-.07,1.35,.13,0],leuchtqualle:[-.013,.26,.13,0],tiefensaenger:[.8,9.5,.95,0]}
// Share of a leap covered at the time t: push off, even flight, catch (the same rule as weg() in fauna2.py)
const weg=(t,[a,b,c,d])=>{const v=2/(c+d-a-b);t=clamp(t,a,d);return t<b?v*(t-a)**2/(2*(b-a)):t<c?v*((b-a)/2+t-b):1-v*(d-t)**2/(2*(d-c))}

export class Actor{
  constructor(leben,kind,ort,scale=1){
    const e=leben.boxen[kind].instantiateModelsToScene(n=>n,false,{doNotInstantiate:true})
    this.l=leben;this.kind=kind;this.ort=ort;this.scale=scale;this.info=leben.infos[kind]
    this.root=new TransformNode(kind,leben.s);this.root.rotationQuaternion=new Quaternion()
    for(const r of e.rootNodes)r.parent=this.root
    this.meshes=e.rootNodes.flatMap(r=>r.getChildMeshes(false))
    for(const m of this.meshes){m.alwaysSelectAsActiveMesh=true;m.receiveShadows=true;m.isPickable=false}
    if(WEICH[kind]){this.takt=[0,0,0,0];for(const m of this.meshes)m.takt=this.takt}
    this.clips={};for(const g of e.animationGroups){g.stop();this.clips[g.name]={from:g.from,to:g.to,tracks:g.targetedAnimations}}
    this.root.scaling.setAll(scale);this.fwd=new Vector3(0,0,1);this.up=new Vector3(0,1,0)
  }
  show(on){for(const m of this.meshes)m.isVisible=on}
  weg(){this.root.dispose();this.ball?.weg()}
  pose(list){                                                  // [[clip, share 0..1 of the clip, weight], ...]
    const sum=new Map();if(this.takt)this.takt[0]=list[0][1]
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
    const L=(LEN[this.kind]??.5)*this.scale*.5,sx=Math.sin(heading),cz=Math.cos(heading),h=(a,b)=>this.ort.height(a,b)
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
// highest ground within a circle, and the nearest spot of a spiral where that ground suits
const grund=(o,x,z,r)=>{let m=o.height(x,z);for(let i=0;i<24;i++)for(const k of[1,.55])m=Math.max(m,o.height(x+Math.cos(i*.2618)*r*k,z+Math.sin(i*.2618)*r*k));return m}
const platz=(o,x,z,r,schritt,gut)=>{for(let i=0;i<90;i++){const q=schritt*Math.sqrt(i)*.9,a=x+Math.cos(i*2.4)*q,b=z+Math.sin(i*2.4)*q;if(gut(r>1?grund(o,a,b,r):o.height(a,b)))return[a,b]}return[x,z]}
const V1=new Vector3(),V2=new Vector3(),V3=new Vector3()
export const along=(x,z,th,k,s)=>Math.abs(k)<1e-4?[x+Math.sin(th)*s,z+Math.cos(th)*s,th]:[x+(Math.cos(th)-Math.cos(th+k*s))/k,z+(Math.sin(th+k*s)-Math.sin(th))/k,th+k*s]

export class Animal extends Actor{
  constructor(l,spec,herde){
    super(l,spec.kind,herde.ort,spec.scale);this.s=spec;this.h=herde
    const i=this.info,c=i.clips
    this.walk=WALK[spec.kind]??'Gehen';this.idle=IDLE[spec.kind];this.speed=(i.speed??1)*spec.scale;this.dur=c[this.walk]
    if(spec.mode==='sprung'){this.walk='Springen';this.dur=c.Springen;this.speed=i.leap*spec.scale}   // metres per second
    this.k=1/spec.radius;if(['weide','kreis','sprung'].includes(spec.mode))this.k=this.free()
    this.Tw=this.dur*Math.max(2,Math.round((spec.kind==='kullerling'?3:9)/this.dur));this.Ti=c[this.idle]??0
    if(spec.kind==='kullerling'){this.ball=new Actor(l,'kullerling_kugel',herde.ort,spec.scale);this.ball.show(false)}
    if(spec.mode==='steht')[spec.x,spec.z]=platz(herde.ort,spec.x,spec.z,1,1,h=>h>-1.0&&h<.4)
    if(spec.mode==='treiben'&&spec.kind==='leuchtqualle'){[spec.x,spec.z]=platz(herde.ort,spec.x,spec.z,spec.radius+1.5,4,h=>h<-6);const g=grund(herde.ort,spec.x,spec.z,spec.radius+1.5);spec.hub=clamp((-1-g)*.2,.2,spec.hub);spec.height=Math.min(-1-spec.hub,Math.max(spec.height,g+spec.hub+1.3*spec.scale))}
    if(spec.mode==='flug')spec.boden=Math.max(0,herde.y,grund(herde.ort,spec.x,spec.z,spec.radius)+6-spec.height)
    if(spec.mode==='ziehen'){const r=spec.radius,L=[1,.8,.62,.46,.34].flatMap(f=>[[0,0],[r,0],[-r,0],[0,r],[0,-r]].map(([a,b])=>[grund(herde.ort,spec.x+a,spec.z+b,r*f),spec.x+a,spec.z+b,r*f])),q=L.find(q=>q[0]<-24)??L.sort((a,b)=>a[0]-b[0])[0];[,spec.x,spec.z,spec.radius]=q;spec.height=Math.min(-7,Math.max(spec.height,q[0]+9))}
    this.at={x:spec.x,z:spec.z,th:spec.heading,t0:0}
  }
  free(){                                                      // a loop that stays clear of trunks, rocks, water and steep ground
    const{radius}=this.s,h=this.h,o=this.ort,nass=['uferstelzer','riffwanderer'].includes(this.kind),out=[]
    search:for(const[dx,dz]of[[0,0],[1.5,0],[-1.5,0],[0,1.5],[0,-1.5],[2.5,2.5],[-2.5,2.5],[-3.5,0],[3.5,0],[6,2],[-6,-2],[2,-7],[-3,7]])for(const dh of[0,.6,-.6,1.2,-1.2,1.9,-1.9,3.1])for(const f of[1,.8,1.25,.6,1.6,.45])for(const sgn of[1,-1]){
      const k=sgn/(radius*f),heading=this.s.heading+dh,x=this.s.x+dx,z=this.s.z+dz;let bad=Math.abs(dh)*.1+(Math.abs(dx)+Math.abs(dz))*.05
      for(let i=0;i<32;i++){
        const[a,b]=along(x,z,heading,k,i/32*TAU/Math.abs(k)),y=o.height(a,b),e=.8
        if(!nass&&y<.15)bad++
        if(this.kind==='uferstelzer'&&(y>.5||y<-1.1)||this.kind==='riffwanderer'&&y>-1.6)bad++
        if(Math.hypot(o.height(a+e,b)-o.height(a-e,b),o.height(a,b+e)-o.height(a,b-e))/(2*e)>.6)bad++
        for(const[p,q,r]of h.hart)if(Math.hypot(a-p,b-q)<r+(LEN[this.kind]??1)*.45*this.scale)bad+=2
        for(const l of h.streams)if(Math.hypot(a-l[0],b-l[1])<l[2])bad+=2
      }
      const c=[x+Math.cos(heading)/k,z-Math.sin(heading)/k,1/Math.abs(k)+(LEN[this.kind]??1)*.5*this.scale]
      for(const[p,q,r]of h.loops)bad+=Math.max(0,c[2]+r-Math.hypot(c[0]-p,c[1]-q))*1.5
      out.push([bad,k,c,heading,x,z]);if(bad<1)break search
    }
    out.sort((a,b)=>a[0]-b[0]);h.loops.push(out[0][2]);[,,,this.s.heading,this.s.x,this.s.z]=out[0];this.eng=out[0][0]>4;return out[0][1]
  }
  // Moorspringer: sits and looks around, then a few leaps with a short stop after each.  It only gets on while its feet are off the ground.
  huepfen(t){
    const s=this.s,i=this.info,L=i.clips.Springen,P=s.phase??0,n=3+Math.floor(P*2.99),halt=L+.30+.5*(P*7%1),cyc=this.Ti+n*halt,q=t+P*cyc,c=Math.floor(q/cyc),r=q-c*cyc-this.Ti,j=r<0?0:Math.min(n-1,Math.floor(r/halt)),v=r<0?0:Math.min(L,r-j*halt),g=smooth(v,0,.12)*smooth(L-v,0,.12)
    const[x,z,th]=along(s.x,s.z,s.heading,this.k,(c*n+j+weg(v/L,i.takt))*i.leap*this.scale)
    this.pose([['Springen',Math.min(.999,v/L),Math.max(g,.001)],['Lauern',q/this.Ti,1-g]]);this.stand(x,z,th)
  }
  update(t){
    const s=this.s,m=s.mode,P=s.phase??0
    if(this.info.takt)return this.huepfen(t)
    if(m==='steht'){this.pose([[this.idle,t/this.Ti+P,1]]);this.stand(s.x,s.z,s.heading)}
    else if(m==='kreis'||m==='sprung'){const[x,z,th]=along(s.x,s.z,s.heading,this.k,this.speed*t+P*40);this.pose([[this.walk,t/this.dur+P,1]]);this.stand(x,z,th)}
    else if(m==='flug'){
      const a=this.speed*t/s.radius+P*TAU,g=smooth(Math.sin(t*.22+P*9),-.1,.4),x=s.x+Math.cos(a)*s.radius,z=s.z-Math.sin(a)*s.radius*.6
      const y=s.boden+s.height+1.6*Math.sin(t*.17+P*5),fwd=new Vector3(-Math.sin(a),.10*Math.cos(t*.17+P*5),-Math.cos(a)*.6).normalize(),inward=new Vector3(-Math.cos(a),0,Math.sin(a)*.6).normalize()
      this.pose([['Fliegen',t/this.info.clips.Fliegen+P,1-g],['Gleiten',t/this.info.clips.Gleiten+P,g]]);this.place(x,y,z,fwd,new Vector3(inward.x*.38,1,inward.z*.38).normalize())}
    else if(m==='treiben'){                                    // bells: pulse upwards, sink, drift
      const c=this.info.clips.Pulsen,u=t/c+P,at=q=>new Vector3(s.x+s.radius*Math.sin(q*.031+P*TAU)+1.5*Math.sin(q*.13+P*5),s.height+s.hub*Math.sin(q*.071+P*9)+.12*this.scale*Math.sin(TAU*(q/c+P)-1.2),s.z+s.radius*Math.cos(q*.027+P*TAU))
      const p=at(t),v=at(t+.4).subtract(p).scale(2.5);this.pose([['Pulsen',u,1]]);this.place(p.x,p.y,p.z,new Vector3(Math.sin(P*TAU+t*.05),0,Math.cos(P*TAU+t*.05)),new Vector3(v.x*.35,1,v.z*.35).normalize())}
    else if(m==='ziehen'){                                     // the giant circles through the deep
      const a=this.speed*t/s.radius+P*TAU,x=s.x+Math.cos(a)*s.radius,z=s.z-Math.sin(a)*s.radius,y=s.height+3*Math.sin(t*.06+P*4),fwd=new Vector3(-Math.sin(a),.18*Math.cos(t*.06+P*4)*.6,-Math.cos(a)).normalize()
      this.pose([['Schwimmen',t/this.info.clips.Schwimmen+P,1]]);this.place(x,y,z,fwd,new Vector3(-Math.cos(a)*.14,1,Math.sin(a)*.14).normalize())}
    else this.graze(t)
  }
  graze(t){
    const s=this.s,B=.45,walk=this.Tw,cyc=walk+this.Ti,roll=s.mode==='rolle'||this.flee!=null
    const dist=q=>{const c=Math.floor(q/cyc),r=q-c*cyc,f=x=>x<B?x*x/(2*B):x<walk-B?x-B/2:walk-B-(Math.max(0,walk-x))**2/(2*B);return this.speed*(c*(walk-B)+f(Math.min(r,walk)))}
    if(roll&&this.ball){
      const c=this.info.clips,E=c.Einrollen,R=2.6,all=this.Ti+E+R+E
      let q=this.flee!=null?t-this.flee+this.Ti:(t+(s.phase??0)*all)%(2*all),back=false
      if(this.flee==null&&q>=all){q-=all;back=true}
      const vmax=this.info.roll*1.35*this.scale,far=vmax*(R-.6),a=this.at,th=back?a.th+Math.PI:a.th
      const run=x=>x<.6?vmax*x*x/1.2:x<R-.6?vmax*(x-.3):far-vmax*(R-x)**2/1.2,from=back?far:0,sgn=back?-1:1,spot=d=>[a.x+Math.sin(a.th)*(from+sgn*d),a.z+Math.cos(a.th)*(from+sgn*d)]
      const on=q>=this.Ti+E&&q<this.Ti+E+R
      this.show(!on);this.ball.show(on)
      if(on){const d=run(q-this.Ti-E),[x,z]=spot(d),r=this.ball.info.radius*this.scale,w=d/r;this.ball.place(x,this.ort.height(x,z)+r,z,new Vector3(Math.sin(th)*Math.cos(w),-Math.sin(w),Math.cos(th)*Math.cos(w)),new Vector3(Math.sin(th)*Math.sin(w),Math.cos(w),Math.cos(th)*Math.sin(w)));return}
      const d=q<this.Ti+E?0:far,[x,z]=spot(d)
      if(q<this.Ti)this.pose([[this.idle,q/this.Ti,1]])
      else if(q<this.Ti+E)this.pose([['Einrollen',Math.min(.999,(q-this.Ti)/E),1]])
      else this.pose([['Einrollen',clamp(1-(q-this.Ti-E-R)/E,0,.999),1]])
      this.stand(x,z,th);if(this.flee!=null&&q>=all){this.at={x,z,th,t0:t};this.flee=null}
      return
    }
    if(this.ball){this.show(true);this.ball.show(false)}
    const a=this.at,q=t-a.t0+(a.t0?0:(s.phase??0)*cyc),q0=a.t0?0:(s.phase??0)*cyc,[x,z,th]=along(a.x,a.z,a.th,this.k,dist(q)-dist(q0)),r=((q%cyc)+cyc)%cyc,g=r<walk?smooth(r,0,B)*smooth(walk-r,0,B):0
    this.pose([[this.walk,q/this.dur,Math.max(g,.001)],[this.idle,clamp((r-walk)/this.Ti,0,.999),1-g]]);this.stand(x,z,th);this.now=[x,z]
  }
  scare(t,cam){                                                // Kullerling rolls away when somebody comes near
    if(!this.ball||this.flee!=null||this.s.mode!=='weide'||!this.now)return
    const[a,b]=this.ort.local(cam.normalizeToNew()),[x,z]=this.now;if(Math.hypot(x-a,z-b)>3.2||Math.abs(cam.length()-this.ort.R-this.ort.height(x,z))>4)return
    this.at={x,z,th:Math.atan2(x-a,z-b),t0:1e-6};this.flee=t
  }
}
class Swarm{                                                   // Glimmer: loose cloud above the ground
  constructor(l,s,herde){this.s=s;this.ort=herde.ort;this.kind=s.kind
    this.list=Array.from({length:s.count},(_,i)=>{const r=k=>hash(s.seed,i,k);return{a:new Actor(l,'glimmer',herde.ort,.8+.5*r(9)),r:[r(1),r(2),r(3),r(4),r(5),r(6)]}});this.meshes=this.list.flatMap(q=>q.a.meshes)}
  weg(){for(const q of this.list)q.a.weg()}
  update(t){const s=this.s;for(const{a,r}of this.list){
    const at=u=>{const x=s.x+(r[0]*2-1)*s.radius+1.5*Math.sin(u*(.25+.3*r[1])+r[2]*6.3)+.35*Math.sin(u*1.7+r[3]*6.3),z=s.z+(r[4]*2-1)*s.radius+1.5*Math.cos(u*(.22+.3*r[5])+r[0]*6.3)+.35*Math.cos(u*1.3+r[1]*6.3);return new Vector3(x,Math.max(this.ort.height(x,z),0)+.35+s.height*r[3]+.25*Math.sin(u*.9+r[5]*6.3),z)}
    const p=at(t),f=at(t+.12).subtract(p).normalize();a.pose([['Flattern',t/.333+r[2],1]]);a.place(p.x,p.y,p.z,f,Vector3.Up())}}
}
class Schule{                                                  // fish: one path for all, everyone has a place in the shape and wavers
  constructor(l,s,herde){this.s=s;this.ort=herde.ort;this.h=herde;this.kind=s.kind;[s.x,s.z,s.radius]=[9,7,5,3.5].map(r=>[...platz(this.ort,0,0,r*1.4+3,5,h=>h<-3.2),r]).find(q=>grund(this.ort,q[0],q[1],q[2]*1.4+3)<-3.2)??[0,0,3];s.height=clamp(s.height,grund(this.ort,s.x,s.z,s.radius*1.4+2)+1.6,-1.8)
    this.list=Array.from({length:s.count},(_,i)=>{const r=k=>hash(s.seed,i,k),b=Math.cbrt(r(1)),a=r(2)*TAU,q=r(3)*2-1,w=Math.sqrt(1-q*q);return{a:new Actor(l,s.kind,herde.ort,.8+.5*r(9)),o:new Vector3(b*w*Math.cos(a)*1.3,b*q*.8,b*w*Math.sin(a)*2.4),r:[r(4),r(5),r(6)]}});this.meshes=this.list.flatMap(q=>q.a.meshes)}
  weg(){for(const q of this.list)q.a.weg()}
  update(t){const s=this.s,R=s.radius,mitte=u=>{const a=u*.16+s.seed%7;return new Vector3(s.x+R*(Math.sin(a)+.25*Math.sin(2*a+1)),0,s.z+R*(Math.cos(a)+.25*Math.cos(1.7*a)))}   // never slows to a stop, or the shape would flip
    const c=mitte(t),v=mitte(t+.3).subtract(c).normalize(),q=new Vector3(v.z,0,-v.x),eng=.75+.45*Math.sin(t*.31+s.seed)
    for(const{a,o,r}of this.list){
      const at=u=>{const w=eng*s.breite;return new Vector3(c.x+q.x*o.x*w+v.x*o.z*w+.25*Math.sin(u*1.1+r[0]*6.3),o.y*w+.22*Math.sin(u*.8+r[1]*6.3)+.5*Math.sin(u*.21),c.z+q.z*o.x*w+v.z*o.z*w+.25*Math.cos(u*.9+r[2]*6.3))}
      const p=at(t),d=at(t+.25).subtract(p),y=clamp(s.height+p.y,this.ort.height(p.x,p.z)+.5,-.6),f=new Vector3(v.x+d.x*1.2,d.y*1.1,v.z+d.z*1.2).normalize();a.pose([['Schwimmen',t/this.a0(a)+r[0],1]]);a.place(p.x,y,p.z,f,Vector3.Up())}}
  a0(a){return a.info.clips.Schwimmen}
}

export class Leben{
  constructor(scene,erde,dinge,schatten){this.s=scene;this.e=erde;this.d=dinge;this.schatten=schatten;this.boxen={};this.infos={};this.aktiv=new Map();this.extra=[];this.zeit=dinge.zeit}
  // the splinter mesh is copied for every swarm; ribbons wear the skin of the film plant
  span(nass){const k=nass?'n':'l',m=(this.spane??={})[k]??=splitter(this.s,this.zeit,nass);m.setEnabled(false);const c=m.clone('Schwarm');c.makeGeometryUnique();c.setEnabled(true);return c}
  async art(kind){return this.boxen['_'+kind]??=(async()=>{
    if(OHNE_MODELL.test(kind)){this.infos[kind]={clips:{}};if(kind==='straehne'){this.film??=bandhaut(this.s,this.zeit);const a=this.auge=new PBRMaterial('Auge',this.s);a.albedoColor=new Color3(.01,.01,.012);a.metallic=0;a.roughness=.06}return}
    const box=await this.d.modell(kind);this.infos[kind]=await json('/modelle/'+kind+'.json')
    for(const m of box.materials)if(!m.haut&&!/^(Haar|Laub|Glut|Glas)/.test(m.name)&&kind!=='glimmer'&&!/^(figur|arm|hammer|meissel|bohr|stecker|kabel)/.test(kind)){m.haut=true;const n=NARBE[kind]??NARBE[kind.replace('_kugel','')]??[80,.4,.4];new Plugin(m,'Haut',{hArt:[...n,0],hBasis:this.zeit},{},HAUT)}
    const weich=WEICH[kind];if(weich)for(const m of box.materials)if(kind!=='tiefensaenger'||m.name.startsWith('Haar'))new Plugin(m,'Welle',{wForm:weich,wTakt:[0,0,0,0]},{},kind==='tiefensaenger'?BARTELN:WELLE)
    const durch=(m,k)=>{m.subSurface.isTranslucencyEnabled=true;m.subSurface.translucencyIntensity=k;m.subSurface.useAlbedoToTintTranslucency=true;m.subSurface.tintColor=new Color3(1,1,1)}
    for(const m of box.materials){if(m.name.startsWith('Haar')){m.backFaceCulling=false;m.twoSidedLighting=false;m.specularIntensity=.25;durch(m,.35)}else if(/qualle$|^angler$/.test(kind))durch(m,kind==='angler'?.45:.75);if(kind==='angler'){m.subSurface.translucencyColor=new Color3(1,.36,.22);m.subSurface.useAlbedoToTintTranslucency=false}}
    this.boxen[kind]=box;if(kind==='kullerling')await this.art('kullerling_kugel')})()}
  schattenwurf(a,an=true){for(const m of[...a.meshes,...(a.ball?.meshes??[])])an?this.schatten.addShadowCaster(m,false):this.schatten.removeShadowCaster(m,false)}
  async herde(h){                                              // turns a herd of the map into animals with their own ways
    await this.art(h.kind);const ort=new Ort(this.e,new Vector3(...h.d),h.dreh??hash(h.seed,1)*TAU),r=k=>hash(h.seed,k),y=ort.height(0,0),H={h,ort,y,hart:/^(segel|glimmer|splitter|leucht|wolken|tiefen|straehne|spansch|nadelsch|ringauge|angler)/.test(h.kind)?[]:this.d.hart(ort,h.kind==='kullerling'?10:h.kind==='reifling'?28:20),loops:[],streams:[],list:[]}
    for(const f of Object.values(this.e.p.fluss))f.p.forEach((p,i)=>{const d=new Vector3(...p);if(Vector3.Distance(d,ort.c)*this.e.R<36)H.streams.push([...ort.local(d),f.w[i]+.8])})
    const add=(kind,o)=>{const a=new Animal(this,{kind,...o},H);if(a.eng)a.weg();else H.list.push(a)}   // no room for a clear way: this one stays at home
    if(FELDTIERE[h.kind])H.list.push(FELDTIERE[h.kind](this,H))
    else if(h.kind==='glimmer')H.list.push(new Swarm(this,{kind:'glimmer',x:0,z:0,count:Math.min(40,h.n),height:1.5,radius:9,seed:h.seed},H))
    else if(h.kind==='splitterfisch')H.list.push(new Schule(this,{kind:h.kind,x:0,z:0,count:Math.min(46,h.n),height:Math.max(y+2.2,Math.min(-1.6,y*.55)),radius:9,breite:1.5,seed:h.seed},H))
    else for(let i=0;i<h.n;i++){
      const a=i*2.4+r(10+i),q=i?2.5+3.4*Math.sqrt(i)*(h.kind==='kullerling'?.7:1.5):0,x=Math.cos(a)*q,z=Math.sin(a)*q,jung=i===h.n-1&&h.n>2,sc=(jung?.58:.90+.24*r(30+i)),o={x,z,scale:sc,phase:r(50+i),heading:r(70+i)*TAU}
      if(h.kind==='segelrochen')add(h.kind,{...o,x:x*2,z:z*2,mode:'flug',scale:.95+.3*r(30+i),height:(h.hoch??11)+7*r(90+i),radius:(h.weit??20)+9*r(110+i)})
      else if(h.kind==='wolkenqualle')add(h.kind,{...o,x:x*3,z:z*3,mode:'treiben',height:Math.max(...Array.from({length:17},(_,k)=>ort.height(x*3+(k%4-1.5)*8,z*3+((k>>2)-1.5)*8)),y)+12+34*r(90+i),hub:5,radius:12})
      else if(h.kind==='leuchtqualle')add(h.kind,{...o,mode:'treiben',scale:.6+.9*r(30+i),height:mitteTief(y,r(90+i)),hub:Math.min(3,-y*.12),radius:5})
      else if(h.kind==='tiefensaenger')add(h.kind,{...o,mode:'ziehen',scale:jung?.5:1,height:Math.max(y+13,-34-8*r(90+i)),radius:46+18*i,phase:.08*i+r(1)})
      else add(h.kind,{...o,mode:h.kind==='kullerling'&&i===1?'rolle':h.kind==='gratlaeufer'&&i%4===3?'sprung':h.modus??(h.kind==='uferstelzer'&&i%2?'steht':'weide'),radius:({moosruecken:5,kullerling:1.7,gratlaeufer:6,uferstelzer:6,duenenpflug:5,firnruecken:5,schlackenkrebs:3,moorspringer:5,riffwanderer:4})[h.kind]??4})}
    for(const a of H.list)this.schattenwurf(a);return H
  }
  // Herds wake up when the player comes near and vanish far behind.
  async sammle(cam,warten=false,weit=1){
    const R=this.e.R,jobs=[];for(const h of this.e.p.herden){const p=P1.set(h.d[0],h.d[1],h.d[2]).scaleInPlace(R+Math.max(h.y,h.kind==='ringauge'?20:h.y)),d=Vector3.Distance(p,cam),r=weit*(({glimmer:60,kullerling:75,splitterfisch:60,leuchtqualle:90,segelrochen:230,tiefensaenger:170,wolkenqualle:260,moosruecken:200,straehne:240,spanschwarm:80,nadelschwarm:60,stapfer:110,nordling:210,kreisel:75,tiefenreif:120,ringauge:240,angler:150,sandschreiber:110,blaetterer:130,bogenreiter:120})[h.kind]??150)
      if(d<r&&!this.aktiv.has(h)){this.aktiv.set(h,null);jobs.push(this.herde(h).then(H=>this.aktiv.has(h)?this.aktiv.set(h,H):this.los(H),e=>console.warn(h.kind+' fehlt: '+e.message)))}
      else if(d>r*1.25&&this.aktiv.get(h)){const H=this.aktiv.get(h);this.aktiv.delete(h);this.los(H)}
      const H=this.aktiv.get(h),an=d<(/^tiefen/.test(h.kind)?200:/^(straehne|ringauge)/.test(h.kind)?110:75);if(H&&(H.wirft??true)!==an){H.wirft=an;for(const a of H.list)this.schattenwurf(a,an)}}   // shadows of small bodies far away cost more than they show
    if(warten)await Promise.all(jobs)
  }
  los(H){for(const a of H.list){this.schattenwurf(a,false);a.weg()}}
  leer(){for(const[h,H]of this.aktiv)if(H)this.los(H);this.aktiv.clear();for(const a of this.extra){this.schattenwurf(a,false);a.weg()}this.extra=[]}
  update(t){for(const H of this.aktiv.values())if(H)for(const a of H.list)a.update(t);for(const a of this.extra)a.update(t)}
  scheuche(t,cam){for(const H of this.aktiv.values())if(H)for(const a of H.list)a.scare?.(t,cam)}
  async dazu(spec,ort){                                        // one animal or figure for a picture
    await this.art(spec.kind);const a=new Actor(this,spec.kind,ort,spec.scale??1)
    a.update=t=>{if(!spec.clip)return a.stand(spec.x,spec.z,spec.heading,spec.lift);const c=a.info.clips[spec.clip],[x,z,th]=spec.walk?along(spec.x,spec.z,spec.heading,spec.bend??0,({Laufen:a.info.run,Springen:a.info.leap}[spec.clip]??a.info.speed)*t):[spec.x,spec.z,spec.heading]
      a.pose([[spec.clip,t/c+(spec.phase??0),1]]);if(spec.y!=null)a.place(x,spec.y,z,new Vector3(Math.sin(th),spec.neig??0,Math.cos(th)).normalize(),Vector3.Up());else a.stand(x,z,th,spec.lift??0,spec.kind.startsWith('figur')?0:1)}
    this.extra.push(a);this.schattenwurf(a);return a
  }
}
const mitteTief=(y,r)=>Math.min(-1.5,y+2+(-y-4)*(.05+.38*r)),P1=new Vector3()
