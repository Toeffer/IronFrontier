import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { add, catalog, type Kind } from '../../src/data/catalog'
import { spawn } from '../../src/core/terrain'
import { decode, encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'

// A powered miner with a storage in the Werk and a generator with a storage in the Ostregion.
function regionalWorld() {
  const w = new SessionWorld()
  w.guide.enabled = false
  const aim = (x: number, z: number) => ({ x, z, range: 0, px: 0, pz: 0 })
  for (const [kind, x, z] of [['generator', 25, 31], ['miner', 24, 31], ['storage', 24, 33], ['generator', 75, 44], ['storage', 76, 46]] as const) {
    add(w.inventory, catalog[kind as Kind].cost)
    expect(w.place({ kind, x, z, rotation: 0, left: false }, aim(x, z))).toBe('ok')
  }
  return w
}

async function exportSave(page: Page) {
  const downloaded = page.waitForEvent('download')
  await page.getByRole('button', { name: 'JSON exportieren', exact: true }).click()
  return JSON.parse(await readFile((await (await downloaded).path())!, 'utf8'))
}

test('Regionen: Hinreise in die Ostregion und zurück, die Gebäude bleiben unverändert', async ({ page }, testInfo) => {
  const saved = encode(regionalWorld(), spawn)
  const { world } = decode(saved)
  expect(world.sorted().some((b) => b.x < 64)).toBe(true)
  expect(world.sorted().some((b) => b.x >= 64)).toBe(true)
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const panel = page.locator('#panel')
  const row = (name: string) => panel.locator('#logistics-regions li', { hasText: name })

  await page.goto('./?renderer=webgl2')
  const chooser = page.waitForEvent('filechooser')
  await button('Spielstand importieren').click()
  page.once('dialog', (dialog) => dialog.accept())
  await (await chooser).setFiles({ name: 'regionen.json', mimeType: 'application/json', buffer: Buffer.from(saved) })
  await button('Fortsetzen').click()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')

  await page.keyboard.press('Escape')
  await expect(panel).toHaveAttribute('data-screen', 'pause')
  const before = await exportSave(page)

  await button('Fortsetzen').click()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
  await page.keyboard.press('m')
  await expect(panel).toHaveAttribute('data-screen', 'logistics')
  await expect(row('Werk').getByRole('button')).toHaveText('Hier')
  await row('Ostregion').getByRole('button', { name: 'Hinreisen', exact: true }).click()
  await expect(row('Ostregion').getByRole('button')).toHaveText('Hier')
  await expect(row('Werk').getByRole('button')).toHaveText('Hinreisen')
  await expect(row('Ostregion')).toContainText('Gebäude')
  await page.screenshot({ path: testInfo.outputPath('region-ostregion-karte.png') })

  await button('Zurück ins Spiel').click()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
  await page.keyboard.press('Escape')
  await expect(panel).toHaveAttribute('data-screen', 'pause')
  const east = await exportSave(page)
  // The logistics map keeps the factory running (D-49), so ticks advance; the buildings keep their identity.
  expect(east.tick).toBeGreaterThan(before.tick)
  expect(east.player.x).toBeGreaterThanOrEqual(256)
  expect(east.buildings.map((b: { id: number; kind: string; x: number; z: number }) => [b.id, b.kind, b.x, b.z])).toEqual(
    before.buildings.map((b: { id: number; kind: string; x: number; z: number }) => [b.id, b.kind, b.x, b.z]),
  )
  await page.screenshot({ path: testInfo.outputPath('region-ostregion-pause.png') })

  await button('Fortsetzen').click()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
  await page.keyboard.press('m')
  await expect(panel).toHaveAttribute('data-screen', 'logistics')
  await row('Werk').getByRole('button', { name: 'Hinreisen', exact: true }).click()
  await expect(row('Werk').getByRole('button')).toHaveText('Hier')
  await button('Zurück ins Spiel').click()
  await page.keyboard.press('Escape')
  await expect(panel).toHaveAttribute('data-screen', 'pause')
  const home = await exportSave(page)
  expect(home.player.x).toBeLessThan(256)
})
