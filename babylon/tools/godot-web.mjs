// G4 optional: smoke test of the Godot web export (Compatibility / WebGL2) in Edge.
//   node tools/godot-web.mjs <webDir> <outPng> [headed]
import { chromium } from '@playwright/test'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize, resolve } from 'node:path'

const [dirArg, png, headed] = process.argv.slice(2)
const dir = resolve(dirArg)
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.wasm': 'application/wasm', '.pck': 'application/octet-stream', '.png': 'image/png' }
const server = createServer(async (req, res) => {
  const p = normalize(join(dir, decodeURIComponent(new URL(req.url, 'http://x').pathname)))
  if (!p.startsWith(dir)) return res.writeHead(403).end()
  try { res.writeHead(200, { 'content-type': TYPES[extname(p)] ?? 'application/octet-stream' }).end(await readFile(p.endsWith('\\') ? join(p, 'index.html') : p)) } catch { res.writeHead(404).end() }
})
await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
const browser = await chromium.launch({ channel: 'msedge', headless: !headed, args: ['--no-proxy-server', '--force_high_performance_gpu'] })
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
const log = []
page.on('console', (m) => log.push(m.text()))
page.on('pageerror', (e) => log.push('[pageerror] ' + e.message))
const t0 = Date.now()
await page.goto(`http://127.0.0.1:${server.address().port}/index.html`)
await page.waitForFunction(() => document.querySelector('#status')?.style.display === 'none' || document.querySelector('#status')?.hidden, null, { timeout: 120_000 }).catch(() => log.push('[runner] status overlay still visible'))
const ready = (Date.now() - t0) / 1000
await page.waitForTimeout(8000)
await page.screenshot({ path: png })
const gl = await page.evaluate(() => {
  const c = document.createElement('canvas').getContext('webgl2')
  const d = c?.getExtension('WEBGL_debug_renderer_info')
  return c ? c.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : c.RENDERER) : 'no webgl2'
})
console.log(JSON.stringify({ ready_s: ready, webgl2: gl, log: log.slice(0, 25) }, null, 1))
await browser.close()
server.close()
