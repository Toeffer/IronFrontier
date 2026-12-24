import { test, expect } from '@playwright/test'
test('Speichern, Export, Fortsetzen und Import behalten den gültigen Slot', async ({ page }) => {
  await page.goto('./?renderer=webgl2')
  await page.getByRole('button', { name: 'Neues Spiel' }).click()
  await expect(page.locator('#hud')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Speichern', exact: true }).click()
  await expect(page.locator('.feedback')).toContainText('gespeichert')
  const downloaded = page.waitForEvent('download')
  await page.getByRole('button', { name: 'JSON exportieren' }).click()
  const file = await downloaded
  expect(file.suggestedFilename()).toBe('iron-frontier.json')
  await page.reload()
  await expect(page.getByRole('button', { name: 'Fortsetzen' })).toBeEnabled()
  let chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Spielstand importieren' }).click()
  await (await chooser).setFiles('tests/fixtures/invalid-save.json')
  await expect(page.locator('.feedback')).toContainText('Import fehlgeschlagen')
  await expect(page.getByRole('button', { name: 'Fortsetzen' })).toBeEnabled()
  chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Spielstand importieren' }).click()
  await (await chooser).setFiles((await file.path())!)
  await expect(page.locator('.feedback')).toContainText('Import abgeschlossen')
  await page.getByRole('button', { name: 'Fortsetzen' }).click()
  await expect(page.locator('#hud')).toBeVisible()
})
test('Gesperrte Datenbank erlaubt neues Spiel und Export', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, 'indexedDB', {
      get() {
        throw Error('Storage gesperrt')
      },
    }),
  )
  await page.goto('./?renderer=webgl2')
  await expect(page.locator('.feedback')).toContainText('gesperrt')
  await page.getByRole('button', { name: 'Neues Spiel' }).click()
  await expect(page.locator('#hud')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Speichern', exact: true }).click()
  await expect(page.locator('.feedback')).toContainText('Speichern fehlgeschlagen')
  await expect(page.getByRole('button', { name: 'JSON exportieren' })).toBeEnabled()
})
