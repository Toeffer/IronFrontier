import { test, expect } from '@playwright/test'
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
    await page.waitForTimeout(600)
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
test('Titelbild und Spielansicht stammen aus dem laufenden Build', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 })
  await page.goto('./?renderer=webgl2')
  await expect(page.getByRole('button', { name: 'Neues Spiel' })).toBeVisible()
  await page.waitForTimeout(500)
  await page.screenshot({ path: 'docs/screenshots/titel.jpg', type: 'jpeg', quality: 85 })
  await page.getByRole('button', { name: 'Neues Spiel' }).click()
  await expect(page.locator('#hud')).toBeVisible()
  await page.waitForTimeout(400)
  await page.screenshot({ path: 'docs/screenshots/startzone.jpg', type: 'jpeg', quality: 85 })
})
