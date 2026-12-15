import { describe, it, expect } from 'vitest'
import { SessionWorld } from '../../src/simulation/objectives'
import { actualRate, bearing, chainLimit, groupWarnings, neighbours, perMinute, sharePercent, statusHint, centreOf } from '../../src/simulation/inspector'
import type { Building } from '../../src/simulation/world'
import { regionOf } from '../../src/data/regions'

// Buildings go in through index(), so no terrain or cost rules apply; the rules under test are the port rules only.
const mk = (id: number, kind: Building['kind'], x: number, z: number, rotation = 0) =>
  ({ id, kind, x, z, rotation, left: false, recipe: null, input: {}, output: {}, job: null, slots: [], cursor: 0 }) as Building

// A miner at z 30 feeds a line of belts that ends in a storage `length` cells further on.
function line(length: number) {
  const w = new SessionWorld()
  const miner = mk(1, 'miner', 30, 30)
  w.index(miner)
  for (let i = 1; i <= length; i++) w.index(mk(10 + i, 'belt', 30, 30 + i))
  const storage = mk(2, 'storage', 30, 31 + length)
  w.index(storage)
  return { w, miner, storage }
}

describe('Soll und Ist (0.9.6-F)', () => {
  it('I01 Soll je Minute folgt der Planer-Formel: 600 Ticks je Minute', () => {
    expect(perMinute(1, 600)).toBe(1)
    expect(perMinute(2, 300)).toBe(4)
    expect(perMinute(1, 20)).toBe(30)
  })
  it('I02 Anteil in Prozent, ohne Soll null', () => {
    expect(sharePercent(15, 30)).toBe(50)
    expect(sharePercent(0, 30)).toBe(0)
    expect(sharePercent(4, 0)).toBe(0)
  })
  it('I03 Ist liest das Ledger je Gebäude', () => {
    const w = new SessionWorld()
    const smelter = mk(7, 'smelter', 40, 40)
    w.index(smelter)
    w.tick = 1200
    w.ledgerStart = 0
    // Four pieces in 1200 observed ticks (20 s): 4 × 600 / 1200 = 2 pieces per minute.
    w.ledger.push({ tick: 1000, id: 7, kind: 'smelter', recipe: null, region: regionOf(40, 40), output: { iron_ingot: 4 }, consumed: {} })
    w.ledger.push({ tick: 1000, id: 8, kind: 'smelter', recipe: null, region: regionOf(40, 40), output: { iron_ingot: 9 }, consumed: {} })
    expect(actualRate(w, smelter)).toBe(2)
  })
})

describe('Nachbarn und Bandkette (0.9.6-F)', () => {
  it('N01 findet den Miner vor sechs Bändern und das Lager dahinter', () => {
    const { w, miner, storage } = line(6)
    expect(neighbours(w, storage).feeds).toEqual([{ building: miner, belts: 6 }])
    expect(neighbours(w, miner).takes).toEqual([{ building: storage, belts: 6 }])
  })
  it('N02 folgt einer Kette von genau 64 Feldern', () => {
    const { w, miner, storage } = line(chainLimit)
    expect(neighbours(w, storage).feeds).toEqual([{ building: miner, belts: chainLimit }])
  })
  it('N03 bricht bei 65 Feldern ab', () => {
    const { w, storage } = line(chainLimit + 1)
    expect(neighbours(w, storage).feeds).toEqual([])
  })
  it('N04 ein Band ohne Verbindung hat keinen Nachbarn', () => {
    const w = new SessionWorld()
    const storage = mk(2, 'storage', 30, 31)
    w.index(storage)
    w.index(mk(3, 'belt', 30, 40))
    expect(neighbours(w, storage)).toEqual({ feeds: [], takes: [] })
  })
})

describe('Gruppierte Warnungen (0.9.6-F)', () => {
  it('W01 gruppiert nach Grund, größte Gruppe zuerst, erster Standort nach Id', () => {
    const rows = [
      { id: 9, kind: 'constructor' as const, x: 31, z: 27, status: 'Output blockiert' },
      { id: 4, kind: 'smelter' as const, x: 10, z: 12, status: 'Kein Strom' },
      { id: 2, kind: 'constructor' as const, x: 20, z: 20, status: 'Output blockiert' },
      { id: 5, kind: 'miner' as const, x: 3, z: 3, status: 'Arbeitet' },
    ]
    const groups = groupWarnings(rows)
    expect(groups.map((g) => [g.reason, g.ids])).toEqual([
      ['Output blockiert', [2, 9]],
      ['Kein Strom', [4]],
    ])
    expect(groups[0]!.first.id).toBe(2)
    expect(groups[0]!.hint).toBe(statusHint('Output blockiert'))
  })
  it('W02 zeigt nur Gründe mit Hinweis', () => {
    expect(statusHint('Arbeitet')).toBe('')
    expect(groupWarnings([{ id: 1, kind: 'smelter', x: 0, z: 0, status: 'Arbeitet' }])).toEqual([])
  })
})

describe('Richtung für die Egoansicht (0.9.6-F)', () => {
  it('B01 Himmelsrichtung und Entfernung in Metern', () => {
    const from = { x: 0, z: 0 }
    expect(bearing(from, { x: 0, z: 14 })).toEqual({ text: 'N', metres: 14 })
    expect(bearing(from, { x: 10, z: 0 })).toEqual({ text: 'O', metres: 10 })
    expect(bearing(from, { x: -10, z: -10 })).toEqual({ text: 'SW', metres: 14 })
    expect(centreOf({ kind: 'miner', x: 2, z: 3 })).toEqual({ x: 8 + 2, z: 12 + 2 })
  })
})
