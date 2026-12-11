import { expect, test } from '@playwright/test'
import { spawn } from '../../src/core/terrain'
import { catalog, goal, type Kind } from '../../src/data/catalog'
import { implemented } from '../../src/data/tech'
import { encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'

test('Messstelle und Regler: Inspektor, Handbetrieb und Grenzprüfung', async ({ page }, testInfo) => {
  const world = new SessionWorld()
  world.delivered = { ...goal }
  world.guide.enabled = false
  world.researched = [...implemented]
  function put(kind: Kind, x: number, z: number, rotation = 0) {
    world.inventory = { ...catalog[kind].cost }
    expect(world.place({ kind, x, z, rotation, left: false }, { x, z, px: 0, pz: 0, range: 0 })).toBe('ok')
    return world.at(x, z)!
  }
  put('generator', 81, 21)
  const line = put('pcb_line', 81, 23)
  expect(world.setRecipe(line, 'make_pcb')).toBe('ok')
  const stock = put('storage', 83, 23)
  stock.input = { pcb: 150 }
  const sensor = put('signal_sensor', 84, 23, 3)
  const ctrl = put('signal_controller', 80, 24, 1)
  expect(world.setRule(ctrl, { sensor: sensor.id, low: 50, high: 100, inverse: false })).toBe('ok')
  for (let i = 0; i < 5; i++) world.step()
  expect(world.status(ctrl)).toBe('Gesperrt')
  expect(world.status(line)).toBe('Durch Regler gesperrt')

  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await page.goto('./?renderer=webgl2')
  const chooser = page.waitForEvent('filechooser')
  await button('Spielstand importieren').click()
  page.once('dialog', (dialog) => dialog.accept())
  await (await chooser).setFiles({
    name: 'signale.json',
    mimeType: 'application/json',
    buffer: Buffer.from(encode(world, { ...spawn, x: 318.5, z: 98, yaw: Math.PI / 2, pitch: 0.13 })),
  })
  await button('Fortsetzen').click()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
  const panel = page.locator('#panel')
  await page.keyboard.press('b')
  await expect(panel.locator('[data-act="select/signal_sensor"]')).toBeEnabled()
  await expect(panel.locator('[data-act="select/signal_controller"]')).toBeEnabled()
  await button('Zurück ins Spiel').click()

  await page.keyboard.press('e')
  await expect(panel.getByRole('heading', { name: 'Regler' })).toBeVisible()
  await expect(panel).toContainText('Aktive Regel')
  await expect(panel).toContainText('Lager')
  await expect(panel).toContainText('≥ obere Grenze 100')
  await expect(panel).toContainText('gesperrt')
  await expect(panel).toContainText('Entscheidet für dieses Ziel')
  await page.screenshot({ path: testInfo.outputPath('regler.png') })

  await button('Hand frei').click()
  await expect(panel.locator('.feedback')).toHaveText('Regel übernommen')
  await expect(panel).toContainText('Handbetrieb → frei')

  await page.locator('#rule-low').fill('120')
  await page.locator('#rule-high').fill('60')
  await button('Grenzen übernehmen').click()
  await expect(panel.locator('.feedback')).toHaveText(
    'Grenzen ganzzahlig von −9999 bis 9999, die untere unter der oberen; Priorität 1 bis 9',
  )
})
