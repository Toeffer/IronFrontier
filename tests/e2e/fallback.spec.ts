import { test, expect } from '@playwright/test'

test('Auto baut nach einem Fehler beim WebGPU-Szenenaufbau eine neue WebGL-Szene', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = CanvasRenderingContext2D.prototype.createLinearGradient
    CanvasRenderingContext2D.prototype.createLinearGradient = function (...args) {
      CanvasRenderingContext2D.prototype.createLinearGradient = original
      document.documentElement.dataset.simulatedSceneFailure = '1'
      throw new Error(
        'Simulierter Fehler beim Aufbau der ersten Himmelstextur (' + args.length + ')',
      )
    }
  })
  await page.goto('./')
  await page.getByRole('button', { name: 'Einstellungen' }).click()
  await page.getByLabel('Diagnose anzeigen').check()
  await page.getByRole('button', { name: 'Zurück', exact: true }).click()
  await page.getByRole('button', { name: 'Neues Spiel' }).click()
  await expect(page.locator('#diag')).toContainText('webgl2')
  await expect(page.locator('html')).toHaveAttribute('data-simulated-scene-failure', '1')
})
