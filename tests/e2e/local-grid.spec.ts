import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test } from '@playwright/test'
import { playerControls } from '../fixtures/player'

// The v16 fixture with the player moved beside the newest smelter of the local network (cell 18, 17).
const save = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../fixtures/saves/v16-140-local-grid.json'), 'utf8'))
save.player = { x: 78, y: 1.75, z: 70, yaw: 0, pitch: 0 }

test('Ortsnetz: ein Radius-Verbraucher zeigt Ortsnetz, die Netzpriorität und eine teilweise versorgte Klasse', async ({ page }) => {
  await page.goto('./?renderer=webgl2')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const chooser = page.waitForEvent('filechooser')
  await button('Spielstand importieren').click()
  page.once('dialog', (dialog) => dialog.accept())
  await (await chooser).setFiles({
    name: 'ortsnetz.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(save)),
  })
  await button('Einstellungen').click()
  await page.getByLabel('Diagnose anzeigen').check()
  await button('Zurück').click()
  await button('Fortsetzen').click()

  const { look } = playerControls(page)
  const panel = page.locator('#panel')
  await look(74, 70, 1.2)
  await page.keyboard.press('e')
  await expect(panel).toContainText('Ortsnetz 1')
  await expect(panel).toContainText('Abgeworfen (Priorität 5)')
  await expect(panel.locator('#grid-priority')).toBeVisible()
  await expect(panel).toContainText('Priorität 5 · 44 MW · teilweise (40 von 44 MW)')
})
