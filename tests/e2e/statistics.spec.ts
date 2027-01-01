import { expect, test } from '@playwright/test'
import { spawn } from '../../src/core/terrain'
import { catalog } from '../../src/data/catalog'
import { encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'

test('Produktionsstatistik zeigt Rezepte, wechselt das Fenster und rechnet den Planer', async ({ page }) => {
  const world = new SessionWorld()
  const aim = { x: 31, z: 32, range: 6, px: 133, pz: 130 }
  expect(world.place({ x: 31, z: 32, rotation: 0, left: false, kind: 'smelter' }, aim)).toBe('ok')
  world.setRecipe(world.at(31, 32)!, 'smelt_iron')
  world.inventory = { ...catalog.generator.cost }
  expect(world.place({ x: 31, z: 34, rotation: 0, left: false, kind: 'generator' }, { ...aim, z: 34 })).toBe('ok')
  world.guide.enabled = false
  await page.goto('./?renderer=webgl2')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const chooser = page.waitForEvent('filechooser')
  await button('Spielstand importieren').click()
  await (await chooser).setFiles({
    name: 'statistik.json',
    mimeType: 'application/json',
    buffer: Buffer.from(encode(world, { ...spawn, yaw: 0 })),
  })
  await button('Fortsetzen').click()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
  await page.waitForTimeout(3000)

  await page.keyboard.press('p')
  const panel = page.locator('#panel')
  await expect(panel).toHaveAttribute('data-screen', 'statistics')
  await expect(panel.locator('h1')).toHaveText('Produktionsstatistik')
  await expect(panel.locator('table.stats').nth(1).locator('tr', { hasText: 'Eisen schmelzen' })).toBeVisible()
  await expect(panel).toContainText('Anlauf')
  // D-111: the blocks of the power networks must not be wider than the panel.
  await expect(panel.getByRole('heading', { name: /^Netz \d/ })).toBeVisible()
  expect(await panel.locator('section').evaluate((e) => e.scrollWidth - e.clientWidth)).toBe(0)

  await button('5 min').click()
  await expect(button('✓ 5 min')).toBeVisible()
  await expect(panel.locator('table.stats').nth(1).locator('tr', { hasText: 'Eisen schmelzen' })).toBeVisible()

  await page.locator('#stats-kind').selectOption('smelter')
  await button('Filter anwenden').click()
  await expect(page.locator('#stats-kind')).toHaveValue('smelter')
  await expect(panel.locator('table.stats').nth(1).locator('tr', { hasText: 'Eisen schmelzen' })).toBeVisible()

  await button('Berechnen').click()
  await expect(panel.locator('tr', { hasText: 'Stahl kochen' })).toContainText('1,50')
  await expect(panel).toContainText('Eisenerz 60/min · 2 Miner')
})
