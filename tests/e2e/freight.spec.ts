import { expect, test } from '@playwright/test'
import { spawn } from '../../src/core/terrain'
import { catalog, goal, type Kind } from '../../src/data/catalog'
import { implemented } from '../../src/data/tech'
import { encode } from '../../src/persistence/schema'
import { dispatch } from '../../src/simulation/freight'
import { SessionWorld } from '../../src/simulation/objectives'

test('Frachtdepot: Inspektor, Frachtauftrag abbrechen und Mindestpuffer', async ({ page }, testInfo) => {
  const world = new SessionWorld()
  world.delivered = { ...goal }
  world.guide.enabled = false
  world.researched = [...implemented]
  function put(kind: Kind, x: number, z: number) {
    world.inventory = { ...catalog[kind].cost }
    expect(world.place({ kind, x, z, rotation: 0, left: false }, { x, z, px: 0, pz: 0, range: 0 })).toBe('ok')
    return world.at(x, z)!
  }
  const home = put('freight_depot', 16, 10)
  const east = put('freight_depot', 80, 10)
  home.input = { steel_plate: 200 }
  east.input = { rare_earth_ore: 120 }
  expect(dispatch(world, home.id, east.id, { steel_plate: 40 }, 1200)).toBe('ok')
  expect(dispatch(world, east.id, home.id, { rare_earth_ore: 4 }, 1200)).toBe('ok')
  for (let i = 0; i < 25; i++) world.step()
  const transit = world.orders[1]
  expect(transit.status).toBe('transit')

  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await page.goto('./?renderer=webgl2')
  const chooser = page.waitForEvent('filechooser')
  await button('Spielstand importieren').click()
  page.once('dialog', (dialog) => dialog.accept())
  await (await chooser).setFiles({
    name: 'fracht.json',
    mimeType: 'application/json',
    // Player 1.5 m west of the home depot's hall, looking east at it.
    buffer: Buffer.from(encode(world, { ...spawn, x: 62.5, z: 42, yaw: Math.PI / 2, pitch: 0.13 })),
  })
  await button('Fortsetzen').click()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
  const panel = page.locator('#panel')

  await page.keyboard.press('e')
  await expect(panel.getByRole('heading', { name: 'Frachtdepot' })).toBeVisible()
  await expect(panel).toContainText('Werk · Zelle')
  await expect(panel).toContainText('Füllstand ·')
  await expect(panel).toContainText('Reserviert ·')
  await expect(panel).toContainText('Stahlplatte')
  await expect(panel).toContainText('Unterwegs hierher ·')
  await expect(panel).toContainText('Seltenerderz')
  await expect(panel).toContainText('nächste Ankunft in')
  await expect(panel).toContainText('Werk → Ostregion')
  await expect(panel).toContainText('Beladen')
  await testInfo.attach('frachtdepot.png', { body: await page.screenshot(), contentType: 'image/png' })

  const abort = page.locator(`[data-act="abort-order/${transit.id}"]`)
  await expect(abort).toBeEnabled()
  await abort.click()
  await expect(panel.locator('.feedback')).toHaveText('Auftrag abgebrochen · Fracht kehrt zurück')
  await expect(panel).toContainText('Rückfahrt')
  await expect(page.locator(`[data-act="abort-order/${transit.id}"]`)).toBeDisabled()

  await page.locator('#depot-reserve').fill('2000')
  await button('Einstellungen übernehmen').click()
  await expect(panel.locator('.feedback')).toHaveText('Mindestpuffer ganzzahlig von 0 bis zur Kapazität des Depots')
  await expect(page.locator('#depot-reserve')).toHaveValue('2000')
  await page.locator('#depot-reserve').fill('50')
  await button('Einstellungen übernehmen').click()
  await expect(panel.locator('.feedback')).toHaveText('Einstellungen übernommen')

  await button('Zurück ins Spiel').click()
  await page.keyboard.press('b')
  await expect(panel.locator('[data-act="select/freight_depot"]')).toBeEnabled()
  await button('Zurück ins Spiel').click()
})
