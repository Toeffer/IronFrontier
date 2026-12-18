import { expect, it } from 'vitest'
import type { Kind } from '../../src/data/catalog'
import { freeEdges } from '../../src/rendering/deck-rails'
import { World, type Building } from '../../src/simulation/world'

function put(w: World, kind: Kind, x: number, z: number, rotation = 0): Building {
  const b = { id: w.nextId++, kind, x, z, rotation, left: false, recipe: null, input: {}, output: {}, job: null, slots: [], cursor: 0 } as Building
  w.index(b)
  return b
}

it('Geländer an freien Deckkanten, offen zu Nachbardeck, ankommender Treppe und Lift (D-80 B)', () => {
  const w = new World()
  put(w, 'deck', 20, 11)
  put(w, 'deck', 21, 11)
  // Stairs south of the left deck rise toward +z (rotation 0) and arrive at it; the lift stands east of the right deck.
  put(w, 'stairs', 20, 10, 0)
  put(w, 'lift', 22, 11)
  const edges = freeEdges(w).map((e) => e.x + ',' + e.z + ',' + e.side)
  // Sides: 0 = +z, 1 = +x, 2 = -z, 3 = -x (directions in world.ts).
  expect(edges).toEqual(['20,11,0', '20,11,3', '21,11,0', '21,11,2'])
  // Stairs turned away do not open the edge.
  const v = new World()
  put(v, 'deck', 20, 11)
  put(v, 'stairs', 20, 10, 2)
  expect(freeEdges(v).map((e) => e.side)).toEqual([0, 1, 2, 3])
})
