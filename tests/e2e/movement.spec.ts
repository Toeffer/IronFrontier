import { test, expect } from '@playwright/test'
test('Mausfreigabe, Bewegung und Fokusverlust', async ({ page }) => {
  await page.goto('./?renderer=webgl2')
  await page.getByRole('button', { name: 'Neues Spiel' }).click()
  await expect(page.locator('#hud')).toBeVisible()
  await page.keyboard.down('w')
  await page.keyboard.press('Space')
  await page.waitForTimeout(300)
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await expect(page.getByRole('button', { name: 'Fortsetzen', exact: true })).toBeVisible()
  await page.keyboard.up('w')
})
