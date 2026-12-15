import { readFileSync } from 'node:fs'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { recipes } from '../../src/data/catalog'
import { encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'
import { playerControls } from '../fixtures/player'

// 0.9.6-F acceptance (D-71): the same iron line built twice in a fresh classic game.
// "alt" places each building through the build menu (B, entry, press). "neu" uses the quick slots, one line drag for the
// belts and the inspector for the recipe. Counted: key presses that act (B, digits, E, Esc), mouse presses (a placement
// click, or a drag as press + release = 1) and menu button clicks. Not counted: walking, the mouse moves that aim,
// and the arrival check and export after the build.
// Aim rays are cast from the eye and stop at 12 units, and a built belt in front of the target blocks them. So placements
// stand east of the column at the target's own z (the ray stays horizontal). Line drags stand where both ends are in reach.

// Line: miner 24,31; belts 24,32..24,37; smelter 24,38; belts 24,39..24,40; storage 24,41.
const column = 24
const cell = (c: number) => c * 4 + 2
const eastOfColumn = 106
const beside = { x: 101, z: 154 } // inside the 4-unit inspect range of the smelter at 98,154

type Counts = { keys: number; presses: number; menu: number }
function meter(page: Page) {
  const counts: Counts = { keys: 0, presses: 0, menu: 0 }
  return {
    counts,
    key: async (name: string) => {
      counts.keys++
      await page.keyboard.press(name)
    },
    press: async () => {
      counts.presses++
      await page.mouse.down()
      await page.mouse.up()
    },
    menu: async (locator: Locator) => {
      counts.menu++
      await locator.click()
    },
    drag: async (move: () => Promise<void>) => {
      counts.presses++
      await page.mouse.down()
      await move()
      await page.mouse.up()
    },
  }
}
type Meter = ReturnType<typeof meter>

function scriptedStart() {
  const world = new SessionWorld()
  world.inventory = { iron_plate: 100, iron_rod: 100 }
  world.guide.enabled = false
  return world
}

async function startRun(page: Page) {
  await page.goto('./?renderer=webgl2')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const chooser = page.waitForEvent('filechooser')
  await button('Spielstand importieren').click()
  page.once('dialog', (dialog) => dialog.accept())
  await (await chooser).setFiles({
    name: 'linie.json',
    mimeType: 'application/json',
    buffer: Buffer.from(encode(scriptedStart(), { x: eastOfColumn, y: 1.75, z: cell(31), yaw: 0, pitch: 0.06 })),
  })
  await button('Einstellungen').click()
  await page.getByLabel('Diagnose anzeigen').check()
  await expect(page.locator('#graphics-info')).toContainText('Aktive Grafik · WebGL 2')
  await button('Zurück').click()
  await button('Fortsetzen').click()
  return playerControls(page)
}

async function buildAlt(page: Page) {
  const { look, walk } = playerControls(page)
  const m = meter(page)
  const build = async (kind: string, z: number) => {
    await walk(eastOfColumn, cell(z))
    await m.key('b')
    await m.menu(page.locator(`[data-act="select/${kind}"]`))
    await look(cell(column), cell(z), 0)
    await m.press()
  }
  await build('miner', 31)
  for (const z of [32, 33, 34, 35, 36, 37]) await build('belt', z)
  await build('smelter', 38)
  await build('belt', 39)
  await build('belt', 40)
  await recipe(page, m)
  await build('storage', 41)
  return m.counts
}

async function buildNeu(page: Page) {
  const { look, walk } = playerControls(page)
  const m = meter(page)
  const slot = async (key: string, z: number) => {
    await m.key(key)
    await look(cell(column), cell(z), 0)
    await m.press()
  }
  const line = async (key: string, from: number, to: number) => {
    await m.key(key)
    await look(cell(column), cell(from), 0)
    await m.drag(() => look(cell(column), cell(to), 0))
  }
  await walk(eastOfColumn, cell(31))
  await slot('1', 31)
  // Two line drags, each with both ends within about 7 units of the standing point.
  await walk(104, 134)
  await m.key('2')
  await look(cell(column), cell(32), 0)
  await m.drag(() => look(cell(column), cell(34), 0))
  await walk(104, 146)
  await look(cell(column), cell(35), 0)
  await m.drag(() => look(cell(column), cell(37), 0))
  await walk(eastOfColumn, cell(38))
  await slot('4', 38)
  await walk(104, 160)
  await line('2', 39, 40)
  await recipe(page, m)
  await walk(eastOfColumn, cell(41))
  await slot('6', 41)
  return m.counts
}

// The smelter's recipe through the inspector: E on the building, the recipe button, then back to the game.
async function recipe(page: Page, m: Meter) {
  const { look, walk } = playerControls(page)
  await walk(beside.x, beside.z)
  await look(cell(column), cell(38), 1)
  await m.key('e')
  await m.menu(page.getByRole('button', { name: recipes.smelt_iron.label, exact: true }))
  await m.menu(page.getByRole('button', { name: 'Zurück ins Spiel', exact: true }))
}

// Outside the count. The scripted save has no power, so no ingot is produced; the fallback checks the chain instead:
// the storage is fed by the smelter over the belts, and the smelter is fed by the miner over the belts, with its recipe set.
async function arrived(page: Page) {
  const { walk, look } = playerControls(page)
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await walk(beside.x, cell(41))
  await look(cell(column), cell(41), 1)
  await page.keyboard.press('e')
  await expect(page.locator('#panel')).toContainText('Zuführung')
  await expect(page.locator('#panel')).toContainText('Schmelzer #')
  await button('Zurück ins Spiel').click()
  await walk(beside.x, beside.z)
  await look(cell(column), cell(38), 1)
  await page.keyboard.press('e')
  await expect(page.locator('#panel')).toContainText('Miner #')
  await expect(page.locator('#panel')).toContainText('Rezept · ' + recipes.smelt_iron.label)
  await button('Zurück ins Spiel').click()
}

// Buildings as kind, position, rotation and recipe, without ids or runtime state.
function layout(save: { buildings: { kind: string; x: number; z: number; rotation: number; recipe: string | null }[] }) {
  return save.buildings
    .map((b) => ({ kind: b.kind, x: b.x, z: b.z, rotation: b.rotation, recipe: b.recipe }))
    .sort((a, b) => a.z - b.z || a.x - b.x || a.kind.localeCompare(b.kind))
}

async function exportLayout(page: Page) {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await page.keyboard.press('Escape')
  await expect(page.locator('#panel')).toHaveAttribute('data-screen', 'pause')
  const [download] = await Promise.all([page.waitForEvent('download'), button('JSON exportieren').click()])
  return layout(JSON.parse(readFileSync((await download.path())!, 'utf8')))
}

test('Dieselbe Eisenlinie mit neuen Schnellwahl- und Linienwegen braucht mindestens 30 % weniger Bauinteraktionen', async ({ page }, testInfo) => {
  test.setTimeout(8 * 60 * 1000)

  await startRun(page)
  const altCounts = await buildAlt(page)
  await arrived(page)
  const altLayout = await exportLayout(page)

  await startRun(page)
  const neuCounts = await buildNeu(page)
  await arrived(page)
  const neuLayout = await exportLayout(page)

  const total = (c: Counts) => c.keys + c.presses + c.menu
  const altTotal = total(altCounts)
  const neuTotal = total(neuCounts)
  const report = `Bauinteraktionen · alt ${altTotal} (Tasten ${altCounts.keys}, Mausdrücke ${altCounts.presses}, Menüklicks ${altCounts.menu}) · neu ${neuTotal} (Tasten ${neuCounts.keys}, Mausdrücke ${neuCounts.presses}, Menüklicks ${neuCounts.menu})`
  console.log(report)
  testInfo.annotations.push({ type: 'interaction-count', description: report })

  expect(neuTotal).toBeLessThanOrEqual(0.7 * altTotal)
  expect(neuLayout).toEqual(altLayout)
  expect(altLayout.find((b) => b.kind === 'smelter')?.recipe).toBe('smelt_iron')
  expect(altLayout.filter((b) => b.kind === 'belt').length).toBe(8)
})
