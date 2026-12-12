import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test, type Page } from '@playwright/test'
import { spawn } from '../../src/core/terrain'
import { decode, encode } from '../../src/persistence/schema'

// The v14 save has a reactor (id 282) at 80,54 that tripped without cooling and a fueled reactor (id 277) that runs.
const fixtures = join(dirname(fileURLToPath(import.meta.url)), '../fixtures/saves')
const saved = readFileSync(join(fixtures, 'v14-130-nuclear.json'), 'utf8')

async function load(page: Page, text: string) {
  await page.goto('./?renderer=webgl2')
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Spielstand importieren', exact: true }).click()
  // One accepting listener per load; a pending once-listener from an earlier load would accept the same dialog twice.
  page.removeAllListeners('dialog')
  page.on('dialog', (dialog) => dialog.accept())
  await (await chooser).setFiles({
    name: 'kernkraft.json',
    mimeType: 'application/json',
    buffer: Buffer.from(text),
  })
  await page.getByRole('button', { name: 'Fortsetzen', exact: true }).click()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
}

test('Abgeschalteter Reaktor zeigt Grund und Wiederanlauf-Knopf im Menü', async ({ page }, testInfo) => {
  const world = decode(saved).world
  world.guide.enabled = false
  const reactor = world.buildings.get(282)!
  expect(reactor.kind).toBe('reactor')
  expect(reactor.tripped).toBe(true)
  // The player stands 1.5 m west of the reactor's corner and looks at it, as in the energy spec.
  await load(page, encode(world, { ...spawn, x: reactor.x * 4 - 1.5, z: (reactor.z + 1) * 4, yaw: Math.PI / 2, pitch: 0.45 }))

  await page.keyboard.press('e')
  const panel = page.locator('#panel')
  await expect(panel).toContainText('Abgeschaltet – Kühlung fehlte')
  await expect(panel).toContainText('Kühlung fehlt – Kühlstation mit Wasser und Strom anschließen')
  await expect(panel.locator('[data-act="reactor-restart"]')).toBeEnabled()
  await page.screenshot({ path: testInfo.outputPath('reaktor-abgeschaltet.png') })
})
