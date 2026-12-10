import { test, expect } from '@playwright/test'
import { expectWorld } from '../fixtures/world-image'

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

test('Ein WebGPU-Validierungsfehler beim Start wechselt zur sichtbaren WebGL-2-Welt', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const gpuDevice = (window as unknown as { GPUDevice?: { prototype: GPUDevice } }).GPUDevice
    if (!gpuDevice) return
    const original = gpuDevice.prototype.popErrorScope
    gpuDevice.prototype.popErrorScope = async function () {
      const error = await original.call(this)
      if (document.documentElement.dataset.simulatedFrameFailure) return error
      document.documentElement.dataset.simulatedFrameFailure = '1'
      return { message: 'Simulierter WebGPU-Validierungsfehler' }
    }
  })
  await page.goto('./')
  await page.getByRole('button', { name: 'Einstellungen' }).click()
  const injected = await page.locator('html').getAttribute('data-simulated-frame-failure')
  test.skip(injected === null, 'WebGPU ist in diesem Browser-Testprofil nicht verfügbar.')
  await page.getByLabel('Diagnose anzeigen').check()
  await page.getByRole('button', { name: 'Zurück' }).click()
  await page.getByRole('button', { name: 'Neues Spiel' }).click()
  await expect(page.locator('#diag')).toContainText('webgl2')
  await expectWorld(page)
})
