// Puts what the picture of a round planet needs into public/planet/<id>/ (about 120 MB, not in git).
//   node scripts/planet-picture.mjs [folder of a finished package, otherwise .local/planeten/2]
// The package comes from scripts/planets.mjs; the ground itself (public/planet/2.bin.gz) is in git.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const from = path.resolve(process.argv[2] ?? '.local/planeten/2'),
  to = path.resolve('public/planet/2')
if (!existsSync(path.join(from, 'paket.json'))) throw Error(`${from} fehlt. Zuerst node scripts/planets.mjs 2 ausführen.`)
const planet = JSON.parse(readFileSync(path.join(from, 'planet2/planet.json'), 'utf8')),
  kinds = Object.keys(planet.items),
  animals = [...new Set(planet.herden.map((h) => h.kind))].flatMap((k) => [k + '.glb', k + '_b.glb', k + '.json', k + '_b.json'])
for (const folder of ['modelle', 'quellen']) mkdirSync(path.join(to, folder), { recursive: true })
writeFileSync(path.join(to, 'planet.json'), JSON.stringify(planet))
const take = (name, as = path.basename(name)) => cpSync(path.join(from, name), path.join(to, as))
for (const name of ['gegenstaende.bin', ...[0, 1, 2, 3, 4, 5].map((i) => `boden_${i}.bin`)]) take('planet2/' + name)
for (const name of ['wolke.bin', 'fern_farbe.jpg', 'fern_relief.jpg', 'fern_wasser.jpg']) take('planet/' + name)
for (const name of readdirSync(path.join(from, 'quellen'))) take('quellen/' + name, 'quellen/' + name)
for (const name of readdirSync(path.join(from, 'modelle')))
  if (animals.includes(name) || (name.endsWith('.glb') && kinds.includes(name.replace(/(_schnee)?(_[12])?\.glb$/, '')))) take('modelle/' + name, 'modelle/' + name)
console.log(`Planetenbild: ${to}`)
