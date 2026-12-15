import { expect, test } from '@playwright/test'
import { spawn } from '../../src/core/terrain'
import { encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'
import { playerControls } from '../fixtures/player'

test('Biomassegenerator ohne Forschung verkabeln, starten und trennen', async ({ page }, info) => {
  const w = new SessionWorld(true)
  w.guide.enabled = false
  w.inventory = { iron_plate: 20, iron_rod: 12, copper_wire: 12, biomass: 2 }
  for (const [kind, x, z] of [['generator', 31, 30], ['power_pole', 33, 31], ['constructor', 31, 32]] as const) {
    expect(w.place({ x, z, kind, rotation: 0, left: false },
      { x, z, px: spawn.x, pz: spawn.z, range: 8 })).toBe('ok')
  }
  await page.goto('./?renderer=webgl2')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const panel = page.locator('#panel')
  const chooser = page.waitForEvent('filechooser')
  await button('Spielstand importieren').click()
  page.once('dialog', (d) => d.accept())
  await (await chooser).setFiles({
    name: 'biomasse.json', mimeType: 'application/json', buffer: Buffer.from(encode(w, spawn)),
  })
  await button('Einstellungen').click()
  await page.getByLabel('Diagnose anzeigen').check()
  await button('Zurück').click()
  await button('Fortsetzen').click()
  const { look, click } = playerControls(page)
  await look(126, 122, 1.2)
  await page.keyboard.press('e')
  await expect(panel).toContainText('Ohne Leitung')
  await button('Biomasse nachfüllen').click()
  await expect(panel).toContainText('2 / 30 Biomasse')
  await button('Zurück ins Spiel').click()
  await page.keyboard.press('b')
  await page.locator('[data-act="select-line"]').click()
  async function cable(z: number) {
    await look(134, 126, 1.2)
    await click()
    await look(126, z, 1.2)
    await expect(page.locator('#hint')).toContainText('2 × Kupferdraht')
    await click()
  }
  await cable(122)
  await cable(130)
  await page.keyboard.press('e')
  await expect(panel).toContainText('4 / 15 MW')
  await button('Zurück ins Spiel').click()
  await look(126, 122, 1.2)
  await page.screenshot({ path: info.outputPath('biomasse.jpg') })
  await page.keyboard.press('e')
  await expect(panel).toContainText('Liefert Strom')
  await expect(panel).toContainText('1 / 30 Biomasse')
  await button('Zurück ins Spiel').click()
  await cable(122)
  await page.keyboard.press('e')
  await expect(panel).toContainText('Ohne Leitung')
})
