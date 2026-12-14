import { expect, it, vi } from 'vitest'
import { persistSettings, readSettings } from '../../src/app/settings'
import { catalog, type Kind } from '../../src/data/catalog'
import { conceptArmHeight, conceptLampSpot } from '../../src/rendering/concept'

// D-69, K2 and K3: the twenty concept kinds (electronics and automation, industry and energy, then chemistry), each with one status lamp and one drive bar height.
const concept: Kind[] = [
  'silicon_furnace',
  'wafer_station',
  'semiconductor_fab',
  'pcb_line',
  'electronics_assembler',
  'signal_sensor',
  'signal_controller',
  'coke_oven',
  'steelworks',
  'assembler',
  'research_lab',
  'coal_generator',
  'power_pole',
  'water_pump',
  'oil_pump',
  'refinery',
  'polymer_plant',
  'chemical_plant',
  'polymer_depot',
  'fuel_storage',
]

it('jede Konzeptart hat Statusleuchte und Antriebshöhe innerhalb des Grundrisses über der Grundplatte', () => {
  expect([...conceptLampSpot.keys()].sort()).toEqual([...concept].sort())
  expect([...conceptArmHeight.keys()].sort()).toEqual([...concept].sort())
  for (const kind of concept) {
    // A cell is 4 m; the footprint is centred on the model origin.
    const half = (catalog[kind].size * 4) / 2,
      spot = conceptLampSpot.get(kind)!
    expect(Math.abs(spot.x), kind).toBeLessThan(half)
    expect(Math.abs(spot.z), kind).toBeLessThan(half)
    // The base plate tops out at 0.3 m.
    expect(spot.y, kind).toBeGreaterThan(0.3)
    expect(conceptArmHeight.get(kind)!, kind).toBeGreaterThan(0.3)
  }
})

it('Modellstil ist standardmäßig Concept Atlas und bleibt im Speicher erhalten', () => {
  const store = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
  })
  try {
    expect(readSettings().modelStyle).toBe('concept')
    expect(persistSettings({ ...readSettings(), modelStyle: 'classic' })).toBe(true)
    expect(readSettings().modelStyle).toBe('classic')
    // An unknown stored value falls back to the default.
    store.set('iron-frontier.settings', JSON.stringify({ modelStyle: 'unbekannt' }))
    expect(readSettings().modelStyle).toBe('concept')
  } finally {
    vi.unstubAllGlobals()
  }
})
