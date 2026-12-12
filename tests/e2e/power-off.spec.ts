import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test, type Page } from '@playwright/test'
import { spawn } from '../../src/core/terrain'
import { decode, encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'
import { playerControls } from '../fixtures/player'

const v4 = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../fixtures/saves/v4-030-phase-a.json'), 'utf8')

// Imports the save as the player would, with the diagnostics on so the look helper can read the pose.
async function openSave(page: Page, world: SessionWorld) {
  await page.goto('./?renderer=webgl2')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const chooser = page.waitForEvent('filechooser')
  await button('Spielstand importieren').click()
  page.once('dialog', (dialog) => dialog.accept())
  await (await chooser).setFiles({
    name: 'vom-netz.json',
    mimeType: 'application/json',
    buffer: Buffer.from(encode(world, { ...spawn, yaw: 0 })),
  })
  await button('Einstellungen').click()
  await page.getByLabel('Diagnose anzeigen').check()
  await button('Zurück').click()
  await button('Fortsetzen').click()
  const { look } = playerControls(page)
  await look(126, 130, 1.2)
  await page.keyboard.press('e')
  return { button, panel: page.locator('#panel') }
}

test('Maschinenmenü nimmt ein Gebäude vom Netz und setzt es wieder ans Netz', async ({ page }) => {
  const world = new SessionWorld()
  const aim = { x: 31, z: 32, range: 6, px: 133, pz: 130 }
  expect(world.place({ x: 31, z: 32, rotation: 0, left: false, kind: 'constructor' }, aim)).toBe('ok')
  world.guide.enabled = false
  const { button, panel } = await openSave(page, world)
  await expect(panel).toHaveAttribute('data-screen', 'machine')

  await button('Vom Netz nehmen').click()
  await expect(panel.locator('.feedback')).toContainText('Vom Netz genommen')
  await expect(button('Wieder ans Netz')).toBeVisible()

  await button('Wieder ans Netz').click()
  await expect(panel.locator('.feedback')).toContainText('Wieder am Netz')
  await expect(button('Vom Netz nehmen')).toBeVisible()
})

test('Forschungsstation zeigt den Status und lässt sich vom Netz nehmen und zurückholen', async ({ page }) => {
  const world = decode(v4).world
  world.guide.enabled = false
  world.inventory = { iron_plate: 50, iron_rod: 50, copper_wire: 50 }
  const aim = { x: 31, z: 32, range: 6, px: 133, pz: 130 }
  expect(world.place({ x: 31, z: 32, rotation: 0, left: false, kind: 'research_lab' }, aim)).toBe('ok')
  const { button, panel } = await openSave(page, world)
  await expect(panel).toHaveAttribute('data-screen', 'research')

  await button('Vom Netz nehmen').click()
  await expect(panel).toContainText('Vom Netz genommen')
  await expect(panel.locator('.feedback')).toContainText('Vom Netz genommen')
  await expect(button('Wieder ans Netz')).toBeVisible()
  // D-57: an off lab must not claim power.
  await expect(panel).not.toContainText('Strom anliegend')

  await button('Wieder ans Netz').click()
  await expect(panel.locator('.feedback')).toContainText('Wieder am Netz')
  await expect(button('Vom Netz nehmen')).toBeVisible()
  await expect(panel).not.toContainText('Vom Netz genommen')
})
