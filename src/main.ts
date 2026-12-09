import {openScene} from './rendering/engine'
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera'
import {Vector3} from '@babylonjs/core/Maths/math.vector'
import './ui/style.css'
const panel = document.querySelector<HTMLElement>('#panel')!
openScene(document.querySelector('canvas')!,new URLSearchParams(location.search).get('renderer')==='webgl2'?'webgl2':'auto',scene=>new FreeCamera('view',new Vector3(0,2,0),scene)).then(({engine,scene,backend})=>{
  panel.innerHTML='<section><h1>Iron Frontier</h1><p>'+backend+' bereit</p><button>Spielen</button></section>'
  panel.querySelector('button')!.onclick=()=>panel.hidden=true
  engine.runRenderLoop(()=>scene.render())
  window.addEventListener('resize',()=>engine.resize())
}).catch(error=>panel.textContent=String(error))
