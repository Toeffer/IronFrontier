import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { execSync } from 'node:child_process'
import { join } from 'node:path'
import { expect, test, type Page, type TestInfo } from '@playwright/test'
import { playerControls } from '../fixtures/player'
import { spawn } from '../../src/core/terrain'
import { goal } from '../../src/data/catalog'
import { implemented } from '../../src/data/tech'
import { encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'

// D-71 baseline: fixed scenes for both model styles, at 1920x1080 and, for the UI scenes, 1280x720. Shots go to
// test.info().outputPath and to .local/baseline/<git short hash>/ with an index.md. Nothing here is committed.
const hash = execSync('git rev-parse --short HEAD').toString().trim()
const dirty = execSync('git status --porcelain').toString().trim() !== ''
// 0.9.7-F: IRON_FRONTIER_BASELINE_PROFILES=1 shoots 1920 on High and 1280 on Medium, into a separate folder.
const profiled = process.env.IRON_FRONTIER_BASELINE_PROFILES === '1'
const profileFor = (width: number) => (width === 1920 ? { profile: 'High', scale: 1, shadows: 2048, distance: 220 } : {})
const dir = join(process.cwd(), '.local', 'baseline', hash + (profiled ? '-profiles' : ''))
const rows: string[] = []

const save = (name: string) => readFileSync(new URL('../fixtures/saves/' + name, import.meta.url))
const playerPose = (name: string) => {
  const p = JSON.parse(save(name).toString()).player
  return `x ${p.x}, z ${p.z}, yaw ${p.yaw}, pitch ${p.pitch}`
}
// 0.9.6-F: the save's own pose looks at the supply hub; the iron-line shot uses this fixed pose instead.
const ironLinePose = { x: 112, z: 134, yaw: -1.5708, pitch: 0.06 }
const withPose = (buffer: Buffer, pose: typeof ironLinePose) => {
  const state = JSON.parse(buffer.toString())
  state.player = { ...state.player, ...pose }
  return Buffer.from(JSON.stringify(state))
}

type Scene = {
  name: string
  rules: 'foundations' | 'classic'
  widths: number[]
  fixture: string
  camera: string
  open: (page: Page) => Promise<void>
}

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

// Foundations new game, as in foundations.spec.ts (the settings detour is left out).
async function newGame(page: Page) {
  await page.goto('./?renderer=webgl2')
  await button(page, 'Neues Spiel').click()
  await page.keyboard.press('Tab')
  await button(page, 'Zurück ins Spiel').click()
}

// Loads a save and waits until the world holds the pointer, as concept-models.spec.ts does.
async function load(page: Page, buffer: Buffer) {
  await page.goto('./?renderer=webgl2')
  const chooser = page.waitForEvent('filechooser')
  await button(page, 'Spielstand importieren').click()
  page.removeAllListeners('dialog')
  page.on('dialog', (dialog) => void dialog.accept())
  await (await chooser).setFiles({ name: 'baseline.json', mimeType: 'application/json', buffer })
  await button(page, 'Fortsetzen').click()
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('world')
}

// Empty-start world with every research done and the delivery goal met, for the full build catalog.
function catalogWorld() {
  const world = new SessionWorld()
  world.researched = [...implemented]
  world.guide.enabled = false
  world.delivered = { ...goal }
  return Buffer.from(encode(world, { ...spawn }))
}

// Pauses the world (Esc opens the pause menu, which stops the clock), then hides the menu and diagnostics.
async function freeze(page: Page) {
  await page.keyboard.press('Escape')
  await expect(page.locator('#panel')).toBeVisible()
  await page.addStyleTag({ content: '#panel{display:none!important}#diag{display:none!important}' })
}

const scenes: Scene[] = [
  {
    name: 'spawn',
    rules: 'foundations',
    widths: [1920, 1280],
    fixture: 'Foundations-Neuspiel',
    camera: 'Spawn ' + JSON.stringify(spawn),
    open: async (page) => {
      await newGame(page)
    },
  },
  {
    name: 'hand-work',
    rules: 'foundations',
    widths: [1920],
    fixture: 'Foundations-Neuspiel',
    camera: 'Spielerpfad zum Felsen, Blick 99.1/126 auf 0.26 m',
    open: async (page) => {
      await newGame(page)
      const { walk, look } = playerControls(page)
      await page.mouse.wheel(0, -120)
      await walk(126, 120)
      await walk(104.7, 120)
      await walk(104.7, 126)
      await walk(102.55, 126)
      await look(99.1, 126, 0.26)
      await page.keyboard.down('e')
      await page.waitForTimeout(600)
    },
  },
  {
    name: 'iron-line',
    rules: 'classic',
    widths: [1920],
    fixture: 'v1-m7-running-factory.json',
    // 0.9.6-F: fixed pose 14 m east of the iron line (miner, belt, smelter, constructor at x 24 cells), looking west at it.
    camera: 'feste Pose x ' + ironLinePose.x + ', z ' + ironLinePose.z + ', yaw ' + ironLinePose.yaw + ', pitch ' + ironLinePose.pitch,
    open: async (page) => {
      await load(page, withPose(save('v1-m7-running-factory.json'), ironLinePose))
      await freeze(page)
    },
  },
  {
    name: 'power-grid',
    rules: 'classic',
    widths: [1920],
    fixture: 'v16-140-local-grid.json',
    camera: 'Spielstand-Pose ' + playerPose('v16-140-local-grid.json'),
    open: async (page) => {
      await load(page, save('v16-140-local-grid.json'))
      await freeze(page)
    },
  },
  {
    name: 'chemistry',
    rules: 'classic',
    widths: [1920],
    fixture: 'v7-060-chemistry-delivery.json',
    camera: 'Spielstand-Pose ' + playerPose('v7-060-chemistry-delivery.json'),
    open: async (page) => {
      await load(page, save('v7-060-chemistry-delivery.json'))
      await freeze(page)
    },
  },
  {
    name: 'train',
    rules: 'classic',
    widths: [1920],
    fixture: 'v11-100-rail-line.json',
    camera: 'Spielstand-Pose ' + playerPose('v11-100-rail-line.json'),
    open: async (page) => {
      await load(page, save('v11-100-rail-line.json'))
      await freeze(page)
    },
  },
  {
    name: 'settlement',
    rules: 'classic',
    widths: [1920],
    fixture: 'v17-160-settlement.json',
    camera: 'Spielstand-Pose ' + playerPose('v17-160-settlement.json'),
    open: async (page) => {
      await load(page, save('v17-160-settlement.json'))
      await freeze(page)
    },
  },
  {
    // Logistics keeps the factory running (D-49, D-51), so this shot is not frozen and may differ between runs.
    name: 'logistics-map',
    rules: 'classic',
    widths: [1920, 1280],
    fixture: 'v12-110-regional-supply.json',
    camera: 'Spielstand-Pose ' + playerPose('v12-110-regional-supply.json'),
    open: async (page) => {
      await load(page, save('v12-110-regional-supply.json'))
      await page.keyboard.press('m')
      await expect(page.locator('#panel')).toBeVisible()
    },
  },
  {
    name: 'build-catalog',
    rules: 'classic',
    widths: [1920, 1280],
    fixture: 'generiert: alle Forschungen, Ziel erfüllt',
    camera: 'Spawn ' + JSON.stringify(spawn),
    open: async (page) => {
      const buffer = catalogWorld()
      await load(page, buffer)
      await page.keyboard.press('b')
      await expect(page.locator('#panel')).toBeVisible()
    },
  },
]

for (const scene of scenes)
  for (const style of ['classic', 'concept'] as const)
    for (const width of scene.widths)
      test(`${scene.name} ${scene.rules} ${style} ${width}`, async ({ page }, testInfo: TestInfo) => {
        test.setTimeout(240000)
        await page.setViewportSize({ width, height: width === 1920 ? 1080 : 720 })
        // Diagnostics stay on so the hand-work walk can read the pose; they are hidden again before the shot.
        await page.addInitScript(
          ([s, p]) => localStorage.setItem('iron-frontier.settings', JSON.stringify({ modelStyle: s, diagnostics: true, ...p })),
          [style, profiled ? profileFor(width) : {}] as const,
        )
        await scene.open(page)
        await page.waitForTimeout(1500)
        await page.addStyleTag({ content: '#diag{display:none!important}' })
        const name = `${scene.name}-${scene.rules}-${style}-${width}.png`
        await page.screenshot({ path: testInfo.outputPath(name) })
        mkdirSync(dir, { recursive: true })
        copyFileSync(testInfo.outputPath(name), join(dir, name))
        rows.push(`| ${name} | ${scene.name} | ${scene.rules} | ${style} | ${width}×${width === 1920 ? 1080 : 720} | ${scene.fixture} | ${scene.camera} |`)
      })

test.afterAll(() => {
  mkdirSync(dir, { recursive: true })
  writeFileSync(
    join(dir, 'index.md'),
    [
      '# Baseline-Screenshots ' + hash + (dirty ? ' (uncommittete Änderungen)' : ''),
      '',
      'Nur lokal (.local, nicht in git). Regelmodus = Foundations oder Klassik, Stil = Modellstil (Klassisch oder Konzept).',
      '',
      '| Datei | Szene | Regeln | Stil | Größe | Spielstand | Kamera |',
      '|---|---|---|---|---|---|---|',
      ...rows,
      '',
    ].join('\n'),
  )
})
