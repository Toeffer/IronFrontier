import { expect, it } from 'vitest'
import { type Bag, type Kind, type Tech } from '../../src/data/catalog'
import { stageOneKw } from '../../src/data/civilization'
import { SessionWorld } from '../../src/simulation/objectives'
import { settlementSpec } from '../../src/simulation/settlement'
import { statusHint, warningStatus } from '../../src/simulation/inspector'
import { newWorldDraft, readNewWorld } from '../../src/ui/new-world'

// D-100 (Z5): Energie zählt. Genutzt ist, was die Netze wirklich liefern; Stufe 1 ist die Sonnenleistung auf den
// Planetenquerschnitt. Die Siedlung zieht Strom je Einwohner, und der Kohlegenerator verbrennt auch Kanister.
const learn = (w: SessionWorld, tech: Tech): void => {
  if (w.researched.includes(tech)) return
  for (const t of w.techs[tech].requires) learn(w, t)
  w.researched.push(tech)
}
function world(civilization: boolean) {
  const read = readNewWorld(newWorldDraft())
  if ('error' in read) throw Error(read.error)
  const w = new SessionWorld(true, 'industrial', read.spec, civilization)
  learn(w, 'settlement_services')
  learn(w, 'power_grid')
  return w
}
function put(w: SessionWorld, kind: Kind, x: number, z: number, stock: Bag = {}) {
  for (let d = 0; d < 8; d++)
    for (const [dx, dz] of [[0, 0], [d, 0], [0, d], [-d, 0], [0, -d], [d, d], [-d, -d]]) {
      const at = { x: x + dx, z: z + dz }
      w.inventory = w.buildCost(kind, at)
      if (w.place({ kind, ...at, rotation: 0, left: false }, { ...at, px: at.x * 4 - 3, pz: at.z * 4 - 3, range: 3 }) === 'ok') {
        const b = w.at(at.x, at.z)!
        b.input = { ...stock }
        w.inventory = {}
        return b
      }
    }
  throw Error('kein Platz für ' + kind)
}
function wire(w: SessionWorld, pole: { id: number }, ...ends: { id: number }[]) {
  w.inventory = { copper_wire: 200 }
  for (const e of ends) expect(w.connect(pole.id, e.id, 4)).toBe('ok')
  w.inventory = {}
}
const run = (w: SessionWorld, n: number) => {
  for (let i = 0; i < n; i++) w.step()
}

it('Z5: Stufe 1 kommt aus der Planetengröße: Umfang = Kartenbreite, 1 361 W/m² auf π R²', () => {
  // Karte „Groß“: 2 048 Felder zu 4 m sind 8 192 m Umfang, R = 1 304 m, rund 7,3 GW.
  expect(stageOneKw({ width: 2048, cellMeters: 4 }) / 1e6).toBeCloseTo(7.27, 2)
  // Tutorial: 512 m Umfang, R = 81,5 m, rund 28 MW.
  expect(stageOneKw({ width: 128, cellMeters: 4 }) / 1000).toBeCloseTo(28.4, 1)
})

it('Z5: genutzt ist nur, was die Netze liefern; leer laufende Kraftwerke zählen nicht', () => {
  const w = world(true)
  const power = put(w, 'coal_generator', 60, 40, { coal: 10 }),
    pole = put(w, 'power_pole', 62, 40),
    smelter = put(w, 'smelter', 64, 40)
  expect(w.setRecipe(smelter, 'smelt_iron')).toBe('ok')
  wire(w, pole, power)
  run(w, 5)
  // Ein Kraftwerk ohne Verbraucher: 1 MW bereit, genutzt wird nichts.
  expect(w.generationCapacity(power)).toBeGreaterThan(0)
  expect(w.usedPower).toBe(0)
  wire(w, pole, smelter)
  smelter.input = { iron_ore: 20 }
  run(w, 5)
  expect(w.usedPower).toBe(w.loadOf(smelter))
  expect(w.usedPower).toBe(100)
})

it('Z5: der Hub zieht im Zivilisationsprofil 1 kW je Einwohner; Industrie bleibt bei 10 kW', () => {
  for (const civilization of [true, false]) {
    const w = world(civilization)
    if (!civilization) w.researched.push('regional_supply' as Tech)
    const hub = civilization ? put(w, 'supply_hub', 50, 50, { coal: 400, iron_rod: 400 }) : null
    if (!hub) {
      expect(w.loadOf({ kind: 'supply_hub', id: -1 } as never)).toBe(10)
      continue
    }
    const s = w.settlements[0]
    expect(w.loadOf(hub)).toBe(10 + s.population)
    s.population = 40
    expect(w.loadOf(hub)).toBe(50)
    // Ein Netz mit Hub und Generator liefert den ganzen Bedarf, die Siedlung bleibt versorgt.
    const pole = put(w, 'power_pole', 47, 50),
      power = put(w, 'coal_generator', 47, 48, { coal: 30 })
    wire(w, pole, hub, power)
    run(w, settlementSpec.minute)
    expect(w.usedPower).toBe(50)
    expect(s.last?.power).toBe(100)
  }
})

it('Z5: der Kohlegenerator verbrennt im Zivilisationsprofil auch Brennstoffkanister', () => {
  for (const civilization of [true, false]) {
    const w = world(civilization)
    const power = put(w, 'coal_generator', 60, 40),
      pole = put(w, 'power_pole', 62, 40),
      smelter = put(w, 'smelter', 64, 40)
    expect(w.setRecipe(smelter, 'smelt_iron')).toBe('ok')
    smelter.input = { iron_ore: 200 }
    wire(w, pole, power, smelter)
    w.inventory = { fuel_canister: 4 }
    expect(w.refuel(power)).toBe(civilization ? 'ok' : 'fuel')
    if (!civilization) continue
    expect(power.input).toEqual({ fuel_canister: 4 })
    run(w, 600)
    expect(w.powered(smelter)).toBe(true)
    // 100 kW für eine Minute sind 6 MJ; ein Kanister trägt 360 MJ, also ist einer angebrochen.
    expect(power.input.fuel_canister).toBe(3)
    // Kohle geht vor, wenn beides da ist.
    w.inventory = { coal: 5 }
    expect(w.refuel(power)).toBe('ok')
    expect(power.input).toEqual({ fuel_canister: 3, coal: 5 })
  }
})

it('Z6: ein Generator meldet „Brennstoff knapp“, zwei Minuten bevor er stillsteht (nur im Zivilisationsprofil)', () => {
  for (const civilization of [true, false]) {
    const w = world(civilization)
    const power = put(w, 'coal_generator', 60, 40, { coal: 1 }),
      pole = put(w, 'power_pole', 62, 40),
      smelter = put(w, 'smelter', 64, 40)
    expect(w.setRecipe(smelter, 'smelt_iron')).toBe('ok')
    smelter.input = { iron_ore: 200 }
    wire(w, pole, power, smelter)
    run(w, 5)
    expect(w.status(power)).toBe('Liefert Strom')
    // Eine Kohle trägt 262,5 MJ: bei voller Leistung (1 000 kW) 4,4 Minuten. Gezählt wird mit voller Leistung.
    expect(w.fuelTicks(power)).toBeGreaterThan(1200)
    expect(warningStatus(w, power)).toBe('Liefert Strom')
    let n = 0
    while (w.fuelTicks(power) >= 1200 && n++ < 40000) w.step()
    expect(w.fuelTicks(power)).toBeGreaterThan(0)
    expect(w.status(power)).toBe('Liefert Strom')
    expect(warningStatus(w, power)).toBe(civilization ? 'Brennstoff knapp' : 'Liefert Strom')
  }
  expect(statusHint('Brennstoff knapp')).toContain('nachfüllen')
})
