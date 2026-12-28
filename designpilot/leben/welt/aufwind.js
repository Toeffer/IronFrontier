// Right under the other planet light things fall upwards: seeds, dust and drops, and a thin standing column of vapour (here) or rust (there).  It weighs nothing and blocks nothing.
import {Mesh,VertexData,VertexBuffer,ShaderMaterial,Effect,Vector3,Constants} from '@babylonjs/core'
import {hash,smooth} from './kugel.js'
import {NOISE} from './shader.js'
import {ID,RADIUS,anker} from './system.js'
const EINS=ID===1,HOCH=900,ZAHL=EINS?1900:4400
const RAHMEN='precision highp float;uniform mat4 viewProjection;uniform vec3 eye,uA,uX,uY;uniform vec4 uZ;'      // uZ = time, ground, night, light of the day
Effect.ShadersStore.samenVertexShader=RAHMEN+`attribute vec3 position;attribute vec4 same;varying vec2 vQ;varying vec4 vC;varying float vB;
void main(){vB=${EINS?'0.':'step(.62,fract(same.x*7.31+same.y*3.7))'};float tempo=.012+.022*same.w,l=fract(same.x+uZ.x*tempo),h=pow(l,${EINS?'1.5':'2.1'})*190.,g=same.z*6.2832+l*3.2+uZ.x*.01,r=(4.+same.y*66.)*(1.-.55*l)+.9*sin(uZ.x*(.3+same.w)+same.x*40.);
  vec3 b=normalize(uA*${RADIUS}.+uX*cos(g)*r+uY*sin(g)*r),p=b*(uZ.y+.15+h)+uX*.5*sin(uZ.x*.7+same.x*90.);float d=distance(p,eye),s=max(mix(.05,${EINS?'.17':'.26'},same.w*same.w*same.w),d*.0021);
  vec3 f=normalize(p-eye),q=normalize(cross(f,uA)),u=cross(q,f);float w=same.x*6.+uZ.x*(.5+same.w);vec2 e=position.xy;vQ=e;${EINS?'':'if(vB>.5){s=max(.09+.17*same.w,d*.0021);e*=vec2(.42*(.25+.75*abs(cos(w*1.7+same.y*9.))),1.);}'}vec2 o=vec2(e.x*cos(w)-e.y*sin(w),e.x*sin(w)+e.y*cos(w));
  gl_Position=viewProjection*vec4(p+(q*o.x+u*o.y)*s,1.);float a=smoothstep(0.,.02,l)*smoothstep(1.,.55,l)*smoothstep(.5,1.4,d)*smoothstep(420.,160.,d);vC=vec4(${EINS?'mix(vec3(.80,.36,.16),vec3(.95,.80,.55),same.w)':'mix(vec3(1.,.90,.66),mix(vec3(1.,.98,.92),vec3(.80,.95,1.),uZ.z),same.w)'}*(uZ.w*1.15+uZ.z*(.55+.5*sin(uZ.x*1.7+same.x*70.))),a);${EINS?'':'if(vB>.5){vC.rgb=mix(mix(vec3(.20,.34,.10),vec3(.52,.58,.24),same.w),vec3(.80,.84,.82),step(0.,sin(w*1.7+same.y*9.)))*(uZ.w*.95+uZ.z*vec3(.20,.24,.34));}'}}`
Effect.ShadersStore.samenFragmentShader='precision highp float;varying vec2 vQ;varying vec4 vC;varying float vB;void main(){if(vB>.5){float k=sin(3.14159*pow(clamp(vQ.y*.5+.5,0.,1.),.75));if(abs(vQ.x)>k)discard;gl_FragColor=vec4(vC.rgb*(.80+.35*smoothstep(.0,.25,abs(vQ.x))),vC.a);return;}float r=length(vQ),a=atan(vQ.y,vQ.x),f=max(smoothstep(.34,.12,r),smoothstep(1.,.2,r)*pow(abs(cos(a*3.5)),6.)*.75);if(f<.02)discard;gl_FragColor=vec4(vC.rgb,f*vC.a);}'
Effect.ShadersStore.saeuleVertexShader=RAHMEN+`attribute vec3 position;varying vec3 vQ;varying float vNah;
void main(){float h=position.y*${HOCH}.,b=(5.+h*.035)*(1.+.8*exp(-h*.05));vec3 m=uA*(uZ.y-.5+h),f=normalize(m-eye),q=normalize(cross(f,uA));vec3 p=m+q*position.x*b;vQ=vec3(position.x,h,b);vNah=smoothstep(9.,34.,length(cross(eye,uA)));gl_Position=viewProjection*vec4(p,1.);}`
Effect.ShadersStore.saeuleFragmentShader=RAHMEN+`varying vec3 vQ;varying float vNah;${NOISE}
void main(){float x=vQ.x,h=vQ.y,z=sqrt(max(1.-x*x,0.)),dreh=asin(clamp(x,-1.,1.))+h*.012;vec3 p=vec3(sin(dreh)*2.2,h*.05-uZ.x*.22,cos(dreh)*2.2);float n=fbm3(p*vec3(1.,.6,1.))*.6+fbm3(p*vec3(2.7,1.5,2.7)+7.)*.4;
  float a=z*z*smoothstep(.30,.72,n)*smoothstep(${HOCH}.,${HOCH*.35}.,h)*smoothstep(0.,14.,h)*vNah*${EINS?'.42':'(.38+.27*uZ.w)'};vec3 c=${EINS?'mix(vec3(.62,.27,.13),vec3(.86,.55,.33),n)':'mix(vec3(.80,.86,.92),vec3(1.,.98,.94),n)'}*(uZ.w+uZ.z*vec3(.16,.19,.27));gl_FragColor=vec4(c,a);}`
export class Aufwind{
  constructor(w){this.w=w;const s=w.scene,A=this.A=new Vector3(...anker(ID)),X=Vector3.Cross(new Vector3(0,1,0),A).normalize(),Y=Vector3.Cross(A,X),netz=(name,P,I,same)=>{const m=new Mesh(name,s),d=new VertexData();d.positions=P;d.indices=I;d.applyToMesh(m);if(same)m.setVerticesBuffer(new VertexBuffer(s.getEngine(),new Float32Array(same),'same',{updatable:false,stride:4,offset:0,size:4}));m.alwaysSelectAsActiveMesh=true;m.isPickable=false
      const q=new ShaderMaterial(name,s,name,{attributes:['position','same'],uniforms:['viewProjection','eye','uA','uX','uY','uZ'],needAlphaBlending:true});q.backFaceCulling=false;q.disableDepthWrite=true;q.alphaMode=Constants.ALPHA_COMBINE;q.alpha=.999;q.setVector3('uA',A);q.setVector3('uX',X);q.setVector3('uY',Y);m.material=q;return m}
    const P=[],I=[],S=[];for(let i=0;i<ZAHL;i++){const a=[1,2,3,4].map(j=>hash(i,j,77));for(const[x,y]of[[-1,-1],[1,-1],[1,1],[-1,1]]){P.push(x,y,0);S.push(...a)}I.push(i*4,i*4+1,i*4+2,i*4,i*4+2,i*4+3)}
    const Q=[],J=[];for(let i=0;i<=40;i++){const y=(i/40)**2;Q.push(-1,y,0,1,y,0);if(i)J.push(i*2-2,i*2-1,i*2+1,i*2-2,i*2+1,i*2)}
    this.netze=[netz('samen',P,I,S),netz('saeule',Q,J)];this.netze[0].alphaIndex=1200;this.netze[1].alphaIndex=1100;this.boden=w.erde.R+w.erde.height(A)}
  update(t){const c=this.w.scene.activeCamera.globalPosition,h=this.w.him,weit=Vector3.Dot(c.normalizeToNew(),this.A),an=weit>.55&&!this.w.tief,z={x:t%7200,y:this.boden,z:h.nacht??0,w:.06+.94*Math.min(1,(h.staerke??5)/5)}
    for(const[i,m]of this.netze.entries()){m.setEnabled(an&&(i||Vector3.Distance(c,this.A.scale(this.boden))<560));m.material.setVector3('eye',c);m.material.setVector4('uZ',z)}}
}
