// Standalone lab run. No dependency changes, no game server, no outgoing browser requests.
import { createRequire } from 'node:module'
import { createServer } from 'node:http'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

const root = fileURLToPath(new URL('.',import.meta.url))
const variant = process.argv.find(a=>a.startsWith('--dir='))?.slice(6) ?? '.'
const data = join(root,variant)
const lab = join(root,'..','babylon')
const requireLab = createRequire(join(lab,'package.json'))
const {build} = requireLab('esbuild')
const {chromium} = requireLab('@playwright/test')
const interactive = process.argv.includes('--view')
const source = await readFile(join(root,'viewer.js'),'utf8')
const result = await build({stdin:{contents:source,resolveDir:lab},platform:'browser',format:'iife',bundle:true,write:false,logLevel:'silent'})
const model = await readFile(join(data,'valley.glb'))
const config = await readFile(join(data,'views.json'))
const {width,height,views}=JSON.parse(config)
const routes=new Map([
  ['/', ['text/html;charset=utf-8','<!doctype html><html lang="de"><meta charset="utf-8"><title>IronFrontier · Flusstal</title><style>body{margin:0;background:#11171c;display:grid;place-items:center;height:100vh}canvas{width:min(100vw,177.77778vh);height:auto;outline:none}</style><canvas tabindex="0" aria-label="Ansicht mit den Tasten 1, 2 und 3 wechseln"></canvas><script src="/scene.js"></script></html>']],
  ['/scene.js',['text/javascript',result.outputFiles[0].contents]],
  ['/views.json',['application/json',config]],
  ['/valley.glb',['model/gltf-binary',model]],
  ['/sky.hdr',['application/octet-stream',await readFile(join(root,'..','shared','blender','cache','industrial_sunset_puresky_1k.hdr'))]]
])
const server=createServer((req,res)=>{
  const pair=routes.get(req.url)
  if(!pair) return res.writeHead(404).end()
  res.writeHead(200,{'Content-Type':pair[0],'Cache-Control':'no-store'})
  res.end(pair[1])
})
await new Promise((ok,fail)=>server.once('error',fail).listen(0,'127.0.0.1',ok))
const url='http://127.0.0.1:'+server.address().port+'/'
if(interactive) {
  console.log(url,'  ·  1 Linie   2 Miner   3 Flusstal   ·  Strg+C beendet die Vorschau')
} else {
  let browser
  try {
    browser=await chromium.launch({channel:'msedge',headless:true,args:['--disable-background-networking',
      '--disable-gpu-vsync','--disable-frame-rate-limit','--force_high_performance_gpu','--force-device-scale-factor=1']})
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
    await page.route('**/*',r=>r.request().url().startsWith(url) ? r.continue() : r.abort())
    const errors=[]
    page.on('pageerror',err=>errors.push(err.message))
    page.on('console',m=>{ if(m.type()==='error'&&!m.text().includes('404'))errors.push(m.text()) })
    await page.goto(url)
    await page.waitForFunction(()=>window.pilot||window.pilotError,null,{timeout:100000})
    const failure=await page.evaluate(()=>window.pilotError)
    if(failure) throw new Error(failure)
    const report=await page.evaluate(()=>window.pilot.info)
    report.glb_sha256=createHash('sha256').update(model).digest('hex')
    console.log(report)
    report.views=[]
    const out=join(data,'out')
    await mkdir(out,{recursive:true})
    for(const {id} of views) {
      if(!/^[a-z0-9-]+$/.test(id))throw new Error('Invalid view id')
      const row=await page.evaluate(name=>window.pilot.sample(name),id)
      console.log(row)
      report.views.push(row)
      await page.screenshot({path:join(out,'babylon-'+id+'.png')})
    }
    if(errors.length) throw new Error(errors.join('\n').slice(0,1200))
    await writeFile(join(out,'babylon.json'),JSON.stringify(report,null,2))
  } finally { await browser?.close();server.close() }
}
