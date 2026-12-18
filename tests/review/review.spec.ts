import { execSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import type { Pose } from '../../src/core/terrain'
import { playerControls } from '../fixtures/player'

// Visual review (npm run review). Not part of npm test or npm run test:e2e.
const saves = process.env.IRON_FRONTIER_REVIEW_DIR
if (!saves) throw Error('IRON_FRONTIER_REVIEW_DIR fehlt · Prüfung über npm run review starten')
const out = resolve('art/review')
const v5 = resolve('tests/fixtures/saves/v5-040-phase-b.json')
mkdirSync(out, { recursive: true })
test.use({ viewport: { width: 1920, height: 1080 } })
test.describe.configure({ mode: 'serial' })

const git = (command: string) => execSync(command, { encoding: 'utf8' }).trim()
const commit = git('git rev-parse --short HEAD') + (git('git status --porcelain') ? ' + Arbeitsstand' : '')
const entries: Record<string, string>[] = []

type Info = { renderer: string; profile: string }
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const saved = (name: string) => join(saves!, name)

// Renderer and profile as the game reports them in the settings menu (start menu, diagnostics on for the HUD).
async function probe(page: Page, diagnostics: boolean): Promise<Info> {
  await button(page, 'Einstellungen').click()
  await page.getByLabel('Diagnose anzeigen').check()
  const renderer = (await page.locator('#graphics-info').innerText()).trim()
  const profile = await page.getByLabel('Grafikprofil').inputValue()
  if (!diagnostics) await page.getByLabel('Diagnose anzeigen').uncheck()
  await button(page, 'Zurück').click()
  return { renderer, profile }
}

async function load(page: Page, file: string) {
  const chooser = page.waitForEvent('filechooser')
  await button(page, 'Spielstand importieren').click()
  page.once('dialog', (dialog) => dialog.accept())
  await (await chooser).setFiles(file)
  await expect(page.locator('.feedback')).toContainText('Import abgeschlossen')
  await button(page, 'Fortsetzen').click()
  await expect(page.locator('#hud')).toBeVisible()
}

async function lockPointer(page: Page) {
  const size = page.viewportSize()!
  await page.mouse.click(size.width / 2, size.height / 2)
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
}

// The game may move a saved pose that stands in a building; the diagnostics position shows whether it was kept.
async function expectPose(page: Page, file: string) {
  const want: Pose = JSON.parse(readFileSync(file, 'utf8')).player
  await expect(page.locator('#diag')).toContainText('Pitch')
  const match = (await page.locator('#diag').innerText()).match(/X ([-\d.]+) · Z ([-\d.]+)/)!
  expect(Math.hypot(+match[1] - want.x, +match[2] - want.z)).toBeLessThan(0.5)
}

// Switches the diagnostics line off again through the pause menu; the camera keeps its view.
async function hideDiagnostics(page: Page) {
  await page.keyboard.press('Escape')
  await button(page, 'Einstellungen').click()
  await page.getByLabel('Diagnose anzeigen').uncheck()
  await button(page, 'Zurück').click()
  await button(page, 'Fortsetzen').click()
  await expect(page.locator('#hud')).toBeVisible()
}

// Turns the camera from a known pose towards a point, like playerControls.look, without the diagnostics line.
async function aimFrom(page: Page, from: Pick<Pose, 'x' | 'z' | 'yaw' | 'pitch'>, x: number, z: number, y = 1) {
  const dx = x - from.x,
    dz = z - from.z
  const yaw = Math.atan2(dx, dz) - from.yaw
  const pitch = Math.atan2(1.75 - y, Math.hypot(dx, dz)) - from.pitch
  await page.dispatchEvent('canvas', 'mousemove', {
    movementX: Math.round(Math.atan2(Math.sin(yaw), Math.cos(yaw)) / 0.002),
    movementY: Math.round(pitch / 0.002),
  })
  await page.waitForTimeout(210)
}

async function shot(page: Page, name: string, view: string, info: Info) {
  const size = page.viewportSize()!
  await page.screenshot({ path: join(out, name + '.jpg'), type: 'jpeg', quality: 80 })
  entries.push({
    file: name + '.jpg',
    view,
    resolution: size.width + '×' + size.height,
    renderer: info.renderer,
    profile: info.profile,
    commit,
  })
}

test.afterAll(() => {
  writeFileSync(
    join(out, 'manifest.json'),
    JSON.stringify({ commit, generated: new Date().toISOString(), entries }, null, 2) + '\n',
  )
})

test('01_spawn', async ({ page }) => {
  await page.goto('./')
  const info = await probe(page, false)
  await button(page, 'Neues Spiel').click()
  await expect(page.locator('#hud')).toBeVisible()
  await page.waitForTimeout(1500)
  await shot(page, '01_spawn', 'Neues Spiel, erste Person am Startpunkt', info)
})

test('02_machine_lineup', async ({ page }) => {
  await page.goto('./')
  const info = await probe(page, false)
  await load(page, saved('lineup.json'))
  await page.waitForTimeout(1500)
  await shot(page, '02_machine_lineup', 'Maschinenaufstellung: alle Arten in vier Drehungen, Überblick von Süden', info)
})

test('02b_machine_lineup_close', async ({ page }) => {
  await page.goto('./')
  const info = await probe(page, false)
  await load(page, saved('lineup-close.json'))
  await page.waitForTimeout(1500)
  await shot(page, '02b_machine_lineup_close', 'Maschinenaufstellung aus der Nähe: 2 × 2 Maschinen und Koksofen mit Statuslampen', info)
})

test('02c_energy_lineup', async ({ page }) => {
  await page.goto('./')
  const info = await probe(page, false)
  await load(page, saved('lineup-energie.json'))
  await page.waitForTimeout(1500)
  await shot(page, '02c_energy_lineup', 'Energiegebäude: Aluminiumwerk, Legierungswerk, Batteriefertiger, Speicherbank in vier Drehungen', info)
})

test('03_active_iron_line', async ({ page }) => {
  await page.goto('./')
  const info = await probe(page, false)
  await load(page, v5)
  await page.waitForTimeout(3000)
  await shot(page, '03_active_iron_line', 'Laufende Eisenlinie im Phase-B-Stand (Fixture v5)', info)
})

test('04_belt_curve_splitter', async ({ page }) => {
  await page.goto('./')
  // Close view of the plate splitter (22, 17) with its curves; the saved pose already faces it.
  const info = await probe(page, true)
  await load(page, saved('motor-splitter.json'))
  await expectPose(page, saved('motor-splitter.json'))
  await hideDiagnostics(page)
  await shot(page, '04_belt_curve_splitter', 'Förderbänder, Kurven und Splitter der Plattenlinie', info)
})

test('05_build_ghost_invalid', async ({ page }) => {
  await page.goto('./')
  const info = await probe(page, false)
  // The close save looks at a grey storage with grass behind it; the crosshair rests on it.
  await load(page, saved('lineup-storage.json'))
  // Digit 2 selects the belt; the aimed cell is occupied, so the ghost is red with its reason.
  await page.keyboard.press('Digit2')
  await expect(page.locator('#hint')).toContainText('Zelle belegt')
  await shot(page, '05_build_ghost_invalid', 'Bauvorschau auf belegte Zelle: rotes Geistbild mit Grund', info)
})

test('06_machine_panel', async ({ page }) => {
  await page.goto('./')
  const info = await probe(page, true)
  await load(page, v5)
  await lockPointer(page)
  // Steelworks (23, 27) is running in the fixture. Interaction reaches about 4 m; the route follows free cells
  // around the buildings to cell (22, 26), next to the steelworks corner.
  const player = playerControls(page)
  for (const [x, z] of [
    [114, 114],
    [110, 94],
    [102, 86],
    [90, 82],
    [90, 106],
  ]) await player.walk(x, z)
  await player.walk(90, 110)
  // The west face (x 92) is within 4 m of the player; the former aim at (93, 112) hit a point beyond the reach.
  await aimFrom(page, await player.pose(), 92.5, 110)
  await page.keyboard.press('KeyE')
  await expect(page.locator('#panel')).toHaveAttribute('data-screen', 'machine')
  await shot(page, '06_machine_panel', 'Maschinenmenü des laufenden Stahlwerks', info)
})

test('07_inventory_720p', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('./')
  const info = await probe(page, false)
  await button(page, 'Neues Spiel').click()
  await expect(page.locator('#hud')).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(page.locator('#panel')).toHaveAttribute('data-screen', 'inventory')
  await shot(page, '07_inventory_720p', 'Inventar bei 1280 × 720', info)
})

test('08_overload', async ({ page }) => {
  await page.goto('./')
  const info = await probe(page, true)
  await load(page, saved('overload.json'))
  await lockPointer(page)
  // The view can still turn for a moment after the pointer lock (two of four runs missed on 16.12.); D-80 C aims
  // again until the hint shows the generator. It is a low block: aim at its middle, not at eye level above it.
  await page.waitForTimeout(1000)
  await expect(async () => {
    await playerControls(page).look(10 * 4 + 2, 10 * 4 + 2, 0.5)
    await expect(page.locator('#hint')).toContainText('Überlast', { timeout: 1500 })
  }).toPass({ timeout: 20000 })
  await hideDiagnostics(page)
  await shot(page, '08_overload', 'Generator mit über 40 MW Verbrauch, Hinweis Überlast', info)
})

test('09_benchmark_300', async ({ page }) => {
  await page.goto('./')
  const info = await probe(page, false)
  await page.goto('./?benchmark=300')
  // Warm-up only: the measurement itself runs longer and is not awaited.
  await page.waitForTimeout(15000)
  await shot(page, '09_benchmark_300', 'Leistungsmessung, Referenzfabrik mit 300 Gebäuden nach 15 s Aufwärmen', {
    renderer: info.renderer,
    profile: 'High (?benchmark=300 erzwingt High)',
  })
})

test('10_webgl_fallback', async ({ page }) => {
  await page.goto('./?renderer=webgl2')
  // Diagnostics stay on, so the WebGL 2 renderer is readable in the image; the view turns to the research lab.
  const info = await probe(page, true)
  await load(page, v5)
  await lockPointer(page)
  await page.waitForTimeout(1000)
  await playerControls(page).look(24 * 4 + 2, 40 * 4 + 2, 1)
  await shot(page, '10_webgl_fallback', 'WebGL-2-Fallback mit dem Phase-B-Stand (Fixture v5)', info)
})

test('11_research', async ({ page }) => {
  await page.goto('./')
  const info = await probe(page, true)
  await load(page, v5)
  await lockPointer(page)
  // Research lab (24, 40): the route follows free cells to cell (24, 39), directly north of the lab.
  const player = playerControls(page)
  for (const [x, z] of [
    [110, 134],
    [110, 154],
    [98, 158],
  ]) await player.walk(x, z)
  await aimFrom(page, await player.pose(), 24 * 4 + 2, 40 * 4 + 2)
  await page.keyboard.press('KeyE')
  await expect(page.locator('#panel')).toHaveAttribute('data-screen', 'research')
  await shot(page, '11_research', 'Forschungsmenü an der Forschungsstation', info)
})

test('12_statistics_bottleneck', async ({ page }) => {
  await page.goto('./')
  const info = await probe(page, false)
  await load(page, v5)
  await lockPointer(page)
  // The statistics need about 10 s of observation before they show rates.
  await page.waitForTimeout(12000)
  await page.keyboard.press('KeyP')
  await expect(page.locator('#panel')).toHaveAttribute('data-screen', 'statistics')
  await shot(page, '12_statistics_bottleneck', 'Produktionsstatistik mit wartenden und blockierten Maschinen', info)
})

test('13_motor_plant', async ({ page }) => {
  await page.goto('./')
  // Overview from north of the motor assemblers; the saved pose must be kept, not snapped to the spawn.
  const info = await probe(page, true)
  await load(page, saved('motor-plant.json'))
  await expectPose(page, saved('motor-plant.json'))
  await hideDiagnostics(page)
  await shot(page, '13_motor_plant', 'Fertige Phase-C-Motorenfabrik im Betrieb', info)
})

test('14_station_phase_c', async ({ page }) => {
  await page.goto('./')
  const info = await probe(page, true)
  await load(page, v5)
  await lockPointer(page)
  // Station (29, 31) lies 4 m from the fixture's spawn pose: step closer, then aim at its centre.
  const player = playerControls(page)
  await player.walk(121, 126)
  await aimFrom(page, await player.pose(), 29 * 4 + 2, 31 * 4 + 2)
  await page.keyboard.press('KeyE')
  await expect(page.locator('#panel')).toHaveAttribute('data-screen', 'station')
  await shot(page, '14_station_phase_c', 'Versorgungsstation in Phase C', info)
})

test('15_hud_720p', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('./')
  const info = await probe(page, false)
  await load(page, v5)
  await page.waitForTimeout(2000)
  await shot(page, '15_hud_720p', 'HUD bei 1280 × 720 im Phase-B-Stand', info)
})
