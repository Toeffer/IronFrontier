import { expect, test } from '@playwright/test'

// Overview at the 32 m span: one cell is about 80 px. Only the start cell of a line must be in build range,
// so a six-cell line can run from the start cell across the screen.
test.setTimeout(900_000)

test('Linie in der Übersicht: ziehen, abbrechen, blockieren und Mitteltaste-Schwenk', async ({ page }, testInfo) => {
  const canvas = page.locator('canvas')
  const hint = page.locator('#hint')
  const notice = page.locator('#notice')
  let cursor = { x: 0, y: 0 }
  const move = (movementX: number, movementY = 0) => {
    cursor = { x: cursor.x + movementX, y: cursor.y + movementY }
    return canvas.dispatchEvent('mousemove', { movementX, movementY })
  }
  async function go(x: number, y: number) {
    await move(x - cursor.x, y - cursor.y)
    await page.waitForTimeout(250)
  }
  async function aimUntil(text: RegExp, dx: number, dy: number) {
    for (let i = 0; i < 80; i++) {
      if (text.test(await hint.innerText())) return
      await move(dx, dy)
      await page.waitForTimeout(120)
    }
    throw Error('Ziel nicht erreicht: ' + (await hint.innerText()))
  }

  await page.goto('./?renderer=webgl2')
  await page.getByRole('button', { name: 'Klassik', exact: true }).click()
  await page.keyboard.press('v')
  await expect(page.locator('#hud')).toHaveAttribute('data-view', 'overview')
  for (let i = 0; i < 6 && !(await page.locator('#view-angle').innerText()).includes('32 m'); i++) {
    await page.mouse.wheel(0, -120)
    await page.waitForTimeout(200)
  }
  await expect(page.locator('#view-angle')).toContainText('32 m')
  await page.keyboard.press('2')
  await expect(hint).toContainText('Förderband')

  // Six belts in one drag. Ground that cannot be built on stops a line, so scan for a start whose six cells are all buildable.
  let startX = 0,
    startY = 0,
    built = false
  for (const y of [80, -80, 160, -160]) {
    for (let x = -320; x <= 0 && !built; x += 40) {
      await go(x, y)
      if (!(await hint.innerText()).includes('Bereit')) continue
      await page.mouse.down({ button: 'left' })
      await page.waitForTimeout(150)
      if (!(await hint.innerText()).includes('Linie')) {
        await page.mouse.up({ button: 'left' })
        continue
      }
      await aimUntil(/Linie 6 Felder|Feld \d+:/, 6, 0)
      const reach = await hint.innerText()
      const fits = reach.includes('Linie 6 Felder') && !reach.includes('Feld ')
      if (fits) await page.screenshot({ path: testInfo.outputPath('linie-vorschau.jpg') })
      await page.mouse.up({ button: 'left' })
      if (fits) {
        await expect(notice).toContainText('Linie gebaut · 6 × Förderband')
        built = true
        startX = x
        startY = y
      }
    }
    if (built) break
  }
  expect(built).toBe(true)

  // Right click cancels a line drag: the line is gone and the release builds nothing.
  await go(startX, -startY)
  await expect(hint).toContainText('Bereit')
  await page.screenshot({ path: testInfo.outputPath('pfeile.jpg') })
  await page.mouse.down({ button: 'left' })
  await aimUntil(/Linie 3 Felder/, 6, 0)
  await page.mouse.down({ button: 'right' })
  await page.mouse.up({ button: 'right' })
  await expect(hint).not.toContainText('Linie 3 Felder')
  await page.mouse.up({ button: 'left' })
  await expect(notice).not.toContainText('Linie gebaut')

  // A menu opened during a drag ends it: the release behind the menu builds nothing.
  await go(startX, -startY)
  await expect(hint).toContainText('Bereit')
  await page.mouse.down({ button: 'left' })
  await aimUntil(/Linie 3 Felder/, 6, 0)
  await page.keyboard.press('Tab')
  await expect(page.locator('#panel')).toBeVisible()
  await page.mouse.up({ button: 'left' })
  await expect(page.locator('#panel .feedback')).not.toContainText('Linie gebaut')
  await page.getByRole('button', { name: 'Zurück ins Spiel', exact: true }).click()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
  await expect(notice).not.toContainText('Linie gebaut')

  // A line down into the built belts is blocked: the X and the reason with the cell number, nothing is built.
  await go(startX, -startY)
  await expect(hint).toContainText('Bereit')
  await page.mouse.down({ button: 'left' })
  await aimUntil(/Feld \d+: /, 0, Math.sign(startY) * 8)
  await page.screenshot({ path: testInfo.outputPath('linie-gesperrt.jpg') })
  await page.mouse.up({ button: 'left' })
  await expect(notice).toContainText('Feld ')
  await expect(notice).not.toContainText('Linie gebaut')

  // A single invalid placement names the reason in the hint.
  await go(startX, startY)
  await expect(hint).toContainText('Zelle belegt')

  // D-78 D: with Shift held the drag turns once; the release builds the same route, curve included. Only the start
  // cell must be in build range, so the route leads away from the built row.
  let turned = false
  for (const y of [160, -160]) {
    for (let x = -320; x <= 320 && !turned; x += 80) {
      await go(x, y)
      if (!(await hint.innerText()).includes('Bereit')) continue
      await page.keyboard.down('Shift')
      await page.mouse.down({ button: 'left' })
      await move(240, 0)
      await page.waitForTimeout(200)
      await move(0, Math.sign(y) * 160)
      await page.waitForTimeout(300)
      const route = await hint.innerText()
      if (route.includes('Linie') && !route.includes('Feld ')) {
        await page.mouse.up({ button: 'left' })
        await page.keyboard.up('Shift')
        await expect(notice).toContainText(/Linie gebaut · \d+ × Förderband, 1 × Kurvenband/)
        turned = true
      } else {
        await page.mouse.down({ button: 'right' })
        await page.mouse.up({ button: 'right' })
        await page.mouse.up({ button: 'left' })
        await page.keyboard.up('Shift')
      }
    }
    if (turned) break
  }
  expect(turned).toBe(true)

  // Middle-button drag pans the overview with a line kind selected and starts no line.
  await page.mouse.down({ button: 'middle' })
  await move(120)
  await page.mouse.up({ button: 'middle' })
  await expect(hint).not.toContainText('Linie')
})
