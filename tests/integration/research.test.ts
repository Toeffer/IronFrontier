import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'
import { spawn } from '../../src/core/terrain'
import { followUps } from '../../src/data/follow-up'
import type { Kind, Tech } from '../../src/data/catalog'
import { techs } from '../../src/data/tech'
import { decode, encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'

const v2 = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../fixtures/saves/v2-020-follow-up.json'), 'utf8')

function fixture() {
  return decode(v2).world
}
function place(w: SessionWorld, kind: Kind, x: number, z: number) {
  const command = { kind, x, z, rotation: 0, left: false }
  const aim = { x, z, range: 5, px: x * 4 + 7, pz: z * 4 + 2 }
  expect(w.place(command, aim)).toBe('ok')
  return w.at(x, z)!
}
function run(w: SessionWorld, ticks: number) {
  for (let i = 0; i < ticks; i++) w.step()
}
// Stays under the 500-item inventory cap that setRecipe, demolish and decode enforce.
function stock(w: SessionWorld) {
  w.inventory = { iron_plate: 120, iron_rod: 90, copper_wire: 60, iron_ore: 30, concrete: 10 }
}
function emptyStorage(w: SessionWorld) {
  for (const b of w.sorted()) if (b.kind === 'storage') b.input = {}
}
// Fixture world with a stocked inventory, a generator and a research lab in an empty corner.
function labWorld() {
  const w = fixture()
  stock(w)
  place(w, 'generator', 50, 45)
  place(w, 'research_lab', 51, 45)
  return w
}
function researchTo(w: SessionWorld, tech: Tech) {
  expect(w.startResearch(tech)).toBe('ok')
  run(w, techs[tech].ticks)
  expect(w.researched).toContain(tech)
}

it('Forschungsstation ist erst in der gewonnenen Welt baubar', () => {
  expect(new SessionWorld().canBuild('research_lab')).toBe(false)
  const w = fixture()
  expect(w.won).toBe(true)
  expect(w.canBuild('research_lab')).toBe(true)
})

it('startResearch meldet jeden Fehler und bucht dabei nichts', () => {
  const w = fixture()
  stock(w)
  emptyStorage(w)
  expect(w.startResearch('power_grid')).toBe('prerequisite')
  expect(w.startResearch('coal_processing')).toBe('prerequisite')
  expect(w.startResearch('surveying')).toBe('lab')
  place(w, 'generator', 50, 45)
  place(w, 'research_lab', 51, 45)
  delete w.inventory.copper_wire
  const before = structuredClone(w.inventory)
  expect(w.startResearch('surveying')).toBe('materials')
  expect(w.research).toBeNull()
  expect(w.inventory).toEqual(before)
  w.inventory.copper_wire = 10
  expect(w.startResearch('surveying')).toBe('ok')
  expect(w.startResearch('civil_works')).toBe('researching')
  run(w, techs.surveying.ticks)
  expect(w.startResearch('surveying')).toBe('researched')
})

it('Teilweise Vorräte: Fehlmenge wird genannt und nichts gebucht', () => {
  const w = labWorld()
  emptyStorage(w)
  w.inventory.iron_plate = 10
  delete w.inventory.copper_wire
  expect(w.researchShortage('surveying')).toEqual({ copper_wire: 10 })
  expect(w.startResearch('surveying')).toBe('materials')
  expect(w.inventory.iron_plate).toBe(10)
  expect(w.research).toBeNull()
})

it('bucht Materialien zuerst aus dem Inventar, dann aus Lagern in ID-Reihenfolge', () => {
  const w = labWorld()
  const first = place(w, 'storage', 53, 45)
  const second = place(w, 'storage', 54, 45)
  w.inventory.iron_plate = 4
  first.input = { iron_plate: 3 }
  second.input = { iron_plate: 9 }
  const copper = w.inventory.copper_wire!
  expect(w.startResearch('surveying')).toBe('ok')
  expect(w.inventory.iron_plate).toBeUndefined()
  expect(first.input.iron_plate).toBeUndefined()
  expect(second.input.iron_plate).toBe(6)
  expect(w.inventory.copper_wire).toBe(copper - 10)
})

it('Forschung schreitet nur mit Strom voran und endet nach genau ticks Ticks', () => {
  const w = labWorld()
  const generator = w.at(50, 45)!
  const lab = w.at(51, 45)!
  expect(w.startResearch('surveying')).toBe('ok')
  run(w, 199)
  expect(w.research).toEqual({ tech: 'surveying', remaining: 1 })
  expect(w.demolish(generator.id, 5)).toBe('ok')
  expect(w.powered(lab)).toBe(false)
  run(w, 50)
  expect(w.research).toEqual({ tech: 'surveying', remaining: 1 })
  place(w, 'generator', 50, 45)
  run(w, 1)
  expect(w.research).toBeNull()
  expect(w.researched).toEqual(['surveying'])
})

it('coal_processing verlangt Vermessung', () => {
  const w = labWorld()
  expect(w.startResearch('coal_processing')).toBe('prerequisite')
  researchTo(w, 'surveying')
  expect(w.startResearch('coal_processing')).toBe('ok')
})

it('nach Bauwesen ist Beton mischen nutzbar', () => {
  const w = labWorld()
  const constructor = place(w, 'constructor', 54, 45)
  expect(w.canUseRecipe('make_concrete')).toBe(false)
  expect(w.setRecipe(constructor, 'make_concrete')).toBe('recipe')
  researchTo(w, 'civil_works')
  expect(w.canUseRecipe('make_concrete')).toBe(true)
  expect(w.setRecipe(constructor, 'make_concrete')).toBe('ok')
})

it('nach Kohleaufbereitung sind Koksofen und Koksrezept nutzbar und Koks entsteht', () => {
  const w = labWorld()
  researchTo(w, 'surveying')
  researchTo(w, 'coal_processing')
  expect(w.canBuild('coke_oven')).toBe(true)
  expect(w.canUseRecipe('make_coke')).toBe(true)
  const oven = place(w, 'coke_oven', 54, 47)
  expect(w.setRecipe(oven, 'make_coke')).toBe('ok')
  oven.input = { coal: 2 }
  run(w, 50)
  expect(w.produced.coke).toBeGreaterThanOrEqual(1)
})

it('nach Logistik I ist der Zusammenführer ohne Folgeauftrag baubar', () => {
  const w = labWorld()
  w.completedFollowUps = []
  expect(w.canBuild('merger')).toBe(false)
  researchTo(w, 'logistics_1')
  expect(w.canBuild('merger')).toBe(true)
  expect(followUps.some((o) => 'unlock' in o && o.unlock === 'merger')).toBe(true)
})

it('Speichern mitten in der Forschung und Weiterlauf entsprechen dem Dauerlauf', () => {
  const continuous = labWorld()
  expect(continuous.startResearch('surveying')).toBe('ok')
  run(continuous, 100)
  const saved = decode(encode(continuous, spawn)).world
  run(continuous, 100)
  run(saved, 100)
  // Decoding can change JSON key order, so compare the parsed states.
  expect(JSON.parse(encode(saved, spawn))).toEqual(JSON.parse(encode(continuous, spawn)))
  expect(continuous.researched).toEqual(['surveying'])
})

it('decode lehnt ungültige Forschung ab', () => {
  const w = labWorld()
  expect(w.startResearch('surveying')).toBe('ok')
  const raw = JSON.parse(encode(w, spawn))
  const reject = (change: object) =>
    expect(() => decode(JSON.stringify({ ...raw, ...change }))).toThrow()
  reject({ researched: ['unbekannt'] })
  reject({ researched: ['coal_processing'] })
  reject({ researched: ['surveying'], research: { tech: 'surveying', remaining: 1 } })
  reject({ research: { tech: 'surveying', remaining: 201 } })
  const oven = labWorld()
  oven.researched = ['surveying', 'coal_processing']
  place(oven, 'coke_oven', 54, 47)
  const ovenRaw = JSON.parse(encode(oven, spawn))
  expect(() => decode(JSON.stringify({ ...ovenRaw, researched: ['surveying'] }))).toThrow()
})

it('nach Stahlerzeugung sind Stahlwerk und Stahlrezept nutzbar', () => {
  const w = labWorld()
  w.inventory.iron_ingot = 20
  w.inventory.coke = 10
  researchTo(w, 'surveying')
  researchTo(w, 'coal_processing')
  expect(w.canBuild('steelworks')).toBe(false)
  expect(w.canUseRecipe('make_steel')).toBe(false)
  researchTo(w, 'steelmaking')
  expect(w.canBuild('steelworks')).toBe(true)
  expect(w.canUseRecipe('make_steel')).toBe(true)
})

it('nach Montage sind Montageanlage und Rahmen nutzbar, Spulen bleiben gesperrt', () => {
  const w = labWorld()
  w.inventory.iron_ingot = 20
  w.inventory.coke = 10
  w.inventory.steel_ingot = 20
  w.inventory.steel_plate = 10
  w.inventory.screw = 20
  for (const tech of ['surveying', 'coal_processing', 'steelmaking', 'advanced_fabrication', 'logistics_1'] as const)
    researchTo(w, tech)
  expect(w.canBuild('assembler')).toBe(false)
  researchTo(w, 'assembly')
  expect(w.canBuild('assembler')).toBe(true)
  expect(w.canUseRecipe('make_frame')).toBe(true)
  expect(w.canUseRecipe('make_coil')).toBe(false)
})

it('nach Stromnetz sind Kohlegenerator und Strommast baubar', () => {
  const w = labWorld()
  w.inventory.coal = 10
  researchTo(w, 'surveying')
  researchTo(w, 'coal_processing')
  expect(w.canBuild('coal_generator')).toBe(false)
  expect(w.canBuild('power_pole')).toBe(false)
  researchTo(w, 'power_grid')
  expect(w.canBuild('coal_generator')).toBe(true)
  expect(w.canBuild('power_pole')).toBe(true)
})

it('Werkbank fertigt nur Schmelzer- und Konstruktorrezepte (D-26)', () => {
  const w = labWorld()
  w.inventory.limestone = 2
  w.inventory.coal = 2
  researchTo(w, 'surveying')
  researchTo(w, 'civil_works')
  researchTo(w, 'coal_processing')
  expect(w.craft('make_coke')).toBe('recipe')
  expect(w.craft('make_concrete')).toBe('ok')
  expect(w.inventory.concrete).toBe(11)
})
