import { expect, it } from 'vitest'
import { buildable, DEPTH, fluidAt, ore, spawn, WIDTH } from '../../src/core/terrain'
import { add, catalog, items, total, type Bag, type Item, type Kind } from '../../src/data/catalog'
import { implemented } from '../../src/data/tech'
import { decode, encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'
import type { Building } from '../../src/simulation/world'

const aim = (x: number, z: number) => ({ x, z, range: 0, px: 0, pz: 0 })
type ControllerInfo = {
  target: Building | null
  switch: string | null
  sensor: Building | null
  value: number | null
  unit: string | null
  effective: boolean
  decides: boolean
  overruledBy: Building | null
  cause: string
}
const controllerInfo = (w: SessionWorld, b: Building) => w.signalInfo(b) as unknown as ControllerInfo

// Same harness as the electronics test: construction stock is supplied when a building is placed.
function setup() {
  const w = new SessionWorld()
  w.researched = [...implemented]
  w.guide.enabled = false
  const put = (kind: Kind, x: number, z: number, rotation = 0) => {
    add(w.inventory, catalog[kind].cost)
    expect(w.place({ kind, x, z, rotation, left: false }, aim(x, z)), `${kind} ${x}/${z}`).toBe('ok')
    return w.at(x, z)!
  }
  const feed = (x: number, z: number, rotation: number, item: Item) => {
    const s = put('storage', x, z, rotation)
    expect(w.setOutlet(s, item)).toBe('ok')
    s.input = { [item]: 300 }
    return s
  }
  return { w, put, feed }
}

// Pcb chain: line (30,16) fed from three storages, output storage S (31,18), assembler (31,19) takes
// pcb from S and semiconductors from (30,19). Sensor (32,18) reads S, controller (32,16) faces the line.
function chain() {
  const { w, put, feed } = setup()
  const gen = put('generator', 33, 16)
  const line = put('pcb_line', 30, 16)
  expect(w.setRecipe(line, 'make_pcb')).toBe('ok')
  feed(30, 15, 0, 'plastic')
  feed(31, 15, 0, 'copper_wire')
  feed(29, 16, 1, 'semiconductor')
  const s = put('storage', 31, 18, 0)
  expect(w.setOutlet(s, 'pcb')).toBe('ok')
  const asm = put('electronics_assembler', 31, 19)
  expect(w.setRecipe(asm, 'make_processor')).toBe('ok')
  feed(30, 19, 1, 'semiconductor')
  put('storage', 32, 21, 0)
  const sensor = put('signal_sensor', 32, 18, 3)
  expect(w.setSensorItem(sensor, 'pcb')).toBe('ok')
  const ctrl = put('signal_controller', 32, 16, 3)
  expect(w.setRule(ctrl, { sensor: sensor.id, low: 10, high: 20 })).toBe('ok')
  return { w, put, gen, line, s, sensor, ctrl }
}
// Origin of a width x depth box of plain buildable ground, away from the player at the origin.
function clearBox(width: number, depth: number): [number, number] {
  for (let z = 4; z + depth <= DEPTH; z++)
    for (let x = 4; x + width <= WIDTH; x++) {
      let clear = true
      for (let dx = 0; dx < width && clear; dx++)
        for (let dz = 0; dz < depth && clear; dz++)
          clear = buildable(x + dx, z + dz) && !ore(x + dx, z + dz) && fluidAt(x + dx, z + dz) === null
      if (clear) return [x, z]
    }
  throw Error('Kein freier Bauplatz')
}
// Feeds are topped up every 600 ticks by position, so the same function serves restored worlds too.
function topUp(w: SessionWorld) {
  for (const [x, z, item] of [
    [30, 15, 'plastic'],
    [31, 15, 'copper_wire'],
    [29, 16, 'semiconductor'],
    [30, 19, 'semiconductor'],
  ] as const)
    w.at(x, z)!.input = { [item]: 300 } as Bag
}
// Every item the world holds, as in the electronics test.
function held(w: SessionWorld) {
  const stock: Bag = { ...w.inventory }
  for (const b of w.sorted()) {
    add(stock, b.input)
    add(stock, b.output)
    add(stock, b.job?.consumed ?? {})
    for (const k of [...b.slots, ...(b.queue ?? [])]) if (k) add(stock, { [k]: 1 })
  }
  return stock
}

it('Lagerstand mit Hysterese: Regler schaltet bei 20 aus und bei 10 wieder ein', { timeout: 60000 }, () => {
  const { w, s, ctrl } = chain()
  const stock: number[] = [],
    on: boolean[] = []
  for (let i = 0; i < 12000; i++) {
    if (i % 600 === 0) topUp(w)
    w.step()
    stock.push(s.input.pcb ?? 0)
    on.push(ctrl.on!)
  }
  const flips: number[] = []
  for (let i = 1; i < on.length; i++) if (on[i] !== on[i - 1]) flips.push(i)
  const offs = flips.filter((i) => !on[i]),
    ons = flips.filter((i) => on[i])
  expect(offs.length).toBeGreaterThanOrEqual(3)
  expect(ons.length).toBeGreaterThanOrEqual(3)
  for (const i of offs) expect(stock[i]).toBeGreaterThanOrEqual(20)
  for (const i of ons) expect(stock[i]).toBeLessThanOrEqual(10)
  for (let k = 1; k < flips.length; k++) expect(flips[k] - flips[k - 1]).toBeGreaterThanOrEqual(300)
  // Measured 10 to 20 exactly; the margin of 2 allows one pcb in flight after a switch.
  for (let i = stock.findIndex((v) => v >= 20); i < stock.length; i++) {
    expect(stock[i]).toBeGreaterThanOrEqual(8)
    expect(stock[i]).toBeLessThanOrEqual(22)
  }
})

it('Wirkung im nächsten Tick: Schalten und Moduswechsel stoppen den Fortschritt ab dem Folgetick', { timeout: 60000 }, () => {
  const { w, line, ctrl } = chain()
  let flipped = false
  for (let i = 0; i < 12000 && !flipped; i++) {
    if (i % 600 === 0) topUp(w)
    const was = ctrl.on,
      before = line.job?.remaining
    w.step()
    if (was && !ctrl.on && before !== undefined && before > 1) {
      // Tick T: the line still progressed, the switch takes effect from T+1 on.
      expect(line.job?.remaining).toBe(before - 1)
      const mid = line.job?.remaining
      w.step()
      expect(line.job?.remaining).toBe(mid)
      flipped = true
    }
  }
  expect(flipped).toBe(true)
  for (let i = 0; i < 3000 && !(ctrl.on && (line.job?.remaining ?? 0) > 1); i++) {
    if (i % 600 === 0) topUp(w)
    w.step()
  }
  expect(ctrl.on).toBe(true)
  const before = line.job!.remaining
  expect(w.setRule(ctrl, { mode: 'off' })).toBe('ok')
  w.step()
  expect(line.job?.remaining).toBe(before)
})

it('Neuladen mitten in der Aus-Phase: Regel, Zustand, Ware und Messwerte bleiben, der Lauf stimmt danach überein', { timeout: 60000 }, () => {
  const { w, sensor, ctrl } = chain()
  for (let i = 0; ctrl.on && i < 12000; i++) {
    if (i % 600 === 0) topUp(w)
    w.step()
  }
  expect(ctrl.on).toBe(false)
  const text = encode(w, spawn)
  expect(JSON.parse(text).schemaVersion).toBe(23)
  const restored = decode(text).world
  const rc = restored.at(ctrl.x, ctrl.z)!,
    rs = restored.at(sensor.x, sensor.z)!
  expect(rc.rule).toEqual(ctrl.rule)
  expect(rc.on).toBe(false)
  expect(rs.item).toBe('pcb')
  expect(rs.busy).toBe(sensor.busy)
  expect(rs.level).toBe(sensor.level)
  for (let i = 0; i < 3000; i++) {
    if (i % 600 === 0) {
      topUp(w)
      topUp(restored)
    }
    w.step()
    restored.step()
  }
  expect(JSON.parse(encode(restored, spawn))).toEqual(JSON.parse(encode(w, spawn)))
})

it('Stromausfall: Regler behält seinen Zustand, die Linie läuft nach dem Wiederaufbau weiter', { timeout: 60000 }, () => {
  const run = () => {
    const { w, put, gen, line, ctrl } = chain()
    for (let i = 0; !(ctrl.on && line.job) && i < 3000; i++) {
      if (i % 600 === 0) topUp(w)
      w.step()
    }
    expect(ctrl.on).toBe(true)
    w.inventory = {}
    expect(w.demolish(gen.id, 0)).toBe('ok')
    for (let i = 0; i < 100; i++) w.step()
    expect(w.status(line)).toBe('Kein Strom')
    expect(ctrl.on).toBe(true)
    put('generator', 33, 16)
    let flips = 0,
      previous = ctrl.on
    for (let i = 0; i < 8000; i++) {
      if (i % 600 === 0) topUp(w)
      w.step()
      if (ctrl.on !== previous) {
        flips++
        previous = ctrl.on
      }
    }
    expect(flips).toBeGreaterThan(0)
    expect(w.status(line)).not.toBe('Kein Strom')
    return encode(w, spawn)
  }
  expect(run()).toBe(run())
})

it('Fehlender Halbleiter: Linie bleibt freigegeben und meldet „Wartet auf Input“, die Bilanz stimmt', { timeout: 60000 }, () => {
  const { w, line, ctrl } = chain()
  // Three semiconductors are enough for three make_pcb batches (one semiconductor each), then the line runs dry.
  w.at(29, 16)!.input = { semiconductor: 3 }
  const start = held(w),
    flow: Bag = {},
    made: Bag = {}
  for (let i = 0; i < 3000; i++) {
    w.step()
    for (let j = w.ledger.length - 1; j >= 0 && w.ledger[j].tick === w.tick; j--) {
      add(flow, w.ledger[j].output)
      add(flow, w.ledger[j].consumed, -1)
      add(made, w.ledger[j].output)
    }
  }
  const end = held(w)
  // Gross output: the net flow hides pcb the assembler takes on from the output storage.
  expect(made.pcb ?? 0).toBeGreaterThan(0)
  expect(w.status(line)).toBe('Wartet auf Input')
  expect(ctrl.on).toBe(true)
  for (const k of items) expect((end[k] ?? 0) - (start[k] ?? 0), k).toBe(flow[k] ?? 0)
})

it('Blockierte Senke: volle Senke sperrt die Linie, kein Schalten mehr', { timeout: 60000 }, () => {
  const { w, s, line, ctrl } = chain()
  expect(w.setOutlet(s, null)).toBe('ok')
  let i = 0
  for (; i < 12000 && w.status(line) !== 'Durch Regler gesperrt'; i++) {
    if (i % 600 === 0) topUp(w)
    w.step()
  }
  expect(w.status(line)).toBe('Durch Regler gesperrt')
  expect(s.input.pcb ?? 0).toBeGreaterThanOrEqual(20)
  const on = ctrl.on
  for (let j = 0; j < 3000; j++) {
    if (j % 600 === 0) topUp(w)
    w.step()
    expect(ctrl.on).toBe(on)
  }
  expect(w.status(line)).toBe('Durch Regler gesperrt')
})

it('Widersprüchliche Regeln: Priorität, Handbetrieb und Reihenfolge entscheiden über die Linie', () => {
  const { w, put, sensor, line, ctrl: a } = chain()
  // B faces the line from the cell below A and wants the opposite state (Absichern at low 10 with stock 0).
  const b = put('signal_controller', 32, 17, 3)
  expect(w.setRule(b, { sensor: sensor.id, low: 10, high: 20, inverse: true })).toBe('ok')
  w.step()
  expect(a.on).toBe(true)
  expect(b.on).toBe(false)
  expect(w.blocked(line)).toBe(false)
  expect(w.gateOf(line).map((g) => [g.controller.id, g.open])).toEqual([
    [a.id, true],
    [b.id, false],
  ])
  expect(controllerInfo(w, b).decides).toBe(false)
  expect(controllerInfo(w, b).overruledBy).toBe(a)
  expect(controllerInfo(w, a).decides).toBe(true)
  expect(controllerInfo(w, a).overruledBy).toBeNull()

  // Priority 1 beats 5.
  expect(w.setRule(b, { priority: 1 })).toBe('ok')
  expect(w.blocked(line)).toBe(true)
  expect(w.status(line)).toBe('Durch Regler gesperrt')
  expect(w.gateOf(line).map((g) => g.controller)).toEqual([b, a])
  expect(controllerInfo(w, a).overruledBy).toBe(b)
  expect(controllerInfo(w, b).decides).toBe(true)

  // Equal priority: the smaller id wins.
  expect(w.setRule(b, { priority: 5 })).toBe('ok')
  expect(w.blocked(line)).toBe(false)
  expect(w.gateOf(line).map((g) => g.controller)).toEqual([a, b])

  // A manual 'off' with priority 9 beats an automatic priority 1.
  expect(w.setRule(a, { priority: 1 })).toBe('ok')
  expect(w.setRule(b, { mode: 'off', priority: 9 })).toBe('ok')
  expect(w.blocked(line)).toBe(true)
  expect(w.gateOf(line).map((g) => g.controller)).toEqual([b, a])
  expect(controllerInfo(w, a).overruledBy).toBe(b)
  expect(controllerInfo(w, b).cause).toBe('Handbetrieb → gesperrt')
})

it('Netzreserve wirft Last ab: gesperrte Anlage verringert die Generatorlast', { timeout: 60000 }, () => {
  const { w, put } = setup()
  // Layout of 36..41 x 16..25 moved onto clear ground.
  const [ox, oz] = clearBox(6, 10),
    dx = ox - 36,
    dz = oz - 16
  const gen = put('generator', 40 + dx, 16 + dz)
  const sensor = put('signal_sensor', 41 + dx, 16 + dz, 3)
  const f1 = put('silicon_furnace', 36 + dx, 16 + dz)
  const f2 = put('silicon_furnace', 36 + dx, 20 + dz)
  const f3 = put('silicon_furnace', 36 + dx, 24 + dz)
  const wafer = put('wafer_station', 40 + dx, 20 + dz)
  const ctrl = put('signal_controller', 38 + dx, 16 + dz, 3)
  expect(w.setRule(ctrl, { sensor: sensor.id, low: 0, high: 12, inverse: true })).toBe('ok')
  w.power()
  expect(w.grid(gen)!.load).toBe(42)
  for (let i = 0; i < 5; i++) w.step()
  expect(w.status(f1)).toBe('Durch Regler gesperrt')
  expect(w.grid(gen)!.load).toBe(30)
  for (const m of [f2, f3, wafer]) expect(w.powered(m)).toBe(true)
  const on = ctrl.on
  for (let i = 0; i < 600; i++) {
    w.step()
    expect(ctrl.on).toBe(on)
    expect(w.grid(gen)!.load).toBe(30)
  }
  expect(w.status(f1)).toBe('Durch Regler gesperrt')
})

it('Splitter und Zusammenführer: gesperrte Route bleibt leer, die übrigen Routen laufen', { timeout: 60000 }, () => {
  {
    // Splitter: input from the back, forward and left belts, the Regler on the right side (route 1 is left).
    const { w, put, feed } = setup()
    const [bx, bz] = clearBox(4, 5),
      sx = bx + 2,
      sz = bz + 2
    feed(sx, sz - 2, 0, 'iron_plate')
    put('belt', sx, sz - 1, 0)
    const splitter = put('splitter', sx, sz, 0)
    put('belt', sx, sz + 1, 0)
    const fwd = put('storage', sx, sz + 2, 0)
    const leftBelt = put('belt', sx - 1, sz, 3)
    const left = put('storage', sx - 2, sz, 3)
    const ctrl = put('signal_controller', sx + 1, sz, 3)
    expect(w.setRule(ctrl, { mode: 'off', route: 1 })).toBe('ok')
    for (let i = 0; i < 600; i++) {
      w.step()
      expect(leftBelt.slots.every((k) => k === null)).toBe(true)
    }
    expect(w.routeBlocked(splitter, 1)).toBe(true)
    expect(total(left.input)).toBe(0)
    expect(total(fwd.input)).toBeGreaterThan(0)
  }
  {
    // Merger: inputs from back and left, the Regler on the right side blocks route 1 (left).
    const { w, put, feed } = setup()
    const [bx, bz] = clearBox(4, 4),
      mx = bx + 2,
      mz = bz + 2
    feed(mx, mz - 2, 0, 'iron_plate')
    put('belt', mx, mz - 1, 0)
    const left = feed(mx - 2, mz, 1, 'iron_plate')
    put('belt', mx - 1, mz, 1)
    const merger = put('merger', mx, mz, 0)
    const out = put('storage', mx, mz + 1, 0)
    const ctrl = put('signal_controller', mx + 1, mz, 3)
    expect(w.setRule(ctrl, { mode: 'off', route: 1 })).toBe('ok')
    for (let i = 0; i < 300; i++) w.step()
    const leftAfter = total(left.input)
    for (let i = 0; i < 600; i++) w.step()
    expect(w.routeBlocked(merger, 1)).toBe(true)
    expect(total(left.input)).toBe(leftAfter)
    expect(total(out.input)).toBeGreaterThan(0)
  }
})

it('Messstelle abgerissen: Regler behält Zustand, meldet „Messwert fehlt“', { timeout: 60000 }, () => {
  const { w, sensor, line, ctrl } = chain()
  for (let i = 0; i < 1200; i++) {
    if (i % 600 === 0) topUp(w)
    w.step()
  }
  const on = ctrl.on
  expect(w.demolish(sensor.id, 0)).toBe('ok')
  expect(ctrl.rule!.sensor).toBeNull()
  expect(ctrl.on).toBe(on)
  expect(w.status(ctrl)).toBe('Messwert fehlt')
  expect(controllerInfo(w, ctrl).cause.startsWith('Messwert fehlt')).toBe(true)
  for (let i = 0; i < 10; i++) w.step()
  expect(ctrl.on).toBe(on)
  expect(w.status(line)).not.toBe('Durch Regler gesperrt')
})

it('Grenze und Ladeprüfung: 65. Regler, Regelprüfung und Spielstandprüfung', () => {
  const { w, put } = setup()
  // Free cells: the first holds the generator read by the sensor rule test, 64 controllers follow.
  const cells: [number, number][] = []
  for (let z = 0; z < DEPTH; z++)
    for (let x = 0; x < WIDTH; x++)
      if (['ok', 'cost'].includes(w.check({ kind: 'signal_controller', x, z, rotation: 0, left: false }, aim(x, z))))
        cells.push([x, z])
  const gen = put('generator', ...cells[0])
  const controllers = cells.slice(1, 65).map(([x, z]) => put('signal_controller', x, z))
  expect(controllers.length).toBe(64)
  expect(w.check({ kind: 'signal_controller', x: cells[65][0], z: cells[65][1], rotation: 0, left: false }, aim(...cells[65]))).toBe('controllers')
  expect(w.place({ kind: 'signal_controller', x: cells[65][0], z: cells[65][1], rotation: 0, left: false }, aim(...cells[65]))).toBe('controllers')

  const c = controllers[0]
  expect(w.setRule(c, { low: 100, high: 100 })).toBe('rule')
  expect(w.setRule(c, { low: 999_999, high: 1_000_000 })).toBe('rule')
  expect(w.setRule(c, { priority: 0 })).toBe('rule')
  expect(w.setRule(c, { mode: 'x' as unknown as 'auto' })).toBe('rule')
  expect(w.setRule(c, { sensor: gen.id })).toBe('sensor')
  expect(w.setRule(c, { sensor: 999999 })).toBe('sensor')

  // Saves with a bad rule, on, busy or count are rejected.
  const sensor = put('signal_sensor', ...cells[66])
  expect(w.setSensorItem(sensor, 'pcb')).toBe('ok')
  const text = encode(w, spawn)
  const save = () => JSON.parse(text) as { buildings: Record<string, unknown>[]; nextBuildingId: number }
  const edit = (kind: string, change: (b: Record<string, unknown>) => void) => {
    const data = save()
    change(data.buildings.find((b) => b.kind === kind)!)
    return JSON.stringify(data)
  }
  expect(() => decode(text)).not.toThrow()
  expect(() => decode(edit('signal_controller', (b) => (b.rule = { ...(b.rule as object), low: 100, high: 100 })))).toThrow()
  expect(() => decode(edit('signal_controller', (b) => (b.rule = { ...(b.rule as object), priority: 0 })))).toThrow()
  expect(() => decode(edit('signal_controller', (b) => (b.rule = { ...(b.rule as object), sensor: 999999 })))).toThrow()
  expect(() => decode(edit('signal_controller', (b) => (b.on = 'x')))).toThrow()
  expect(() => decode(edit('signal_sensor', (b) => (b.busy = 101)))).toThrow()

  const data = save()
  const template = data.buildings.find((b) => b.kind === 'signal_controller')!
  data.buildings.push({ ...template, id: data.nextBuildingId, x: cells[67][0], z: cells[67][1] })
  data.nextBuildingId++
  expect(() => decode(JSON.stringify(data))).toThrow()
})
