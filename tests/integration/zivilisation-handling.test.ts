import { expect, it } from 'vitest'
import { decode, encode } from '../../src/persistence/schema'
import { spawnPose } from '../../src/core/terrain-access'
import { civilizationRun } from '../fixtures/civilization-run'

// D-101 (G2): Entnehmen und Einlagern in Mengen, Lagerausgang „Alle Waren“ mit Rücksicht auf die nächste Maschine.
function yard() {
  const r = civilizationRun('standard')
  Object.assign(r.w.inventory, { iron_plate: 300, iron_rod: 100, copper_wire: 40 })
  return r
}

it('Entnehmen und Einlagern bewegen genau die gewählte Ware und Menge', () => {
  const r = yard(),
    store = r.build('storage', 45, 45)
  expect(r.w.stow(store, 'iron_plate', 50)).toBe('ok')
  expect(store.input).toEqual({ iron_plate: 50 })
  expect(r.w.stow(store, 'iron_rod', 1000)).toBe('ok')
  const plates = r.w.inventory.iron_plate!
  expect(r.w.withdraw(store, 'iron_plate', 20)).toBe('ok')
  expect(store.input.iron_plate).toBe(30)
  expect(r.w.inventory.iron_plate).toBe(plates + 20)
  expect(r.w.withdraw(store, 'coal', 5)).toBe('missing')
  expect(r.w.withdraw(store)).toBe('ok')
  expect(store.input).toEqual({})
})

it('Entnehmen achtet auf das volle Inventar, Einlagern auf das volle Lager', () => {
  const r = yard(),
    store = r.build('storage', 45, 45)
  store.input = { iron_plate: 290 }
  expect(r.w.stow(store, 'iron_plate', 50)).toBe('ok')
  expect(store.input.iron_plate).toBe(300)
  expect(r.w.stow(store, 'iron_plate', 50)).toBe('storeFull')
  r.w.inventory = { coal: 495 }
  expect(r.w.withdraw(store, 'iron_plate', 50)).toBe('ok')
  expect(r.w.inventory.iron_plate).toBe(5)
  expect(r.w.withdraw(store, 'iron_plate', 50)).toBe('space')
})

it('Lagerausgang „Alle Waren“ gibt der Maschine, was sie braucht, statt an der ersten Ware zu hängen', () => {
  const r = yard(),
    store = r.build('storage', 45, 45, 1),
    maker = r.build('constructor', 46, 45, 1)
  r.w.researched = ['logistics_1']
  r.w.setRecipe(maker, 'make_plate')
  // Eisenerz steht in der Warenliste vor dem Barren und blockierte den Ausgang bisher.
  store.input = { iron_ore: 30, iron_ingot: 30 }
  expect(r.w.setOutlet(store, 'all')).toBe('ok')
  for (let i = 0; i < 200; i++) r.w.step()
  expect(maker.input.iron_ingot).toBe(20)
  expect(store.input).toEqual({ iron_ore: 30, iron_ingot: 10 })
})

it('ein Kohlegenerator mit voller Kohle und vollen Kanistern lädt wieder', () => {
  const r = yard()
  r.w.researched = ['surveying', 'coal_processing', 'power_grid']
  r.w.inventory.concrete = 10
  const g = r.build('coal_generator', 45, 45)
  g.input = { coal: 30, fuel_canister: 30 }
  const pose = { ...spawnPose(r.w.spec), yaw: 0, pitch: 0 }
  expect(decode(encode(r.w, pose)).world.buildings.get(g.id)!.input).toEqual({ coal: 30, fuel_canister: 30 })
})
