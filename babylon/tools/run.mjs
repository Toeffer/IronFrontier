// Runs the built Babylon app (dist/) in headed Edge via Playwright.
//   node tools/run.mjs shots <runId> [webgpu|webgl2]            -> results/<runId>/shots/<shot>_babylon.png
//   node tools/run.mjs bench <runId> <scene> <runNo> [engine]   -> results/<runId>/bench/<scene>_babylon_<runNo>.json
//   node tools/run.mjs play                                     -> opens the play mode and waits until the window is closed
import { chromium } from '@playwright/test'
import { createServer } from 'node:http'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { extname, join, normalize, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = fileURLToPath(new URL('..', import.meta.url))
const dist = resolve(here, 'dist')
const resultsRoot = resolve(here, '..', 'results')
const [cmd, runId = 'b-' + Date.now(), a3, a4, a5] = process.argv.slice(2)
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.css': 'text/css', '.wasm': 'application/wasm' }

const server = createServer(async (req, res) => {
  const path = normalize(join(dist, decodeURIComponent(new URL(req.url, 'http://x').pathname)))
  if (!path.startsWith(dist)) return res.writeHead(403).end()
  try {
    const body = await readFile(path.endsWith('\\') || path === dist ? join(path, 'index.html') : path)
    res.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(body)
  } catch {
    res.writeHead(404).end()
  }
})
await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
const base = `http://127.0.0.1:${server.address().port}/index.html`

const browser = await chromium.launch({
  channel: 'msedge', headless: process.env.LAB_HEADLESS === '1', // headless only for quick checks, measurements stay headed
  args: ['--no-proxy-server', '--disable-gpu-vsync', '--disable-frame-rate-limit', '--force_high_performance_gpu',
    '--force-device-scale-factor=1', '--window-position=0,0', '--window-size=1940,1200'],
})
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 })
const log = []
page.on('console', (m) => log.push(`[${m.type()}] ${m.text()}`))
page.on('pageerror', (e) => log.push(`[pageerror] ${e.message}`))

async function waitFor(prop, timeout) {
  await page.waitForFunction((p) => window[p] || window.__labError, prop, { timeout, polling: 250 })
  const err = await page.evaluate(() => window.__labError)
  if (err) throw new Error(err)
  return page.evaluate((p) => window[p], prop)
}

let exit = 0
try {
  if (cmd === 'shots') {
    const engine = a3 ?? 'webgpu'
    const out = join(resultsRoot, runId, 'shots')
    await mkdir(out, { recursive: true })
    const world = JSON.parse(await readFile(join(dist, 'world', 'world.json'), 'utf8'))
    const meta = {}
    for (const shot of Object.keys(world.cameras).filter((s) => !process.env.LAB_ONLY || s.startsWith(process.env.LAB_ONLY))) {
      await page.goto(`${base}?mode=shot&shot=${shot}&engine=${engine}${process.env.LAB_QS ?? ''}`)
      meta[shot] = await waitFor('__labDone', 180_000)
      await page.screenshot({ path: join(out, `${shot}_babylon.png`) })
      console.log('SHOT', shot, JSON.stringify(meta[shot]))
    }
    await writeFile(join(out, `babylon_shots_${engine}.json`), JSON.stringify({ engine, meta, log }, null, 1))
  } else if (cmd === 'bench') {
    const scene = a3 ?? 'S300', runNo = a4 ?? '1', engine = a5 ?? 'webgpu'
    const out = join(resultsRoot, runId, 'bench')
    await mkdir(out, { recursive: true })
    const t0 = Date.now()
    await page.goto(`${base}?mode=bench&scene=${scene}&run=${runNo}&engine=${engine}`)
    const report = await waitFor('__labReport', 240_000)
    const cdp = await page.context().newCDPSession(page)
    const { metrics } = await cdp.send('Performance.getMetrics').catch(() => ({ metrics: [] }))
    report.wall_s = (Date.now() - t0) / 1000
    report.cdp_metrics = Object.fromEntries(metrics.map((m) => [m.name, m.value]))
    report.log = log
    const file = join(out, `${scene}_babylon${engine === 'webgpu' ? '' : '-' + engine}_${runNo}.json`)
    await writeFile(file, JSON.stringify(report))
    console.log('BENCH', file, 'frames', report.frame_timestamps_us.length, 'adapter', JSON.stringify(report.adapter))
  } else if (cmd === 'play') {
    await page.goto(`${base}?mode=play`)
    await page.waitForEvent('close', { timeout: 0 })
  } else throw new Error('usage: run.mjs shots|bench|play ...')
} catch (e) {
  console.error('FAIL', e.message)
  console.error(log.slice(-20).join('\n'))
  exit = 1
} finally {
  await browser.close().catch(() => {})
  server.close()
}
process.exit(exit)
