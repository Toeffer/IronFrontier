import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { createWorldSpec } from '../../src/core/world-spec'
import { add } from '../../src/data/catalog'
import { implemented } from '../../src/data/tech'
import { decode, encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'

// V0.10 B06: echte Abschnittswechsel im Browser. Kontrollierte Testwelt (512 × 512, Testgelände 'testflat', Layout
// 'testgrid') mit einem Betrieb im Werk (Zelle 126, 127) und einem im Norden (Zelle 126, 382). Die Welt kommt als
// Spielstand — kein Eintrag im Startmenü. Die Zähler in document.body.dataset zählen echte Mesh-Erzeugungen und
// -Freigaben der Bodenabschnitte (GroundSections), keine Sichtbarkeitsflags.
const TWIN = createWorldSpec({ width: 512, depth: 512, seed: 7, generator: 'testflat', generatorVersion: 0, layout: 'testgrid' })
// Ankunftspose Werk (Zelle 127, 127 → 510 m, 510 m) → Abschnitt (3, 3) = Schlüssel 195; Norden → (3, 11) = 707.
const HOME = { x: 510, y: 1.75, z: 510, pitch: 0.06, yaw: -1.6 }

function testWorld() {
  const w = new SessionWorld(true, 'industrial', TWIN)
  w.guide.enabled = false
  w.researched = [...implemented]
  w.work.stage = 3
  w.flags.gathered = w.flags.crafted = true
  const aim = (x: number, z: number) => ({ x, z, range: 1, px: -1000, pz: -1000 })
  for (const [x, z] of [[126, 127], [126, 382]] as const) {
    add(w.inventory, w.buildCost('storage'))
    expect(w.place({ kind: 'storage', x, z, rotation: 0, left: false }, aim(x, z))).toBe('ok')
    w.inventory = {}
  }
  return w
}

async function importWorld(page: Page, url: string, saved: string) {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await page.goto(url)
  const chooser = page.waitForEvent('filechooser')
  await button('Spielstand importieren').click()
  page.once('dialog', (dialog) => dialog.accept())
  await (await chooser).setFiles({ name: 'abschnitte.json', mimeType: 'application/json', buffer: Buffer.from(saved) })
  await button('Fortsetzen').click()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
}

// Hinreise über die Logistikkarte (Regionenliste, wie im Spiel) und zurück ins Spiel.
async function travel(page: Page, region: string) {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const panel = page.locator('#panel')
  await page.keyboard.press('m')
  await expect(panel).toHaveAttribute('data-screen', 'logistics')
  await panel.locator('#logistics-regions li', { hasText: region }).getByRole('button', { name: 'Hinreisen', exact: true }).click()
  await button('Zurück ins Spiel').click()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
}

test('Abschnitte: Hin- und Rückreise zwischen beiden Fabriken entsorgt und baut Bodenabschnitte neu', async ({ page }) => {
  const saved = encode(testWorld(), HOME)
  expect(decode(saved).world.spec.width).toBe(512)
  await importWorld(page, './?renderer=webgl2', saved)
  const text = (key: string) => page.evaluate((k) => document.body.dataset[k] ?? '', key)
  const keys = async () => (await text('sections')).split(',').filter(Boolean).map(Number)
  const counter = async (key: string) => Number(await text(key))
  // Am Werk: Abschnitt (3, 3) ist geladen, der Norden (3, 11) nicht; die Zahl aktiver Meshes stimmt mit der Liste.
  await expect.poll(async () => (await keys()).includes(195)).toBe(true)
  expect(await keys()).not.toContain(707)
  expect(await counter('sectionsActive')).toBe((await keys()).length)
  const created0 = await counter('sectionsCreated')
  // Beim Laden der Testwelt wurden die neun Abschnitte der Menü-Welt (Bestandsraster am Spawn) entsorgt.
  const disposed0 = await counter('sectionsDisposed')
  expect(created0).toBeGreaterThanOrEqual(1)
  expect(created0).toBeLessThan(64) // nur die Abschnitte in Sicht, nicht die ganze Welt
  expect(disposed0).toBeLessThanOrEqual(16)
  // Erste Reise in den Norden: ferne Abschnitte werden entsorgt, neue gebaut (echte Szeneobjekte).
  await travel(page, 'Nordregion')
  await expect.poll(async () => (await keys()).includes(707)).toBe(true)
  expect(await keys()).not.toContain(195)
  const disposed1 = await counter('sectionsDisposed'),
    created1 = await counter('sectionsCreated')
  expect(disposed1).toBeGreaterThan(disposed0)
  expect(created1).toBeGreaterThan(created0)
  // Rückreise ins Werk: derselbe Wechsel rückwärts.
  await travel(page, 'Werk')
  await expect.poll(async () => (await keys()).includes(195)).toBe(true)
  expect(await keys()).not.toContain(707)
  const disposed2 = await counter('sectionsDisposed'),
    created2 = await counter('sectionsCreated')
  expect(disposed2).toBeGreaterThan(disposed1)
  expect(created2).toBeGreaterThan(created1)
  // Zweite Rundreise: die Zähler steigen weiter, die aktive Menge bleibt die der Sicht.
  await travel(page, 'Nordregion')
  await expect.poll(async () => (await keys()).includes(707)).toBe(true)
  await travel(page, 'Werk')
  await expect.poll(async () => (await keys()).includes(195)).toBe(true)
  expect(await counter('sectionsDisposed')).toBeGreaterThan(disposed2)
  expect(await counter('sectionsCreated')).toBeGreaterThan(created2)
  expect(await counter('sectionsActive')).toBe((await keys()).length)
})

test('Abschnitte: die Referenz ohne Ausladen (?sections=reference) hält alle 256 Abschnitte und entsorgt keinen', async ({ page }) => {
  const saved = encode(testWorld(), HOME)
  await importWorld(page, './?renderer=webgl2&sections=reference', saved)
  const text = (key: string) => page.evaluate((k) => document.body.dataset[k] ?? '', key)
  const counter = async (key: string) => Number(await text(key))
  // Der erste Aufbau aller 256 Abschnitte kann einige Sekunden dauern.
  await expect.poll(async () => counter('sectionsActive'), { timeout: 30000 }).toBe(256)
  // Referenz: nach dem Laden wird kein Abschnitt mehr entsorgt (die Menü-Welt davor hatte neun).
  const disposed0 = await counter('sectionsDisposed')
  await travel(page, 'Nordregion')
  await page.waitForTimeout(400)
  expect(await counter('sectionsActive')).toBe(256)
  expect(await counter('sectionsDisposed')).toBe(disposed0)
  await travel(page, 'Werk')
  await page.waitForTimeout(400)
  expect(await counter('sectionsActive')).toBe(256)
  expect(await counter('sectionsDisposed')).toBe(disposed0)
})

// V0.10 B07 (Browserbeleg): Rückkehr zur inzwischen weitergelaufenen Fabrik. Die Referenzwelt aus twin() (Fixture,
// Tick 600) läuft im Browser weiter, während der Spieler im Norden ist. Zurück im Werk sind dieselben Anlagen wieder
// aufgebaut, und der exportierte Stand belegt fortgeschrittene Zeit und Produktion bei unveränderten Bauwerken.
test('B07: Rückkehr zur weitergelaufenen Fabrik nach einer Reise in den Norden', async ({ page }) => {
  const saved = readFileSync('tests/fixtures/saves/v26-b07-twin.json', 'utf8'),
    start = decode(saved).world,
    made = (w: SessionWorld) => Object.values(w.produced).reduce((a, n) => a + (n ?? 0), 0)
  await page.addInitScript(() => localStorage.setItem('iron-frontier.settings', JSON.stringify({ diagnostics: true })))
  await importWorld(page, './?renderer=webgl2', saved)
  const shown = async () => Number(/(\d+) im Bildbereich/.exec((await page.locator('#diag').textContent()) ?? '')?.[1] ?? -1)
  await expect.poll(shown).toBeGreaterThan(0)
  const home = await shown()
  await travel(page, 'Nordregion')
  await expect.poll(shown).not.toBe(home)
  await page.waitForTimeout(8000)
  await travel(page, 'Werk')
  await expect.poll(shown).toBe(home)
  await page.keyboard.press('Escape')
  const downloaded = page.waitForEvent('download')
  await page.getByRole('button', { name: 'JSON exportieren', exact: true }).click()
  const later = decode(readFileSync((await (await downloaded).path())!, 'utf8')).world
  expect(later.spec.width).toBe(512)
  expect(later.tick).toBeGreaterThan(start.tick + 50)
  expect(made(later)).toBeGreaterThan(made(start))
  expect(later.buildings.size).toBe(start.buildings.size)
})

