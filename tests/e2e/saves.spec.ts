import { expect, test, type Page } from '@playwright/test'

// D-89: mehrere Spielstände. Jede Partie hat ihren eigenen Platz, kein Weg überschreibt eine andere.
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const rows = (page: Page) => page.locator('#save-list strong')
const feedback = (page: Page) => page.locator('.feedback')
async function profile(page: Page) {
  await expect(page.locator('#hud')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('#panel')).toHaveAttribute('data-screen', 'pause')
  return page.locator('#panel section > p').first().innerText()
}

test('Spielstände: anlegen, laden, als neuen Stand speichern, umbenennen, exportieren, löschen', async ({ page }, info) => {
  await page.goto('./?renderer=webgl2')
  await expect(button(page, 'Spielstände')).toBeDisabled()
  await button(page, 'Neues Spiel').click()
  expect(await profile(page)).toContain('Industrie')
  await button(page, 'Hauptmenü').click()
  await button(page, 'Klassik').click()
  expect(await profile(page)).toContain('Klassik')
  await button(page, 'Hauptmenü').click()
  await expect(page.locator('#panel')).toContainText('Fortsetzen lädt „Klassik“')

  // Laden aus dem Hauptmenü startet sofort; „Fortsetzen“ nimmt danach den zuletzt gespielten Stand.
  await button(page, 'Spielstände').click()
  await expect(rows(page)).toHaveText(['Klassik', 'Neues Spiel'])
  await button(page, 'Laden · Neues Spiel').click()
  expect(await profile(page)).toContain('Industrie')

  // In der Pause: neuer Stand, der laufende ist geschützt.
  await button(page, 'Spielstände').click()
  await button(page, 'Als neuen Stand speichern').click()
  await expect(page.locator('#save-name')).toBeFocused()
  await page.keyboard.press('Control+A')
  await page.keyboard.type('Vor dem Umbau <b>')
  await page.keyboard.press('Enter')
  await expect(feedback(page)).toContainText('Gespeichert · Vor dem Umbau <b>')
  await expect(rows(page)).toHaveText(['Vor dem Umbau <b> · läuft gerade', 'Neues Spiel', 'Klassik'])
  await expect(button(page, 'Löschen · Vor dem Umbau <b>')).toBeDisabled()
  await page.screenshot({ path: info.outputPath('spielstaende.png') })
  await button(page, 'Umbenennen · Klassik').click()
  await page.locator('#save-name').fill('Altes Werk')
  await button(page, 'Speichern').click()
  await expect(rows(page)).toHaveText(['Vor dem Umbau <b> · läuft gerade', 'Neues Spiel', 'Altes Werk'])
  const [file] = await Promise.all([page.waitForEvent('download'), button(page, 'Exportieren · Altes Werk').click()])
  expect(file.suggestedFilename()).toBe('iron-frontier-Altes-Werk.json')

  // Löschen fragt nach; Ablehnen ändert nichts.
  page.once('dialog', (d) => d.dismiss())
  await button(page, 'Löschen · Neues Spiel').click()
  await expect(rows(page)).toHaveCount(3)
  page.once('dialog', (d) => d.accept())
  await button(page, 'Löschen · Neues Spiel').click()
  await expect(rows(page)).toHaveCount(2)

  // Scheitert das Speichern der laufenden Partie, bleibt sie offen; danach wählt „Laden“ den anderen Stand vor.
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function () {
      IDBObjectStore.prototype.put = put
      throw Error('gestört')
    }
  })
  await button(page, 'Laden · Altes Werk').click()
  await expect(feedback(page)).toContainText('Speichern fehlgeschlagen')
  await expect(page.locator('#panel')).toHaveAttribute('data-screen', 'saves')
  await button(page, 'Laden · Altes Werk').click()
  await expect(feedback(page)).toContainText('„Altes Werk“ ist gewählt', { timeout: 60_000 })
  await page.screenshot({ path: info.outputPath('hauptmenue.png') })
  await button(page, 'Fortsetzen').click()
  expect(await profile(page)).toContain('Klassik')

  // Ein Import kommt als weiterer Stand mit dem Dateinamen dazu.
  await button(page, 'Hauptmenü').click()
  const chooser = page.waitForEvent('filechooser')
  await button(page, 'Spielstand importieren').click()
  await (await chooser).setFiles((await file.path())!)
  await expect(feedback(page)).toContainText('Import abgeschlossen')
  await button(page, 'Spielstände').click()
  await expect(rows(page)).toHaveCount(3)
  await page.keyboard.press('Escape')
  await expect(page.locator('#panel')).toHaveAttribute('data-screen', 'start')
})

test('Spielstände: volle Plätze verhindern eine neue Partie, die sich nicht speichern ließe', async ({ page }) => {
  await page.goto('./?renderer=webgl2')
  await button(page, 'Neues Spiel').click()
  await expect(page.locator('#hud')).toBeVisible()
  await page.keyboard.press('Escape')
  await button(page, 'Speichern').click()
  await expect(feedback(page)).toContainText('gespeichert')
  await page.evaluate(() => new Promise<void>((resolve) => {
    const r = indexedDB.open('iron-frontier')
    r.onsuccess = () => {
      const t = r.result.transaction('slots', 'readwrite'),
        store = t.objectStore('slots'),
        main = store.get('main')
      main.onsuccess = () => { for (let n = 2; n <= 20; n++) store.put(main.result, 'main:' + n) }
      t.oncomplete = () => { r.result.close(); resolve() }
    }
  }))
  await page.reload()
  await button(page, 'Neues Spiel').click()
  await expect(feedback(page)).toContainText('Alle 20 Speicherplätze sind belegt')
  await expect(page.locator('#panel')).toHaveAttribute('data-screen', 'start')
  await button(page, 'Spielstände').click()
  page.once('dialog', (d) => d.accept())
  await button(page, 'Löschen · Spielstand 7').click()
  await expect(rows(page)).toHaveCount(19)
  await button(page, 'Zurück').click()
  await button(page, 'Neues Spiel').click()
  await expect(page.locator('#hud')).toBeVisible()
})
