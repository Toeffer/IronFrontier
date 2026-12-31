// Planet as data: directions, heights, ground, local places.  Everything here is plain maths without the engine.
import {Vector3} from '@babylonjs/core'
export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))
export const smooth=(x,a=0,b=1)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
export const mix=(a,b,t)=>a+(b-a)*t
export const TAU=Math.PI*2
export const json=async u=>{const r=await fetch(u);if(!r.ok)throw new Error(u+' '+r.status);return r.json()}
export const bytes=async u=>{const r=await fetch(u);if(!r.ok)throw new Error(u+' '+r.status);return r.arrayBuffer()}
export const hash=(a,b=0,c=0)=>{let n=Math.imul(a|0,374761393)^Math.imul(b|0,668265263)^Math.imul(c|0,2147483647);n=Math.imul(n^(n>>>13),1274126177);n^=n>>>16;n=Math.imul(n,2246822519);return((n^(n>>>15))>>>0)/4294967296}
// Smooth chance: a new number for every whole x, softly joined.  Instead of a sine wherever something must not come back the same
export const rausch=(x,s=0,r=0)=>{const i=Math.floor(x),f=x-i;return mix(hash(i,s,r),hash(i+1,s,r),f*f*(3-2*f))}
// The weather of the shaders (wetter in shader.js), worked out here in the same way: [strength, how far it has turned]
const wh=(x,y)=>{let n=Math.imul(Math.imul(x,1597334673)^Math.imul(y,3812015801|0),1597334673);n^=n>>>15;return(n>>>0)/4294967295}
const wr=(x,y)=>{const i=Math.floor(x),j=Math.floor(y);let f=x-i,g=y-j;f=f*f*(3-2*f);g=g*g*(3-2*g);return mix(mix(wh(i,j),wh(i+1,j),f),mix(wh(i,j+1),wh(i+1,j+1),f),g)}
export const wetter=(o,t)=>{const h=o.x*.6247+o.y*.2519+o.z*.7391,q=o.x*-.7639+o.z*.6457,lage=smooth(wr(t*.021-h*.0021,q*.0017+11),.22,.78),b=wr(h*.024-t*.165,q*.016+t*.013)*.6+wr(h*.057-t*.36+5,q*.041-t*.031)*.4
  return[.09+.12*lage+(.22+lage)*smooth(b,.36,.82),2*wr(t*.047-h*.004,q*.006+31)-1]}
export const richtung=(lat,lon)=>{const a=lat*Math.PI/180,o=lon*Math.PI/180;return new Vector3(Math.cos(a)*Math.sin(o),Math.sin(a),Math.cos(a)*Math.cos(o))}
export const hex=h=>[1,3,5].map(i=>{const c=parseInt(h.slice(i,i+2),16)/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4})

// The planet is a magnet.  Whatever grows follows its field: upright at the magnetic poles, leaning towards the magnetic equator, bent into arches there.
export const MAG=richtung(50,-28)
export function feld(d,out){                                   // out: direction towards the magnetic equator along the ground; returns [height above the magnetic equator as a sine, angle of the field from the vertical]
  const s=d.x*MAG.x+d.y*MAG.y+d.z*MAG.z,v=s<0?1:-1;out.set((MAG.x-d.x*s)*v,(MAG.y-d.y*s)*v,(MAG.z-d.z*s)*v).normalize();return[s,Math.atan2(Math.sqrt(1-s*s),2*Math.abs(s))]
}

// The mouth of the shaft in the floor of the crater at the magnetic north pole: radius, height of that floor, how deep the field lets you sink on foot and in flight.  rohr = how wide the shaft is at height h below it
export const LOCH={r:21,oben:5,fuss:-545,flug:-900}
export const rohr=h=>LOCH.r+150*(clamp(-h/560)**1.7)
const achse=p=>{const h=p.x*MAG.x+p.y*MAG.y+p.z*MAG.z;return[h,Math.sqrt(Math.max(0,p.x*p.x+p.y*p.y+p.z*p.z-h*h))]}

export class Erde{
  rohr=rohr
  // is this point over the mouth or in the hollow below it?
  loch(p){const[h,r]=achse(p);if(h<0&&p.length()>this.R-20)return false;return p.length()<this.R-60||r<LOCH.r+(h<this.R+LOCH.oben?1+rohr(h-this.R-LOCH.oben)-LOCH.r:0)&&p.length()<this.R+140}
  // keeps whoever is below the floor inside the wall
  wand(p){const[h,r]=achse(p),l=p.length(),R=this.R+LOCH.oben;if(h>R-1.2)return;if(h>R-545){const m=rohr(h-R)*.90-.8;if(r>m){const k=(r-m)/r;p.x-=(p.x-MAG.x*h)*k;p.y-=(p.y-MAG.y*h)*k;p.z-=(p.z-MAG.z*h)*k}}else if(l>735)p.scaleInPlace(735/l)}
  async load(){
    const p=this.p=await json('/planet/planet.json')
    this.R=p.R;this.N=p.N;this.M=p.M
    const[h,b]=await Promise.all([Promise.all([0,1,2,3,4,5].map(i=>bytes(`/planet/hoehe_${i}.bin`))),Promise.all([0,1,2,3,4,5].map(i=>bytes(`/planet/boden_${i}.bin`)))])
    this.h=h.map(q=>new Uint16Array(q));this.b=b.map(q=>new Uint8Array(q));this.inseln=[]
    return this
  }
  dir(f,gx,gy,out){                                            // grid coordinates 0..N-1 of a face -> unit direction
    const[a,b,c]=this.p.faces[f],k=Math.PI/2/(this.N-1),x=Math.tan(gx*k-Math.PI/4),y=Math.tan(gy*k-Math.PI/4),l=1/Math.sqrt(1+x*x+y*y)
    out.x=(c[0]+a[0]*x+b[0]*y)*l;out.y=(c[1]+a[1]*x+b[1]*y)*l;out.z=(c[2]+a[2]*x+b[2]*y)*l;return out
  }
  chart(d,out=CH){
    const x=Math.abs(d.x),y=Math.abs(d.y),z=Math.abs(d.z),f=x>=y&&x>=z?(d.x>0?0:1):y>=z?(d.y>0?2:3):d.z>0?4:5
    const[a,b,c]=this.p.faces[f],w=1/(d.x*c[0]+d.y*c[1]+d.z*c[2]),k=(this.N-1)/(Math.PI/2)
    out.f=f;out.x=(Math.atan((d.x*a[0]+d.y*a[1]+d.z*a[2])*w)+Math.PI/4)*k;out.y=(Math.atan((d.x*b[0]+d.y*b[1]+d.z*b[2])*w)+Math.PI/4)*k;return out
  }
  raw(f,gx,gy){                                                // cubic between the samples
    const N=this.N,h=this.h[f],i=Math.min(N-2,Math.max(0,gx|0)),j=Math.min(N-2,Math.max(0,gy|0)),u=gx-i,v=gy-j
    const i0=i?i-1:0,i3=i<N-2?i+2:N-1,j0=j?j-1:0,j3=j<N-2?j+2:N-1
    const row=j=>{const o=j*N,a=h[o+i0],b=h[o+i],c=h[o+i+1],d=h[o+i3];return b+.5*u*(c-a+u*(2*a-5*b+4*c-d+u*(3*(b-c)+d-a)))}
    const a=row(j0),b=row(j),c=row(j+1),d=row(j3)
    return(b+.5*v*(c-a+v*(2*a-5*b+4*c-d+v*(3*(b-c)+d-a))))*this.p.hstep+this.p.hmin
  }
  height(d){const c=this.chart(d,CH2);return this.raw(c.f,c.x,c.y)}
  ground(d){                                                   // [first layer, second layer, share, biome, distance to a stream]
    const c=this.chart(d,CH2),M=this.M,o=(Math.round(c.y/2)*M+Math.round(c.x/2))*4,b=this.b[c.f];return[b[o]>>4,b[o]&15,b[o+1]/255,b[o+2],b[o+3]/6-4]
  }
  biome(d){return this.p.biome[this.ground(d)[3]]}
  // Highest thing to stand on below a height: the ground or the top of a floating mountain.
  floor(p){
    const r=p.length(),d=UP.copyFrom(p).scaleInPlace(1/r);let h=this.height(d)
    this.auf=false;if(this.loch(p))return this.fliegt?LOCH.flug:LOCH.fuss;const q=this.gurt?this.gurt(p):p;for(const b of this.inseln){const y=b.top(q);if(y!=null&&y>h&&y<r-this.R+1.2){h=y;this.auf=true}}
    return h
  }
}
const CH={f:0,x:0,y:0},CH2={f:0,x:0,y:0},UP=new Vector3()

// A flat patch around a point of the planet: x to the east, z to the south, y up.
export class Ort{
  constructor(erde,d,heading=0){
    this.erde=erde;this.R=erde.R;this.c=d.clone().normalize();this.level=0
    let e=Vector3.Cross(new Vector3(0,1,0),this.c);if(e.length()<.05)e=Vector3.Cross(new Vector3(0,0,1),this.c);e.normalize()
    const s=Vector3.Cross(e,this.c),a=Math.cos(heading),b=Math.sin(heading)
    this.e=e.scale(a).add(s.scale(b));this.s=Vector3.Cross(this.e,this.c)
  }
  dir(x,z,out=new Vector3()){const l=Math.hypot(x,z);if(l<1e-6)return out.copyFrom(this.c);const a=l/this.R,k=Math.sin(a)/l,c=Math.cos(a)
    out.set(this.c.x*c+(this.e.x*x+this.s.x*z)*k,this.c.y*c+(this.e.y*x+this.s.y*z)*k,this.c.z*c+(this.e.z*x+this.s.z*z)*k);return out}
  local(d){const c=clamp(Vector3.Dot(d,this.c),-1,1),a=Math.acos(c),k=a<1e-6?this.R:a/Math.sin(a)*this.R;return[Vector3.Dot(d,this.e)*k,Vector3.Dot(d,this.s)*k]}
  height(x,z){return this.erde.height(this.dir(x,z,T1))}
  point(x,y,z){return this.dir(x,z).scale(this.R+y)}
  turn(x,z,v,out=new Vector3()){                               // vector of the patch -> world, at the point (x, z)
    const u=this.dir(x,z,T1),k=Vector3.Dot(this.e,u);T2.set(this.e.x-u.x*k,this.e.y-u.y*k,this.e.z-u.z*k).normalize();Vector3.CrossToRef(T2,u,T3)
    return out.set(T2.x*v.x+u.x*v.y+T3.x*v.z,T2.y*v.x+u.y*v.y+T3.y*v.z,T2.z*v.x+u.z*v.y+T3.z*v.z)}
}
const T1=new Vector3(),T2=new Vector3(),T3=new Vector3()
