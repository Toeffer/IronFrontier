import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'
import { spawn } from '../../src/core/terrain'
import { add, catalog, type Kind, type Tech } from '../../src/data/catalog'
import { techs } from '../../src/data/tech'
import { decode, encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'
import { statistics } from '../../src/simulation/statistics'
import type { Building } from '../../src/simulation/world'

const saves = join(dirname(fileURLToPath(import.meta.url)), '../fixtures/saves')
const aim = (x: number, z: number) => ({ x, z, range: 5, px: x * 4 - 2, pz: z * 4 - 2 })
function run(w: SessionWorld, ticks: number) {
  for (let i = 0; i < ticks; i++) w.step()
}
// Every prerequisite of a tech, in an order the save loader accepts.
function research(tech: Tech, done: Tech[] = []) {
  for (const r of techs[tech].requires) research(r, done)
  if (!done.includes(tech)) done.push(tech)
  return done
}
function put(w: SessionWorld, kind: Kind, x: number, z: number): Building {
  add(w.inventory, catalog[kind].cost)
  expect(w.place({ kind, x, z, rotation: 0, left: false }, aim(x, z)), `${kind} ${x},${z}`).toBe('ok')
  return w.at(x, z)!
}
// The V2 fixture is won and has no research yet; its lab stands in an empty corner, as in the research tests.
function labWorld() {
  const w = decode(readFileSync(join(saves, 'v2-020-follow-up.json'), 'utf8')).world
  w.researched = [...new Set([...research('regional_mapping'), ...research('fluid_handling')])].filter((t) => t !== 'regional_mapping')
  w.inventory = { computer: 20, freight_container: 10, construction_kit: 20, iron_plate: 200, iron_rod: 200, copper_wire: 200, concrete: 200 }
  put(w, 'generator', 50, 45)
  put(w, 'research_lab', 51, 45)
  return w
}

it('eine neue Welt verweigert Bauten in der Nordregion, bevor Regionale Kartierung erforscht ist', () => {
  const w = new SessionWorld()
  expect(w.regionsUnlocked).toEqual(['home', 'east'])
  expect(w.check({ kind: 'miner', x: 41, z: 74, rotation: 0, left: false }, aim(41, 74))).toBe('regionLocked')
  // A footprint that reaches over the line on the pass is refused too, not only its anchor cell.
  w.researched.push('steelmaking')
  expect(w.check({ kind: 'steelworks', x: 28, z: 63, rotation: 0, left: false }, aim(28, 63))).toBe('regionLocked')
  expect(w.check({ kind: 'steelworks', x: 28, z: 62, rotation: 0, left: false }, aim(28, 62))).not.toBe('regionLocked')
})

it('Regionale Kartierung schaltet den Norden frei, danach laufen Miner und Pumpe dort', () => {
  const w = labWorld()
  expect(w.startResearch('regional_mapping')).toBe('ok')
  run(w, 1799)
  expect(w.regionsUnlocked).toEqual(['home', 'east'])
  run(w, 1)
  expect(w.researched).toContain('regional_mapping')
  expect(w.regionsUnlocked).toEqual(['home', 'east', 'north'])
  put(w, 'generator', 42, 74)
  put(w, 'miner', 41, 74)
  put(w, 'water_pump', 22, 77)
  put(w, 'tank', 22, 78)
  put(w, 'generator', 23, 77)
  run(w, 1200)
  const north = statistics(w, 3000, { region: 'north' })
  expect(north.items.find((r) => r.item === 'iron_ore')!.produced).toBeGreaterThan(0)
  expect(north.fluids.find((f) => f.fluid === 'water')!.produced).toBeGreaterThan(0)
})

it('ein Spielstand der Version 18 lädt mit gesperrter Nordregion', () => {
  const w = decode(readFileSync(join(saves, 'v18-180-settlement-goal.json'), 'utf8')).world
  expect(w.regionsUnlocked).toEqual(['home', 'east'])
})

it('die Freischaltung folgt der Forschung und wird nicht gespeichert', () => {
  const w = new SessionWorld()
  w.researched = research('regional_mapping')
  const saved = encode(w, spawn)
  expect(JSON.parse(saved)).not.toHaveProperty('regionsUnlocked')
  expect(decode(saved).world.regionsUnlocked).toEqual(['home', 'east', 'north'])
  expect(JSON.parse(encode(decode(saved).world, spawn))).not.toHaveProperty('regionsUnlocked')
})

it('ein Schema-19-Feld mit offenem Norden ohne Regionale Kartierung wird abgelehnt', () => {
  const saved = JSON.parse(encode(new SessionWorld(), spawn))
  expect(() => decode(JSON.stringify({ ...saved, regionsUnlocked: ['home', 'east', 'north'] }))).toThrow('Regionen')
})
