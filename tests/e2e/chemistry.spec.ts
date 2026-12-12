import { expect, test } from '@playwright/test'
import { spawn } from '../../src/core/terrain'
import { catalog, goal, type Kind } from '../../src/data/catalog'
import { electronicsTechs, energyTechs, implemented, logisticsTechs, regionTechs, settlementTechs } from '../../src/data/tech'
import { encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'

test('Chemieanlagen im Baukatalog, Raffinerie-Inspektor und Fluidplaner', async ({ page }, testInfo) => {
  const world = new SessionWorld()
  world.delivered = { ...goal }
  world.guide.enabled = false
  world.researched = implemented.filter(
    (tech) => tech !== 'industrial_chemistry' && !electronicsTechs.includes(tech) && !logisticsTechs.includes(tech) &&
      !energyTechs.includes(tech) && !settlementTechs.includes(tech) && !regionTechs.includes(tech),
  )
  function put(kind: Kind, x: number, z: number) {
    world.inventory = { ...catalog[kind].cost }
    expect(world.place({ kind, x, z, rotation: 0, left: false }, { x, z, px: 0, pz: 0, range: 0 })).toBe('ok')
    return world.at(x, z)!
  }
  const refinery = put('refinery', 78, 25)
  expect(world.setRecipe(refinery, 'refine_crude')).toBe('ok')
  refinery.job = { remaining: 150, consumed: {}, fluid: { crude_oil: 30_000 } }
  refinery.fluid = { light_oil: 20_000, heavy_oil: 10_000 }
  put('tank', 78, 28)
  put('tank', 80, 28)
  const polymer = put('polymer_plant', 74, 26)
  expect(world.setRecipe(polymer, 'make_plastic')).toBe('ok')
  world.inventory = { ...catalog.refinery.cost }

  await page.goto('./?renderer=webgl2')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const chooser = page.waitForEvent('filechooser')
  await button('Spielstand importieren').click()
  page.once('dialog', (dialog) => dialog.accept())
  await (await chooser).setFiles({
    name: 'chemie.json',
    mimeType: 'application/json',
    buffer: Buffer.from(encode(world, { ...spawn, x: 309.7, z: 104.6, yaw: Math.PI / 2, pitch: 0.13 })),
  })
  await button('Fortsetzen').click()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
  await page.screenshot({ path: testInfo.outputPath('raffinerie.png') })
  const panel = page.locator('#panel')
  await page.keyboard.press('b')
  await expect(panel.locator('[data-act="select/refinery"]')).toBeEnabled()
  await expect(panel.locator('[data-act="select/polymer_plant"]')).toBeEnabled()
  await expect(panel.locator('[data-act="select/chemical_plant"]')).toBeDisabled()
  await expect(panel.locator('[data-act="select/chemical_plant"]')).toContainText('Industriechemie')
  await button('Zurück ins Spiel').click()
  await page.keyboard.press('e')
  await expect(panel.getByRole('heading', { name: 'Raffinerie' })).toBeVisible()
  await expect(panel.getByRole('heading', { name: 'Fluidanschlüsse' })).toBeVisible()
  await expect(panel.locator('tr', { hasText: 'Eingang 1' })).toContainText('Rohöl')
  await expect(panel.locator('tr', { hasText: 'Ausgang 1' })).toContainText('Leichtöl')
  await expect(panel.locator('tr', { hasText: 'Ausgang 2' })).toContainText('Schweröl')
  await expect(panel.locator('tr', { hasText: 'Ausgang 2' })).toContainText('20 L/min')
  await expect(panel).toContainText('In der laufenden Charge · Rohöl 30 L')
  await button('Brennstoff raffinieren').click()
  await expect(panel.locator('.feedback')).toContainText('Fluid zuerst ablassen')
  await expect(button('✓ Rohöl destillieren')).toBeVisible()

  await button('Zurück ins Spiel').click()
  await page.keyboard.press('p')
  await expect(panel).toHaveAttribute('data-screen', 'statistics')
  await page.locator('#stats-item').selectOption('light_oil')
  await button('Filter anwenden').click()
  await expect(panel.locator('tr', { hasText: 'Rohöl destillieren' }).first()).toContainText('Leichtöl 40 L')
  await page.locator('#plan-item').selectOption('plastic')
  await page.locator('#plan-rate').fill('20')
  await button('Berechnen').click()
  await expect(panel).toContainText('Rohöl 60 L/min · 1 Pumpen')
  await expect(panel).toContainText('Restfluid 10 L/min')
  await page.locator('#plan-item').selectOption('fuel')
  await page.locator('#plan-alt-heavy_oil').selectOption('recover_residue')
  await button('Berechnen').click()
  await expect(panel.locator('tr', { hasText: 'Restfluid aufbereiten' })).toBeVisible()
})
