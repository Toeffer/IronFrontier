// The planet as the picture needs it: directions, heights, soil. Plain maths without the engine.
// Taken over from the design lab (designpilot/leben/welt/kugel.js, D-114); heights come from the factory grid, so that
// what is drawn is what the player walks on.
import { FACES } from '../../core/sphere'
import { planetGround } from '../../core/planet-ground'

export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))
export const smooth=(x,a=0,b=1)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
export const mix=(a,b,t)=>a+(b-a)*t
export const TAU=Math.PI*2
export const hash=(a,b=0,c=0)=>{let n=Math.imul(a|0,374761393)^Math.imul(b|0,668265263)^Math.imul(c|0,2147483647);n=Math.imul(n^(n>>>13),1274126177);n^=n>>>16;n=Math.imul(n,2246822519);return((n^(n>>>15))>>>0)/4294967296}
export const richtung=(lat,lon)=>{const a=lat*Math.PI/180,o=lon*Math.PI/180;return{x:Math.cos(a)*Math.sin(o),y:Math.sin(a),z:Math.cos(a)*Math.cos(o)}}
export const hex=h=>[1,3,5].map(i=>{const c=parseInt(h.slice(i,i+2),16)/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4})
// noise of the time t, 0 to 1, for a seed s and a row r
export const rausch=(x,s=0,r=0)=>{const i=Math.floor(x),f=x-i;return mix(hash(i,s,r),hash(i+1,s,r),f*f*(3-2*f))}
// the same numbers as h31 and vn3 in the shaders
const h31=(x,y,z)=>{let n=Math.imul(Math.imul(x,1597334673)^Math.imul(y,3812015801|0)^Math.imul(z,2798796415|0),1597334673);n^=n>>>15;return(n>>>0)/4294967295}
export const vn3=(x,y,z)=>{const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z),s=t=>t*t*(3-2*t),u=s(x-i),v=s(y-j),w=s(z-k),m=(a,b,t)=>a+(b-a)*t;return m(m(m(h31(i,j,k),h31(i+1,j,k),u),m(h31(i,j+1,k),h31(i+1,j+1,k),u),v),m(m(h31(i,j,k+1),h31(i+1,j,k+1),u),m(h31(i,j+1,k+1),h31(i+1,j+1,k+1),u),v),w)}
// patches of snow left over before its rim, drawn out by the wind; the same as REST in shader.js
export const schneerest=(x,y,z,s)=>{if(s<=.02)return 0;const w=.62*(.8*x+.6*z);x-=.8*w;z-=.6*w;return .42*smooth(vn3(x*2.1+33,y*2.1+33,z*2.1+33)*.62+vn3(x*6.1+7,y*6.1+7,z*6.1+7)*.38,.57,.69)*smooth(s,.02,.14)}

export class Erde{
  // g = ground of the factory grid, p = planet.json of the lab, b = soil of the six sides of its cube, a sample every two metres
  constructor(g,p,b){this.g=g;this.p=p;this.R=p.R;this.N=p.N;this.M=p.M;this.b=b}
  dir(f,gx,gy,out){                                            // grid coordinates 0..N-1 of a side -> unit direction
    const[a,b,c]=this.p.faces[f],k=Math.PI/2/(this.N-1),x=Math.tan(gx*k-Math.PI/4),y=Math.tan(gy*k-Math.PI/4),l=1/Math.sqrt(1+x*x+y*y)
    out.x=(c[0]+a[0]*x+b[0]*y)*l;out.y=(c[1]+a[1]*x+b[1]*y)*l;out.z=(c[2]+a[2]*x+b[2]*y)*l;return out
  }
  chart(d,out={}){
    const x=Math.abs(d.x),y=Math.abs(d.y),z=Math.abs(d.z),f=x>=y&&x>=z?(d.x>0?0:1):y>=z?(d.y>0?2:3):d.z>0?4:5
    const[a,b,c]=this.p.faces[f],w=1/(d.x*c[0]+d.y*c[1]+d.z*c[2]),k=(this.N-1)/(Math.PI/2)
    out.f=f;out.x=(Math.atan((d.x*a[0]+d.y*a[1]+d.z*a[2])*w)+Math.PI/4)*k;out.y=(Math.atan((d.x*b[0]+d.y*b[1]+d.z*b[2])*w)+Math.PI/4)*k;return out
  }
  // place in the atlas of the factory grid in cells, and the scale of the map there
  platz(d,out){
    let i=0,c=-2;for(let k=0;k<6;k++){const u=FACES[k].up,q=d.x*u[0]+d.y*u[1]+d.z*u[2];if(q>c+1e-12){c=q;i=k}}
    const{u,v}=FACES[i],s=2*this.R/(1+c)/4,w=this.g.side;out.x=(i%3+.5)*w+(d.x*u[0]+d.y*u[1]+d.z*u[2])*s;out.z=((i/3|0)+.5)*w+(d.x*v[0]+d.y*v[1]+d.z*v[2])*s;out.k=(1+c)/2;return out
  }
  height(d){const p=this.platz(d,P);return planetGround(this.g,p.x,p.z)*p.k}
  raw(f,gx,gy){return this.height(this.dir(f,gx,gy,D))}
  ground(d){                                                   // [first layer, second layer, share, kind of land, distance to a stream]
    const c=this.chart(d,C),M=this.M,o=(Math.round(c.y/2)*M+Math.round(c.x/2))*4,b=this.b[c.f];return[b[o]>>4,b[o]&15,b[o+1]/255,b[o+2],b[o+3]/6-4]
  }
  biome(d){return this.p.biome[this.ground(d)[3]]}
}
const P={x:0,z:0,k:1},D={x:0,y:0,z:0},C={f:0,x:0,y:0}
