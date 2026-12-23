import { test, expect } from '@playwright/test'
import { pilotValley } from '../fixtures/pilot-valley'
import { playerControls } from '../fixtures/player'

test('Tal im Unterpfad: Miner bedienen, offline fortsetzen und auf das bisherige Modell zurückschalten', async ({
  page,
  context,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() => localStorage.setItem('iron-frontier.settings', JSON.stringify({ diagnostics: true })))
  await page.goto('./?renderer=webgl2')
  await expect(page.locator('#offline')).toContainText('Offline bereit', { timeout: 45000 })
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const choose = page.waitForEvent('filechooser')
  await button('Spielstand importieren').click()
  await (await choose).setFiles({ name: 'Tal.json', mimeType: 'application/json', buffer: Buffer.from(pilotValley()) })
  await button('Fortsetzen').click()
  const body = page.locator('body')
  await expect(body).toHaveAttribute('data-pilot-miner', 'ready')
  const { walk, look } = playerControls(page)
  await walk(242, 238.7)
  await look(242, 242, 1.2)
  await page.keyboard.press('e')
  await expect(page.locator('#panel')).toHaveAttribute('data-screen', 'machine')
  await expect(page.locator('#panel')).toContainText('Miner')
  await page.keyboard.press('Escape')
  await expect(page.locator('#hud')).toBeVisible()
  await page.keyboard.press('Escape')
  await button('Speichern').click()
  await expect(page.locator('.feedback')).toContainText('gespeichert')
  await context.setOffline(true)
  await page.reload()
  await button('Fortsetzen').click()
  await expect(body).toHaveAttribute('data-pilot-miner', 'ready')
  await expect(page.locator('#diag')).toContainText('6 Gebäude')
  await page.addInitScript(() => localStorage.setItem('iron-frontier.settings', JSON.stringify({ diagnostics: true, modelStyle: 'previous' })))
  await page.goto('./?renderer=webgl2')
  await button('Fortsetzen').click()
  await expect(page.locator('#diag')).toContainText('6 Gebäude')
  await expect(body).not.toHaveAttribute('data-pilot-miner', /./)
  expect(errors).toEqual([])
})

test('Fehlendes GLB lässt eine bedienbare Fabrik zurück', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, serviceWorkers: 'block' })
  try {
    const page = await context.newPage()
    await page.route('**/models/miner-pilot.glb', (r) => r.abort())
    await page.goto('./?renderer=webgl2')
    const choose = page.waitForEvent('filechooser')
    await page.getByRole('button', { name: 'Spielstand importieren' }).click()
    await (
      await choose
    ).setFiles({ name: 'Tal.json', mimeType: 'application/json', buffer: Buffer.from(pilotValley()) })
    await page.getByRole('button', { name: 'Fortsetzen', exact: true }).click()
    await expect(page.locator('body')).toHaveAttribute('data-pilot-miner', 'fallback')
    await expect(page.locator('#hud')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('button', { name: 'Speichern', exact: true })).toBeVisible()
  } finally {
    await context.close()
  }
})
