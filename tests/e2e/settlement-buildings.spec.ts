import { expect, test } from '@playwright/test'
import { spawn } from '../../src/core/terrain'
import { catalog, type Kind } from '../../src/data/catalog'
import { implemented } from '../../src/data/tech'
import { encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'

const buildings: Kind[] = ['farm', 'water_treatment', 'food_factory', 'consumer_goods_factory', 'supply_hub', 'housing_module']

test('Siedlungsmodelle in vier Drehungen aus Spielerhöhe und in Draufsicht', async ({ page }, testInfo) => {
  test.setTimeout(180_000)
  await page.setViewportSize({ width: 1920, height: 1080 })
  page.on('dialog', (dialog) => dialog.accept())
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  for (const [rotation, z] of [26, 27, 35, 40].entries()) {
    const world = new SessionWorld()
    world.researched = [...implemented]
    world.guide.enabled = false
    for (const kind of buildings) {
      world.inventory = { ...catalog[kind].cost }
      let placed = false
      for (let dz = 0; dz < 13 && !placed; dz++)
        for (let x = 71; x < 86 && !placed; x++) {
          const a = { x, z: z + dz, range: 0, px: 0, pz: 0 }
          placed = world.place({ kind, x, z: a.z, rotation, left: false }, a) === 'ok'
        }
      expect(placed, kind).toBe(true)
    }
    const hub = world.sorted().find((b) => b.kind === 'supply_hub')!
    hub.input = { food: 250, consumer_goods: 70 }
    hub.fluid = { potable_water: 100_000 }
    const pose = { ...spawn, x: (hub.x + 1.5) * 4, z: hub.z * 4 - 2, yaw: 0, pitch: 0.1 }
    await page.goto('./?renderer=webgl2')
    const chooser = page.waitForEvent('filechooser')
    await page.getByRole('button', { name: 'Spielstand importieren', exact: true }).click()
    await (await chooser).setFiles({
      name: 'siedlungsmodelle.json',
      mimeType: 'application/json',
      buffer: Buffer.from(encode(world, pose)),
    })
    await page.getByRole('button', { name: 'Fortsetzen', exact: true }).click()
    await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
    await page.screenshot({ path: testInfo.outputPath('siedlung-' + rotation + '-ebenerdig.png') })
    await page.keyboard.press('v')
    await expect(page.locator('#view-angle')).toContainText('32 m')
    await page.mouse.wheel(0, 150)
    await expect(page.locator('#view-angle')).toContainText('64 m')
    await page.screenshot({ path: testInfo.outputPath('siedlung-' + rotation + '-draufsicht.png') })
  }
  expect(errors).toEqual([])
})
