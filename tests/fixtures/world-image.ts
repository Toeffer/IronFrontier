import { expect, type Page } from '@playwright/test'

export async function worldColors(page: Page) {
  const { width, height } = page.viewportSize()!
  const png = await page.screenshot({
    clip: { x: width * 0.56, y: height * 0.24, width: width * 0.35, height: height * 0.49 },
  })
  return page.evaluate(async (data) => {
    const blob = new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], {
      type: 'image/png',
    })
    const image = await createImageBitmap(blob)
    const sample = new OffscreenCanvas(96, 48)
    const context = sample.getContext('2d')!
    context.drawImage(image, 0, 0, 96, 48)
    image.close()
    const pixels = context.getImageData(0, 0, 96, 48).data
    const counts = new Map<number, number>()
    for (let i = 0; i < pixels.length; i += 4) {
      const color = (pixels[i] >> 4) * 256 + (pixels[i + 1] >> 4) * 16 + (pixels[i + 2] >> 4)
      counts.set(color, (counts.get(color) ?? 0) + 1)
    }
    return [...counts.values()].filter((count) => count >= 12).length
  }, png.toString('base64'))
}

export async function expectWorld(page: Page) {
  await expect.poll(() => worldColors(page), { timeout: 10000 }).toBeGreaterThanOrEqual(5)
}
