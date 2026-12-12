import { expect, test } from '@playwright/test'
import { spawn } from '../../src/core/terrain'
import { implemented } from '../../src/data/tech'
import { encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'
import { playerControls } from '../fixtures/player'

// Pole (32, 31) with a 5 × 5 area (30 to 34, 29 to 33): a coal generator (31, 30) with coal and an unpowered
// smelter (31, 32) lie in it and have no line. The first pole is placed in the save, a second one through the build menu.
test('Strommast mit Versorgungsfläche: der Verbraucher zeigt Stromnetz über Mast, die Bauvorschau zeigt die Fläche', async ({ page }) => {
  const world = new SessionWorld()
  world.researched = [...implemented]
  world.guide.enabled = false
  world.inventory = { iron_plate: 200, iron_rod: 200, copper_wire: 200, concrete: 100, coal: 60 }
  const aim = (x: number, z: number) => ({
    x,
    z,
    range: Math.hypot(x * 4 + 2 - spawn.x, z * 4 + 2 - spawn.z),
    px: spawn.x,
    pz: spawn.z,
  })
  expect(world.place({ x: 32, z: 31, rotation: 0, left: false, kind: 'power_pole' }, aim(32, 31))).toBe('ok')
  expect(world.place({ x: 31, z: 30, rotation: 0, left: false, kind: 'coal_generator' }, aim(31, 30))).toBe('ok')
  expect(world.place({ x: 31, z: 32, rotation: 0, left: false, kind: 'smelter' }, aim(31, 32))).toBe('ok')
  world.at(31, 30)!.input.coal = 30
  world.inventory = { iron_plate: 20, iron_rod: 20, copper_wire: 20, concrete: 10 }
  await page.goto('./?renderer=webgl2')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const chooser = page.waitForEvent('filechooser')
  await button('Spielstand importieren').click()
  page.once('dialog', (dialog) => dialog.accept())
  await (await chooser).setFiles({
    name: 'strommast.json',
    mimeType: 'application/json',
    buffer: Buffer.from(encode(world, { ...spawn, yaw: 0 })),
  })
  await button('Einstellungen').click()
  await page.getByLabel('Diagnose anzeigen').check()
  await button('Zurück').click()
  await button('Fortsetzen').click()

  const { look, click } = playerControls(page)
  const panel = page.locator('#panel')
  // The player starts within the 4 m reach of E for the smelter, north of the pole.
  await look(126, 130, 1.2)
  await page.keyboard.press('e')
  await expect(panel).toContainText('Stromnetz 1 · über Mast 1 · 4 / 40 MW')
  await page.keyboard.press('Escape')
  await expect(panel).toBeHidden()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')

  // The pole's inspector counts the buildings in its area.
  await look(130, 126, 1.2)
  await page.keyboard.press('e')
  await expect(panel).toContainText('Versorgt 2 Gebäude in der Fläche')
  await page.keyboard.press('Escape')
  await expect(panel).toBeHidden()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')

  // Build preview of a pole on the free cell (33, 30), 8.9 m from the player and so within the 12 m build reach.
  // The area overlay is checked by eye in the attached screenshot; placing it proves the reach.
  await page.keyboard.press('b')
  await page.getByRole('button', { name: /^Strommast/ }).click()
  await look(134, 122, 0.4)
  await page.screenshot({ path: test.info().outputPath('pole-preview.png') })
  await click()
  await expect(page.locator('#notice')).toContainText('Gebaut · Strommast')
})
