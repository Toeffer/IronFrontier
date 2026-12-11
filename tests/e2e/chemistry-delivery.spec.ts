import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { decode, encode } from '../../src/persistence/schema'
import { playerControls } from '../fixtures/player'

const fixture = new URL('../fixtures/saves/v7-060-chemistry-delivery.json', import.meta.url)
const raw = readFileSync(fixture, 'utf8')
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
async function load(page: Page, save: string, renderer = 'webgl2') {
  await page.goto('./?renderer=' + renderer)
  const chooser = page.waitForEvent('filechooser')
  await button(page, 'Spielstand importieren').click()
  page.once('dialog', (dialog) => dialog.accept())
  await (await chooser).setFiles({
    name: 'chemie.json',
    mimeType: 'application/json',
    buffer: Buffer.from(save),
  })
  await expect(page.locator('.feedback')).toContainText('Import abgeschlossen')
}

test('Chemielieferung bleibt offline erhalten und schließt über das Stationsmenü ab', async ({
  page, context,
}, testInfo) => {
  await load(page, raw)
  await expect(page.locator('#offline')).toContainText('Offline bereit', { timeout: 45000 })
  const panel = page.locator('#panel')
  const station = async () => {
    await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
    await page.keyboard.press('e')
    await expect(panel).toHaveAttribute('data-screen', 'station')
  }
  await button(page, 'Fortsetzen').click()
  await station()
  await expect(panel).toContainText(/Kunststoff\s+40 \/ 100/)
  await expect(panel).toContainText('15,5 L / 100 L')
  await page.screenshot({ path: testInfo.outputPath('chemieauftrag.jpg'), type: 'jpeg', quality: 90 })
  await page.locator('#qty-fuel').fill('12.345')
  await page.locator('[data-act="deliver-fuel"]').click()
  await expect(panel).toContainText('27,845 L / 100 L')
  await button(page, 'Zurück ins Spiel').click()
  await page.keyboard.press('Escape')
  await button(page, 'Speichern').click()
  await expect(panel.locator('.feedback')).toContainText('gespeichert')
  await context.setOffline(true)
  await page.reload()
  await button(page, 'Fortsetzen').click()
  await station()
  await expect(panel).toContainText('27,845 L / 100 L')
  await page.locator('[data-act="deliver-polymer/plastic"]').click()
  await page.locator('[data-act="deliver-polymer/rubber"]').click()
  await page.locator('[data-act="deliver-fuel"]').click()
  await expect(panel.getByRole('heading', { name: 'Chemieauftrag abgeschlossen' })).toBeVisible()
  await expect(panel).toContainText('Kautschuk 50/50')
  await page.screenshot({ path: testInfo.outputPath('chemie-abschluss.jpg'), type: 'jpeg', quality: 90 })
  await button(page, 'Weiterspielen').click()
  await expect(page.locator('#mission')).toContainText('Elektronikauftrag · Leiterplatten 0/100')
})

test('Chemieanlage und Rohrinfrastruktur sind in der Ostregion sichtbar', async ({ page }, testInfo) => {
  const { world, pose } = decode(raw)
  await page.setViewportSize({ width: 1920, height: 1080 })
  const x = 299, z = 99
  await load(page, encode(world, { ...pose, x, z, yaw: Math.atan2(321 - x, 114 - z), pitch: 0.02 }), 'webgpu')
  await button(page, 'Einstellungen').click()
  await page.getByLabel('Diagnose anzeigen').check()
  await expect(page.locator('#graphics-info')).toContainText('Aktive Grafik · WebGPU')
  await button(page, 'Zurück').click()
  await button(page, 'Fortsetzen').click()
  const player = playerControls(page)
  await expect.poll(async () => (await player.pose()).x).toBeCloseTo(x, 0)
  await page.screenshot({ path: testInfo.outputPath('chemiefabrik.jpg'), type: 'jpeg', quality: 90 })
  await page.keyboard.press('v')
  await expect(page.locator('#hud')).toHaveAttribute('data-view', 'overview')
  await page.screenshot({ path: testInfo.outputPath('chemiefabrik-draufsicht.jpg'), type: 'jpeg', quality: 90 })
  await page.keyboard.press('p')
  await page.locator('#stats-item').selectOption('crude_oil')
  await button(page, 'Filter anwenden').click()
  const panel = page.locator('#panel')
  await expect(panel.getByRole('heading', { name: 'Stoffbilanz · Fluide' })).toBeVisible()
  await expect(panel.getByRole('row', { name: /Ölpumpe.*Rohöl/ }).first()).toBeVisible()
  const balance = panel.getByRole('table').filter({ hasText: 'Saldo (L/min)' })
  await expect(balance.getByRole('row', { name: /Rohöl/ }).getByRole('cell').nth(1))
    .toContainText(/[1-9]/, { timeout: 15000 })
})
