import { createHash } from 'node:crypto'
import { readdir, readFile, writeFile, copyFile, mkdir } from 'node:fs/promises'
import path from 'node:path'
const root = path.resolve('dist')
await mkdir(path.join(root, 'licenses'), { recursive: true })
for (const [src, dest] of [
  ['node_modules/@babylonjs/core/license.md', 'Apache-2.0.md'],
  ['node_modules/@babylonjs/core/NOTICE.md', 'Babylon-NOTICE.md'],
  ['node_modules/vite/LICENSE.md', 'Vite-LICENSE.md'],
  ['THIRD_PARTY_NOTICES.md', 'THIRD_PARTY_NOTICES.md'],
])
  await copyFile(src, path.join(root, 'licenses', dest))
async function files(dir) {
  const found = []
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    // The planets (some 200 MB each) are read from where the game lies; the worker does not keep them.
    if (e.name === 'planeten' || (e.isDirectory() && dir === path.join(root, 'planet'))) continue
    if (e.isDirectory()) found.push(...(await files(p)))
    else found.push(path.relative(root, p).split(path.sep).join('/'))
  }
  return found
}
const all = (await files(root)).filter((p) => p !== 'sw.js').sort()
// D-98: the building models (38 MB) are not part of the package. The worker keeps each one from its first use on, across
// updates as long as its content stays the same.
const onDemand = (p) => p.startsWith('models/labor/')
const assets = all.filter((p) => !onDemand(p))
const models = {}
for (const p of all.filter(onDemand))
  models[p] = createHash('sha256').update(await readFile(path.join(root, p))).digest('hex').slice(0, 12)
const hash = createHash('sha256')
for (const p of assets) {
  hash.update(p)
  hash.update(await readFile(path.join(root, p)))
}
const version = hash.digest('hex').slice(0, 20)
const source = `const prefix='iron-frontier-assets:'+self.registration.scope+':'
const cacheName=prefix+'${version}'
const assets=${JSON.stringify(assets)}
const scope=self.registration.scope
const modelCache='iron-frontier-models:'+scope
const models=new Map(Object.entries(${JSON.stringify(models)}).map(([path,hash])=>[new URL(path,scope).href,new URL(path+'?v='+hash,scope).href]))
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(assets.map(path=>new Request(new URL(path,scope),{cache:'reload'})))))
})
self.addEventListener('message',event=>{
  if(event.data==='iron-frontier:activate-update'&&event.source?.url?.startsWith(scope))
    event.waitUntil(self.skipWaiting())
})
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==cacheName)await caches.delete(key)
    const kept=await caches.open(modelCache),current=new Set(models.values())
    for(const old of await kept.keys())if(!current.has(old.url))await kept.delete(old)
    await self.clients.claim()
  })())
})
self.addEventListener('fetch',event=>{
  const request=event.request,url=new URL(request.url)
  if(request.method!=='GET'||url.origin!==new URL(scope).origin||!url.href.startsWith(scope))return
  const isEntry=request.mode==='navigate'&&(url.pathname===new URL(scope).pathname||url.pathname===new URL('index.html',scope).pathname)
  const model=models.get(url.href)
  if(model){
    event.respondWith((async()=>{
      const cache=await caches.open(modelCache),cached=await cache.match(model)
      if(cached)return cached
      const response=await fetch(request.url,{cache:'no-cache'})
      if(response.ok){
        const copy=response.clone()
        // Only the expected content is kept: a server may still hand out the file of another version.
        event.waitUntil((async()=>{
          const bytes=await copy.arrayBuffer(),digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
          const hash=Array.from(digest,b=>b.toString(16).padStart(2,'0')).join('').slice(0,12)
          if(model.endsWith('='+hash))await cache.put(model,new Response(bytes,copy))
        })().catch(()=>undefined))
      }
      return response
    })())
    return
  }
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName),cached=await cache.match(isEntry?new URL('index.html',scope).href:request)
    return cached||fetch(request)
  })())
})`
await writeFile(path.join(root, 'sw.js'), source)
console.log('Offline-Paket ' + version + ' · ' + assets.length + ' lokale Dateien · ' + Object.keys(models).length + ' Modelle bei Bedarf')
