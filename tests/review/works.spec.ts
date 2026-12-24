import { test, expect } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import type { Kind } from '../../src/data/catalog'
import { address, renderer } from '../fixtures/address'
import { portLineSave } from '../fixtures/port-line'
import { networkSave } from '../fixtures/network'
import { smallPartsSave } from '../fixtures/small-parts'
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
    // WebGPU reports faulty shaders and bindings only here, as errors or warnings.
    page.on('console', (m) => {
      if (m.type() === 'error' || (renderer === 'webgpu' && m.type() === 'warning' && !m.text().includes('powerPreference'))) errors.push(m.text().slice(0, 400))
    })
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
    await page.goto(address)
    // kind:in, kind:out or kind:side, with IF_ROTATION 0 to 3: the building alone with belts and pipes at its ports.
    // klein:band, klein:rohr ...: the small parts, see the views in small-parts.ts; netz:mast, netz:zug ... in network.ts.
    const line = kind === 'klein' ? smallPartsSave(side) : kind === 'netz' ? networkSave(side) : ['in', 'out', 'side'].includes(side) ? portLineSave(kind as Kind, Number(process.env.IF_ROTATION ?? 0), side) : null
    if (line?.problems.length) console.log(entry, line.problems.join(', '))
    const save = line?.save ?? worksSave(kind as Kind, side)
    const chooser = page.waitForEvent('filechooser')
    await page.getByRole('button', { name: 'Spielstand importieren', exact: true }).click()
    await (await chooser).setFiles({ name: 'Bausatz.json', mimeType: 'application/json', buffer: Buffer.from(save) })
    await page.getByRole('button', { name: 'Fortsetzen', exact: true }).click()
    await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
    await page.waitForTimeout(Number(process.env.IF_WAIT ?? 2300))
    await page.addStyleTag({ content: '#hud {visibility:hidden}' })
    await page.screenshot({ path: dir + '/' + entry.replace(':', '-') + '.jpg', quality: 88 })
    const diag = (await page.locator('#diag').textContent()) ?? ''
    expect(diag).toMatch(new RegExp('^' + renderer + ' '))
    console.log(entry, diag.split(' FPS')[0], diag.match(/\d+ FPS · Median\/p95 [\d./]+ ms/)?.[0], diag.match(/\d+ Draw Calls/)?.[0])
    // IF_LATER=1: a second picture two seconds later shows what moves.
    if (process.env.IF_LATER) {
      await page.waitForTimeout(2000)
      await page.screenshot({ path: dir + '/' + entry.replace(':', '-') + '-spaeter.jpg', quality: 88 })
    }
    expect(errors).toEqual([])
  })
}
