import { expect, it } from 'vitest'
import { spawnPose } from '../../src/core/terrain-access'
import { goal, type Bag, type Kind, type Tech } from '../../src/data/catalog'
import { regionOf } from '../../src/data/regions'
import { decode, encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'
import { settlementDemand, settlementSpec } from '../../src/simulation/settlement'
import { newWorldDraft, readNewWorld } from '../../src/ui/new-world'

// D-100 (Z2): die ersten Siedler kommen früh ans Werk und brauchen anfangs nur Kohle, Eisenstangen und Strom.
function world(civilization: boolean): SessionWorld {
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
      const result = w.place({ kind, ...at, rotation: 0, left: false }, { ...at, px: at.x * 4 - 3, pz: at.z * 4 - 3, range: 3 })
      if (result === 'ok') {
        const b = w.at(at.x, at.z)!
        b.input = { ...stock }
        w.inventory = {}
        return b
      }
    }
  throw Error('kein Platz für ' + kind)
}
// Forschung samt Voraussetzungen in gültiger Reihenfolge, wie ein Spielstand sie verlangt.
const learn = (w: SessionWorld, tech: Tech): void => {
  if (w.researched.includes(tech)) return
  for (const t of w.techs[tech].requires) learn(w, t)
  w.researched.push(tech)
}
const minute = (w: SessionWorld) => {
  for (let i = 0; i < settlementSpec.minute; i++) w.step()
}

it('Z2: der Hub steht am Werk, zehn Siedler brauchen Kohle, Stangen und Strom', () => {
  const civ = world(true),
    old = world(false)
  // Im Industrieprofil bleibt der Hub der Ostregion vorbehalten.
  old.inventory = old.buildCost('supply_hub', { x: 50, z: 50 })
  expect(old.check({ kind: 'supply_hub', x: 50, z: 50, rotation: 0, left: false }, { x: 50, z: 50, px: 197, pz: 197, range: 3 })).toBe('region')
  const hub = put(civ, 'supply_hub', 50, 50)
  expect(regionOf(hub.x, hub.z, civ.spec)).toBe('home')
  const s = civ.settlements[0]
  expect(s).toMatchObject({ region: 'home', population: 10 })
  // Z4: 10 Siedler brauchen 0,4 Kohle und 0,2 Stangen je Minute; Bruchteile laufen weiter.
  expect(settlementDemand(civ, s)).toMatchObject({ coal: 0, iron_rod: 0 })
  // Ohne Kohle und Strom ist die Siedlung nicht versorgt; in der dritten Minute ist die erste ganze Kohle fällig.
  // Nahrung und Wasser sind noch kein Bedarf.
  for (let i = 0; i < 3; i++) minute(civ)
  expect(s.last).toMatchObject({ coal: 0, food: 100, potable_water: 100, power: 0 })
  // Von Hand: nur Siedlungswaren gehen in den Hub, der Rest bleibt im Inventar.
  civ.inventory = { coal: 30, iron_rod: 20, iron_plate: 5 }
  expect(civ.stow(hub)).toBe('ok')
  expect(hub.input).toEqual({ coal: 30, iron_rod: 20 })
  expect(civ.inventory).toMatchObject({ iron_plate: 5 })
  for (let i = 0; i < 5; i++) minute(civ)
  expect(s.last).toMatchObject({ coal: 100, iron_rod: 100 })
  expect(hub.input.coal).toBeLessThan(30)
  expect(hub.input.iron_rod).toBeLessThan(20)
  // Mit „Wasser und Nahrung“ kommen Nahrung und Trinkwasser als Bedarf hinzu.
  // Ohne Strom ist die Siedlung inzwischen auf 5 geschrumpft: die erste ganze Nahrung ist in der zweiten Minute fällig.
  learn(civ, 'water_and_food')
  expect(s.population).toBe(5)
  for (let i = 0; i < 2; i++) minute(civ)
  expect(s.last).toMatchObject({ food: 0, potable_water: 0 })
  // Speichern und Laden halten die Siedlung am Werk samt neuen Bedarfen.
  const pose = { ...spawnPose(civ.spec), yaw: 0, pitch: 0 },
    raw = encode(civ, pose),
    back = decode(raw).world as SessionWorld
  expect(back.civilization).toBe(true)
  expect(JSON.parse(encode(back, pose))).toEqual(JSON.parse(raw))
})
