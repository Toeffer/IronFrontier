import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'
import { spawn } from '../../src/core/terrain'
import type { Kind, Tech } from '../../src/data/catalog'
import { decode, encode } from '../../src/persistence/schema'
import { bankSpec } from '../../src/simulation/energy'
import type { SessionWorld } from '../../src/simulation/objectives'
import type { Building } from '../../src/simulation/world'

const v4 = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../fixtures/saves/v4-030-phase-a.json'), 'utf8')

// The player stands outside the footprint of every size, so 2 × 2 and 3 × 3 machines can be placed.
const aim = (x: number, z: number) => ({ x, z, range: 5, px: x * 4 - 2, pz: z * 4 - 2 })
// Saves validate the research chain, so the V0.7 techs follow the full V0.6 chain of the v12 save.
const v12 = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../fixtures/saves/v12-110-regional-supply.json'), 'utf8')
const chain = JSON.parse(v12).researched as Tech[]

// Won phase-A world with the V0.7 techs researched, so storage banks and alloy machines can be placed.
function world() {
  const w = decode(v4).world
  w.researched = [...chain, 'advanced_alloys', 'grid_storage', 'nuclear_fuel', 'fission']
  w.inventory = { iron_plate: 400, iron_rod: 400, copper_wire: 400, concrete: 100, steel_beam: 200, steel_plate: 200, frame: 200, cable: 300, electric_motor: 50, controller: 50, battery: 100, coal: 20 }
  return w
}
function place(w: SessionWorld, kind: Kind, x: number, z: number): Building {
  expect(w.place({ kind, x, z, rotation: 0, left: false }, aim(x, z))).toBe('ok')
  return w.at(x, z)!
}
// Places n buildings of a kind in the 9x9 window around a centre; the first free cells win.
function spots(w: SessionWorld, kind: Kind, n: number, cx: number, cz: number) {
  const out: Building[] = []
  for (let dz = -4; dz <= 4 && out.length < n; dz++)
    for (let dx = -4; dx <= 4 && out.length < n; dx++) {
      const x = cx + dx,
        z = cz + dz
      if (w.place({ kind, x, z, rotation: 0, left: false }, aim(x, z)) === 'ok') out.push(w.at(x, z)!)
    }
  expect(out.length).toBe(n)
  return out
}
// One pole at the centre of the window; generators and the other buildings are placed around it and linked to it.
function net(w: SessionWorld, generators: number, others: Kind[]) {
  const pole = place(w, 'power_pole', 50, 45)
  const gens = spots(w, 'coal_generator', generators, 50, 45)
  const machines = others.map((kind) => spots(w, kind, 1, 50, 45)[0])
  for (const b of [...gens, ...machines]) expect(w.connect(b.id, pole.id, 5)).toBe('ok')
  return { gens, machines }
}
function fuelled(g: Building) {
  return (g.burn ?? 0) > 0 || (g.input.coal ?? 0) > 0
}

// Dispatch decisions are read after a step: grid() and powered() show the plan the last tick used.
// D-57 prefix: ten 4 MW labs fit 40 MW, so the oldest ten run and the newest is shed; the coal burns.
it('ohne Speicher und mit Priorität 5 läuft ein überlastetes Netz mit den ältesten Verbrauchern, der neueste wird abgeworfen', () => {
  const w = world()
  const { gens, machines } = net(w, 1, Array<Kind>(11).fill('research_lab'))
  const [g] = gens
  g.input.coal = 30
  for (let i = 0; i < 300; i++) {
    w.step()
    machines.forEach((m, n) => expect(w.powered(m)).toBe(n < 10))
  }
  expect(w.grid(g)).toMatchObject({ load: 44, capacity: 40, served: 40, shed: 4, running: true })
  expect(g.input.coal).toBe(27)
})

// D-57 prefix: the labs run in id order as far as the fuelled capacity reaches (10 per generator, all 11 at 80 MW).
it('mit Priorität 5 ohne Speicher läuft in jedem Tick so viel wie die brennenden Generatoren tragen, in Reihenfolge', () => {
  const w = world()
  const { gens, machines } = net(w, 2, Array<Kind>(11).fill('research_lab'))
  gens[0].input.coal = 30
  gens[1].input.coal = 5
  const seen = new Set<number>()
  for (let tick = 0; tick < 3000; tick++) {
    // Served labs, on the state the tick starts from: 4 MW each within the fuelled capacity, at most all 11.
    const served = Math.min(11, Math.floor((40 * gens.filter(fuelled).length) / 4))
    seen.add(served)
    w.step()
    machines.forEach((m, n) => expect(w.powered(m)).toBe(n < served))
  }
  expect([...seen].sort()).toEqual([10, 11])
})

it('Priorität: die erste nicht passende Klasse und alle späteren werden abgeschaltet', () => {
  const w = world()
  const { gens, machines } = net(w, 1, ['alloy_foundry', 'battery_factory', 'cooling_station'])
  const [foundry, factory, cooler] = machines
  gens[0].input.coal = 30
  foundry.gridPriority = 1
  factory.gridPriority = 5
  cooler.gridPriority = 9
  w.step()
  // 30 MW fits 40 MW; 30 + 20 does not, so class 5 and the class 9 that would still fit are shed.
  expect(w.powered(foundry)).toBe(true)
  expect(w.powered(factory)).toBe(false)
  expect(w.powered(cooler)).toBe(false)
  expect(w.grid(gens[0])).toMatchObject({ load: 60, capacity: 40, served: 30, shed: 30 })
})

it('Priorität: mit zwei Generatoren (80 MW) laufen alle drei Klassen', () => {
  const w = world()
  const { gens, machines } = net(w, 2, ['alloy_foundry', 'battery_factory', 'cooling_station'])
  for (const g of gens) g.input.coal = 30
  machines[0].gridPriority = 1
  machines[1].gridPriority = 5
  machines[2].gridPriority = 9
  w.step()
  for (const m of machines) expect(w.powered(m)).toBe(true)
  expect(w.grid(gens[0])).toMatchObject({ capacity: 80, served: 60, shed: 0 })
})

it('Speicher: Überschuss lädt höchstens 40 MW mit 90 kJ je MW·Tick, Defizit entlädt höchstens 40 MW mit 100 kJ', () => {
  const w = world()
  const { gens, machines } = net(w, 1, ['storage_bank'])
  const [bank] = machines
  gens[0].input.coal = 100
  w.step()
  expect(w.grid(bank)).toMatchObject({ charged: 40, discharged: 0 })
  expect(bank.charge).toBe(40 * 90)

  // Without a generator the bank alone serves 40 MW of load (alloy foundry 30 + cooling station 10).
  const w2 = world()
  const second = net(w2, 1, ['storage_bank', 'alloy_foundry', 'cooling_station'])
  const [bank2, alloy, cooler] = second.machines
  second.gens[0].input.coal = undefined
  alloy.gridPriority = 1
  cooler.gridPriority = 1
  bank2.charge = bankSpec.capacity
  w2.step()
  expect(w2.grid(bank2)).toMatchObject({ served: 40, discharged: 40 })
  expect(bank2.charge).toBe(bankSpec.capacity - 40 * 100)
  expect(w2.powered(alloy)).toBe(true)
  expect(w2.powered(cooler)).toBe(true)
})

it('Speicher: Energiebilanz über 6000 Ticke ist ganzzahlig, die Ladung bleibt zwischen 0 und Kapazität', () => {
  const w = world()
  const { gens, machines } = net(w, 1, ['alloy_foundry', 'battery_factory', 'storage_bank'])
  const [alloy, factory, bank] = machines
  gens[0].input.coal = 100
  alloy.gridPriority = 1
  factory.gridPriority = 5
  let gained = 0,
    lost = 0,
    charged = 0,
    discharged = 0
  for (let tick = 0; tick < 6000; tick++) {
    const before = bank.charge!
    w.step()
    const after = bank.charge!,
      plan = w.grid(bank)!
    expect(plan.charged).toBeLessThanOrEqual(bankSpec.rate)
    expect(plan.discharged).toBeLessThanOrEqual(bankSpec.rate)
    expect(Number.isInteger(after)).toBe(true)
    expect(after).toBeGreaterThanOrEqual(0)
    expect(after).toBeLessThanOrEqual(bankSpec.capacity)
    if (after > before) gained += after - before
    else lost += before - after
    charged += plan.charged
    discharged += plan.discharged
  }
  expect(charged).toBeGreaterThan(0)
  expect(discharged).toBeGreaterThan(0)
  expect(gained).toBe(90 * charged)
  expect(lost).toBe(100 * discharged)
})

it('Speicher: ohne Kohle und unter 100 kJ entsteht keine Energie, die Klasse wird abgeschaltet', () => {
  const w = world()
  const { gens, machines } = net(w, 1, ['alloy_foundry', 'battery_factory', 'storage_bank'])
  const [alloy, factory, bank] = machines
  gens[0].input.coal = undefined
  alloy.gridPriority = 1
  factory.gridPriority = 1
  bank.charge = 50
  for (let i = 0; i < 10; i++) {
    w.step()
    expect(w.powered(alloy)).toBe(false)
    expect(w.grid(bank)).toMatchObject({ served: 0, discharged: 0 })
  }
  expect(bank.charge).toBe(50)
})

it('Speicher: lädt nie über die Kapazität hinaus', () => {
  const w = world()
  const { gens, machines } = net(w, 1, ['storage_bank'])
  const [bank] = machines
  gens[0].input.coal = 100
  bank.charge = bankSpec.capacity - 100
  w.step()
  expect(bank.charge).toBe(bankSpec.capacity - 10)
  w.step()
  expect(bank.charge).toBe(bankSpec.capacity - 10)
})

it('Schwarzstart: die Speicherbank allein versorgt Priorität 1, die Klasse fällt in dem Tick ab, in dem die Energie fehlt', () => {
  const w = world()
  const { gens, machines } = net(w, 1, ['battery_factory', 'storage_bank'])
  const [factory, bank] = machines
  factory.gridPriority = 1
  // Switching on needs a minute of the 20 MW load (20 × 600 × 100 kJ); then the class stays on while 2000 kJ are left.
  bank.charge = 1_200_000
  for (let i = 0; i < 601; i++) {
    const before = bank.charge!,
      can = before >= 2000
    // 20 MW needs 2000 kJ in the tick: the bank gives min(40 MW, floor(charge / 100)) MW.
    w.step()
    expect(w.powered(factory)).toBe(can)
    expect(bank.charge).toBe(before - (can ? 2000 : 0))
  }
  expect(bank.charge).toBe(0)
  expect(gens[0].burn).toBe(0)
  expect(gens[0].input.coal).toBeUndefined()
})

it('Kohle: ein Netz ohne Last brennt, um die Speicherbank zu laden; bei voller Bank brennt nichts', () => {
  const w = world()
  const { gens, machines } = net(w, 1, ['storage_bank'])
  const [bank] = machines
  gens[0].input.coal = 5
  w.step()
  expect(gens[0].input.coal).toBe(4)
  expect(gens[0].burn).toBe(99)
  expect(bank.charge).toBe(40 * 90)

  const full = world()
  const second = net(full, 1, ['storage_bank'])
  second.gens[0].input.coal = 5
  second.machines[0].charge = bankSpec.capacity
  for (let i = 0; i < 300; i++) full.step()
  expect(second.gens[0].input.coal).toBe(5)
  expect(second.gens[0].burn).toBe(0)
  expect(second.machines[0].charge).toBe(bankSpec.capacity)
})

it('Speicherstand mitten im Lauf: nach dem Laden stimmen Ladung, Priorität und Ticke über 3000 Ticke überein', () => {
  const w = world()
  const { gens, machines } = net(w, 1, ['alloy_foundry', 'battery_factory', 'storage_bank'])
  const [alloy, factory, bank] = machines
  // A saved generator holds at most limits.fuel (30) coal.
  gens[0].input.coal = 30
  alloy.gridPriority = 1
  // Priority 5 stays unset: a save drops it, and the default is the same class.
  for (let i = 0; i < 1000; i++) w.step()
  // The save keeps inventory within 500 items; the stock was only needed for placing.
  w.inventory = {}
  const copy = decode(encode(w, spawn)).world
  const at = (b: Building) => copy.at(b.x, b.z)!
  expect(at(bank).charge).toBe(bank.charge)
  expect(at(alloy).gridPriority).toBe(1)
  expect(at(factory).gridPriority).toBeUndefined()
  for (let i = 0; i < 3000; i++) {
    w.step()
    copy.step()
    expect(w.powered(alloy)).toBe(copy.powered(at(alloy)))
    expect(w.powered(factory)).toBe(copy.powered(at(factory)))
    expect(w.grid(bank)).toEqual(copy.grid(at(bank)))
    expect(bank.charge).toBe(at(bank).charge)
    expect(gens[0].burn).toBe(at(gens[0]).burn)
  }
  expect(JSON.parse(encode(copy, spawn))).toEqual(JSON.parse(encode(w, spawn)))
})

it('Hysterese: eine 30-MW-Klasse wird nicht im Takt ein- und ausgeschaltet, sondern nach einer Minute Speicher wieder zugeschaltet', () => {
  const w = world()
  const { gens, machines } = net(w, 1, ['alloy_foundry', 'research_lab', 'alloy_foundry', 'storage_bank'])
  const [alloy, lab, last] = machines
  gens[0].input.coal = 200
  alloy.gridPriority = 1
  lab.gridPriority = 5
  last.gridPriority = 9
  const on: boolean[] = []
  for (let tick = 0; tick < 12000; tick++) {
    w.step()
    on.push(w.powered(last))
  }
  // 6 MW surplus charges 540 kJ a tick until 24 MW × 600 ticks × 100 kJ = 1,440,000 kJ is stored (tick 2667, counted from 0).
  const firstOn = on.indexOf(true)
  expect(firstOn).toBeGreaterThanOrEqual(2666)
  expect(firstOn).toBeLessThanOrEqual(2668)
  const runs: { on: boolean; length: number }[] = []
  for (const state of on) {
    const last = runs[runs.length - 1]
    if (last && last.on === state) last.length++
    else runs.push({ on: state, length: 1 })
  }
  // Every complete on-period lasts the stored energy: 1,440,000 kJ at 2400 kJ a tick.
  const complete = runs.slice(1, -1).filter((r) => r.on)
  expect(complete.length).toBeGreaterThanOrEqual(3)
  for (const r of complete) {
    expect(r.length).toBeGreaterThanOrEqual(599)
    expect(r.length).toBeLessThanOrEqual(601)
  }
  for (const r of runs.slice(1, -1).filter((x) => !x.on)) expect(r.length).toBeGreaterThanOrEqual(2665)
  expect(runs.filter((r) => r.on).length).toBeLessThanOrEqual(4)
})

it('Halten: eine laufende Klasse fährt die Bank bis leer und wartet dann erneut auf eine Minute Speicher', () => {
  const w = world()
  const { machines } = net(w, 0, ['alloy_foundry', 'storage_bank'])
  const [alloy, bank] = machines
  alloy.gridPriority = 1
  // One minute of the 30 MW class: 30 × 600 × 100 kJ.
  bank.charge = 1_800_000
  for (let i = 0; i < 600; i++) {
    w.step()
    expect(w.powered(alloy)).toBe(true)
  }
  expect(bank.charge).toBe(0)
  w.step()
  expect(w.powered(alloy)).toBe(false)
  bank.charge = 1_799_999
  w.step()
  expect(w.powered(alloy)).toBe(false)
  bank.charge = 1_800_000
  w.step()
  expect(w.powered(alloy)).toBe(true)
})

it('Halten über das Speichern: eine gehaltene Klasse läuft nach dem Laden wie im Original weiter (3000 Ticke)', () => {
  const w = world()
  const { machines } = net(w, 0, ['alloy_foundry', 'storage_bank'])
  const [alloy, bank] = machines
  alloy.gridPriority = 1
  bank.charge = 1_800_000
  for (let i = 0; i < 300; i++) w.step()
  // 900,000 kJ left is less than a minute of the class, so only the keep rule holds it on.
  expect(w.powered(alloy)).toBe(true)
  expect(bank.charge).toBe(900_000)
  // The save keeps inventory within 500 items; the stock was only needed for placing.
  w.inventory = {}
  const saved = JSON.parse(encode(w, spawn))
  // The wired network (lowest id: the pole, last served consumer: the alloy foundry) and the fixture's local network.
  expect(saved.grid).toContainEqual([expect.any(Number), 1, expect.any(Number)])
  expect(saved.grid).toHaveLength(2)
  expect(() => decode(JSON.stringify({ ...saved, grid: [[1.5, 1, 22]] }))).toThrow('Netz')
  expect(() => decode(JSON.stringify({ ...saved, grid: [[1, 10, 22]] }))).toThrow('Netz')
  const copy = decode(encode(w, spawn)).world
  const at = (b: Building) => copy.at(b.x, b.z)!
  for (let i = 0; i < 3000; i++) {
    w.step()
    copy.step()
    expect(w.powered(alloy)).toBe(copy.powered(at(alloy)))
    expect(bank.charge).toBe(at(bank).charge)
  }
  expect(JSON.parse(encode(copy, spawn))).toEqual(JSON.parse(encode(w, spawn)))
})
