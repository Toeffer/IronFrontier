import { expect, test } from '@playwright/test'
import { fileURLToPath } from 'node:url'

const fixture = fileURLToPath(new URL('../fixtures/saves/v18-180-settlement-goal.json', import.meta.url))

test('Siedlungsauftrag schließt ab, speichert und lässt weiterspielen', async ({ page }, testInfo) => {
  await page.goto('./?renderer=webgl2')
  const chooser = page.waitForEvent('filechooser')
  page.on('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Spielstand importieren' }).click()
  await (await chooser).setFiles(fixture)
  await page.getByRole('button', { name: 'Fortsetzen', exact: true }).click()
  await expect(page.locator('#mission')).toContainText('9/10 volle Minuten')
  await page.keyboard.press('e')
  await expect(page.locator('#hub-status')).toContainText('Vorratsreichweite')
  await page.screenshot({ path: testInfo.outputPath('siedlungsversorgung.png') })
  await expect(page.getByRole('heading', { name: 'Siedlungsauftrag abgeschlossen' })).toBeVisible({ timeout: 15_000 })
  await page.screenshot({ path: testInfo.outputPath('siedlungsabschluss.png') })
  await page.getByRole('button', { name: 'Weiterspielen' }).click()
  await expect(page.locator('#mission')).toContainText('Siedlungsauftrag abgeschlossen')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Speichern', exact: true }).click()
  await expect(page.locator('.feedback')).toContainText('gespeichert')
  await page.reload()
  await page.getByRole('button', { name: 'Fortsetzen', exact: true }).click()
  await expect(page.locator('#mission')).toContainText('Siedlungsauftrag abgeschlossen')
})
