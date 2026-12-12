import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'
import type { Kind, Tech } from '../../src/data/catalog'
import { decode } from '../../src/persistence/schema'
import type { SessionWorld } from '../../src/simulation/objectives'
import type { Building } from '../../src/simulation/world'

const v4 = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../fixtures/saves/v4-030-phase-a.json'), 'utf8')
const v12 = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../fixtures/saves/v12-110-regional-supply.json'), 'utf8')
const chain = JSON.parse(v12).researched as Tech[]
const aim = (x: number, z: number) => ({ x, z, range: 5, px: x * 4 - 2, pz: z * 4 - 2 })

function world() {
  const w = decode(v4).world
  w.researched = [...chain, 'advanced_alloys', 'grid_storage', 'nuclear_fuel', 'fission']
  w.inventory = { iron_plate: 400, iron_rod: 400, copper_wire: 400, concrete: 100, steel_beam: 200, steel_plate: 200, frame: 200, cable: 300, electric_motor: 50, controller: 50, battery: 100, coal: 20 }
  return w
}
// The first free cell of the 9 × 9 window around (x, z) that holds the machine.
function place(w: SessionWorld, kind: Kind, x: number, z: number): Building {
  for (let dz = -4; dz <= 4; dz++)
    for (let dx = -4; dx <= 4; dx++)
      if (w.place({ kind, x: x + dx, z: z + dz, rotation: 0, left: false }, aim(x + dx, z + dz)) === 'ok')
        return w.at(x + dx, z + dz)!
  throw new Error(kind + ' has no free cell near ' + x + ', ' + z)
}
// Two alloy foundries (30 MW each) and a research lab (4 MW) on one pole with a single fuelled generator (40 MW).
it('Verbraucher der abgeworfenen Klasse meldet Abgeworfen mit ihrer Priorität, die anderen laufen weiter', () => {
  const w = world()
  const pole = place(w, 'power_pole', 50, 45)
  const g = place(w, 'coal_generator', 50, 45)
  const high = place(w, 'alloy_foundry', 50, 45)
  const mid = place(w, 'research_lab', 50, 45)
  const low = place(w, 'alloy_foundry', 50, 45)
  for (const b of [g, high, mid, low]) expect(w.connect(b.id, pole.id, 5)).toBe('ok')
  expect(w.setGridPriority(high, 1)).toBe('ok')
  expect(w.setGridPriority(mid, 5)).toBe('ok')
  expect(w.setGridPriority(low, 9)).toBe('ok')
  g.input.coal = 30
  w.step()
  expect(w.status(low)).toBe('Abgeworfen (Priorität 9)')
  expect(w.powered(high)).toBe(true)
  expect(w.powered(mid)).toBe(true)
  expect(w.grid(g)).toMatchObject({ capacity: 40, served: 34, shed: 30, servedClass: 5 })
})

it('Priorität 5 löscht das Feld, nur Verbraucher am Netz nehmen eine Priorität an', () => {
  const w = world()
  const pole = place(w, 'power_pole', 50, 45)
  const lab = place(w, 'research_lab', 52, 45)
  const radio = place(w, 'research_lab', 56, 45)
  expect(w.connect(lab.id, pole.id, 5)).toBe('ok')
  expect(w.setGridPriority(lab, 2)).toBe('ok')
  expect(lab.gridPriority).toBe(2)
  expect(w.setGridPriority(lab, 5)).toBe('ok')
  expect(lab.gridPriority).toBeUndefined()
  expect(w.setGridPriority(radio, 1)).toBe('missing')
  expect(w.setGridPriority(pole, 1)).toBe('missing')
  expect(radio.gridPriority).toBeUndefined()
})
