import { expect, test, type Page } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'
const dir = process.env.B09_DIR!

async function importWorld(page: Page, saved: string) {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await page.goto('./?renderer=webgpu')
  const chooser = page.waitForEvent('filechooser')
  await button('Spielstand importieren').click()
  page.once('dialog', (dialog) => dialog.accept())
  await (await chooser).setFiles({ name: 'twin.json', mimeType: 'application/json', buffer: Buffer.from(saved) })
  await button('Fortsetzen').click()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
}
async function travel(page: Page, region: string) {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await page.keyboard.press('m')
  await expect(page.locator('#panel')).toHaveAttribute('data-screen', 'logistics')
  await page.locator('#panel #logistics-regions li', { hasText: region }).getByRole('button', { name: 'Hinreisen', exact: true }).click()
  await button('Zurück ins Spiel').click()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
}
const diag = (t: string) => ({
  tickP95: Number(/Tick p95 ([\d.]+)/.exec(t)?.[1]),
  drawCalls: Number(/(\d+) Draw Calls/.exec(t)?.[1]),
  dropped: Number(/(\d+) Ticks verworfen/.exec(t)?.[1]),
  buildings: Number(/(\d+) Gebäude/.exec(t)?.[1]),
  inView: Number(/(\d+) im Bildbereich/.exec(t)?.[1]),
  backend: t.split(' · ').slice(0, 2).join(' · '),
})
async function snapshot(page: Page) {
  return page.evaluate(() => {
    ;(window as unknown as { gc?: () => void }).gc?.()
    const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory
    const d = document.body.dataset
    return {
      heapMB: mem ? +(mem.usedJSHeapSize / 1048576).toFixed(1) : null,
      sectionsActive: Number(d.sectionsActive), sectionsCreated: Number(d.sectionsCreated), sectionsDisposed: Number(d.sectionsDisposed),
      coppiceActive: Number(d.coppiceActive), night: d.night ?? null,
      diag: document.getElementById('diag')?.textContent ?? '',
    }
  })
}
async function measure(page: Page, seconds: number) {
  const before = diag((await snapshot(page)).diag)
  const r = await page.evaluate(async (ms) => {
    const frames: number[] = []
    let last = performance.now()
    const end = last + ms
    await new Promise<void>((done) => {
      const f = (t: number) => { frames.push(t - last); last = t; if (t < end) requestAnimationFrame(f); else done() }
      requestAnimationFrame(f)
    })
    frames.shift()
    const s = [...frames].sort((a, b) => a - b)
    return { frames: frames.length, meanFPS: +(1000 * frames.length / frames.reduce((a, b) => a + b, 0)).toFixed(1),
      medianFrameMs: +s[Math.floor(s.length * 0.5)].toFixed(2), p95FrameMs: +s[Math.floor(s.length * 0.95)].toFixed(2) }
  }, seconds * 1000)
  const snap = await snapshot(page)
  const after = diag(snap.diag)
  return { ...r, ...after, droppedInWindow: after.dropped - before.dropped, heapMB: snap.heapMB,
    sectionsActive: snap.sectionsActive, night: snap.night }
}

for (const [daytime, file] of [['noon', 'twin.json'], ['midnight', 'twin-night.json']] as const)
  test('Testwelt 512 ' + daytime, async ({ page, browser }) => {
    await page.addInitScript((d) => localStorage.setItem('iron-frontier.settings',
      JSON.stringify({ modelStyle: 'concept', diagnostics: true, daytime: d })), daytime === 'noon' ? 'noon' : 'cycle')
    const t0 = Date.now()
    await importWorld(page, readFileSync(dir + '/' + file, 'utf8'))
    await expect.poll(async () => Number(await page.evaluate(() => document.body.dataset.sectionsActive ?? '0'))).toBeGreaterThan(0)
    const loadMs = Date.now() - t0
    await page.waitForTimeout(10000)
    const home = await measure(page, 30)
    await travel(page, 'Nordregion')
    await page.waitForTimeout(5000)
    const north = await measure(page, 30)
    const trips = []
    for (let i = 0; i < 5; i++) {
      await travel(page, 'Werk'); await page.waitForTimeout(1500)
      const w = await snapshot(page)
      await travel(page, 'Nordregion'); await page.waitForTimeout(1500)
      const n = await snapshot(page)
      trips.push({ trip: i + 1, werk: { ...w, ...diag(w.diag), diag: undefined }, nord: { ...n, ...diag(n.diag), diag: undefined } })
    }
    const out = { daytime, version: process.env.B09_LABEL, browserVersion: browser.version(), loadMs, home, north, trips }
    writeFileSync(dir + '/world-' + process.env.B09_LABEL + '-' + daytime + '.json', JSON.stringify(out, null, 2))
  })
