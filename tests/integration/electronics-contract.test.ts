import { readFileSync, writeFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { add, catalog, type Item, type Kind, type Recipe, type Tech } from '../../src/data/catalog'
import { techs } from '../../src/data/tech'
import { decode, encode } from '../../src/persistence/schema'
import type { SessionWorld } from '../../src/simulation/objectives'
import type { Outlet } from '../../src/simulation/world'

const aim = (x: number, z: number) => ({ x, z, range: 0, px: 0, pz: 0 })
const researchOrder: Tech[] = ['silicon_processing', 'semiconductors', 'circuit_boards', 'computing', 'programmable_control']
// Supply storages hold this much of their item after every top-up (test supply).
const supplyLevel = 300

// D-47 Abnahmetest: chemistry order, research, factory, computers, controllers, pcb, reload, fixture.
it('liefert den Elektronikauftrag über die Station, lädt neu und hält den Verlauf', { timeout: 180000 }, () => {
  const start = decode(readFileSync(new URL('../fixtures/saves/v7-060-chemistry-delivery.json', import.meta.url), 'utf8'))
  const pose = start.pose
  const w = start.world
  const t0 = w.tick
  const marks: Record<string, number> = {}
  const mark = (name: string) => {
    marks[name] = w.tick - t0
  }

  // Supplies and station ids; the station ids stay 0 until the factory stands.
  const supplies = new Map<number, Item>()
  const ids = { out: 0, sp1: 0, regler: 0 }
  // Every 600 ticks the supplies are topped up and the station takes the finished computers and controllers.
  // Runs in the same order for the original and the restored world. Until the reload point, computer
  // deliveries stop at ten, so the saved state holds exactly ten.
  let computerCap = 10
  function tend(world: SessionWorld) {
    if (world.tick % 600) return
    for (const [id, item] of supplies) world.buildings.get(id)!.input[item] = supplyLevel
    if (!ids.out) return
    const out = world.buildings.get(ids.out)!
    const room = computerCap - (world.electronics.delivered.computer ?? 0)
    world.deliverElectronics('computer', Math.min(out.input.computer ?? 0, room))
    world.deliverElectronics('controller', out.input.controller ?? 0)
  }
  function advance(world: SessionWorld, ticks: number, observe?: (world: SessionWorld) => void) {
    for (let i = 0; i < ticks; i++) {
      tend(world)
      world.step()
      observe?.(world)
    }
  }
  function until(what: string, done: () => boolean, max: number, observe?: (world: SessionWorld) => void) {
    for (let i = 0; i < max && !done(); i++) advance(w, 1, observe)
    expect(done(), what).toBe(true)
  }

  // 1. Chemistry order. The fixture's depots and fuel storage already hold the missing goods, so nothing is added.
  expect(w.canDeliverElectronics).toBe(false)
  expect(w.deliverPolymer('plastic', 1000)).toBe(60)
  expect(w.deliverPolymer('rubber', 1000)).toBe(50)
  expect(w.deliverFuel(1_000_000)).toBe(84_500)
  expect(w.chemistryComplete).toBe(true)
  expect(w.canDeliverElectronics).toBe(true)

  // 2. Research. Test supply: each tech's cost is topped up in the inventory. The fixture's lab is powered.
  for (const tech of researchOrder) {
    const cost = techs[tech].cost
    for (const k of Object.keys(cost) as Item[]) w.inventory[k] = Math.max(w.inventory[k] ?? 0, cost[k]!)
    expect(w.startResearch(tech), tech).toBe('ok')
    until(tech, () => w.researched.includes(tech), techs[tech].ticks + 60)
    mark(tech)
  }

  // 3. Factory on free ground of the east region, x 80–86, z 10–19. Every consumer is within 64 m of the generator.
  function put(kind: Kind, x: number, z: number, rotation = 0) {
    // Test supply represents construction stock from the previous tiers.
    add(w.inventory, catalog[kind].cost)
    expect(w.place({ kind, x, z, rotation, left: false }, aim(x, z)), kind + ' ' + x + '/' + z).toBe('ok')
    return w.at(x, z)!
  }
  function storage(x: number, z: number, rotation: number, outlet: Outlet) {
    const b = put('storage', x, z, rotation)
    expect(w.setOutlet(b, outlet)).toBe('ok')
    return b
  }
  // A storage with an outlet that is topped up with its item every 600 ticks.
  function supply(x: number, z: number, rotation: number, item: Item) {
    const b = storage(x, z, rotation, item)
    b.input[item] = supplyLevel
    supplies.set(b.id, item)
    return b
  }
  function machine(kind: Kind, x: number, z: number, id: Recipe, rotation = 0) {
    const b = put(kind, x, z, rotation)
    expect(w.setRecipe(b, id)).toBe('ok')
    return b
  }

  // Line 1: P1 makes pcb into SP1; A1 makes processors from pcb and semiconductors into SPr.
  const p1 = machine('pcb_line', 82, 11, 'make_pcb')
  supply(82, 10, 0, 'plastic')
  supply(83, 10, 0, 'copper_wire')
  supply(81, 11, 1, 'semiconductor')
  const sp1 = storage(83, 13, 0, 'pcb')
  const a1 = machine('electronics_assembler', 83, 14, 'make_processor')
  supply(84, 13, 0, 'semiconductor')
  storage(84, 16, 0, 'processor')
  // Line 2: P2 makes pcb into SP2, which feeds A2 from its left side. P2 runs without a Regler.
  const p2 = machine('pcb_line', 81, 17, 'make_pcb', 1)
  supply(80, 18, 1, 'plastic')
  supply(80, 17, 1, 'copper_wire')
  supply(81, 19, 2, 'semiconductor')
  storage(83, 17, 1, 'pcb')
  // A2 gets processors from SPr, pcb from SP2 and frames (later cables) from SX; its output goes to SOut.
  const a2 = machine('electronics_assembler', 84, 17, 'make_computer')
  const sx = supply(85, 16, 0, 'frame')
  const out = storage(85, 19, 0, null)
  // The Messstelle reads SP1 and the Regler switches P1 (hysteresis 10 / 25, D-46).
  const sensor = put('signal_sensor', 82, 13, 1)
  expect(w.setSensorItem(sensor, 'pcb')).toBe('ok')
  const regler = put('signal_controller', 81, 12, 1)
  expect(w.setRule(regler, { sensor: sensor.id, low: 10, high: 25, inverse: false })).toBe('ok')
  put('generator', 86, 16)
  ids.out = out.id
  ids.sp1 = sp1.id
  ids.regler = regler.id

  // The Regler state and SP1 stock are recorded on every tick from the build to the end; only changes are kept.
  const switches: { tick: number; on: boolean; stock: number }[] = []
  let lastOn = regler.on === true
  const record = (world: SessionWorld) => {
    const on = world.buildings.get(ids.regler)!.on === true
    if (on === lastOn) return
    lastOn = on
    switches.push({ tick: world.tick, on, stock: world.buildings.get(ids.sp1)!.input.pcb ?? 0 })
  }
  const count = (on: boolean) => switches.filter((s) => s.on === on).length
  advance(w, 1200, record)
  for (const b of [p1, a1, p2, a2]) expect(w.powered(b), b.kind + ' ' + b.x + '/' + b.z).toBe(true)

  // 4. Computers.
  const delivered = (k: 'computer' | 'controller' | 'pcb') => w.electronics.delivered[k] ?? 0

  until('erster Computer', () => delivered('computer') >= 1, 30000, record)
  mark('first computer')
  until('zehn Computer', () => delivered('computer') >= 10, 30000, record)
  mark('ten computers')

  // Reload at ten computers: the restored world runs the same top-ups and deliveries as the original.
  const snapshot = encode(w, pose)
  if (process.env.IRON_FRONTIER_ELECTRONICS_FIXTURE)
    writeFileSync(process.env.IRON_FRONTIER_ELECTRONICS_FIXTURE, snapshot + '\n')
  const restored = decode(snapshot).world
  computerCap = 30
  advance(w, 3000, record)
  advance(restored, 3000)
  expect(JSON.parse(encode(restored, pose))).toEqual(JSON.parse(encode(w, pose)))

  until('dreißig Computer', () => delivered('computer') >= 30, 30000, record)
  mark('thirty computers')
  // 5. Controllers: the same assembler switches its recipe and the cable supply takes over the outlet.
  expect(w.setRecipe(a2, 'make_controller', true)).toBe('ok')
  expect(w.setOutlet(sx, 'cable')).toBe('ok')
  supplies.set(sx.id, 'cable')
  until('zehn Controller', () => delivered('controller') >= 10, 30000, record)
  mark('ten controllers')

  // 6. Pcb: the storages hold the rest, and the order closes.
  until('100 Leiterplatten', () => w.available('pcb') >= 100, 60000, record)
  mark('100 pcb in storage')
  expect(w.deliverElectronics('pcb', 100)).toBe(100)
  expect(w.electronicsComplete).toBe(true)
  mark('contract complete')

  // Keep stepping after completion until the Regler has switched off and on twice each.
  until('zwei Aus- und zwei Einschaltungen', () => count(false) >= 2 && count(true) >= 2, 60000, record)
  mark('switches satisfied')
  for (const [i, s] of switches.entries()) {
    if (s.on) expect(s.stock, 'on at ' + s.tick).toBeLessThanOrEqual(10)
    else expect(s.stock, 'off at ' + s.tick).toBeGreaterThanOrEqual(25)
    if (i) expect(s.tick - switches[i - 1].tick, 'switch gap').toBeGreaterThanOrEqual(300)
  }
  expect(count(false)).toBeGreaterThanOrEqual(2)
  expect(count(true)).toBeGreaterThanOrEqual(2)
  expect(w.deliverElectronics('pcb', 1)).toBe(0)
  expect(w.deliverElectronics('computer', 1)).toBe(0)
  expect(w.deliverElectronics('controller', 1)).toBe(0)

  console.log('electronics contract ticks', JSON.stringify({ ...marks, total: w.tick - t0, offs: count(false), ons: count(true), stockAtOff: switches.filter((s) => !s.on).map((s) => s.stock), stockAtOn: switches.filter((s) => s.on).map((s) => s.stock) }))
})
