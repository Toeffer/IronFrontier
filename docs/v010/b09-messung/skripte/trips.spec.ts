import { expect, test, type Page } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'
const dir = process.env.B09_DIR!, mode = process.env.B09_MODE ?? 'travel', save = process.env.B09_SAVE!
const [a, b] = (process.env.B09_REGIONS ?? 'Werk,Nordregion').split(',')
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
async function lock(page: Page) { await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world') }
async function travel(page: Page, region: string | null) {
  await page.keyboard.press('m')
  await expect(page.locator('#panel')).toHaveAttribute('data-screen', 'logistics')
  if (region) await page.locator('#panel #logistics-regions li', { hasText: region }).getByRole('button', { name: 'Hinreisen', exact: true }).click()
  await button(page, 'Zurück ins Spiel').click()
  await lock(page)
}
const heap = (page: Page) => page.evaluate(() => {
  const g = (window as unknown as { gc?: () => void }).gc
  g?.(); g?.()
  const m = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory
  return { gc: typeof g === 'function', heapMB: m ? +(m.usedJSHeapSize / 1048576).toFixed(1) : null,
    dc: Number(/(\d+) Draw Calls/.exec(document.getElementById('diag')?.textContent ?? '')?.[1]),
    sections: document.body.dataset.sectionsActive ?? null }
})
test('Rundreisen ' + mode, async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('iron-frontier.settings', JSON.stringify({ modelStyle: 'concept', diagnostics: true, daytime: 'noon' })))
  await page.goto('./?renderer=webgpu')
  const chooser = page.waitForEvent('filechooser')
  await button(page, 'Spielstand importieren').click()
  page.once('dialog', (d) => d.accept())
  await (await chooser).setFiles({ name: 's.json', mimeType: 'application/json', buffer: readFileSync(save) })
  await button(page, 'Fortsetzen').click()
  await lock(page)
  await page.waitForTimeout(5000)
  const rows = [{ step: 0, ...(await heap(page)) }]
  for (let i = 1; i <= Number(process.env.B09_TRIPS ?? 10); i++) {
    await travel(page, mode === 'travel' ? b : null); await page.waitForTimeout(1500)
    await travel(page, mode === 'travel' ? a : null); await page.waitForTimeout(1500)
    rows.push({ step: i, ...(await heap(page)) })
  }
  writeFileSync(dir + '/trips-' + process.env.B09_LABEL + '-' + mode + '.json', JSON.stringify(rows, null, 1))
})
