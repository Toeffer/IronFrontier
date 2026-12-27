// The graphics card reads a depth picture slowly in the same frame in which it was drawn (measured on an RTX 5060 in a forest: 9.6 instead of 3.5 ms for the world).
// So the shadow map is copied once, 0.6 ms, and everything reads the copy.  Reaches into Babylon's texture object: check it when Babylon is updated.
export function schattenkopie(scene,engine,schatten){
  const karte=schatten.getShadowMap(),D=karte.depthStencilTexture??karte.renderTarget?._depthStencilTexture,gl=engine._gl,H=D?._hardwareTexture
  if(!H?.underlyingResource||!gl.blitFramebuffer||!D.is2DArray)return false                       // without it everything works as before, only slower
  const A=gl.TEXTURE_2D_ARRAY,echt=H.underlyingResource,n=D.width,lagen=D.depth,kopie=gl.createTexture(),[von,nach]=[gl.createFramebuffer(),gl.createFramebuffer()]
  const stumm=()=>{while(gl.getError()!==gl.NO_ERROR);}
  const lage=l=>{gl.framebufferTextureLayer(gl.READ_FRAMEBUFFER,gl.DEPTH_ATTACHMENT,echt,0,l);gl.framebufferTextureLayer(gl.DRAW_FRAMEBUFFER,gl.DEPTH_ATTACHMENT,kopie,0,l);gl.blitFramebuffer(0,0,n,n,0,0,n,n,gl.DEPTH_BUFFER_BIT,gl.NEAREST)}
  const kopiere=()=>{const alt=gl.getParameter(gl.FRAMEBUFFER_BINDING);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,von);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,nach);for(let l=0;l<lagen;l++)lage(l);gl.bindFramebuffer(gl.FRAMEBUFFER,alt)}
  stumm();gl.bindTexture(A,echt);const art=[gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER,gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T,gl.TEXTURE_COMPARE_MODE,gl.TEXTURE_COMPARE_FUNC].map(p=>[p,gl.getTexParameter(A,p)])
  gl.bindTexture(A,kopie);gl.texStorage3D(A,1,gl.DEPTH_COMPONENT32F,n,n,lagen);for(const[p,v]of art)gl.texParameteri(A,p,v);kopiere();engine.wipeCaches(true)
  if(gl.getError()!==gl.NO_ERROR){gl.deleteTexture(kopie);gl.deleteFramebuffer(von);gl.deleteFramebuffer(nach);return false}
  let neu=false;karte.onBeforeRenderObservable.add(()=>{neu=true});scene.onBeforeRenderTargetsRenderObservable.add(()=>H.set(echt))
  scene.onAfterRenderTargetsRenderObservable.add(()=>{if(neu)kopiere();neu=false;H.set(kopie);engine._boundTexturesCache={}})
  scene.onDisposeObservable.addOnce(()=>{H.set(echt);gl.deleteTexture(kopie);gl.deleteFramebuffer(von);gl.deleteFramebuffer(nach)});return true
}
