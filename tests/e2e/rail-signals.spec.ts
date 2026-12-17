import { readFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test, type Page } from '@playwright/test'
import { decode, encode } from '../../src/persistence/schema'

// 0.9.9-B (D-74): two trains follow each other on a line with block signals; the fixture comes from rail-signals.test.ts.
test('Blocksignale: zwei Züge fahren hintereinander und liefern', async ({ page }, testInfo) => {
  const { world } = decode(readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../fixtures/saves/v25-099-rail-signals.json'), 'utf8'))
  world.guide.enabled = false
  await load(page, encode(world, { x: 140, y: 1.75, z: 204, pitch: -0.12, yaw: Math.PI }))
  await page.waitForTimeout(3000)
  await page.screenshot({ path: testInfo.outputPath('signalstrecke.png') })
  await page.waitForTimeout(15000)
  const after = await exported(page)
  expect(after.tick).toBeGreaterThan(world.tick)
  const target = [...after.buildings.values()].find((b) => b.kind === 'rail_station' && b.x === 50)!
  expect(target.input.iron_plate ?? 0).toBeGreaterThan(0)
  expect([...after.buildings.values()].filter((b) => b.kind === 'rail_signal')).toHaveLength(4)
})

async function load(page: Page, save: string) {
  await page.goto('./?renderer=webgl2')
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Spielstand importieren', exact: true }).click()
  page.removeAllListeners('dialog')
  page.on('dialog', (dialog) => dialog.accept())
  await (await chooser).setFiles({ name: 'signale.json', mimeType: 'application/json', buffer: Buffer.from(save) })
  await page.getByRole('button', { name: 'Fortsetzen', exact: true }).click()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
}

async function exported(page: Page) {
  await page.keyboard.press('Escape')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'JSON exportieren' }).click()
  return decode(await readFile((await (await download).path())!, 'utf8')).world
}
