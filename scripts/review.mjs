import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync } from 'node:fs'
import path from 'node:path'

// Visual review: generates the review saves with vitest, builds, then captures art/review/ (on demand only).
const base = path.resolve('test-results/review-saves')
mkdirSync(base, { recursive: true })
const saves = mkdtempSync(path.join(base, 'run-'))
const env = { ...process.env, IRON_FRONTIER_REVIEW_DIR: saves }
const steps = [
  'npx vitest run tests/integration/motor-line.test.ts tests/integration/review-scenes.test.ts',
  'npm run build',
  'npx playwright test -c review.config.ts',
]
for (const command of steps) {
  console.log('> ' + command)
  const result = spawnSync(command, { env, stdio: 'inherit', shell: true })
  if (result.status !== 0) {
    console.error('npm run review abgebrochen bei: ' + command + ' (Exit ' + (result.status ?? result.signal) + ')')
    process.exit(result.status || 1)
  }
}
console.log('Visuelle Prüfung fertig · Bilder und manifest.json in art/review/ · Spielstände in ' + saves)
