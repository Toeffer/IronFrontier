import { afterEach, describe, expect, it, vi } from 'vitest'
import { Factory, type Handoff } from '../../src/simulation/production'
import { SessionWorld } from '../../src/simulation/objectives'
import { directions, outPorts, type Building, type Port } from '../../src/simulation/world'
import { decode, encode } from '../../src/persistence/schema'
import { spawn } from '../../src/core/terrain'
import type { Bag, Kind } from '../../src/data/catalog'

// Enough for every machine, belt and storage of the layouts below (total 460 ≤ 500).
const stock: Bag = { iron_plate: 210, iron_rod: 90, copper_wire: 70, concrete: 40, steel_ingot: 50 }
const aim = (x: number, z: number) => ({ x, z, range: 0, px: 0, pz: 0 })

function put(w: Factory, kind: Kind, x: number, z: number, rotation = 0): Building {
  expect(w.place({ kind, x, z, rotation, left: false }, aim(x, z))).toBe('ok')
  return w.at(x, z)!
}
// A belt on the port's outside cell, then a storage behind it. Both face away from the port.
function attachPort(w: Factory, port: Port) {
  const [dx, dz] = directions[port.dir]
  put(w, 'belt', port.x + dx, port.z + dz, port.dir)
  return { port, storage: put(w, 'storage', port.x + 2 * dx, port.z + 2 * dz, port.dir) }
}
function attach(w: Factory, b: Building) {
  return outPorts(b).map((port) => attachPort(w, port))
}
function rich() {
  const w = new Factory()
  w.inventory = { ...stock }
  return w
}

describe('Mehrzellengebäude im Betrieb', () => {
  it.each([0, 1, 2, 3])(
    'Stahlwerk, Drehung %i: Stahl und Schlacke landen getrennt, Stahl = 2 × Schlacke',
    (r) => {
      const w = rich()
      put(w, 'generator', 40, 50)
      const b = put(w, 'steelworks', 30, 40, r)
      expect(w.setRecipe(b, 'make_steel')).toBe('ok')
      b.input = { iron_ingot: 20, coke: 10 }
      const [steel, slag] = attach(w, b)
      for (let i = 0; i < 1500; i++) w.step()
      expect(steel.port.item).toBe('steel_ingot')
      expect(slag.port.item).toBe('slag')
      expect(steel.storage.input).toEqual({ steel_ingot: 20 })
      expect(slag.storage.input).toEqual({ slag: 10 })
      expect(steel.storage.input.steel_ingot).toBe(2 * (slag.storage.input.slag ?? 0))
    },
  )

  it('Eingangsport nimmt Zutaten an, eine Seite ohne Port nicht', () => {
    const w = rich()
    put(w, 'generator', 40, 50)
    const b = put(w, 'steelworks', 30, 40, 0)
    expect(w.setRecipe(b, 'make_steel')).toBe('ok')
    const feed = put(w, 'belt', 30, 39, 0)
    feed.slots[1] = 'iron_ingot'
    const wrongSide = put(w, 'belt', 29, 40, 1)
    wrongSide.slots[1] = 'iron_ingot'
    for (let i = 0; i < 10; i++) w.step()
    expect(b.input).toEqual({ iron_ingot: 1 })
    expect(feed.slots[1]).toBeNull()
    expect(wrongSide.slots[1]).toBe('iron_ingot')
  })

  it('ohne Abnehmer am Schlackenausgang stoppt das Stahlwerk, nach Anschluss läuft es weiter', () => {
    const w = rich()
    put(w, 'generator', 40, 50)
    const b = put(w, 'steelworks', 30, 40, 0)
    expect(w.setRecipe(b, 'make_steel')).toBe('ok')
    const [steelPort, slagPort] = outPorts(b)
    attachPort(w, steelPort)
    const refill = () => {
      b.input = { iron_ingot: 20, coke: 20 }
    }
    for (let i = 0; i < 3000; i++) {
      refill()
      w.step()
    }
    expect(b.output.slag).toBe(20)
    expect(b.job).toBeNull()
    expect(w.status(b)).toBe('Ausgang ohne Anschluss')
    const produced = w.produced.steel_ingot ?? 0
    attachPort(w, slagPort)
    for (let i = 0; i < 1000; i++) {
      refill()
      w.step()
    }
    expect(w.produced.steel_ingot ?? 0).toBeGreaterThan(produced)
    expect(w.stored.slag ?? 0).toBeGreaterThan(0)
  })

  it('angeschlossener, aber voller Ausgang bleibt bei „Output blockiert“', () => {
    const w = rich()
    put(w, 'generator', 40, 50)
    const b = put(w, 'smelter', 30, 40, 0)
    expect(w.setRecipe(b, 'smelt_iron')).toBe('ok')
    // The belt faces an empty cell: it takes two items and never moves them on.
    put(w, 'belt', 30, 41, 0)
    for (let i = 0; i < 1000; i++) {
      b.input = { iron_ore: 20 }
      w.step()
    }
    expect(b.output.iron_ingot).toBe(20)
    expect(w.status(b)).toBe('Output blockiert')
  })

  it.each([0, 1, 2, 3])(
    'Montageanlage, Drehung %i: Motoren verlassen nur über den Ausgangsport',
    (r) => {
      const w = rich()
      put(w, 'generator', 40, 50)
      const b = put(w, 'assembler', 44, 40, r)
      expect(w.setRecipe(b, 'make_motor')).toBe('ok')
      b.input = { rotor: 1, stator: 1, cable: 1 }
      const [out] = attach(w, b)
      // handoffs are rebuilt every transfer step, so collect the distinct objects.
      const seen = new Set<Handoff>()
      for (let i = 0; i < 600; i++) {
        w.step()
        for (const h of w.handoffs) if (h.from === b) seen.add(h)
      }
      const [motor] = [...seen]
      expect(seen.size).toBe(1)
      expect(motor).toMatchObject({ item: 'electric_motor', direction: out.port.dir })
      expect(out.storage.input).toEqual({ electric_motor: 1 })
    },
  )
})

describe('2×2-Gebäude über Speichern und Laden', () => {
  // Steelworks and assembler in every rotation, each pair with its own generator.
  function build() {
    const w = new SessionWorld()
    w.inventory = { ...stock }
    for (let r = 0; r < 4; r++) {
      const x0 = 10 + 12 * r
      put(w, 'generator', x0 + 5, 17)
      const steel = put(w, 'steelworks', x0, 12, r)
      expect(w.setRecipe(steel, 'make_steel')).toBe('ok')
      steel.input = { iron_ingot: 20, coke: 10 }
      attach(w, steel)
      const motor = put(w, 'assembler', x0, 24, r)
      expect(w.setRecipe(motor, 'make_motor')).toBe('ok')
      motor.input = { rotor: 1, stator: 1, cable: 1 }
      attach(w, motor)
    }
    return w
  }
  function unlockAll() {
    vi.spyOn(SessionWorld.prototype, 'canBuild').mockReturnValue(true)
    vi.spyOn(SessionWorld.prototype, 'canUseRecipe').mockReturnValue(true)
  }
  afterEach(() => vi.restoreAllMocks())

  it('ist nach 10.000 Ticks bei gleichem Ablauf byteweise identisch', () => {
    unlockAll()
    const run = () => {
      const w = build()
      for (let i = 0; i < 10000; i++) w.step()
      return encode(w, spawn)
    }
    expect(run()).toBe(run())
  }, 60000)

  it('Speichern bei Tick 5000 und Laden ergibt nach 10.000 Ticks denselben Stand', () => {
    unlockAll()
    const continuous = build()
    for (let i = 0; i < 10000; i++) continuous.step()
    const expected = JSON.parse(encode(continuous, spawn))

    const first = build()
    for (let i = 0; i < 5000; i++) first.step()
    const restored = decode(encode(first, spawn)).world
    for (let i = 0; i < 5000; i++) restored.step()
    expect(JSON.parse(encode(restored, spawn))).toEqual(expected)
  }, 60000)

  it('lehnt Stahlwerke ohne Freischaltung beim Laden ab', () => {
    unlockAll()
    const save = encode(build(), spawn)
    vi.restoreAllMocks()
    expect(() => decode(save)).toThrow('Gebäudetyp oder Freischaltung')
  })
})
