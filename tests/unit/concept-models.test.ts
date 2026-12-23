import { expect, it, vi } from 'vitest'
import { persistSettings, readSettings } from '../../src/app/settings'
import { catalog, type Kind } from '../../src/data/catalog'
import { beltTop, conceptArmHeight, conceptLampSpot, conceptModel, type ConceptKit } from '../../src/rendering/concept'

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
  'valve',
  // 0.9.7-B (D-72): the referenced machines.
  'miner',
  'smelter',
  'constructor',
  'storage',
  'generator',
  // 0.9.7 heavy industry.
  'aluminum_plant',
  'alloy_foundry',
  // 0.9.7-G4 energy.
  'battery_factory',
  'storage_bank',
  'fuel_plant',
  'reactor',
  'cooling_station',
  'spent_fuel_store',
  // 0.9.7-G5 logistics.
  'freight_depot',
  'rail_station',
  // 0.9.7-G6 settlement.
  'farm',
  'water_treatment',
  'food_factory',
  'housing_module',
  'supply_hub',
  'consumer_goods_factory',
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

// D-69, K4: records the tops of the parts a concept model adds, so the belt surface can be checked against beltTop.
function recorder() {
  const tops: (() => number)[] = []
  const kit = {
    box: (_w: number, h: number, _d: number, _x: number, y: number) => {
      tops.push(() => y + h / 2)
      return { rotation: { x: 0, y: 0, z: 0 } }
    },
    cyl: (w: number, h: number, _x: number, y: number) => {
      const part = { rotation: { x: 0, y: 0, z: 0 } }
      tops.push(() => y + (part.rotation.x || part.rotation.z ? w / 2 : h / 2))
      return part
    },
    m: {},
  } as unknown as ConceptKit
  return { kit, tops }
}

it('Bandoberfläche der Konzeptbänder liegt auf beltTop, der Höhe, auf der die Güter laufen', () => {
  for (const kind of ['belt', 'belt_mk2', 'curve', 'curve_mk2'] as const)
    for (const left of [false, true]) {
      const { kit, tops } = recorder()
      expect(conceptModel(kind, kit, left), kind).toBe(true)
      expect(
        tops.some((top) => Math.abs(top() - beltTop) < 1e-9),
        kind,
      ).toBe(true)
    }
  expect(beltTop).toBe(0.61)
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
    expect(persistSettings({ ...readSettings(), modelStyle: 'previous' })).toBe(true)
    expect(readSettings().modelStyle).toBe('previous')
    // An unknown stored value falls back to the default.
    store.set('iron-frontier.settings', JSON.stringify({ modelStyle: 'unbekannt' }))
    expect(readSettings().modelStyle).toBe('concept')
  } finally {
    vi.unstubAllGlobals()
  }
})
