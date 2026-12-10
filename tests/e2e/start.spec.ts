import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
const { version } = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'))
test('Produktionsbuild startet mit WebGL 2', async ({ page }) => {
  const errors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('pageerror', (error) => errors.push(error.stack ?? error.message))
  await page.goto('./?renderer=webgl2')
  await expect(page.getByRole('heading', { name: 'Iron Frontier', exact: true })).toBeVisible()
  await expect(page.locator('#panel')).toContainText('Version ' + version)
  await expect(page.getByRole('button', { name: /Spielen|Neues Spiel/ }).first()).toBeVisible({
    timeout: 45000,
  })
  expect(errors).toEqual([])
})
