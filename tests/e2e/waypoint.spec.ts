import { expect, test, type Page } from '@playwright/test'
import { spawnPose } from '../../src/core/terrain-access'
import { WORLD_GENERATOR_VERSION } from '../../src/core/world-terrain'
import { createWorldSpec } from '../../src/core/world-spec'
import { encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'

// V0.10 G03: Wegpunkt auf einer rechteckigen Karte (128 × 96) finden, markieren, ansteuern, anreisen und entfernen.
// Die Karte zeichnet im Maß der Welt (viewBox 0 0 128 96): ein Klick im Osten landet bei großer x, ein Klick unten bei kleiner z (Süden),
// nicht vertauscht; in der Draufsicht springt die Kamera mit „Ansteuern“ zur Zellmitte des Wegpunkts, in der
// Ich-Ansicht führt der HUD-Hinweis mit Richtung und Entfernung; „Hinreisen“ in die Ostregion verkürzt den Weg;
// Löschen räumt Marke, HUD-Hinweis und Kartenmarken weg.
const spec = createWorldSpec({ width: 128, depth: 96, seed: 7, generator: 'world', generatorVersion: WORLD_GENERATOR_VERSION, layout: 'testgrid' })
const back = (page: Page) => page.getByRole('button', { name: 'Zurück ins Spiel', exact: true }).click()

test('Wegpunkt: rechteckige Karte, Ansteuern in der Draufsicht, Anreisen und Löschen', async ({ page }, testInfo) => {
  const world = new SessionWorld(true, 'industrial', spec)
  world.guide.enabled = false
  await page.goto('./?renderer=webgl2&graphics=low')
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Spielstand importieren', exact: true }).click()
  page.on('dialog', (dialog) => dialog.accept())
  await (await chooser).setFiles({ name: 'wegpunkt.json', mimeType: 'application/json', buffer: Buffer.from(encode(world, spawnPose(spec))) })
  await page.getByRole('button', { name: 'Fortsetzen', exact: true }).click()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
  // Karte öffnen und zwei Wegpunkte setzen: zuerst fern im Osten (große x, kleine z: Norden ist oben), dann im Westen.
  await page.keyboard.press('m')
  const map = page.locator('[aria-label="Planetenkarte"]')
  await expect(map).toBeVisible()
  const box = (await map.boundingBox())!
  await map.click({ position: { x: box.width * 0.75, y: box.height * 0.75 } })
  await map.click({ position: { x: box.width * 0.25, y: box.height * 0.75 } })
  await expect(page.locator('#waypoints li')).toHaveCount(2)
  // Der zuletzt gesetzte Wegpunkt steht vorn (aktives Ziel im HUD); der ferne trägt „Ansteuern“.
  await expect(page.locator('#waypoints li').first()).toContainText('Wegpunkt 2')
  await expect(page.locator('#waypoints li').nth(1)).toContainText('Wegpunkt 1')
  await expect(page.locator('#waypoints [data-act="waypoint-go/1"]')).toHaveCount(1)
  // Marken in Feldern: nicht vertauscht, nicht gespiegelt, nicht beschnitten (rechteckige Karte).
  const marks = await map.locator('[data-waypoint] circle').evaluateAll((els) =>
    els.map((e) => ({ x: Number(e.getAttribute('cx')) - 0.5, z: Number(e.getAttribute('cy')) - 0.5 })),
  )
  const east = marks.reduce((a, b) => (a.x > b.x ? a : b)),
    west = marks.reduce((a, b) => (a.x < b.x ? a : b))
  expect(Math.abs(east.x - 96)).toBeLessThanOrEqual(2)
  expect(Math.abs(east.z - 24)).toBeLessThanOrEqual(2)
  expect(Math.abs(west.x - 32)).toBeLessThanOrEqual(2)
  expect(Math.abs(west.z - 24)).toBeLessThanOrEqual(2)
  expect(east.x).toBeGreaterThan(east.z + 30)
  await page.screenshot({ path: testInfo.outputPath('wegpunkt-karte.png') })
  // Draufsicht (V), dann in der Karte den fernen Wegpunkt ansteuern: die Kamera springt zu seiner Zellmitte.
  await back(page)
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
  await page.keyboard.press('v')
  await expect(page.locator('#hud')).toHaveAttribute('data-view', 'overview')
  await expect(page.locator('body')).toHaveAttribute('data-waypoint-beam', 'mark')
  await page.keyboard.press('m')
  await page.locator('#waypoints [data-act="waypoint-go/1"]').click()
  await expect(page.locator('#waypoints li').first()).toContainText('Wegpunkt 1')
  const target = Math.round((east.x + 0.5) * 4) + ',' + Math.round((east.z + 0.5) * 4)
  await back(page)
  await expect.poll(() => page.evaluate(() => document.body.dataset.overviewAt)).toBe(target)
  await page.screenshot({ path: testInfo.outputPath('wegpunkt-draufsicht.png') })
  // Zurück in der Ich-Ansicht: Lichtsäule an, HUD nennt Richtung und Entfernung.
  await page.keyboard.press('v')
  await expect(page.locator('#hud')).toHaveAttribute('data-view', 'ego')
  await expect(page.locator('body')).toHaveAttribute('data-waypoint-beam', 'beam')
  await expect(page.locator('#waypoint')).toBeVisible()
  const hintDistance = async () => {
    const text = await page.locator('#waypoint').innerText()
    return text.includes('erreicht') ? 0 : Number(/(\d+) m/.exec(text)?.[1] ?? Infinity)
  }
  const before = await hintDistance()
  expect(before).toBeGreaterThan(0)
  // Anreisen: „Hinreisen“ in die Ostregion verkürzt den Weg zum Wegpunkt im Osten (bis auf „erreicht“).
  await page.keyboard.press('m')
  await page.locator('#logistics-regions [data-region="east"] [data-act="travel/east"]').click()
  await back(page)
  await expect.poll(hintDistance).toBeLessThan(before)
  // Löschen: beide Wegpunkte entfernen — Marke, HUD-Hinweis und Kartenmarken verschwinden.
  await page.keyboard.press('m')
  await page.locator('#waypoints [data-act="waypoint-remove/0"]').click()
  await expect(page.locator('#waypoints li')).toHaveCount(1)
  await page.locator('#waypoints [data-act="waypoint-remove/0"]').click()
  await expect(page.locator('#waypoints')).toContainText('Klick auf die Karte setzt einen Wegpunkt')
  await expect(map.locator('[data-waypoint]')).toHaveCount(0)
  await back(page)
  await expect(page.locator('#waypoint')).toBeHidden()
  await expect(page.locator('body')).toHaveAttribute('data-waypoint-beam', '')
})
