import { expect, type Page } from '@playwright/test'

// D-99: the fixed 96 × 96 map; the walking routes below use its coordinates.
export async function startFixedMap(page: Page) {
  await page.getByRole('button', { name: 'Neue Welt', exact: true }).click()
  await page.getByRole('button', { name: 'Feste Karte starten', exact: true }).click()
}

// D-114: „Neues Spiel“ starts on the planet, whose first picture takes up to a minute; planet-world.spec.ts looks at it.
// Whoever checks the picture or the size of a flat world starts the standard map, which „Neues Spiel“ took before.
export async function startStandardMap(page: Page) {
  await page.getByRole('button', { name: 'Neue Welt', exact: true }).click()
  await page.getByLabel('Kartengröße').selectOption('standard')
  await page.getByRole('button', { name: 'Welt starten', exact: true }).click()
}

// Use regular pointer-locked movement, reading position from the diagnostic HUD.
export function playerControls(page: Page) {
  const diag = page.locator('#diag')

  async function pose() {
    await expect(diag).toContainText('Pitch')
    const match = (await diag.innerText()).match(
      /X ([-\d.]+) · Z ([-\d.]+) · Yaw ([-\d.]+) · Pitch ([-\d.]+)/,
    )!
    return { x: +match[1], z: +match[2], yaw: +match[3], pitch: +match[4] }
  }

  async function look(x: number, z: number, y: number) {
    const current = await pose()
    const dx = x - current.x
    const dz = z - current.z
    const yaw = Math.atan2(dx, dz) - current.yaw
    const pitch = Math.atan2(1.75 - y, Math.hypot(dx, dz))
    await page.dispatchEvent('canvas', 'mousemove', {
      movementX: Math.round(Math.atan2(Math.sin(yaw), Math.cos(yaw)) / 0.002),
      movementY: Math.round((pitch - current.pitch) / 0.002),
    })
    await page.waitForTimeout(210)
  }

  async function walk(x: number, z: number) {
    for (let attempt = 0; attempt < 36; attempt++) {
      const current = await pose()
      const distance = Math.hypot(x - current.x, z - current.z)
      if (distance < 0.38) return
      await look(x, z, 1.75)
      await page.keyboard.down('w')
      await page.waitForTimeout(Math.min(1100, Math.max(30, (distance - 0.12) * 212)))
      await page.keyboard.up('w')
      await page.waitForTimeout(230)
    }
    throw Error('Weg blockiert vor ' + x + '/' + z + ' bei ' + JSON.stringify(await pose()))
  }

  async function click(button: 'left' | 'right' = 'left') {
    await page.mouse.down({ button })
    await page.mouse.up({ button })
  }

  return { pose, walk, look, click }
}
