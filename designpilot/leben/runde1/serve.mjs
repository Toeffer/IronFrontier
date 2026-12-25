// Serves the living landscape on this computer only.  node serve.mjs            -> opens the browser
//                                                      node serve.mjs bilder [part of a name ...]   -> pictures of bilder.json
//                                                      node serve.mjs pruefen                       -> self-check of all scenes and the controls
//                                                      node serve.mjs clips [part of a name ...]    -> short films of clips.json
import {createRequire} from 'node:module'
import {createServer} from 'node:http'
import {readFile,mkdir,readdir} from 'node:fs/promises'
import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {join,normalize,extname,sep} from 'node:path'

const root=fileURLToPath(new URL('.',import.meta.url)),lab=join(root,'..','..','babylon'),need=createRequire(join(lab,'package.json'))
const {build}=createRequire(need.resolve('vite'))('esbuild')
const bundle=await build({stdin:{contents:await readFile(join(root,'viewer.js'),'utf8'),resolveDir:lab},platform:'browser',format:'iife',bundle:true,write:false,minify:true,logLevel:'error'})
const TYPES={'.html':'text/html;charset=utf-8','.js':'text/javascript','.json':'application/json','.glb':'model/gltf-binary','.jpg':'image/jpeg','.png':'image/png','.webm':'video/webm'}
const DIRS={modelle:join(root,'modelle'),texturen:join(root,'texturen'),quellen:join(root,'quellen'),szenen:join(root,'szenen'),spiel:join(root,'..','spiel')}
// Walks with the keys, turns with a faked mouse and switches landscape, mood and tools like a player.
async function controls(page){
  const cam=()=>page.evaluate(()=>{const c=window.leben.w.cam,p=c.position,f=c.getForwardRay().direction;return{p:[p.x,p.y,p.z],f:[f.x,f.y,f.z]}})
  const ok=(name,v)=>{console.log(v?'ok  ':'FALSCH',name);if(!v)process.exitCode=1}
  const hold=async k=>{const a=await cam();await page.keyboard.down(k);await page.waitForTimeout(500);await page.keyboard.up(k);const b=await cam();return{d:b.p.map((v,i)=>v-a.p[i]),f:a.f}}
  const w=await hold('w'),d=await hold('d')
  ok('W geht nach vorn',w.d[0]*w.f[0]+w.d[2]*w.f[2]>.3);ok('D geht nach rechts',d.d[0]*-d.f[2]+d.d[2]*d.f[0]>.3)
  const turn=async(x,y)=>{const a=await cam();await page.evaluate(([x,y])=>{Object.defineProperty(document,'pointerLockElement',{configurable:true,get:()=>document.querySelector('canvas')});dispatchEvent(new MouseEvent('mousemove',{movementX:x,movementY:y}))},[x,y]);await page.waitForTimeout(100);return[a.f,(await cam()).f]}
  const[r0,r1]=await turn(100,0);ok('Maus nach rechts dreht nach rechts',r1[0]*-r0[2]+r1[2]*r0[0]>.1);const[u0,u1]=await turn(0,100);ok('Maus nach unten blickt nach unten',u1[1]<u0[1]-.1)
  const is=(n,z)=>page.waitForFunction(([n,z])=>window.leben.w.ready&&window.leben.w.name===n&&window.leben.w.time===z,[n,z],{timeout:30000}).then(()=>true,()=>false)
  await page.keyboard.press('2');ok('Taste 2 öffnet den Wald',await is('wald','tag'));await page.keyboard.press('t');ok('Taste T wechselt auf Abend',await is('wald','abend'))
  await page.keyboard.press('h');ok('Taste H zeigt die Hände',await page.waitForFunction(()=>window.leben.w.hands,null,{timeout:10000}).then(()=>true,()=>false))
  await page.keyboard.press('p');const t=await page.evaluate(()=>window.leben.w.t);await page.waitForTimeout(300);ok('Taste P hält die Zeit an',t===await page.evaluate(()=>window.leben.w.t))
  // A Kullerling rolls away from the player.
  await page.keyboard.press('p');const roll=await page.evaluate(async()=>{const w=window.leben.w,a=w.actors.find(a=>a.ball&&a.s.mode==='weide'),[x,z]=a.now;w.cam.position.x=x+1.5;w.cam.position.z=z+1;const far=()=>Math.hypot(a.root.position.x-x,a.root.position.z-z);let ball=false;for(let i=0;i<300&&!(ball&&far()>1);i++){await new Promise(r=>setTimeout(r,100));ball||=a.ball.meshes.some(m=>m.isVisible)}return{ball,far:far()}})
  ok('Kullerling rollt vor dem Spieler weg',roll.ball&&roll.far>1)
}
// Feet must stand still while they carry weight: slip = speed of the lowest foot points compared with the walking speed.
async function feet(page){
  const r=await page.evaluate(async()=>{
    await window.leben.open('grasland','tag');const w=window.leben.w,out={};w.engine.stopRenderLoop()
    for(const[kind,clip]of[['moosruecken','Gehen'],['kullerling','Gehen'],['gratlaeufer','Gehen'],['uferstelzer','Gehen'],['figur_a','Gehen'],['figur_a','Laufen']]){
      const a=await w.add({kind,clip,x:4,z:7.6,heading:1.571,walk:true}),v=clip==='Laufen'?a.info.run:a.info.speed,feet=a.root.getChildTransformNodes(false).filter(n=>/_3$/.test(n.name)),d=1/120,slip=[]
      for(const f of feet){const p=[];for(let t=0;t<a.info.clips[clip]*2;t+=d){a.update(t);a.root.computeWorldMatrix(true);for(let n=f,c=[];n;n=n.parent)c.unshift(n)&&n===a.root&&c.forEach(q=>q.computeWorldMatrix(true));p.push(f.getAbsolutePosition().clone())}
        const lo=Math.min(...p.map(q=>q.y)),hi=Math.max(...p.map(q=>q.y));for(let i=1;i<p.length;i++)if(p[i].y<lo+.04*(hi-lo)&&p[i-1].y<lo+.04*(hi-lo))slip.push(Math.hypot(p[i].x-p[i-1].x,p[i].z-p[i-1].z)/d/v)}
      slip.sort((x,y)=>x-y);out[kind+' '+clip]=[feet.length,+slip[slip.length>>1]?.toFixed(2)]}
    return out})
  for(const[k,[n,s]]of Object.entries(r)){const ok=n&&s<.2;console.log(ok?'ok  ':'FALSCH','Füße',k,n,'Füße, Rutschen',s);if(!ok)process.exitCode=1}
}
// Two minutes of every scene: animals stay on the ground, out of the water, and never jump.
async function animals(page,n,z){
  const r=await page.evaluate(async([n,z])=>{
    await window.leben.open(n,z);const w=window.leben.w,out=[];w.engine.stopRenderLoop();w.scene.render()
    for(const a of w.actors){if(!a.s||a.list)continue
      let last=null
      for(let t=0;t<120;t+=.1){a.update(t);const p=a.root.position,on=a.ball?.meshes[0].isVisible?a.ball.root.position:p,h=w.height(on.x,on.z)
        if(![p.x,p.y,p.z].every(Number.isFinite)){out.push(a.kind+' ohne Ort');break}
        if(a.s.mode!=='flug'&&Math.abs(on.y-h)>.7){out.push(a.kind+' schwebt '+(on.y-h).toFixed(2)+' bei '+t.toFixed(1));break}
        if(a.s.mode!=='flug'&&a.kind!=='uferstelzer'&&h<w.level-.05){out.push(a.kind+' im Wasser bei '+t.toFixed(1));break}
        if(last&&Math.hypot(on.x-last[0],on.z-last[1])>.95){out.push(a.kind+' springt im Weg bei '+t.toFixed(1));break}
        last=[on.x,on.z]}}
    return{out,actors:w.actors.length,meshes:w.scene.meshes.length}},[n,z])
  console.log(r.out.length?'FALSCH':'ok  ',n,z,r.actors+' Tiere',r.out.join(', '));if(r.out.length)process.exitCode=1
}
const server=createServer(async(req,res)=>{
  const path=decodeURIComponent(new URL(req.url,'http://x').pathname),end=(c,t,b)=>{res.writeHead(c,{'Content-Type':t,'Cache-Control':'no-cache'});res.end(b)}
  try{
    if(path==='/')return end(200,TYPES['.html'],await readFile(join(root,'szene.html')))
    if(path==='/scene.js')return end(200,TYPES['.js'],bundle.outputFiles[0].contents)
    const[,dir,...rest]=path.split('/'),base=DIRS[dir],file=base&&normalize(join(base,...rest))
    if(!file||!file.startsWith(base+sep))return end(404,'text/plain','')
    end(200,TYPES[extname(file)]??'application/octet-stream',await readFile(file))
  }catch{end(404,'text/plain','')}
})
await new Promise((ok,no)=>server.once('error',no).listen(0,'127.0.0.1',ok))
const url=`http://127.0.0.1:${server.address().port}/`,[mode,...want]=process.argv.slice(2)
if(!mode){console.log(url,'\nFenster offen lassen, solange die Landschaft gebraucht wird. Beenden mit Strg+C.');spawn('cmd',['/c','start','',url],{stdio:'ignore'})}
else{
  const {chromium}=need('@playwright/test'),clips=mode==='clips',check=mode==='pruefen'
  const list=check?[]:JSON.parse(await readFile(join(root,clips?'clips.json':'bilder.json'),'utf8')).filter(s=>!want.length||want.some(w=>s.id.includes(w)))
  const out=join(root,'abnahme');await mkdir(out,{recursive:true})
  const browser=await chromium.launch({channel:'msedge',headless:true,args:['--disable-background-networking','--force_high_performance_gpu','--ignore-gpu-blocklist','--use-angle=d3d11']})
  let bad=0
  try{
    const page=await browser.newPage({viewport:clips?{width:1280,height:720}:{width:1920,height:1080}});let errors=[]
    await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
    page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'||m.text().includes('path touches'))errors.push(m.text().slice(0,600))})
    await page.goto(check?url:`${url}?fest=1&szene=${list[0].szene}&zeit=${list[0].zeit}`)
    await page.waitForFunction(()=>window.leben||window.lebenFehler,null,{timeout:120000})
    const f=await page.evaluate(()=>window.lebenFehler);if(f)throw new Error(f+'\n'+errors.join('\n'))
    if(check){await controls(page);await feet(page);for(const z of['tag','abend'])for(const n of['grasland','wald','gebirge','wueste','kueste'])await animals(page,n,z);bad+=errors.length;if(errors.length)console.log(errors)}
    for(const s of list){
      const t0=Date.now();await page.evaluate(s=>window.leben.shot(s),s)
      if(clips){
        const ff=join(process.env.LOCALAPPDATA,'ms-playwright'),exe=join(ff,(await readdir(ff)).find(d=>d.startsWith('ffmpeg')),'ffmpeg-win64.exe')
        const p=spawn(exe,['-y','-loglevel','error','-f','image2pipe','-c:v','mjpeg','-r','30','-i','pipe:0','-c:v','libvpx','-b:v','6M','-crf','8','-qmin','4','-qmax','32','-deadline','good','-cpu-used','2','-threads','8',join(out,s.id+'.webm')],{stdio:['pipe','inherit','inherit']})
        for(let i=0;i<s.dauer*30;i++){
          const k=i/(s.dauer*30-1),mixv=(a,b)=>a.map((v,j)=>v+(b[j]-v)*k),v=s.bis?{eye:mixv(s.eye,s.bis.eye),target:mixv(s.target,s.bis.target),fov:s.fov}:null
          const b=await page.evaluate(([t,v])=>{window.leben.frame(t,v);return document.querySelector('canvas').toDataURL('image/jpeg',.93).slice(23)},[(s.t??0)+i/30,v])
          if(!p.stdin.write(Buffer.from(b,'base64')))await new Promise(r=>p.stdin.once('drain',r))
        }
        p.stdin.end();await new Promise((ok,no)=>p.on('close',c=>c?no(new Error('ffmpeg '+c)):ok()))
      }else await page.locator('canvas').screenshot({path:join(out,s.id+'.jpg'),type:'jpeg',quality:90})
      const ms=want.includes('tempo')||s.tempo?await page.evaluate(()=>window.leben.speed()):null
      console.log(s.id,((Date.now()-t0)/1000).toFixed(1)+' s',ms?ms.toFixed(1)+' ms je Bild':'',errors.length?'FEHLER '+[...new Set(errors)].slice(0,3).join(' | '):'');bad+=errors.length;errors=[]
    }
  }finally{await browser.close();server.close()}
  if(bad)process.exitCode=1
}
