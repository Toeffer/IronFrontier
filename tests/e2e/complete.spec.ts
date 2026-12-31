import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test } from '@playwright/test'
import { playerControls } from '../fixtures/player'

const save = join(dirname(fileURLToPath(import.meta.url)), '../fixtures/saves/v6-050-phase-c-delivery.json')

test('Letzte Lieferung von Phase C beendet die Fabrik und das freie Spiel bleibt im Schichtbuch', async ({ page }) => {
  const renderer = process.env.IRON_FRONTIER_FOLLOWUP_RENDERER === 'webgpu' ? 'webgpu' : 'webgl2'
  await page.goto('./?renderer=' + renderer)
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const chooser = page.waitForEvent('filechooser')
  await button('Spielstand importieren').click()
  await (await chooser).setFiles({
    name: 'v6-050-phase-c-delivery.json',
    mimeType: 'application/json',
    buffer: readFileSync(save),
  })
  await expect(page.locator('.feedback')).toContainText('Import abgeschlossen')
  await button('Einstellungen').click()
  await page.getByLabel('Diagnose anzeigen').check()
  await button('Zurück').click()
  await expect(page.locator('#offline')).toContainText('Offline bereit', { timeout: 45000 })
  await button('Fortsetzen').click()
  const { look } = playerControls(page)
  const panel = page.locator('#panel')
  async function station() {
    await look(118, 126, 1.3)
    await page.keyboard.press('e')
    await expect(panel).toHaveAttribute('data-screen', 'station')
  }

  await station()
  await page.locator('#qty-electric_motor').fill('30')
  await panel.locator('[data-act="deliver-phase/electric_motor"]').click()
  await expect(panel).toHaveAttribute('data-screen', 'complete')
  await expect(panel).toContainText('Fabrik vollendet')
  await button('Weiterspielen').click()
  await expect(panel).toBeHidden()
  await station()
  // Befund 8 (D-100, Z6): nach Phase C wartet der Chemieauftrag; „Freies Spiel“ steht erst, wenn kein Auftrag mehr offen ist.
  await expect(panel.getByRole('heading', { name: 'Chemieauftrag', exact: true })).toBeVisible()
  await expect(panel.getByRole('heading', { name: 'Alle Phasen abgeschlossen', exact: true })).toBeVisible()
  await expect(panel).not.toContainText('Freies Spiel')
})
