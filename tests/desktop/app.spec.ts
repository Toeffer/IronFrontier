import { test, expect, _electron as electron } from '@playwright/test'
import { createRequire } from 'node:module'
import path from 'node:path'
const electronExe = createRequire(path.resolve('desktop/package.json'))('electron') as string
// IRON_FRONTIER_DESKTOP_EXE tests the portable build; otherwise the dev shell in desktop/
const launch = (profile: string) =>
  electron.launch({
    ...(process.env.IRON_FRONTIER_DESKTOP_EXE
      ? { executablePath: process.env.IRON_FRONTIER_DESKTOP_EXE }
      : { executablePath: electronExe, args: [path.resolve('desktop')] }),
    env: { ...process.env, IRON_FRONTIER_USER_DATA: profile },
  })
test('Desktop-App startet mit WebGPU, ohne Service Worker und behält den Spielstand', async () => {
  const testInfo = test.info()
  const profile = testInfo.outputPath('profile')
  const app = await launch(profile)
  const win = await app.firstWindow()
  win.on('dialog', (d) => void d.accept())
  const button = (name: string) => win.getByRole('button', { name, exact: true })

  // a) Start, Shell-Statuszeile, kein Service Worker
  await expect(button('Neues Spiel')).toBeVisible({ timeout: 60000 })
  await expect(win.locator('#offline')).toContainText('Desktop-App')
  const workers = await win.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length)
  expect(workers).toBe(0)

  // b) Grafik-Diagnose
  await button('Einstellungen').click()
  await win.getByLabel('Diagnose anzeigen').check()
  const graphics = (await win.locator('#graphics-info').textContent()) ?? ''
  expect(graphics).toContain('Aktive Grafik · WebGPU')
  expect(graphics).not.toContain('Software-Renderer')
  testInfo.annotations.push({ type: 'graphics-info', description: graphics })
  await button('Zurück').click()

  // c) Spiel speichern
  await button('Neues Spiel').click()
  await expect(win.locator('#hud')).toBeVisible()
  await win.keyboard.press('Escape')
  await expect(win.locator('#panel')).toHaveAttribute('data-screen', 'pause')
  await button('Speichern').click()
  await expect(win.locator('.feedback')).toContainText('gespeichert')
  await app.close()

  // d) Neustart mit demselben Profil setzt fort
  const again = await launch(profile)
  const win2 = await again.firstWindow()
  const continueButton = win2.getByRole('button', { name: 'Fortsetzen', exact: true })
  await expect(continueButton).toBeEnabled({ timeout: 60000 })
  await continueButton.click()
  await expect(win2.locator('#hud')).toBeVisible()
  await again.close()
})
