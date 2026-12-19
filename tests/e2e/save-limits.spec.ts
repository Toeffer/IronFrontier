import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { playerControls } from '../fixtures/player'

// D-81 A: at 4096 buildings the next belt is refused in preview and on click; saving, export and import keep the state.
test('Grenze von 4096 Bauwerken: Ablehnung mit Grund, Speichern, Export und Import', async ({ page }) => {
  test.setTimeout(240_000)
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await page.goto('./?renderer=webgl2')
  let chooser = page.waitForEvent('filechooser')
  await button('Spielstand importieren').click()
  page.once('dialog', (dialog) => dialog.accept())
  await (await chooser).setFiles({
    name: 'grenze.json',
    mimeType: 'application/json',
    buffer: readFileSync('tests/fixtures/saves/v23-0914-limit-4096.json'),
  })
  await expect(page.locator('.feedback')).toContainText('Import abgeschlossen')
  await button('Einstellungen').click()
  await page.getByLabel('Diagnose anzeigen').check()
  await button('Zurück').click()
  await button('Fortsetzen').click()
  const { look, click } = playerControls(page)
  await page.keyboard.press('2')
  // Cell 31,33 is free; the fixture fills the cells farthest from the start first.
  await look(126, 134, 0)
  await expect(page.locator('#hint')).toContainText('Höchstens 4096 Bauwerke')
  await expect(page.locator('#hint')).toContainText('4096 von 4096 belegt · noch 0 frei')
  await click()
  await expect(page.locator('#notice')).toContainText('Höchstens 4096 Bauwerke')
  await page.keyboard.press('Escape')
  await button('Speichern').click()
  await expect(page.locator('.feedback')).toContainText('gespeichert')
  const downloaded = page.waitForEvent('download')
  await button('JSON exportieren').click()
  const file = await downloaded
  expect(file.suggestedFilename()).toBe('iron-frontier.json')
  await expect(page.locator('.feedback')).toContainText('JSON-Export erstellt')
  await page.reload()
  await expect(button('Fortsetzen')).toBeEnabled()
  page.once('dialog', (dialog) => dialog.accept())
  chooser = page.waitForEvent('filechooser')
  await button('Spielstand importieren').click()
  await (await chooser).setFiles((await file.path())!)
  await expect(page.locator('.feedback')).toContainText('Import abgeschlossen')
  await button('Fortsetzen').click()
  await expect(page.locator('#hud')).toBeVisible()
})
