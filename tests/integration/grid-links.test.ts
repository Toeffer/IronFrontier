import { readFileSync, writeFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { spawn } from '../../src/core/terrain'
import { createWorldSpec } from '../../src/core/world-spec'
import { add, catalog, limits, type Kind } from '../../src/data/catalog'
import { implemented } from '../../src/data/tech'
import { decode, encode } from '../../src/persistence/schema'
import { changeGridLink, gridLinkQuote, installGridLink, planTransfers } from '../../src/simulation/grid-links'
import { SessionWorld } from '../../src/simulation/objectives'

const file = new URL('../fixtures/saves/v22-220-grid-link.json', import.meta.url)
const prior = readFileSync(new URL('../fixtures/saves/v21-210-three-regions.json', import.meta.url), 'utf8')
function scenario() {
  const { world: w } = decode(prior)
  w.researched.push('planetary_grid')
  const north = w.buildings.get(46)!
  north.burn = 0
  north.input = {}
  w.buildings.get(47)!.input = {}
  w.inventory = { grid_module: 2, cable: 7 }
  expect(installGridLink(w, 45, 1)).toBe('ok')
  w.step()
  return w
}

it.skipIf(!process.env.IRON_FRONTIER_GRID_LINK_FIXTURE)('erzeugt S22 mit zwei Siedlungen am Verbund', () => {
  const w = scenario()
  expect(w.linkFlow.get(1)).toBe(2)
  expect(decode(encode(w, spawn)).world.linkFlow.get(1)).toBe(2)
  writeFileSync(file, encode(w, spawn) + '\n', { flag: 'wx' })
})

it('S22 lädt die Überlandleitung und erhält beide Siedlungen mit einer Erzeugung über 20 Spielminuten', { timeout: 60000 }, () => {
  const raw = readFileSync(file, 'utf8')
  const original = scenario()
  const upgraded = { ...JSON.parse(raw), schemaVersion: 23, contentVersion: 22 }
  expect(upgraded).toEqual(JSON.parse(encode(original, spawn)))
  const { world: w } = decode(raw)
  expect(w.linkFlow.get(1)).toBe(2)
  expect(w.grid(w.buildings.get(1)!)).toMatchObject({ served: 2, capacity: 38, transfer: -2 })
  expect(w.grid(w.buildings.get(45)!)).toMatchObject({ served: 2, capacity: 2, transfer: 2 })
  expect(JSON.parse(encode(w, spawn))).toEqual(upgraded)
  while (w.tick < 12000) {
    w.step()
    original.step()
    if (w.tick % 600 === 0)
      for (const s of w.settlements) expect(s.last).toEqual({ power: 100, food: 100, potable_water: 100, consumer_goods: 100 })
  }
  expect(w.settlements.map((s) => s.full)).toEqual([20, 20])
  expect(JSON.parse(encode(w, spawn))).toEqual(JSON.parse(encode(original, spawn)))
})

it('Baukosten, Regionsgrenzen, Abbau, Abschalten und Rückgabe sind atomar', () => {
  const w = decode(prior).world
  expect(w.gridLinks).toEqual([])
  expect(installGridLink(w, 1, 45)).toBe('gridLocked')
  w.researched.push('planetary_grid')
  expect(gridLinkQuote(w, 1, 45)).toEqual({ distance: 275, cost: { grid_module: 2, cable: 7 } })
  expect(installGridLink(w, 1, 46)).toBe('gridLink')
  expect(installGridLink(w, 1, 1)).toBe('gridLink')
  w.inventory = { grid_module: 2, cable: 6 }
  expect(installGridLink(w, 1, 45)).toBe('cost')
  expect(w.inventory).toEqual({ grid_module: 2, cable: 6 })
  add(w.inventory, { cable: 1 })
  expect(installGridLink(w, 45, 1)).toBe('ok')
  expect(w.inventory).toEqual({})
  expect(installGridLink(w, 1, 45)).toBe('gridLink')
  expect(w.demolish(45, 1)).toBe('gridLinked')
  expect(changeGridLink(w, 1, 'disable')).toBe('ok')
  expect(decode(encode(w, spawn)).world.gridLinks[0].enabled).toBe(false)
  w.inventory = { coal: limits.player }
  expect(changeGridLink(w, 1, 'remove')).toBe('space')
  expect(w.gridLinks).toHaveLength(1)
  w.inventory = {}
  expect(changeGridLink(w, 1, 'remove')).toBe('ok')
  expect(changeGridLink(w, 1, 'remove')).toBe('missing')
  expect(w.inventory).toEqual({ grid_module: 2, cable: 7 })
  expect(w.demolish(45, 1)).toBe('ok')
})

it('S22 lehnt fremde Endpunkte, doppelt belegte Masten und manipulierte Schalter ab', () => {
  const text = encode(scenario(), spawn)
  for (const patch of [{ a: 2 }, { b: 9999 }, { a: 45, b: 1 }, { enabled: 1 }, { b: 1 }]) {
    const raw = JSON.parse(text)
    Object.assign(raw.gridLinks[0], patch)
    expect(() => decode(JSON.stringify(raw))).toThrow('Überlandleitung')
  }
  const duplicate = JSON.parse(text)
  duplicate.gridLinks.push(duplicate.gridLinks[0])
  expect(() => decode(JSON.stringify(duplicate))).toThrow('Überlandleitung')
  const locked = JSON.parse(text)
  locked.researched.pop()
  expect(() => decode(JSON.stringify(locked))).toThrow('Überlandleitung')
})

function install(w: SessionWorld, kind: Kind, x: number, z: number) {
  add(w.inventory, catalog[kind].cost)
  expect(w.place({ x, z, kind, rotation: 0, left: false }, { x, z, px: 0, pz: 0, range: 1 })).toBe('ok')
  return w.at(x, z)!
}
function network() {
  const w = new SessionWorld()
  w.guide.enabled = false
  w.researched = [...implemented]
  w.inventory = { grid_module: 2, cable: 3 }
  const a = install(w, 'power_pole', 50, 30)
  const b = install(w, 'power_pole', 76, 30)
  const gen = install(w, 'coal_generator', 49, 30)
  gen.input.coal = 1
  expect(installGridLink(w, a.id, b.id)).toBe('ok')
  return { w, a, b, gen }
}

it('die Leitung verbraucht bei reiner Abgabe Kohle, stoppt bei Trennung und kehrt die Richtung um', () => {
  const { w, a, b, gen } = network()
  const consumer = install(w, 'battery_factory', 77, 30)
  w.power()
  expect(w.linkFlow.get(a.id)).toBe(20)
  expect(gen.input.coal).toBe(1)
  w.step()
  expect(gen.burn).toBe(99)
  expect(w.powered(consumer)).toBe(true)
  expect(changeGridLink(w, a.id, 'disable')).toBe('ok')
  w.step()
  expect(w.powered(consumer)).toBe(false)
  expect(gen.burn).toBe(99)
  expect(w.linkFlow.size).toBe(0)
  changeGridLink(w, a.id, 'enable')
  for (let t = 0; t < 99; t++) w.step()
  expect(gen.burn).toBe(0)
  expect(w.grid(a)?.capacity).toBe(20)
  w.step()
  expect(w.powered(consumer)).toBe(false)
  install(w, 'coal_generator', 75, 30).input.coal = 1
  const local = install(w, 'assembler', 51, 30)
  w.step()
  expect(w.linkFlow.get(a.id)).toBe(-8)
  expect(w.grid(b)?.transfer).toBe(-8)
  expect(w.powered(local)).toBe(true)
})

it('lokale Last hat Vorrang, kein Leerlaufexport für zu große Verbraucher, Speicher entlädt nur die Differenz', () => {
  const { w, a, b, gen } = network()
  const remote = install(w, 'alloy_foundry', 77, 30)
  w.step()
  expect(w.linkFlow.size).toBe(0)
  expect(gen.input.coal).toBe(1)
  const local = install(w, 'alloy_foundry', 51, 30)
  const bank = install(w, 'storage_bank', 74, 29)
  bank.charge = 20 * 600 * 100
  w.step()
  expect(w.powered(local)).toBe(true)
  expect(w.powered(remote)).toBe(true)
  expect(w.linkFlow.get(a.id)).toBe(10)
  expect(w.grid(b)).toMatchObject({ discharged: 20, served: 30, charged: 0 })
  expect(bank.charge).toBe(20 * 599 * 100)
  w.setOff(remote, true)
  w.step()
  expect(w.linkFlow.size).toBe(0)
  expect(bank.charge).toBe(20 * 599 * 100)
})

it('parallele Leitungen teilen sich einen Überschuss auch bei mehreren Abnehmern', () => {
  const links = [[1, 2], [3, 4], [5, 6]].map(([a, b]) => ({ a, b, enabled: true }))
  const ids = new Map([[1, 1], [2, 2], [3, 1], [4, 2], [5, 1], [6, 3]])
  const load = new Map([[1, 5], [2, 30], [3, 20]])
  const flow = new Map<number, number>()
  const net = planTransfers(links, ids, load, (id) => id === 1 ? 40 : 0, (id, mw) => Math.min(mw, load.get(id)!), flow)
  expect([...flow.values()]).toEqual([20, 10, 5])
  expect(net).toEqual(new Map([[1, -35], [2, 30], [3, 5]]))
})

// D-81 C: the same line in a wired industrial world 25/24 (kW). Poles at (50, 30) and (76, 30), coal generator at
// (49, 30) and battery factory (300 kW) at (77, 30), each tied to its pole by a local cable.
function industrial() {
  const w = new SessionWorld(true, 'industrial')
  w.guide.enabled = false
  w.researched = [...implemented]
  const put = (kind: Kind, x: number, z: number) => {
    add(w.inventory, w.buildCost(kind))
    expect(w.place({ x, z, kind, rotation: 0, left: false }, { x, z, px: 0, pz: 0, range: 1 })).toBe('ok')
    return w.at(x, z)!
  }
  const wire = (p: { id: number }, q: { id: number }) => {
    add(w.inventory, { copper_wire: w.wireCost(p.id, q.id) })
    expect(w.connect(p.id, q.id, 1)).toBe('ok')
  }
  const a = put('power_pole', 50, 30), b = put('power_pole', 76, 30)
  const gen = put('coal_generator', 49, 30), consumer = put('battery_factory', 77, 30)
  wire(a, gen)
  wire(b, consumer)
  gen.input.coal = 5
  w.inventory = { grid_module: 2, cable: 3 }
  expect(installGridLink(w, a.id, b.id)).toBe('ok')
  w.inventory = {}
  return { w, a, b, gen, consumer, put, wire }
}
const fuel = (g: { input: { coal?: number }; burn?: number }, spec: { coalFuel: number }) => (g.input.coal ?? 0) * spec.coalFuel + (g.burn ?? 0)

it('Industrie 25/24: 300 kW über die Leitung, Brennstoff wie bei lokaler Last, Anzeige ohne Verbrauch', () => {
  const { w, a, b, gen, consumer } = industrial()
  expect(w.energySpec.unit).toBe('kW')
  w.power()
  expect(w.linkFlow.get(a.id)).toBe(300)
  expect(w.grid(b)).toMatchObject({ transfer: 300, served: 300 })
  expect(w.grid(a)?.transfer).toBe(-300)
  // Refreshing the view (power(), grid()) burns nothing.
  const before = fuel(gen, w.energySpec)
  for (let i = 0; i < 5; i++) {
    w.power()
    w.grid(a)
    w.grid(b)
  }
  expect(fuel(gen, w.energySpec)).toBe(before)
  w.step()
  expect(w.powered(consumer)).toBe(true)
  const perTick = before - fuel(gen, w.energySpec)
  expect(perTick).toBeGreaterThan(0)
  // The same factory at the generator's own pole takes the same fuel per tick.
  const local = industrial()
  local.w.demolish(local.consumer.id, 1)
  local.wire(local.a, local.put('battery_factory', 51, 31))
  local.w.step()
  expect(local.w.linkFlow.size).toBe(0)
  expect(fuel(local.gen, local.w.energySpec)).toBe(before - perTick)
})

it('Industrie 25/24: Grenze 1000 kW, Trennen, Wiedereinschalten, lokale Priorität und Richtungswechsel', () => {
  const { w, a, b, gen, consumer, put, wire } = industrial()
  // Four factories in the east ask for 1200 kW; the line carries at most 1000 kW and serves a prefix of 900 kW.
  for (const [x, z] of [[79, 30], [77, 32], [79, 32]]) wire(b, put('battery_factory', x, z))
  w.step()
  expect(w.linkFlow.get(a.id)).toBe(900)
  expect(w.grid(b)).toMatchObject({ served: 900, transfer: 900 })
  // Off: nothing flows, the east is dark and the generator burns nothing more; on again restores the flow.
  expect(changeGridLink(w, a.id, 'disable')).toBe('ok')
  w.step()
  const idle = fuel(gen, w.energySpec)
  w.step()
  expect(fuel(gen, w.energySpec)).toBe(idle)
  expect(w.linkFlow.size).toBe(0)
  expect(w.powered(consumer)).toBe(false)
  expect(changeGridLink(w, a.id, 'enable')).toBe('ok')
  w.step()
  expect(w.linkFlow.get(a.id)).toBe(900)
  // A local load at the generator comes first; the line takes only what is left (1000 - 800 kW, no factory fits).
  const foundry = put('alloy_foundry', 51, 32)
  wire(a, foundry)
  w.step()
  expect(w.powered(foundry)).toBe(true)
  expect(w.linkFlow.get(a.id) ?? 0).toBe(0)
  // Direction: the west generator runs dry, an east one feeds the west foundry over the line.
  gen.input.coal = 0
  gen.burn = 0
  // A pole takes four cables: the three extra factories come off it, the first one is taken off the grid.
  for (const x of [...w.buildings.values()]) if (x.kind === 'battery_factory' && x !== consumer) expect(w.disconnect(b.id, x.id, 1)).toBe('ok')
  w.setOff(consumer, true)
  const east = put('coal_generator', 73, 30)
  wire(b, east)
  east.input.coal = 5
  w.step()
  expect(w.linkFlow.get(a.id)).toBe(-800)
  expect(w.grid(a)?.transfer).toBe(800)
  expect(w.powered(foundry)).toBe(true)
})

it('Industrie 25/24: Speichern und Laden während der Übertragung ergibt denselben Lauf', () => {
  const { w } = industrial()
  for (let t = 0; t < 300; t++) w.step()
  const copy = decode(encode(w, spawn)).world
  expect(copy.linkFlow).toEqual(w.linkFlow)
  for (let t = 0; t < 600; t++) {
    w.step()
    copy.step()
  }
  expect(JSON.parse(encode(copy, spawn))).toEqual(JSON.parse(encode(w, spawn)))
  expect(copy.linkFlow).toEqual(w.linkFlow)
})

// A08: Die Weltmaße gelten auch für die Überlandleitung. 192 × 96 'testgrid' legt die Regionsgrenze
// auf die frühere Kartengrenze x = 95 | 96: Mast (90, 20) steht im Werk, Mast (100, 20) in der Ostregion.
const border = createWorldSpec({ width: 192, depth: 96, seed: 4242, generator: 'testflat', generatorVersion: 0, layout: 'testgrid' })

it('A08: echter Stromfluss über die frühere Kartengrenze; ein 40-m-Kabel bleibt zu lang', () => {
  const w = new SessionWorld(false, 'legacy', border)
  w.guide.enabled = false
  w.researched = [...implemented]
  const a = install(w, 'power_pole', 90, 20)
  const b = install(w, 'power_pole', 100, 20)
  const gen = install(w, 'coal_generator', 89, 20)
  gen.input.coal = 1
  const consumer = install(w, 'battery_factory', 101, 20)
  // Das direkte Kabel über 40 m bleibt über der 32-m-Grenze ungültig; erst die Überlandleitung überbrückt sie.
  expect(w.connect(a.id, b.id, 1)).toBe('reach')
  expect(gridLinkQuote(w, a.id, b.id)).toEqual({ distance: 40, cost: { grid_module: 2, cable: 1 } })
  w.inventory = { grid_module: 2, cable: 1 }
  expect(installGridLink(w, a.id, b.id)).toBe('ok')
  w.power()
  expect(w.linkFlow.get(a.id)).toBe(20)
  expect(w.grid(b)?.transfer).toBe(20)
  w.step()
  expect(w.powered(consumer)).toBe(true)
  expect(gen.burn).toBe(99)
})
