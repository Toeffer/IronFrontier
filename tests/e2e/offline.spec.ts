import { readFileSync } from 'node:fs'
import { test, expect } from '@playwright/test'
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
