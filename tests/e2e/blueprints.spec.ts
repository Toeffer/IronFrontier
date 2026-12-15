import { expect, test, type Page } from '@playwright/test'
import { writeFileSync } from 'node:fs'

// V0.9.6-E: building groups. The line is three belts (quick slot 2), captured as one group with the area drag.
const notice = (page: Page) => page.locator('#notice')
const hint = (page: Page) => page.locator('#hint')
const canvas = (page: Page) => page.locator('canvas')
const feedback = (page: Page) => page.locator('#panel .feedback')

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

// Opens the Baugruppen tab of the build menu and starts a capture; the drag sweeps across the three belts.
async function captureLine(page: Page, name: string) {
  await page.keyboard.press('b')
  await page.getByRole('button', { name: 'Baugruppen', exact: true }).click()
  await page.getByRole('button', { name: 'Neue Baugruppe', exact: true }).click()
  await expect(hint(page)).toContainText('Rechteck ziehen')
  await move(page, -120, 0)
  await page.waitForTimeout(200)
  await page.mouse.down()
  await stepUntil(page, [4, 0], 'Baugruppe · 3 Gebäude')
  await page.mouse.up()
  await expect(page.getByRole('heading', { name: 'Baugruppe benennen' })).toBeVisible()
  await page.locator('#group-name').fill(name)
  await page.locator('#group-name').press('Enter')
  await expect(feedback(page)).toContainText('Gespeichert · ' + name)
}

test('Baugruppe erfassen, benennen, bauen und mit Strg+Z zurücknehmen', async ({ page }, testInfo) => {
  await startWorld(page)
  // One belt at the aim: it is the neighbour that the group joins. Its anchor cell is in build range.
  await page.keyboard.press('2')
  await page.mouse.down()
  await page.mouse.up()
  await expect(notice(page)).toContainText('Gebaut · Förderband')
  await page.keyboard.press('b')
  await page.getByRole('button', { name: 'Baugruppen', exact: true }).click()
  await page.getByRole('button', { name: 'Neue Baugruppe', exact: true }).click()
  await expect(hint(page)).toContainText('Rechteck ziehen')
  await page.mouse.down()
  await page.mouse.up()
  await expect(page.getByRole('heading', { name: 'Baugruppe benennen' })).toBeVisible()
  await page.locator('#group-name').fill('Einzel')
  await page.locator('#group-name').press('Enter')
  await expect(feedback(page)).toContainText('Gespeichert · Einzel')
  await page.screenshot({ path: testInfo.outputPath('baugruppe-liste.jpg') })
  await page.getByRole('button', { name: 'Bauen', exact: true }).click()
  // The aim stays on the belt; stepping north reaches the free cell behind it, where the group's belt feeds the old one.
  await stepUntil(page, [0, -6], 'Verbindet sich mit')
  await page.mouse.down()
  await page.mouse.up()
  await expect(notice(page)).toContainText('erneut klicken zum Bauen')
  await page.screenshot({ path: testInfo.outputPath('baugruppe-warnung.jpg') })
  await page.mouse.down()
  await page.mouse.up()
  await expect(notice(page)).toContainText('Baugruppe gebaut · Einzel · 1 Gebäude')
  await page.keyboard.press('Control+z')
  await expect(notice(page)).toContainText('Rückgängig · 1 Gebäude entfernt')
})

test('Baugruppe exportieren, löschen, importieren und eine ungültige Datei ablehnen', async ({ page }, testInfo) => {
  await startWorld(page)
  await buildThreeBelts(page)
  await captureLine(page, 'Export')
  await page.getByRole('button', { name: 'Baugruppen', exact: true }).click()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Exportieren', exact: true }).click()
  const file = await download
  expect(file.suggestedFilename()).toBe('Export.iffb.json')
  const exported = testInfo.outputPath('Export.iffb.json')
  await file.saveAs(exported)

  page.once('dialog', (d) => d.accept())
  await page.getByRole('button', { name: 'Löschen', exact: true }).click()
  await expect(page.locator('#panel')).toContainText('Noch keine Baugruppe')

  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Baugruppe importieren', exact: true }).click()
  ;(await chooser).setFiles(exported)
  await expect(page.locator('#group-list')).toContainText('Export')

  writeFileSync(testInfo.outputPath('kaputt.iffb.json'), JSON.stringify({ format: 'andere-datei', version: 1 }))
  const bad = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Baugruppe importieren', exact: true }).click()
  ;(await bad).setFiles(testInfo.outputPath('kaputt.iffb.json'))
  await expect(feedback(page)).toContainText('Falsches Format')
  await expect(page.locator('#group-list strong')).toHaveCount(1)
  await page.screenshot({ path: testInfo.outputPath('baugruppe-import-abgelehnt.jpg') })
})
