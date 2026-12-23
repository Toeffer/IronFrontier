import { expect, test, type Page } from '@playwright/test'
import { ground } from '../../src/core/terrain-access'
import { rocksOf } from '../../src/core/world-rocks'
import { WORLD_GENERATOR_VERSION } from '../../src/core/world-terrain'
import { createWorldSpec } from '../../src/core/world-spec'
import { encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'
import { pilotValley } from '../fixtures/pilot-valley'

// Loads a save and measures everything that goes to the speakers.
async function listen(page: Page, save: string) {
  await page.addInitScript(() => {
    const connect = AudioNode.prototype.connect as (this: AudioNode, ...a: unknown[]) => AudioNode
    let meter: AnalyserNode | null = null
    AudioNode.prototype.connect = function (this: AudioNode, ...a: unknown[]) {
      if (a[0] instanceof AudioDestinationNode) {
        meter = this.context.createAnalyser()
        meter.fftSize = 32768
        connect.call(this, meter)
      }
      return connect.apply(this, a)
    } as typeof AudioNode.prototype.connect
    Object.assign(window, {
      loudness() {
        if (!meter) return 0
        const d = new Float32Array(meter.fftSize)
        meter.getFloatTimeDomainData(d)
        return Math.sqrt(d.reduce((s, v) => s + v * v, 0) / d.length)
      },
    })
  })
  const loudness = () => page.evaluate(() => (window as unknown as { loudness(): number }).loudness()),
    button = (name: string) => page.getByRole('button', { name, exact: true })
  await page.goto('./?renderer=webgl2')
  const choose = page.waitForEvent('filechooser')
  await button('Spielstand importieren').click()
  await (await choose).setFiles({ name: 'Klang.json', mimeType: 'application/json', buffer: Buffer.from(save) })
  await button('Fortsetzen').click()
  return { loudness, button }
}

// D-94: am Wasserfall ist im Spiel etwas zu hören, in der Pause nichts, und der Regler „Umgebung“ schaltet es ab.
test('Der Wasserfall rauscht im Spiel, schweigt in der Pause und folgt dem Regler', async ({ page }) => {
  const spec = createWorldSpec({ width: 128, depth: 128, seed: 7, generator: 'world', generatorVersion: WORLD_GENERATOR_VERSION, layout: 'testgrid' }),
    w = new SessionWorld(true, 'industrial', spec),
    rock = rocksOf(spec).find((r) => r.kind === 'fall')!,
    x = rock.x - Math.sin(rock.angle) * 110,
    z = rock.z - Math.cos(rock.angle) * 110
  w.guide.enabled = false
  const save = encode(w, { x, y: ground(spec, x, z) + 1.75, z, yaw: rock.angle, pitch: 0 })
  const { loudness, button } = await listen(page, save)
  await expect(page.locator('#hud')).toBeVisible()
  await expect.poll(loudness, { timeout: 15000 }).toBeGreaterThan(0.002)
  await page.keyboard.press('Escape')
  await expect.poll(loudness, { timeout: 15000 }).toBeLessThan(0.0002)
  await button('Einstellungen').click()
  await page.getByLabel('Umgebung').fill('0')
  await button('Zurück').click()
  await button('Fortsetzen').click()
  await expect(page.locator('#hud')).toBeVisible()
  await page.waitForTimeout(3000)
  expect(await loudness()).toBeLessThan(0.0002)
})

test('Ein laufender Miner ist im Spiel zu hören und schweigt in der Pause', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('iron-frontier.settings', JSON.stringify({ ambientVolume: 0 })))
  const { loudness, button } = await listen(page, pilotValley())
  await expect.poll(loudness, { timeout: 15000 }).toBeGreaterThan(0.0003)
  await page.keyboard.press('Escape')
  await expect(button('Fortsetzen')).toBeVisible()
  await expect.poll(loudness, { timeout: 8000 }).toBeLessThan(0.00003)
  await button('Fortsetzen').click()
  await expect(page.locator('#hud')).toBeVisible()
  await page.waitForTimeout(1500) // The click of the button has faded.
  await expect.poll(loudness, { timeout: 15000 }).toBeGreaterThan(0.0003)
})
