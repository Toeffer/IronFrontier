// The shower after the shadow: when the sister has passed the sun the cooled air lets go of its water, and afterwards the land steams.  A pure function of the time and the place.
import {Mesh,VertexData,VertexBuffer,ShaderMaterial,Effect,Vector3,Constants} from '@babylonjs/core'
import {hash,rausch,smooth,TAU} from './kugel.js'
import {TAG} from './system.js'
const L=26,ZAHL=3600
Effect.ShadersStore.tropfenVertexShader=`precision highp float;uniform mat4 viewProjection;uniform vec3 eye,uOben,uWind;uniform vec3 uZ;attribute vec3 position;attribute vec4 ort;varying vec2 vU;varying float vA;
void main(){float v=13.+5.*ort.w;vec3 F=-uOben*v+uWind,w=ort.xyz*${L}.+F*uZ.x+uWind*uZ.z,p=mod(w-eye,vec3(${L}.))-${L / 2}.;float d=length(p);vec3 z=normalize(p),r=normalize(F),q=normalize(cross(z,r));vA=smoothstep(${L / 2}.,${L * .3},d)*smoothstep(1.4,4.,d)*step(ort.w,uZ.y);vU=position.xy;
  gl_Position=viewProjection*vec4(eye+p+q*position.x*max(.0035,d*.0010)+r*position.y*(.17+.12*ort.w),1.);}`
Effect.ShadersStore.tropfenFragmentShader='precision highp float;uniform vec3 uLicht;varying vec2 vU;varying float vA;void main(){gl_FragColor=vec4(uLicht,vA*(1.-vU.x*vU.x)*(1.-vU.y*vU.y)*.62);}'
export class Schauer{
  constructor(w){this.w=w;this.k=0;this.nass=0;this.dampf=0;this.ruf=[0,0,-1];const s=w.scene,P=[],I=[],O=[];for(let i=0;i<ZAHL;i++){const a=[1,2,3,4].map(j=>hash(i,j,55));for(const[x,y]of[[-1,-1],[1,-1],[1,1],[-1,1]]){P.push(x,y,0);O.push(...a)}I.push(i*4,i*4+1,i*4+2,i*4,i*4+2,i*4+3)}
    const m=this.netz=new Mesh('tropfen',s),d=new VertexData();d.positions=P;d.indices=I;d.applyToMesh(m);m.setVerticesBuffer(new VertexBuffer(s.getEngine(),new Float32Array(O),'ort',{updatable:false,stride:4,offset:0,size:4}));m.alwaysSelectAsActiveMesh=true;m.isPickable=false;m.alphaIndex=1300
    const q=this.mat=m.material=new ShaderMaterial('tropfen',s,'tropfen',{attributes:['position','ort'],uniforms:['viewProjection','eye','uOben','uWind','uZ','uLicht'],needAlphaBlending:true});q.backFaceCulling=false;q.disableDepthWrite=true;q.alphaMode=Constants.ALPHA_COMBINE;q.alpha=.999;q.setVector3('uWind',new Vector3(1.6,.5,2.0));m.setEnabled(false)}
  // it comes in sheets, and the wind pushes them about (z)
  rufe(){}
  // seconds since the sun has passed behind the sister here, and how near it came to her
  seit(){const h=this.w.him,r=h.ring,s=h.s_;if(!r||!s)return[-1,0];const a=((Math.atan2(r.x,r.z)-Math.atan2(s.x,s.z))/TAU%1+1)%1*TAG;return[a,smooth(Math.abs(Math.asin(r.y)-.17),.95,.55)*smooth(Vector3.Dot(r,this.w.cam.position.normalizeToNew()),-.05,.25)]}
  update(t){const[a,nah]=this.seit(),c=this.w.cam.position,alt=c.length()-this.w.erde.R,k=nah*smooth(a,22,48)*smooth(a,130,95);this.k=k;this.nass=nah*smooth(a,30,70)*smooth(a,420,190);this.dampf=nah*smooth(a,105,160)*smooth(a,330,200)
    const an=k>.01&&!this.w.tief&&alt<260;this.netz.setEnabled(an);if(!an)return;const h=this.w.him,l=.10+.75*Math.min(1,(h.staerke??5)/5);this.mat.setVector3('eye',c);this.mat.setVector3('uOben',c.normalizeToNew());this.mat.setVector3('uZ',new Vector3(t%3600,k*(.45+.75*rausch(t*.37,3)),3.2*rausch(t*.23,4)+1.1*rausch(t*.71,5)));this.mat.setVector3('uLicht',new Vector3(l*.92,l*.97,l*1.04))}
}
