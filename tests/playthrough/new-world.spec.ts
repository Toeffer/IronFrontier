import { expect, test, type Page } from '@playwright/test'
import { fordCell, ground, spawnPose, stationCell, waterCell } from '../../src/core/terrain-access'
import { rockCell } from '../../src/core/world-rocks'
import type { WorldSpec } from '../../src/core/world-spec'
import { encode } from '../../src/persistence/schema'
import { newWorldDraft, readNewWorld } from '../../src/ui/new-world'
import { newWorldRun } from '../fixtures/new-world-run'
import { address, expectLabModels } from '../fixtures/address'
import { playerControls } from '../fixtures/player'

// V0.10 H03: „Neue Welt“ mit echten Eingaben. Teil 1 beginnt leer und baut automatisches Eisen und Kupfer. Teil 2
// setzt den regulär erspielten Stand aus tests/fixtures/new-world-run.ts fort und holt zwei Ladungen vom fernen Lager.
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
type Cell = { x: number; z: number }

// Wege über begehbare Zellen; belegte Zellen sind die selbst gebauten.
function guide(page: Page, spec: WorldSpec, taken: Set<string>) {
  const { pose, walk, look, click } = playerControls(page),
    site = stationCell(spec)!,
    cm = spec.cellMeters,
    key = (c: Cell) => c.x + '/' + c.z
  const free = (c: Cell) =>
    c.x > 0 && c.z > 0 && c.x < spec.width - 1 && c.z < spec.depth - 1 && !taken.has(key(c)) && key(c) !== key(site) &&
    (!waterCell(spec, c.x, c.z) || fordCell(spec, c.x, c.z)) && !rockCell(spec, c.x, c.z)
  const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]]
  /** Geht neben die Zelle und bleibt 2,7 m vor ihrer Mitte stehen. */
  async function beside(x: number, z: number, onWay?: () => Promise<void>) {
    const p = await pose(),
      from = { x: Math.floor(p.x / cm), z: Math.floor(p.z / cm) },
      back = new Map<string, Cell | null>([[key(from), null]]),
      queue = [from]
    let end: Cell | null = null
    for (let i = 0; i < queue.length && !end; i++) {
      const c = queue[i]
      if (free(c) && Math.abs(c.x - x) + Math.abs(c.z - z) === 1) end = c
      for (const [dx, dz] of sides) {
        const n = { x: c.x + dx, z: c.z + dz }
        if (back.has(key(n)) || !free(n) || key(n) === x + '/' + z) continue
        back.set(key(n), c)
        queue.push(n)
      }
    }
    if (!end) throw Error('Kein Weg nach ' + x + '/' + z)
    const path: Cell[] = []
    for (let c: Cell | null = end; c; c = back.get(key(c))!) path.unshift(c)
    // Ecken anlaufen, dazu alle 20 Zellen einen Zwischenpunkt: walk() schafft höchstens rund 180 m am Stück.
    const corners = path.filter((c, i) => {
      const a = path[i - 1], b = path[i + 1]
      return i > 0 && (!b || i % 20 === 0 || a.x - c.x !== c.x - b.x || a.z - c.z !== c.z - b.z)
    })
    for (let i = 0; i < corners.length; i++) {
      if (onWay && i === corners.length >> 1) await onWay()
      await walk((corners[i].x + 0.5) * cm, (corners[i].z + 0.5) * cm)
    }
    await walk((x + 0.5) * cm + (end.x - x) * 2.7, (z + 0.5) * cm + (end.z - z) * 2.7)
  }
  /** Blick auf einen Punkt über der Zellmitte; gleicht den Höhenunterschied des Geländes aus. */
  async function aim(x: number, z: number, above: number) {
    const p = await pose(),
      tx = (x + 0.5) * cm,
      tz = (z + 0.5) * cm
    await look(tx, tz, above + ground(spec, tx, tz) - ground(spec, p.x, p.z))
  }
  return { beside, aim, click, key }
}

test('H03: Neue Welt von Hand bis zu automatischem Eisen und Kupfer', async ({ page }, info) => {
  test.setTimeout(1_500_000)
  const read = readNewWorld(newWorldDraft())
  if ('error' in read) throw Error(read.error)
  const { spec } = read,
    taken = new Set<string>(),
    { beside, aim, click } = guide(page, spec, taken),
    hint = page.locator('#hint'),
    // Erst weiter, wenn das Spiel läuft: ein einzelner Tastendruck davor ginge verloren.
    resume = async () => {
      await button(page, 'Zurück ins Spiel').click()
      await expect(page.locator('#hud')).toBeVisible()
    },
    count = async (name: string) => {
      const row = page.locator('#panel dt').filter({ hasText: new RegExp('^' + name + '$') }).locator('..').locator('dd')
      return (await row.count()) ? Number(await row.innerText()) : 0
    }
  await page.goto(address)
  await button(page, 'Einstellungen').click()
  await page.getByLabel('Diagnose anzeigen').check()
  await button(page, 'Zurück').click()
  await button(page, 'Neue Welt').click()
  await button(page, 'Welt starten').click()
  const start = Date.now(),
    minutes = () => Math.round((Date.now() - start) / 6000) / 10
  async function gather(x: number, z: number, name: string, want: number, seconds: number) {
    await beside(x, z)
    await aim(x, z, 0.2)
    await expect(hint).toContainText(name)
    for (let attempt = 0; attempt < 5; attempt++) {
      await page.keyboard.press('Tab')
      const n = await count(name)
      await resume()
      if (n >= want) return
      await page.keyboard.down('e')
      await page.waitForTimeout((want - n) * seconds * 1000 + 350)
      await page.keyboard.up('e')
    }
    throw Error('Zu wenig ' + name)
  }
  let plants = 0
  for (const [x, z] of [[59, 61], [66, 59], [70, 62], [68, 66], [57, 66]]) await gather(x, z, 'Biomasse', (plants += 8), 0.13)
  await gather(72, 77, 'Kalkstein', 8, 3)
  await gather(60, 82, 'Kupfererz', 10, 5)
  await gather(62, 60, 'Eisenerz', 50, 5)
  await page.keyboard.press('Tab')
  const make = async (id: string, batch = false, times = 1) => {
    for (let n = 0; n < times; n++) {
      await page.locator('[data-act="' + (batch ? 'batch' : 'work') + '/' + id + '"]').click()
      await expect(page.locator('[data-act="cancel-work"]')).toBeHidden({ timeout: 60000 })
    }
  }
  await make('bench')
  await make('kiln')
  await make('charcoal', false, 6)
  await make('smelt_iron', true, 5)
  await make('smelt_copper', true)
  await make('forge')
  await make('make_rod', true)
  await make('make_plate', true, 4)
  await make('make_wire', true)
  await resume()
  let turned = 0
  async function build(kind: string, x: number, z: number, rotation = 0) {
    await beside(x, z)
    await page.keyboard.press('b')
    await page.locator('[data-act="select/' + kind + '"]').first().click()
    for (; turned !== rotation; turned = (turned + 1) % 4) await page.keyboard.press('r')
    await aim(x, z, 0.04)
    await expect(hint, kind + ' ' + x + '/' + z).toContainText('Bereit')
    await click()
    await expect(page.locator('#notice')).toContainText('Gebaut')
    taken.add(x + '/' + z)
  }
  async function use(x: number, z: number, action: string) {
    await aim(x, z, 0.6)
    await page.keyboard.press('e')
    await button(page, action).click()
    await resume()
  }
  await build('miner', 62, 60, 3)
  await build('belt', 61, 60, 3)
  await build('smelter', 60, 60, 3)
  await use(60, 60, 'Eisen schmelzen')
  await build('constructor', 59, 60, 3)
  await use(59, 60, 'Platten walzen')
  await build('storage', 58, 60, 3)
  await build('generator', 59, 62)
  await use(59, 62, 'Biomasse nachfüllen')
  await build('power_pole', 60, 61)
  await page.keyboard.press('b')
  await page.locator('[data-act="select-line"]').click()
  for (const [x, z] of [[59, 62], [62, 60], [60, 60], [59, 60]]) {
    await beside(60, 61)
    await aim(60, 61, 0.3)
    await click()
    await expect(hint).toContainText('Leitung ab Strommast')
    await beside(x, z)
    await aim(x, z, 0.6)
    await expect(hint, 'Anschluss ' + x + '/' + z).toContainText('Linksklick verbindet')
    await click()
  }
  await page.keyboard.press('Escape')
  await button(page, 'Fortsetzen').click()
  await beside(58, 60)
  await aim(58, 60, 0.5)
  await expect.poll(async () => {
    await page.keyboard.press('e')
    const text = await page.locator('#panel').innerText()
    await resume()
    return /[1-9]\d* × Eisenplatte/.test(text)
  }, { timeout: 90000, intervals: [3000] }).toBe(true)
  console.log('H03 Browser · automatische Eisenplatte nach ' + minutes() + ' min')
  // Automatisches Kupfer: ein Kleinminer mit Biomasse, ohne Stromnetz.
  await build('fuel_miner', 60, 82)
  await use(60, 82, 'Biomasse nachfüllen')
  await expect.poll(async () => {
    await aim(60, 82, 0.5)
    await page.keyboard.press('e')
    const text = await page.locator('#panel').innerText()
    await resume()
    return /Kupfererz\s+Puffer [1-9]/.test(text)
  }, { timeout: 60000, intervals: [3000] }).toBe(true)
  console.log('H03 Browser · automatisches Kupfererz nach ' + minutes() + ' min')
  await page.screenshot({ path: info.outputPath('neue-welt-werk.jpg') })
  // Speichern, neu laden, weiterspielen: die Eisenlinie steht und arbeitet.
  await page.keyboard.press('Escape')
  await button(page, 'Speichern').click()
  await expect(page.locator('.feedback')).toContainText('gespeichert')
  await page.reload()
  await button(page, 'Fortsetzen').click()
  await beside(58, 60)
  await use(58, 60, 'Waren entnehmen')
  await page.keyboard.press('Tab')
  expect(await count('Eisenplatte')).toBeGreaterThan(0)
  await expectLabModels(page)
})

test('H03: zwei Ladungen vom fernen Lager mit echten Eingaben, unterwegs gespeichert', async ({ page }, info) => {
  test.setTimeout(1_200_000)
  const run = newWorldRun(),
    { spec } = run
  run.world.guide.enabled = false
  run.until(() => (run.world.at(12, 9)!.output.iron_ore ?? 0) >= 20, 'erste Ladung')
  const platesBefore = run.world.at(58, 60)!.input.iron_plate ?? 0
  const taken = new Set([...run.world.buildings.values()].map((b) => b.x + '/' + b.z)),
    { beside, aim } = guide(page, spec, taken),
    at = run.at(),
    pose = { ...spawnPose(spec), ...at, y: ground(spec, at.x, at.z) + 1.75 },
    // Erst weiter, wenn das Spiel läuft: ein einzelner Tastendruck davor ginge verloren.
    resume = async () => {
      await button(page, 'Zurück ins Spiel').click()
      await expect(page.locator('#hud')).toBeVisible()
    },
    panel = page.locator('#panel')
  await page.goto(address)
  await button(page, 'Einstellungen').click()
  await page.getByLabel('Diagnose anzeigen').check()
  await button(page, 'Zurück').click()
  const chooser = page.waitForEvent('filechooser')
  await button(page, 'Spielstand importieren').click()
  await (await chooser).setFiles({ name: 'h03.json', mimeType: 'application/json', buffer: Buffer.from(encode(run.world, pose)) })
  await button(page, 'Fortsetzen').click()
  const open = async (x: number, z: number) => {
    await beside(x, z)
    await aim(x, z, 0.5)
    await page.keyboard.press('e')
    await expect(panel).toHaveAttribute('data-screen', 'world').catch(() => undefined)
  }
  // Bestand in Lager („20 × Ware“) oder Maschinenansicht („Ware … Puffer 20 / 20“).
  const stock = async (name: string) => {
    const text = await panel.innerText()
    return Number((new RegExp('(\\d+) × ' + name).exec(text) ?? new RegExp(name + '\\s+Puffer (\\d+)').exec(text))?.[1] ?? 0)
  }
  const bars = async () => {
    await open(55, 56)
    const n = await stock('Eisenbarren')
    await resume()
    return n
  }
  const start = Date.now()
  let total = await bars()
  for (let trip = 1; trip <= 2; trip++) {
    await open(12, 9)
    // Die zweite Ladung braucht 40 s Förderung je 20 Stück; der Kleinminer lief während des Heimwegs weiter.
    await expect.poll(async () => {
      if (await button(page, 'Biomasse nachfüllen').isEnabled().catch(() => false)) await button(page, 'Biomasse nachfüllen').click()
      if ((await stock('Eisenerz')) >= 10) return true
      await resume()
      await page.waitForTimeout(3000)
      await aim(12, 9, 0.5)
      await page.keyboard.press('e')
      return false
    }, { timeout: 90000 }).toBe(true)
    await button(page, 'Waren entnehmen').click()
    await resume()
    await beside(55, 58, async () => {
      if (trip !== 2) return
      await page.keyboard.press('Escape')
      await button(page, 'Speichern').click()
      await expect(page.locator('.feedback')).toContainText('gespeichert')
      await page.reload()
      await button(page, 'Fortsetzen').click()
      await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
    })
    await aim(55, 58, 0.5)
    await page.keyboard.press('e')
    await button(page, 'Inventar einlagern').click()
    await resume()
    await expect.poll(bars, { timeout: 120000, intervals: [4000] }).toBeGreaterThanOrEqual(total + 10)
    total = await bars()
    // Biomasse und Bauteile wieder mitnehmen.
    await open(55, 58)
    await button(page, 'Waren entnehmen').click()
    await resume()
    console.log('H03 Browser · Ladung ' + trip + ' verbraucht nach ' + Math.round((Date.now() - start) / 6000) / 10 + ' min · ' + total + ' Barren')
  }
  // Zurück im ersten Werk: die Eisenlinie hat seit dem geladenen Stand weitergearbeitet.
  await open(58, 60)
  const plates = await stock('Eisenplatte')
  console.log('H03 Browser · Platten im ersten Werk ' + platesBefore + ' → ' + plates)
  // Waren auf den Bändern reichen allein für höchstens 62 Platten (Gegenprobe mit abgerissenen Minern).
  expect(plates).toBeGreaterThanOrEqual(platesBefore + 80)
  await page.screenshot({ path: info.outputPath('zweite-entladung.jpg') })
  await expectLabModels(page)
})
