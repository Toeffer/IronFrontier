import { expect, test } from '@playwright/test'
import { spawn } from '../../src/core/terrain'
import { catalog, goal, type Kind } from '../../src/data/catalog'
import { implemented } from '../../src/data/tech'
import { encode } from '../../src/persistence/schema'
import { addRoute, addVehicle, vehicleCost, vehicleWait } from '../../src/simulation/freight'
import { anchor } from '../../src/simulation/roads'
import { SessionWorld } from '../../src/simulation/objectives'
import { truckPose } from '../../src/simulation/truck-pose'

test('Güterbahnhof: Inspektor, Takt, Zugzuweisung, Logistikkarte und 3D-Modelle', async ({ page }, testInfo) => {
  const world = new SessionWorld()
  world.delivered = { ...goal }
  world.guide.enabled = false
  world.researched = [...implemented]
  function put(kind: Kind, x: number, z: number) {
    world.inventory = { ...catalog[kind].cost }
    expect(world.place({ kind, x, z, rotation: 0, left: false }, { x, z, px: 0, pz: 0, range: 0 })).toBe('ok')
    return world.at(x, z)!
  }
  // Both stations sit on one row; a straight track joins their anchor cells through the pass.
  const home = put('rail_station', 16, 31),
    east = put('rail_station', 80, 31),
    from = anchor(home),
    to = anchor(east)
  expect(from.z).toBe(to.z)
  for (let x = from.x; x <= to.x; x++) {
    world.inventory = { ...catalog.rail_track.cost }
    expect(world.place({ kind: 'rail_track', x, z: from.z, rotation: 0, left: false }, { x, z: from.z, px: 0, pz: 0, range: 0 })).toBe('ok')
  }
  home.input = { steel_plate: 1000, battery_cell: 10 }
  east.input = { rare_earth_ore: 400, battery_cell: 10 }
  // East to home is the first route, so its one-wagon train leaves first and the two-wagon train waits on the block.
  expect(addRoute(world, east.id, home.id, null, null)).toBe('ok')
  expect(addRoute(world, home.id, east.id, null, null)).toBe('ok')
  const [eastRoute, homeRoute] = world.routes
  world.inventory = { ...vehicleCost(1) }
  expect(addVehicle(world, eastRoute.id, 1)).toBe('ok')
  world.inventory = { ...vehicleCost(2) }
  expect(addVehicle(world, homeRoute.id, 2)).toBe('ok')
  for (let i = 0; i < 3000 && !world.orders.some((o) => o.status === 'transit'); i++) world.step()
  const driving = world.vehicles.find((v) => world.orders.find((o) => o.id === v.order)?.status === 'transit')!
  expect(driving.wagons).toBe(1)
  const waiting = world.vehicles.find((v) => v !== driving)!
  expect(vehicleWait(world, waiting)).toBe('Wartet auf freien Block (Zug #' + driving.id + ')')
  for (let i = 0; i < 60; i++) world.step()
  const ahead = truckPose(world, driving, world.tick)
  world.inventory = {}

  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const load = async (pose: typeof spawn) => {
    await page.goto('./?renderer=webgl2')
    const chooser = page.waitForEvent('filechooser')
    await button('Spielstand importieren').click()
    page.once('dialog', (dialog) => dialog.accept())
    await (await chooser).setFiles({
      name: 'zug.json',
      mimeType: 'application/json',
      buffer: Buffer.from(encode(world, pose)),
    })
    await button('Fortsetzen').click()
    await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
  }
  // Player west of the home station, looking east at a gantry leg (z 130.8): the first hit in reach is the station.
  await load({ ...spawn, x: 63, z: 130.8, yaw: Math.PI / 2, pitch: 0.13 })
  const panel = page.locator('#panel')

  await page.keyboard.press('e')
  await expect(panel.getByRole('heading', { name: 'Güterbahnhof' })).toBeVisible()
  await expect(panel).toContainText('Gleisanschluss')
  await expect(panel).toContainText('Füllstand ·')
  await expect(panel).toContainText('/ 2400')
  await expect(panel).toContainText('Strecke #2 → Ostregion')
  await expect(panel).toContainText('Gleisschritte')
  await expect(panel).toContainText('Zug #2 (2 Waggons)')
  await expect(panel).toContainText('2 Waggons')
  await expect(panel).toContainText('Wartet auf freien Block (Zug #')
  await page.screenshot({ path: testInfo.outputPath('bahnhof-inspektor.png') })

  // A timetable of 3 s is rejected and keeps its value; 60 s creates the route with that interval.
  await page.locator('#route-rule').selectOption('every')
  await page.locator('#route-every').fill('3')
  await button('Strecke anlegen').click()
  await expect(panel.locator('.feedback')).toHaveText('Takt ganzzahlig von 6 bis 3600 s, nicht zusammen mit einer Wartezeit')
  await expect(page.locator('#route-every')).toHaveValue('3')
  await page.locator('#route-every').fill('60')
  await button('Strecke anlegen').click()
  await expect(panel.locator('.feedback')).toHaveText('Strecke angelegt')
  await expect(panel).toContainText('Takt 60 s')

  // The inventory is empty: no train is assigned and the count stays at one.
  await page.locator('[data-act="route-vehicle/2"]').click()
  await expect(panel.locator('.feedback')).toContainText('Baumaterial fehlt')
  await expect(panel.locator('[data-act^="vehicle-remove/"]')).toHaveCount(1)

  await button('Zurück ins Spiel').click()
  await page.keyboard.press('m')
  await expect(panel.getByRole('heading', { name: 'Logistikkarte' })).toBeVisible()
  await expect(page.locator('[aria-label="Logistikkarte"]')).toBeVisible()
  await expect(page.locator('[data-vehicle]')).toHaveCount(2)
  await expect(panel).toContainText('Zug #')
  await page.screenshot({ path: testInfo.outputPath('karte-bahn.png') })

  await button('Zurück ins Spiel').click()
  await page.keyboard.press('b')
  for (const kind of ['rail_track', 'rail_crossing', 'rail_station'])
    await expect(panel.locator(`[data-act="select/${kind}"]`)).toBeEnabled()
  await button('Zurück ins Spiel').click()

  // Station from the north west, looking at its platform.
  await load({ ...spawn, x: 56, z: 146, yaw: 2.42, pitch: 0.15 })
  await page.screenshot({ path: testInfo.outputPath('bahnhof.png') })
  // Beside the track, looking along it at the train on its way east.
  await load({ ...spawn, x: ahead.x * 4 - 12, z: 132, yaw: Math.PI / 2, pitch: 0.1 })
  await page.screenshot({ path: testInfo.outputPath('zug.png') })
})
