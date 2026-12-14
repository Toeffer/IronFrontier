import { expect, test, type Page, type TestInfo } from '@playwright/test'
import { spawn } from '../../src/core/terrain'
import { encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'

// K5 (D-69): the landscape in the concept style at three places (start valley, east pass, north valley) and the
// start valley in Klassisch. The empty world is loaded from a save, so only the terrain and decoration are on screen.
type Pose = { x: number; y: number; z: number; yaw: number; pitch: number }
const views: [string, Pose][] = [
  ['start-tal', { x: 40, y: 48, z: 40, yaw: 0.785, pitch: 0.6 }],
  ['ostpass', { x: 212, y: 40, z: 150, yaw: 1.9, pitch: 0.32 }],
  ['nordtal', { x: 96, y: 44, z: 206, yaw: 0.46, pitch: 0.4 }],
]

async function load(page: Page, pose: Pose) {
  await page.goto('./?renderer=webgl2')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const chooser = page.waitForEvent('filechooser')
  await button('Spielstand importieren').click()
  page.removeAllListeners('dialog')
  page.on('dialog', (dialog) => void dialog.accept())
  const buffer = encode(new SessionWorld(), { ...spawn, ...pose })
  await (await chooser).setFiles({ name: 'landschaft.json', mimeType: 'application/json', buffer: Buffer.from(buffer) })
  await button('Fortsetzen').click()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
}

async function shoot(page: Page, testInfo: TestInfo, name: string) {
  await page.waitForTimeout(1500)
  await page.locator('canvas').screenshot({ path: testInfo.outputPath(name) })
}

test('Konzeptlandschaft: Tal, Ostpass und Nordtal', async ({ page }, testInfo) => {
  for (const [name, pose] of views) {
    await load(page, pose)
    await shoot(page, testInfo, `konzept-${name}.png`)
  }
})

test('Klassische Landschaft über die Einstellung Klassisch', async ({ page }, testInfo) => {
  await page.addInitScript(() => localStorage.setItem('iron-frontier.settings', JSON.stringify({ modelStyle: 'classic' })))
  await load(page, views[0][1])
  await shoot(page, testInfo, 'klassisch-start-tal.png')
})
