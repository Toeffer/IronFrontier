import { describe, expect, it } from 'vitest'
import {
  World,
  accepts,
  footprint,
  outPorts,
  type Placement,
} from '../../src/simulation/world'
import type { Kind } from '../../src/data/catalog'

const aim = (x: number, z: number, px = 0, pz = 0) => ({ x, z, range: 0, px, pz })
const piece = (kind: Kind, x: number, z: number, rotation = 0): Placement => ({
  kind,
  x,
  z,
  rotation,
  left: false,
})
function rich() {
  const w = new World()
  w.inventory = { iron_plate: 200, iron_rod: 100, copper_wire: 100, concrete: 40, steel_ingot: 50 }
  return w
}
// Every (cell, side) pair that accepts an item, in world coordinates.
function acceptedPairs(b: Placement) {
  const pairs: number[][] = []
  for (const c of footprint(b))
    for (let side = 0; side < 4; side++) if (accepts(b, c.x, c.z, side)) pairs.push([c.x, c.z, side])
  return pairs
}
// Rotation by +90 degrees around the footprint centre (30.5, 40.5) for anchor (30, 40).
const turn = ([x, z]: number[]) => [30.5 + (z - 40.5), 40.5 - (x - 30.5)]
const key = (rows: unknown[][]) => rows.map((r) => JSON.stringify(r)).sort()

describe('2×2-Footprint und Ports', () => {
  it('belegt die vier Zellen ab der kleinsten Ecke und 1×1 nur eine', () => {
    expect(footprint(piece('steelworks', 30, 40, 2))).toEqual([
      { x: 30, z: 40 },
      { x: 31, z: 40 },
      { x: 30, z: 41 },
      { x: 31, z: 41 },
    ])
    expect(footprint(piece('belt', 30, 40))).toEqual([{ x: 30, z: 40 }])
  })

  it('Stahlwerk, Drehung 0: Eingänge hinten, Ausgänge vorn', () => {
    const b = piece('steelworks', 30, 40, 0)
    expect(acceptedPairs(b)).toEqual([
      [30, 40, 2],
      [31, 40, 2],
    ])
    expect(outPorts(b)).toEqual([
      { x: 30, z: 41, dir: 0, item: 'steel_ingot' },
      { x: 31, z: 41, dir: 0, item: 'slag' },
    ])
  })

  it('Stahlwerk, Drehung 1: lokal hinten liegt nun westlich, Ausgänge zeigen nach Osten', () => {
    const b = piece('steelworks', 30, 40, 1)
    expect(acceptedPairs(b)).toEqual([
      [30, 40, 3],
      [30, 41, 3],
    ])
    expect(outPorts(b)).toEqual([
      { x: 31, z: 41, dir: 1, item: 'steel_ingot' },
      { x: 31, z: 40, dir: 1, item: 'slag' },
    ])
  })

  it('Montageanlage, Drehung 0: drei Eingänge und ein Ausgang vorn rechts', () => {
    const b = piece('assembler', 30, 40, 0)
    expect(acceptedPairs(b)).toEqual([
      [30, 40, 2],
      [30, 40, 3],
      [31, 40, 2],
    ])
    expect(outPorts(b)).toEqual([{ x: 31, z: 41, dir: 0 }])
  })

  it.each(['steelworks', 'assembler'] as const)(
    '%s: eine Drehung um +1 dreht Ports um die Mitte und erhöht ihre Seite um 1',
    (kind) => {
      for (let r = 0; r < 4; r++) {
        const a = piece(kind, 30, 40, r),
          b = piece(kind, 30, 40, (r + 1) % 4)
        const rotated = acceptedPairs(a).map(([x, z, side]) => {
          const [tx, tz] = turn([x, z])
          return [tx, tz, (side + 1) % 4]
        })
        expect(key(acceptedPairs(b))).toEqual(key(rotated))
        const outs = outPorts(a).map((p) => {
          const [tx, tz] = turn([p.x, p.z])
          return { x: tx, z: tz, dir: (p.dir + 1) % 4, item: p.item }
        })
        expect(outPorts(b)).toEqual(outs)
      }
    },
  )
})

describe('Platzierung und Abriss von 2×2-Gebäuden', () => {
  it.each([
    [30, 40],
    [31, 40],
    [30, 41],
    [31, 41],
  ])('2×2 über belegter Zelle %i,%i ist belegt', (cx, cz) => {
    const w = rich()
    expect(w.place(piece('belt', cx, cz), aim(cx, cz))).toBe('ok')
    expect(w.check(piece('steelworks', 30, 40), aim(30, 40))).toBe('occupied')
  })

  it('ragt die Fläche aus dem Baugebiet, ist der Baugrund ungeeignet', () => {
    const w = rich()
    expect(w.check(piece('steelworks', 56, 40), aim(56, 40))).toBe('ground')
    expect(w.check(piece('steelworks', 6, 40), aim(6, 40))).toBe('ground')
    expect(w.check(piece('steelworks', 30, 56), aim(30, 56))).toBe('ground')
  })

  it('deckt ein Erzfeld eine Zelle ab, ist der Standort ungeeignet', () => {
    const w = rich()
    expect(w.check(piece('steelworks', 23, 30), aim(23, 30))).toBe('ore')
  })

  it('Spieler im Footprint blockiert, Spieler außerhalb nicht', () => {
    const w = rich()
    expect(w.check(piece('steelworks', 30, 40), aim(30, 40, 121, 161))).toBe('player')
    expect(w.check(piece('steelworks', 30, 40), aim(30, 40, 0, 0))).toBe('ok')
  })

  it('Abriss gibt alle vier Zellen frei und erstattet die volle Ausgabe', () => {
    const w = rich()
    const before = { ...w.inventory }
    expect(w.place(piece('steelworks', 30, 40), aim(30, 40))).toBe('ok')
    const b = w.at(31, 41)!
    expect(w.demolish(b.id, 0)).toBe('ok')
    for (const [x, z] of [
      [30, 40],
      [31, 40],
      [30, 41],
      [31, 41],
    ])
      expect(w.at(x, z)).toBeUndefined()
    expect(w.inventory).toEqual(before)
  })
})

describe('3×3-Footprint und Ports der Chemieanlage', () => {
  it('belegt neun Zellen ab der kleinsten Ecke', () => {
    const cells = footprint(piece('chemical_plant', 30, 40))
    expect(cells).toHaveLength(9)
    expect(cells[0]).toEqual({ x: 30, z: 40 })
    expect(cells[8]).toEqual({ x: 32, z: 42 })
  })

  // The centre cell (31, 41) is fixed; in-port is one cell back from centre on the left, out-port two cells forward.
  it.each([
    [0, { x: 30, z: 41, side: 3 }, { x: 30, z: 42, dir: 0 }],
    [1, { x: 31, z: 42, side: 0 }, { x: 32, z: 42, dir: 1 }],
    [2, { x: 32, z: 41, side: 1 }, { x: 32, z: 40, dir: 2 }],
    [3, { x: 31, z: 40, side: 2 }, { x: 30, z: 40, dir: 3 }],
  ])('Drehung %i: Wareneingang und Warenausgang', (rotation, input, output) => {
    const b = piece('chemical_plant', 30, 40, rotation)
    expect(acceptedPairs(b)).toEqual([[input.x, input.z, input.side]])
    expect(outPorts(b)).toEqual([{ x: output.x, z: output.z, dir: output.dir }])
  })

  it('Chemieanlage ist 3×3 platzierbar und belegt alle neun Zellen', () => {
    const w = new World()
    w.inventory = { steel_beam: 30, frame: 20, electric_motor: 6, cable: 30, concrete: 10 }
    expect(w.place(piece('chemical_plant', 30, 40), aim(30, 40))).toBe('ok')
    for (let z = 40; z < 43; z++) for (let x = 30; x < 33; x++) expect(w.at(x, z)).toBeDefined()
  })

  it('Fluid-only-Kinds nehmen am Warenverkehr nicht teil', () => {
    for (const kind of ['pipe', 'pipe_tee', 'tank'] as const) {
      const b = piece(kind, 30, 40)
      expect(outPorts(b)).toEqual([])
      for (let side = 0; side < 4; side++) expect(accepts(b, 30, 40, side)).toBe(false)
    }
  })
})
