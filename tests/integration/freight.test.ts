import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'
import { spawn } from '../../src/core/terrain'
import { add, catalog, limits, total, type Bag, type Kind, type Tech } from '../../src/data/catalog'
import { techs } from '../../src/data/tech'
import { decode, encode } from '../../src/persistence/schema'
import { abortOrder, dispatch, freeAt, orderState } from '../../src/simulation/freight'
import { SessionWorld } from '../../src/simulation/objectives'
import type { Building, Order } from '../../src/simulation/world'

const aim = (x: number, z: number) => ({ x, z, range: 0, px: 0, pz: 0 })
const saves = fileURLToPath(new URL('../fixtures/saves/', import.meta.url))

// Every prerequisite of a tech, in an order the save loader accepts.
function research(tech: Tech, done: Tech[] = []) {
  for (const r of techs[tech].requires) research(r, done)
  if (!done.includes(tech)) done.push(tech)
  return done
}
function world() {
  const w = new SessionWorld()
  w.researched = research('depots')
  return w
}
// First free spot in columns [from, to): the home region ends at x 63, the east region starts at x 64.
function place(w: SessionWorld, kind: Kind, from: number, to: number): Building {
  add(w.inventory, catalog[kind].cost)
  for (let z = 10; z < 60; z++)
    for (let x = from; x < to; x++) {
      const p = { kind, x, z, rotation: 0, left: false }
      if (w.check(p, aim(x, z)) === 'ok') {
        expect(w.place(p, aim(x, z))).toBe('ok')
        return w.at(x, z)!
      }
    }
  throw Error('Kein Platz für ' + kind)
}
const depot = (w: SessionWorld, from: number, to: number) => place(w, 'freight_depot', from, to)
const home = (w: SessionWorld) => depot(w, 0, 63)
const east = (w: SessionWorld) => depot(w, 64, 120)
function run(w: SessionWorld, ticks: number) {
  for (let i = 0; i < ticks; i++) w.step()
}
// Runs until the condition holds; fails instead of looping forever.
function until(w: SessionWorld, done: () => boolean, limit = 3000) {
  for (let i = 0; !done(); i++) {
    if (i >= limit) throw Error('Zeitlimit erreicht bei Tick ' + w.tick)
    w.step()
  }
}
// Goods in depots and on orders: must never change, whatever the bays do.
function onHand(w: SessionWorld) {
  const stock: Bag = {}
  for (const b of w.sorted()) if (b.kind === 'freight_depot') add(stock, b.input)
  for (const o of w.orders) add(stock, o.cargo)
  return total(stock)
}
const order = (w: SessionWorld, id: number) => w.orders.find((o) => o.id === id)!

it('reserviert Fracht, respektiert Mindestpuffer und Filter und lehnt Fehler ab', () => {
  const w = world()
  const src = home(w),
    dst = east(w)
  src.input = { steel_beam: 50 }
  expect(w.setDepot(src, { reserve: 10 })).toBe('ok')
  expect(dispatch(w, src.id, dst.id, { steel_beam: 41 }, 100)).toBe('freight')
  expect(dispatch(w, src.id, src.id, { steel_beam: 1 }, 100)).toBe('route')
  expect(dispatch(w, src.id, dst.id, { steel_beam: 1 }, 0)).toBe('freight')
  expect(w.setDepot(dst, { item: 'steel_plate' })).toBe('ok')
  expect(dispatch(w, src.id, dst.id, { steel_beam: 1 }, 100)).toBe('filter')
  expect(w.setDepot(dst, { item: null })).toBe('ok')
  expect(dispatch(w, src.id, dst.id, { steel_beam: 40 }, 100)).toBe('ok')
  expect(order(w, 1)).toMatchObject({ status: 'loading', reservation: { steel_beam: 40 }, cargo: {} })
  expect(w.reserved(src.id)).toEqual({ steel_beam: 40 })
  expect(freeAt(w, src, 'steel_beam')).toBe(0)
  expect(dispatch(w, src.id, dst.id, { steel_beam: 1 }, 100)).toBe('freight')
  // Reserved goods never leave by the outlet and are not withdrawn.
  const port = { x: 0, z: 0, dir: 0 }
  src.outlet = 'all'
  // The minimum buffer stays for the outlet; reserved goods do not.
  expect(w.portItem(src, port)).toBe('steel_beam')
  src.input = { steel_beam: 40 }
  expect(w.portItem(src, port)).toBeNull()
  src.input = { steel_beam: 50 }
  w.inventory = {}
  expect(w.withdraw(src)).toBe('ok')
  expect(src.input).toEqual({ steel_beam: 40 })
  expect(w.inventory).toEqual({ steel_beam: 10 })
})

it('lädt und entlädt im Takt: alle 5 Ticks ein Stück, Ankunft nach der Fahrzeit', () => {
  const w = world()
  const src = home(w),
    dst = east(w)
  src.input = { steel_beam: 40 }
  expect(dispatch(w, src.id, dst.id, { steel_beam: 40 }, 100)).toBe('ok')
  const o = order(w, 1)
  until(w, () => o.status !== 'loading')
  expect(w.tick).toBe(200)
  expect(o).toMatchObject({ departureTick: 200, arrivalTick: 300, status: 'transit' })
  expect(src.input).toEqual({})
  until(w, () => w.orders.length === 0)
  expect(w.tick).toBe(495)
  expect(src.input).toEqual({})
  expect(dst.input).toEqual({ steel_beam: 40 })
})

it('wartet am vollen Ziel ohne Verlust und fährt nach dem Abholen weiter', () => {
  const w = world()
  const src = home(w),
    dst = east(w)
  src.input = { steel_beam: 2 }
  dst.input = { steel_beam: limits.depot }
  expect(dispatch(w, src.id, dst.id, { steel_beam: 2 }, 10)).toBe('ok')
  const o = order(w, 1)
  until(w, () => o.status === 'unloading')
  expect(orderState(w, o)).toBe('Entladen · Ziel voll')
  const before = onHand(w)
  run(w, 20)
  expect(o).toMatchObject({ status: 'unloading', cargo: { steel_beam: 2 } })
  expect(onHand(w)).toBe(before)
  w.inventory = {}
  expect(w.withdraw(dst)).toBe('ok')
  expect(w.inventory).toEqual({ steel_beam: 500 })
  until(w, () => w.orders.length === 0)
  expect(dst.input).toEqual({ steel_beam: limits.depot - 500 + 2 })
  expect(onHand(w) + total(w.inventory)).toBe(limits.depot + 2)
})

it('bricht Aufträge ab: beim Beladen, in der Fahrt und beim Entladen', () => {
  const w = world()
  const src = home(w),
    dst = east(w)
  // Loading: the goods already aboard go back.
  src.input = { steel_beam: 10 }
  expect(dispatch(w, src.id, dst.id, { steel_beam: 10 }, 100)).toBe('ok')
  run(w, 10)
  expect(order(w, 1).cargo).toEqual({ steel_beam: 2 })
  expect(abortOrder(w, 1)).toBe('ok')
  expect(order(w, 1)).toMatchObject({ status: 'restoring', reservation: {} })
  until(w, () => w.orders.length === 0)
  expect(src.input).toEqual({ steel_beam: 10 })
  expect(dst.input).toEqual({})
  // Empty order: removed at once.
  expect(dispatch(w, src.id, dst.id, { steel_beam: 1 }, 100)).toBe('ok')
  expect(abortOrder(w, 2)).toBe('ok')
  expect(w.orders).toEqual([])
  // In transit: the return takes as long as the way out so far.
  src.input = { steel_beam: 10 }
  expect(dispatch(w, src.id, dst.id, { steel_beam: 10 }, 100)).toBe('ok')
  until(w, () => order(w, 3).status === 'transit')
  const departed = w.tick
  run(w, 20)
  expect(abortOrder(w, 3)).toBe('ok')
  expect(order(w, 3)).toMatchObject({ status: 'returning', departureTick: departed + 20, arrivalTick: departed + 40 })
  expect(abortOrder(w, 3)).toBe('returning')
  until(w, () => w.orders.length === 0)
  expect(src.input).toEqual({ steel_beam: 10 })
  // Unloading into a full depot: the rest drives the full way back.
  dst.input = { steel_beam: limits.depot }
  src.input = { steel_beam: 5 }
  expect(dispatch(w, src.id, dst.id, { steel_beam: 5 }, 10)).toBe('ok')
  until(w, () => order(w, 4).status === 'unloading')
  run(w, 5)
  const turned = w.tick
  expect(abortOrder(w, 4)).toBe('ok')
  expect(order(w, 4)).toMatchObject({ status: 'returning', departureTick: turned, arrivalTick: turned + 10 })
  until(w, () => w.orders.length === 0)
  expect(src.input).toEqual({ steel_beam: 5 })
  expect(dst.input).toEqual({ steel_beam: limits.depot })
  expect(abortOrder(w, 99)).toBe('missing')
})

it('mindestens eine Tick Rückfahrt, auch wenn der Abbruch sofort nach der Abfahrt kommt', () => {
  const w = world()
  const src = home(w),
    dst = east(w)
  src.input = { steel_beam: 1 }
  expect(dispatch(w, src.id, dst.id, { steel_beam: 1 }, 100)).toBe('ok')
  until(w, () => order(w, 1).status === 'transit')
  expect(abortOrder(w, 1)).toBe('ok')
  expect(order(w, 1)).toMatchObject({ departureTick: 5, arrivalTick: 6 })
})

it('lässt zwei Aufträge am selben Depot nacheinander laden', () => {
  const w = world()
  const src = home(w),
    a = east(w),
    b = east(w)
  src.input = { steel_beam: 4 }
  expect(dispatch(w, src.id, a.id, { steel_beam: 2 }, 100)).toBe('ok')
  expect(dispatch(w, src.id, b.id, { steel_beam: 2 }, 100)).toBe('ok')
  run(w, 5)
  expect(order(w, 1).cargo).toEqual({ steel_beam: 1 })
  expect(order(w, 2).cargo).toEqual({})
  run(w, 5)
  expect(order(w, 1).status).toBe('transit')
  expect(order(w, 2).cargo).toEqual({})
  run(w, 5)
  expect(order(w, 2).cargo).toEqual({ steel_beam: 1 })
})

it('blockiert einen vollen Zielplatz nicht: Entladen und Beladen am selben Depot laufen beide fertig', () => {
  const w = world()
  const x = home(w),
    y = east(w)
  x.input = { steel_beam: limits.depot }
  y.input = { steel_beam: 3 }
  expect(dispatch(w, y.id, x.id, { steel_beam: 3 }, 10)).toBe('ok')
  until(w, () => order(w, 1).status === 'unloading')
  expect(dispatch(w, x.id, y.id, { steel_beam: 5 }, 10)).toBe('ok')
  until(w, () => w.orders.length === 0)
  expect(x.input).toEqual({ steel_beam: limits.depot - 5 + 3 })
  expect(y.input).toEqual({ steel_beam: 5 })
})

it('reißt ein Depot mit offenem Auftrag nicht ab, danach schon', () => {
  const w = world()
  const src = home(w),
    dst = east(w)
  src.input = { steel_beam: 1 }
  expect(dispatch(w, src.id, dst.id, { steel_beam: 1 }, 10)).toBe('ok')
  expect(w.demolitionQuote(src.id, 0).result).toBe('orders')
  expect(w.demolish(src.id, 0)).toBe('orders')
  until(w, () => w.orders.length === 0)
  expect(w.demolish(src.id, 0)).toBe('ok')
})

// Three orders at once: loading at the home depot, returning after an abort, and in transit.
function busy() {
  const w = world()
  const src = home(w),
    dst = east(w)
  src.input = { steel_beam: 200 }
  dst.input = { steel_plate: 10, frame: 6 }
  expect(dispatch(w, src.id, dst.id, { steel_beam: 20 }, 300)).toBe('ok')
  expect(dispatch(w, dst.id, src.id, { frame: 3 }, 400)).toBe('ok')
  expect(dispatch(w, dst.id, src.id, { frame: 2 }, 400)).toBe('ok')
  run(w, 40)
  expect(abortOrder(w, 2)).toBe('ok')
  run(w, 5)
  return { w, src, dst }
}

it('speichert Aufträge im Laden, in der Fahrt und auf der Rückfahrt und lädt sie gleich weiter', () => {
  const { w } = busy()
  expect(w.orders.map((o) => o.status)).toEqual(['loading', 'returning', 'transit'])
  const text = encode(w, spawn)
  const restored = decode(text).world
  run(w, 2000)
  run(restored, 2000)
  // Key order differs between place() and decode() (as in the T13 save test), so the states are compared parsed.
  expect(JSON.parse(encode(restored, spawn))).toEqual(JSON.parse(encode(w, spawn)))
})

it('lehnt fehlerhafte Frachtstände beim Laden ab', () => {
  const { w } = busy()
  const find = (raw: { freight: { orders: Order[] } }, status: string) => raw.freight.orders.find((o) => o.status === status)!
  const changes: [string, (raw: ReturnType<typeof fresh>) => void][] = [
    ['Reservierung über Bestand', (raw) => { find(raw, 'loading').reservation = { steel_beam: 500 } }],
    ['unbekannte Herkunft', (raw) => { raw.freight.orders[0].source = 99999 }],
    ['Herkunft gleich Ziel', (raw) => { raw.freight.orders[0].destination = raw.freight.orders[0].source }],
    ['Fahrt ohne Ankunft im Futur', (raw) => { find(raw, 'transit').arrivalTick = raw.tick }],
    ['unbekannter Status', (raw) => { find(raw, 'loading').status = 'flying' as Order['status'] }],
    ['doppelte ID', (raw) => { raw.freight.orders[1].id = raw.freight.orders[0].id }],
    ['ID nicht unter nextOrderId', (raw) => { raw.freight.nextOrderId = 2 }],
    ['Route gesetzt', (raw) => { (raw.freight.orders[0] as { route: unknown }).route = 'x' }],
  ]
  const fresh = () => JSON.parse(encode(w, spawn)) as { tick: number; freight: { nextOrderId: number; orders: Order[] } }
  for (const [name, change] of changes) {
    const raw = fresh()
    change(raw)
    expect(() => decode(JSON.stringify(raw)), name).toThrow()
  }
  expect(() => decode(encode(w, spawn))).not.toThrow()
})

// Writes tests/fixtures/saves/v9-080-freight-transit.json once: run with IRON_FRONTIER_FREIGHT_FIXTURE=1.
;(process.env.IRON_FRONTIER_FREIGHT_FIXTURE === '1' ? it : it.skip)('erzeugt den Frachtstand-Spielstand (Schema 9)', () => {
  const text = readFileSync(join(saves, 'v8-070-electronics-contract.json'), 'utf8')
  const { world: w, pose } = decode(text)
  // Research: the cost waits in a storage; the depot tech needs the research station of the save.
  const storage = place(w, 'storage', 0, 120)
  storage.input = { steel_beam: 30, frame: 20, computer: 5 }
  expect(w.startResearch('depots')).toBe('ok')
  until(w, () => w.researched.includes('depots'), 5000)
  const src = place(w, 'freight_depot', 0, 63)
  const dst = place(w, 'freight_depot', 64, 120)
  src.input = { steel_beam: 200 }
  dst.input = { steel_plate: 10, frame: 6 }
  expect(dispatch(w, src.id, dst.id, { steel_beam: 20 }, 300)).toBe('ok')
  expect(dispatch(w, dst.id, src.id, { frame: 3 }, 400)).toBe('ok')
  expect(dispatch(w, dst.id, src.id, { frame: 2 }, 400)).toBe('ok')
  run(w, 40)
  expect(abortOrder(w, 2)).toBe('ok')
  run(w, 5)
  expect(w.orders.map((o) => o.status)).toEqual(['loading', 'returning', 'transit'])
  // The save is capped at 500 items: the player's inventory is emptied first, as in the review saves.
  w.inventory = {}
  writeFileSync(join(saves, 'v9-080-freight-transit.json'), encode(w, pose) + '\n')
})
