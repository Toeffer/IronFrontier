import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { enabledMapSizes } from '../../src/data/maps'
import { decode } from '../../src/persistence/schema'
import { planet2, planetSpec } from '../fixtures/planet'

// V0.10 H02: „Neue Welt“ im Startmenü — Größe, Regelprofil und Startwert, Fehler, Abbruch, vorhandener Spielstand.
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const playing = (page: Page) => expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
async function exported(page: Page) {
  await page.keyboard.press('Escape')
  await expect(page.locator('#panel')).toHaveAttribute('data-screen', 'pause')
  const downloaded = page.waitForEvent('download')
  await button(page, 'JSON exportieren').click()
  return decode(await readFile((await (await downloaded).path())!, 'utf8')).world
}

test('H02: Neue Welt — Auswahl, Fehler, Abbruch, Start und Fortsetzen', async ({ page }, info) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto('./?renderer=webgl2&graphics=low')
  await button(page, 'Neue Welt').click()
  const size = page.getByLabel('Kartengröße'),
    seed = page.getByLabel('Startwert', { exact: true })
  await expect(size.locator('option')).toHaveCount(enabledMapSizes().length + Number(existsSync('dist/planet/2/planet.json')))
  await expect(page.locator('#panel')).not.toContainText(/testflat|2\.048 × 2\.048 Zellen/)
  await expect(seed).toHaveValue('7')
  // Größe wechseln: Maße und geprüfter Startwert folgen.
  await size.selectOption('standard')
  await expect(page.locator('#world-hint')).toContainText('4.096 × 4.096 m')
  await expect(seed).toHaveValue('2')
  await size.selectOption('tutorial')
  await expect(seed).toHaveValue('7')
  // Ungültige Eingabe: klarer Fehler, keine Partie; Eingabetaste wirkt wie „Welt starten“.
  await seed.fill('abc')
  await seed.press('Enter')
  await expect(page.locator('.feedback')).toContainText('ganze Zahl von 0 bis 4.294.967.295')
  await expect(seed).toHaveAttribute('aria-invalid', 'true')
  await page.screenshot({ path: info.outputPath('neue-welt.png') })
  // Zurück und Escape führen ins Startmenü, ohne etwas zu beginnen.
  await button(page, 'Zurück').click()
  await expect(button(page, 'Fortsetzen')).toBeDisabled()
  await button(page, 'Neue Welt').click()
  await page.keyboard.press('Escape')
  await expect(page.locator('#panel')).toHaveAttribute('data-screen', 'start')
  // Geprüften Startwert wählen, Klassik-Regeln, starten.
  await button(page, 'Neue Welt').click()
  await button(page, 'Startwert 3').click()
  await page.getByLabel('Regelprofil').selectOption('classic')
  await button(page, 'Welt starten').click()
  await playing(page)
  const classic = await exported(page)
  expect(classic.spec).toMatchObject({ width: 128, depth: 128, seed: 3, generator: 'world' })
  expect(classic.foundations).toBe(false)
  await button(page, 'Speichern').click()
  await expect(page.locator('.feedback')).toContainText('gespeichert')
  // „Fortsetzen“ lädt dieselbe Welt.
  await page.reload()
  await button(page, 'Fortsetzen').click()
  await playing(page)
  expect((await exported(page)).spec).toEqual(classic.spec)
  // Eine neue Partie mit Industrieregeln bekommt ihren eigenen Spielstand (D-89).
  await button(page, 'Hauptmenü').click()
  await button(page, 'Neue Welt').click()
  await page.getByLabel('Startwert', { exact: true }).fill('99')
  await button(page, 'Welt starten').click()
  await playing(page)
  const next = await exported(page)
  expect(next.spec.seed).toBe(99)
  expect(next.profile).toBe('industrial')
  await button(page, 'Hauptmenü').click()
  await button(page, 'Spielstände').click()
  await expect(page.locator('#save-list strong')).toHaveText(['Neue Welt 99', 'Neue Welt 3'])
  expect(errors).toEqual([])
})

// D-99, D-114: „Neues Spiel“ beginnt auf dem Planeten und ohne dessen Bilddaten auf der geprüften Standardkarte; die feste
// Karte bleibt unter „Neue Welt“ wählbar.
const start: Record<string, unknown> = existsSync('dist/planet/2/planet.json') ? { ...planetSpec(planet2(), 1) } : { width: 1024, depth: 1024, seed: 2, generator: 'world' }
test('D-99: Neues Spiel auf dem Startplaneten oder der Standardkarte, feste Karte mit gewähltem Regelprofil', async ({ page }) => {
  await page.goto('./?renderer=webgl2&graphics=low')
  await button(page, 'Neues Spiel').click()
  await playing(page)
  const fresh = await exported(page)
  expect(fresh.spec).toMatchObject(start)
  expect(fresh.profile).toBe('industrial')
  // The page answers slowly as long as the shaders of the planet are compiled.
  await button(page, 'Hauptmenü').click({ timeout: 60_000 })
  await button(page, 'Neue Welt').click()
  await page.getByLabel('Regelprofil').selectOption('classic')
  await button(page, 'Feste Karte starten').click()
  await playing(page)
  const fixed = await exported(page)
  expect(fixed.spec).toMatchObject({ width: 96, depth: 96 })
  expect(fixed.foundations).toBe(false)
})

// Das Erzeugen dauert Sekunden: Klicks währenddessen zählen nicht, und verfällt die Mausfreigabe, geht es im Pausenmenü weiter.
test('D-99: Neues Spiel bleibt nach Doppelklick und verweigerter Mausfreigabe spielbar', async ({ page }) => {
  test.setTimeout(240_000)
  await page.addInitScript(() => {
    const lock = HTMLCanvasElement.prototype.requestPointerLock
    HTMLCanvasElement.prototype.requestPointerLock = function () {
      HTMLCanvasElement.prototype.requestPointerLock = lock
      return Promise.reject(new DOMException('abgelaufen', 'NotAllowedError'))
    }
  })
  await page.goto('./?renderer=webgl2&graphics=low')
  await button(page, 'Neues Spiel').dblclick()
  await expect(page.locator('#panel')).toHaveAttribute('data-screen', 'pause', { timeout: 15000 })
  await expect(page.locator('.feedback')).toContainText('Maussteuerung nicht freigegeben')
  // While the shaders of the planet are compiled the browser lets every click grow too old to capture the mouse.
  if ('layout' in start) await expect(page.locator('body')).toHaveAttribute('data-planet', 'ready', { timeout: 150_000 })
  await button(page, 'Fortsetzen').click()
  await playing(page)
  expect((await exported(page)).spec).toMatchObject(start)
})

// H01b/H01c: jede größere Stufe startet im Browser aus dem Menü und bleibt in Ich-Ansicht, Karte und Draufsicht flüssig.
for (const m of enabledMapSizes().filter((m) => m.id !== 'tutorial'))
  test('H01: ' + m.label + ' ' + m.width + ' × ' + m.depth + ' startet und bleibt bedienbar', async ({ page }, info) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(String(e)))
    await page.goto('./?renderer=webgl2&graphics=low')
    await button(page, 'Neue Welt').click()
    await page.getByLabel('Kartengröße').selectOption(m.id)
    const begin = Date.now()
    await button(page, 'Welt starten').click()
    await playing(page)
    const load = Date.now() - begin
    const frames = () =>
      page.evaluate(
        () =>
          new Promise<{ p95: number; fps: number }>((done) => {
            const gaps: number[] = []
            let last = performance.now()
            const next = (t: number) => {
              gaps.push(t - last)
              last = t
              if (gaps.length < 180) requestAnimationFrame(next)
              else {
                const s = gaps.slice(5).sort((a, b) => a - b)
                done({ p95: s[Math.floor(s.length * 0.95)], fps: 1000 / (s.reduce((a, b) => a + b, 0) / s.length) })
              }
            }
            requestAnimationFrame(next)
          }),
      )
    await page.waitForTimeout(1500)
    const ego = await frames()
    await page.screenshot({ path: info.outputPath('ich.png') })
    let at = Date.now()
    await page.keyboard.press('m')
    await expect(page.locator('[aria-label="Planetenkarte"]')).toHaveAttribute('viewBox', '0 0 ' + m.width + ' ' + m.depth)
    const map = Date.now() - at
    await page.screenshot({ path: info.outputPath('karte.png') })
    await button(page, 'Zurück ins Spiel').click()
    await playing(page)
    await page.keyboard.press('v')
    await expect(page.locator('#hud')).toHaveAttribute('data-view', 'overview')
    at = Date.now()
    for (let i = 0; i < 12; i++) {
      await page.mouse.wheel(0, 120)
      await page.waitForTimeout(120)
    }
    await page.waitForTimeout(1500)
    const over = await frames()
    await page.screenshot({ path: info.outputPath('draufsicht.png') })
    console.log(JSON.stringify({ karte: m.id, startMs: load, karteMs: map, ich: ego, draufsicht: over, winkel: await page.locator('#view-angle').innerText() }))
    expect(load).toBeLessThan(15000)
    expect(map).toBeLessThan(3000)
    expect(ego.fps).toBeGreaterThan(30)
    expect(over.fps).toBeGreaterThan(30)
    expect(errors).toEqual([])
  })
