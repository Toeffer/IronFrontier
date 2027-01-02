import { test, expect, _electron as electron, type ElectronApplication } from '@playwright/test'
import { createRequire } from 'node:module'
import path from 'node:path'
import { existsSync, readFileSync } from 'node:fs'
import { lab } from '../fixtures/address'
import { decode, encode } from '../../src/persistence/schema'
const electronExe = createRequire(path.resolve('desktop/package.json'))('electron') as string
const desktopEnv = { ...process.env }
delete desktopEnv.ELECTRON_RUN_AS_NODE
// IRON_FRONTIER_DESKTOP_EXE tests the portable build; otherwise the dev shell in desktop/
const launch = (profile: string) =>
  electron.launch({
    ...(process.env.IRON_FRONTIER_DESKTOP_EXE
      ? { executablePath: process.env.IRON_FRONTIER_DESKTOP_EXE }
      : { executablePath: electronExe, args: [path.resolve('desktop')] }),
    env: { ...desktopEnv, IRON_FRONTIER_USER_DATA: profile },
  })
// The shell opens a fixed address, so a run with the models from code (IF_KIT=1) opens it again with the switch.
// IF_SIMULATED_MOUSE=1: the game starts only in the focused window; this runs the checks while someone uses the PC.
let labFiles = 0
async function openWindow(app: ElectronApplication) {
  const win = await app.firstWindow(),
    simulated = !!process.env.IF_SIMULATED_MOUSE
  labFiles = 0
  win.on('response', (r) => {
    if (r.ok() && r.url().includes('/labor/')) labFiles++
  })
  if (simulated)
    await win.addInitScript(() => {
      let locked: Element | null = null
      const set = (next: Element | null) => {
        locked = next
        document.dispatchEvent(new Event('pointerlockchange'))
      }
      Object.defineProperty(document, 'pointerLockElement', { get: () => locked })
      document.hasFocus = () => true
      Element.prototype.requestPointerLock = async function () {
        set(this)
      }
      document.exitPointerLock = () => set(null)
    })
  if (!lab || simulated) await win.goto('app://game/index.html' + (lab ? '' : '?models=bausatz'))
  return win
}
async function expectLabModels() {
  if (!lab) return
  await expect.poll(() => labFiles, { timeout: 30000 }).toBeGreaterThan(0)
  console.log('Labormodelle geladen:', labFiles)
}
// D-114: a build with the picture of the planet starts with WebGL 2, which the planet needs; otherwise WebGPU comes first.
const renderer = existsSync('dist/planet/2/planet.json') ? 'WebGL 2' : 'WebGPU'
test('Desktop-App startet mit ' + renderer + ', ohne Service Worker und behält den Spielstand', async () => {
  const testInfo = test.info()
  const profile = testInfo.outputPath('profile')
  const app = await launch(profile)
  const win = await openWindow(app)
  win.on('dialog', (d) => void d.accept())
  const button = (name: string) => win.getByRole('button', { name, exact: true })

  // a) Start, Shell-Statuszeile, kein Service Worker
  await expect(button('Neues Spiel')).toBeVisible({ timeout: 60000 })
  await expect(win.locator('#offline')).toContainText('Desktop-App')
  const workers = await win.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length)
  expect(workers).toBe(0)

  // b) Grafik-Diagnose
  await button('Einstellungen').click()
  await win.getByLabel('Diagnose anzeigen').check()
  const graphics = (await win.locator('#graphics-info').textContent()) ?? ''
  expect(graphics).toContain('Aktive Grafik · ' + renderer)
  expect(graphics).not.toContain('Software-Renderer')
  testInfo.annotations.push({ type: 'graphics-info', description: graphics })
  await button('Zurück').click()

  // c) Spiel speichern
  await button('Neues Spiel').click()
  await expect(win.locator('#hud')).toBeVisible()
  await win.keyboard.press('Escape')
  await expect(win.locator('#panel')).toHaveAttribute('data-screen', 'pause')
  await button('Speichern').click()
  await expect(win.locator('.feedback')).toContainText('gespeichert')
  await app.close()

  // d) Neustart mit demselben Profil setzt fort
  const again = await launch(profile)
  const win2 = await openWindow(again)
  const continueButton = win2.getByRole('button', { name: 'Fortsetzen', exact: true })
  await expect(continueButton).toBeEnabled({ timeout: 60000 })
  await continueButton.click()
  await expect(win2.locator('#hud')).toBeVisible()
  await again.close()
})

test('Desktop-App setzt den Chemieauftrag fort und liefert aus Speziallagern', async ({}, testInfo) => {
  const app = await launch(testInfo.outputPath('profile'))
  try {
    const win = await openWindow(app)
    win.on('dialog', (dialog) => void dialog.accept())
    const button = (name: string) => win.getByRole('button', { name, exact: true })
    const chooser = win.waitForEvent('filechooser')
    await button('Spielstand importieren').click({ timeout: 60000 })
    await (await chooser).setFiles(path.resolve('tests/fixtures/saves/v7-060-chemistry-delivery.json'))
    await expect(win.locator('.feedback')).toContainText('Import abgeschlossen')
    await button('Fortsetzen').click()
    await expect(win.locator('#hud')).toBeVisible()
    await expect.poll(() => win.evaluate(() => document.pointerLockElement?.id)).toBe('world')
    await win.keyboard.press('e')
    await expect(win.locator('#panel')).toHaveAttribute('data-screen', 'station')
    await win.locator('[data-act="deliver-polymer/plastic"]').click()
    await win.locator('[data-act="deliver-polymer/rubber"]').click()
    await win.locator('[data-act="deliver-fuel"]').click()
    await expect(win.getByRole('heading', { name: 'Chemieauftrag abgeschlossen' })).toBeVisible()
    await button('Weiterspielen').click()
    // Once the chemistry order is complete, the mission line moves on to the electronics order (D-47).
    await expect(win.locator('#mission')).toContainText('Elektronikauftrag · Leiterplatten 0/100')
  } finally {
    await app.close()
  }
})

test('Desktop-App setzt den Energieauftrag fort und schließt ihn ab', async ({}, testInfo) => {
  const { world, pose } = decode(readFileSync(path.resolve('tests/fixtures/saves/v14-140-energy-delivery.json'), 'utf8'))
  const save = encode(world, { ...pose, x: 121.5, z: 126, yaw: -Math.PI / 2 })
  const app = await launch(testInfo.outputPath('profile'))
  try {
    const win = await openWindow(app)
    win.on('dialog', (dialog) => void dialog.accept())
    const chooser = win.waitForEvent('filechooser')
    await win.getByRole('button', { name: 'Spielstand importieren', exact: true }).click({ timeout: 60000 })
    await (await chooser).setFiles({ name: 'energie.json', mimeType: 'application/json', buffer: Buffer.from(save) })
    await expect(win.locator('.feedback')).toContainText('Import abgeschlossen')
    await win.getByRole('button', { name: 'Fortsetzen', exact: true }).click()
    await expect.poll(() => win.evaluate(() => document.pointerLockElement?.id)).toBe('world')
    await win.keyboard.press('e')
    await expect(win.locator('#panel')).toContainText(/Legierungsmodul\s+20 \/ 50/)
    await win.locator('[data-act="deliver-energy/advanced_alloy"]').click()
    await win.locator('[data-act="deliver-energy/battery"]').click()
    await expect(win.getByRole('heading', { name: 'Energieauftrag abgeschlossen' })).toBeVisible()
  } finally {
    await app.close()
  }
})

test('Desktop-App übernimmt die drei Regionen und speichert das neue Terminalziel', async ({}, testInfo) => {
  const profile = testInfo.outputPath('profile')
  for (const first of [true, false]) {
    const app = await launch(profile)
    try {
      const win = await openWindow(app)
      if (first) {
        win.on('dialog', (dialog) => void dialog.accept())
        const chooser = win.waitForEvent('filechooser')
        await win.getByRole('button', { name: 'Spielstand importieren' }).click()
        await (await chooser).setFiles(path.resolve('tests/fixtures/saves/v21-210-three-regions.json'))
        await expect(win.locator('.feedback')).toContainText('Import abgeschlossen')
      }
      await win.getByRole('button', { name: 'Fortsetzen', exact: true }).click()
      await expect.poll(() => win.evaluate(() => document.pointerLockElement?.id)).toBe('world')
      await win.keyboard.press('m')
      await expectLabModels()
      await win.locator('#regional-menu summary').click()
      await expect(win.locator('#regional-menu')).toContainText('2 Fernstrecken')
      await expect(win.locator('#terminal-2')).toHaveValue(first ? '12' : '36')
      if (first) {
        await win.locator('#terminal-2').fill('36')
        await win.locator('[data-act="terminal-set/2"]').click()
        await expect(win.locator('#terminal-message-2')).toContainText('Zielbestand gespeichert')
        await win.getByRole('button', { name: 'Zurück ins Spiel' }).click()
        await win.keyboard.press('Escape')
        await win.getByRole('button', { name: 'Speichern', exact: true }).click()
        await expect(win.locator('.feedback')).toContainText('gespeichert')
      }
    } finally {
      await app.close()
    }
  }
})

test('Desktop-App setzt den Planetaren Auftrag aus Schema 23 fort', async ({}, testInfo) => {
  const app = await launch(testInfo.outputPath('profile'))
  try {
    const win = await openWindow(app)
    win.on('dialog', (dialog) => void dialog.accept())
    const chooser = win.waitForEvent('filechooser')
    await win.getByRole('button', { name: 'Spielstand importieren', exact: true }).click({ timeout: 60000 })
    await (await chooser).setFiles(path.resolve('tests/fixtures/saves/v23-240-planetary-goal.json'))
    await expect(win.locator('.feedback')).toContainText('Import abgeschlossen')
    await win.getByRole('button', { name: 'Fortsetzen', exact: true }).click()
    await expect(win.locator('#mission')).toContainText('19/20 volle Minuten')
    await expectLabModels()
    await expect(win.getByRole('heading', { name: 'Planetarer Auftrag abgeschlossen' })).toBeVisible({ timeout: 35000 })
    await win.getByRole('button', { name: 'Weiterspielen' }).click()
    await expect(win.locator('#mission')).toContainText('Planetarer Auftrag abgeschlossen')
  } finally {
    await app.close()
  }
})

test('Desktop-App schließt den Siedlungsauftrag ab und erlaubt freies Spiel', async ({}, testInfo) => {
  const app = await launch(testInfo.outputPath('profile'))
  try {
    const win = await openWindow(app)
    win.on('dialog', (dialog) => void dialog.accept())
    const chooser = win.waitForEvent('filechooser')
    await win.getByRole('button', { name: 'Spielstand importieren', exact: true }).click({ timeout: 60000 })
    await (await chooser).setFiles(path.resolve('tests/fixtures/saves/v18-180-settlement-goal.json'))
    await expect(win.locator('.feedback')).toContainText('Import abgeschlossen')
    await win.getByRole('button', { name: 'Fortsetzen', exact: true }).click()
    await expect(win.getByRole('heading', { name: 'Siedlungsauftrag abgeschlossen' })).toBeVisible({ timeout: 20000 })
    await win.getByRole('button', { name: 'Weiterspielen' }).click()
    await expect(win.locator('#mission')).toContainText('Siedlungsauftrag abgeschlossen')
  } finally {
    await app.close()
  }
})

test('Desktop-App speichert beim Schließen des Fensters', async ({}, testInfo) => {
  const profile = testInfo.outputPath('profile')
  const app = await launch(profile)
  const win = await openWindow(app)
  win.on('dialog', (dialog) => void dialog.accept())
  await win.getByRole('button', { name: 'Neues Spiel', exact: true }).click({ timeout: 60000 })
  await expect(win.locator('#hud')).toBeVisible()
  const closed = app.waitForEvent('close')
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close())
  await closed
  const again = await launch(profile)
  try {
    const win2 = await openWindow(again)
    await expect(win2.getByRole('button', { name: 'Fortsetzen', exact: true })).toBeEnabled({ timeout: 60000 })
  } finally {
    await again.close()
  }
})

// D-110: the planet is a page of its own; coming back must find the menu and the save again.
test('Desktop-App besucht einen Planeten und kehrt ins Hauptmenü zurück', async ({}, testInfo) => {
  test.skip(!existsSync('dist/planeten/1/index.html'), 'node scripts/planets.mjs')
  const app = await launch(testInfo.outputPath('profile'))
  try {
    const win = await app.firstWindow()
    await win.getByRole('button', { name: 'Planeten erkunden', exact: true }).click({ timeout: 60000 })
    await win.screenshot({ path: testInfo.outputPath('menue.png') })
    await win.getByRole('button', { name: 'Kompassplanet', exact: true }).click()
    await expect(win.locator('#ort')).toContainText('Uhr', { timeout: 100000 })
    await expect(win.locator('#stand')).toBeHidden()
    await win.screenshot({ path: testInfo.outputPath('planet.png') })
    await win.getByRole('link', { name: 'Zurück zum Spiel' }).click()
    await expect(win.getByRole('button', { name: 'Neues Spiel', exact: true })).toBeVisible({ timeout: 60000 })
  } finally {
    await app.close()
  }
})

test('D-114: Der Planet startet in der Desktop-App ohne Netz und lässt sich nach dem Neustart fortsetzen', async ({}, testInfo) => {
  test.skip(!existsSync('dist/planet/2/planet.json'), 'node scripts/planet-picture.mjs')
  test.setTimeout(400_000)
  for (const first of [true, false]) {
    const app = await launch(testInfo.outputPath('profile'))
    try {
      const win = await openWindow(app)
      win.on('dialog', (d) => void d.accept())
      const button = (name: string) => win.getByRole('button', { name, exact: true })
      if (first) {
        await button('Neue Welt').click({ timeout: 60000 })
        await win.getByLabel('Kartengröße').selectOption('planet')
        await button('Welt starten').click()
      } else await button('Fortsetzen').click({ timeout: 60000 })
      const since = Date.now()
      await expect(win.locator('body')).toHaveAttribute('data-planet', 'ready', { timeout: 150_000 })
      await expect(win.locator('#planet-wait')).toBeHidden()
      console.log(first ? 'Erster Start' : 'Zweiter Start', Math.round((Date.now() - since) / 1000) + ' s')
      await win.screenshot({ path: testInfo.outputPath(first ? 'planet-1.jpg' : 'planet-2.jpg'), type: 'jpeg', quality: 88 })
      await win.keyboard.press('Escape')
      await expect(win.locator('#panel')).toHaveAttribute('data-screen', 'pause')
      await button('Speichern').click()
      await expect(win.locator('.feedback')).toContainText('gespeichert')
    } finally {
      await app.close()
    }
  }
})
