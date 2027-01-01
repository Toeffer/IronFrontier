import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { decode, encode } from '../../src/persistence/schema'

test('Energieauftrag liefert Teilmengen und bleibt nach dem Speichern erhalten', async ({ page }, testInfo) => {
  const { world, pose } = decode(readFileSync(new URL('../fixtures/saves/v13-120-energy-materials.json', import.meta.url), 'utf8'))
  world.electronics.delivered = { pcb: 100, computer: 30, controller: 10 }
  const stationPose = { ...pose, x: 121.5, z: 126, yaw: -Math.PI / 2 }
  await page.goto('./?renderer=webgl2')
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Spielstand importieren', exact: true }).click()
  await (await chooser).setFiles({ name: 'energie.json', mimeType: 'application/json', buffer: Buffer.from(encode(world, stationPose)) })
  await page.getByRole('button', { name: 'Fortsetzen', exact: true }).click()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
  await page.keyboard.press('e')
  const panel = page.locator('#panel')
  await expect(panel.getByRole('heading', { name: 'Energieauftrag', exact: true })).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('energieauftrag-720.png') })
  await panel.locator('#qty-advanced_alloy').fill('20')
  await panel.locator('[data-act="deliver-energy/advanced_alloy"]').click()
  await expect(panel).toContainText(/Legierungsmodul\s+20 \/ 50/)
  await page.getByRole('button', { name: 'Zurück ins Spiel', exact: true }).click()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Speichern', exact: true }).click()
  await expect(panel.locator('.feedback')).toContainText('gespeichert')
  await page.reload()
  await page.getByRole('button', { name: 'Fortsetzen', exact: true }).click()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
  await page.keyboard.press('e')
  await expect(panel).toContainText(/Legierungsmodul\s+20 \/ 50/)
  await panel.locator('[data-act="deliver-energy/advanced_alloy"]').click()
  await panel.locator('[data-act="deliver-energy/battery"]').click()
  await expect(panel.getByRole('heading', { name: 'Energieauftrag abgeschlossen' })).toBeVisible()
  await page.setViewportSize({ width: 1920, height: 1080 })
  await page.screenshot({ path: testInfo.outputPath('energieabschluss-1080.png') })
  // D-111: the supply hub is still locked, so the station names the research on the way to it.
  await page.getByRole('button', { name: 'Weiterspielen', exact: true }).click()
  await expect(page.locator('#hud')).toBeVisible()
  await page.keyboard.press('e')
  await expect(panel).toContainText('Depots erforschen (für Siedlungsversorgung)')
})
