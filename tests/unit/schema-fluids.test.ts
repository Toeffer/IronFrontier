import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'
import { recipes, type Tech } from '../../src/data/catalog'
import { techs } from '../../src/data/tech'
import { decode, encode } from '../../src/persistence/schema'
import { spawn } from '../../src/core/terrain'
import { SessionWorld } from '../../src/simulation/objectives'

const dir = join(dirname(fileURLToPath(import.meta.url)), '../fixtures/saves')

function load(name: string) {
  return readFileSync(join(dir, name), 'utf8')
}

// Post-order walk of the prerequisites: a valid research order that ends at tech.
function chainTo(tech: Tech): Tech[] {
  const done: Tech[] = []
  const visit = (t: Tech) => {
    if (done.includes(t)) return
    for (const p of techs[t].requires) visit(p)
    done.push(t)
  }
  visit(tech)
  return done
}

const fluidStock = {
  steel_plate: 60,
  steel_beam: 60,
  frame: 30,
  electric_motor: 10,
  cable: 40,
  concrete: 30,
  gear: 10,
  iron_plate: 20,
  iron_rod: 20,
  copper_wire: 20,
}

function placeIn(w: SessionWorld, kind: 'belt' | 'pipe' | 'valve' | 'tank' | 'refinery' | 'generator' | 'smelter', x: number, z: number, rotation = 0) {
  const aim = { x, z, range: 5, px: x * 4 - 1, pz: z * 4 + 2 }
  expect(w.place({ kind, x, z, rotation, left: false }, aim)).toBe('ok')
  return w.at(x, z)!
}

function fluidWorld() {
  const w = new SessionWorld()
  w.researched = chainTo('industrial_chemistry')
  w.inventory = { ...fluidStock }
  const place = (kind: 'belt' | 'pipe' | 'valve' | 'tank' | 'refinery' | 'generator' | 'smelter', x: number, z: number, rotation = 0) =>
    placeIn(w, kind, x, z, rotation)
  place('belt', 24, 46)
  place('smelter', 24, 48)
  w.setRecipe(w.at(24, 48)!, 'smelt_iron')
  place('tank', 20, 40)
  place('pipe', 21, 40, 1)
  place('valve', 22, 40, 1)
  place('pipe', 23, 40, 1)
  place('generator', 27, 36)
  const ref = place('refinery', 30, 40)
  w.setRecipe(ref, 'refine_crude')
  w.at(20, 40)!.fluid = { crude_oil: 5000 }
  const valve = w.at(22, 40)!
  valve.open = false
  valve.filter = 'acid'
  valve.fluid = { acid: 200 }
  // Mid-job: crude is already taken into the job, the buffer holds the previous batch.
  ref.fluid = { light_oil: 5000, heavy_oil: 2000 }
  ref.job = { remaining: 120, consumed: {}, fluid: { crude_oil: 30000 } }
  return w
}

it.each(['v1-m7-running-factory.json', 'v2-020-follow-up.json', 'v4-030-phase-a.json', 'v5-040-phase-b.json', 'v6-050-phase-c-delivery.json'])(
  'Spielstand %s lädt und wird als Schema 9 geschrieben',
  (name) => {
    const { world, pose } = decode(load(name))
    expect(JSON.parse(encode(world, pose)).schemaVersion).toBe(16)
  },
)

it('Schema 6 wird ohne Änderung auf Schema 9 gehoben', () => {
  const text = load('v6-050-phase-c-delivery.json')
  const before = JSON.parse(text)
  const { world, pose } = decode(text)
  const migrated = JSON.parse(encode(world, pose))
  expect(migrated.schemaVersion).toBe(16)
  expect(migrated.buildings).toEqual(before.buildings)
})

it('erhält Fluidinhalt, Ventil, Tank und laufenden Auftrag über Laden und Speichern', () => {
  const w = fluidWorld()
  const text = encode(w, spawn)
  const restored = decode(text)
  expect(restored.world.sorted()).toEqual(w.sorted())
  // Key order can differ on the first pass (place() vs decode()), so stability is checked from the decoded state.
  const once = encode(restored.world, restored.pose)
  expect(JSON.parse(once)).toEqual(JSON.parse(text))
  expect(encode(decode(once).world, restored.pose)).toBe(once)
  expect(JSON.parse(text).schemaVersion).toBe(16)
})

it('speichert Rohre nach einem Tick ohne Fluidfeld', () => {
  const w = new SessionWorld()
  w.researched = chainTo('fluid_handling')
  w.inventory = { ...fluidStock }
  placeIn(w, 'pipe', 21, 40, 1)
  placeIn(w, 'pipe', 22, 40, 1)
  placeIn(w, 'tank', 23, 40, 1)
  w.step()
  for (const b of w.sorted()) if (b.kind === 'pipe') expect(b).not.toHaveProperty('fluid')
  expect(() => decode(encode(w, spawn))).not.toThrow()
})

it('speichert ein laufendes Raffinerierezept mit Fluid in Puffern und Rohren', () => {
  const w = new SessionWorld()
  w.researched = chainTo('industrial_chemistry')
  w.inventory = { ...fluidStock }
  placeIn(w, 'generator', 27, 36)
  const tank = placeIn(w, 'tank', 31, 36)
  tank.drain = true
  tank.fluid = { crude_oil: 50000 }
  placeIn(w, 'pipe', 31, 37)
  const valve = placeIn(w, 'valve', 31, 38)
  valve.open = true
  placeIn(w, 'pipe', 31, 39)
  const ref = placeIn(w, 'refinery', 30, 40)
  w.setRecipe(ref, 'refine_crude')
  for (let i = 0; i < 600 && !ref.job; i++) w.step()
  for (let i = 0; i < 20; i++) w.step()
  // Mid-job: 30 L are in the job, and the rest of the crude still sits in the tank and the valve.
  expect(ref.job?.fluid).toEqual({ crude_oil: 30000 })
  expect(tank.fluid?.crude_oil ?? 0).toBeGreaterThan(0)
  const restored = decode(encode(w, spawn))
  expect(restored.world.sorted()).toEqual(w.sorted())
  for (const b of w.sorted()) if (b.kind === 'pipe') expect(b).not.toHaveProperty('fluid')
})

it('lehnt Fluidfelder ab, die Schema 7 nicht kennt', () => {
  const text = encode(fluidWorld(), spawn)
  const reject = (edit: (find: (kind: string) => Record<string, unknown>) => void, field: string) => {
    const doc = JSON.parse(text) as { buildings: Record<string, unknown>[] }
    edit((kind) => doc.buildings.find((b) => b.kind === kind)!)
    expect(() => decode(JSON.stringify(doc))).toThrow('Ungültiger Spielstand · ' + field)
  }
  reject((find) => (find('belt').fluid = { water: 1 }), 'Flüssigkeit')
  reject((find) => (find('tank').fluid = { crude_oil: 1, water: 1 }), 'Flüssigkeit')
  reject((find) => (find('tank').fluid = { crude_oil: 1_000_001 }), 'Flüssigkeit')
  reject((find) => (find('tank').fluid = { crude_oil: 1.5 }), 'Flüssigkeit')
  reject((find) => (find('tank').fluid = { crude_oil: 0 }), 'Flüssigkeit')
  reject((find) => (find('valve').fluid = { water: 100 }), 'Ventil')
  reject((find) => (find('refinery').fluid = { acid: 100 }), 'Flüssigkeit')
  reject((find) => (find('refinery').fluid = { crude_oil: 60001 }), 'Flüssigkeit')
  reject((find) => (find('refinery').fluid = { light_oil: 20001, heavy_oil: 2000 }), 'Reservierung')
  reject((find) => ((find('refinery').job as Record<string, unknown>).fluid = { crude_oil: 29999 }), 'Auftragsflüssigkeit')
  reject(
    (find) => (find('smelter').job = { remaining: 3, consumed: recipes.smelt_iron.input, fluid: { water: 1 } }),
    'Auftragsflüssigkeit',
  )
  reject((find) => delete find('tank').drain, 'Tank')
})
