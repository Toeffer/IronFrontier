import { test, expect } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import type { Kind } from '../../src/data/catalog'
import { worksSave } from '../fixtures/pilot-works'

// IF_WORKS=<name> IF_KINDS=smelter,farm:back,reactor:night,tank:alt (alt = concept look up to 0.10.4): one picture per kit building in the running game.
const phase = process.env.IF_WORKS
test.skip(!phase, 'Nur für die Bildprüfung der Bausatzmodelle')
if (phase && !/^[a-z0-9-]+$/.test(phase)) throw Error('Ungültiger Name für die Bildprüfung')
for (const entry of (process.env.IF_KINDS ?? '').split(',')) {
  test('Bausatz ' + entry, async ({ page }) => {
    const [kind, side] = entry.split(':'),
      dir = 'art/qa/bausatz/' + phase
    mkdirSync(dir, { recursive: true })
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    // Simulated pointer lock: the pictures need the game view, not the mouse of the person at the PC.
    await page.addInitScript(({ night, old }) => {
      let locked: Element | null = null
      const set = (next: Element | null) => {
        locked = next
        document.dispatchEvent(new Event('pointerlockchange'))
      }
      Object.defineProperty(document, 'pointerLockElement', { get: () => locked })
      Element.prototype.requestPointerLock = async function () {
        set(this)
      }
      document.exitPointerLock = () => set(null)
      const settings = { modelStyle: old ? 'previous' : 'concept', profile: 'High', scale: 1, distance: 220, shadows: 2048, diagnostics: true, daytime: night ? 'cycle' : 'noon' }
      localStorage.setItem('iron-frontier.settings', JSON.stringify(settings))
    }, { night: side === 'night', old: side === 'alt' })
    await page.goto('./?renderer=webgl2')
    const save = worksSave(kind as Kind, side)
    const chooser = page.waitForEvent('filechooser')
    await page.getByRole('button', { name: 'Spielstand importieren', exact: true }).click()
    await (await chooser).setFiles({ name: 'Bausatz.json', mimeType: 'application/json', buffer: Buffer.from(save) })
    await page.getByRole('button', { name: 'Fortsetzen', exact: true }).click()
    await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
    await page.waitForTimeout(2300)
    await page.addStyleTag({ content: '#hud {visibility:hidden}' })
    await page.screenshot({ path: dir + '/' + entry.replace(':', '-') + '.jpg', quality: 88 })
    const diag = (await page.locator('#diag').textContent()) ?? ''
    console.log(entry, diag.match(/\d+ FPS · Median\/p95 [\d./]+ ms/)?.[0], diag.match(/\d+ Draw Calls/)?.[0])
    expect(errors).toEqual([])
  })
}
