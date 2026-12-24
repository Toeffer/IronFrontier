import { test, expect } from '@playwright/test'
import type { Kind } from '../../src/data/catalog'
import { worksSave } from '../fixtures/pilot-works'

// IF_LAB=1: how long the picture stands still while the lab models of a dense factory are loaded (D-98).
test.skip(!process.env.IF_LAB, 'Nur für die Messung der Labormodelle')
test('Laden der Labormodelle', async ({ page }) => {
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
    localStorage.setItem('iron-frontier.settings', JSON.stringify({ modelStyle: 'concept', profile: 'High', scale: 1, distance: 220, shadows: 2048, diagnostics: true, daytime: 'noon' }))
    const frames: number[][] = ((window as unknown as { frames: number[][] }).frames = [])
    let last = performance.now()
    const tick = (now: number) => {
      frames.push([now, now - last])
      last = now
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
  await page.goto('./?renderer=webgl2&models=labor')
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Spielstand importieren', exact: true }).click()
  await (await chooser).setFiles({ name: 'Laden.json', mimeType: 'application/json', buffer: Buffer.from(worksSave('aluminum_plant' as Kind)) })
  const start = await page.evaluate(() => performance.now())
  if (process.env.IF_WAIT) await page.waitForTimeout(Number(process.env.IF_WAIT))
  await page.getByRole('button', { name: 'Fortsetzen', exact: true }).click()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id), { timeout: 60000 }).toBe('world')
  const play = await page.evaluate(() => performance.now())
  await page.waitForTimeout(12000)
  const { frames, files } = await page.evaluate(() => ({
    frames: (window as unknown as { frames: number[][] }).frames,
    files: performance.getEntriesByType('resource').filter((r) => r.name.includes('labor/')).map((r) => (r as PerformanceResourceTiming).responseEnd),
  }))
  const slow = frames.filter(([at]) => at > play + 100).map(([at, ms]) => [Math.round(at - play), Math.round(ms)])
  console.log('Spielbeginn nach', Math.round(play - start), 'ms ·', files.length, 'Modelle, letztes nach', Math.round(Math.max(...files) - play), 'ms')
  for (let s = 0; s < 12; s++) {
    const part = slow.filter(([at]) => at >= s * 1000 && at < s * 1000 + 1000).map(([, ms]) => ms)
    console.log(s, 's:', part.length, 'Bilder, längstes', Math.max(0, ...part), 'ms, über 50 ms:', part.filter((ms) => ms > 50).length)
  }
})
