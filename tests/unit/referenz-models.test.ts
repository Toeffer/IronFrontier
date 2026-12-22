import { expect, it } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import type { Kind } from '../../src/data/catalog'
import { conceptModel, type ConceptKit } from '../../src/rendering/concept'
import { signalSymbol } from '../../src/rendering/animated'
import { FactoryView } from '../../src/rendering/factory'
import { Mesh, type Landscape } from '../../src/rendering/landscape'

// 0.9.7-B (D-72): the referenced machines. Each template stays inside its 4 m cell (plus 0.05 m) and uses at most five materials.
const referenced: { kind: Kind; variant: string; name: string }[] = [
  { kind: 'miner', variant: '', name: 'Miner' },
  { kind: 'smelter', variant: '', name: 'Schmelzer' },
  { kind: 'constructor', variant: '', name: 'Konstruktor' },
  { kind: 'storage', variant: '', name: 'Lager' },
  { kind: 'generator', variant: '', name: 'Generator' },
  { kind: 'generator', variant: 'Bio', name: 'Generator Bio' },
]

it('Referenzmaschinen bauen im NullEngine-Szenario und bleiben im Grundriss', () => {
  const engine = new NullEngine()
  try {
    const scene = new Scene(engine)
    new FactoryView(scene, {} as Landscape, 'concept')
    for (const { name } of referenced) {
      const template = scene.meshes.find((m) => m.name === name) as Mesh | undefined
      expect(template, name).toBeDefined()
      expect(template!.getTotalIndices(), name).toBeGreaterThan(0)
      const box = template!.getBoundingInfo().boundingBox
      for (const axis of ['x', 'z'] as const) {
        expect(box.minimum[axis], name + ' ' + axis).toBeGreaterThanOrEqual(-2.05)
        expect(box.maximum[axis], name + ' ' + axis).toBeLessThanOrEqual(2.05)
      }
      // Port markers add their own materials to every template; the five-material rule is checked on the model parts below.
    }
  } finally {
    engine.dispose()
  }
})

// The same footprint and material check without a scene: every box and cylinder a concept model adds.
function recorder() {
  const materials = new Set<unknown>()
  const extent = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity }
  const grow = (x: number, z: number, rx: number, rz: number) => {
    extent.minX = Math.min(extent.minX, x - rx)
    extent.maxX = Math.max(extent.maxX, x + rx)
    extent.minZ = Math.min(extent.minZ, z - rz)
    extent.maxZ = Math.max(extent.maxZ, z + rz)
  }
  const part = () => ({ rotation: { x: 0, y: 0, z: 0 } })
  const kit = {
    box: (w: number, _h: number, d: number, x: number, _y: number, z: number, m: unknown, angle = 0) => {
      materials.add(m)
      grow(
        x,
        z,
        (Math.abs(w * Math.cos(angle)) + Math.abs(d * Math.sin(angle))) / 2,
        (Math.abs(w * Math.sin(angle)) + Math.abs(d * Math.cos(angle))) / 2,
      )
      return part()
    },
    cyl: (w: number, _h: number, x: number, _y: number, z: number, m: unknown) => {
      materials.add(m)
      grow(x, z, w / 2, w / 2)
      return part()
    },
  }
  return { kit, materials, extent }
}

it('Konzeptmodelle der Referenzmaschinen: Grundriss und Materialzahl je Modell', () => {
  const mats = { orange: 'o', graphite: 'g', steel: 's', petrol: 'p', cyan: 'c', hot: 'h', ceramic: 'k', board: 'b', rubber: 'r', concrete: 'n', glass: 'l' }
  for (const { kind, variant, name } of referenced) {
    const { kit, materials, extent } = recorder()
    expect(conceptModel(kind, { ...kit, m: mats } as unknown as ConceptKit, false, variant), name).toBe(true)
    expect(extent.minX, name).toBeGreaterThanOrEqual(-2.05)
    expect(extent.minZ, name).toBeGreaterThanOrEqual(-2.05)
    expect(extent.maxX, name).toBeLessThanOrEqual(2.05)
    expect(extent.maxZ, name).toBeLessThanOrEqual(2.05)
    expect(materials.size, name).toBeLessThanOrEqual(5)
  }
})

// 0.9.7-B (D-72): the shape code of each status.
it('Statuscode: Betrieb Punkt, Warnung Dreieck, Störung Kreuz, Ruhe Strich', () => {
  expect(signalSymbol('work')).toBe('dot')
  expect(signalSymbol('warn')).toBe('triangle')
  expect(signalSymbol('error')).toBe('cross')
  expect(signalSymbol('idle')).toBe('dash')
})

it('Die Feldwerkstatt steht auf ihrer Zelle und auf dem Boden', async () => {
  const { WorkshopDecor } = await import('../../src/rendering/workshop')
  const { workshopTile: tileOf } = await import('../../src/rendering/nature')
  const workshopTile = tileOf()!
  const { CELL, ground } = await import('../../src/core/terrain')
  const engine = new NullEngine()
  try {
    const scene = new Scene(engine)
    const decor = new WorkshopDecor(scene)
    for (const stage of [1, 2, 3]) {
      decor.update(stage)
      const parts = scene.meshes.filter((m) => !m.isDisposed())
      expect(parts.length, 'Stufe ' + stage).toBeGreaterThan(0)
      for (const part of parts) {
        part.computeWorldMatrix(true)
        const { minimumWorld: lo, maximumWorld: hi } = part.getBoundingInfo().boundingBox
        expect(lo.x, part.name).toBeGreaterThanOrEqual(workshopTile.x * CELL)
        expect(hi.x, part.name).toBeLessThanOrEqual((workshopTile.x + 1) * CELL)
        expect(lo.z, part.name).toBeGreaterThanOrEqual(workshopTile.z * CELL)
        expect(hi.z, part.name).toBeLessThanOrEqual((workshopTile.z + 1) * CELL)
        // Legs, kiln and mound start on the ground; the bench tops rest on their legs.
        if (!/tisch|Metallwerkbank$/.test(part.name)) expect(Math.abs(lo.y - ground((lo.x + hi.x) / 2, (lo.z + hi.z) / 2)), part.name).toBeLessThan(0.05)
      }
    }
    decor.update(-1)
    expect(scene.meshes.filter((m) => !m.isDisposed()).length).toBe(0)
  } finally {
    engine.dispose()
  }
})

// 0.9.7 heavy industry: footprint, at most five materials, and furnace glow faces inside the footprint and in front of the model.
it('Schwerindustrie: Grundriss, Materialzahl und Glutflächen', async () => {
  const { furnaceGlow } = await import('../../src/rendering/animated')
  const { catalog } = await import('../../src/data/catalog')
  const mats = { orange: 'o', graphite: 'g', steel: 's', petrol: 'p', cyan: 'c', hot: 'h', ceramic: 'k', board: 'b', rubber: 'r', concrete: 'n', glass: 'l' }
  for (const kind of ['coke_oven', 'steelworks', 'aluminum_plant', 'alloy_foundry'] as const) {
    const { kit, materials, extent } = recorder(),
      half = catalog[kind].size * 2 + 0.05
    expect(conceptModel(kind, { ...kit, m: mats } as unknown as ConceptKit), kind).toBe(true)
    expect(Math.max(-extent.minX, extent.maxX, -extent.minZ, extent.maxZ), kind).toBeLessThanOrEqual(half)
    expect(materials.size, kind).toBeLessThanOrEqual(5)
    // The glow shows only while working, so the static model keeps no hot material.
    expect(materials.has('h'), kind).toBe(false)
    const faces = furnaceGlow.get(kind)!
    expect(faces.length, kind).toBeGreaterThan(0)
    for (const g of faces) {
      expect(Math.abs(g.x) + g.w / 2, kind).toBeLessThanOrEqual(half)
      expect(Math.abs(g.z), kind).toBeLessThanOrEqual(half)
      expect(g.y - g.h / 2, kind).toBeGreaterThan(0.3)
    }
  }
})

// 0.9.7-G2 chemistry: at most five materials, stirrers and the flare inside the footprint and above the base plate.
// The valve is left out: its pipe body flanges reach across the cell edge to meet the neighbouring pipes.
it('Chemie: Materialzahl, Rührwerke und Fackel im Grundriss', async () => {
  const { furnaceGlow, stirrers, pumpBeam } = await import('../../src/rendering/animated')
  const { catalog } = await import('../../src/data/catalog')
  const mats = { orange: 'o', graphite: 'g', steel: 's', petrol: 'p', cyan: 'c', hot: 'h', ceramic: 'k', board: 'b', rubber: 'r', concrete: 'n', glass: 'l' }
  const kinds = ['water_pump', 'oil_pump', 'refinery', 'polymer_plant', 'chemical_plant', 'polymer_depot', 'fuel_storage', 'tank'] as const
  for (const kind of kinds) {
    const { kit, materials, extent } = recorder(),
      half = catalog[kind].size * 2 + 0.05
    expect(conceptModel(kind, { ...kit, m: mats } as unknown as ConceptKit), kind).toBe(true)
    expect(Math.max(-extent.minX, extent.maxX, -extent.minZ, extent.maxZ), kind).toBeLessThanOrEqual(half)
    expect(materials.size, kind).toBeLessThanOrEqual(5)
    for (const p of [...(stirrers.get(kind) ?? []), ...(furnaceGlow.get(kind) ?? [])]) {
      expect(Math.abs(p.x) + 0.45, kind).toBeLessThanOrEqual(half)
      expect(Math.abs(p.z) + 0.45, kind).toBeLessThanOrEqual(half)
      expect(p.y, kind).toBeGreaterThan(0.3)
    }
  }
  expect(stirrers.get('polymer_plant')!.length).toBe(3)
  expect(furnaceGlow.get('refinery')!.length).toBe(2)
  // The 3 m beam turns with the pump: it must stay inside the 4 m cell at every rotation.
  expect(Math.abs(pumpBeam.z) + 1.5, 'Schwengel').toBeLessThanOrEqual(2.05)
})

// 0.9.7-G3 electronics: at most five materials and no hot material; the furnace glow and the spinning parts inside the footprint.
it('Elektronik: Materialzahl, Ofenglut, Polierkopf und Lüfter im Grundriss', async () => {
  const { furnaceGlow, stirrers } = await import('../../src/rendering/animated')
  const { catalog } = await import('../../src/data/catalog')
  const mats = { orange: 'o', graphite: 'g', steel: 's', petrol: 'p', cyan: 'c', hot: 'h', ceramic: 'k', board: 'b', rubber: 'r', concrete: 'n', glass: 'l' }
  for (const kind of ['silicon_furnace', 'wafer_station', 'semiconductor_fab', 'pcb_line', 'electronics_assembler'] as const) {
    const { kit, materials, extent } = recorder(),
      half = catalog[kind].size * 2 + 0.05
    expect(conceptModel(kind, { ...kit, m: mats } as unknown as ConceptKit), kind).toBe(true)
    expect(Math.max(-extent.minX, extent.maxX, -extent.minZ, extent.maxZ), kind).toBeLessThanOrEqual(half)
    expect(materials.size, kind).toBeLessThanOrEqual(5)
    expect(materials.has('h'), kind).toBe(false)
    for (const p of [...(stirrers.get(kind) ?? []), ...(furnaceGlow.get(kind) ?? [])]) {
      expect(Math.abs(p.x) + 0.6, kind).toBeLessThanOrEqual(half)
      expect(Math.abs(p.z) + 0.6, kind).toBeLessThanOrEqual(half)
      expect(p.y, kind).toBeGreaterThan(0.3)
    }
  }
  expect(furnaceGlow.get('silicon_furnace')!.length).toBe(1)
  expect(stirrers.get('wafer_station')!.length).toBe(1)
  expect(stirrers.get('semiconductor_fab')!.length).toBe(1)
})

// 0.9.7-G4 energy: concept models for the six energy buildings, at most five materials, fan inside the tower mouth.
it('Energie: Konzeptmodelle, Materialzahl, Ladeanzeige und Kühlturmlüfter', async () => {
  const { stirrers } = await import('../../src/rendering/animated')
  const { catalog } = await import('../../src/data/catalog')
  const { bankSegmentX, bankSegmentY, bankSegmentZ } = await import('../../src/rendering/factory')
  const mats = { orange: 'o', graphite: 'g', steel: 's', petrol: 'p', cyan: 'c', hot: 'h', ceramic: 'k', board: 'b', rubber: 'r', concrete: 'n', glass: 'l' }
  for (const kind of ['battery_factory', 'storage_bank', 'fuel_plant', 'reactor', 'cooling_station', 'spent_fuel_store'] as const) {
    const { kit, materials, extent } = recorder(),
      half = catalog[kind].size * 2 + 0.05
    expect(conceptModel(kind, { ...kit, m: mats } as unknown as ConceptKit), kind).toBe(true)
    expect(Math.max(-extent.minX, extent.maxX, -extent.minZ, extent.maxZ), kind).toBeLessThanOrEqual(half)
    expect(materials.size, kind).toBeLessThanOrEqual(5)
  }
  // The lit charge segments sit just in front of the panel on the middle front cabinet.
  expect(bankSegmentY).toBe(1.75)
  expect(bankSegmentZ).toBeGreaterThan(2.12)
  for (const x of bankSegmentX) expect(Math.abs(x + 0.55)).toBeLessThan(0.5)
  // The fan turns inside the 3.2 m mouth of the 5 m tower.
  expect(stirrers.get('cooling_station')).toEqual([{ x: 0, y: 5.0, z: 0 }])
})

// 0.9.7-G5 logistics: freight depot and freight station in the kit, at most five materials, truck bay clear of parts.
// Curves are left out: their belt reaches across the cell edge to meet the next piece.
it('Logistik: Konzeptmodelle, Materialzahl und freie LKW-Fläche', async () => {
  const { catalog } = await import('../../src/data/catalog')
  const mats = { orange: 'o', graphite: 'g', steel: 's', petrol: 'p', cyan: 'c', hot: 'h', ceramic: 'k', board: 'b', rubber: 'r', concrete: 'n', glass: 'l' }
  for (const [kind, left] of [['freight_depot', false], ['rail_station', false], ['splitter', false], ['merger', false], ['belt', false], ['belt_mk2', false], ['buffer', false]] as const) {
    const { kit, materials, extent } = recorder(),
      half = catalog[kind].size * 2 + 0.05
    expect(conceptModel(kind, { ...kit, m: mats } as unknown as ConceptKit, left), kind).toBe(true)
    expect(Math.max(-extent.minX, extent.maxX, -extent.minZ, extent.maxZ), kind).toBeLessThanOrEqual(half)
    expect(materials.size, kind).toBeLessThanOrEqual(5)
    expect(materials.has('h'), kind).toBe(false)
  }
  // Truck bay of the freight depot (x -3.7..-0.3, z 0.3..3.7): nothing above 0.4 m except the gantry posts and beam.
  const parts: { x: number; y: number; z: number; w: number; d: number; h: number }[] = []
  const kit = {
    box: (w: number, h: number, d: number, x: number, y: number, z: number) => (parts.push({ x, y, z, w, d, h }), { rotation: { x: 0, y: 0, z: 0 } }),
    cyl: (w: number, h: number, x: number, y: number, z: number) => (parts.push({ x, y, z, w, d: w, h }), { rotation: { x: 0, y: 0, z: 0 } }),
    m: mats,
  } as unknown as ConceptKit
  conceptModel('freight_depot', kit)
  const inBay = parts.filter((p) => p.x + p.w / 2 > -3.7 && p.x - p.w / 2 < -0.3 && p.z + p.d / 2 > 0.3 && p.z - p.d / 2 < 3.7 && p.y - p.h / 2 < 2.4 && p.y + p.h / 2 > 0.4)
  expect(inBay.every((p) => p.w <= 0.22 && p.d <= 0.22), JSON.stringify(inBay)).toBe(true)
})

// 0.9.7-G6 settlement: the six settlement buildings in the kit, at most five materials, moving parts and lit windows inside the footprint.
it('Siedlung: Konzeptmodelle, Materialzahl, Räumerbrücken, Regner und Fensterlicht', async () => {
  const { furnaceGlow, stirrers, clarifiers } = await import('../../src/rendering/animated')
  const { catalog } = await import('../../src/data/catalog')
  const mats = { orange: 'o', graphite: 'g', steel: 's', petrol: 'p', cyan: 'c', hot: 'h', ceramic: 'k', board: 'b', rubber: 'r', concrete: 'n', glass: 'l' }
  for (const kind of ['farm', 'water_treatment', 'food_factory', 'housing_module', 'supply_hub', 'consumer_goods_factory'] as const) {
    const { kit, materials, extent } = recorder(),
      half = catalog[kind].size * 2 + 0.05
    expect(conceptModel(kind, { ...kit, m: mats } as unknown as ConceptKit), kind).toBe(true)
    expect(Math.max(-extent.minX, extent.maxX, -extent.minZ, extent.maxZ), kind).toBeLessThanOrEqual(half)
    expect(materials.size, kind).toBeLessThanOrEqual(5)
    expect(materials.has('h'), kind).toBe(false)
    for (const p of [...(stirrers.get(kind) ?? []), ...(furnaceGlow.get(kind) ?? [])]) {
      expect(Math.abs(p.x) + 0.5, kind).toBeLessThanOrEqual(half)
      expect(Math.abs(p.z), kind).toBeLessThanOrEqual(half)
      expect(p.y, kind).toBeGreaterThan(0.3)
    }
  }
  expect(furnaceGlow.get('housing_module')!.length).toBe(6)
  // The 2.3 m bridges turn inside the 2.75 m clarifiers.
  for (const x of clarifiers) expect(Math.abs(x) + 2.3 / 2, 'Räumerbrücke').toBeLessThanOrEqual(4.05)
})
