import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'
import { ore, spawn, WIDTH } from '../../src/core/terrain'
import type { Kind } from '../../src/data/catalog'
import { decode, encode } from '../../src/persistence/schema'
import type { SessionWorld } from '../../src/simulation/objectives'
import type { Building } from '../../src/simulation/world'

// 0.9.8-D (D-73): the acceptance hall. Built with the normal rules (cost, belt drive, power) on the schema-24
// Foundations fixture: miner and belt on the ground, a lift up to a smelter on a deck, a storey-1 belt, a lift
// down and a storage on the ground. Its own biomass generator and pole power the miner and the smelter.
const raw = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../fixtures/saves/v24-097-foundations-iron.json'), 'utf8')

function hall(x: number, z: number) {
  const w = decode(raw).world
  w.inventory = { iron_plate: 120, iron_rod: 60, copper_wire: 60, biomass: 40 }
  const put = (kind: Kind, dx: number, dz: number, storey = 0, left = false): Building | null => {
    const cx = x + dx,
      cz = z + dz
    if (w.place({ kind, x: cx, z: cz, rotation: 0, left, storey }, { x: cx, z: cz, range: 3, px: cx * 4 - 6, pz: cz * 4 + 2 }) !== 'ok') return null
    return kind === 'deck' ? w.floors.get(cz * WIDTH + cx)! : w.at(cx, cz, storey)!
  }
  const parts = [
    put('miner', 0, 0),
    put('belt', 0, 1),
    put('lift', 0, 2),
    put('deck', 0, 3),
    put('deck', 0, 4),
    put('smelter', 0, 3, 1),
    put('belt', 0, 4, 1),
    put('lift', 0, 5, 0, true),
    put('belt', 0, 6),
    put('storage', 0, 7),
    put('generator', 2, 1),
    put('power_pole', 2, 3),
  ]
  if (parts.some((b) => !b)) return null
  const [miner, , , , , smelter, , , , storage, generator, pole] = parts as Building[]
  return { w, miner, smelter, storage, generator, pole }
}

function build() {
  for (let z = 7; z <= 49; z++)
    for (let x = 7; x <= 54; x++) if (ore(x, z) === 'iron_ore') {
      const h = hall(x, z)
      if (h) return h
    }
  throw new Error('kein Platz für die Halle')
}

function run(w: SessionWorld, n: number) {
  for (let i = 0; i < n; i++) w.step()
}

it('zweigeschossige Eisenhalle: Erz hinauf, Barren hinunter (D-73)', () => {
  const { w, miner, smelter, storage, generator, pole } = build()
  expect(smelter.storey).toBe(1)
  expect(w.at(smelter.x, smelter.z)).toBeUndefined()
  for (const b of [generator, miner, smelter]) expect(w.connect(pole.id, b.id, 3)).toBe('ok')
  expect(w.setRecipe(smelter, 'smelt_iron')).toBe('ok')
  expect(w.refuel(generator)).toBe('ok')
  run(w, 1200)
  expect(storage.input.iron_ingot ?? 0).toBeGreaterThan(5)
  // 0.9.8-D: writes the schema-25 fixture v25-098-iron-hall.json.
  if (process.env.IRON_FRONTIER_HALL_FIXTURE) writeFileSync(process.env.IRON_FRONTIER_HALL_FIXTURE, encode(w, spawn))
  const copy = decode(encode(w, spawn)).world
  run(w, 300)
  run(copy, 300)
  expect(JSON.parse(encode(copy, spawn))).toEqual(JSON.parse(encode(w, spawn)))
})
