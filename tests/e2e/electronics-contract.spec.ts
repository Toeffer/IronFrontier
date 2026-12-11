import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { limits } from '../../src/data/catalog'
import { decode, encode } from '../../src/persistence/schema'

const fixture = new URL('../fixtures/saves/v8-070-electronics-contract.json', import.meta.url)
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
async function load(page: Page, save: string, renderer = 'webgl2') {
  await page.goto('./?renderer=' + renderer)
  const chooser = page.waitForEvent('filechooser')
  await button(page, 'Spielstand importieren').click()
  page.once('dialog', (dialog) => dialog.accept())
  await (await chooser).setFiles({
    name: 'elektronik.json',
    mimeType: 'application/json',
    buffer: Buffer.from(save),
  })
  await expect(page.locator('.feedback')).toContainText('Import abgeschlossen')
}

test('Elektronikauftrag bleibt gespeichert, schließt über die Station ab und zeigt den Planer', async ({
  page, context,
}, testInfo) => {
  // Test supply: normal storages without outlet hold the rest of the order, each within its capacity.
  const { world, pose } = decode(readFileSync(fixture, 'utf8'))
  for (const [item, amount] of [['pcb', 100], ['computer', 20], ['controller', 10]] as const) {
    const storage = world.sorted().find((b) =>
      b.kind === 'storage' && !b.outlet &&
      Object.values(b.input).reduce((sum, n) => sum + (n ?? 0), 0) + amount <= limits.storage)!
    storage.input[item] = (storage.input[item] ?? 0) + amount
  }
  await load(page, encode(world, pose))
  await expect(page.locator('#offline')).toContainText('Offline bereit', { timeout: 45000 })
  const panel = page.locator('#panel')
  const station = async () => {
    await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
    await page.keyboard.press('e')
    await expect(panel).toHaveAttribute('data-screen', 'station')
  }
  await button(page, 'Fortsetzen').click()
  await station()
  await expect(panel.getByRole('heading', { name: 'Elektronikauftrag' })).toBeVisible()
  await expect(panel).toContainText(/Computer\s+10 \/ 30/)
  await page.screenshot({ path: testInfo.outputPath('elektronikauftrag.jpg'), type: 'jpeg', quality: 90 })
  await page.locator('#qty-computer').fill('5')
  await page.locator('[data-act="deliver-electronics/computer"]').click()
  await expect(panel).toContainText(/Computer\s+15 \/ 30/)
  await button(page, 'Zurück ins Spiel').click()
  await page.keyboard.press('Escape')
  await button(page, 'Speichern').click()
  await expect(panel.locator('.feedback')).toContainText('gespeichert')
  await context.setOffline(true)
  await page.reload()
  await button(page, 'Fortsetzen').click()
  await station()
  await expect(panel).toContainText(/Computer\s+15 \/ 30/)
  await page.locator('[data-act="deliver-electronics/computer"]').click()
  await expect(panel).toContainText(/Computer\s+30 \/ 30/)
  await page.locator('[data-act="deliver-electronics/controller"]').click()
  await expect(panel).toContainText(/Controller\s+10 \/ 10/)
  await page.locator('[data-act="deliver-electronics/pcb"]').click()
  await expect(panel.getByRole('heading', { name: 'Elektronikauftrag abgeschlossen' })).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('elektronik-abschluss.jpg'), type: 'jpeg', quality: 90 })
  await button(page, 'Weiterspielen').click()
  await expect(page.locator('#mission')).toContainText('Elektronikauftrag abgeschlossen')

  await page.keyboard.press('p')
  await page.locator('#plan-item').selectOption('computer')
  await page.locator('#plan-rate').fill('4')
  await button(page, 'Berechnen').click()
  await expect(panel.getByRole('columnheader', { name: 'Auslastung' })).toBeVisible()
  const energy = panel.getByRole('heading', { name: 'Energiebedarf' })
  await expect(energy).toBeVisible()
  await expect(panel).toContainText('Generatoren')
  await energy.scrollIntoViewIfNeeded()
  await page.screenshot({ path: testInfo.outputPath('planer-energie.jpg'), type: 'jpeg', quality: 90 })
})
