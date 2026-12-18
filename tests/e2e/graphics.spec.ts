import { test, expect } from '@playwright/test'
import { expectWorld, worldColors } from '../fixtures/world-image'
test('Auto fällt bei einem fehlenden GPU-Adapter auf WebGL 2 zurück', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'gpu', { value: { requestAdapter: async () => null } }),
  )
  await page.goto('./')
  await page.getByRole('button', { name: 'Einstellungen' }).click()
  await page.getByLabel('Diagnose anzeigen').check()
  await page.getByLabel('Stumm', { exact: true }).check()
  await page.getByLabel('Grafikprofil').selectOption('Low')
  await expect(page.getByLabel('Schattenauflösung')).toHaveValue('0')
  await page.getByRole('button', { name: 'Zurück', exact: true }).click()
  await page.getByRole('button', { name: 'Neues Spiel' }).click()
  await expect(page.locator('#diag')).toContainText('webgl2')
})
test('WebGPU-Start oder konkreter Gerätefehler bei erzwungenem Backend', async ({ page }, info) => {
  const errors: string[] = [],
    external: string[] = []
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (r) => {
    if (/^https?:/.test(r.url()) && !r.url().startsWith('http://127.0.0.1:')) external.push(r.url())
  })
  await page.goto('./?renderer=webgpu')
  await expect(page.locator('#panel')).toContainText(/Neues Spiel|Grafikstart fehlgeschlagen/, {
    timeout: 50000,
  })
  if (await page.getByRole('button', { name: 'Neues Spiel' }).count()) {
    await page.getByRole('button', { name: 'Neues Spiel' }).click()
    await expect(page.locator('#hud')).toBeVisible()
    await expectWorld(page)
    await page.keyboard.press('v')
    await expect(page.locator('#hud')).toHaveAttribute('data-view', 'overview')
    await expectWorld(page)
    info.annotations.push({ type: 'Renderer', description: 'WebGPU aktiv' })
    console.log('WebGPU aktiv')
  } else {
    const error = await page.locator('#panel').innerText()
    expect(error).toContain('WebGPU ist nicht verfügbar')
    info.annotations.push({ type: 'Gerät', description: error })
    console.log(error)
  }
  expect(errors).toEqual([])
  expect(external).toEqual([])
})
test('Start, gespeichertes Spiel und Draufsicht zeigen die 3D-Welt', async ({ page }, info) => {
  await page.setViewportSize({ width: 1920, height: 1080 })
  await page.goto('./?renderer=webgl2')
  await expect(page.getByRole('button', { name: 'Neues Spiel' })).toBeVisible()
  await expectWorld(page)
  await page.screenshot({ path: info.outputPath('titel.jpg'), type: 'jpeg', quality: 85 })
  await page.getByRole('button', { name: 'Neues Spiel' }).click()
  await expect(page.locator('#hud')).toBeVisible()
  await expectWorld(page)
  await page.screenshot({ path: info.outputPath('startzone.jpg'), type: 'jpeg', quality: 85 })
  const canvas = page.locator('canvas')
  await canvas.evaluate((el) => { el.style.visibility = 'hidden' })
  await expect(page.locator('#hud')).toBeVisible()
  expect(await worldColors(page)).toBe(1)
  await canvas.evaluate((el) => { el.style.visibility = '' })
  await page.keyboard.press('Escape')
  await expect.poll(() => page.evaluate(() => document.pointerLockElement === null)).toBe(true)
  await page.getByRole('button', { name: 'Speichern', exact: true }).click()
  await expect(page.locator('.feedback')).toContainText('gespeichert')
  await page.reload()
  await page.getByRole('button', { name: 'Fortsetzen', exact: true }).click()
  await expectWorld(page)
  await page.keyboard.press('v')
  await expect(page.locator('#hud')).toHaveAttribute('data-view', 'overview')
  await expectWorld(page)
  const cursor = page.locator('#aim')
  const original = await cursor.boundingBox()
  await canvas.dispatchEvent('mousemove', { movementX: 45, movementY: 38 })
  await expect.poll(() => cursor.boundingBox()).not.toEqual(original)
})
// D-79 B: automated browsers start at a fixed noon; "Verlauf" in the settings lets the day run with the game tick.
test('Tageszeit: Tests starten fest am Mittag, Verlauf über die Einstellungen', async ({ page }) => {
  await page.goto('./?renderer=webgl2')
  await page.getByRole('button', { name: 'Einstellungen' }).click()
  await expect(page.getByLabel('Tageszeit')).toHaveValue('noon')
  await page.getByLabel('Tageszeit').selectOption('cycle')
  await page.getByRole('button', { name: 'Zurück', exact: true }).click()
  await page.getByRole('button', { name: 'Neues Spiel' }).click()
  await expect(page.locator('#hud')).toBeVisible()
  // A new game starts in the morning: full daylight, no work lights yet.
  await expect(page.locator('body')).toHaveAttribute('data-night', '0.00')
  await expectWorld(page)
})
