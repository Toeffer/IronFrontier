import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { add, catalog, type Kind, type Tech } from '../../src/data/catalog'
import { spawn } from '../../src/core/terrain'
import { techs } from '../../src/data/tech'
import { decode, encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'

// Every prerequisite of a tech, in an order the save loader accepts.
function research(tech: Tech, done: Tech[] = []) {
  for (const r of techs[tech].requires) research(r, done)
  if (!done.includes(tech)) done.push(tech)
  return done
}

// Regional mapping is researched, so the Nordregion is open; a powered miner stands on the north iron.
function northWorld() {
  const w = new SessionWorld()
  w.guide.enabled = false
  w.researched = research('regional_mapping')
  const aim = (x: number, z: number) => ({ x, z, range: 0, px: 0, pz: 0 })
  for (const [kind, x, z] of [['generator', 42, 74], ['miner', 41, 74]] as const) {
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

test('Nordregion: Hinreise, Tal ansehen und zurück in das Werk', async ({ page }, testInfo) => {
  const saved = encode(northWorld(), spawn)
  expect(decode(saved).world.regionsUnlocked).toEqual(['home', 'east', 'north'])
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const panel = page.locator('#panel')
  const row = (name: string) => panel.locator('#logistics-regions li', { hasText: name })

  await page.goto('./?renderer=webgl2')
  const chooser = page.waitForEvent('filechooser')
  await button('Spielstand importieren').click()
  page.once('dialog', (dialog) => dialog.accept())
  await (await chooser).setFiles({ name: 'nordregion.json', mimeType: 'application/json', buffer: Buffer.from(saved) })
  await button('Fortsetzen').click()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')

  await page.keyboard.press('m')
  await expect(panel).toHaveAttribute('data-screen', 'logistics')
  await expect(row('Werk').getByRole('button')).toHaveText('Hier')
  await row('Nordregion').getByRole('button', { name: 'Hinreisen', exact: true }).click()
  await expect(row('Nordregion').getByRole('button')).toHaveText('Hier')
  await expect(row('Nordregion')).toContainText('Gebäude')
  await page.screenshot({ path: testInfo.outputPath('region-nordregion-karte.png') })

  await button('Zurück ins Spiel').click()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
  await page.keyboard.press('Escape')
  await expect(panel).toHaveAttribute('data-screen', 'pause')
  const north = await exportSave(page)
  expect(north.player.z).toBeGreaterThanOrEqual(256)
  await page.screenshot({ path: testInfo.outputPath('region-nordregion-pause.png') })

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
  expect(home.player.z).toBeLessThan(256)
})
