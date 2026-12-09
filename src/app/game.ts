import {openScene,type Renderer} from '../rendering/engine'
import {landscape} from '../rendering/landscape'
import {Controller} from '../player/controller'
import {TickClock} from '../core/clock'
export async function game(){
  const panel=document.querySelector<HTMLElement>('#panel')!,hud=document.querySelector<HTMLElement>('#hud')!
  const param=new URLSearchParams(location.search).get('renderer')
  const mode:Renderer=param==='webgl2'||param==='webgpu'?param:'auto'
  const {engine,scene,content,canvas,backend}=await openScene(document.querySelector('canvas')!,mode,landscape)
  const player=new Controller(content.camera,content.decor,()=>false),clock=new TickClock()
  let playing=false,screen='start',message='',last=performance.now(),hudTime=0
  function menu(id:string,title:string,body:string){
    playing=false;player.reset();clock.reset();screen=id
    if(document.pointerLockElement)document.exitPointerLock()
    hud.hidden=true;panel.hidden=false
    panel.innerHTML='<section><h1>'+title+'</h1>'+body+'<p class="feedback" role="status"></p></section>'
    panel.querySelector<HTMLElement>('button:not(:disabled)')?.focus()
  }
  function feedback(value:string){message=value;const out=panel.querySelector('.feedback');if(out)out.textContent=value}
  function start(){menu('start','Iron Frontier','<p>Fabriksimulator · Version 0.1</p><button data-act="play">Neues Spiel</button>')}
  function pause(){menu('pause','Pause','<button data-act="play">Fortsetzen</button><button data-act="spawn">Zur Startzone</button><button data-act="home">Hauptmenü</button>')}
  async function play(){
    try{await canvas.requestPointerLock();if(document.pointerLockElement!==canvas)throw Error()
      panel.hidden=true;hud.hidden=false;playing=true;screen='world';last=performance.now();canvas.focus()
    }catch{feedback('Maussteuerung nicht freigegeben. Zum Spielen muss der Browser die Maus im Spielfeld erfassen dürfen.')}
  }
  panel.onclick=e=>{const action=(e.target as HTMLElement).closest<HTMLButtonElement>('button')?.dataset.act
    if(action==='play')void play()
    if(action==='spawn'){player.restore();void play()}
    if(action==='home')start()
  }
  document.addEventListener('pointerlockchange',()=>{if(playing&&document.pointerLockElement!==canvas)pause()})
  window.addEventListener('blur',()=>{if(playing)pause()})
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing)pause()})
  window.addEventListener('keydown',e=>{
    if(!playing){if(e.code==='Escape'&&screen!=='start')pause();return}
    if(e.code==='Tab'||e.code==='Space')e.preventDefault()
    if(e.code==='Escape'){pause();return}
    player.keys.add(e.code);if(e.code==='Space'&&!e.repeat)player.jump()
  })
  window.addEventListener('keyup',e=>player.keys.delete(e.code))
  document.addEventListener('mousemove',e=>{if(playing)player.look(e.movementX,e.movementY)})
  canvas.oncontextmenu=e=>e.preventDefault()
  engine.onContextLostObservable.add(()=>{pause();feedback('Grafikkontext verloren. Bitte Spielstand sichern und neu laden.')})
  window.addEventListener('resize',()=>engine.resize())
  engine.runRenderLoop(()=>{
    const now=performance.now(),dt=now-last;last=now
    if(playing){player.move(dt);clock.advance(dt,()=>{});hudTime+=dt
      if(hudTime>=125){hudTime=0;hud.innerHTML='<div class="reticle">+</div><aside>Iron Frontier · '+backend+' · '+Math.round(engine.getFps())+' FPS</aside><footer>'+message+'　 WASD bewegen · Leertaste springen · Esc Pause</footer>'}
    }
    scene.render()
  })
  start()
}
