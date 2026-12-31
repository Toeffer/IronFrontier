import { expect, test } from '@playwright/test'
import { existsSync } from 'node:fs'

// D-110: the planets of the design lab as packages. They are fetched by scripts/planets.mjs and not part of the repository.
const there = [1, 2].filter((id) => existsSync(`dist/planeten/${id}/index.html`))

test('Ohne Planetenpaket bietet das Hauptmenü keine Planeten an', async ({ page }) => {
  test.skip(there.length > 0, 'Pakete sind gebaut')
  await page.goto('./?renderer=webgl2&graphics=low')
  await expect(page.getByRole('button', { name: 'Neues Spiel', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Planeten erkunden', exact: true })).toHaveCount(0)
})

for (const [id, name] of [[1, 'Kompassplanet'], [2, 'Gegenplanet']] as const)
  test('Vom Hauptmenü auf den Planeten und zurück · ' + name, async ({ page, baseURL }) => {
    test.skip(!there.includes(id), 'node scripts/planets.mjs ' + id)
    test.setTimeout(170000)
    const wrong: string[] = []
    page.on('pageerror', (e) => wrong.push(e.message))
    page.on('response', (r) => { if (r.status() >= 400) wrong.push(r.status() + ' ' + r.url()) })
    page.on('request', (r) => { if (/^https?:/.test(r.url()) && !r.url().startsWith(baseURL!)) wrong.push('außerhalb: ' + r.url()) })
    await page.goto('./?renderer=webgl2&graphics=low')
    await page.getByRole('button', { name: 'Planeten erkunden', exact: true }).click()
    await page.getByRole('button', { name, exact: true }).click()
    await page.waitForFunction(() => 'leben' in window || 'lebenFehler' in window, null, { timeout: 120000 })
    await expect(page.locator('#stand')).toBeHidden({ timeout: 60000 })
    await expect(page.locator('#ort')).toContainText('Uhr')
    // the first place of the list, chosen like a player does
    await page.keyboard.press('m')
    await expect(page.locator('#reise')).toBeVisible()
    await expect(page.locator('#reise')).not.toContainText('Gleich zum')
    await page.locator('#reise button').nth(1).click()
    await expect(page.locator('#stand')).toBeHidden({ timeout: 60000 })
    await page.getByRole('link', { name: 'Zurück zum Spiel' }).click()
    await expect(page.getByRole('button', { name: 'Neues Spiel', exact: true })).toBeVisible()
    expect(wrong).toEqual([])
  })
