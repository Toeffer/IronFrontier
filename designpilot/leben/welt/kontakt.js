// Shade where things touch: under every plant, stone and foot, in folds and corners.  Read from the depth of the finished picture, so it costs no second drawing of the world.
import {PostProcess,Effect,BaseTexture,Constants} from '@babylonjs/core'

Effect.ShadersStore.kontaktFragmentShader=`precision highp float;varying vec2 vUV;uniform sampler2D textureSampler;uniform highp sampler2D tTiefe;uniform vec4 uBild,uLinse;
float weit(vec2 q){float d=textureLod(tTiefe,q,0.).r*2.-1.;return 2.*uLinse.x*uLinse.y/(uLinse.y+uLinse.x-d*(uLinse.y-uLinse.x));}
vec3 ort(vec2 q){float z=weit(q);return vec3((q*2.-1.)*uBild.zw*z,z);}
void main(){vec4 c=textureLod(textureSampler,vUV,0.);gl_FragColor=c;vec3 P=ort(vUV);float dunst=exp(-pow(P.z*uLinse.z,2.))*smoothstep(420.,260.,P.z);if(dunst<.02||uLinse.w<=0.)return;
  vec2 e=uBild.xy;vec3 r=ort(vUV+vec2(e.x,0.))-P,l=P-ort(vUV-vec2(e.x,0.)),o=ort(vUV+vec2(0.,e.y))-P,u=P-ort(vUV-vec2(0.,e.y));vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(o.z)<abs(u.z)?o:u));if(n.z>0.)n=-n;
  float R=.42+.030*P.z,px=min(R/(P.z*uBild.w)*.5,.085),w=6.2832*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))),j=fract(52.9829*fract(dot(gl_FragCoord.yx,vec2(.00584,.06711)))),s=0.;
  for(int i=0;i<14;i++){float f=(float(i)+j)/14.,a=w+float(i)*2.39996;vec3 v=ort(vUV+vec2(cos(a)*uBild.w/uBild.z,sin(a))*px*sqrt(f)*f)-P;float d=dot(v,v),k=max(0.,1.-d/(R*R));s+=k*k*max(dot(v,n)-.004*P.z-.004,0.)/(sqrt(d)+.03);}
  float ao=clamp(1.-uLinse.w*s/14.*2.6,.16,1.);ao=mix(1.,ao,dunst*smoothstep(2.4,.7,max(c.r,max(c.g,c.b))));gl_FragColor.rgb=c.rgb*mix(vec3(ao),pow(vec3(ao),vec3(1.05,1.15,.92)),.6);}`

export class Kontakt{
  constructor(cam,engine){
    this.cam=cam;this.e=engine;this.staerke=1;const gl=this.gl=engine._gl
    const p=this.p=new PostProcess('Kontakt','kontakt',{uniforms:['uBild','uLinse'],samplers:['tTiefe'],size:1,camera:null,samplingMode:Constants.TEXTURE_BILINEAR_SAMPLINGMODE,engine,textureType:Constants.TEXTURETYPE_HALF_FLOAT})
    p.samples=2;p.onApply=f=>{this.hole();const h=Math.tan(cam.fov/2),w=p.width,b=p.height;f.setTexture('tTiefe',this.bild);f.setFloat4('uBild',1/w,1/b,h*w/b,h);f.setFloat4('uLinse',cam.minZ,cam.maxZ,cam.getScene().fogDensity,this.staerke)}
    cam.attachPostProcess(p,0)
  }
  // The depth lies in the many-sampled buffer of the picture; one copy makes it readable.
  hole(){
    const gl=this.gl,ziel=this.p.inputTexture,von=ziel._MSAAFramebuffer,w=ziel.width,h=ziel.height,vorher=gl.getParameter(gl.FRAMEBUFFER_BINDING)
    if(this.w!==w||this.h!==h){
      gl.bindFramebuffer(gl.FRAMEBUFFER,von);const art=gl.getFramebufferAttachmentParameter(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.FRAMEBUFFER_ATTACHMENT_OBJECT_NAME);gl.bindRenderbuffer(gl.RENDERBUFFER,art);const format=gl.getRenderbufferParameter(gl.RENDERBUFFER,gl.RENDERBUFFER_INTERNAL_FORMAT);gl.bindRenderbuffer(gl.RENDERBUFFER,null)
      this.bild?.dispose();const t=gl.createTexture(),b=this.bild=new BaseTexture(this.e,this.e.wrapWebGLTexture(t,false,Constants.TEXTURE_NEAREST_SAMPLINGMODE,w,h));this.fb??=gl.createFramebuffer()
      this.e._bindTextureDirectly(gl.TEXTURE_2D,b.getInternalTexture(),true);const S=format===gl.DEPTH24_STENCIL8||format===gl.DEPTH32F_STENCIL8;gl.texStorage2D(gl.TEXTURE_2D,1,format,w,h);for(const k of[gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);for(const k of[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);this.e._bindTextureDirectly(gl.TEXTURE_2D,null)
      gl.bindFramebuffer(gl.FRAMEBUFFER,this.fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,S?gl.DEPTH_STENCIL_ATTACHMENT:gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,t,0);this.w=w;this.h=h}
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,von);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,this.fb);gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.DEPTH_BUFFER_BIT,gl.NEAREST);gl.bindFramebuffer(gl.FRAMEBUFFER,vorher)
  }
}
