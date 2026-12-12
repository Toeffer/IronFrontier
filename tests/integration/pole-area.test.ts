import { createHash } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'
import { spawn } from '../../src/core/terrain'
import type { Kind } from '../../src/data/catalog'
import { implemented } from '../../src/data/tech'
import { decode, encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'
import type { Building } from '../../src/simulation/world'

const aim = (x: number, z: number) => ({ x, z, range: 5, px: x * 4 - 2, pz: z * 4 - 2 })

// An empty world with every implemented tech, so only the placed buildings take part in the networks.
function world() {
  const w = new SessionWorld()
  w.researched = [...implemented]
  w.guide.enabled = false
  w.inventory = { iron_plate: 2000, iron_rod: 2000, copper_wire: 2000, concrete: 1000, steel_beam: 1000, steel_plate: 1000, frame: 1000, cable: 1000, electric_motor: 500, controller: 500, battery: 500, steel_ingot: 1000 }
  return w
}
function place(w: SessionWorld, kind: Kind, x: number, z: number): Building {
  expect(w.place({ kind, x, z, rotation: 0, left: false }, aim(x, z))).toBe('ok')
  return w.at(x, z)!
}
// Places a machine on the first free cell of the 5 × 5 area of a pole, row by row from the north-west corner.
function inArea(w: SessionWorld, pole: Building, kind: Kind): Building {
  for (let dz = -2; dz <= 2; dz++)
    for (let dx = -2; dx <= 2; dx++) {
      const x = pole.x + dx,
        z = pole.z + dz
      if (w.place({ kind, x, z, rotation: 0, left: false }, aim(x, z)) === 'ok') return w.at(x, z)!
    }
  throw new Error(kind + ' has no free cell in the area of ' + pole.id)
}
// Coal generator (40 MW) on a given cell, holding coal so that it burns.
function coal(w: SessionWorld, x: number, z: number): Building {
  const g = place(w, 'coal_generator', x, z)
  g.input.coal = 30
  return g
}

// A smelter on the edge cell (52, 47) of the pole at (50, 45) joins it with no line; (53, 45) lies outside.
it('Ein Verbraucher in der 5 × 5-Fläche tritt ohne Leitung bei, auch auf dem Randfeld; eine Zelle außerhalb nicht', () => {
  const w = world()
  const pole = place(w, 'power_pole', 50, 45)
  const gen = coal(w, 49, 44)
  const edge = place(w, 'smelter', 52, 47)
  const corner = place(w, 'smelter', 48, 43)
  const outside = place(w, 'smelter', 53, 45)
  w.power()
  expect(w.network.get(gen.id)).toBe(pole.id)
  expect(w.network.get(edge.id)).toBe(pole.id)
  expect(w.network.get(corner.id)).toBe(pole.id)
  expect(w.network.get(outside.id)).toBeUndefined()
  expect(w.areaPole.get(edge.id)).toBe(pole.id)
  expect(w.powered(edge)).toBe(true)
  expect(w.powered(outside)).toBe(false)
  expect(w.grid(pole)!.generators).toEqual([gen])
  expect(w.status(pole)).toBe('Strommast')
})

// A storage bank is usable and joins the area; demolishing the pole leaves it without a network (no stale area entry).
it('Eine Speicherbank tritt der Fläche bei und verliert sie mit dem Abriss des Masts', () => {
  const w = world()
  const pole = place(w, 'power_pole', 50, 45)
  const bank = inArea(w, pole, 'storage_bank')
  w.power()
  expect(w.areaPole.get(bank.id)).toBe(pole.id)
  expect(w.network.get(bank.id)).toBe(pole.id)
  w.inventory = {} // room for the pole's refund
  expect(w.demolish(pole.id, 0)).toBe('ok')
  w.power()
  expect(w.areaPole.has(bank.id)).toBe(false)
  expect(w.network.has(bank.id)).toBe(false)
})

// Pole A (50, 45) has the smaller id, pole B (54, 45) is linked to nothing. A smelter at (52, 45) lies in both areas.
it('Ein Verbraucher in zwei Flächen tritt dem Mast mit der kleineren Id bei', () => {
  const w = world()
  const a = place(w, 'power_pole', 50, 45)
  const b = place(w, 'power_pole', 54, 45)
  const smelter = place(w, 'smelter', 52, 45)
  w.power()
  expect(a.id).toBeLessThan(b.id)
  expect(w.network.get(smelter.id)).toBe(a.id)
  expect(w.areaPole.get(smelter.id)).toBe(a.id)
})

// The smelter at (52, 45) is in both areas and belongs to pole A only, so the two pole networks stay apart.
// The smelter at (55, 45) lies in B's area alone and is B's own network member.
it('Flächenmitglieder verbinden keine Mastnetze', () => {
  const w = world()
  const a = place(w, 'power_pole', 50, 45)
  const b = place(w, 'power_pole', 54, 45)
  const shared = place(w, 'smelter', 52, 45)
  const own = place(w, 'smelter', 55, 45)
  w.power()
  expect(w.network.get(shared.id)).toBe(a.id)
  expect(w.network.get(own.id)).toBe(b.id)
  expect(w.network.get(a.id)).toBe(a.id)
  expect(w.network.get(b.id)).toBe(b.id)
  expect(w.network.get(a.id)).not.toBe(w.network.get(b.id))
  expect(w.gridConsumers.get(a.id)!.map((m) => m.id)).toEqual([shared.id])
  expect(w.gridConsumers.get(b.id)!.map((m) => m.id)).toEqual([own.id])
})

// A line from a pole to a consumer in its own area is allowed and keeps the line's network (rule 2 and rule 4).
// The pole at (50, 45) lies on the same network as the smelter at (52, 45) through its line.
it('Eigene Leitung schlägt die Fläche: der Verbraucher gehört zum Netz seiner Leitung', () => {
  const w = world()
  const a = place(w, 'power_pole', 50, 45)
  const c = place(w, 'power_pole', 54, 45)
  const smelter = place(w, 'smelter', 52, 45)
  expect(w.connect(smelter.id, c.id, 5)).toBe('ok')
  w.power()
  expect(w.network.get(smelter.id)).toBe(c.id)
  expect(w.areaPole.has(smelter.id)).toBe(false)
  expect(w.network.has(a.id)).toBe(false)
})

// The area beats radius supply: a smelter in the area of a pole and in the range of a radius generator joins the pole.
// A second smelter outside the area still joins the generator.
it('Fläche schlägt Radius-Versorgung; außerhalb jeder Fläche bleibt die Radius-Versorgung', () => {
  const w = world()
  const pole = place(w, 'power_pole', 50, 45)
  const gen = place(w, 'generator', 50, 52)
  const inside = place(w, 'smelter', 52, 45)
  const outside = place(w, 'smelter', 56, 45)
  w.power()
  expect(w.network.get(inside.id)).toBe(pole.id)
  expect(w.network.get(outside.id)).toBe(gen.id)
})

// The coal generator's area powers the network: a pole with no line, one generator and one consumer in its area.
it('Ein Kohlegenerator in der Fläche versorgt den Verbraucher, auch ohne Leitung', () => {
  const w = world()
  const pole = place(w, 'power_pole', 50, 45)
  const gen = coal(w, 49, 44)
  const smelter = inArea(w, pole, 'smelter')
  for (let i = 0; i < 5; i++) w.step()
  expect(w.status(gen)).toBe('Liefert Strom')
  expect(w.powered(smelter)).toBe(true)
})

// Eleven smelters on 40 MW in the area: the newest is shed, as with wired networks (D-57 prefix shedding).
it('Lastabwurf gilt im Flächennetz: der neueste Verbraucher wird zuerst abgeworfen', () => {
  const w = world()
  const pole = place(w, 'power_pole', 50, 45)
  coal(w, 49, 44)
  const smelters = Array.from({ length: 11 }, () => inArea(w, pole, 'smelter'))
  w.power()
  expect(w.grid(pole)!.load).toBe(44)
  expect(w.grid(pole)!.shed).toBe(4)
  expect(w.powered(smelters[9])).toBe(true)
  expect(w.powered(smelters[10])).toBe(false)
  expect(w.status(smelters[10])).toBe('Abgeworfen (Priorität 5)')
})

// The dry run that the UI reads does not change the save: area membership is derived and no field is added.
it('Speichern und Laden: Flächenstand läuft 600 Ticks gleich und ohne neues Speicherfeld', { timeout: 20000 }, () => {
  const w = world()
  const pole = place(w, 'power_pole', 50, 45)
  const other = place(w, 'power_pole', 54, 45)
  expect(w.connect(pole.id, other.id, 5)).toBe('ok')
  coal(w, 49, 44)
  for (let i = 0; i < 8; i++) inArea(w, pole, 'smelter')
  for (let i = 0; i < 5; i++) inArea(w, other, 'smelter')
  // Stock is only needed for placing; the save keeps the inventory within its limit.
  w.inventory = {}
  for (let i = 0; i < 300; i++) w.step()
  const text = encode(w, spawn)
  expect(JSON.parse(text)).not.toHaveProperty('areaPole')
  const { world: back, pose } = decode(text)
  expect(back.areaPole).toEqual(w.areaPole)
  for (let i = 0; i < 600; i++) {
    w.step()
    back.step()
    expect(JSON.parse(encode(back, pose))).toEqual(JSON.parse(encode(w, pose)))
  }
})

// Run with IRON_FRONTIER_POLE_FIXTURE=1; the file is then kept unchanged.
// Two poles with areas and one line between them; the coal generator and all consumers lie in the areas.
it.skipIf(!process.env.IRON_FRONTIER_POLE_FIXTURE)('erzeugt tests/fixtures/saves/v16-150-pole-area.json', () => {
  const w = world()
  const a = place(w, 'power_pole', 50, 45)
  const b = place(w, 'power_pole', 54, 45)
  expect(w.connect(a.id, b.id, 5)).toBe('ok')
  coal(w, 49, 44)
  for (let i = 0; i < 6; i++) inArea(w, a, 'smelter')
  for (let i = 0; i < 5; i++) inArea(w, b, 'smelter')
  for (let i = 0; i < 300; i++) w.step()
  // The save keeps inventory within 500 items; the stock was only needed for placing.
  w.inventory = {}
  const text = encode(w, spawn) + '\n'
  writeFileSync(join(dirname(fileURLToPath(import.meta.url)), '../fixtures/saves/v16-150-pole-area.json'), text)
  console.log('POLE_FIXTURE buildings=' + w.sorted().length + ' sha256=' + createHash('sha256').update(text).digest('hex'))
})

