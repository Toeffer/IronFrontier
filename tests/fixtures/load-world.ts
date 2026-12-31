import type { Kind, Recipe, Tech } from '../../src/data/catalog'
import { civilizationRun } from './civilization-run'

// D-103 (G5): eine laufende Großfabrik für Messungen. Jede Zeile hat Erzlager, volle Bänder, Schmelze, Konstruktor und
// ein Kohlekraftwerk am Band; die Zeilen eines Blocks hängen an einem gemeinsamen Netz.
export function loadWorld(count: number) {
  const { w, spec, station, shift } = civilizationRun('standard'),
    centre = { x: station.x + shift, z: station.z + shift }
  const learn = (t: Tech) => {
    w.techs[t].requires.forEach(learn)
    if (!w.researched.includes(t)) w.researched.push(t)
  }
  learn('power_grid')
  learn('freight_vehicles')
  const put = (kind: Kind, x: number, z: number, recipe?: Recipe) => {
    w.inventory = { iron_plate: 100, iron_rod: 100, copper_wire: 100, concrete: 100 }
    const p = { kind, x, z, rotation: 1, left: false }
    if (w.place(p, { x, z, px: x * 4 - 8, pz: z * 4 - 14, range: 1 }) !== 'ok') return null
    const b = w.at(x, z)!
    if (recipe) w.setRecipe(b, recipe)
    return b
  }
  const row = (x: number, z: number, copper: boolean) => {
    const before = w.buildings.size,
      made = [
        put('storage', x, z + 1), ...[1, 2, 3, 4, 5].map((i) => put('belt', x + i, z + 1)), put('smelter', x + 6, z + 1, copper ? 'smelt_copper' : 'smelt_iron'),
        ...[7, 8, 9, 10, 11].map((i) => put('belt', x + i, z + 1)), put('constructor', x + 12, z + 1, copper ? 'make_wire' : 'make_plate'),
        ...[13, 14, 15, 16, 17].map((i) => put('belt', x + i, z + 1)), put('storage', x + 18, z + 1),
        put('storage', x, z + 2), ...[1, 2, 3, 4].map((i) => put('belt', x + i, z + 2)), put('coal_generator', x + 5, z + 2),
      ],
      pole = put('power_pole', x + 9, z + 2)
    if (made.some((b) => !b) || !pole) {
      for (const b of [...w.buildings.values()].slice(before)) w.demolish(b.id, 0)
      return null
    }
    w.setOutlet(made[0]!, copper ? 'copper_ore' : 'iron_ore')
    w.setOutlet(made[19]!, 'coal')
    made[0]!.input = copper ? { copper_ore: 300 } : { iron_ore: 300 }
    made[19]!.input = { coal: 300 }
    made.at(-1)!.input = { coal: 20 }
    for (const b of [made[6], made[12], made.at(-1)]) w.connect(pole.id, b!.id, 4)
    return pole
  }
  // Blöcke in Ringen um die Station, damit die Last wie eine echte Fabrik zusammensteht.
  const spots: { x: number; z: number }[] = []
  for (let x = 24; x < spec.width - 48; x += 24) for (let z = 24; z < spec.depth - 24; z += 5) spots.push({ x, z })
  spots.sort((a, b) => Math.hypot(a.x - centre.x, a.z - centre.z) - Math.hypot(b.x - centre.x, b.z - centre.z))
  const poles = new Map<string, number>()
  for (const [i, s] of spots.entries()) {
    if (w.buildings.size + 26 > count) break
    const pole = row(s.x, s.z, i % 3 === 2)
    if (!pole) continue
    poles.set(s.x + ':' + s.z, pole.id)
    for (const dz of [-5, 5]) {
      const next = poles.get(s.x + ':' + (s.z + dz))
      if (next) w.connect(pole.id, next, 4)
    }
  }
  w.inventory = {}
  return w
}
