import { describe, expect, it } from 'vitest'
import { items, recipes, type Bag, type Item, type Kind, type Recipe } from '../../src/data/catalog'
import { pumpFluid as fluidOfPump, type Fluid } from '../../src/data/fluids'
import { traceCause } from '../../src/simulation/inspector'
import { alternatives, plan } from '../../src/simulation/planner'
import { Factory } from '../../src/simulation/production'
import { statistics } from '../../src/simulation/statistics'
import {
  directions,
  toWorld,
  type Aim,
  type Building,
  type Placement,
  type Result,
} from '../../src/simulation/world'

const stocked: Bag = Object.fromEntries(items.map((k) => [k, 1000]))

// Places through place() so the holder fields (fluid, open, drain) exist as in a real game.
function put(w: Factory, kind: Kind, x: number, z: number, rotation = 0, left = false): Building {
  const p: Placement = { kind, x, z, rotation, left }
  w.inventory = { ...stocked }
  expect(w.place(p, { x, z, range: 0, px: 0, pz: 0 })).toBe('ok')
  return w.at(x, z)!
}

function refinery(w: Factory, x: number, z: number, rotation = 0): Building {
  const b = put(w, 'refinery', x, z, rotation)
  b.recipe = 'refine_crude'
  return b
}

function run(w: Factory, n: number) {
  for (let i = 0; i < n; i++) w.step()
}

function ids(net: { endpoints: { b: Building }[] }) {
  return net.endpoints.map((e) => e.b.id)
}

function networkOf(w: Factory, id: number) {
  return w.fluidNetworks().find((net) => net.endpoints.some((e) => e.b.id === id))
}

function fluidTotal(w: Factory) {
  let sum = 0
  for (const b of w.sorted()) {
    for (const ml of Object.values(b.fluid ?? {})) sum += ml
    for (const ml of Object.values(b.job?.fluid ?? {})) sum += ml
  }
  return sum
}

// Flow tests put pumps on fixed cells beside their pipes; the deposit rule for pumps is tested in terrain-east.test.ts.
class Field extends Factory {
  check(p: Placement, a: Aim): Result {
    const r = super.check(p, a)
    return r === 'ore' && fluidOfPump[p.kind] ? 'ok' : r
  }
  protected pumpFluid(b: Building): Fluid | null {
    return fluidOfPump[b.kind] ?? null
  }
}

describe('Rohrnetz: Topologie', () => {
  it('verbindet eine gerade Rohrkette von der Pumpe bis zum Tank', () => {
    const w = new Field()
    put(w, 'water_pump', 10, 10)
    put(w, 'pipe', 10, 11)
    put(w, 'tank', 10, 12)
    expect(w.fluidNetworks()).toHaveLength(1)
    expect(ids(w.fluidNetworks()[0])).toEqual([1, 2, 2, 3, 3])
    expect(w.fluidNetworks()[0].tanks.map((t) => t.id)).toEqual([3])
  })

  it('verbindet einen linken Rohrbogen auf der linken Seite, nicht auf der rechten', () => {
    const w = new Field()
    const curve = put(w, 'pipe_curve', 20, 20, 0, true)
    const left = put(w, 'pipe', 19, 20, 1)
    const right = put(w, 'pipe', 21, 20, 3)
    const net = networkOf(w, curve.id)!
    expect(ids(net)).toContain(left.id)
    expect(ids(net)).not.toContain(right.id)
  })

  it('verbindet ein T-Stück an allen drei Seiten', () => {
    const w = new Field()
    const tee = put(w, 'pipe_tee', 30, 30)
    const back = put(w, 'pipe', 30, 29)
    const left = put(w, 'pipe', 29, 30, 1)
    const right = put(w, 'pipe', 31, 30, 3)
    expect(ids(networkOf(w, tee.id)!)).toEqual(expect.arrayContaining([back.id, left.id, right.id]))
  })

  it('verbindet ein quer liegendes Rohr nicht', () => {
    const w = new Field()
    const pump = put(w, 'water_pump', 10, 10)
    put(w, 'pipe', 10, 11, 1)
    expect(networkOf(w, pump.id)).toBeUndefined()
  })

  // Anchor 40,40 keeps clear of the station cell at 29,31.
  it.each([
    [0, [41, 39]],
    [1, [39, 41]],
    [2, [41, 43]],
    [3, [43, 41]],
  ])('verbindet den Fluideingang der Raffinerie in Drehung %i', (rotation, [x, z]) => {
    const w = new Field()
    const r = refinery(w, 40, 40, rotation)
    const pipe = put(w, 'pipe', x, z, rotation)
    const net = networkOf(w, r.id)!
    expect(ids(net)).toContain(pipe.id)
    expect(net.endpoints.some((e) => e.b === r && e.port === 0)).toBe(true)
  })

  it('verbindet zwei Maschinen, deren Anschlüsse sich berühren, ohne Rohr', () => {
    const w = new Field()
    const a = refinery(w, 30, 30)
    const b = refinery(w, 29, 33)
    expect(ids(networkOf(w, a.id)!)).toContain(b.id)
  })
})

describe('Rohrnetz: Transport', () => {
  it('bewegt gepufferte Pumpenflüssigkeit in den Raffinerieeingang, höchstens 200 mL je Tick', () => {
    const w = new Field()
    // Unpowered, so the pump does not refill its buffer while the test drains it.
    const pump = put(w, 'oil_pump', 31, 27)
    pump.fluid = { crude_oil: 1000 }
    put(w, 'pipe', 31, 28)
    put(w, 'pipe', 31, 29)
    const r = refinery(w, 30, 30)
    for (let i = 1; i <= 5; i++) {
      w.step()
      expect(r.fluid?.crude_oil).toBe(200 * i)
      for (const net of w.fluidNetworks()) expect(net.moved).toBeLessThanOrEqual(200)
    }
    expect(pump.fluid).toEqual({})
  })

  it('begrenzt zwei volle Pumpen auf einem Netz auf 200 mL je Tick', () => {
    const w = new Field()
    const p1 = put(w, 'oil_pump', 31, 27)
    const tank = put(w, 'tank', 31, 28)
    const p2 = put(w, 'oil_pump', 31, 29, 2)
    p1.fluid = { crude_oil: 1000 }
    p2.fluid = { crude_oil: 1000 }
    const before = fluidTotal(w)
    w.step()
    expect(w.fluidNetworks()[0].moved).toBe(200)
    expect(tank.fluid).toEqual({ crude_oil: 200 })
    expect(fluidTotal(w)).toBe(before)
  })
})

describe('Rohrnetz: Tanks', () => {
  it('füllt einen Tank mit Überschuss bis zur Kapazität', () => {
    const w = new Field()
    const pump = put(w, 'oil_pump', 31, 27)
    const tank = put(w, 'tank', 31, 28)
    pump.fluid = { crude_oil: 1000 }
    tank.fluid = { crude_oil: 1_000_000 - 100 }
    w.step()
    expect(tank.fluid).toEqual({ crude_oil: 1_000_000 })
    expect(pump.fluid).toEqual({ crude_oil: 900 })
  })

  it('gibt Tankinhalt bei Fehlbedarf ab', () => {
    const w = new Field()
    const tank = put(w, 'tank', 31, 28)
    put(w, 'pipe', 31, 29)
    const r = refinery(w, 30, 30)
    tank.fluid = { crude_oil: 5000 }
    w.step()
    expect(tank.fluid).toEqual({ crude_oil: 4800 })
    expect(r.fluid).toEqual({ crude_oil: 200 })
  })

  it('leert einen Tank im Entleerungsmodus in einen anderen Tank', () => {
    const w = new Field()
    const source = put(w, 'tank', 31, 28)
    source.drain = true
    put(w, 'pipe', 31, 29)
    const target = put(w, 'tank', 31, 30)
    source.fluid = { crude_oil: 1000 }
    w.step()
    expect(source.fluid).toEqual({ crude_oil: 800 })
    expect(target.fluid).toEqual({ crude_oil: 200 })
  })
})

describe('Rohrnetz: Medium', () => {
  it('erkennt gemischte Tanks und bewegt nichts', () => {
    const w = new Field()
    const a = put(w, 'tank', 31, 28)
    const b = put(w, 'tank', 31, 29)
    a.fluid = { crude_oil: 500 }
    b.fluid = { water: 500 }
    w.step()
    const net = w.fluidNetworks()[0]
    expect(net.mixed).toBe(true)
    expect(net.moved).toBe(0)
    expect(net.medium).toBeNull()
    expect(a.fluid).toEqual({ crude_oil: 500 })
    expect(b.fluid).toEqual({ water: 500 })
  })

  it('lässt eine Quelle eines zweiten Fluids warten, solange das Netz das erste führt', () => {
    const w = new Field()
    const oil = put(w, 'oil_pump', 31, 27)
    const tank = put(w, 'tank', 31, 28)
    const water = put(w, 'water_pump', 31, 29, 2)
    oil.fluid = { crude_oil: 1000 }
    water.fluid = { water: 1000 }
    w.step()
    expect(w.fluidNetworks()[0].medium).toBe('crude_oil')
    expect(tank.fluid).toEqual({ crude_oil: 200 })
    expect(water.fluid).toEqual({ water: 1000 })
  })
})

describe('Rohrnetz: Ventil', () => {
  // Pump, pipe, valve, pipe, refinery in a row along z.
  function line(w: Factory) {
    const pump = put(w, 'oil_pump', 31, 26)
    pump.fluid = { crude_oil: 1000 }
    put(w, 'pipe', 31, 27)
    const valve = put(w, 'valve', 31, 28)
    put(w, 'pipe', 31, 29)
    const r = refinery(w, 30, 30)
    return { pump, valve, r }
  }

  it('lässt Fluid einen Tick nach dem Eingang und einen Tick später am Ausgang erscheinen', () => {
    const w = new Field()
    const { valve, r } = line(w)
    w.step()
    expect(valve.fluid).toEqual({ crude_oil: 200 })
    expect(r.fluid).toEqual({})
    w.step()
    expect(valve.fluid).toEqual({})
    expect(r.fluid).toEqual({ crude_oil: 200 })
  })

  it('sperrt ein geschlossenes Ventil', () => {
    const w = new Field()
    const { pump, valve, r } = line(w)
    valve.open = false
    run(w, 10)
    expect(pump.fluid).toEqual({ crude_oil: 1000 })
    expect(r.fluid).toEqual({})
  })

  it('filtert andere Fluide aus', () => {
    const w = new Field()
    const { pump, valve, r } = line(w)
    valve.filter = 'water'
    run(w, 10)
    expect(pump.fluid).toEqual({ crude_oil: 1000 })
    expect(r.fluid).toEqual({})
  })

  it('fließt nicht von vorn nach hinten', () => {
    const w = new Field()
    const buffer = put(w, 'tank', 31, 26)
    put(w, 'pipe', 31, 27)
    const valve = put(w, 'valve', 31, 28)
    const front = put(w, 'tank', 31, 29)
    front.drain = true
    front.fluid = { crude_oil: 1000 }
    run(w, 10)
    expect(valve.fluid).toEqual({})
    expect(buffer.fluid ?? {}).toEqual({})
    expect(front.fluid).toEqual({ crude_oil: 1000 })
  })
})

describe('Maschinen mit Fluidrezept', () => {
  it('gibt aus einer Maschine ohne Rezept kein Fluid ab, auch wenn Inhalt liegt', () => {
    const w = new Field()
    const a = put(w, 'refinery', 30, 30)
    a.fluid = { crude_oil: 5000 }
    const out = toWorld(a, 0, 2)
    const [dx, dz] = directions[0]
    const pipe = put(w, 'pipe', out.x + dx, out.z + dz)
    const tank = put(w, 'tank', pipe.x + dx, pipe.z + dz)
    expect(ids(networkOf(w, a.id)!)).toContain(tank.id)
    w.step()
    expect(a.fluid).toEqual({ crude_oil: 5000 })
    expect(tank.fluid ?? {}).toEqual({})
  })

  it('startet mit Strom und 30 L Rohöl und liefert 20 L Leichtöl und 10 L Schweröl', () => {
    const w = new Field()
    put(w, 'generator', 25, 25)
    const r = refinery(w, 30, 30)
    r.fluid = { crude_oil: 30000 }
    w.step()
    expect(r.job?.fluid).toEqual({ crude_oil: 30000 })
    expect(r.fluid ?? {}).toEqual({})
    run(w, 310)
    expect(r.job).toBeNull()
    expect(r.fluid).toEqual({ light_oil: 20000, heavy_oil: 10000 })
  })

  it('blockiert bei zwei vollen Chargen am Ausgang und startet keine dritte', () => {
    const w = new Field()
    put(w, 'generator', 25, 25)
    const r = refinery(w, 30, 30)
    r.fluid = { crude_oil: 90000 }
    run(w, 700)
    expect(r.fluid).toEqual({ light_oil: 40000, heavy_oil: 20000, crude_oil: 30000 })
    expect(r.job).toBeNull()
    expect(w.status(r)).toBe('Fluidausgang blockiert')
    run(w, 300)
    expect(r.fluid).toEqual({ light_oil: 40000, heavy_oil: 20000, crude_oil: 30000 })
  })
})

describe('Fluidrezepte in Planung und Statistik', () => {
  it('berücksichtigt alle dreizehn Fluidrezepte in Planung und Statistik', () => {
    const fluidIds = (Object.keys(recipes) as Recipe[]).filter(
      (id) => Object.keys(recipes[id].fluidIn).length || Object.keys(recipes[id].fluidOut).length,
    )
    // V0.8 (D-58) adds grow_biomass and treat_water, D-100 fill_canister und fill_canister_fuel, D-105 fill_refrigerant.
    expect(fluidIds).toHaveLength(13)
    // Ohne Alternative plant der Planer das Rezept von selbst; mit Alternative (D-100: zwei Kanisterrezepte) auf Wahl.
    const choices = alternatives()
    for (const id of fluidIds) for (const item of Object.keys(recipes[id].output) as Item[]) {
      const pick = choices[item]?.includes(id) ? { [item]: id } : {}
      expect(plan(item, 1, pick).machines.some((m) => m.recipe === id)).toBe(true)
    }
    expect(plan('fuel', 10, { heavy_oil: 'recover_residue' }).machines.map((m) => m.recipe)).toContain('recover_residue')
    const w = new Field()
    const spots = [
      [10, 10],
      [20, 20],
      [30, 30],
      [40, 40],
      [10, 20],
      [20, 30],
      [44, 20],
      [50, 40],
      [30, 10],
      [44, 44],
      [50, 10],
      [56, 30],
      [20, 10],
    ]
    fluidIds.forEach((id, i) => {
      put(w, recipes[id].machine, spots[i][0], spots[i][1]).recipe = id
    })
    expect(statistics(w, 600).recipes.map((r) => r.recipe)).toEqual(fluidIds)
  })
})

it('ein einzelner blockierter Nebenausgang hält weitere Chargen an und lässt sich entstauen', () => {
  const w = new Field()
  put(w, 'generator', 31, 25)
  put(w, 'oil_pump', 31, 27)
  const refinery = put(w, 'refinery', 30, 28)
  refinery.recipe = 'refine_crude'
  const light = put(w, 'tank', 30, 31)
  run(w, 1700)
  expect(w.status(refinery)).toBe('Fluidausgang blockiert')
  expect(refinery.fluid?.heavy_oil).toBe(20_000)
  expect(light.fluid).toEqual({ light_oil: 40_000 })
  const heavy = put(w, 'tank', 32, 31)
  run(w, 800)
  expect(heavy.fluid?.heavy_oil).toBeGreaterThan(20_000)
  expect(light.fluid?.light_oil).toBeGreaterThan(40_000)
})

it('Ursache suchen folgt Fluiden: fehlende Zuleitung und voller Fluidausgang (D-80 A)', () => {
  const dry = new Field()
  put(dry, 'generator', 25, 25)
  const r = refinery(dry, 30, 30)
  run(dry, 2)
  expect(dry.status(r)).toBe('Wartet auf Fluid')
  const t = traceCause(dry, r)
  expect(t.end).toBe('cause')
  expect(t.steps.map((s) => s.note)).toEqual(['Wartet auf Rohöl → keine Zuleitung für Rohöl angeschlossen'])
  // A pump on the crude port is followed; it delivers, so the refinery is short of a faster supply, not of a pipe.
  const fed = new Field()
  put(fed, 'generator', 31, 25)
  const pump = put(fed, 'oil_pump', 31, 27)
  const busy = put(fed, 'refinery', 30, 28)
  busy.recipe = 'refine_crude'
  run(fed, 2)
  expect(fed.status(busy)).toBe('Wartet auf Fluid')
  expect(traceCause(fed, busy).steps.map((s) => s.building.id)).toEqual([busy.id, pump.id])
  // Blocked by-product with nothing behind its port: the refinery itself is the cause.
  run(fed, 1700)
  put(fed, 'tank', 30, 31)
  run(fed, 1700)
  expect(fed.status(busy)).toBe('Fluidausgang blockiert')
  const blocked = traceCause(fed, busy)
  expect(blocked.steps.at(-1)!.note).toBe('Fluidausgang voll → Rohr zu einem Abnehmer oder Tank anschließen')
})

describe('Pumpen', () => {
  it('fördert mit Strom 100 mL je Tick bis 1 L', () => {
    const w = new Field()
    put(w, 'generator', 25, 25)
    const pump = put(w, 'oil_pump', 31, 27)
    run(w, 1)
    expect(pump.fluid).toEqual({ crude_oil: 100 })
    run(w, 20)
    expect(pump.fluid).toEqual({ crude_oil: 1000 })
    expect(w.status(pump)).toBe('Puffer voll')
  })

  it('fördert ohne Strom nichts', () => {
    const w = new Field()
    const pump = put(w, 'oil_pump', 31, 27)
    run(w, 10)
    expect(pump.fluid).toEqual({})
  })
})

it('ein Brennstofflager filtert den Eingang und entleert sich am getrennten Ausgang', () => {
  const w = new Field()
  const source = put(w, 'tank', 30, 30)
  const storage = put(w, 'fuel_storage', 30, 31)
  const target = put(w, 'tank', 30, 32)
  source.fluid = { water: 5000 }
  run(w, 10)
  expect(storage.fluid).toEqual({})
  expect(source.fluid).toEqual({ water: 5000 })
  source.fluid = { fuel: 5000 }
  run(w, 30)
  expect(storage.fluid).toEqual({ fuel: 5000 })
  expect(target.fluid).toEqual({})
  expect(w.setDrain(storage, true)).toBe('ok')
  run(w, 30)
  expect(target.fluid).toEqual({ fuel: 5000 })
  expect(storage.fluid).toEqual({})
})

it('eine aktive Raffineriecharge übersteht Stromausfall und liefert nach der Wiederkehr', () => {
  const w = new Field()
  const power = put(w, 'generator', 31, 25)
  const refinery = put(w, 'refinery', 30, 28)
  refinery.recipe = 'refine_crude'
  refinery.fluid = { crude_oil: 30_000 }
  run(w, 51)
  expect(refinery.job?.remaining).toBe(250)
  w.inventory = {}
  expect(w.demolish(power.id, 0)).toBe('ok')
  run(w, 500)
  expect(refinery.job?.remaining).toBe(250)
  expect(refinery.job?.fluid).toEqual({ crude_oil: 30_000 })
  put(w, 'generator', 31, 25)
  run(w, 250)
  expect(refinery.fluid).toEqual({ light_oil: 20_000, heavy_oil: 10_000 })
})

describe('Erhaltung und Determinismus', () => {
  it('erhält die Gesamtmenge in einem geschlossenen System über 1000 Ticks', () => {
    const w = new Field()
    const buffer = put(w, 'tank', 31, 26)
    put(w, 'pipe', 31, 27)
    const tank = put(w, 'tank', 31, 28)
    put(w, 'valve', 31, 29)
    refinery(w, 30, 30)
    tank.fluid = { crude_oil: 5000 }
    buffer.fluid = {}
    const before = fluidTotal(w)
    for (let i = 0; i < 1000; i++) {
      w.step()
      expect(fluidTotal(w)).toBe(before)
    }
  })

  it('ergibt bei gleicher Welt nach 2000 Ticks gleiche Gebäude', () => {
    const build = () => {
      const w = new Field()
      put(w, 'generator', 25, 25)
      put(w, 'oil_pump', 31, 25)
      put(w, 'pipe', 31, 26)
      put(w, 'tank', 31, 27)
      put(w, 'valve', 31, 28)
      refinery(w, 30, 29)
      return w
    }
    const a = build(),
      b = build()
    run(a, 2000)
    run(b, 2000)
    expect(JSON.stringify(a.sorted())).toBe(JSON.stringify(b.sorted()))
    const r = a.sorted().find((x) => x.kind === 'refinery')!
    expect(r.fluid?.light_oil).toBe(40000)
    expect(a.status(r)).toBe('Fluidausgang blockiert')
  })
})
