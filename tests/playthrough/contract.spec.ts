import { test, expect } from '@playwright/test'
import { address, expectLabModels } from '../fixtures/address'
import { playerControls } from '../fixtures/player'

test('Frische Schicht bis zum Lieferziel über reguläre Eingaben', async ({ page }, testInfo) => {
  test.setTimeout(1100000)
  await page.goto(address)
  await page.getByRole('button', { name: 'Einstellungen' }).click()
  await page.getByLabel('Diagnose anzeigen').check()
  await page.getByRole('button', { name: 'Zurück', exact: true }).click()
  await page.getByRole('button', { name: 'Klassik', exact: true }).click()
  const hud = page.locator('#hud'),
    hint = page.locator('#hint'),
    notice = page.locator('#notice')
  const { walk, look } = playerControls(page)
  async function build(key: string, x: number, z: number) {
    await look(x * 4 + 2, z * 4 + 2, 0.04)
    await page.keyboard.press(key)
    await expect(hint).toContainText('Bereit')
    await page.mouse.down()
    await page.mouse.up()
    await expect(notice).toContainText('Gebaut')
  }
  async function inspect(x: number, z: number, action: string) {
    await look(x * 4 + 2, z * 4 + 2, 1.2)
    await page.keyboard.press('e')
    await page.getByRole('button', { name: action, exact: true }).click()
    await page.getByRole('button', { name: 'Zurück ins Spiel', exact: true }).click()
  }
  await look(126, 120, 0.04)
  await page.keyboard.press('1')
  await expect(hint).toContainText('Miner benötigen Erz')
  await page.mouse.down()
  await page.mouse.up()
  await expect(notice).toContainText('Miner benötigen Erz')
  await page.keyboard.press('r')
  await expect(hint).toContainText('+X')
  for (let turn = 0; turn < 3; turn++) await page.keyboard.press('r')
  await page.keyboard.press('Tab')
  await expect(page.locator('#panel')).toContainText('155 / 500')
  await page.getByRole('button', { name: 'Zurück ins Spiel', exact: true }).click()
  await walk(126, 120)
  await walk(102.55, 120)
  await walk(102.55, 122)
  await look(98.8, 122, 0.24)
  await page.keyboard.down('e')
  await expect(notice).toContainText('+1 Eisenerz', { timeout: 15000 })
  await page.keyboard.up('e')
  await page.keyboard.press('Tab')
  await page.getByRole('button', { name: /Eisen schmelzen/ }).click()
  await expect(page.locator('.feedback')).toContainText('Hergestellt')
  await page.getByRole('button', { name: 'Zurück ins Spiel', exact: true }).click()
  async function line(x: number) {
    const side = x * 4 + 6.6
    for (const [z, key] of [
      [31, '1'],
      [32, '2'],
      [33, '4'],
      [34, '5'],
      [35, '6'],
    ] as const) {
      await walk(side, z * 4 + 2)
      await build(key, x, z)
      if (z === 33 || z === 34)
        await inspect(
          x,
          z,
          z === 33
            ? x === 24
              ? 'Eisen schmelzen'
              : 'Kupfer schmelzen'
            : x === 24
              ? 'Platten walzen'
              : 'Draht ziehen',
        )
    }
  }
  await line(24)
  await walk(126, 142)
  await build('7', 31, 34)
  await look(126.77, 138, 1.3)
  await page.keyboard.press('f')
  await page.mouse.down()
  await page.mouse.up()
  await expect(notice).toContainText('Abgebaut')
  await walk(102.6, 142)
  await walk(102.6, 138)
  await look(98, 138, 1.2)
  await page.keyboard.press('e')
  await expect(page.locator('#panel')).toContainText('Kein Strom')
  await page.getByRole('button', { name: 'Zurück ins Spiel', exact: true }).click()
  await walk(102.6, 142)
  await walk(126, 142)
  await build('7', 31, 34)
  await walk(158.6, 142)
  await line(38)
  await walk(161.5, 145)
  await look(154, 132, 1.3)
  await page.screenshot({ path: testInfo.outputPath('kupferlinie.jpg'), type: 'jpeg', quality: 90 })
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Speichern', exact: true }).click()
  await expect(page.locator('.feedback')).toContainText('gespeichert')
  await page.reload()
  await page.getByRole('button', { name: 'Fortsetzen', exact: true }).click()
  await expect(hud).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Zur Startzone' }).click()
  async function station() {
    await walk(121.5, 126)
    await look(118, 126, 1.3)
    await page.keyboard.press('e')
    await expect(page.getByRole('heading', { name: 'Versorgungsstation' })).toBeVisible()
  }
  async function deliver(k: string) {
    await page.locator('[data-act="deliver/' + k + '"]').click()
  }
  // Real simulation time. Station menus stop the shift clock.
  await station()
  await page.getByRole('button', { name: 'Zurück ins Spiel' }).click()
  for (let i = 0; i < 40; i++) {
    await page.waitForTimeout(10000)
    await station()
    const n = await page.locator('#qty-iron_plate').inputValue()
    if (+n >= 60) break
    await page.getByRole('button', { name: 'Zurück ins Spiel' }).click()
  }
  await expect(page.locator('#qty-iron_plate')).toHaveValue('60')
  await deliver('iron_plate')
  await deliver('copper_wire')
  await page.getByRole('button', { name: 'Zurück ins Spiel' }).click()
  await walk(121.5, 138)
  await walk(102.6, 138)
  await look(98, 138, 1.2)
  await page.keyboard.press('f')
  await page.mouse.down()
  await page.mouse.up()
  await expect(notice).toContainText('Abgebaut')
  await build('5', 24, 34)
  await inspect(24, 34, 'Stangen ziehen')
  await walk(121.5, 138)
  await walk(121.5, 126)
  for (let i = 0; i < 15; i++) {
    await page.waitForTimeout(8500)
    await station()
    if (+(await page.locator('#qty-iron_rod').inputValue()) >= 30) break
    await page.getByRole('button', { name: 'Zurück ins Spiel' }).click()
  }
  await deliver('iron_rod')
  await expect(page.getByRole('heading', { name: 'Auftrag erfüllt' })).toBeVisible()
  await page.getByRole('button', { name: 'Weiterspielen' }).click()
  await expect(hud).toBeVisible()
  await expectLabModels(page)
})
