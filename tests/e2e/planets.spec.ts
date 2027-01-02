import { expect, test } from '@playwright/test'
import { existsSync } from 'node:fs'

// The magnetic planet as a page to visit; the other one is where the game is played (D-117). Fetched by scripts/planets.mjs, not in the repository.
const there = existsSync('dist/planeten/1/index.html')

test('Ohne Planetenpaket bietet das Hauptmenü keine Planeten an', async ({ page }) => {
  test.skip(there, 'Pakete sind gebaut')
  await page.goto('./?renderer=webgl2&graphics=low')
  await expect(page.getByRole('button', { name: 'Neues Spiel', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Planeten erkunden', exact: true })).toHaveCount(0)
})

test('Vom Hauptmenü auf den Planeten und zurück · Kompassplanet', async ({ page, baseURL }) => {
  test.skip(!there, 'node scripts/planets.mjs 1')
  test.setTimeout(170000)
  const wrong: string[] = []
  page.on('pageerror', (e) => wrong.push(e.message))
  page.on('response', (r) => { if (r.status() >= 400) wrong.push(r.status() + ' ' + r.url()) })
  page.on('request', (r) => { if (/^https?:/.test(r.url()) && !r.url().startsWith(baseURL!)) wrong.push('außerhalb: ' + r.url()) })
  await page.goto('./?renderer=webgl2&graphics=low')
  await page.getByRole('button', { name: 'Planeten erkunden', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Gegenplanet', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Kompassplanet', exact: true }).click()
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
