import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const check = process.argv.slice(2)

if (check.length > 1 || (check.length === 1 && check[0] !== '--check')) {
  console.error('Verwendung: npm run balance [-- --check]')
  process.exitCode = 2
} else {
  let server
  try {
    server = await createServer({
      configFile: false,
      root,
      appType: 'custom',
      optimizeDeps: { noDiscovery: true },
      server: { middlewareMode: true, watch: null, hmr: false },
    })
    const module = await server.ssrLoadModule('/src/simulation/material-balance.ts')
    if (typeof module.materialBalanceMarkdown !== 'function') {
      throw new TypeError('materialBalanceMarkdown muss eine Funktion sein')
    }
    for (const [profile, file] of [['legacy', 'MATERIALBILANZ.md'], ['industrial', 'MATERIALBILANZ_INDUSTRIE.md']]) {
      const outputPath = path.join(root, 'docs', file)
      const generated = module.materialBalanceMarkdown(profile)
      if (check[0] === '--check') {
        const existing = await readFile(outputPath, 'utf8')
        if (existing.replaceAll('\r\n', '\n') !== generated.replaceAll('\r\n', '\n')) {
          console.error(`Materialbilanz ist nicht aktuell: docs/${file}`)
          process.exitCode = 1
        } else console.log(`Materialbilanz ist aktuell: docs/${file}`)
      } else {
        await writeFile(outputPath, generated, 'utf8')
        console.log(`Materialbilanz geschrieben: docs/${file}`)
      }
    }
  } catch (error) {
    console.error('Materialbilanz konnte nicht verarbeitet werden:', error)
    process.exitCode = 1
  } finally {
    await server?.close()
  }
}
