// Fetches the planets of the design lab as finished packages (not in git, see docs/PAKETE.md): planet 1 into public/planeten/
// for the menu, planet 2 into .local/planeten/ as the source of scripts/planet-picture.mjs; it is no page to visit (D-117).
//   node scripts/planets.mjs            both planets
//   node scripts/planets.mjs 2 [folder] one planet, from another checkout of its lab branch
// The lab's own server shows the planet, a browser visits every place of it, and every file it asked for is kept.
import { spawn, execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, readdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { chromium } from '@playwright/test'

const planets = {
  1: { name: 'Kompassplanet', branch: 'magnetplanet-schliff', lab: '../IronFrontier_Magnetplanet', to: 'public/planeten' },
  2: { name: 'Gegenplanet', branch: 'zweiter-planet', lab: '../IronFrontier_Godot_Lab', to: '.local/planeten' },
}
const [only, folder] = process.argv.slice(2)
if (only && !planets[only]) throw Error('Unbekannter Planet: ' + only)
for (const id of only ? [only] : Object.keys(planets)) await pack(id, folder ?? planets[id].lab)

async function pack(id, lab) {
  const { name, branch, to } = planets[id], serve = path.resolve(lab, 'designpilot/leben/serve.mjs'), target = path.resolve(to, id)
  if (!existsSync(serve)) throw Error(`${serve} fehlt. Den Zweig ${branch} auschecken und seinen Ordner angeben.`)
  const git = (...a) => execFileSync('git', ['-C', path.resolve(lab), ...a], { encoding: 'utf8' }).trim()
  const at = git('branch', '--show-current')
  if (at !== branch) throw Error(`${lab} steht auf ${at || 'keinem Zweig'}, erwartet ist ${branch}.`)
  const changed = git('status', '--porcelain', '--', 'designpilot/leben/welt', 'designpilot/leben/planet', 'designpilot/leben/planet2', 'designpilot/leben/modelle')
    .split('\n').filter((l) => l && !l.startsWith('??'))
  const server = spawn(process.execPath, [serve, 'server'], { stdio: ['ignore', 'pipe', 'inherit'] })
  const browser = await chromium.launch({ channel: 'msedge', args: ['--force_high_performance_gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] })
  try {
    const url = await new Promise((done, fail) => {
      server.stdout.on('data', (d) => /http\S+/.test(d) && done(String(d).match(/http\S+/)[0]))
      server.on('exit', () => fail(Error('Der Laborserver ist nicht gestartet.')))
    })
    const asked = new Set(), errors = []
    // two pages share the places
    await Promise.all([0, 1].map(async (part) => {
      const page = await browser.newPage({ viewport: { width: 320, height: 180 } })
      page.on('request', (r) => { if (r.url().startsWith('http')) asked.add(r.url()) })
      page.on('pageerror', (e) => errors.push(e.message))
      page.on('response', (r) => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()) })
      await page.addInitScript(() => { window.PAKET = true })
      await page.goto(url + '?planet=' + id)
      await page.waitForFunction(() => window.leben || window.lebenFehler, null, { timeout: 180000 })
      const list = page.locator('#reise button'), places = await list.count()
      if (!places) throw Error('Der Planet ist nicht gestartet: ' + (await page.evaluate(() => window.lebenFehler)))
      for (let i = part; i < places; i += 2) {
        await list.nth(i).evaluate((b) => b.click())
        await page.waitForFunction(() => document.querySelector('#stand').hidden, null, { timeout: 60000 })
        for (const key of ['h', 'v', 'l']) await page.keyboard.press(key)
        await page.waitForTimeout(150)
      }
    }))
    if (errors.length) throw Error('Der Planet meldet Fehler: ' + errors.slice(0, 3).join(' | '))
    let size = 0
    const files = []
    for (const address of asked) {
      const { origin, pathname } = new URL(address)
      if (origin + '/' !== url) throw Error('Der Planet lädt aus dem Internet: ' + address)
      if (pathname === '/') continue
      await keep(pathname.slice(1), Buffer.from(await (await fetch(address)).arrayBuffer()))
    }
    const html = (await (await fetch(url)).text())
      .replace('src="/scene.js"', 'src="scene.js"')
      .replace('<style>', '<style>\n#zurueck{position:fixed;right:16px;top:16px;padding:6px 14px;background:#101618e0;color:#f2f4f3;border:1px solid #344248;border-radius:4px;text-decoration:none}#zurueck:hover{border-color:#ef9c49}#zurueck:focus-visible{outline:2px solid #95d8d1;outline-offset:1px}\n')
      .replace('<div id="ort">', '<a id="zurueck" href="../../index.html">Zurück zum Spiel</a>\n<script>window.PAKET=true</script>\n<div id="ort">')
    if (!html.includes('id="zurueck"') || !html.includes('src="scene.js"')) throw Error('szene.html hat sich geändert, das Skript passt nicht mehr.')
    await keep('index.html', Buffer.from(html))
    await keep('paket.json', Buffer.from(JSON.stringify({ planet: +id, name, branch, commit: git('rev-parse', '--short', 'HEAD') + (changed.length ? '+' : ''), files: files.length + 1 }, null, 1)))
    console.log(`Planet ${id} (${name}) aus ${branch}: ${files.length} Dateien, ${(size / 1e6).toFixed(0)} MB`)
    if (changed.length) console.warn(`  Achtung: ${changed.length} Änderungen im Labor sind noch nicht committet.`)
    const left = (await readdir(target, { recursive: true, withFileTypes: true })).filter((e) => e.isFile())
      .map((e) => path.relative(target, path.join(e.parentPath ?? e.path, e.name)).split(path.sep).join('/')).filter((f) => !files.includes(f))
    if (left.length) console.warn('  Nicht mehr gebraucht, bitte von Hand entfernen: ' + left.join(', '))
    async function keep(name, body) {
      const file = path.join(target, name)
      await mkdir(path.dirname(file), { recursive: true })
      await writeFile(file, body)
      files.push(name)
      size += body.length
    }
  } finally {
    await browser.close()
    server.kill()
  }
}
