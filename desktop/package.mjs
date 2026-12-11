// Portable Windows folder, no installer. Run from desktop/ after `npm run build` in the root.
// shortcut: default Electron icon; add an .ico as `icon` once there is a branded one
import { packager } from '@electron/packager'
import { cp, readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'

const dist = path.resolve('../dist')
if (!existsSync(path.join(dist, 'index.html'))) {
  console.error('dist/index.html fehlt. Bitte zuerst "npm run build" im Hauptordner ausführen.')
  process.exit(1)
}
const { version } = JSON.parse(await readFile(path.resolve('../package.json'), 'utf8'))

const [outDir] = await packager({
  dir: '.',
  name: 'IronFrontier',
  executableName: 'IronFrontier',
  platform: 'win32',
  arch: 'x64',
  out: process.env.IRON_FRONTIER_PACKAGE_OUT ?? 'out',
  overwrite: true,
  prune: true,
  asar: false,
  appVersion: version,
  ignore: [/^\/out($|\/)/, /^\/start\.cmd$/, /^\/package\.mjs$/, /^\/README\.md$/],
  afterCopy: [({ buildPath }) => cp(dist, path.join(buildPath, 'game'), { recursive: true })],
})
console.log('Portable Ordner: ' + outDir)
