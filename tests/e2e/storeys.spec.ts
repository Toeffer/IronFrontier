import { readFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test, type Page } from '@playwright/test'
import { decode, encode } from '../../src/persistence/schema'
import type { Pose } from '../../src/core/terrain'
import type { SessionWorld } from '../../src/simulation/objectives'

// 0.9.8-B (D-73): stairs and decks in the Foundations rules. The schema-24 fixture is the base world.
const saved = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../fixtures/saves/v24-097-foundations-iron.json'), 'utf8')

async function load(page: Page, w: SessionWorld, pose: Pose) {
  await page.goto('./?renderer=webgl2')
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Spielstand importieren', exact: true }).click()
  page.removeAllListeners('dialog')
  page.on('dialog', (dialog) => dialog.accept())
  await (await chooser).setFiles({ name: 'geschoss.json', mimeType: 'application/json', buffer: Buffer.from(encode(w, pose)) })
  await page.getByRole('button', { name: 'Fortsetzen', exact: true }).click()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
}

async function exported(page: Page) {
  await page.keyboard.press('Escape')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'JSON exportieren' }).click()
  return decode(await readFile((await (await download).path())!, 'utf8'))
}

test('Treppe hinauf auf die Stahlbühne und ein Band in Geschoss 1 bauen', async ({ page }, testInfo) => {
  const w = decode(saved).world
  w.guide.enabled = false
  w.inventory = { iron_plate: 40, iron_rod: 20 }
  // Stairs at (30, 36) rise toward +z onto two decks at (30, 37) and (30, 38).
  for (const [kind, z] of [['stairs', 36], ['deck', 37], ['deck', 38]] as const)
    expect(w.place({ kind, x: 30, z, rotation: 0, left: false }, { x: 30, z, range: 3, px: 30 * 4 - 6, pz: z * 4 + 2 }), kind).toBe('ok')
  await load(page, w, { x: 122, y: 1.75, z: 144.5, pitch: 0, yaw: 0 })

  // About 7 m forward: up the stairs and onto the first deck, which spans z 148 to 156.
  await page.keyboard.down('w')
  await page.waitForTimeout(1600)
  await page.keyboard.up('w')
  await page.waitForTimeout(300)
  const walked = await exported(page)
  expect(walked.pose.z).toBeGreaterThan(148)
  expect(walked.pose.z).toBeLessThan(156)
  expect(walked.pose.y).toBeGreaterThan(5.5)
  expect(walked.pose.y).toBeLessThan(6)

  // On the far deck, looking back down at the near one: a belt goes onto storey 1.
  await load(page, walked.world, { x: 122, y: 5.75, z: 154, pitch: 0.5, yaw: Math.PI })
  await page.keyboard.press('b')
  await page.locator('#panel [data-act="select/belt"]').click()
  await expect(page.locator('#hint')).toContainText('Förderband')
  await page.mouse.down()
  await page.mouse.up()
  await expect(page.locator('#notice')).toContainText('Gebaut')
  await page.screenshot({ path: testInfo.outputPath('geschoss-band.png') })
  const built = (await exported(page)).world
  const belt = built.at(30, 37, 1)
  expect(belt?.kind).toBe('belt')
  expect(belt?.storey).toBe(1)
  expect(built.at(30, 37)).toBeUndefined()
})

// D-86: the copied settings go to the new building on the deck, not to the empty cell below it.
test('Kopierte Einstellungen gehen auf der Bühne an das neue Gebäude', async ({ page }) => {
  const w = decode(saved).world
  w.guide.enabled = false
  w.inventory = { iron_plate: 60, iron_rod: 30 }
  const put = (kind: Parameters<typeof w.place>[0]['kind'], z: number, storey = 0) =>
    expect(w.place({ kind, x: 30, z, rotation: 0, left: false, storey }, { x: 30, z, range: 3, px: 114, pz: z * 4 + 2 }), kind).toBe('ok')
  for (const z of [37, 38, 39]) put('deck', z)
  put('smelter', 39, 1)
  w.setRecipe(w.at(30, 39, 1)!, 'smelt_iron')
  await load(page, w, { x: 122, y: 5.75, z: 154, pitch: 0, yaw: 0 })
  await page.keyboard.press('q')
  await expect(page.locator('#hint')).toContainText('Einstellungen: Schmelzer')
  // Turn around and look down at the free deck.
  await page.dispatchEvent('canvas', 'mousemove', { movementX: Math.round(Math.PI / 0.002), movementY: 250 })
  await expect(page.locator('#hint')).toContainText('Bereit')
  await page.mouse.down()
  await page.mouse.up()
  await expect(page.locator('#notice')).toContainText('Einstellungen übernommen')
  const built = (await exported(page)).world
  expect(built.at(30, 37, 1)).toMatchObject({ kind: 'smelter', recipe: 'smelt_iron' })
  expect(built.at(30, 37)).toBeUndefined()
})

// D-87: the demolition drag takes both storeys of its cells.
test('Der Abrissrahmen nimmt Bühnen samt Aufbau und Boden mit', async ({ page }) => {
  const w = decode(saved).world
  w.guide.enabled = false
  w.inventory = { iron_plate: 60, iron_rod: 30 }
  const put = (kind: Parameters<typeof w.place>[0]['kind'], z: number, storey = 0) =>
    expect(w.place({ kind, x: 30, z, rotation: 0, left: false, storey }, { x: 30, z, range: 3, px: 114, pz: z * 4 + 2 }), kind).toBe('ok')
  put('belt', 36)
  for (const z of [36, 37, 38]) put('deck', z)
  put('belt', 36, 1)
  await load(page, w, { x: 122, y: 5.75, z: 154, pitch: 0.5, yaw: Math.PI })
  await page.keyboard.press('f')
  await expect(page.locator('#hint')).toContainText('Linksklick entfernt Stahlbühne')
  await page.mouse.down()
  await page.dispatchEvent('canvas', 'mousemove', { movementX: 0, movementY: -125 })
  await expect(page.locator('#hint')).toContainText('4 Gebäude')
  await page.mouse.up()
  await expect(page.locator('#notice')).toContainText('Abgebaut · 4 Gebäude')
  const left = (await exported(page)).world
  for (const z of [36, 37]) expect([left.at(30, z), left.at(30, z, 1)]).toEqual([undefined, undefined])
  expect([...left.buildings.values()].filter((b) => b.x === 30 && b.kind === 'deck').map((b) => b.z)).toEqual([38])
})

// The riser needs Fluidtechnik deep in the research tree; its network is covered in tests/integration/storeys.test.ts.
test('Förderlift, Draufsicht mit ausgeblendetem Geschoss 1', async ({ page }, testInfo) => {
  const w = decode(saved).world
  w.guide.enabled = false
  w.inventory = { iron_plate: 60, iron_rod: 30 }
  const put = (kind: Parameters<typeof w.place>[0]['kind'], x: number, z: number, storey = 0, left = false) =>
    expect(w.place({ kind, x, z, rotation: 0, left, storey }, { x, z, range: 3, px: x * 4 - 6, pz: z * 4 + 2 }), kind).toBe('ok')
  // Belt, lift, two decks with a belt on top.
  put('belt', 30, 36)
  put('lift', 30, 37)
  for (const z of [38, 39]) put('deck', 30, z)
  put('belt', 30, 38, 1)
  await load(page, w, { x: 126, y: 1.75, z: 138, pitch: 0.12, yaw: 0.15 })
  await page.screenshot({ path: testInfo.outputPath('foerderlift.png') })
  await page.keyboard.press('v')
  await page.waitForTimeout(800)
  await page.screenshot({ path: testInfo.outputPath('draufsicht.png') })
  await page.keyboard.press('h')
  await expect(page.locator('#notice')).toContainText('Geschoss 1 ausgeblendet')
  await page.screenshot({ path: testInfo.outputPath('draufsicht-ohne-geschoss-1.png') })
  await page.keyboard.press('h')
  await expect(page.locator('#notice')).toContainText('Geschoss 1 eingeblendet')
})

// D-80 B: the riser joins a ground pipe and a pipe on the deck; it is drawn, survives the export and shows both storeys.
test('Steigleitung zwischen Geschoss 0 und Geschoss 1', async ({ page }, testInfo) => {
  // The rail-signal fixture has Fluidtechnik researched; the cells around (30, 36) are free there.
  const w = decode(readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../fixtures/saves/v25-099-rail-signals.json'), 'utf8')).world
  w.guide.enabled = false
  w.inventory = { iron_plate: 20, iron_rod: 20, steel_plate: 20 }
  const put = (kind: Parameters<typeof w.place>[0]['kind'], x: number, z: number, storey = 0) =>
    expect(w.place({ kind, x, z, rotation: 0, left: false, storey }, { x, z, range: 3, px: x * 4 - 6, pz: z * 4 + 2 }), kind).toBe('ok')
  put('pipe_riser', 30, 37)
  put('pipe', 30, 36)
  put('deck', 30, 36)
  put('pipe', 30, 36, 1)
  await load(page, w, { x: 126, y: 1.75, z: 132, pitch: 0.12, yaw: 0.15 })
  await page.waitForTimeout(500)
  await page.screenshot({ path: testInfo.outputPath('steigleitung.png') })
  const back = (await exported(page)).world
  const kinds = [...back.buildings.values()].filter((b) => b.x === 30 && (b.z === 36 || b.z === 37)).map((b) => b.kind + '@' + (b.storey ?? 0)).sort()
  expect(kinds).toEqual(['deck@0', 'pipe@0', 'pipe@1', 'pipe_riser@0'])
})

// 0.9.8-D: the acceptance hall from tests/integration/iron-hall.test.ts runs in the browser.
test('Zweigeschossige Eisenhalle läuft im Spiel weiter', async ({ page }, testInfo) => {
  const { world, pose } = decode(readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../fixtures/saves/v25-098-iron-hall.json'), 'utf8'))
  world.guide.enabled = false
  const before = [...world.buildings.values()].find((b) => b.kind === 'storage' && b.x === 12)!.input.iron_ingot ?? 0
  expect(pose).toBeDefined()
  await load(page, world, { x: 66, y: 1.75, z: 66, pitch: -0.05, yaw: -Math.PI / 2 })
  await page.waitForTimeout(8000)
  await page.screenshot({ path: testInfo.outputPath('eisenhalle.png') })
  const after = (await exported(page)).world
  const storage = [...after.buildings.values()].find((b) => b.kind === 'storage' && b.x === 12)!
  expect(storage.input.iron_ingot ?? 0).toBeGreaterThan(before)
  expect(after.at(12, 17, 1)?.kind).toBe('smelter')
})
