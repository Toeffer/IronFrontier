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
    if (e.name === 'planeten') continue
    if (e.isDirectory()) found.push(...(await files(p)))
    else found.push(path.relative(root, p).split(path.sep).join('/'))
  }
  return found
}
const assets = (await files(root)).filter((p) => p !== 'sw.js').sort()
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
    await self.clients.claim()
  })())
})
self.addEventListener('fetch',event=>{
  const request=event.request,url=new URL(request.url)
  if(request.method!=='GET'||url.origin!==new URL(scope).origin||!url.href.startsWith(scope))return
  const isEntry=request.mode==='navigate'&&(url.pathname===new URL(scope).pathname||url.pathname===new URL('index.html',scope).pathname)
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName),cached=await cache.match(isEntry?new URL('index.html',scope).href:request)
    return cached||fetch(request)
  })())
})`
await writeFile(path.join(root, 'sw.js'), source)
console.log('Offline-Paket ' + version + ' · ' + assets.length + ' lokale Dateien')
