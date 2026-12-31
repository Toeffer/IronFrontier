import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { spawn } from '../../src/core/terrain'
import { decode, encode } from '../../src/persistence/schema'

const saved = readFileSync(new URL('../fixtures/saves/v17-170-settlement-chain.json', import.meta.url), 'utf8')

for (const kind of ['supply_hub', 'housing_module'] as const) {
  test('Siedlung: Gebäudeinspektor und Rückkehr ins Spiel · ' + kind, async ({ page }) => {
    const world = decode(saved).world
    const b = world.sorted().find((building) => building.kind === kind)!
    await page.goto('./?renderer=webgl2')
    const chooser = page.waitForEvent('filechooser')
    await page.getByRole('button', { name: 'Spielstand importieren', exact: true }).click()
    page.on('dialog', (dialog) => dialog.accept())
    await (await chooser).setFiles({
      name: 'siedlung.json',
      mimeType: 'application/json',
      buffer: Buffer.from(encode(world, {
        ...spawn, x: (b.x + (kind === 'supply_hub' ? 1.5 : 2)) * 4 + (kind === 'supply_hub' ? 0 : 1.5),
        z: (b.z + (kind === 'supply_hub' ? 3 : 1)) * 4 + (kind === 'supply_hub' ? 1.5 : 0),
        yaw: kind === 'supply_hub' ? Math.PI : -Math.PI / 2, pitch: 0.45,
      })),
    })
    await page.getByRole('button', { name: 'Fortsetzen', exact: true }).click()
    await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
    await page.keyboard.press('e')
    const panel = page.locator('#panel')
    await expect(panel).toContainText(kind === 'supply_hub' ? 'Siedlung Ostregion' : '50 Plätze')
    await expect(panel).toContainText(kind === 'supply_hub' ? 'Trinkwasser' : 'zählt zur Siedlung Ostregion')
    await page.keyboard.press('Escape')
    await expect(panel).toBeHidden()
  })
}

test('D-105: der Hub zeigt den Wechsel von Kohle zu Wärmepumpen', async ({ page }) => {
  const { world } = decode(readFileSync(new URL('../../docs/zivilisation/spielstaende/stadt.json', import.meta.url), 'utf8'))
  const hub = world.sorted().find((b) => b.kind === 'supply_hub')!
  hub.input.heat_pump = 3
  Object.assign(world.settlements[0], { population: 200, heatPumps: 5 })
  const m = world.spec.cellMeters
  await page.goto('./?renderer=webgl2')
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Spielstand importieren', exact: true }).click()
  page.on('dialog', (dialog) => dialog.accept())
  await (await chooser).setFiles({
    name: 'stadt.json', mimeType: 'application/json',
    buffer: Buffer.from(encode(world, { ...spawn, x: (hub.x + 1.5) * m, z: hub.z * m - 1.5, yaw: 0, pitch: 0.2 })),
  })
  await page.getByRole('button', { name: 'Fortsetzen', exact: true }).click()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
  await page.keyboard.press('e')
  const panel = page.locator('#panel')
  await expect(panel).toContainText('Heizung · Wärmepumpen für 50 von 200 Einwohnern · Strom dafür 500 kW')
  await expect(panel).toContainText('Vorrat 3, der Hub baut jede Minute mit vollem Strom eine ein.')
  await expect(panel.locator('tr', { hasText: 'Kohle' })).toContainText('45/min')
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT })
})

test('D-107: fehlt der Siedlung Kohle, ist das die erste Warnung im Spielbild und in der Statistik', async ({ page }) => {
  const { world, pose } = decode(readFileSync(new URL('../../docs/zivilisation/spielstaende/stadt.json', import.meta.url), 'utf8'))
  world.settlements[0].last!.coal = 50
  await page.goto('./?renderer=webgl2')
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Spielstand importieren', exact: true }).click()
  page.on('dialog', (dialog) => dialog.accept())
  await (await chooser).setFiles({ name: 'stadt.json', mimeType: 'application/json', buffer: Buffer.from(encode(world, pose)) })
  await page.getByRole('button', { name: 'Fortsetzen', exact: true }).click()
  await expect(page.locator('#warnings')).toContainText('Warnungen · Siedlung fehlt Kohle')
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT })
  await page.keyboard.press('p')
  const row = page.locator('#panel tr', { hasText: 'Siedlung fehlt Kohle' })
  await expect(row).toContainText('Versorgungshub')
  await row.getByRole('button', { name: 'Zeigen', exact: true }).click()
  await expect(page.locator('#panel .feedback')).toContainText(/Versorgungshub · \d+ m /)
  // Der Maschinenfilter gilt auch für diese Zeile.
  await page.locator('#stats-kind').selectOption('smelter')
  await page.getByRole('button', { name: 'Filter anwenden', exact: true }).click()
  await expect(row).toHaveCount(0)
})
