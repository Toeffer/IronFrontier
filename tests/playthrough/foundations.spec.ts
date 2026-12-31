import { expect, test } from '@playwright/test'
import { address, expectLabModels } from '../fixtures/address'
import { playerControls, startFixedMap } from '../fixtures/player'

test('Leere Welt bis zur verkabelten Eisenlinie mit regulären Eingaben', async ({ page }, info) => {
  test.setTimeout(1_500_000)
  const { walk, look, click } = playerControls(page)
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const hint = page.locator('#hint')
  const resume = () => button('Zurück ins Spiel').click()
  const key = (k: string) => page.keyboard.press(k)
  await page.goto(address)
  await button('Einstellungen').click()
  await page.getByLabel('Diagnose anzeigen').check()
  await button('Zurück').click()
  await startFixedMap(page)
  const start = Date.now()
  await page.mouse.wheel(0, -120)
  await page.mouse.wheel(0, 120)
  async function gather(x: number, z: number, name: string, count: number, seconds: number) {
    await walk(x + 2.7, z)
    await look(x, z, 0.25)
    await expect(hint).toContainText(name)
    await expect(hint).toContainText('halten')
    for (let attempt = 0; attempt < 4; attempt++) {
      await key('Tab')
      const row = page.locator('#panel dt').filter({ hasText: new RegExp('^' + name + '$') }).locator('..').locator('dd')
      const n = await row.count() ? Number(await row.innerText()) : 0
      await resume()
      if (n >= count) return
      await page.keyboard.down('e')
      await page.waitForTimeout((count - n) * seconds * 1000 + 350)
      await page.keyboard.up('e')
    }
    throw Error('Zu wenig ' + name)
  }
  await walk(126, 118)
  await gather(130, 118, 'Biomasse', 8, 0.13)
  await gather(110, 118, 'Biomasse', 16, 0.13)
  await gather(162, 90, 'Biomasse', 24, 0.13)
  // D-75: industrial hand mining, 3 s per limestone and 5 s per ore.
  await gather(162, 82, 'Kalkstein', 4, 3.0)
  await gather(154, 126, 'Kupfererz', 10, 5.0)
  await walk(126, 118)
  await walk(102.6, 118)
  // Industrial: 2 Barren für die Werkbank, 10 für 50 Stangen, 38 für Platten.
  await gather(98, 126, 'Eisenerz', 50, 5.0)
  await key('Tab')
  async function make(id: string, batches = 0) {
    for (let n = 0; n < Math.max(1, batches); n++) {
      await page.locator('[data-act="' + (batches ? 'batch' : 'work') + '/' + id + '"]').click()
      await expect(page.locator('[data-act="cancel-work"]')).toBeHidden({ timeout: 60000 })
    }
  }
  await make('bench')
  await make('kiln')
  await make('charcoal', 1)
  await make('smelt_iron', 5)
  await make('smelt_copper', 1)
  await make('forge')
  await make('make_rod', 1)
  await make('make_plate', 4)
  await make('make_wire', 1)
  await expect(page.locator('#panel dt').filter({ hasText: /^Eisenstange$/ }).locator('..').locator('dd')).toHaveText('50')
  await expect(page.locator('#panel dt').filter({ hasText: /^Eisenplatte$/ }).locator('..').locator('dd')).toHaveText('38')
  await resume()
  await key('Escape')
  await button('Speichern').click()
  await expect(page.locator('.feedback')).toContainText('gespeichert')
  const download = page.waitForEvent('download')
  await button('JSON exportieren').click()
  await (await download).saveAs(info.outputPath('werkstatt.json'))
  await page.reload()
  await button('Fortsetzen').click()
  for (const [k, x, z] of [['1', 24, 31], ['2', 24, 32], ['4', 24, 33], ['5', 24, 34], ['6', 24, 35],
    ['7', 26, 31], ['mast', 26, 33]] as const) {
    await walk(102.4, z * 4 + 2)
    await look(x * 4 + 2, z * 4 + 2, 0.04)
    if (k === 'mast') {
      await key('b')
      await page.locator('[data-act="select/power_pole"]').click()
    } else await key(k)
    await expect(hint).toContainText('Bereit')
    await click()
    await expect(page.locator('#notice')).toContainText('Gebaut')
    if (k === '1') console.log('Miner nach ' + Math.round((Date.now() - start) / 1000) + ' Sekunden')
    if (k === '4' || k === '5' || k === '7') {
      await look(x * 4 + 2, z * 4 + 2, 1.15)
      await key('e')
      await button(k === '7' ? 'Biomasse nachfüllen' : k === '4' ? 'Eisen schmelzen' : 'Platten walzen').click()
      await resume()
    }
  }
  await key('b')
  await page.locator('[data-act="select-line"]').click()
  for (const [x, z] of [[106, 126], [98, 126], [98, 134], [98, 138]]) {
    await walk(102.7, 134)
    await look(106, 134, 1.3)
    await click()
    await expect(hint).toContainText('Leitung ab Strommast')
    await walk(102.7, z)
    await look(x, z, 1.15)
    await expect(hint, 'Anschluss bei ' + x + '/' + z).toContainText('Linksklick verbindet')
    await click()
  }
  await expect(page.locator('#guide-title')).toContainText('Erste Eisenplatte eingelagert', { timeout: 30000 })
  await page.screenshot({ path: info.outputPath('erste-platte.jpg') })
  await expectLabModels(page)
})
