// Pictures and measurements of finished game models without baking anything again.
//   node aufnahme.mjs <blatt|nah|fern|bewegung|film|mechanik|reihe|umrisse|klotz|pruefen> [--dir=spiel] [--out=out/bilder] [kinds ...]
// klotz draws the block sketches of entwuerfe/<kind>.mjs, three or more outlines per building.
// --dir takes the folder with <kind>.glb and <kind>.json, for "reihe" a kind may be written as folder:kind.
// pruefen compares near and far models at the switching distance and ends with 1 if one of them has holes;
// with --selbst it compares every near model with itself and must find nothing.
// Babylon and Playwright come from the game folder: --spiel=<path> or the environment variable SPIEL.
import { createRequire } from 'node:module'
import { createServer } from 'node:http'
import { readFile, mkdir, writeFile, readdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join, resolve } from 'node:path'

const root = fileURLToPath(new URL('.', import.meta.url)),
  option = (name, other) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? other,
  [mode, ...rest] = process.argv.slice(2).filter((a) => !a.startsWith('--')),
  dir = option('dir', 'spiel'), out = resolve(root, option('out', 'out/bilder')),
  game = resolve(option('spiel', process.env.SPIEL ?? join(root, '../../IronFrontier_Labormodelle'))),
  need = createRequire(join(game, 'package.json')),
  { build } = need('esbuild'), { chromium } = need('@playwright/test')
const cells = JSON.parse(await readFile(join(root, 'spiel.json'), 'utf8')),
  big = (k) => !cells[k][0].startsWith('klein'),
  kinds = rest.length ? rest : (await readdir(resolve(root, dir))).filter((f) => f.endsWith('.glb')).map((f) => f.slice(0, -4)).filter((k) => cells[k] && (big(k) ? mode !== 'reihe' || cells[k][2] > 1 : ['pruefen', 'fern'].includes(mode)) && !(mode === 'pruefen' && k.startsWith('workshop')))      // the only workshop of a world is always drawn as near model

// Sky of the planet as Radiance file: jade above, sand at the horizon, dark violet ground.
function sky(night) {
  const w = 128, h = 64, head = Buffer.from(`#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y ${h} +X ${w}\n`), data = Buffer.alloc(w * h * 4),
    mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)
  for (let y = 0; y < h; y++) {
    const e = 1 - (2 * (y + 0.5)) / h, t = Math.abs(e)
    let c = night ? (e > 0 ? mix([0.035, 0.022, 0.05], [0.010, 0.012, 0.030], t) : [0.008, 0.006, 0.009]) : e > 0 ? mix([1.05, 0.98, 0.78], [0.42, 0.78, 0.66], Math.sqrt(t)) : mix([0.30, 0.22, 0.22], [0.14, 0.09, 0.11], t)
    const m = Math.max(...c), x = Math.ceil(Math.log2(m)), f = 256 / 2 ** x
    for (let i = 0; i < w; i++) data.set([...c.map((v) => Math.min(255, Math.floor(v * f))), x + 128], (y * w + i) * 4)
  }
  return Buffer.concat([head, data])
}

const page_ = '<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#000}</style><canvas width="800" height="450"></canvas><script src="/scene.js"></script>',
  script = (await build({ entryPoints: [join(root, 'aufnahme.js')], nodePaths: [join(game, 'node_modules')], bundle: true, write: false, format: 'iife', logLevel: 'error' })).outputFiles[0].contents,
  fixed = { '/': ['text/html', page_], '/scene.js': ['text/javascript', script], '/tag.hdr': ['application/octet-stream', sky(false)], '/nacht.hdr': ['application/octet-stream', sky(true)] }
const server = createServer(async (req, res) => {
  const url = decodeURIComponent(req.url)
  try {
    const m = /^\/m\/([\w./-]+)\/(\w+\.(?:glb|json))$/.exec(url),
      [type, body] = m && !m[1].includes('..') ? ['application/octet-stream', await readFile(resolve(root, m[1], m[2]))] : fixed[url]
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' }).end(body)
  } catch { res.writeHead(404).end() }
})
await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--force_high_performance_gpu', '--ignore-gpu-blocklist', '--no-proxy-server'] })
async function worker(jobs, work) {
  const page = await browser.newPage({ viewport: { width: 900, height: 500 }, deviceScaleFactor: 1 }), errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(`http://127.0.0.1:${server.address().port}/`)
  await page.waitForFunction(() => window.api, null, { timeout: 60000 }).catch(() => { throw Error(errors.join('\n') || 'Seite lädt nicht') })
  for (let job; (job = jobs.shift()); ) await work(page, job)
  await page.close()
}
const save = async (name, url) => { await mkdir(out, { recursive: true }); await writeFile(join(out, name + '.jpg'), Buffer.from(url.split(',')[1], 'base64')) }
let failed = 0
try {
  if (mode === 'klotz') {
    await worker([...rest], async (page, kind) => save('entwurf-' + kind, await page.evaluate(([d, n]) => window.api.klotz(d, n), [(await import(new URL(`entwuerfe/${kind}.mjs`, import.meta.url))).default, big(kind) ? cells[kind][2] : 1])))
  } else if (mode === 'reihe' || mode === 'umrisse') {
    const list = kinds.map((k) => (k.includes(':') ? k.split(':') : [dir, k]))
    await worker([1], async (page) => save(option('name', mode), await page.evaluate(([m, l, t]) => window.api[m](l, t), [mode, list, !process.argv.includes('--stumm')])))
  } else {
    const jobs = [...kinds], rows = {}
    await Promise.all(Array.from({ length: Math.min(4, jobs.length) }, () => worker(jobs, async (page, kind) => {
      if (mode !== 'pruefen') return save(`${kind}-${mode}`, await page.evaluate(([m, d, k, l]) => window.api[m](d, k, l), [mode, dir, kind, mode === 'blatt' ? !process.argv.includes('--stumm') : undefined]))
      rows[kind] = await page.evaluate(([d, k, s]) => window.api.messen(d, k, s), [dir, kind, process.argv.includes('--selbst')])
    })))
    if (mode === 'pruefen') {
      // The worst direction counts. Limits: outline 2 %, surface 6 %, splinters 3 %, posts and railings 45 % (mean), colour 22 of 255, lamps between half and double.
      console.log('Art'.padEnd(26), 'fehlt %  zu viel %  Löcher %  Splitter %  Feines %  Farbe  Lampen nah/fern')
      for (const kind of kinds) {
        const r = rows[kind], worst = (k) => Math.max(...r.map((q) => q[k])), mean = (k) => r.reduce((s, q) => s + q[k], 0) / r.length,
          lamps = [mean('lampNear'), mean('lampFar')], dark = lamps[0] > 4 && !(lamps[1] > lamps[0] / 2 && lamps[1] < lamps[0] * 2),
          bad = [worst('missing') > 0.02 && 'Umriss', worst('extra') > 0.03 && 'Überstand', worst('hole') > 0.06 && 'Löcher', worst('proud') > 0.03 && 'Splitter', mean('lost') > 0.45 && 'Feines', mean('colour') > 22 && 'Farbe', dark && 'Lampen'].filter(Boolean)
        if (bad.length) failed++
        console.log(kind.padEnd(26), (worst('missing') * 100).toFixed(1).padStart(7), (worst('extra') * 100).toFixed(1).padStart(9), (worst('hole') * 100).toFixed(1).padStart(9), (worst('proud') * 100).toFixed(1).padStart(9), (mean('lost') * 100).toFixed(0).padStart(7), mean('colour').toFixed(0).padStart(6), lamps.map((v) => v.toFixed(0)).join('/').padStart(10), bad.length ? '  FEHLER: ' + bad.join(', ') : '  ok')
      }
      console.log(failed ? `${failed} von ${kinds.length} Fernmodellen fehlerhaft` : `Alle ${kinds.length} Fernmodelle bestehen`)
    }
  }
} finally { await browser.close(); server.close() }
process.exitCode = failed ? 1 : 0
