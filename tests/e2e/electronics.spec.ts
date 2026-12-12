import { expect, test } from '@playwright/test'
import { spawn } from '../../src/core/terrain'
import { catalog, goal, type Kind } from '../../src/data/catalog'
import { energyTechs, implemented, logisticsTechs, regionTechs, settlementTechs } from '../../src/data/tech'
import { encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'

test('Elektronikmaschinen im Baukatalog, Halbleiterfertiger-Inspektor und Planer', async ({ page }, testInfo) => {
  const world = new SessionWorld()
  world.delivered = { ...goal }
  world.guide.enabled = false
  world.researched = implemented.filter(
    (tech) => tech !== 'computing' && tech !== 'programmable_control' && !logisticsTechs.includes(tech) &&
      !energyTechs.includes(tech) && !settlementTechs.includes(tech) && !regionTechs.includes(tech),
  )
  function put(kind: Kind, x: number, z: number) {
    world.inventory = { ...catalog[kind].cost }
    expect(world.place({ kind, x, z, rotation: 0, left: false }, { x, z, px: 0, pz: 0, range: 0 })).toBe('ok')
    return world.at(x, z)!
  }
  const fab = put('semiconductor_fab', 81, 23)
  expect(world.setRecipe(fab, 'make_semiconductor')).toBe('ok')
  fab.input = { silicon_wafer: 4 }
  put('tank', 82, 22)
  world.at(82, 22)!.fluid = { acid: 200_000 }
  world.inventory = { ...catalog.semiconductor_fab.cost }

  await page.goto('./?renderer=webgl2')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const chooser = page.waitForEvent('filechooser')
  await button('Spielstand importieren').click()
  page.once('dialog', (dialog) => dialog.accept())
  await (await chooser).setFiles({
    name: 'elektronik.json',
    mimeType: 'application/json',
    buffer: Buffer.from(encode(world, { ...spawn, x: 321.7, z: 96, yaw: Math.PI / 2, pitch: 0.13 })),
  })
  await button('Fortsetzen').click()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
  const panel = page.locator('#panel')
  await page.keyboard.press('b')
  await expect(panel.locator('[data-act="select/silicon_furnace"]')).toBeEnabled()
  await expect(panel.locator('[data-act="select/wafer_station"]')).toBeEnabled()
  await expect(panel.locator('[data-act="select/semiconductor_fab"]')).toBeEnabled()
  await expect(panel.locator('[data-act="select/pcb_line"]')).toBeEnabled()
  await expect(panel.locator('[data-act="select/electronics_assembler"]')).toBeDisabled()
  await expect(panel.locator('[data-act="select/electronics_assembler"]')).toContainText('Rechentechnik')
  await expect(panel.locator('[data-act="select/signal_sensor"]')).toBeDisabled()
  await expect(panel.locator('[data-act="select/signal_sensor"]')).toContainText('Programmierbare Steuerung')
  await expect(panel.locator('[data-act="select/signal_controller"]')).toBeDisabled()
  await button('Zurück ins Spiel').click()
  await page.keyboard.press('e')
  await expect(panel.getByRole('heading', { name: 'Halbleiterfertiger' })).toBeVisible()
  await expect(panel.getByRole('heading', { name: 'Fluidanschlüsse' })).toBeVisible()
  await expect(panel.locator('tr', { hasText: 'Eingang 1' })).toContainText('Säure')
  await page.screenshot({ path: testInfo.outputPath('halbleiterfertiger.png') })

  await button('Zurück ins Spiel').click()
  await page.keyboard.press('p')
  await expect(panel).toHaveAttribute('data-screen', 'statistics')
  await page.locator('#plan-item').selectOption('pcb')
  await page.locator('#plan-rate').fill('10')
  await button('Berechnen').click()
  await expect(panel).toContainText('Halbleiter ätzen')
  await expect(panel).toContainText('Säure ansetzen')
  await expect(panel).toContainText('Quarz')
  await expect(panel.locator('li', { hasText: 'Quarz' })).toContainText('5/min')
})
