import { test, expect } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { pilotValley, views } from '../fixtures/pilot-valley'

const phase = process.env.IF_VALLEY
test.skip(!phase, 'Nur für den expliziten Szenenvergleich')
if (phase && !/^[a-z0-9-]+$/.test(phase)) throw Error('Ungültiger Name für den Bildvergleich')
for (const view of Object.keys(views) as (keyof typeof views)[]) {
  test('Tal ' + view, async ({ page }) => {
    const dir = 'art/qa/miner/pilot/' + phase
    mkdirSync(dir, { recursive: true })
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    // Simulated pointer lock: the pictures need the game view, not the mouse of the person at the PC.
    await page.addInitScript(() => {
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
    })
    await page.addInitScript(
      (dusk) =>
        localStorage.setItem(
          'iron-frontier.settings',
          JSON.stringify({
            modelStyle: 'concept',
            profile: 'High',
            scale: 1,
            distance: 220,
            shadows: 2048,
            diagnostics: true,
            daytime: dusk ? 'cycle' : 'noon',
          }),
        ),
      view === 'E',
    )
    await page.goto('./?renderer=webgl2&pilot=valley')
    const save = pilotValley(view)
    if (view === 'A') writeFileSync('art/qa/miner/pilot/Tal.json', save)
    const chooser = page.waitForEvent('filechooser')
    await page.getByRole('button', { name: 'Spielstand importieren', exact: true }).click()
    await (await chooser).setFiles({ name: 'Tal.json', mimeType: 'application/json', buffer: Buffer.from(save) })
    await page.getByRole('button', { name: 'Fortsetzen', exact: true }).click()
    await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
    if (phase !== 'vorher') await expect(page.locator('body')).toHaveAttribute('data-pilot-miner', 'ready')
    await page.waitForTimeout(2300)
    await page.addStyleTag({ content: '#hud {visibility:hidden}' })
    const diag = page.locator('#diag')
    const report = {
      start: await diag.textContent(),
      miner: await page.locator('body').getAttribute('data-pilot-miner'),
      walk: '',
    }
    const [u, v] = views[view]
    expect(report.start).toContain('X ' + (242 + u).toFixed(2) + ' · Z ' + (242 + v).toFixed(2))
    await page.screenshot({ path: dir + '/' + view + '.jpg', quality: 94 })
    if (view === 'C') {
      await page.addStyleTag({ content: '#hud {visibility:visible}' })
      await page.keyboard.down('w')
      await page.waitForTimeout(2400)
      await page.keyboard.up('w')
      report.walk = (await diag.textContent()) ?? ''
      await page.screenshot({ path: dir + '/HUD.jpg', quality: 90 })
    }
    writeFileSync(dir + '/' + view + '.json', JSON.stringify(report, null, 2))
    console.log(report)
    expect(errors).toEqual([])
  })
}
