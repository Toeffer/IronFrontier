import { expect, test } from '@playwright/test'
import { spawn } from '../../src/core/terrain'
import { encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'
import { playerControls } from '../fixtures/player'

test('Konstruktor wechselt das laufende Rezept und Esc schließt den Inspektor', async ({ page }) => {
  const world = new SessionWorld()
  const aim = { x: 31, z: 32, range: 6, px: 133, pz: 130 }
  expect(world.place({ x: 31, z: 32, rotation: 0, left: false, kind: 'constructor' }, aim)).toBe('ok')
  const machine = world.at(31, 32)!
  world.setRecipe(machine, 'make_plate')
  machine.input = { iron_ingot: 3 }
  machine.output = { iron_plate: 2 }
  machine.job = { consumed: { iron_ingot: 2 }, remaining: 31 }
  world.guide.enabled = false
  await page.goto('./?renderer=webgl2')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const chooser = page.waitForEvent('filechooser')
  await button('Spielstand importieren').click()
  page.once('dialog', (dialog) => dialog.accept())
  await (await chooser).setFiles({
    name: 'rezeptwechsel.json',
    mimeType: 'application/json',
    buffer: Buffer.from(encode(world, { ...spawn, yaw: 0 })),
  })
  await button('Einstellungen').click()
  await page.getByLabel('Diagnose anzeigen').check()
  await expect(page.locator('#graphics-info')).toContainText('Aktive Grafik · WebGL 2')
  await button('Zurück').click()
  await button('Fortsetzen').click()
  const { look } = playerControls(page)
  await look(126, 130, 1.2)
  await page.keyboard.press('e')
  const panel = page.locator('#panel')
  await expect(panel).toHaveAttribute('data-screen', 'machine')
  await expect(button('✓ Platten walzen')).toBeVisible()

  page.once('dialog', (dialog) => dialog.dismiss())
  await button('Stangen ziehen').click()
  await expect(button('✓ Platten walzen')).toBeVisible()
  page.once('dialog', (dialog) => dialog.accept())
  await button('Stangen ziehen').click()
  await expect(button('✓ Stangen ziehen')).toBeVisible()
  await expect(panel.locator('.feedback')).toContainText('5 × Eisenbarren')
  await expect(panel.locator('.feedback')).toContainText('2 × Eisenplatte')

  // Exercise the branch taken when the previous browser activation has expired.
  await page.evaluate(() => Object.defineProperty(navigator, 'userActivation', {
    configurable: true,
    value: { isActive: false },
  }))
  await page.keyboard.press('Escape')
  await expect(panel).toBeHidden()
  await expect(page.locator('#hud')).toBeVisible()
  await expect(page.locator('#resume-mouse')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(panel).toHaveAttribute('data-screen', 'pause')
  await page.dispatchEvent('body', 'keydown', { code: 'Escape', repeat: true })
  await expect(panel).toHaveAttribute('data-screen', 'pause')
  await button('Fortsetzen').click()
  await expect(page.locator('#resume-mouse')).toBeHidden()
  await page.keyboard.press('e')
  await expect(button('✓ Stangen ziehen')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(panel).toBeHidden()
  await expect(page.locator('#resume-mouse')).toBeVisible()
  await page.mouse.click(1000, 400)
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
})
