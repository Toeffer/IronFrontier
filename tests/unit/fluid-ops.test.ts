import { describe, expect, it } from 'vitest'
import { items, limits, type Bag, type Kind } from '../../src/data/catalog'
import { addFluid, type FluidBag } from '../../src/data/fluids'
import { implemented } from '../../src/data/tech'
import { spawn, WIDTH } from '../../src/core/terrain'
import { decode, encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'
import { Factory } from '../../src/simulation/production'
import type { Building, Placement } from '../../src/simulation/world'

const stocked: Bag = Object.fromEntries(items.map((k) => [k, 1000]))

// Places through place() so the holder fields exist as in a real game.
function put(w: Factory, kind: Kind, x: number, z: number, rotation = 0): Building {
  const p: Placement = { kind, x, z, rotation, left: false }
  w.inventory = { ...stocked }
  expect(w.place(p, { x, z, range: 0, px: 0, pz: 0 })).toBe('ok')
  return w.at(x, z)!
}

const at = (x: number, z: number) => z * WIDTH + x

// Non-water fluid in buildings and on the ground: this is what demolish and setRecipe must keep.
function held(w: Factory) {
  const sum: FluidBag = {}
  for (const b of w.sorted()) {
    addFluid(sum, b.fluid ?? {})
    addFluid(sum, b.job?.fluid ?? {})
  }
  for (const bag of w.spills.values()) addFluid(sum, bag)
  delete sum.water
  return sum
}

describe('Abriss: Fluid in Tanks oder auf dem Boden', () => {
  it('verschiebt 300 L in einen leeren Tank ohne Lache', () => {
    const w = new Factory()
    const a = put(w, 'tank', 10, 10)
    put(w, 'pipe', 10, 11)
    const b = put(w, 'tank', 10, 12)
    a.fluid = { crude_oil: 300_000 }
    w.inventory = {}
    expect(w.demolish(a.id, 0)).toBe('ok')
    expect(b.fluid).toEqual({ crude_oil: 300_000 })
    expect(w.spills.size).toBe(0)
  })

  it('lässt 300 L Rohöl auf die Zelle laufen, wenn der Zieltank Wasser hält', () => {
    const w = new Factory()
    const a = put(w, 'tank', 10, 10)
    put(w, 'pipe', 10, 11)
    const water = put(w, 'tank', 10, 12)
    a.fluid = { crude_oil: 300_000 }
    water.fluid = { water: 500_000 }
    w.inventory = {}
    expect(w.demolish(a.id, 0)).toBe('ok')
    expect(w.spills.get(at(10, 10))).toEqual({ crude_oil: 300_000 })
    expect(w.check({ kind: 'tank', x: 10, z: 10, rotation: 0, left: false }, { x: 10, z: 10, range: 0, px: 0, pz: 0 })).toBe('spill')
    expect(water.fluid).toEqual({ water: 500_000 })
  })

  it('füllt einen Tank mit 900 L bis 1000 L und lässt 200 L auslaufen', () => {
    const w = new Factory()
    const a = put(w, 'tank', 10, 10)
    put(w, 'pipe', 10, 11)
    const b = put(w, 'tank', 10, 12)
    a.fluid = { crude_oil: 300_000 }
    b.fluid = { crude_oil: 900_000 }
    w.inventory = {}
    expect(w.demolish(a.id, 0)).toBe('ok')
    expect(b.fluid).toEqual({ crude_oil: 1_000_000 })
    expect(w.spills.get(at(10, 10))).toEqual({ crude_oil: 200_000 })
  })

  it('lässt Wasser eines einzelnen Tanks versickern', () => {
    const w = new Factory()
    const t = put(w, 'tank', 10, 10)
    t.fluid = { water: 500_000 }
    w.inventory = {}
    expect(w.demolish(t.id, 0)).toBe('ok')
    expect(w.spills.size).toBe(0)
  })

  it('lässt den Puffer einer Ölpumpe auslaufen', () => {
    const w = new Factory()
    const pump = put(w, 'oil_pump', 79, 22)
    pump.fluid = { crude_oil: 1000 }
    w.inventory = {}
    expect(w.demolish(pump.id, 0)).toBe('ok')
    expect(w.spills.get(at(79, 22))).toEqual({ crude_oil: 1000 })
  })

  it('verteilt den Rest gleichmäßig auf die Grundfläche, der Rest zuerst', () => {
    const w = new Factory()
    const r = put(w, 'refinery', 30, 40)
    r.fluid = { heavy_oil: 10 }
    w.inventory = {}
    expect(w.demolish(r.id, 0)).toBe('ok')
    expect(w.spills.get(at(30, 40))).toEqual({ heavy_oil: 2 })
    expect(w.spills.get(at(31, 40))).toEqual({ heavy_oil: 1 })
    expect(w.spills.size).toBe(9)
  })

  it('erhält das Fluid beim Abriss', () => {
    const w = new Factory()
    const a = put(w, 'tank', 10, 10)
    put(w, 'pipe', 10, 11)
    const water = put(w, 'tank', 10, 12)
    a.fluid = { crude_oil: 300_000 }
    water.fluid = { water: 500_000 }
    const before = held(w)
    w.inventory = {}
    expect(w.demolish(a.id, 0)).toBe('ok')
    expect(held(w)).toEqual(before)
  })

  it('nutzt beim Abriss eines Tanks den getrennten leeren Netzteil', () => {
    const w = new Factory()
    const water = put(w, 'tank', 10, 9)
    const oil = put(w, 'tank', 10, 10)
    const empty = put(w, 'tank', 10, 11)
    water.fluid = { water: 500_000 }
    oil.fluid = { crude_oil: 300_000 }
    w.inventory = {}
    expect(w.demolitionQuote(oil.id, 0)).toMatchObject({ toTanks: { crude_oil: 300_000 }, spilled: {} })
    expect(w.demolish(oil.id, 0)).toBe('ok')
    expect(water.fluid).toEqual({ water: 500_000 })
    expect(empty.fluid).toEqual({ crude_oil: 300_000 })
  })
})

describe('Rezeptwechsel mit Fluid', () => {
  it('lehnt den Wechsel ohne Tankplatz mit drain ab und ändert nichts', () => {
    const w = new Factory()
    const r = put(w, 'refinery', 30, 40)
    r.recipe = 'refine_crude'
    r.fluid = { heavy_oil: 20_000 }
    w.inventory = {}
    expect(w.setRecipe(r, 'make_fuel')).toBe('drain')
    expect(r.recipe).toBe('refine_crude')
    expect(r.fluid).toEqual({ heavy_oil: 20_000 })
    expect(w.spills.size).toBe(0)
  })

  it('leert die Maschine in den Tank des Netzes und wechselt dann das Rezept', () => {
    const w = new Factory()
    const r = put(w, 'refinery', 30, 40)
    r.recipe = 'refine_crude'
    r.fluid = { heavy_oil: 20_000 }
    const tank = put(w, 'tank', 31, 39)
    const before = held(w)
    w.inventory = {}
    expect(w.setRecipe(r, 'make_fuel')).toBe('ok')
    expect(r.recipe).toBe('make_fuel')
    expect(r.fluid).toEqual({})
    expect(tank.fluid).toEqual({ heavy_oil: 20_000 })
    expect(held(w)).toEqual(before)
  })

  it('kündigt die vollständige Rückgewinnung an und bevorzugt die Tanks an den Rezeptports', () => {
    const w = new Factory()
    const r = put(w, 'refinery', 30, 40)
    r.recipe = 'refine_crude'
    r.job = { remaining: 150, consumed: {}, fluid: { crude_oil: 30_000 } }
    r.fluid = { light_oil: 10_000, heavy_oil: 5_000 }
    const heavy = put(w, 'tank', 32, 43)
    const light = put(w, 'tank', 30, 43)
    const crude = put(w, 'tank', 31, 39)
    w.inventory = {}
    expect(w.recipeChangeQuote(r, 'make_fuel')).toMatchObject({
      result: 'ok',
      toTanks: { crude_oil: 30_000, light_oil: 10_000, heavy_oil: 5_000 },
    })
    expect(crude.fluid).toEqual({})
    expect(w.setRecipe(r, 'make_fuel')).toBe('ok')
    expect(crude.fluid).toEqual({ crude_oil: 30_000 })
    expect(light.fluid).toEqual({ light_oil: 10_000 })
    expect(heavy.fluid).toEqual({ heavy_oil: 5_000 })
    expect(r.job).toBeNull()
    expect(w.spills.size).toBe(0)
  })

  it('schützt ein gefülltes Netz mit einem freien Tank vor einem anderen Medium', () => {
    const w = new Factory()
    const refinery = put(w, 'refinery', 30, 40)
    refinery.recipe = 'refine_crude'
    refinery.fluid = { heavy_oil: 5000 }
    const empty = put(w, 'tank', 32, 43)
    const water = put(w, 'tank', 32, 44)
    water.fluid = { water: 1000 }
    w.inventory = {}
    expect(w.recipeChangeQuote(refinery, 'make_fuel').result).toBe('drain')
    expect(w.setRecipe(refinery, 'make_fuel')).toBe('drain')
    expect(empty.fluid).toEqual({})
    expect(water.fluid).toEqual({ water: 1000 })
    expect(refinery.fluid).toEqual({ heavy_oil: 5000 })
  })

  it('behandelt mehrere leere Tanks am selben Netz als gemeinsame Medienreserve', () => {
    const w = new Factory()
    const refinery = put(w, 'refinery', 30, 40)
    refinery.recipe = 'refine_crude'
    refinery.fluid = { light_oil: 10_000, heavy_oil: 5000 }
    const a = put(w, 'tank', 31, 39)
    const b = put(w, 'tank', 31, 38)
    w.inventory = {}
    expect(w.setRecipe(refinery, 'make_fuel')).toBe('drain')
    expect([a.fluid, b.fluid]).toEqual([{}, {}])
    expect(refinery.fluid).toEqual({ light_oil: 10_000, heavy_oil: 5000 })
    expect(w.spills.size).toBe(0)
  })
})

describe('Reinigung', () => {
  const spill = (w: Factory, ml: number) => w.spills.set(at(10, 10), { crude_oil: ml })

  it('braucht Kalkstein als Bindemittel', () => {
    const w = new Factory()
    spill(w, 300_000)
    w.inventory = {}
    expect(w.clean(10, 10, 0)).toBe('binder')
    expect(w.spills.get(at(10, 10))).toEqual({ crude_oil: 300_000 })
  })

  it('bindet mit 5 Kalkstein 100 L und lässt 200 L zurück', () => {
    const w = new Factory()
    spill(w, 300_000)
    w.inventory = { limestone: 5 }
    expect(w.clean(10, 10, 0)).toBe('ok')
    expect(w.spills.get(at(10, 10))).toEqual({ crude_oil: 200_000 })
    expect(w.inventory.limestone ?? 0).toBe(0)
  })

  it('entfernt die Lache mit genug Kalkstein und verbraucht ceil(L/20)', () => {
    const w = new Factory()
    spill(w, 300_000)
    w.inventory = { limestone: 20 }
    expect(w.clean(10, 10, 0)).toBe('ok')
    expect(w.spills.has(at(10, 10))).toBe(false)
    expect(w.inventory.limestone).toBe(5)
  })

  it('reinigt nur in Reichweite und meldet fehlende Lachen', () => {
    const w = new Factory()
    spill(w, 300_000)
    w.inventory = { limestone: 20 }
    expect(w.clean(10, 10, limits.interact + 1)).toBe('range')
    expect(w.clean(11, 10, 0)).toBe('missing')
  })
})

describe('Ventil, Filter und Ablassmodus', () => {
  it('stellt das Ventil auf offen und zu und lehnt Tanks ab', () => {
    const w = new Factory()
    const v = put(w, 'valve', 10, 10)
    const t = put(w, 'tank', 10, 12)
    expect(w.setValve(v, false)).toBe('ok')
    expect(v.open).toBe(false)
    expect(w.setValve(t, false)).toBe('missing')
  })

  it('setzt den Filter nur am Ventil ohne anderes Fluid', () => {
    const w = new Factory()
    const v = put(w, 'valve', 10, 10)
    v.fluid = { crude_oil: 100 }
    expect(w.setFilter(v, 'water')).toBe('valve')
    expect(w.setFilter(v, null)).toBe('ok')
    expect(v.filter).toBeNull()
    v.fluid = {}
    expect(w.setFilter(v, 'water')).toBe('ok')
    expect(v.filter).toBe('water')
  })

  it('schaltet den Ablassmodus am Tank und lehnt Ventile ab', () => {
    const w = new Factory()
    const t = put(w, 'tank', 10, 10)
    const v = put(w, 'valve', 10, 12)
    expect(w.setDrain(t, true)).toBe('ok')
    expect(t.drain).toBe(true)
    expect(w.setDrain(v, true)).toBe('missing')
  })
})

describe('Netzstatus', () => {
  it('zeigt Wasser und 60 L/min am Tank nach einem Tick', () => {
    const w = new Factory()
    put(w, 'generator', 77, 34)
    put(w, 'water_pump', 75, 36, 1)
    put(w, 'pipe', 76, 36, 1)
    const t = put(w, 'tank', 77, 36, 1)
    w.step()
    expect(t.fluid).toEqual({ water: 100 })
    const status = w.fluidStatus(t)
    expect(status).toHaveLength(1)
    expect(status[0].medium).toBe('water')
    expect(status[0].mixed).toBe(false)
    expect(status[0].perMinute).toBeCloseTo(60)
  })
})

describe('Netzstatus ohne Nachbarn', () => {
  it('zeigt für ein Ventil ohne Rohr kein Netz und den Zustand Offen', () => {
    const w = new Factory()
    const v = put(w, 'valve', 10, 10)
    expect(w.fluidStatus(v)).toEqual([])
    expect(w.status(v)).toBe('Offen')
  })
})

describe('Speicherformat: Lachen', () => {
  function world() {
    const w = new SessionWorld()
    w.researched = [...implemented]
    w.inventory = { steel_plate: 10 }
    return w
  }
  function placeIn(w: SessionWorld, x: number, z: number) {
    expect(w.place({ kind: 'pipe', x, z, rotation: 1, left: false }, { x, z, range: 5, px: x * 4 - 1, pz: z * 4 + 2 })).toBe('ok')
  }

  it('speichert und lädt Lachen', () => {
    const w = world()
    w.spills.set(at(10, 10), { crude_oil: 300_000, heavy_oil: 5_000 })
    w.spills.set(at(12, 8), { acid: 1 })
    const back = decode(encode(w, spawn)).world
    expect(back.spills).toEqual(w.spills)
  })

  it('lehnt Lachen unter Gebäuden, mit Wasser, doppelt oder auf unbebaubarem Boden ab', () => {
    const w = world()
    placeIn(w, 21, 40)
    const o = JSON.parse(encode(w, spawn))
    const withSpills = (spills: unknown[]) => JSON.stringify({ ...o, spills })
    expect(() => decode(withSpills([{ x: 21, z: 40, fluid: { crude_oil: 100 } }]))).toThrow()
    expect(() => decode(withSpills([{ x: 10, z: 10, fluid: { water: 100 } }]))).toThrow()
    expect(() => decode(withSpills([{ x: 10, z: 10, fluid: { crude_oil: 100 } }, { x: 10, z: 10, fluid: { crude_oil: 100 } }]))).toThrow()
    expect(() => decode(withSpills([{ x: 0, z: 0, fluid: { crude_oil: 100 } }]))).toThrow()
    expect(() => decode(withSpills([{ x: 10, z: 10, fluid: { crude_oil: 100 } }]))).not.toThrow()
  })

  it('speichert und lädt eine Spielerposition in der Ostregion', () => {
    const pose = { x: 300, y: 2, z: 30, yaw: 0, pitch: 0 }
    const back = decode(encode(world(), pose)).pose
    expect(back.x).toBe(300)
    expect(back.z).toBe(30)
  })

  it('lädt einen Stand ohne Feld spills als leer', () => {
    const o = JSON.parse(encode(world(), spawn))
    delete o.spills
    expect(decode(JSON.stringify(o)).world.spills.size).toBe(0)
  })
})
