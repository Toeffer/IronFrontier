// Shade where things touch: under every plant, stone and foot, in folds and corners.  Read from the depth of the finished picture, so it costs no second drawing of the world.
import {Vector3,PostProcess,Effect,BaseTexture,Constants} from '@babylonjs/core'
import {ID} from './system.js'

Effect.ShadersStore.kontaktFragmentShader=`precision highp float;varying vec2 vUV;uniform sampler2D textureSampler;uniform highp sampler2D tTiefe;uniform highp sampler2D tHand;uniform vec4 uBild,uLinse,uStrahl;uniform float uHand;
float weit(vec2 q){float d=textureLod(tTiefe,q,0.).r*2.-1.;return 2.*uLinse.x*uLinse.y/(uLinse.y+uLinse.x-d*(uLinse.y-uLinse.x));}
vec3 ort(vec2 q){float z=weit(q);return vec3((q*2.-1.)*uBild.zw*z,z);}
void main(){vec4 c=textureLod(textureSampler,vUV,0.);gl_FragColor=c;vec3 P=ort(vUV);float dunst=exp(-pow(P.z*uLinse.z,2.))*smoothstep(420.,260.,P.z);gl_FragColor.a=1.;if(dunst<.02||uLinse.w<=0.||uHand>.5&&textureLod(tHand,vUV,0.).r<1.)return;
  vec2 e=uBild.xy;vec3 r=ort(vUV+vec2(e.x,0.))-P,l=P-ort(vUV-vec2(e.x,0.)),o=ort(vUV+vec2(0.,e.y))-P,u=P-ort(vUV-vec2(0.,e.y));vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(o.z)<abs(u.z)?o:u));if(n.z>0.)n=-n;
  float R=.42+.030*P.z,px=min(R/(P.z*uBild.w)*.5,.085),w=6.2832*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))),j=fract(52.9829*fract(dot(gl_FragCoord.yx,vec2(.00584,.06711)))),s=0.;
  for(int i=0;i<14;i++){float f=(float(i)+j)/14.,a=w+float(i)*2.39996;vec3 v=ort(vUV+vec2(cos(a)*uBild.w/uBild.z,sin(a))*px*sqrt(f)*f)-P;float d=dot(v,v),k=max(0.,1.-d/(R*R));s+=k*k*max(dot(v,n)-.004*P.z-.004,0.)/(sqrt(d)+.03);}
  float ao=clamp(1.-uLinse.w*s/14.*2.6,.16,1.),nl=dot(n,uStrahl.xyz),sch=0.;
  // the sun, felt along its ray for half a metre: every tuft and pebble throws its small shadow, which no shadow map could hold
  if(uStrahl.w>.01&&nl>.02&&P.z<60.){float len=.42+.028*P.z;for(int i=0;i<12;i++){float f=(float(i)+j)/12.;vec3 q=P+n*(${ID===2?'.014+.003':'.004+.0015'}*P.z)+uStrahl.xyz*len*f;vec2 k=q.xy/(q.z*uBild.zw)*.5+.5;if(q.z<.1||k.x<0.||k.y<0.||k.x>1.||k.y>1.)break;float t=q.z-weit(k);if(t>${ID===2?'.022+.004':'.004+.0018'}*P.z&&t<.06+.30*len)sch=max(sch,(1.-.75*f*f)${ID===2?'*smoothstep(.022+.004*P.z,.07+.010*P.z,t)':''});}
    ao*=1.-uStrahl.w*uLinse.w*sch${ID===2?'*mix(.18,1.,smoothstep(.05,.22,max(c.r,max(c.g,c.b))))':''}*smoothstep(${ID===2?'.12,.36':'.02,.16'},nl)*smoothstep(60.,34.,P.z);}gl_FragColor.a=mix(1.,ao,dunst*smoothstep(2.4,.7,max(c.r,max(c.g,c.b))));}`
// The first pass is grainy; the second one takes the mean of the neighbours that lie equally deep, and only then darkens the picture.
Effect.ShadersStore.kontaktglattFragmentShader=`precision highp float;varying vec2 vUV;uniform sampler2D textureSampler;uniform highp sampler2D tTiefe;uniform vec4 uBild,uLinse;
float weit(vec2 q){float d=textureLod(tTiefe,q,0.).r*2.-1.;return 2.*uLinse.x*uLinse.y/(uLinse.y+uLinse.x-d*(uLinse.y-uLinse.x));}
void main(){vec4 c=textureLod(textureSampler,vUV,0.);float z=weit(vUV),dz=abs(z)*.012+2.*min(abs(weit(vUV+vec2(uBild.x,0.))-z),abs(weit(vUV+vec2(0.,uBild.y))-z)),s=c.a,g=1.;
  if(uLinse.w>0.)for(int i=0;i<9;i++){if(i==4)continue;vec2 q=vUV+vec2(float(i%3)-1.,float(i/3)-1.)*uBild.xy;float w=max(0.,1.-abs(weit(q)-z)/(dz*2.));s+=w*textureLod(textureSampler,q,0.).a;g+=w;}
  float ao=s/g;gl_FragColor=vec4(c.rgb*mix(vec3(ao),pow(vec3(ao),vec3(1.05,1.15,.92)),.6),1.);}`

export class Kontakt{
  constructor(cam,engine,sonne){                               // depth grows away from the eye, the scene counts it the other way
    this.cam=cam;this.e=engine;this.staerke=1;this.wurf=0;this.bilder=[];const s=cam.getScene(),achse=[[1,0,0],[0,1,0],[0,0,-1]].map(a=>new Vector3(...a)),r=new Vector3();const gl=this.gl=engine._gl
    const neu=art=>new PostProcess(art,art,{uniforms:['uBild','uLinse','uStrahl','uHand'],samplers:['tTiefe','tHand'],size:1,camera:null,samplingMode:Constants.TEXTURE_BILINEAR_SAMPLINGMODE,engine,textureType:Constants.TEXTURETYPE_HALF_FLOAT}),p=this.p=neu('kontakt'),q=neu('kontaktglatt')
    p.samples=2;const setze=f=>{const h=Math.tan(cam.fov/2),w=p.width,b=p.height;f.setTexture('tTiefe',this.bilder[0].t);f.setFloat4('uBild',1/w,1/b,h*w/b,h);f.setFloat4('uLinse',cam.minZ,cam.maxZ,cam.getScene().fogDensity,this.staerke)}
    // the hands are drawn last and wipe the depth of the world before: so it is saved just before that, and theirs afterwards, to leave them out
    s.onBeforeRenderingGroupObservable.add(i=>{if(i.renderingGroupId===1&&i.camera===cam&&i.renderingManager===s.renderingManager&&p.inputTexture){this.hole(0);this.hand=true}})
    p.onApply=f=>{this.hole(this.hand?1:0);setze(f);f.setTexture('tHand',this.bilder[this.hand?1:0].t);f.setFloat('uHand',this.hand?1:0);this.hand=false;const l=sonne.direction,v=achse.map(a=>{cam.getDirectionToRef(a,r);return-Vector3.Dot(r,l)});f.setFloat4('uStrahl',...v,this.wurf)};q.onApply=setze;cam.attachPostProcess(p,0);cam.attachPostProcess(q,1)
  }
  // The depth lies in the many-sampled buffer of the picture; one copy makes it readable.
  hole(k){
    const B=this.bilder[k]??={}
    const gl=this.gl,ziel=this.p.inputTexture,von=ziel._MSAAFramebuffer,w=ziel.width,h=ziel.height,vorher=gl.getParameter(gl.FRAMEBUFFER_BINDING)
    if(B.w!==w||B.h!==h){
      gl.bindFramebuffer(gl.FRAMEBUFFER,von);const art=gl.getFramebufferAttachmentParameter(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.FRAMEBUFFER_ATTACHMENT_OBJECT_NAME);gl.bindRenderbuffer(gl.RENDERBUFFER,art);const format=gl.getRenderbufferParameter(gl.RENDERBUFFER,gl.RENDERBUFFER_INTERNAL_FORMAT);gl.bindRenderbuffer(gl.RENDERBUFFER,null)
      B.t?.dispose();const t=gl.createTexture(),b=B.t=new BaseTexture(this.e,this.e.wrapWebGLTexture(t,false,Constants.TEXTURE_NEAREST_SAMPLINGMODE,w,h));B.fb??=gl.createFramebuffer()
      this.e._bindTextureDirectly(gl.TEXTURE_2D,b.getInternalTexture(),true);const S=format===gl.DEPTH24_STENCIL8||format===gl.DEPTH32F_STENCIL8;gl.texStorage2D(gl.TEXTURE_2D,1,format,w,h);for(const k of[gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);for(const k of[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);this.e._bindTextureDirectly(gl.TEXTURE_2D,null)
      gl.bindFramebuffer(gl.FRAMEBUFFER,B.fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,S?gl.DEPTH_STENCIL_ATTACHMENT:gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,t,0);B.w=w;B.h=h}
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,von);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,B.fb);gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.DEPTH_BUFFER_BIT,gl.NEAREST);gl.bindFramebuffer(gl.FRAMEBUFFER,vorher)
  }
}
