// Packs the ground of a planet of the design lab for the factory grid (K2, D-114): public/planet/<id>.bin.gz
//   node scripts/planet-ground.mjs [id] [folder of the lab]
// A new state of the lab needs a new version: saves name the version they were begun on.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { gzipSync } from 'node:zlib'
import path from 'node:path'
import { createServer } from 'vite'

const VERSION = 1
const CELL = 4
const [id = '2', lab = '../IronFrontier_Godot_Lab'] = process.argv.slice(2)
const folder = path.resolve(lab, 'designpilot/leben', id === '1' ? 'planet' : 'planet' + id)
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } })
const { atlasSpot, directionOf, scaleAt, spotOf, atlasPlace, tileSide } = await vite.ssrLoadModule('/src/core/sphere.ts')
const { packGround, NO_WATER } = await vite.ssrLoadModule('/src/core/planet-ground.ts')

const p = JSON.parse(await readFile(path.join(folder, 'planet.json'), 'utf8')),
  { R, N, M } = p,
  read = (name, Type) => Promise.all([0, 1, 2, 3, 4, 5].map(async (i) => {
    const b = await readFile(path.join(folder, `${name}_${i}.bin`))
    return new Type(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength))
  })),
  [h, soil] = await Promise.all([read('hoehe', Uint16Array), read('boden', Uint8Array)])
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
// The lab's own face and sample of a direction (welt/kugel.js, chart and raw); here linear between the samples of 1 m.
function sample(d) {
  const [x, y, z] = d.map(Math.abs),
    f = x >= y && x >= z ? (d[0] > 0 ? 0 : 1) : y >= z ? (d[1] > 0 ? 2 : 3) : d[2] > 0 ? 4 : 5,
    [a, b, c] = p.faces[f],
    w = 1 / dot(d, c),
    k = (N - 1) / (Math.PI / 2)
  return { f, x: (Math.atan(dot(d, a) * w) + Math.PI / 4) * k, y: (Math.atan(dot(d, b) * w) + Math.PI / 4) * k }
}
function height(d) {
  const { f, x, y } = sample(d),
    i = Math.min(N - 2, Math.max(0, Math.floor(x))),
    j = Math.min(N - 2, Math.max(0, Math.floor(y))),
    u = x - i,
    v = y - j,
    o = j * N + i,
    q = h[f]
  return ((q[o] * (1 - u) + q[o + 1] * u) * (1 - v) + (q[o + N] * (1 - u) + q[o + N + 1] * u) * v) * p.hstep + p.hmin
}

const side = tileSide(R, CELL),
  meters = side * CELL,
  width = 3 * side,
  depth = 2 * side,
  at = (x, z) => {
    // The last row and column belong to the tile before them.
    const s = atlasSpot(meters, Math.min(x, 3 * meters - 1e-6), Math.min(z, 2 * meters - 1e-6))
    return { d: directionOf(R, s.face, s.x, s.z), k: scaleAt(R, s.x, s.z) }
  },
  // Chart heights in centimetres: a height grows like the cell below it.
  cm = (true_, k) => Math.round((true_ / k) * 100)
const heights = new Int16Array((width + 1) * (depth + 1)),
  water = new Int16Array(width * depth).fill(NO_WATER),
  biome = new Uint8Array(width * depth),
  ground = new Uint8Array(width * depth)
for (let z = 0; z <= depth; z++)
  for (let x = 0; x <= width; x++) {
    const { d, k } = at(x * CELL, z * CELL)
    heights[z * (width + 1) + x] = cm(height(d), k)
  }
const lakes = Object.values(p.seen)
for (let z = 0; z < depth; z++)
  for (let x = 0; x < width; x++) {
    const { d, k } = at((x + 0.5) * CELL, (z + 0.5) * CELL),
      s = sample(d),
      o = (Math.round(s.y / 2) * M + Math.round(s.x / 2)) * 4,
      b = soil[s.f],
      i = z * width + x,
      here = height(d)
    biome[i] = b[o + 2]
    // The stronger one of the two layers.
    ground[i] = b[o + 1] > 127 ? b[o] & 15 : b[o] >> 4
    if (here < 0) water[i] = 0
    for (const lake of lakes) if (here < lake.level && Math.acos(Math.min(1, dot(d, lake.d))) * R < lake.r * 1.6) water[i] = cm(lake.level, k)
  }
// A stream is narrower than two cells: every cell its middle line runs through carries water.
for (const { p: line, level } of Object.values(p.fluss))
  for (let i = 1; i < line.length; i++)
    for (let t = 0; t < 1; t += 0.05) {
      const d = line[i].map((c, a) => line[i - 1][a] + (c - line[i - 1][a]) * t),
        spot = spotOf(R, d),
        q = atlasPlace(meters, spot),
        cell = Math.floor(q.z / CELL) * width + Math.floor(q.x / CELL),
        l = level[i - 1] + (level[i] - level[i - 1]) * t
      if (water[cell] === NO_WATER) water[cell] = cm(l, scaleAt(R, spot.x, spot.z))
    }
const start = atlasPlace(meters, spotOf(R, p.fabrik)),
  head = {
    version: VERSION, planet: +id, radius: R, side, biomes: p.biome, grounds: p.ground,
    spawn: { x: Math.floor(start.x / CELL), z: Math.floor(start.z / CELL) },
    lab: execFileSync('git', ['-C', lab, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim(),
  }
const file = gzipSync(packGround({ ...head, heights, water, biome, ground }), { level: 9 })
await mkdir('public/planet', { recursive: true })
await writeFile(`public/planet/${id}.bin.gz`, file)
console.log(`Planet ${id}: ${width} x ${depth} Zellen, Start ${head.spawn.x},${head.spawn.z}, ${(file.length / 1e6).toFixed(1)} MB`)
await vite.close()
