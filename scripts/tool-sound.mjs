// node scripts/tool-sound.mjs <folder ...>: writes src/audio/tools.ts as werkzeugton.js into the given folders (welt/ of the planets in the design lab).
import { readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { transformSync } from 'esbuild'

const root = resolve(import.meta.dirname, '..'),
  { code } = transformSync(readFileSync(join(root, 'src/audio/tools.ts'), 'utf8'), { loader: 'ts', target: 'es2022', minifyWhitespace: false })
for (const folder of process.argv.slice(2)) writeFileSync(join(folder, 'werkzeugton.js'), '// Written by scripts/tool-sound.mjs of the game from src/audio/tools.ts. Change it there.\n' + code)
