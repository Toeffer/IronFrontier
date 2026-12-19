import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { buildable, spawn, WIDTH } from '../../src/core/terrain'
import { goal, items, limits, type Kind } from '../../src/data/catalog'
import { fluidLimits, fluids } from '../../src/data/fluids'
import { followUps } from '../../src/data/follow-up'
import { implemented } from '../../src/data/tech'
import { decode, encode, MAX_BYTES } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'
import { entryBytes, saveReserve, type Placement } from '../../src/simulation/world'

// D-81 A: a world the build check accepts must save and load again. V0.9.13 accepted the 4097th belt and wrote a
// 594 kB file that decode() rejected with "Gebäudeliste".
const belt = (x: number, z: number): Placement => ({ kind: 'belt', x, z, rotation: 0, left: false })
const far = { px: -50, pz: -50 }
const aim = (p: Placement, player = far) => ({ x: p.x, z: p.z, range: 1, ...player })

function world() {
  const w = new SessionWorld()
  w.researched = [...implemented]
  w.delivered = { ...goal }
  w.completedFollowUps = followUps.slice(0, 2).map((f) => f.id)
  return w
}
// Free cells where a belt passes the cell rules (deposits included); a refusal for the limits still counts as free.
const open = (w: SessionWorld, x: number, z: number) =>
  buildable(x, z) && !w.at(x, z) && ['ok', 'cost', 'full', 'saveSize'].includes(w.check(belt(x, z), aim(belt(x, z))))
function* cells(w: SessionWorld) {
  for (let z = 0; z < WIDTH; z++) for (let x = 0; x < WIDTH; x++) if (open(w, x, z)) yield { x, z }
}
// Places kind on free cells until n buildings stand or the check refuses; returns the first refusal.
function fill(w: SessionWorld, n: number, kind: Kind = 'belt') {
  for (const { x, z } of cells(w)) {
    if (w.buildings.size >= n) return 'ok'
    w.inventory = { iron_plate: 400, iron_rod: 100 }
    const r = w.place({ ...belt(x, z), kind }, aim(belt(x, z)))
    if (r === 'full' || r === 'saveSize') return r
    expect(r).toBe('ok')
  }
  return 'ok'
}
const reload = (w: SessionWorld) => decode(encode(w, spawn)).world
// A free cell with its east neighbour free; the player stands two cells north of it.
function pair(w: SessionWorld) {
  for (const c of cells(w))
    if (c.x + 1 < WIDTH && open(w, c.x + 1, c.z) && c.z >= 2) return c
  throw Error('kein freies Paar')
}

// 4096 belts, farthest cells from the start first, so the cells around the player stay free for the browser test.
const fixture = new URL('../fixtures/saves/v23-0914-limit-4096.json', import.meta.url)
function limitWorld() {
  const w = world(),
    from = (c: { x: number; z: number }) => Math.hypot(c.x * 4 + 2 - spawn.x, c.z * 4 + 2 - spawn.z)
  for (const c of [...cells(w)].sort((a, b) => from(b) - from(a) || a.z - b.z || a.x - b.x).slice(0, limits.buildings)) {
    w.inventory = { iron_plate: 10 }
    expect(w.place(belt(c.x, c.z), aim(belt(c.x, c.z)))).toBe('ok')
  }
  w.inventory = { iron_plate: 50 }
  return w
}

it.skipIf(!process.env.IRON_FRONTIER_LIMIT_FIXTURE)('erzeugt die Grenzwelt mit 4096 Bändern', { timeout: 60000 }, () => {
  writeFileSync(fixture, encode(limitWorld(), spawn) + '\n', { flag: 'wx' })
})

describe('Speichergrenzen (D-81 A)', () => {
  it('A10 Grenzwelt-Fixture: 4096 Bänder, freier Platz am Start, ein weiteres Band abgelehnt', { timeout: 60000 }, () => {
    const raw = readFileSync(fixture, 'utf8')
    expect(JSON.parse(raw)).toEqual(JSON.parse(encode(limitWorld(), spawn)))
    const w = decode(raw).world,
      x = Math.floor(spawn.x / 4),
      z = Math.floor(spawn.z / 4) + 2
    expect(w.buildings.size).toBe(limits.buildings)
    expect(w.at(x, z)).toBeUndefined()
    expect(w.place(belt(x, z), aim(belt(x, z)))).toBe('full')
  })

  it('A01 4095 Gebäude und ein Einzelbau: 4096, Speichern und Laden gelingen', { timeout: 60000 }, () => {
    const w = world()
    fill(w, limits.buildings - 1)
    const { x, z } = cells(w).next().value!
    w.inventory = { iron_plate: 10 }
    expect(w.place(belt(x, z), aim(belt(x, z)))).toBe('ok')
    expect(w.buildings.size).toBe(4096)
    const loaded = reload(w)
    expect(loaded.buildings.size).toBe(4096)
    expect(JSON.parse(encode(loaded, spawn))).toEqual(JSON.parse(encode(w, spawn)))
  })

  it('A02 4096 Gebäude und ein weiterer Bau: abgelehnt, Welt unverändert und speicherbar (früher 4097. Band)', { timeout: 60000 }, () => {
    const w = world()
    fill(w, limits.buildings)
    const { x, z } = cells(w).next().value!
    w.inventory = { iron_plate: 10 }
    const before = encode(w, spawn)
    expect(w.check(belt(x, z), aim(belt(x, z)))).toBe('full')
    expect(w.place(belt(x, z), aim(belt(x, z)))).toBe('full')
    expect(encode(w, spawn)).toBe(before)
    expect(reload(w).buildings.size).toBe(4096)
    expect(w.free('belt')).toBe(0)
  })

  it('A03 4095 Gebäude und Linie oder Baugruppe mit zwei Gebäuden: ganz abgelehnt, Bestände und IDs gleich', { timeout: 60000 }, () => {
    const w = world()
    fill(w, limits.buildings - 1)
    const c = pair(w),
      ps = [belt(c.x, c.z), belt(c.x + 1, c.z)],
      player = { px: c.x * 4 + 4, pz: c.z * 4 - 6 }
    w.inventory = { iron_plate: 10 }
    const before = encode(w, spawn),
      next = w.nextId
    expect(w.checkLine(ps, player)).toEqual(['ok', 'full'])
    expect(w.placeLine(ps, player)).toEqual({ result: 'full', index: 1 })
    expect(w.checkGroup(ps, c, player)).toEqual(['ok', 'full'])
    expect(w.placeGroup(ps, c, player)).toEqual({ result: 'full', index: 1 })
    expect(encode(w, spawn)).toBe(before)
    expect(w.nextId).toBe(next)
    expect(w.free('belt')).toBe(1)
  })

  it('A04 Abriss an der Grenze gibt den Platz frei, der Neubau belegt ihn wieder', { timeout: 60000 }, () => {
    const w = world()
    fill(w, limits.buildings)
    const last = [...w.buildings.values()].at(-1)!
    w.inventory = {}
    expect(w.demolish(last.id, 1)).toBe('ok')
    expect(w.buildings.size).toBe(4095)
    expect(w.place(belt(last.x, last.z), aim(belt(last.x, last.z)))).toBe('ok')
    expect(w.buildings.size).toBe(4096)
    const { x, z } = cells(w).next().value!
    expect(w.place(belt(x, z), aim(belt(x, z)))).toBe('full')
    expect(reload(w).buildings.size).toBe(4096)
  })

  it('A05 Stromleitungen: die 4096. wird gezogen, die 4097. abgelehnt; 4097 im Spielstand werden abgewiesen', { timeout: 120000 }, () => {
    const w = world()
    // Blocks of 6 × 6 poles: every pair is within the 32 m wire reach, and classic poles take any number of wires.
    const poles: number[][] = []
    for (let bz = 0; bz + 6 <= WIDTH && poles.length < 8; bz += 6)
      for (let bx = 0; bx + 6 <= WIDTH && poles.length < 8; bx += 6) {
        const block = []
        for (let z = bz; z < bz + 6; z++) for (let x = bx; x < bx + 6; x++) block.push({ x, z })
        if (!block.every((c) => open(w, c.x, c.z))) continue
        poles.push(
          block.map((c) => {
            const p: Placement = { kind: 'power_pole', x: c.x, z: c.z, rotation: 0, left: false }
            w.inventory = { iron_plate: 100, iron_rod: 100, copper_wire: 100 }
            expect(w.place(p, aim(p))).toBe('ok')
            return w.nextId - 1
          }),
        )
      }
    let refused = ''
    for (const block of poles)
      for (let i = 0; i < block.length && !refused; i++)
        for (let j = i + 1; j < block.length && !refused; j++) {
          w.inventory = { copper_wire: 10 }
          const r = w.connect(block[i], block[j], 1)
          if (r !== 'ok') refused = r
        }
    expect(refused).toBe('lineLimit')
    expect(w.lines).toHaveLength(limits.lines)
    w.inventory = {}
    const raw = encode(w, spawn)
    expect(decode(raw).world.lines).toHaveLength(limits.lines)
    const over = JSON.parse(raw)
    over.lines.push([poles[7][0], poles[7][35]])
    expect(() => decode(JSON.stringify(over))).toThrow('Leitung')
  })

  it('A06 Netzeinträge: höchstens einer je Netz, 4096 geladen, 4097 abgewiesen', () => {
    const w = world()
    const o = JSON.parse(encode(w, spawn))
    o.grid = Array.from({ length: limits.networks }, (_, i) => [i + 1, 5, 1])
    expect(() => decode(JSON.stringify(o))).not.toThrow()
    o.grid.push([limits.networks + 1, 5, 1])
    expect(() => decode(JSON.stringify(o))).toThrow('Netz')
  })

  it('A07 volle Puffer, volle Lager und Lachen auf allen freien Zellen bleiben unter 5 MiB und laden', { timeout: 120000 }, () => {
    const w = world()
    const longest = [...items].sort((a, b) => b.length - a.length)[0]
    fill(w, 500, 'buffer')
    fill(w, 1000, 'storage')
    expect(fill(w, limits.buildings, 'buffer')).toBe('saveSize')
    expect([...w.buildings.values()].filter((b) => b.kind === 'buffer').length).toBeGreaterThan(800)
    expect(['full', 'saveSize']).toContain(fill(w, limits.buildings))
    for (const b of w.buildings.values()) {
      if (b.kind === 'buffer') b.queue = Array(limits.transit).fill(longest)
      if (b.kind === 'storage') b.input = Object.fromEntries(items.map((k) => [k, 4]))
    }
    const fluid = [...fluids].filter((f) => f !== 'water').sort((a, b) => b.length - a.length)[0]
    for (let z = 0; z < WIDTH; z++)
      for (let x = 0; x < WIDTH; x++) if (buildable(x, z) && !w.at(x, z)) w.spills.set(z * WIDTH + x, { [fluid]: fluidLimits.tank })
    w.inventory = {}
    const heaviest = (kind: Kind) => JSON.stringify([...w.buildings.values()].find((b) => b.kind === kind))
    expect(heaviest('buffer').length).toBeLessThanOrEqual(entryBytes('buffer'))
    expect(heaviest('storage').length).toBeLessThanOrEqual(entryBytes('storage'))
    const raw = encode(w, spawn),
      bytes = new TextEncoder().encode(raw).length
    expect(w.saveBytes()).toBeLessThanOrEqual(MAX_BYTES - saveReserve)
    expect(bytes).toBeLessThanOrEqual(MAX_BYTES)
    expect(decode(raw).world.buildings.size).toBe(w.buildings.size)
  })

  it('A09 jeder Gebäudeeintrag aller Fixture-Spielstände bleibt unter seiner Obergrenze', () => {
    const dir = new URL('../fixtures/saves/', import.meta.url)
    let n = 0
    for (const name of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
      const o = JSON.parse(readFileSync(new URL(name, dir), 'utf8'))
      for (const b of o.buildings ?? []) {
        expect(JSON.stringify(b).length, name + ' ' + b.kind).toBeLessThanOrEqual(entryBytes(b.kind))
        n++
      }
    }
    expect(n).toBeGreaterThan(1000)
  })

  it('A08 übergroße Datei aus V0.9.13 wird mit Anzahl abgewiesen, nicht abgeschnitten', () => {
    const w = world()
    const o = JSON.parse(encode(w, spawn))
    o.buildings = Array(limits.buildings + 1).fill(o.buildings[0] ?? {})
    expect(() => decode(JSON.stringify(o))).toThrow('Gebäudeliste · 4097 von höchstens 4096 Gebäuden')
  })
})
