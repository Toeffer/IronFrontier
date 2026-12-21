import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { buildable, fluid, ground } from '../../src/core/terrain-access'
import { biomeAtCell } from '../../src/core/world-biome'
import { WORLD_GENERATOR_VERSION } from '../../src/core/world-terrain'
import { createWorldSpec } from '../../src/core/world-spec'
import { decode, encode } from '../../src/persistence/schema'
import { harvest, standAt, standsOf } from '../../src/simulation/fieldwork'
import { SessionWorld } from '../../src/simulation/objectives'
import { playerControls } from '../fixtures/player'

// V0.10 E01 (Browserbeleg): Standortvorteile und Übergänge des neuen Geländes. Der Spielstand steht an einem
// Niederwald-Standort im Wald (E00/E01): Biomvegetation und Niederwald sind sichtbar, der Standort ist geschnitten
// und wächst nach, dann Ernten mit „E halten“, Verlassen, Neuladen und erneut Nachwachsen.
const spec = createWorldSpec({ width: 256, depth: 256, seed: 7, generator: 'world', generatorVersion: WORLD_GENERATOR_VERSION, layout: 'testgrid' })
const centre = (i: number) => (i + 0.5) * 4

async function exportSave(page: Page) {
  const downloaded = page.waitForEvent('download')
  await page.getByRole('button', { name: 'JSON exportieren', exact: true }).click()
  return JSON.parse(await readFile((await (await downloaded).path())!, 'utf8'))
}

test('Biome: Wald-Standort ernten, verlassen, laden und nachwachsen', async ({ page }) => {
  // Einen Wald-Standort außerhalb der Bestandskarte (≤ 96 Zellen = 384 m) suchen: dort stehen keine statischen
  // Bestandsmeshes (Bäume, Felsen, Grenzmarken) im Weg des Zielstrahls.
  const list = standsOf(spec)
  const index = list.findIndex(
    ([x, z]) => x >= 110 && z >= 110 && biomeAtCell(spec, x, z) === 'forest' && fluid(spec, x, z - 1) === null,
  )
  expect(index, 'Wald-Standort').toBeGreaterThanOrEqual(0)
  const [sx, sz] = list[index]
  const w = new SessionWorld(true, 'industrial', spec)
  w.guide.enabled = false
  // Der Standort ist geschnitten und treibt nach einigen Sekunden wieder aus (Schnittstand in der Simulation).
  w.work.cuts[index] = w.tick + 80
  const target = { x: centre(sx), z: centre(sz), y: ground(spec, centre(sx), centre(sz)) + 0.4 }
  // Die Figur steht auf einer trockenen Nachbarzelle, 3,1 m vor dem Standort (Reichweite 4 m).
  const near = ([[0, -1], [0, 1], [-1, 0], [1, 0]] as const)
    .map(([dx, dz]) => ({ x: sx + dx, z: sz + dz }))
    .find((c) => fluid(spec, c.x, c.z) === null && buildable(spec, c.x, c.z))!
  const pose = {
    x: near.x * 4 + 2 + (sx - near.x) * 0.9,
    y: 0,
    z: near.z * 4 + 2 + (sz - near.z) * 0.9,
    yaw: 0,
    pitch: 0,
  }
  pose.y = ground(spec, pose.x, pose.z) + 1.75
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await page.goto('./?renderer=webgl2&graphics=low')
  await button('Einstellungen').click()
  await page.getByLabel('Diagnose anzeigen').check()
  await button('Zurück').click()
  const accept = async (text: string, name: string) => {
    const chooser = page.waitForEvent('filechooser')
    await button('Spielstand importieren').click()
    page.once('dialog', (d) => d.accept())
    await (await chooser).setFiles({ name, mimeType: 'application/json', buffer: Buffer.from(text) })
    await button('Fortsetzen').click()
    await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
  }
  await accept(encode(w, pose), 'wald.json')
  const { look } = playerControls(page)
  // Biomvegetation und Niederwald des Waldes stehen im Browser (Standortvorteil sichtbar).
  await expect.poll(() => page.evaluate(() => Number(document.body.dataset.natureTrees ?? 0))).toBeGreaterThan(0)
  await expect.poll(() => page.evaluate(() => Number(document.body.dataset.coppiceActive ?? 0))).toBeGreaterThan(0)
  await look(target.x, target.z, target.y)
  // Geschnitten: der Hinweis nennt die Nachwuchszeit; nach dem Nachwachsen bietet er das Ernten an.
  await expect(page.locator('#hint')).toContainText('Nachwuchs in')
  await expect(page.locator('#hint')).toContainText('Biomasse · E zum Ernten halten', { timeout: 12000 })
  await page.keyboard.down('e')
  await expect(page.locator('#notice')).toContainText('+8 Biomasse')
  await page.keyboard.up('e')
  await page.keyboard.press('Escape')
  await expect(page.locator('#panel')).toHaveAttribute('data-screen', 'pause')
  const afterCut = await exportSave(page)
  expect(afterCut.inventory.biomass ?? 0, 'geerntet').toBeGreaterThanOrEqual(8)
  expect(afterCut.work.cuts[index], 'Schnittstand gespeichert').toBeGreaterThan(afterCut.tick)
  // Verlassen und neu laden: der Schnittstand bleibt am selben Standort (stabile ID), der Standort treibt erneut aus.
  const back = decode(JSON.stringify(afterCut)).world as SessionWorld
  expect(standAt(sx, sz, back.spec)).toBe(index)
  expect(standsOf(back.spec)).toEqual(list)
  back.work.cuts[index] = back.tick + 45
  await page.reload()
  await accept(encode(back, pose), 'wald2.json')
  await look(target.x, target.z, target.y)
  await expect(page.locator('#hint')).toContainText('Nachwuchs in')
  await expect(page.locator('#hint')).toContainText('Biomasse · E zum Ernten halten', { timeout: 12000 })
  await page.keyboard.down('e')
  await expect(page.locator('#notice')).toContainText('+8 Biomasse')
  await page.keyboard.up('e')
  await page.keyboard.press('Escape')
  await expect(page.locator('#panel')).toHaveAttribute('data-screen', 'pause')
  const again = await exportSave(page)
  expect(again.inventory.biomass ?? 0, 'nach dem Laden erneut geerntet').toBeGreaterThanOrEqual(16)
  expect(harvest(back, sx, sz, 2)).toBe('missing')
})
