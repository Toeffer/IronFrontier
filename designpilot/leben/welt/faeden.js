// By night the field itself can be seen: charged dust glows along its lines, great braided arches from one half of the planet to the other.  Each comes down to the ground somewhere.
import {Vector3,Effect,ShaderMaterial,Mesh,VertexData,Constants} from '@babylonjs/core'
import {hash,mix,smooth,TAU,MAG} from './kugel.js'
import {NOISE} from './shader.js'

Effect.ShadersStore.fadenVertexShader=`precision highp float;uniform mat4 viewProjection;uniform vec3 eye;uniform vec4 uTakt;uniform vec4 uPuls;attribute vec3 position;attribute vec4 tang,lage;varying vec4 vL;varying vec3 vK;varying float vX;
void main(){vec3 p=position,z=p-eye;float d=length(z),w=2.2,b=max(w,d*mix(.0058,.0085,smoothstep(1500.,4000.,d)));vec3 q=normalize(cross(tang.xyz,z));p+=q*tang.w*b;
  float r=length(position),h=(r-1304.)/420.,front=(uPuls.x-acos(clamp(dot(position/r,vec3(${MAG.x.toFixed(6)},${MAG.y.toFixed(6)},${MAG.z.toFixed(6)})),-1.,1.)))*1304.;
  vX=tang.w;vL=lage;vK=vec3(h,pow(w/b,.75)*smoothstep(1.5,14.,d),uPuls.y*(front<0.?exp(front/30.):exp(-front/500.)));vec4 c=viewProjection*vec4(p,1.);c.z=min(c.z,c.w*.99999);gl_Position=c;}`
Effect.ShadersStore.fadenFragmentShader=`precision highp float;uniform vec4 uTakt;varying vec4 vL;varying vec3 vK;varying float vX;${NOISE}
void main(){float s=vL.x,e=vL.z,t=uTakt.x,k=s*.045+t*.35+e*40.;
  float wach=smoothstep(.30,.72,.5+.5*sin(t*.045*(.7+e)+e*61.))*.85+.10,x1=vX-.42*sin(k),x2=vX+.42*sin(k),x3=vX-.30*sin(k*.61+2.);
  float f=exp(-x1*x1*90.)*(.65+.35*cos(k))+exp(-x2*x2*90.)*(.65-.35*cos(k))+.6*exp(-x3*x3*140.)+.13*exp(-vX*vX*5.);
  float z=fract(s*.0042-t*.17*(.6+e)+e*7.),perle=(exp(-pow((z-.5)*40.,2.))+.45*exp((z-.5)*9.)*step(z,.5))*3.4+.55*pow(vn(vec2(s*.03-t*1.6,e*90.)),2.);
  vec3 c=mix(vec3(.26,1.05,.74),vec3(.46,.34,1.25),smoothstep(.05,.75,vK.x));c=mix(c,vec3(1.1,.30,.72),smoothstep(.9,2.6,vK.x)*.7);
  float a=f*(.30+perle)*(wach+2.5*vK.z)*vK.y*(1.-smoothstep(.86,1.,abs(vX)))*(1.+1.4*exp(-vK.x*42.))*smoothstep(-.001,.016,vK.x);gl_FragColor=vec4(c*a*uTakt.y,1.);}`

export class Faeden{
  constructor(w){
    this.w=w;const s=w.scene,R=w.erde.R,P=[],T=[],L=[],I=[],X=Vector3.Cross(MAG,new Vector3(0,1,0)).normalize(),Y=Vector3.Cross(MAG,X);this.fuss=[]
    for(let i=0;i<90;i++){
      const ph=(i*.61803%1)*TAU,q=1.10+2.1*Math.pow(hash(i,1),2.2),N=110,a0=Math.asin(Math.sqrt((R-6)/(q*R))),Q=[]   // a line of a dipole: r = q R sin^2
      for(let j=0;j<=N;j++){const a=mix(a0,Math.PI-a0,j/N),r=q*R*Math.sin(a)**2,b=ph+.05*Math.sin(j*.11+i);Q.push(MAG.scale(Math.cos(a)).add(X.scale(Math.sin(a)*Math.cos(b))).add(Y.scale(Math.sin(a)*Math.sin(b))).scale(r))}
      let l=0;for(let j=0;j<=N;j++){if(j)l+=Vector3.Distance(Q[j],Q[j-1]);const t=Q[Math.min(N,j+1)].subtract(Q[Math.max(0,j-1)]).normalize(),o=P.length/3;for(const e of[-1,1]){P.push(Q[j].x,Q[j].y,Q[j].z);T.push(t.x,t.y,t.z,e);L.push(l,q,hash(i,3),0)}if(j)I.push(o-2,o-1,o,o-1,o+1,o)}
      this.fuss.push(Q[0].normalizeToNew(),Q[N].normalizeToNew())}
    const m=this.netz=new Mesh('Feldlinien',s),v=new VertexData();v.positions=P;v.indices=I;v.applyToMesh(m);m.setVerticesData('tang',new Float32Array(T),false,4);m.setVerticesData('lage',new Float32Array(L),false,4)
    const q=this.mat=m.material=new ShaderMaterial('faden',s,'faden',{attributes:['position','tang','lage'],uniforms:['viewProjection','eye','uTakt','uPuls'],needAlphaBlending:true});q.backFaceCulling=false;q.disableDepthWrite=true;q.alphaMode=Constants.ALPHA_ONEONE;q.alpha=.999
    m.alwaysSelectAsActiveMesh=true;m.isPickable=false;m.alphaIndex=25;m.setEnabled(false)
  }
  update(t){const w=this.w,h=w.him,alt=w.cam.position.length()-w.erde.R,k=w.tief?0:Math.max(h.nacht??0,1.5*smooth(alt,500,1500));this.netz.setEnabled(k>.02);if(k<=.02)return
    this.mat.setVector3('eye',w.cam.position);this.mat.setVector4('uTakt',{x:t,y:k*.9,z:0,w:0});this.mat.setVector4('uPuls',{x:w.puls[0],y:w.puls[1],z:0,w:0})}
}
