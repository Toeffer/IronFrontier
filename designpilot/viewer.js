import {Engine,Scene,Vector3,Color3,Color4,UniversalCamera,DirectionalLight,HemisphericLight,
        ShadowGenerator,HDRCubeTexture,ImportMeshAsync,ImageProcessingConfiguration,
        DefaultRenderingPipeline,PointLight} from '@babylonjs/core'
import '@babylonjs/loaders/glTF'

async function start(){
  const cfg=await (await fetch('/views.json')).json()
  const canvas=document.querySelector('canvas')
  canvas.width=cfg.width; canvas.height=cfg.height
  const engine=new Engine(canvas,true,{powerPreference:'high-performance',adaptToDeviceRatio:false,preserveDrawingBuffer:true})
  const scene=new Scene(engine)
  scene.useRightHandedSystem=true
  const cam=new UniversalCamera('Kamera',new Vector3(0,2,12),scene)
  cam.minZ=.4;cam.maxZ=230
  const setView=v=>{
    cam.position.copyFromFloats(...v.eye)
    cam.setTarget(new Vector3(...v.target))
    cam.fov=v.vfov*Math.PI/180
    cam.getViewMatrix(true)
  }
  setView(cfg.views[0])
  const dir=new Vector3(...cfg.sun).normalize()
  const sun=new DirectionalLight('Sonne',dir.scale(-1),scene)
  sun.position=dir.scale(44).add(new Vector3(3,0,-2))
  sun.diffuse=new Color3(1,.875,.69)
  sun.intensity=5.4
  sun.shadowFrustumSize=39
  sun.shadowMinZ=2
  sun.shadowMaxZ=87
  const hemi=new HemisphericLight('Himmel',new Vector3(0,1,.32),scene)
  hemi.diffuse=new Color3(.64,.79,1); hemi.groundColor=new Color3(.31,.28,.21)
  hemi.intensity=.58
  const fire=new PointLight('Schmelzbad',new Vector3(...(cfg.fire??[8,1.97,1.44])),scene)
  fire.diffuse=new Color3(1,.24,.045)
  fire.range=2.2; fire.intensity=5.4
  const shadows=new ShadowGenerator(2048,sun)
  shadows.usePercentageCloserFiltering=true
  shadows.filteringQuality=ShadowGenerator.QUALITY_HIGH
  shadows.bias=.00028
  shadows.normalBias=.018
  scene.fogMode=Scene.FOGMODE_EXP2
  scene.fogColor=new Color3(.71,.804,.93)
  scene.fogDensity=.0095
  scene.clearColor=new Color4(.50,.73,.92,1)
  const ip=scene.imageProcessingConfiguration
  ip.toneMappingEnabled=true
  ip.toneMappingType=ImageProcessingConfiguration.TONEMAPPING_ACES
  ip.exposure=1.15
  const sky=new HDRCubeTexture('/sky.hdr',scene,128,false,true,false,false)
  scene.environmentTexture=sky
  scene.environmentIntensity=.39
  const {meshes}=await ImportMeshAsync('/valley.glb',scene)
  for(const m of meshes) {
    if(!m.getTotalVertices())continue
    if(m.name==='Atmosphere'){m.applyFog=false; continue}
    m.receiveShadows=true
    if(!['Highlands','Silt','Stream','Ripple','Seams','Pavers','Erdreich','Ufer','Wasser','Schaum'].includes(m.name))shadows.addShadowCaster(m,false)
  }
  // Light passes through leaves, and the ripples drift with the current.
  const leaves=scene.getMaterialByName('Laub'), water=scene.getMaterialByName('Wasser')
  if(leaves){
    leaves.subSurface.isTranslucencyEnabled=true
    leaves.subSurface.translucencyIntensity=.55
    leaves.subSurface.tintColor=new Color3(.62,.85,.18)
  }
  if(water)scene.onBeforeRenderObservable.add(()=>{water.bumpTexture.uOffset=-(performance.now()/1000*.05)%1})
  const pipe=new DefaultRenderingPipeline('View',true,scene,[cam])
  pipe.samples=4
  pipe.fxaaEnabled=true
  pipe.bloomThreshold=.74
  pipe.bloomWeight=.32
  pipe.bloomKernel=42
  pipe.bloomEnabled=true
  await scene.whenReadyAsync()
  const listeners=new Set()
  const gl=canvas.getContext('webgl2')
  const syncPixel=new Uint8Array(4)
  // Drain outstanding render work at sample boundaries, not at every submit.
  const drain=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,syncPixel)

  engine.runRenderLoop(()=>{
    scene.render()
    const t=performance.now()
    for(const callback of listeners)callback(t)
  })
  const info={version:Engine.Version,backend:'WebGL '+engine.webGLVersion,adapter:engine.getGlInfo().renderer,
    width:engine.getRenderWidth(),height:engine.getRenderHeight(),warmup_frames:45,sample_count:90,
    meshes:meshes.filter(m=>m.getTotalVertices()>0).length}
  const sample=id=>new Promise((resolve,reject)=>{
    setView(cfg.views.find(v=>v.id===id))
    let frames=0,last,begin

    const sorted=[]
    const watchdog=setTimeout(()=>reject(new Error('Rendering timeout')),60000)
    function tick(t){
      frames++
      if(frames===info.warmup_frames) {drain(); begin=t=performance.now()}
      if(frames>info.warmup_frames) {
        sorted.push(t-last)
      }
      last=t
      if(sorted.length===info.sample_count) {
        clearTimeout(watchdog)
        listeners.delete(tick)
        sorted.sort((a,b)=>a-b)
        const percentile=p=>+sorted[Math.ceil(p*sorted.length)-1].toFixed(3)
        drain()
        const period=(performance.now()-begin)/sorted.length
        resolve({id,median_frame_ms:percentile(.5),p95_frame_ms:percentile(.95),samples:sorted.length,
          mean_drained_ms:+period.toFixed(3)})
      }
    }
    listeners.add(tick)
  })
  window.addEventListener('keydown',e=>{const v=cfg.views[Number(e.key)-1]; if(v)setView(v)})
  window.pilot={info,sample}
}
start().catch(e=>{window.pilotError=String(e);console.error(e)})
