import { expect, test } from '@playwright/test'
import { spawn } from '../../src/core/terrain'
import { goal, type Kind } from '../../src/data/catalog'
import { encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'
import { playerControls } from '../fixtures/player'

test('Abgeschlossene Schicht migriert und erfüllt Folgeaufträge nach Offline-Neustart', async ({
  page, context,
}, testInfo) => {
  const world = new SessionWorld()
  world.delivered = { ...goal }
  world.flags = { gathered: true, crafted: true, miner: true, beltIngot: true, skip: false }
  Object.assign(world.stored, { iron_plate: 180, iron_rod: 180, copper_wire: 300 })
  Object.assign(world.produced, world.stored)
  function place(kind: Kind, x: number, z: number, rotation = 0) {
    expect(world.place(
      { kind, x, z, rotation, left: false },
      { x, z, px: x * 4 + 7, pz: z * 4 + 2, range: 6 },
    )).toBe('ok')
    return world.at(x, z)!
  }
  place('storage', 28, 29).input = { iron_plate: 180 }
  place('storage', 28, 30).input = { iron_rod: 180 }
  place('storage', 28, 32).input = { copper_wire: 300 }
  place('generator', 33, 33)
  place('belt', 31, 33)
  place('storage', 31, 34)
  const plates = place('constructor', 31, 31)
  world.setRecipe(plates, 'make_plate')
  plates.input = { iron_ingot: 20 }
  plates.output = { iron_plate: 10 }
  const rods = place('constructor', 32, 32, 3)
  world.setRecipe(rods, 'make_rod')
  rods.input = { iron_ingot: 20 }
  rods.output = { iron_rod: 10 }
  world.guide.enabled = false
  const legacy = JSON.parse(encode(world, { ...spawn, x: 121.5, yaw: -Math.PI / 2 }))
  legacy.schemaVersion = 1
  delete legacy.contentVersion
  delete legacy.followUp
  delete legacy.completedFollowUps

  const renderer = process.env.IRON_FRONTIER_FOLLOWUP_RENDERER === 'webgpu' ? 'webgpu' : 'webgl2'
  await page.goto('./?renderer=' + renderer)
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const chooser = page.waitForEvent('filechooser')
  await button('Spielstand importieren').click()
  page.once('dialog', (dialog) => dialog.accept())
  await (await chooser).setFiles({
    name: 'abschlussschicht-v1.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(legacy)),
  })
  await expect(page.locator('.feedback')).toContainText('Import abgeschlossen')
  await button('Einstellungen').click()
  await page.getByLabel('Diagnose anzeigen').check()
  await button('Zurück').click()
  await expect(page.locator('#offline')).toContainText('Offline bereit', { timeout: 45000 })
  await button('Fortsetzen').click()
  const { look, walk, click } = playerControls(page)
  const panel = page.locator('#panel')
  async function station() {
    await look(118, 126, 1.3)
    await page.keyboard.press('e')
    await expect(panel).toHaveAttribute('data-screen', 'station')
  }
  async function deliver(item: string) {
    await panel.locator('[data-act="deliver-follow-up/' + item + '"]').click()
  }

  await expect(page.locator('.slots [data-kind="merger"]')).toHaveClass(/locked/)
  await station()
  await expect(panel).toContainText('Schichtbuch · Phase A · Mechanisierung')
  await button('Folgeauftrag annehmen').click()
  await page.locator('#qty-iron_plate').fill('12')
  await deliver('iron_plate')
  await expect(panel).toContainText(/Eisenplatte\s+12 \/ 30/)
  await expect.poll(() => page.evaluate(async () => {
    const raw = await new Promise<string>((resolve, reject) => {
      const request = indexedDB.open('iron-frontier')
      request.onsuccess = () => {
        const db = request.result
        const slot = db.transaction('slots').objectStore('slots').get('main')
        slot.onsuccess = () => { db.close(); resolve(slot.result) }
        slot.onerror = reject
      }
      request.onerror = reject
    })
    return JSON.parse(raw).followUp?.delivered?.iron_plate
  })).toBe(12)
  await context.setOffline(true)
  await page.reload()
  await button('Fortsetzen').click()
  await expect(page.locator('#mission')).toContainText('Ausbauziel erfüllt', { timeout: 10000 })
  await station()
  await expect(panel).toContainText(/Eisenplatte\s+12 \/ 30/)
  await deliver('iron_plate')
  await deliver('iron_rod')
  await expect(panel).toContainText('Sammeltransport')
  await button('Folgeauftrag annehmen').click()
  await deliver('iron_rod')
  await deliver('copper_wire')
  await button('Zurück ins Spiel').click()
  await expect(page.locator('.slots [data-kind="merger"]')).not.toHaveClass(/locked/)
  await expect(page.locator('.slots [data-kind="buffer"]')).toHaveClass(/locked/)
  await look(126, 130, 0.04)
  await page.keyboard.press('9')
  await expect(page.locator('#hint')).toContainText('3 Anschlüsse rasten ein')
  await click()
  await expect(page.locator('#notice')).toContainText('Gebaut · Zusammenführer')
  await expect(page.locator('#mission')).toContainText('Folgeauftrag an der Station verfügbar')
  await station()
  await expect(panel).toContainText('Versandpuffer')
  await button('Folgeauftrag annehmen').click()
  for (const product of ['iron_plate', 'iron_rod', 'copper_wire']) await deliver(product)
  await button('Zurück ins Spiel').click()
  await expect(page.locator('.slots [data-kind="buffer"]')).not.toHaveClass(/locked/)
  await walk(122, 134)
  await look(126, 134, 0.5)
  await page.keyboard.press('f')
  await click()
  await expect(page.locator('#notice')).toContainText('Abgebaut')
  await look(126, 134, 0.04)
  await page.keyboard.press('0')
  await expect(page.locator('#hint')).toContainText('2 Anschlüsse rasten ein')
  await click()
  await expect(page.locator('#notice')).toContainText('Gebaut · Durchgangslager')
  await page.screenshot({ path: testInfo.outputPath('durchgangslager.png') })
  await look(126, 134, 1.3)
  await page.keyboard.press('e')
  await expect(panel).toContainText('Füllstand')
  await expect(panel).toContainText('Nächste Ware')
  await button('Zurück ins Spiel').click()
  await expect(page.locator('#mission')).toContainText('Folgeaufträge abgeschlossen', { timeout: 35000 })
  await walk(121.5, 126)
  await station()
  await expect(panel).toContainText('✓ Versandpuffer')
})
