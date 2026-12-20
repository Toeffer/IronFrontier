import { expect, it } from 'vitest'
import { createWorldSpec } from '../../src/core/world-spec'
import type { Kind } from '../../src/data/catalog'
import { implemented } from '../../src/data/tech'
import { industrialEnergy, legacyEnergy } from '../../src/simulation/energy'
import { SessionWorld } from '../../src/simulation/objectives'
import type { Building } from '../../src/simulation/world'
import { gridMenu, linkLoad, transferText } from '../../src/ui/grid-links'

// D-81 B: V0.9.13 showed an industrial 300 kW transfer as "Bezug 300 MW" and "300 / 1 MW".
it('Überlandleitung: Bezug, Abgabe, 0, Teil- und Volllast in der Einheit der Welt', () => {
  expect(transferText(300, industrialEnergy)).toBe('<p>Überlandleitung · Bezug 300 kW</p>')
  expect(transferText(-300, industrialEnergy)).toBe('<p>Überlandleitung · Abgabe 300 kW</p>')
  expect(transferText(-1000, industrialEnergy)).toBe('<p>Überlandleitung · Abgabe 1 MW</p>')
  expect(transferText(0, industrialEnergy)).toBe('')
  expect(linkLoad(300, industrialEnergy)).toBe('300 kW von 1 MW · 30 %')
  expect(linkLoad(-300, industrialEnergy)).toBe('300 kW von 1 MW · 30 %')
  expect(linkLoad(1000, industrialEnergy)).toBe('1 MW von 1 MW · 100 %')
  expect(linkLoad(0, industrialEnergy)).toBe('0 kW von 1 MW · 0 %')
  // The legacy MW profiles keep their values.
  expect(transferText(2, legacyEnergy)).toBe('<p>Überlandleitung · Bezug 2 MW</p>')
  expect(transferText(-2, legacyEnergy)).toBe('<p>Überlandleitung · Abgabe 2 MW</p>')
  expect(linkLoad(2, legacyEnergy)).toBe('2 MW von 20 MW · 10 %')
  expect(linkLoad(20, legacyEnergy)).toBe('20 MW von 20 MW · 100 %')
})

// V0.10 A11: Regionsnamen und Zellen im Leitungsplan folgen der Regionstabelle der Welt. 128 × 96 'testgrid'
// teilt bei x 64 und z 48; die Bestandstabelle kennt den Norden erst ab z 64. Ecken und Mitte dürfen weder
// gespiegelt (z, x) noch abgeschnitten erscheinen.
const grid = createWorldSpec({ width: 128, depth: 96, seed: 7, generator: 'testflat', generatorVersion: 0, layout: 'testgrid' })

// Places a pole without the build rules: these tests cover the menu labels and coordinates only.
function put(w: SessionWorld, kind: Kind, x: number, z: number) {
  const b: Building = { id: w.nextId++, kind, x, z, rotation: 0, left: false, recipe: null, input: {}, output: {}, job: null, slots: [], cursor: 0 }
  w.index(b)
  return b
}

it('A11: die Mastliste nennt Region und Zelle an Ecken und Mitte der 128 × 96-Testkarte', () => {
  const w = new SessionWorld(false, 'legacy', grid)
  w.guide.enabled = false
  w.researched = [...implemented]
  // Vier Ecken, Kartenmitte und eine Zelle im Nordband (testgrid Norden, Bestandstabelle Werk).
  put(w, 'power_pole', 0, 0)
  put(w, 'power_pole', 127, 0)
  put(w, 'power_pole', 0, 95)
  put(w, 'power_pole', 127, 95)
  put(w, 'power_pole', 64, 48)
  put(w, 'power_pole', 30, 50)
  const menu = gridMenu(w)
  expect(menu).toContain('Werk · Mast #1 (0, 0)')
  expect(menu).toContain('Ostregion · Mast #2 (127, 0)')
  expect(menu).toContain('Nordregion · Mast #3 (0, 95)')
  expect(menu).toContain('Nordregion · Mast #4 (127, 95)')
  expect(menu).toContain('Nordregion · Mast #5 (64, 48)')
  expect(menu).toContain('Nordregion · Mast #6 (30, 50)')
  // Die Optionen tragen dieselben Zellen: (x, z), nicht (z, x) und nichts abgeschnitten.
  for (const [x, z] of [[0, 0], [127, 0], [0, 95], [127, 95], [64, 48], [30, 50]])
    expect(menu).toContain('(' + x + ', ' + z + ')')
})
