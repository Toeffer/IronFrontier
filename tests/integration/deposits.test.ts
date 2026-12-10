import { it, expect } from 'vitest'
import { Factory } from '../../src/simulation/production'
import { type Building } from '../../src/simulation/world'
import { type Kind } from '../../src/data/catalog'

function machine(w: Factory, kind: Kind, x: number, z: number) {
  const b: Building = {
    id: w.nextId++,
    kind,
    x,
    z,
    rotation: 0,
    left: false,
    recipe: null,
    input: {},
    output: {},
    job: null,
    cursor: 0,
    slots: [],
  }
  w.index(b)
  return b
}

it('D-15: Miner auf Kohle und Kalkstein fördern das Erz ihrer Zelle', () => {
  const w = new Factory()
  machine(w, 'generator', 22, 42)
  machine(w, 'miner', 20, 42)
  machine(w, 'generator', 42, 20)
  machine(w, 'miner', 40, 20)
  for (let i = 0; i < 200; i++) w.step()
  expect(w.produced.coal ?? 0).toBeGreaterThan(0)
  expect(w.produced.limestone ?? 0).toBeGreaterThan(0)
  expect(w.produced.iron_ore ?? 0).toBe(0)
})
