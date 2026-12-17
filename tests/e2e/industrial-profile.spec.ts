import { test, expect } from '@playwright/test'
import { spawn } from '../../src/core/terrain'
import { encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'

for (const profile of ['legacy', 'industrial'] as const) {
  test(`Werkstatt und erneutes Laden verwenden dasselbe Regelprofil – ${profile}`, async ({ page }) => {
    const world = new SessionWorld(true, profile)
    world.work.stage = 3
    world.inventory = { iron_ingot: 1 }
    const industrial = profile === 'industrial'
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    await page.goto('./?renderer=webgl2')
    const chooser = page.waitForEvent('filechooser')
    await button('Spielstand importieren').click()
    page.once('dialog', (dialog) => dialog.accept())
    await (await chooser).setFiles({
      name: profile + '.json', mimeType: 'application/json', buffer: Buffer.from(encode(world, spawn)),
    })
    await expect(page.locator('.feedback')).toContainText('Import abgeschlossen')
    await button('Fortsetzen').click()
    await page.keyboard.press('Tab')
    const plate = page.locator('[data-act="work/make_plate"]')
    await expect(plate).toContainText((industrial ? '1' : '2') + ' × Eisenbarren')
    await expect(plate).toBeEnabled({ enabled: industrial })
    const rod = page.locator('[data-act="work/make_rod"]')
    await expect(rod).toContainText((industrial ? '5' : '1') + ' × Eisenstange')
    await rod.click()
    const stock = page.locator('#panel dt').filter({ hasText: /^Eisenstange$/ }).locator('..').locator('dd')
    await expect(stock).toHaveText(industrial ? '5' : '1', { timeout: 15000 })
    await button('Zurück ins Spiel').click()
    await page.keyboard.press('Escape')
    await button('Speichern').click()
    await expect(page.locator('.feedback')).toContainText('gespeichert')
    await page.reload()
    await button('Fortsetzen').click()
    await page.keyboard.press('Escape')
    await expect(page.locator('#panel')).toContainText('Regelprofil ' + (industrial ? 'Industrie' : 'Foundations'))
    await button('Fortsetzen').click()
    await page.keyboard.press('Tab')
    await expect(stock).toHaveText(industrial ? '5' : '1')
  })
}
