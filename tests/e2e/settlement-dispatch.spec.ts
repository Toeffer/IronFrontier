import { expect, test } from '@playwright/test'
import { fileURLToPath } from 'node:url'

const fixture = fileURLToPath(new URL('../fixtures/saves/v18-175-settlement-dispatch.json', import.meta.url))

test('Hub ordnet eine Lieferstrecke zu und startet die Notversorgung', async ({ page }) => {
  await page.goto('./?renderer=webgl2')
  const chooser = page.waitForEvent('filechooser')
  page.on('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Spielstand importieren' }).click()
  await (await chooser).setFiles(fixture)
  await page.getByRole('button', { name: 'Fortsetzen', exact: true }).click()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
  await page.keyboard.press('e')
  await page.locator('#settlement-route-food').selectOption('1')
  await page.locator('#settlement-priority-food').selectOption('2')
  await page.locator('[data-act="settlement-route/food"]').click()
  await expect(page.locator('.feedback')).toContainText('Lieferstrecke gespeichert')
  await expect(page.locator('#settlement-priority-food')).toHaveValue('2')
  await page.locator('[data-act="settlement-emergency/food"]').click()
  await expect(page.locator('.feedback')).toContainText('Notversorgung beauftragt')
  await expect(page.locator('#shipping-food')).toContainText(/Beladen|Fahrt/)
})
