import { expect, it } from 'vitest'
import { WIDTH } from '../../src/core/terrain'
import { total, type Kind, type Tech } from '../../src/data/catalog'
import { civilizationTruck } from '../../src/data/civilization'
import { truck } from '../../src/data/vehicles'
import { addRoute, addVehicle, removeVehicle, vehicleWait } from '../../src/simulation/freight'
import { SessionWorld } from '../../src/simulation/objectives'
import { anchor } from '../../src/simulation/roads'
import type { Building } from '../../src/simulation/world'
import { newWorldDraft, readNewWorld } from '../../src/ui/new-world'

// D-100 (Z4): der einfache LKW kommt kurz nach der Chemie. Er kostet Stahl und Gummi und verbrennt Brennstoffkanister;
// Züge bleiben bei Batteriezellen. Im Industrieprofil bleibt alles, wie es war.
const aim = (x: number, z: number) => ({ x, z, range: 0, px: 0, pz: 0 })
const learn = (w: SessionWorld, tech: Tech): void => {
  if (w.researched.includes(tech)) return
  for (const t of w.techs[tech].requires) learn(w, t)
  w.researched.push(tech)
}
function world(civilization: boolean) {
  const read = readNewWorld(newWorldDraft())
  if ('error' in read) throw Error(read.error)
  const w = new SessionWorld(true, 'industrial', read.spec, civilization)
  learn(w, 'freight_vehicles')
  return w
}
function place(w: SessionWorld, kind: Kind, from: number, to: number, zFrom: number): Building {
  for (let z = zFrom; z < 110; z++)
    for (let x = from; x < to; x++) {
      const p = { kind, x, z, rotation: 0, left: false }
      w.inventory = w.buildCost(kind, { x, z })
      if (w.check(p, aim(x, z)) === 'ok') {
        expect(w.place(p, aim(x, z))).toBe('ok')
        w.inventory = {}
        return w.at(x, z)!
      }
    }
  throw Error('Kein Platz für ' + kind)
}
// Straße auf dem kürzesten freien Weg zwischen den Anschlüssen der beiden Depots.
function connect(w: SessionWorld, a: Building, b: Building) {
  const start = anchor(a),
    end = anchor(b),
    key = (x: number, z: number) => z * WIDTH + x,
    free = (x: number, z: number) => {
      w.inventory = { concrete: 10 }
      return w.check({ kind: 'road', x, z, rotation: 0, left: false }, aim(x, z)) === 'ok'
    },
    from = new Map<number, number>([[key(start.x, start.z), -1]]),
    queue = [start]
  for (let i = 0; i < queue.length && !from.has(key(end.x, end.z)); i++) {
    const c = queue[i]
    for (const [dx, dz] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
      const x = c.x + dx,
        z = c.z + dz
      if (!free(x, z) || from.has(key(x, z))) continue
      from.set(key(x, z), key(c.x, c.z))
      queue.push({ x, z })
    }
  }
  if (!from.has(key(end.x, end.z))) throw Error('Kein freier Weg zwischen den Anschlüssen')
  for (let i = key(end.x, end.z); i >= 0; i = from.get(i)!) {
    const x = i % WIDTH,
      z = Math.floor(i / WIDTH)
    w.inventory = { concrete: 10 }
    expect(w.place({ kind: 'road', x, z, rotation: 0, left: false }, aim(x, z))).toBe('ok')
  }
  w.inventory = {}
}
function line(civilization: boolean) {
  const w = world(civilization)
  const src = place(w, 'freight_depot', 70, 80, 70),
    dst = place(w, 'freight_depot', 70, 80, 80)
  connect(w, src, dst)
  expect(addRoute(w, src.id, dst.id, null, 10)).toBe('ok')
  return { w, src, dst }
}

it('Z4: der einfache LKW kostet Stahl und Gummi und fährt mit Brennstoffkanistern', () => {
  const { w, src } = line(true)
  expect(w.techs.freight_vehicles.requires).toEqual(expect.arrayContaining(['refining', 'logistics_1']))
  expect(w.techs.freight_vehicles.people).toBe(40)
  w.inventory = { ...truck.cost }
  expect(addVehicle(w, 1)).toBe('cost')
  w.inventory = { ...civilizationTruck.cost }
  expect(addVehicle(w, 1)).toBe('ok')
  expect(total(w.inventory)).toBe(0)
  const v = w.vehicles[0]
  src.input = { iron_plate: 50, battery_cell: 10 }
  expect(vehicleWait(w, v)).toBe('Keine Brennstoffkanister im Depot')
  src.input = { iron_plate: 50, fuel_canister: 10 }
  for (let i = 0; i < 100 && v.order === null; i++) w.step()
  const order = w.orders.find((o) => o.id === v.order)!
  // „Alle Waren“ lässt den Brennstoff im Depot; die Fahrt verbrennt Kanister.
  expect({ ...order.reservation, ...order.cargo }).toEqual({ iron_plate: 50 })
  expect(src.input.fuel_canister).toBeLessThan(10)
  expect(src.input.fuel_canister).toBeGreaterThan(0)
  // Ein zweiter LKW geht zurück ins Inventar mit seinen Baukosten.
  w.inventory = { ...civilizationTruck.cost }
  expect(addVehicle(w, 1)).toBe('ok')
  expect(removeVehicle(w, w.vehicles[1].id)).toBe('ok')
  expect(w.inventory).toEqual(civilizationTruck.cost)
})

it('Z4: im Industrieprofil bleibt der LKW bei Fahrgestell und Batteriezellen', () => {
  const { w, src } = line(false)
  w.inventory = { ...civilizationTruck.cost }
  expect(addVehicle(w, 1)).toBe('cost')
  w.inventory = { ...truck.cost }
  expect(addVehicle(w, 1)).toBe('ok')
  src.input = { iron_plate: 50, fuel_canister: 10 }
  expect(vehicleWait(w, w.vehicles[0])).toBe('Keine Batteriezellen im Depot')
})
