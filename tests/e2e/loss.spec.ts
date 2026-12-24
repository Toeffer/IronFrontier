import { test, expect } from '@playwright/test'
test('Kontextverlust pausiert das Spiel und lässt Export und Speichern zu', async ({ page }) => {
  await page.goto('./?renderer=webgl2')
  await page.getByRole('button', { name: 'Neues Spiel' }).click()
  await expect(page.locator('#hud')).toBeVisible()
  await page.evaluate(() => {
    const gl = document.querySelector('canvas')!.getContext('webgl2')!
    gl.getExtension('WEBGL_lose_context')!.loseContext()
  })
  await expect(page.locator('.feedback')).toContainText('Grafikkontext verloren')
  await expect.poll(() => page.evaluate(() => document.pointerLockElement === null)).toBe(true)
  await page.getByRole('button', { name: 'Speichern', exact: true }).click()
  await expect(page.locator('.feedback')).toContainText('gespeichert')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'JSON exportieren' }).click()
  expect((await download).suggestedFilename()).toBe('iron-frontier.json')
})
