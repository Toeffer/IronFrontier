import { expect, test, type Page } from '@playwright/test'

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
