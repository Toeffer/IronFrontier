import { expect, it } from 'vitest'
import { stationCell } from '../../src/core/terrain-access'
import { goal, type Bag, type Kind } from '../../src/data/catalog'
import { SessionWorld } from '../../src/simulation/objectives'
import { newWorldDraft, readNewWorld } from '../../src/ui/new-world'

// D-100 (Z1): im Zivilisationsprofil zählen Waren erst, wenn sie bei Station oder Forschungsstation angekommen sind.
function world(civilization: boolean) {
  const read = readNewWorld(newWorldDraft())
  if ('error' in read) throw Error(read.error)
  const w = new SessionWorld(true, 'industrial', read.spec, civilization)
  w.work.stage = 3
  w.flags.gathered = w.flags.crafted = true
  return w
}
// Baut ohne Kosten an einer freien Zelle in der Nähe des Wunschorts.
function put(w: SessionWorld, kind: Kind, x: number, z: number, stock: Bag = {}) {
  for (let d = 0; d < 6; d++)
    for (const [dx, dz] of [[0, 0], [d, 0], [0, d], [-d, 0], [0, -d], [d, d], [-d, -d]]) {
      w.inventory = w.buildCost(kind, { x: x + dx, z: z + dz })
      if (w.place({ kind, x: x + dx, z: z + dz, rotation: 0, left: false }, { x: x + dx, z: z + dz, px: (x + dx) * 4 - 3, pz: (z + dz) * 4 - 3, range: 3 }) === 'ok') {
        const b = w.at(x + dx, z + dz)!
        b.input = { ...stock }
        w.inventory = {}
        return b
      }
    }
  throw Error('kein Platz für ' + kind)
}

it('Z1: die Station nimmt nur aus dem Inventar und aus Lagern bis 16 m', () => {
  const civ = world(true),
    old = world(false),
    station = stationCell(civ.spec)!
  for (const w of [civ, old]) put(w, 'storage', station.x + 12, station.z, { iron_plate: 60 })
  // Ein fernes Lager zählt im Zivilisationsprofil nicht.
  expect(civ.deliver('iron_plate', 60)).toBe(0)
  expect(old.deliver('iron_plate', 60)).toBe(60)
  // Ein Lager neben der Station und das Inventar zählen.
  put(civ, 'storage', station.x - 1, station.z - 1, { iron_plate: 40 })
  civ.inventory = { iron_plate: 20, iron_rod: 30, copper_wire: 60 }
  expect(civ.deliver('iron_plate', 60)).toBe(60)
  expect(civ.inventory.iron_plate ?? 0).toBe(0)
  expect(civ.deliver('iron_rod', 30)).toBe(30)
  expect(civ.deliver('copper_wire', 60)).toBe(60)
  expect(civ.won).toBe(true)
  expect(Object.keys(goal).length).toBe(3)
})

it('Z1: Forschung nimmt nur, was an der Forschungsstation liegt', () => {
  const w = world(true)
  Object.assign(w.delivered, goal)
  const lab = put(w, 'research_lab', 40, 40),
    far = put(w, 'storage', 70, 70, { iron_plate: 10, iron_rod: 10 })
  expect(w.researchShortage('civil_works', lab.id)).toEqual({ iron_plate: 10, iron_rod: 10 })
  expect(w.startResearch('civil_works', lab.id)).toBe('materials')
  const near = put(w, 'storage', 41, 43, { iron_plate: 6 })
  w.inventory = { iron_plate: 4, iron_rod: 10 }
  expect(w.researchShortage('civil_works', lab.id)).toEqual({})
  expect(w.startResearch('civil_works', lab.id)).toBe('ok')
  expect(near.input.iron_plate ?? 0).toBe(0)
  expect(far.input).toEqual({ iron_plate: 10, iron_rod: 10 })
  expect((w.inventory.iron_plate ?? 0) + (w.inventory.iron_rod ?? 0)).toBe(0)
})

it('Z1: Schnellreise trägt im Zivilisationsprofil nur Handgepäck', () => {
  const civ = world(true),
    old = world(false)
  for (const w of [civ, old]) w.inventory = { iron_plate: 51 }
  expect(civ.travelBlocked()).toContain('50')
  expect(old.travelBlocked()).toBeNull()
  civ.inventory = { iron_plate: 30, copper_wire: 20 }
  expect(civ.travelBlocked()).toBeNull()
})

it('Z4: Einlagern in ein Lager mit Ausgabe nimmt im Zivilisationsprofil nur die Ausgabeware', () => {
  for (const civilization of [true, false]) {
    const w = world(civilization)
    const store = put(w, 'storage', 70, 70)
    w.researched.push('logistics_1')
    expect(w.setOutlet(store, 'iron_plate')).toBe('ok')
    w.inventory = { iron_plate: 40, copper_wire: 10 }
    expect(w.stow(store)).toBe('ok')
    // Industrie und Klassik: wie bisher das ganze Inventar.
    expect([w.inventory.iron_plate ?? 0, w.inventory.copper_wire ?? 0]).toEqual([0, civilization ? 10 : 0])
    expect(store.input.iron_plate).toBe(40)
  }
})
