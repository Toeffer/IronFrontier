import { describe, it, expect } from 'vitest'
import { catalog, kinds, total, type Bag, type Kind } from '../../src/data/catalog'
import { SessionWorld } from '../../src/simulation/objectives'
import { recordBuild, undoBlock, undoBuild } from '../../src/simulation/buildTools'
import {
  blueprintFormat,
  blueprintMaxGroups,
  captureGroup,
  checkBlueprint,
  groupPlacements,
  groupRect,
  outsideLinks,
  parseBlueprint,
  placeBlueprint,
  rotateTimes,
  serializeBlueprint,
  type Blueprint,
} from '../../src/simulation/blueprints'
import { readBlueprints } from '../../src/app/blueprints'
import type { Placement } from '../../src/simulation/world'

// Player and build range as in copy-undo.test.ts; the cells around (30, 30) are free of ore and fluid.
const player = { px: 118, pz: 120 }
const aimAt = (p: Placement) => ({ x: p.x, z: p.z, range: 1, px: player.px, pz: player.pz })
const newWorld = () => {
  const w = new SessionWorld()
  w.canBuild = () => true
  w.canUseRecipe = () => true
  w.inventory = { iron_plate: 60, iron_rod: 60, copper_wire: 30, cable: 10, steel_plate: 40, controller: 4, concrete: 60 }
  return w
}
const state = (w: SessionWorld) => ({
  buildings: JSON.stringify([...w.buildings.values()]),
  inventory: { ...w.inventory },
  nextId: w.nextId,
})
const bigKinds = (size: number) => kinds.find((k) => catalog[k].size === size)!
const cellsOf = (e: { kind: Kind; dx: number; dz: number }) => {
  const n = catalog[e.kind].size,
    out: string[] = []
  for (let u = 0; u < n; u++) for (let v = 0; v < n; v++) out.push(e.dx + u + ',' + (e.dz + v))
  return out.sort()
}
const sample = (over: Partial<Blueprint> = {}): Blueprint => ({
  format: blueprintFormat,
  version: 1,
  name: 'Probe',
  level: 0,
  size: { w: 4, d: 2 },
  buildings: [
    { kind: 'belt', dx: 0, dz: 0, rotation: 0, left: false },
    { kind: 'smelter', dx: 1, dz: 0, rotation: 0, left: false, settings: { recipe: 'smelt_iron' } },
    { kind: 'belt', dx: 3, dz: 0, rotation: 0, left: false },
  ],
  ...over,
})
const groupTotal = (b: Blueprint) => {
  const sum: Bag = {}
  for (const e of b.buildings) for (const [k, n] of Object.entries(catalog[e.kind].cost)) sum[k as keyof Bag] = (sum[k as keyof Bag] ?? 0) + n
  return sum
}

describe('Baugruppen: Format und Prüfung (0.9.6-E)', () => {
  it('E01 Serialisieren und Lesen ergeben dieselbe Baugruppe', () => {
    const b = sample()
    const r = parseBlueprint(serializeBlueprint(b))
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.blueprint).toEqual(b)
  })
  it('E02 lehnt jede ungültige Datei mit Grund ab', () => {
    const cases: [string, unknown][] = [
      ['kein JSON', '{'],
      ['falsches Format', { ...sample(), format: 'other' }],
      ['Version 3', { ...sample(), version: 3 }],
      ['Ebene 1', { ...sample(), level: 1 }],
      ['Name leer', { ...sample(), name: '  ' }],
      ['Name 41 Zeichen', { ...sample(), name: 'x'.repeat(41) }],
      ['Breite 0', { ...sample(), size: { w: 0, d: 2 } }],
      ['Tiefe 17', { ...sample(), size: { w: 4, d: 17 } }],
      ['keine Gebäude', { ...sample(), buildings: [] }],
      ['unbekannte Art', { ...sample(), buildings: [{ kind: 'nope', dx: 0, dz: 0, rotation: 0, left: false }] }],
      ['Depot nicht erlaubt', { ...sample(), size: { w: 4, d: 4 }, buildings: [{ kind: 'freight_depot', dx: 0, dz: 0, rotation: 0, left: false }] }],
      ['Koordinate Bruch', { ...sample(), buildings: [{ kind: 'belt', dx: 0.5, dz: 0, rotation: 0, left: false }] }],
      ['außerhalb', { ...sample(), buildings: [{ kind: 'belt', dx: 4, dz: 0, rotation: 0, left: false }] }],
      ['Drehung 4', { ...sample(), buildings: [{ kind: 'belt', dx: 0, dz: 0, rotation: 4, left: false }] }],
      ['Überlappung', { ...sample(), buildings: [{ kind: 'belt', dx: 0, dz: 0, rotation: 0, left: false }, { kind: 'belt', dx: 0, dz: 0, rotation: 0, left: false }] }],
      ['zu viele Gebäude', { ...sample({ size: { w: 16, d: 16 } }), buildings: Array.from({ length: 257 }, (_, i) => ({ kind: 'belt', dx: i % 16, dz: Math.floor(i / 16), rotation: 0, left: false })) }],
    ]
    for (const [label, data] of cases) {
      const r = typeof data === 'string' ? parseBlueprint(data) : checkBlueprint(data)
      expect(r.ok, label).toBe(false)
      if (!r.ok) expect(r.reason.length, label).toBeGreaterThan(0)
    }
  })
  it('E03 Grenzen: Name 40 Zeichen, Größe 16 × 16 und 256 Gebäude sind erlaubt', () => {
    expect(checkBlueprint({ ...sample(), name: 'x'.repeat(40) }).ok).toBe(true)
    expect(checkBlueprint(sample({ size: { w: 16, d: 16 } })).ok).toBe(true)
    const many = Array.from({ length: 256 }, (_, i) => ({ kind: 'belt' as const, dx: i % 16, dz: Math.floor(i / 16), rotation: 0, left: false }))
    expect(checkBlueprint({ ...sample({ size: { w: 16, d: 16 } }), buildings: many }).ok).toBe(true)
  })
  it('E04 ungültige Einstellungen werden verworfen, das Gebäude bleibt', () => {
    const r = checkBlueprint({
      ...sample(),
      buildings: [{ kind: 'smelter', dx: 0, dz: 0, rotation: 0, left: false, settings: { recipe: 'kein_rezept' } }],
    })
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.blueprint.buildings[0].settings).toBeUndefined()
      expect(r.notes.length).toBe(1)
    }
  })
})

describe('Baugruppen: Drehung', () => {
  for (const size of [2, 3]) {
    it('E05 vier Drehungen bei ' + size + ' × ' + size + ' bleiben im Rahmen und kehren zurück', () => {
      const kind = bigKinds(size)
      const b: Blueprint = { ...sample({ size: { w: 5, d: 3 } }), buildings: [
        { kind, dx: 0, dz: 0, rotation: 1, left: false },
        { kind: 'belt', dx: 4, dz: 2, rotation: 3, left: false },
      ] }
      let cur = b
      for (let turn = 1; turn <= 4; turn++) {
        cur = rotateTimes(b, turn)
        expect(cur.size).toEqual(turn % 2 ? { w: b.size.d, d: b.size.w } : b.size)
        // Every footprint stays inside the rotated bounds and the footprints do not overlap.
        const seen = new Set<string>()
        for (const e of cur.buildings) {
          for (const c of cellsOf(e)) {
            const [x, z] = c.split(',').map(Number)
            expect(x >= 0 && x < cur.size.w && z >= 0 && z < cur.size.d, kind + ' Drehung ' + turn).toBe(true)
            expect(seen.has(c)).toBe(false)
            seen.add(c)
          }
        }
      }
      expect(rotateTimes(b, 4)).toEqual(b)
    })
    it('E06 Drehung um eine Viertelrunde bildet jede Zelle als (d - 1 - z, x) ab, bei ' + size + ' × ' + size, () => {
      const kind = bigKinds(size)
      const b: Blueprint = { ...sample({ size: { w: 5, d: 4 } }), buildings: [{ kind, dx: 1, dz: 1, rotation: 2, left: false }] }
      const r = rotateTimes(b, 1)
      const expected = cellsOf(b.buildings[0]).map((c) => {
        const [x, z] = c.split(',').map(Number)
        return [b.size.d - 1 - z, x].join(',')
      }).sort()
      expect(cellsOf(r.buildings[0])).toEqual(expected)
      expect(r.buildings[0].rotation).toBe((2 + 3) % 4)
    })
  }
})

describe('Baugruppen: Platzieren', () => {
  it('E07 platziert alle Gebäude mit Einstellungen und summiert die Kosten', () => {
    const w = newWorld()
    const before = { ...w.inventory }
    const b = sample()
    const r = placeBlueprint(w, b, { x: 30, z: 30 }, player)
    expect(r.result).toBe('ok')
    expect(r.bare).toBe(0)
    expect(w.at(31, 30)?.kind).toBe('smelter')
    expect(w.at(31, 30)?.recipe).toBe('smelt_iron')
    const cost = groupTotal(b)
    for (const k of Object.keys(cost)) expect((w.inventory[k as keyof Bag] ?? 0)).toBe((before[k as keyof Bag] ?? 0) - cost[k as keyof Bag]!)
    expect(total(w.inventory)).toBeGreaterThan(0)
  })
  it('E08 eine belegte Zelle: nichts wird platziert, Inventar und Welt bleiben gleich', () => {
    const w = newWorld()
    w.place({ kind: 'belt', x: 31, z: 30, rotation: 0, left: false }, aimAt({ kind: 'belt', x: 31, z: 30, rotation: 0, left: false }))
    const before = state(w)
    const r = placeBlueprint(w, sample(), { x: 30, z: 30 }, player)
    expect(r.result).toBe('occupied')
    expect(r.index).toBe(1)
    expect(state(w)).toEqual(before)
  })
  it('E09 gesperrte Art: nichts wird platziert', () => {
    const w = newWorld()
    w.canBuild = (k: Kind) => k !== 'smelter'
    const before = state(w)
    expect(placeBlueprint(w, sample(), { x: 30, z: 30 }, player).result).toBe('locked')
    expect(state(w)).toEqual(before)
  })
  it('E10 zu wenig Material: nichts wird platziert und der Grund steht fest', () => {
    const w = newWorld()
    w.inventory = { iron_plate: 1 }
    const before = state(w)
    expect(placeBlueprint(w, sample(), { x: 30, z: 30 }, player).result).toBe('cost')
    expect(state(w)).toEqual(before)
  })
  it('E11 nur der Ankerpunkt braucht Baureichweite', () => {
    const w = newWorld()
    const far = { px: 30 * 4 + 40, pz: 30 * 4 + 2 }
    expect(placeBlueprint(w, sample({ size: { w: 4, d: 2 } }), { x: 30, z: 30 }, far).result).toBe('range')
    const near = placeBlueprint(newWorld(), sample(), { x: 30, z: 30 }, player)
    expect(near.result).toBe('ok')
  })
  it('E12 Rückgängig nimmt die ganze Baugruppe zurück und gibt die Kosten zurück', () => {
    const w = newWorld()
    const before = state(w)
    const r = placeBlueprint(w, sample(), { x: 30, z: 30 }, player)
    const record = recordBuild(w, r.first)
    expect(undoBlock(w, record)).toBeNull()
    expect(undoBuild(w, record).ok).toBe(true)
    expect(state(w)).toEqual(before)
  })
})

describe('Baugruppen: keine stille Außenverbindung', () => {
  it('E13 ein vorhandenes Band, das in die Gruppe zeigt, wird erkannt', () => {
    const w = newWorld()
    w.place({ kind: 'belt', x: 30, z: 29, rotation: 0, left: false }, aimAt({ kind: 'belt', x: 30, z: 29, rotation: 0, left: false }))
    const b: Blueprint = { ...sample({ size: { w: 1, d: 1 } }), buildings: [{ kind: 'belt', dx: 0, dz: 0, rotation: 0, left: false }] }
    const links = outsideLinks(w, groupPlacements(b, { x: 30, z: 30 }))
    expect(links.map((x) => x.x + ',' + x.z)).toEqual(['30,29'])
  })
  it('E13b ein Rohr, dessen Anschluss in die Gruppe zeigt, wird erkannt, ein seitliches nicht (D-80 A)', () => {
    const w = newWorld()
    const pipe = (x: number, z: number, rotation: number): Placement => ({ kind: 'pipe', x, z, rotation, left: false })
    expect(w.place(pipe(30, 29, 0), aimAt(pipe(30, 29, 0)))).toBe('ok')
    expect(w.place(pipe(31, 30, 1), aimAt(pipe(31, 30, 1)))).toBe('ok')
    const b: Blueprint = { ...sample({ size: { w: 1, d: 1 } }), buildings: [{ kind: 'pipe', dx: 0, dz: 0, rotation: 0, left: false }] }
    expect(outsideLinks(w, groupPlacements(b, { x: 30, z: 30 })).map((x) => x.x + ',' + x.z)).toEqual(['30,29'])
    // Turned a quarter, the group pipe faces the side pipe and no longer the one behind it.
    expect(outsideLinks(w, groupPlacements(rotateTimes(b, 1), { x: 30, z: 30 })).map((x) => x.x + ',' + x.z)).toEqual(['31,30'])
  })
  it('E14 ohne Nachbarn gibt es keine Verbindung', () => {
    const w = newWorld()
    const b = sample()
    expect(outsideLinks(w, groupPlacements(b, { x: 30, z: 30 }))).toEqual([])
  })
})

describe('Baugruppen: Erfassen', () => {
  it('E15 ganz im Rahmen wird erfasst, nur teilweise im Rahmen wird übersprungen', () => {
    const w = newWorld()
    const smelter = { kind: 'smelter' as const, x: 30, z: 30, rotation: 0, left: false }
    w.place(smelter, aimAt(smelter))
    w.setRecipe(w.at(30, 30)!, 'smelt_iron')
    w.inventory = { ...w.inventory, frame: 20, electric_motor: 10, plastic: 20 }
    const wafer = { kind: 'wafer_station' as const, x: 33, z: 30, rotation: 0, left: false }
    expect(w.place(wafer, aimAt(wafer))).toBe("ok")
    const cap = captureGroup(w, groupRect({ x: 30, z: 30 }, { x: 32, z: 31 }))
    expect(cap.buildings.length).toBe(1)
    expect(cap.buildings[0]).toMatchObject({ kind: 'smelter', dx: 0, dz: 0, settings: { recipe: 'smelt_iron' } })
    expect(cap.partial).toBe(0)
    const wide = captureGroup(w, groupRect({ x: 30, z: 30 }, { x: 34, z: 31 }))
    expect(wide.buildings.length).toBe(2)
    expect(wide.partial).toBe(0)
    const cut = captureGroup(w, groupRect({ x: 30, z: 30 }, { x: 33, z: 30 }))
    expect(cut.buildings.map((b) => b.kind)).toEqual(['smelter'])
    expect(cut.partial).toBe(1)
  })
  it('E16 Rechteck höchstens 16 × 16', () => {
    expect(groupRect({ x: 0, z: 0 }, { x: 40, z: 40 })).toEqual({ x0: 0, z0: 0, x1: 15, z1: 15 })
  })
})

describe('Baugruppen: Speicher', () => {
  const entry = (i: number) => ({ ...sample(), name: 'G' + i, buildings: [{ kind: 'belt', dx: 0, dz: 0, rotation: 0, left: false }] })
  it('E17 höchstens 32 gespeicherte Baugruppen', () => {
    expect(blueprintMaxGroups).toBe(32)
    expect(readBlueprints(JSON.stringify(Array.from({ length: 32 }, (_, i) => entry(i)))).groups.length).toBe(32)
    const over = readBlueprints(JSON.stringify(Array.from({ length: 33 }, (_, i) => entry(i))))
    expect(over.groups).toEqual([])
    expect(over.warning).not.toBe('')
  })
  it('E18 beschädigter Speicher lädt leer und mit einer Warnung', () => {
    expect(readBlueprints(null)).toEqual({ groups: [], warning: '' })
    const bad = readBlueprints('{kaputt')
    expect(bad.groups).toEqual([])
    expect(bad.warning).not.toBe('')
    const wrong = readBlueprints(JSON.stringify([{ nope: true }]))
    expect(wrong.groups).toEqual([])
    expect(wrong.warning).not.toBe('')
  })
})
