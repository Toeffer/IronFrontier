import http from 'node:http'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
const root = path.resolve('dist'),
  mount = '/fabrik/',
  port = 43871
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.wasm': 'application/wasm',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.md': 'text/plain; charset=utf-8',
}
// D-98: IF_KIT=1 shows the models from code on every page, whatever address a test opens.
const kit = process.env.IF_KIT
  ? "<script>{const u = new URL(location.href); u.searchParams.set('models', 'bausatz'); history.replaceState(null, '', u)}</script>"
  : ''
http
  .createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://127.0.0.1')
      if (!url.pathname.startsWith(mount)) {
        res.writeHead(404).end()
        return
      }
      const relative = decodeURIComponent(url.pathname.slice(mount.length)) || 'index.html'
      const p = path.resolve(root, relative)
      if (!p.startsWith(root + path.sep)) {
        res.writeHead(404).end()
        return
      }
      let data = await readFile(p)
      if (kit && relative === 'index.html') data = data.toString().replace('<head>', '<head>' + kit)
      res.writeHead(200, { 'Content-Type': mime[path.extname(p)] || 'application/octet-stream' })
      res.end(data)
    } catch {
      res.writeHead(404).end()
    }
  })
  .listen(port, '127.0.0.1', () =>
    console.log('Produktions-Smoke http://127.0.0.1:' + port + mount),
  )
