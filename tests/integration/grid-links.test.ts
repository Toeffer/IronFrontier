import { readFileSync, writeFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { spawn } from '../../src/core/terrain'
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
