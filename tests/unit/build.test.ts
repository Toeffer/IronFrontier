import { describe, it, expect } from 'vitest'
import { World, outputs, acceptsSide, type Placement } from '../../src/simulation/world'
import { starter } from '../../src/data/catalog'
const p: Placement = { kind: 'belt', x: 30, z: 30, rotation: 0, left: false }
const aim = { ...p, px: 118, pz: 120, range: 8 }
describe('Werkzeuge', () => {
  it('T01 rotiert gerade Ports und beide Kurven', () => {
    for (const r of [0, 1, 2, 3]) {
      const q = { ...p, rotation: r }
      expect(outputs(q)).toEqual([r])
      expect(acceptsSide(q, (r + 2) % 4)).toBe(true)
      expect(acceptsSide(q, r)).toBe(false)
      for (const left of [true, false])
        expect(outputs({ ...q, kind: 'curve', left })).toEqual([(r + (left ? 3 : 1)) % 4])
    }
  })
  it('T02 prüft Baugrund, Eigenkollision, Kosten und Belegung atomar', () => {
    const w = new World()
    expect(w.place({ ...p, kind: 'miner' }, aim)).toBe('ore')
    expect(w.place(p, { ...aim, px: 122, pz: 122 })).toBe('player')
    expect(w.place(p, { ...aim, range: 13 })).toBe('range')
    expect(w.inventory).toEqual(starter)
    expect(w.place(p, aim)).toBe('ok')
    expect(w.place(p, aim)).toBe('occupied')
    expect(w.inventory.iron_plate).toBe(79)
    w.inventory = {}
    expect(w.place({ ...p, x: 31 }, { ...aim, x: 31 })).toBe('cost')
    expect(w.nextId).toBe(2)
  })
  it('T03 gibt Bandinhalt und Kosten exakt zurück', () => {
    const w = new World()
    w.place(p, aim)
    w.at(p.x, p.z)!.slots[0] = 'copper_wire'
    w.inventory = { iron_ore: 500 }
    expect(w.demolish(1, 2)).toBe('space')
    expect(w.at(p.x, p.z)).toBeDefined()
    w.inventory = {}
    expect(w.demolish(1, 2)).toBe('ok')
    expect(w.inventory).toEqual({ iron_plate: 1, copper_wire: 1 })
  })
  it('T04 blockiert Sammeln und Drahtfertigung bei vollem Inventar', () => {
    const w = new World()
    w.inventory = { copper_ingot: 500 }
    expect(w.craft('make_wire')).toBe('space')
    expect(w.gather(24, 30, 3)).toBe('space')
    expect(w.inventory).toEqual({ copper_ingot: 500 })
  })
})
