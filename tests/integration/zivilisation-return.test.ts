import { expect, it } from 'vitest'
import { goal, type Bag, type Kind, type Tech } from '../../src/data/catalog'
import { SessionWorld } from '../../src/simulation/objectives'
import { settlementDemand, settlementHousing, settlementSpec } from '../../src/simulation/settlement'
import { newWorldDraft, readNewWorld } from '../../src/ui/new-world'

// D-100 (Z3): versorgte Einwohner sind Fachkräfte. Sie schalten Forschung frei und beschleunigen sie; Wohnhäuser
// lassen die Siedlung wachsen, und mit ihr wächst der Bedarf.
const learn = (w: SessionWorld, tech: Tech): void => {
  if (w.researched.includes(tech)) return
  for (const t of w.techs[tech].requires) learn(w, t)
  w.researched.push(tech)
}
function world(civilization: boolean) {
  const read = readNewWorld(newWorldDraft())
  if ('error' in read) throw Error(read.error)
  const w = new SessionWorld(true, 'industrial', read.spec, civilization)
  w.work.stage = 3
  w.flags.gathered = w.flags.crafted = true
  Object.assign(w.delivered, goal)
  learn(w, 'settlement_services')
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
const minutes = (w: SessionWorld, n: number) => {
  for (let i = 0; i < n * settlementSpec.minute; i++) w.step()
}
// Ein Hub mit Strom aus einem Biomassegenerator und vollem Vorrat an Kohle und Stangen.
function supplied(w: SessionWorld) {
  const hub = put(w, 'supply_hub', 50, 50, { coal: 400, iron_rod: 400 }),
    pole = put(w, 'power_pole', 47, 50),
    power = put(w, 'generator', 47, 48, { biomass: 30 })
  w.inventory = { copper_wire: 200 }
  for (const b of [hub, power]) expect(w.connect(pole.id, b.id, 4)).toBe('ok')
  w.inventory = {}
  return { hub, pole, power }
}

it('Z3: Forschung verlangt versorgte Einwohner; Mangel sperrt nur neue Forschung', () => {
  const w = world(true)
  const lab = put(w, 'research_lab', 60, 40)
  w.inventory = { iron_plate: 10, copper_wire: 10 }
  learn(w, 'surveying')
  supplied(w)
  w.inventory = { iron_ore: 20, copper_wire: 10 }
  expect(w.techs.coal_processing.people).toBe(10)
  expect(w.startResearch('coal_processing', lab.id)).toBe('people')
  minutes(w, 1)
  expect(w.skilled).toBe(10)
  expect(w.startResearch('coal_processing', lab.id)).toBe('ok')
  // Im Industrieprofil gibt es keine Schwelle und keinen Bonus.
  const old = world(false)
  expect(old.skilled).toBe(0)
  expect(old.techs.coal_processing.people).toBe(0)
})

it('Z3: Fachkräfte beschleunigen die Forschung, höchstens auf das Doppelte', () => {
  const ticks = (people: number) => {
    const w = world(true)
    const { pole } = supplied(w)
    const lab = put(w, 'research_lab', 47, 53)
    w.inventory = { copper_wire: 200 }
    expect(w.connect(pole.id, lab.id, 4)).toBe('ok')
    minutes(w, 1)
    w.settlements[0].population = people
    w.inventory = { iron_plate: 10, copper_wire: 10 }
    expect(w.startResearch('surveying', lab.id)).toBe('ok')
    const from = w.tick
    while (!w.researched.includes('surveying')) w.step()
    return w.tick - from
  }
  const base = 200
  expect(ticks(10)).toBeLessThan(base)
  expect(ticks(50)).toBeLessThan(ticks(10))
  expect(ticks(500)).toBeGreaterThanOrEqual(base / 2)
})

it('Z3: Wohnhäuser lassen die Siedlung wachsen, der Bedarf wächst mit', () => {
  const w = world(true)
  supplied(w)
  learn(w, 'housing')
  const s = w.settlements[0]
  const house = put(w, 'housing_module', 44, 50)
  w.inventory = { copper_wire: 200 }
  expect(w.connect(w.at(47, 50)!.id, house.id, 4)).toBe('ok')
  expect(settlementHousing(w, s)).toBe(70)
  const before = settlementDemand(w, s).coal!
  minutes(w, 20)
  expect(s.population).toBeGreaterThanOrEqual(50)
  expect(settlementDemand(w, s).coal!).toBeGreaterThan(before)
  // Keine einmaligen Aufträge im Zivilisationsprofil: keine Phase, kein Folgeauftrag.
  expect(w.phase).toBeUndefined()
  expect(w.nextFollowUp).toBeUndefined()
})
