import { expect, test, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { startStandardMap } from '../fixtures/player'
import { expectWorld } from '../fixtures/world-image'

async function exportSave(page: Page) {
  const downloaded = page.waitForEvent('download')
  await page.getByRole('button', { name: 'JSON exportieren' }).click()
  return JSON.parse(await readFile((await (await downloaded).path())!, 'utf8'))
}

test('Grafikreparatur aktiviert ein wartendes Update und sichert die Fabrik', async ({ page }) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await page.goto('./?renderer=webgl2')
  await expect(page.locator('#offline')).toContainText('Offline bereit')
  await button('Einstellungen').click()
  await page.getByLabel('Grafikprofil').selectOption('High')
  await page.getByLabel('Renderer beim Neustart').selectOption('webgpu')
  await button('Zurück').click()
  await button('Klassik').click()
  await page.keyboard.press('v')
  await page.keyboard.press('2')
  await page.locator('canvas').dispatchEvent('mousemove', { movementX: 0, movementY: -180 })
  await expect(page.locator('#hint')).toContainText('Bereit')
  await page.mouse.down()
  await page.mouse.up()
  await expect(page.locator('#notice')).toContainText('Gebaut')
  await page.keyboard.press('Escape')
  const before = await exportSave(page)
  expect(before.buildings).toHaveLength(1)

  // A distinct script URL causes a real install and waiting state in the browser.
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
    await navigator.serviceWorker.register('./sw.js?update=graphics-test', { scope: './' })
  })
  await expect.poll(() =>
    page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.waiting?.scriptURL),
  ).toContain('update=graphics-test')

  await button('Grafikstart reparieren').click()
  await expect(page).toHaveURL(/[?&]graphics=low/)
  await expect(page).toHaveURL(/[?&]renderer=webgl2/)
  await expect.poll(() =>
    page.evaluate(() => navigator.serviceWorker.controller?.scriptURL),
  ).toContain('update=graphics-test')
  await expect(button('Fortsetzen')).toBeEnabled()
  await button('Einstellungen').click()
  await expect(page.getByLabel('Grafikprofil')).toHaveValue('Low')
  await expect(page.getByLabel('Schattenauflösung')).toHaveValue('0')
  await expect(page.getByLabel('Renderer beim Neustart')).toHaveValue('webgl2')
  await button('Zurück').click()
  await button('Fortsetzen').click()
  await expectWorld(page)
  await page.keyboard.press('Escape')
  const after = await exportSave(page)
  expect(after.buildings).toEqual(before.buildings)
  expect(after.inventory).toEqual(before.inventory)
})

test('Grafikreparatur hält bei gesperrtem Speicher den JSON-Export offen', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, 'indexedDB', { get() { throw Error('Storage gesperrt') } }),
  )
  await page.goto('./?renderer=webgl2')
  await startStandardMap(page)
  await expect(page.locator('#hud')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Grafikstart reparieren' }).click()
  await expect(page.locator('.feedback')).toContainText('Speichern fehlgeschlagen')
  const saved = await exportSave(page)
  expect(saved).toMatchObject({ contentVersion: 24, work: { stage: 0 }, world: { width: 1024 } })
  await expect(page).toHaveURL(/\?renderer=webgl2(&models=bausatz)?$/)
})
