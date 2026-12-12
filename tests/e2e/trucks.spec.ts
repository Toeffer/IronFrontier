import { expect, test } from '@playwright/test'
import { spawn } from '../../src/core/terrain'
import { catalog, goal, type Kind } from '../../src/data/catalog'
import { implemented } from '../../src/data/tech'
import { truck } from '../../src/data/vehicles'
import { encode } from '../../src/persistence/schema'
import { addRoute, addVehicle } from '../../src/simulation/freight'
import { anchor } from '../../src/simulation/roads'
import { SessionWorld } from '../../src/simulation/objectives'
import { truckPose } from '../../src/simulation/truck-pose'

test('LKW-Strecke: Inspektor, Neue Strecke, Logistikkarte und 3D-Modell', async ({ page }, testInfo) => {
  const world = new SessionWorld()
  world.delivered = { ...goal }
  world.guide.enabled = false
  world.researched = [...implemented]
  function put(kind: Kind, x: number, z: number) {
    world.inventory = { ...catalog[kind].cost }
    expect(world.place({ kind, x, z, rotation: 0, left: false }, { x, z, px: 0, pz: 0, range: 0 })).toBe('ok')
    return world.at(x, z)!
  }
  // Both connections sit on one row; the straight road crosses the pass at z 28 to 34.
  const home = put('freight_depot', 16, 31),
    east = put('freight_depot', 80, 31),
    from = anchor(home),
    to = anchor(east)
  expect(from.z).toBe(to.z)
  for (let x = from.x; x <= to.x; x++) {
    world.inventory = { ...catalog.road.cost }
    expect(world.place({ kind: 'road', x, z: from.z, rotation: 0, left: false }, { x, z: from.z, px: 0, pz: 0, range: 0 })).toBe('ok')
  }
  home.input = { steel_plate: 300, battery_cell: 10 }
  expect(addRoute(world, home.id, east.id, null, null)).toBe('ok')
  const route = world.routes[0]
  for (let i = 0; i < 2; i++) {
    world.inventory = { ...truck.cost }
    expect(addVehicle(world, route.id)).toBe('ok')
  }
  for (let i = 0; i < 3000 && !world.orders.some((o) => o.status === 'transit'); i++) world.step()
  const driving = world.vehicles.find((v) => world.orders.find((o) => o.id === v.order)?.status === 'transit')!
  expect(driving).toBeDefined()
  const ahead = truckPose(world, driving, world.tick)
  world.inventory = {}

  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const load = async (pose: typeof spawn) => {
    await page.goto('./?renderer=webgl2')
    const chooser = page.waitForEvent('filechooser')
    await button('Spielstand importieren').click()
    page.once('dialog', (dialog) => dialog.accept())
    await (await chooser).setFiles({
      name: 'lkw.json',
      mimeType: 'application/json',
      buffer: Buffer.from(encode(world, pose)),
    })
    await button('Fortsetzen').click()
    await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
  }
  // Player 1.5 m west of the home depot, looking east at it.
  await load({ ...spawn, x: 62.5, z: 126, yaw: Math.PI / 2, pitch: 0.13 })
  const panel = page.locator('#panel')

  await page.keyboard.press('e')
  await expect(panel.getByRole('heading', { name: 'Frachtdepot' })).toBeVisible()
  await expect(panel).toContainText('Strecke #1 → Ostregion')
  await expect(panel).toContainText('2 LKW')
  await expect(panel).toContainText('Wegschritte')
  await expect(panel).toContainText('Fahrt · Ankunft in')
  await expect(panel).toContainText(/Beladen|Wartet/)
  await page.screenshot({ path: testInfo.outputPath('strecke.png') })

  // The factory keeps running while the inspector is open: a live status line changes without a rebuild.
  const statusLines = () => panel.locator('[data-live^="vehicle-"], [data-live^="order-"]').allTextContents()
  const linesBefore = await statusLines()
  await page.waitForTimeout(2000)
  expect(await statusLines()).not.toEqual(linesBefore)
  // The Soll field keeps the typed value and its focus while the status lines refresh.
  const target = page.locator('#route-target-1')
  await target.click()
  await target.pressSequentially('30')
  await page.waitForTimeout(2000)
  await expect(target).toHaveValue('30')
  await expect(target).toBeFocused()

  // A wait of 0 s is rejected and the field keeps its value; a valid wait creates the route.
  await page.locator('#route-rule').selectOption('wait')
  await page.locator('#route-wait').fill('0')
  await button('Strecke anlegen').click()
  await expect(panel.locator('.feedback')).toHaveText('Wartezeit ganzzahlig von 1 bis 3600 s')
  await expect(page.locator('#route-wait')).toHaveValue('0')
  await page.locator('#route-wait').fill('30')
  await button('Strecke anlegen').click()
  await expect(panel.locator('.feedback')).toHaveText('Strecke angelegt')

  // The inventory is empty: no truck is assigned.
  await page.locator('[data-act="route-vehicle/1"]').click()
  await expect(panel.locator('.feedback')).toContainText('Baumaterial fehlt')
  await expect(panel.locator('[data-act^="vehicle-remove/"]')).toHaveCount(2)

  await button('Zurück ins Spiel').click()
  await page.keyboard.press('m')
  await expect(panel.getByRole('heading', { name: 'Logistikkarte' })).toBeVisible()
  const map = page.locator('[aria-label="Logistikkarte"]')
  await expect(map).toBeVisible()
  await expect(page.locator('circle[data-vehicle]')).toHaveCount(2)
  await expect(panel).toContainText('Strecke #1')
  const moving = page.locator(`circle[data-vehicle="${driving.id}"]`)
  const position = () => moving.evaluate((el) => [el.getAttribute('cx'), el.getAttribute('cy')])
  const before = await position()
  await page.waitForTimeout(1500)
  expect(await position()).not.toEqual(before)
  await page.screenshot({ path: testInfo.outputPath('logistikkarte.png') })

  await button('Zurück ins Spiel').click()
  await page.keyboard.press('b')
  await expect(panel.locator('[data-act="select/road"]')).toBeEnabled()
  await button('Zurück ins Spiel').click()

  // Looking along the road at the truck in transit, from 7 m behind it.
  await load({ ...spawn, x: ahead.x * 4 - 7, z: ahead.z * 4, yaw: Math.PI / 2, pitch: 0.1 })
  await page.screenshot({ path: testInfo.outputPath('lkw.png') })
})
