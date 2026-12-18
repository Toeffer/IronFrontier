import { expect, test, type Page } from '@playwright/test'
import { limits } from '../../src/data/catalog'
import { spawn } from '../../src/core/terrain'
import { encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'
import { playerControls } from '../fixtures/player'

// 0.9.6-F: the machine inspector shows target and actual rate, the status reason with its hint, the neighbours with Zeigen,
// and the statistics menu groups warnings. The smelter below has a full output and a belt and storage behind it.
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const cellCentre = (x: number, z: number) => ({ x: x * 4 + 2, z: z * 4 + 2 })

async function startWithSmelter(page: Page) {
  const world = new SessionWorld()
  const aim = { x: 31, z: 32, range: 6, px: 133, pz: 130 }
  expect(world.place({ x: 31, z: 32, rotation: 0, left: false, kind: 'smelter' }, aim)).toBe('ok')
  const smelter = world.at(31, 32)!
  world.setRecipe(smelter, 'smelt_iron')
  smelter.output = { iron_ingot: limits.buffer }
  expect(world.place({ x: 31, z: 33, rotation: 0, left: false, kind: 'belt' }, { ...aim, x: 31, z: 33 })).toBe('ok')
  expect(world.place({ x: 31, z: 34, rotation: 0, left: false, kind: 'storage' }, { ...aim, x: 31, z: 34 })).toBe('ok')
  world.guide.enabled = false
  await page.goto('./?renderer=webgl2')
  const chooser = page.waitForEvent('filechooser')
  await button(page, 'Spielstand importieren').click()
  page.once('dialog', (dialog) => dialog.accept())
  await (await chooser).setFiles({
    name: 'inspektor.json',
    mimeType: 'application/json',
    buffer: Buffer.from(encode(world, { ...spawn, yaw: 0 })),
  })
  await button(page, 'Einstellungen').click()
  await page.getByLabel('Diagnose anzeigen').check()
  await expect(page.locator('#graphics-info')).toContainText('Aktive Grafik · WebGL 2')
  await button(page, 'Zurück').click()
  await button(page, 'Fortsetzen').click()
  return playerControls(page)
}

test('Inspektor zeigt Soll, Ist, Statusgrund mit Hinweis und die Nachbarn mit Zeigen', async ({ page }, testInfo) => {
  const { look } = await startWithSmelter(page)
  const centre = cellCentre(31, 32)
  await look(centre.x, centre.z, 1.2)
  await page.keyboard.press('e')
  const panel = page.locator('#panel')
  await expect(panel).toHaveAttribute('data-screen', 'machine')
  await expect(panel).toContainText(/Soll \S+ Stück\/min · Ist \S+ Stück\/min \(\d+ %\)/)
  // No generator in this save, so the reason is the missing power and its hint comes with it.
  await expect(panel.locator('.machine-note').first()).toContainText('Kein Strom → Strommast in Reichweite stellen und verbinden')
  await expect(panel).toContainText('Zuführung')
  await expect(panel).toContainText('Abnahme')
  await expect(panel).toContainText('Lager #')
  await expect(button(page, 'Zeigen').first()).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('inspektor.png') })
  // D-78 B: the flow reads inputs, the process and outputs left to right; the full output buffer shows as a full bar.
  const flow = panel.locator('.flow')
  await expect(flow.locator('h3')).toHaveText(['Eingang', 'Rezept · Eisen schmelzen', 'Ausgang'])
  await expect(flow.locator('.flow-side').last()).toContainText('Puffer ' + limits.buffer + ' / ' + limits.buffer)
  await expect(flow.locator('.flow-side').last().locator('.bar i')).toHaveAttribute('style', 'width:100%')
  // A usual machine fits without scrolling at 1280 × 720 (the configured viewport).
  expect(await panel.locator('section').evaluate((e) => e.scrollHeight <= e.clientHeight)).toBe(true)
  // D-78 C: without a network the chain ends at the smelter itself, with the hint as the cause.
  await button(page, 'Ursache suchen').click()
  await expect(panel.locator('.trace li')).toHaveCount(1)
  await expect(panel.locator('.trace li.cause')).toContainText('Kein Strom → Strommast')
  await expect(panel).toContainText('Ursache gefunden')
  await page.screenshot({ path: testInfo.outputPath('inspektor-ursache.png') })
})

test('Zeigen in der Egoansicht nennt Richtung und Entfernung, ohne die Spielerposition zu ändern', async ({ page }) => {
  const { look, pose } = await startWithSmelter(page)
  const centre = cellCentre(31, 32)
  await look(centre.x, centre.z, 1.2)
  await page.keyboard.press('e')
  const before = await pose()
  await button(page, 'Zeigen').first().click()
  await expect(page.locator('#panel .feedback')).toContainText(/ · \d+ m (N|NO|O|SO|S|SW|W|NW)$/)
  const after = await pose()
  expect(after.x).toBeCloseTo(before.x, 3)
  expect(after.z).toBeCloseTo(before.z, 3)
})

test('Statistik gruppiert Warnungen, und der Klick auf Zeigen führt zum Gebäude', async ({ page }) => {
  await startWithSmelter(page)
  await page.keyboard.press('p')
  const panel = page.locator('#panel')
  await expect(panel).toHaveAttribute('data-screen', 'statistics')
  await expect(panel).toContainText('Warnungen')
  await expect(panel.locator('table.stats').filter({ hasText: 'Erstes Gebäude' })).toContainText('Schmelzer bei 31/32')
  await panel.locator('table.stats').filter({ hasText: 'Erstes Gebäude' }).getByRole('button', { name: 'Zeigen', exact: true }).click()
  await expect(panel.locator('.feedback')).toContainText(/Schmelzer · \d+ m /)
})
