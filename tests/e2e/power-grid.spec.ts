import { expect, test } from '@playwright/test'
import { spawn } from '../../src/core/terrain'
import { encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'
import { playerControls } from '../fixtures/player'

test('Stromleitung verbindet Mast und Konstruktor, der Konstruktor zeigt das Netz', async ({ page }) => {
  const world = new SessionWorld()
  world.researched = ['surveying', 'coal_processing', 'power_grid']
  world.inventory = { iron_plate: 30, iron_rod: 20, copper_wire: 20, concrete: 10, coal: 10 }
  const aim = (x: number, z: number) => ({
    x,
    z,
    range: Math.hypot(x * 4 + 2 - spawn.x, z * 4 + 2 - spawn.z),
    px: spawn.x,
    pz: spawn.z,
  })
  expect(world.place({ x: 33, z: 31, rotation: 0, left: false, kind: 'power_pole' }, aim(33, 31))).toBe('ok')
  expect(world.place({ x: 31, z: 32, rotation: 0, left: false, kind: 'constructor' }, aim(31, 32))).toBe('ok')
  expect(world.place({ x: 31, z: 30, rotation: 0, left: false, kind: 'coal_generator' }, aim(31, 30))).toBe('ok')
  world.guide.enabled = false
  await page.goto('./?renderer=webgl2')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const chooser = page.waitForEvent('filechooser')
  await button('Spielstand importieren').click()
  page.once('dialog', (dialog) => dialog.accept())
  await (await chooser).setFiles({
    name: 'stromnetz.json',
    mimeType: 'application/json',
    buffer: Buffer.from(encode(world, { ...spawn, yaw: 0 })),
  })
  await button('Einstellungen').click()
  await page.getByLabel('Diagnose anzeigen').check()
  await button('Zurück').click()
  await button('Fortsetzen').click()

  const { look, click } = playerControls(page)
  const panel = page.locator('#panel')
  const notice = page.locator('#notice')
  await page.keyboard.press('b')
  await page.getByRole('button', { name: /^Stromleitung/ }).click()
  await look(134, 126, 1.2)
  await click()
  await expect(notice).toContainText('Leitung ab Strommast')
  await look(126, 130, 1.2)
  await click()
  // The new line puts the constructor on a grid without fuel, so the grid alarm may already have replaced the notice.
  await expect(notice).toContainText(/Leitung verlegt|Stromnetz ohne Leistung/)
  await page.keyboard.press('e')
  await expect(panel).toContainText('Stromnetz')

  await page.keyboard.press('Escape')
  await expect(panel).toBeHidden()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
  await look(126, 122, 1.2)
  await page.keyboard.press('e')
  // 0.7.2 (N2): the generator lies in the 5 × 5 area of the pole, so it is on that pole's network without a line.
  await expect(panel).toContainText(/Stromnetz \d+ · über Mast \d+/)
  await expect(panel).toContainText('Kohle nachfüllen (Notstart)')
})
