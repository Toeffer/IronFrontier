import { test, expect } from '@playwright/test'
test('Katalog, gesperrte Bauaktion im Inventar und Hotbar', async ({ page }) => {
  await page.goto('./?renderer=webgl2')
  await page.getByRole('button', { name: 'Klassik · V0.9' }).click()
  await page.keyboard.press('b')
  await page.getByRole('button', { name: /Förderband/ }).click()
  await expect(page.locator('#hint')).toContainText('Förderband')
  await page.keyboard.press('Tab')
  await expect(page.locator('#panel')).toContainText('155 / 500')
  await page.keyboard.press('2')
  await expect(page.locator('#panel')).toContainText('155 / 500')
})
