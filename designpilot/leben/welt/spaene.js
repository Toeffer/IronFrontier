// Chips that fly where a tool bites: they glow, cool, and at last bend away along the field to both poles, as everything of iron does here.
import {Vector3,Effect} from '@babylonjs/core'
import {hash,MAG} from './kugel.js'
import {NOISE,ANLASS} from './shader.js'
import {netz,mat,ecken} from './teilchen.js'

Effect.ShadersStore.spaeneVertexShader=`precision highp float;uniform mat4 viewProjection;uniform vec3 eye,uOrt,uAus,uFeld;uniform vec4 uTat;uniform float uZeit;attribute vec3 position;attribute vec4 saat;attribute vec2 uv;varying vec3 vS;varying vec2 vU;${NOISE}
void main(){float einmal=step(0.,uTat.y),q=uZeit*(1.0+.8*saat.x)+saat.y*7.,n=floor(q)*(1.-einmal),T=.95,tau=mix(fract(q)*T,uTat.y*(.75+.5*saat.x),einmal),da=mix(step(saat.z,uTat.x),step(tau,T),einmal);
  vec3 r=vec3(h21(vec2(n+saat.x*91.,saat.w*57.)),h21(vec2(n+saat.y*83.,saat.x*41.)),h21(vec2(n+saat.z*77.,saat.y*67.)))*2.-1.,U=normalize(uOrt),M=uFeld-U*dot(uFeld,U),d=normalize(uAus*.75+U*.35+r*.95);
  float v=1.5+4.4*h21(vec2(n+saat.w*31.,saat.z*29.)),k=smoothstep(.12,.75,tau);vec3 p=uOrt+d*v*tau*(1.-.35*tau)-U*2.7*tau*tau*(1.-.6*k)+M*sign(saat.w-.5)*2.1*k*tau*tau,g=normalize(d*v-U*5.4*tau+M*sign(saat.w-.5)*4.*k*tau);
  vec3 z=normalize(p-eye),x=normalize(cross(z,g));vec2 e=uv*2.-1.;p+=(g*e.y*(.006+.024*saat.x*saat.x)+x*e.x*.0011)*(.45+saat.z)*smoothstep(T,.7*T,tau)*da;vS=vec3(tau,saat.x,smoothstep(.0,.03,tau));vU=e;gl_Position=viewProjection*vec4(p,1.);if(da<.5)gl_Position=vec4(2.,2.,2.,1.);}`
Effect.ShadersStore.spaeneFragmentShader=`precision highp float;uniform vec3 uHell;varying vec3 vS;varying vec2 vU;void main(){float r=abs(vU.x)+vU.y*vU.y;if(r>1.)discard;float h=exp(-vS.x*(3.+4.*vS.y)),l=.5+.5*vU.y;gl_FragColor=vec4(mix(vec3(.30,.20,.30)*uHell*(.5+vS.y),mix(vec3(2.4,.42,.05),vec3(9.,5.4,2.0),l*l*h),smoothstep(.02,.35,h)),smoothstep(1.,.35,r)*mix(.30,1.,l));}`

// Where the bit works, the iron runs through the colours of its heat, ring by ring, and a hole opens in the middle.  A blow chips a star of bright faces out of the skin
Effect.ShadersStore.brandVertexShader=`precision highp float;uniform mat4 viewProjection;uniform vec3 uOrt,uAus;attribute vec3 position;attribute vec2 uv;uniform vec3 eye;varying vec2 vU,vH;varying vec3 vV;void main(){vU=uv*2.-1.;vec3 z=normalize(uAus),x=normalize(cross(z,vec3(.31,.80,.52))),y=cross(z,x),p=uOrt+z*.045+(x*vU.x+y*vU.y)*.24,v=p-eye,U=normalize(uOrt);vV=vec3(dot(v,x),dot(v,y),dot(v,z));vH=vec2(dot(U,x),dot(U,y));gl_Position=viewProjection*vec4(p,1.);}`
Effect.ShadersStore.brandFragmentShader=`precision highp float;uniform vec3 uHell;uniform vec4 uTat;varying vec2 vU,vH;varying vec3 vV;${NOISE}${ANLASS}
void main(){float w=atan(vU.y,vU.x),r=length(vU)*(1.+.10*sin(w*3.+1.)+.05*sin(w*7.)),k=uTat.y,R=.25+.75*k,q=r/R,b=(w+3.1416)*1.75,h=h21(vec2(floor(b),5.)),rs=length(vU),R2=uTat.z*(.42+.55*h)*(1.-.30*abs(fract(b)-.5)),st=step(rs,R2);if(q>1.&&st<.5)discard;float a=.20*k,loch=smoothstep(a+.015,a,r)*step(.03,k),glut=uTat.x*smoothstep(a+.16,a,r)*(1.-.75*loch);
  vec3 tiefe=vec3(0.);if(loch>.01){vec3 v=normalize(vV);vec2 d=v.xy,o=vU*min(1.,a*.98/max(rs,1e-3));float A=max(dot(d,d),1e-5),B=dot(o,d),s=(-B+sqrt(max(B*B-A*(dot(o,o)-a*a),0.)))/A,t=s*max(-v.z,.05),T=.25+1.5*k,bo=step(T,t);vec2 wand=(o+d*s)/a;t=min(t,T);   // one looks into it: the bit has cut a thread into the wall, and what lies deep is dark, or glows
    float g=.5+.5*sin(atan(wand.y,wand.x)+t*42.),li=.35+.65*clamp(.5-.8*dot(wand,vH),0.,1.);tiefe=mix(mix(vec3(.30,.28,.33),anlass(.55),.45)*(.35+.9*g*g)*li,vec3(.05,.04,.06),bo)*uHell*exp(-t*2.1)+vec3(4.2,.85,.10)*uTat.x*exp(-(T-t)*2.6)*(.35+.65*g);}
  float grat=smoothstep(a+.10,a+.035,r)*(1.-loch)*smoothstep(.02,.2,k);vec2 aus=vU/max(rs,1e-3);   // the burr it has pushed up around the hole
  vec3 c=mix(anlass(clamp(1.05-1.05*q,0.,1.))*uHell*.75,tiefe,loch)+vec3(3.6,.75,.09)*glut*glut*(1.-loch);c=mix(c,(vec3(.34,.32,.37)*(.25+1.3*max(0.,dot(aus,vH)*.8+.35))*(.7+.6*vn(vec2(w*7.,r*40.))))*uHell+vec3(3.2,.6,.07)*glut*.6,grat*.9);gl_FragColor=vec4(c,max(max(max(loch,grat),glut),smoothstep(1.,.72,q)*.80)*smoothstep(0.,.08,k)*step(q,1.));
  if(st>.5){float tief=rs/R2,h2=h21(vec2(floor(b),floor(tief*2.+h)+9.)),kante=max(smoothstep(.06,.0,min(fract(b),1.-fract(b))*rs*3.),smoothstep(.90,1.,tief));vec3 f=mix(vec3(.10,.10,.13),vec3(.86,.84,.90),h2*h2)*(.55+.6*h)*uHell*(1.-.75*kante)+vec3(3.2,.7,.09)*uTat.w*pow(1.-tief,3.);gl_FragColor=mix(vec4(f,.96),gl_FragColor,gl_FragColor.a*step(.01,k));}}`
export class Spaene{
  constructor(w){this.w=w;const P=[],S=[],U=[],I=[];for(let i=0;i<360;i++){for(const e of ecken){P.push(0,0,0);S.push(hash(i,1),hash(i,2),hash(i,3),hash(i,4));U.push(...e)}const o=i*4;I.push(o,o+1,o+2,o,o+2,o+3)}
    this.m=netz(w.scene,'Spaene',P,I,{saat:[S,4],uv:[U,2]});this.m.alphaIndex=60;this.mat=this.m.material=mat(w.scene,'spaene',['position','saat','uv'],['uOrt','uAus','uFeld','uTat']);this.m.setEnabled(false);this.tat={x:0,y:-1,z:0,w:0}
    this.b=netz(w.scene,'Brand',[0,0,0,0,0,0,0,0,0,0,0,0],[0,1,2,0,2,3],{uv:[ecken.flat(),2]});this.b.alphaIndex=59;this.bm=this.b.material=mat(w.scene,'brand',['position','uv'],['uOrt','uAus','uTat']);this.b.setEnabled(false);this.fleck=null}
  // the spot stays until another one is drilled
  brand(dt,kraft,ort,aus,hieb){let f=this.fleck;if(hieb!=null&&hieb!==this.hieb){this.hieb=hieb;if(!f||Vector3.Distance(f.ort,ort)>.14)f=this.fleck={ort:ort.clone(),aus:aus.clone(),k:0,h:0,z:.45};f.z=Math.min(1,f.z+.13);f.w=1}if(kraft>.3){if(!f||Vector3.Distance(f.ort,ort)>.14)f=this.fleck={ort:ort.clone(),aus:aus.clone(),k:0,h:0,z:0,w:0};f.k=Math.min(1,f.k+dt*kraft*.42)}
    this.b.setEnabled(!!f);if(!f)return;f.w*=Math.exp(-dt*3.5);f.h+=((kraft>.3?1:0)-f.h)*Math.min(1,dt*1.6);const m=this.bm;this.w.teil.alle?.(m);m.setVector3('uOrt',f.ort);m.setVector3('uAus',f.aus);m.setVector4('uTat',{x:f.h,y:f.k,z:f.z,w:f.w})}
  // Where the look meets something solid within reach: the ball of the walk feels its way along the line
  ziel(auge,dir,weit){const w=this.w,E=w.erde,p=new Vector3();w.fest.umgebung(auge);for(let s=.35,i=0;i<24&&s<weit;i++){auge.addToRef(dir.scale(s),p);const q=w.fest.stoss(p,.5),h=p.length()-E.R-E.height(p.normalizeToNew()),d=Math.min(q?.5-q.tiefe:.5,h*.8);if(d<.012)return s;s+=Math.max(d,.01)}return null}
  update(t,kraft,seit,ort,aus){const T=this.tat;T.x=kraft;T.y=seit;const an=kraft>.02||seit>=0&&seit<1.2;this.m.setEnabled(an);if(!an)return;const m=this.mat;this.w.teil.alle?.(m);m.setFloat('uZeit',t);m.setVector3('uOrt',ort);m.setVector3('uAus',aus);m.setVector3('uFeld',MAG);m.setVector4('uTat',T)}
}
