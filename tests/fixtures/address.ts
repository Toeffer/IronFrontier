import { expect, type Page } from '@playwright/test'

// D-98: IF_KIT=1 runs a check with the models from code instead of the model files, IF_RENDERER=webgpu with the other graphics path.
export const lab = !process.env.IF_KIT
export const renderer = process.env.IF_RENDERER === 'webgpu' ? 'webgpu' : 'webgl2'
export const address = './?renderer=' + renderer + (lab ? '' : '&models=bausatz')

// Guards against a run that silently showed the kit models: some lab files must have arrived since the last page load.
export async function expectLabModels(page: Page) {
  if (!lab) return
  const files = () => page.evaluate(() => performance.getEntriesByType('resource').filter((r) => r.name.includes('/labor/')).length)
  await expect.poll(files, { timeout: 30000 }).toBeGreaterThan(0)
  console.log('Labormodelle geladen:', await files())
}
