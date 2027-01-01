import { expect, test } from '@playwright/test'
import { ore, spawnPose } from '../../src/core/terrain-access'
import { WORLD_GENERATOR_VERSION } from '../../src/core/world-terrain'
import { createWorldSpec } from '../../src/core/world-spec'
import { encode } from '../../src/persistence/schema'
import { fieldGuide } from '../../src/simulation/field-guide'
import { SessionWorld } from '../../src/simulation/objectives'
import { playerControls } from '../fixtures/player'

test('Geführter Einstieg mit Zoom, Abriss, Fortsetzen und erster Lagerplatte', async ({
  page,
}, testInfo) => {
  test.setTimeout(180000)
  const { pose, walk, look, click } = playerControls(page)
  const title = page.locator('#guide-title')
  const target = page.locator('#guide-target')
  const hint = page.locator('#hint')
  const notice = page.locator('#notice')
  const angle = page.locator('#view-angle')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const resume = 'Zurück ins Spiel'

  await page.goto('./?renderer=webgl2')
  await button('Einstellungen').click()
  await page.getByLabel('Diagnose anzeigen').check()
  await button('Zurück').click()
  await button('Klassik').click()
  await expect(title).toHaveText('Orientiere dich am Eisenflöz')
  await expect(target).toContainText('Um die Station')
  const before = await pose()
  await page.mouse.wheel(0, -120)
  await expect(angle).toHaveText('Sichtfeld 49°')
  await expect(title).toHaveText('Sammle Eisenerz')
  await page.waitForTimeout(110)
  await page.mouse.wheel(0, 120)
  await expect(angle).toHaveText('Sichtfeld 64°')
  expect(await pose()).toEqual(before)

  await page.keyboard.press('Escape')
  await button('Einführung ausblenden').click()
  const normalWheel = await page
    .locator('canvas')
    .evaluate((canvas) =>
      canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: 120, cancelable: true })),
    )
  expect(normalWheel).toBe(true)
  await button('Fortsetzen').click()
  await expect(page.locator('#guide')).toBeHidden()
  await page.keyboard.press('Escape')
  await button('Einführung fortsetzen').click()
  await button('Fortsetzen').click()
  await expect(title).toHaveText('Sammle Eisenerz')

  await look(126, 111, 0.04)
  await page.keyboard.press('2')
  await page.mouse.wheel(0, -120)
  await expect(angle).toHaveText('Sichtfeld 49°')
  await expect(hint).toContainText('Boden in 12 m anvisieren')
  await click()
  await expect(notice).toHaveText('Ziel außer Reichweite')
  await click('right')
  await walk(126, 120)
  await walk(104.7, 120)
  await walk(104.7, 126)
  await look(98.8, 126, 0.24)
  await expect(hint).toContainText('Näher gehen (4 m)')
  await page.keyboard.down('e')
  await page.waitForTimeout(1200)
  await page.keyboard.up('e')
  await expect(title).toHaveText('Sammle Eisenerz')
  await walk(102.55, 126)
  await look(98.8, 126, 0.24)
  await page.keyboard.down('e')
  await expect(title).toHaveText('Schmilz einen Eisenbarren', { timeout: 15000 })
  await page.keyboard.up('e')
  await page.keyboard.press('Tab')
  const craft = page.getByRole('button', { name: /Eisen schmelzen/ })
  await expect(craft).toHaveClass('guide-recipe')
  await craft.click()
  await expect(page.locator('.feedback')).toContainText('Hergestellt')
  await button(resume).click()

  async function build(key: string, x: number, z: number, connection?: string) {
    await look(x * 4 + 2, z * 4 + 2, 0.04)
    await page.keyboard.press(key)
    await expect(hint).toContainText('Bereit')
    if (connection) await expect(hint).toContainText(connection)
    await click()
    await expect(notice).toContainText('Gebaut')
  }

  await expect(title).toHaveText('Baue ein Übungsband')
  await build('2', 25, 30)
  await expect(title).toHaveText('Entferne dein Übungsband')
  await page.keyboard.press('Escape')
  await button('Speichern').click()
  await expect(page.locator('.feedback')).toContainText('gespeichert')
  await page.reload()
  await button('Fortsetzen').click()
  await expect(title).toHaveText('Entferne dein Übungsband')
  await look(102, 122, 0.55)
  await expect(hint).toContainText('F Abreißen')
  await page.keyboard.press('b')
  await button('Gebäude entfernen · F').click()
  await expect(hint).toContainText('Rückgabe: 1 × Eisenplatte')
  await page.screenshot({ path: testInfo.outputPath('abrissvorschau.jpg') })
  await click()
  await expect(notice).toContainText('Zurück im Inventar: 1 × Eisenplatte')
  await expect(title).toHaveText('Verlasse den Abrissmodus')
  await click('right')
  await expect(title).toHaveText('Generator bauen')
  await page.keyboard.press('Tab')
  await expect(page.locator('#panel')).toContainText('156 / 500')
  await button(resume).click()

  await walk(102.55, 134)
  await build('7', 26, 33)
  await expect(title).toHaveText('Miner bauen')
  await walk(102.55, 126)
  await build('1', 24, 31)
  await expect(title).toHaveText('Förderband bauen')
  await walk(102.55, 130)
  await page.keyboard.press('r')
  await page.keyboard.press('r')
  await build('2', 24, 32, 'Ausgang trifft Ausgang')
  await expect(title).toHaveText('Förderband falsch ausgerichtet')
  await look(98, 130, 0.55)
  await page.keyboard.press('f')
  await expect(hint).toContainText('Linksklick entfernt Förderband')
  await click()
  await page.keyboard.press('r')
  await page.keyboard.press('r')
  await build('2', 24, 32, '1 Anschluss rastet ein')
  await expect(page.locator('#guide-handoff')).toHaveText('Eisenerz → Förderband', {
    timeout: 8000,
  })

  async function configure(x: number, z: number, recipe: string) {
    await look(x * 4 + 2, z * 4 + 2, 1.2)
    await page.keyboard.press('e')
    await expect(button(recipe)).toHaveClass('guide-recipe')
    await button(recipe).click()
    await button(resume).click()
  }

  await walk(102.55, 134)
  await build('4', 24, 33)
  await configure(24, 33, 'Eisen schmelzen')
  await walk(102.55, 138)
  await build('5', 24, 34)
  await configure(24, 34, 'Platten walzen')
  await walk(102.55, 142)
  await build('6', 24, 35)
  await expect(title).toHaveText('Die erste Eisenplatte wird gefertigt')
  await expect(title).toHaveText('Erste Eisenplatte eingelagert', { timeout: 30000 })
  await page.screenshot({ path: testInfo.outputPath('erste-eisenlinie.jpg') })
  await look(98, 142, 1.2)
  await page.keyboard.press('e')
  await expect(page.locator('#panel')).toContainText('1 × Eisenplatte')
})

// V0.10 H00: der Einstieg einer neuen Welt nennt ein Ziel der Welt — ein bekanntes Eisenlager mit richtiger Entfernung
// und ohne den alten Umweg um die Versorgungsstation (der Bestandskarten).
test('H00: Einstieg einer neuen Welt nennt ein Ziel der Welt statt der alten Flöz-Koordinaten', async ({ page }) => {
  // Startwert 4: die Station steht nicht zwischen Start und Eisen, sonst nennt der Einstieg zu Recht den Weg um sie herum.
  const spec = createWorldSpec({ width: 128, depth: 96, seed: 4, generator: 'world', generatorVersion: WORLD_GENERATOR_VERSION, layout: 'testgrid' })
  const world = new SessionWorld(true, 'industrial', spec)
  world.guide.zoomed = true
  const pose = spawnPose(spec)
  const step = fieldGuide(world)!
  expect(step.title).toBe('Eisenerz schlagen')
  const t = step.target!
  expect(ore(spec, t.x, t.z)).toBe('iron_ore')
  // Erwartete Entfernung vom gespeicherten Spielerstand zur Zellmitte des Ziels (wie in der Draufsicht-Marke).
  const metres = Math.round(Math.hypot((t.x + 0.5) * 4 - pose.x, (t.z + 0.5) * 4 - pose.z))
  await page.goto('./?renderer=webgl2&graphics=low')
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Spielstand importieren', exact: true }).click()
  page.on('dialog', (dialog) => dialog.accept())
  await (await chooser).setFiles({ name: 'einstieg.json', mimeType: 'application/json', buffer: Buffer.from(encode(world, pose)) })
  await page.getByRole('button', { name: 'Fortsetzen', exact: true }).click()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
  await expect(page.locator('#guide-title')).toHaveText('Eisenerz schlagen')
  await expect(page.locator('#guide-target')).toContainText('Eisenflöz · ' + metres + ' m')
  await expect(page.locator('#guide-target')).not.toContainText('Station')
})
