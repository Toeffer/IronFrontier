import { readFileSync } from 'node:fs'
import { test, expect } from '@playwright/test'
import { lab } from '../fixtures/address'
for (const renderer of ['webgl2', 'webgpu'])
  test(
    'Offline-Neustart mit Spielstand unter Unterpfad · ' + renderer,
    async ({ page, context }) => {
      const foreign: string[] = []
      page.on('request', (req) => {
        const url = new URL(req.url())
        if (
          /^https?:$/.test(url.protocol) &&
          (!url.pathname.startsWith('/fabrik/') || url.hostname !== '127.0.0.1')
        )
          foreign.push(url.href)
      })
      await page.goto('./?renderer=' + renderer)
      await expect(page.locator('#offline')).toContainText('Offline bereit', { timeout: 45000 })
      await page.getByRole('button', { name: 'Neues Spiel' }).click()
      await expect(page.locator('#hud')).toBeVisible()
      await page.keyboard.press('Escape')
      await page.getByRole('button', { name: 'Speichern', exact: true }).click()
      await expect(page.locator('.feedback')).toContainText('gespeichert')
      await page.evaluate(async () => {
        await navigator.serviceWorker.ready
        if (!navigator.serviceWorker.controller)
          await new Promise((r) =>
            navigator.serviceWorker.addEventListener('controllerchange', r, { once: true }),
          )
      })
      const cached = await page.evaluate(async () => {
        const cache = await caches.open(
          (await caches.keys()).find((k) => k.startsWith('iron-frontier-assets:'))!,
        )
        return (await cache.keys()).map((k) => k.url)
      })
      expect(cached.filter((u) => u.endsWith('.wasm'))).toHaveLength(2)
      await context.setOffline(true)
      await page.reload()
      await page.getByRole('button', { name: 'Fortsetzen' }).click()
      await expect(page.locator('#hud')).toBeVisible()
      await page.keyboard.press('Tab')
      await expect(page.locator('#panel')).toContainText('0 / 500')
      expect(foreign).toEqual([])
    },
  )
// D-98: the models are not in the package; each one stays from its first use on.
test('Gebäudemodelle laden bei Bedarf und bleiben offline erhalten', async ({ page, context }) => {
  test.skip(!lab, 'Nur mit den Modelldateien')
  const saved = readFileSync(new URL('../fixtures/saves/v24-097-foundations-iron.json', import.meta.url)),
    has = JSON.parse(saved.toString()).buildings.map((b: { kind: string }) => b.kind)
  expect(has).toContain('smelter')
  expect(has).not.toContain('reactor')
  const kept = () =>
    page.evaluate(async () => {
      const name = (await caches.keys()).find((k) => k.startsWith('iron-frontier-models:'))
      return name ? (await (await caches.open(name)).keys()).map((k) => /labor\/(\w+)/.exec(k.url)![1]) : []
    })
  await page.goto('./?renderer=webgl2')
  await expect(page.getByRole('button', { name: 'Neues Spiel', exact: true })).toBeVisible()
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Spielstand importieren', exact: true }).click()
  await (await chooser).setFiles({ name: 'offline.json', mimeType: 'application/json', buffer: saved })
  await expect(page.locator('.feedback')).toContainText('Import abgeschlossen')
  await expect(page.locator('#offline')).toContainText('Offline bereit', { timeout: 45000 })
  await expect.poll(kept, { timeout: 45000 }).toContain('smelter')
  expect(await kept()).not.toContain('reactor')
  const packed = await page.evaluate(async () => {
    const name = (await caches.keys()).find((k) => k.startsWith('iron-frontier-assets:'))!
    return (await (await caches.open(name)).keys()).filter((k) => k.url.includes('/labor/')).length
  })
  expect(packed).toBe(0)
  // An update keeps the models it still knows and drops the others.
  const before = await kept()
  await page.evaluate(async () => {
    const name = (await caches.keys()).find((k) => k.startsWith('iron-frontier-models:'))!
    await (await caches.open(name)).put('./models/labor/veraltet.glbz?v=0', new Response('alt'))
    const reg = await navigator.serviceWorker.register('./sw.js?update=models-test', { scope: './' })
    while (!reg.waiting) await new Promise((r) => setTimeout(r, 100))
    reg.waiting.postMessage('iron-frontier:activate-update')
  })
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller?.scriptURL)).toContain('models-test')
  await expect.poll(kept).not.toContain('veraltet')
  expect(await kept()).toEqual(expect.arrayContaining(before))
  await context.setOffline(true)
  await page.reload()
  await page.getByRole('button', { name: 'Fortsetzen' }).click()
  await expect(page.locator('#hud')).toBeVisible()
  const load = (kind: string) => page.evaluate((k) => fetch('./models/labor/' + k + '.glbz').then((r) => r.ok, () => false), kind)
  expect(await load('smelter')).toBe(true)
  expect(await load('reactor')).toBe(false)
})
test('Beschädigter Hauptslot bietet die gültige Sicherung an', async ({ page }) => {
  await page.goto('./?renderer=webgl2')
  await page.getByRole('button', { name: 'Neues Spiel' }).click()
  await expect(page.locator('#hud')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Speichern', exact: true }).click()
  await expect(page.locator('.feedback')).toContainText('gespeichert')
  await page.getByRole('button', { name: 'Hauptmenü' }).click()
  await expect(page.getByRole('button', { name: 'Neues Spiel' })).toBeVisible({ timeout: 45000 })
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const r = indexedDB.open('iron-frontier')
        r.onsuccess = () => {
          const t = r.result.transaction('slots', 'readwrite')
          t.objectStore('slots').put('defekt', 'main')
          t.oncomplete = () => {
            r.result.close()
            resolve()
          }
          t.onerror = () => reject(t.error)
        }
      }),
  )
  await page.reload()
  await expect(page.locator('.feedback')).toContainText('letzte gültige Sicherung')
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Unlesbaren Stand exportieren' }).click()])
  expect(readFileSync(await file.path(), 'utf8')).toBe('defekt')
  await page.getByRole('button', { name: 'Fortsetzen' }).click()
  await expect(page.locator('#hud')).toBeVisible()
})
