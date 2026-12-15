import { expect, test, type Page } from '@playwright/test'
import { recipes } from '../../src/data/catalog'
import { spawn } from '../../src/core/terrain'
import { encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'
import { playerControls } from '../fixtures/player'

// V0.9.6-D: line undo (Ctrl+Z) and area demolition in the overview. The line is three belts (quick slot 2).
const notice = (page: Page) => page.locator('#notice')
const hint = (page: Page) => page.locator('#hint')
const canvas = (page: Page) => page.locator('canvas')

async function move(page: Page, movementX: number, movementY: number) {
  await canvas(page).dispatchEvent('mousemove', { movementX, movementY })
}

// Moves the cursor in small steps until the hint shows the wanted text; the drag itself is held by the caller.
async function stepUntil(page: Page, step: [number, number], text: string) {
  for (let i = 0; i < 120; i++) {
    if (((await hint(page).textContent()) ?? '').includes(text)) return
    await move(page, step[0], step[1])
    await page.waitForTimeout(60)
  }
  await expect(hint(page)).toContainText(text)
}

async function startWorld(page: Page) {
  await page.goto('./?renderer=webgl2')
  await page.getByRole('button', { name: 'Klassik · V0.9', exact: true }).click()
  await expect(page.locator('#hud')).toHaveAttribute('data-view', 'ego')
  await page.keyboard.press('v')
  await expect(page.locator('#hud')).toHaveAttribute('data-view', 'overview')
  await page.keyboard.press('2')
  // The cursor is clamped to the canvas: this path leads from the centre to a free cell in front of the player.
  await move(page, -258, 0)
  await move(page, 258, -310)
  await move(page, 0, 130)
  await expect(hint(page)).toContainText('Bereit')
}

async function buildThreeBelts(page: Page) {
  await page.mouse.down()
  await stepUntil(page, [12, 0], 'Linie 3 Felder')
  await page.mouse.up()
  await expect(notice(page)).toContainText('Linie gebaut')
}

test('Ctrl+Z nimmt die letzte Linie zurück und ist danach aufgebraucht', async ({ page }, testInfo) => {
  await startWorld(page)
  await buildThreeBelts(page)
  await page.keyboard.press('Control+z')
  await expect(notice(page)).toContainText('Rückgängig · 3 Gebäude entfernt')
  await page.screenshot({ path: testInfo.outputPath('rueckgaengig.jpg') })
  await page.keyboard.press('Control+z')
  await expect(notice(page)).toHaveText('Nichts zum Rückgängigmachen')
})

test('Abriss per Rahmen zeigt die Anzahl und entfernt alle drei Bänder', async ({ page }, testInfo) => {
  await startWorld(page)
  await buildThreeBelts(page)
  await page.keyboard.press('f')
  // The drag starts on the free cell just left of the line (in reach; the blocked belt cells are not reachable as a start) and sweeps right.
  await move(page, -120, 0)
  await page.waitForTimeout(200)
  await page.mouse.down()
  await stepUntil(page, [4, 0], 'Abriss · 3 Gebäude')
  await page.screenshot({ path: testInfo.outputPath('abriss-vorschau.jpg') })
  await page.mouse.up()
  await expect(notice(page)).toContainText('Abgebaut · 3 Gebäude')
  await page.screenshot({ path: testInfo.outputPath('abriss-fertig.jpg') })
})

// 0.9.6-F: Q selects the aimed smelter's kind and copies its settings; the new building takes the recipe. A later slot press would clear the copy.
test('Q kopiert das Rezept, und das neue Gebäude übernimmt es beim Platzieren', async ({ page }) => {
  const world = new SessionWorld()
  expect(world.place({ x: 31, z: 32, rotation: 0, left: false, kind: 'smelter' }, { x: 31, z: 32, range: 6, px: 133, pz: 130 })).toBe('ok')
  world.setRecipe(world.at(31, 32)!, 'smelt_iron')
  world.guide.enabled = false
  await page.goto('./?renderer=webgl2')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const chooser = page.waitForEvent('filechooser')
  await button('Spielstand importieren').click()
  page.once('dialog', (dialog) => dialog.accept())
  await (await chooser).setFiles({
    name: 'kopieren.json',
    mimeType: 'application/json',
    buffer: Buffer.from(encode(world, { ...spawn, yaw: 0 })),
  })
  await button('Einstellungen').click()
  await page.getByLabel('Diagnose anzeigen').check()
  await expect(page.locator('#graphics-info')).toContainText('Aktive Grafik · WebGL 2')
  await button('Zurück').click()
  await button('Fortsetzen').click()
  const { look, click, walk } = playerControls(page)
  await look(126, 130, 1.2)
  await page.keyboard.press('q')
  await expect(hint(page)).toContainText('Einstellungen: Schmelzer · ' + recipes.smelt_iron.label)
  // Inspecting needs the building within 4 units, so the player steps closer; the target cell 33,30 is not the player's own.
  await walk(131, 124)
  // The look height is the ground (0), so the aim ray meets the floor of the cell.
  await look(134, 122, 0)
  await expect(hint(page)).toContainText('Bereit')
  await click()
  await look(134, 122, 1)
  await page.keyboard.press('e')
  await expect(page.locator('#panel')).toContainText('Rezept · ' + recipes.smelt_iron.label)
})
