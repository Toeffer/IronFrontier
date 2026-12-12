import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'
import { ore, spawn } from '../../src/core/terrain'
import type { Kind } from '../../src/data/catalog'
import { decode, encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'
import type { Building } from '../../src/simulation/world'

const v4 = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../fixtures/saves/v4-030-phase-a.json'), 'utf8')

const aim = (x: number, z: number) => ({ x, z, range: 5, px: x * 4 + 7, pz: z * 4 + 2 })

// Won phase-A world with power_grid researched and stock for lines, generators and labs.
function world() {
  const w = decode(v4).world
  w.researched = [...w.researched, 'power_grid']
  w.inventory = { iron_plate: 150, iron_rod: 120, copper_wire: 200, concrete: 8, coal: 20 }
  return w
}
function place(w: SessionWorld, kind: Kind, x: number, z: number, rotation = 0): Building {
  expect(w.place({ kind, x, z, rotation, left: false }, aim(x, z))).toBe('ok')
  return w.at(x, z)!
}
// Places up to n buildings in the 9x9 window around a centre; the first free buildable cells win.
function spots(w: SessionWorld, kind: Kind, n: number, cx: number, cz: number) {
  const out: Building[] = []
  for (let dz = -4; dz <= 4 && out.length < n; dz++)
    for (let dx = -4; dx <= 4 && out.length < n; dx++) {
      const x = cx + dx,
        z = cz + dz
      if (w.place({ kind, x, z, rotation: 0, left: false }, aim(x, z)) === 'ok') out.push(w.at(x, z)!)
    }
  expect(out.length).toBe(n)
  return out
}
function run(w: SessionWorld, ticks: number) {
  for (let i = 0; i < ticks; i++) w.step()
}
// Generator (50,45) -> pole (52,45) -> research lab (54,45), all wired.
function grid(w: SessionWorld) {
  const g = place(w, 'coal_generator', 50, 45)
  const p = place(w, 'power_pole', 52, 45)
  const r = place(w, 'research_lab', 54, 45)
  expect(w.connect(g.id, p.id, 5)).toBe('ok')
  expect(w.connect(p.id, r.id, 5)).toBe('ok')
  return { g, p, r }
}

// 0.7.2 (N2): outside the pole's area (x 50–54, z 43–47) a coal generator is "Ohne Leitung", on its edge it joins.
it('Ein Kohlegenerator außerhalb der Mastfläche meldet „Ohne Leitung“, am Rand gehört er zum Netz', () => {
  const w = world()
  place(w, 'power_pole', 52, 45)
  const out = place(w, 'coal_generator', 52, 53)
  expect(w.status(out)).toBe('Ohne Leitung')
  const edge = place(w, 'coal_generator', 54, 45)
  expect(w.status(edge)).toBe('Kein Brennstoff')
})

it('Leitungsregeln melden jeden Fehler und buchen nur bei Erfolg', () => {
  const w = world()
  const g = place(w, 'coal_generator', 50, 45)
  const p = place(w, 'power_pole', 52, 45)
  const r = place(w, 'research_lab', 54, 45)
  const legacy = place(w, 'generator', 50, 49)
  const far = place(w, 'power_pole', 52, 53)
  const too = place(w, 'power_pole', 52, 54)
  // 0.7.2 (N2): the generator at 50/45 lies in the pole's 5 × 5 area, so it joins the pole's network without a line.
  expect(w.status(g)).toBe('Kein Brennstoff')
  expect(w.status(p)).toBe('Strommast')

  expect(w.linkable(p.id, p.id)).toBe('missing')
  expect(w.linkable(p.id, 9999)).toBe('missing')
  expect(w.linkable(g.id, r.id)).toBe('line')
  expect(w.linkable(legacy.id, p.id)).toBe('line')
  expect(w.connect(p.id, too.id, 5)).toBe('reach')
  expect(w.connect(p.id, far.id, 99)).toBe('range')
  expect(w.connect(p.id, far.id, NaN)).toBe('range')

  // 32 m exactly is allowed.
  expect(w.connect(p.id, far.id, 5)).toBe('ok')
  expect(w.connect(far.id, p.id, 5)).toBe('linked')
  expect(w.connect(g.id, p.id, 5)).toBe('ok')
  expect(w.connect(p.id, g.id, 5)).toBe('linked')
  expect(w.connect(r.id, p.id, 5)).toBe('ok')
  expect(w.connect(r.id, far.id, 5)).toBe('wired')
  expect(w.connect(g.id, far.id, 5)).toBe('wired')

  w.inventory.copper_wire = 0
  expect(w.connect(far.id, too.id, 5)).toBe('cost')
  expect(w.lines).toEqual([
    [p.id, far.id],
    [g.id, p.id],
    [p.id, r.id],
  ])
  w.inventory.copper_wire = 1
  expect(w.connect(far.id, too.id, 5)).toBe('ok')
  expect(w.inventory.copper_wire).toBeUndefined()
  expect(w.lines).toHaveLength(4)
})

it('Trennen gibt den Draht zurück und meldet Fehler ohne Buchung', () => {
  const w = world()
  const { g, p, r } = grid(w)
  expect(w.disconnect(p.id, g.id, 99)).toBe('range')
  expect(w.disconnect(g.id, r.id, 5)).toBe('missing')
  w.inventory = { iron_plate: 500 }
  expect(w.disconnect(p.id, r.id, 5)).toBe('space')
  expect(w.lines).toHaveLength(2)
  w.inventory = { copper_wire: 5 }
  expect(w.disconnect(p.id, r.id, 5)).toBe('ok')
  expect(w.inventory.copper_wire).toBe(6)
  expect(w.lines).toEqual([[g.id, p.id]])
  expect(w.disconnect(p.id, r.id, 5)).toBe('missing')
})

it('Abriss eines Mastes zählt seine Drähte im Angebot; volles Inventar meldet space', () => {
  const w = world()
  const p = place(w, 'power_pole', 52, 45)
  const r = place(w, 'research_lab', 54, 45)
  const s = place(w, 'power_pole', 52, 49)
  expect(w.connect(p.id, r.id, 5)).toBe('ok')
  expect(w.connect(p.id, s.id, 5)).toBe('ok')
  expect(w.demolitionQuote(p.id, 5)).toMatchObject({ result: 'ok', refund: { iron_rod: 2, copper_wire: 4 } })

  w.inventory = { iron_plate: 495 }
  expect(w.demolish(p.id, 5)).toBe('space')
  expect(w.at(52, 45)).toBe(p)
  expect(w.lines).toHaveLength(2)

  w.inventory = { iron_plate: 494 }
  expect(w.demolish(p.id, 5)).toBe('ok')
  expect(w.lines).toEqual([])
  expect(w.inventory).toEqual({ iron_plate: 494, iron_rod: 2, copper_wire: 4 })
})

it('Brennstoff: drei Kohle laufen genau 300 Ticks, danach herrscht Stromausfall', () => {
  const w = world()
  const { g, r } = grid(w)
  g.input.coal = 3
  let powered = 0
  for (let i = 0; i < 400; i++) {
    w.step()
    if (w.powered(r)) powered++
  }
  expect(powered).toBe(300)
  expect(w.status(r)).toBe('Kein Strom')
  expect(w.status(g)).toBe('Kein Brennstoff')
})

it('Brennzähler zählt je Tick herunter, Kohle wird erst bei 0 nachgelegt', () => {
  const w = world()
  const { g } = grid(w)
  g.input.coal = 3
  run(w, 50)
  expect(g.burn).toBe(50)
  expect(g.input.coal).toBe(2)
  run(w, 50)
  expect(g.burn).toBe(0)
  expect(g.input.coal).toBe(2)
  run(w, 1)
  expect(g.burn).toBe(99)
  expect(g.input.coal).toBe(1)
})

it('Notstart füllt den Brennstoffpuffer aus dem Inventar und startet das Netz neu', () => {
  const w = world()
  const { g, r } = grid(w)
  w.inventory.coal = 10
  run(w, 1)
  expect(w.status(g)).toBe('Kein Brennstoff')
  expect(w.status(r)).toBe('Kein Strom')
  expect(w.refuel(g)).toBe('ok')
  expect(g.input.coal).toBe(10)
  expect(w.inventory.coal).toBeUndefined()
  run(w, 1)
  expect(w.status(r)).toBe('Forschungsstation')
  expect(w.status(g)).toBe('Liefert Strom')
})

it('Notstart meldet seine Fehler und füllt nur bis zum Puffer', () => {
  const w = world()
  const { g, r } = grid(w)
  expect(w.refuel(r)).toBe('missing')
  w.inventory.coal = 0
  expect(w.refuel(g)).toBe('fuel')
  w.inventory.coal = 5
  g.input.coal = 28
  expect(w.refuel(g)).toBe('ok')
  expect(g.input.coal).toBe(30)
  expect(w.inventory.coal).toBe(3)
  expect(w.refuel(g)).toBe('tank')
  expect(w.inventory.coal).toBe(3)
})

it('Last über 40 MW: der neueste Verbraucher wird abgeworfen, die übrigen laufen; ein zweiter Generator bringt alle an', () => {
  const w = world()
  const p = place(w, 'power_pole', 56, 50)
  const labs = spots(w, 'research_lab', 11, 56, 50)
  for (const lab of labs) expect(w.connect(p.id, lab.id, 5)).toBe('ok')
  const [g1] = spots(w, 'coal_generator', 1, 56, 50)
  expect(w.connect(g1.id, p.id, 5)).toBe('ok')
  g1.input.coal = 5
  run(w, 1)
  // D-57 prefix: ten 4 MW labs fit the 40 MW generator; the newest one is shed and the generator burns.
  expect(w.status(labs[0])).toBe('Forschungsstation')
  expect(w.status(labs[10])).toBe('Abgeworfen (Priorität 5)')
  expect(w.status(g1)).toBe('Überlast')
  expect(g1.input.coal).toBe(4)
  expect(g1.burn).toBe(99)

  const [g2] = spots(w, 'coal_generator', 1, 56, 50)
  expect(w.connect(g2.id, p.id, 5)).toBe('ok')
  g2.input.coal = 5
  run(w, 1)
  expect(w.status(labs[0])).toBe('Forschungsstation')
  expect(g1.input.coal).toBe(4)
  expect(g2.input.coal).toBe(4)
  expect(w.status(g1)).toBe('Liefert Strom')
})

it('Trennt man eine Leitung zwischen Masten, läuft nur der Teil mit Generator weiter', () => {
  const w = world()
  const g1 = place(w, 'coal_generator', 50, 45)
  const p1 = place(w, 'power_pole', 52, 45)
  const r1 = place(w, 'research_lab', 54, 45)
  const p2 = place(w, 'power_pole', 52, 49)
  const r2 = place(w, 'research_lab', 54, 49)
  expect(w.connect(g1.id, p1.id, 5)).toBe('ok')
  expect(w.connect(p1.id, r1.id, 5)).toBe('ok')
  expect(w.connect(p1.id, p2.id, 5)).toBe('ok')
  expect(w.connect(p2.id, r2.id, 5)).toBe('ok')
  g1.input.coal = 3
  run(w, 1)
  expect(w.status(r2)).toBe('Forschungsstation')

  expect(w.disconnect(p1.id, p2.id, 5)).toBe('ok')
  run(w, 10)
  expect(w.status(r1)).toBe('Forschungsstation')
  expect(w.status(g1)).toBe('Liefert Strom')
  expect(w.status(r2)).toBe('Kein Strom')
})

it('Schwarzstart: ein Kohle-Miner über das Band füllt den leeren Generator, dann läuft das Netz', () => {
  // Fresh world: no legacy load from other buildings, so the miner's wireless power is predictable.
  const w = new SessionWorld()
  w.researched = ['power_grid']
  w.inventory = { iron_plate: 100, iron_rod: 100, copper_wire: 100, concrete: 10 }
  let start: [number, number] | null = null
  for (let z = 0; z < 63 && !start; z++)
    for (let x = 0; x < 63 && !start; x++)
      if (
        ore(x, z) === 'coal' &&
        w.check({ kind: 'miner', x, z, rotation: 1, left: false }, aim(x, z)) === 'ok' &&
        w.check({ kind: 'coal_generator', x: x + 1, z, rotation: 1, left: false }, aim(x + 1, z)) === 'ok'
      )
        start = [x, z]
  expect(start).not.toBeNull()
  const [x, z] = start!
  // Miner faces east into the generator's back side.
  place(w, 'miner', x, z, 1)
  const gen = place(w, 'coal_generator', x + 1, z, 1)
  spots(w, 'generator', 1, x, z)
  const [pole] = spots(w, 'power_pole', 1, x + 1, z)
  const [smelter] = spots(w, 'smelter', 1, pole.x, pole.z)
  expect(w.connect(gen.id, pole.id, 5)).toBe('ok')
  expect(w.connect(pole.id, smelter.id, 5)).toBe('ok')
  expect(w.powered(smelter)).toBe(false)

  for (let i = 0; i < 300 && !gen.burn; i++) w.step()
  expect(gen.burn).toBeGreaterThan(0)
  expect(w.powered(smelter)).toBe(true)
  expect(w.status(gen)).toBe('Liefert Strom')
})

it('Verbraucher mit Leitung verliert die Funkquelle; die Last am Generator sinkt', () => {
  const w = world()
  const legacy = place(w, 'generator', 50, 45)
  const lab = place(w, 'research_lab', 54, 45)
  expect(w.powered(lab)).toBe(true)
  expect(w.network.get(lab.id)).toBe(legacy.id)
  expect(w.grid(legacy)!.load).toBe(4)

  const gen = place(w, 'coal_generator', 50, 49)
  const pole = place(w, 'power_pole', 52, 49)
  expect(w.connect(gen.id, pole.id, 5)).toBe('ok')
  expect(w.connect(pole.id, lab.id, 5)).toBe('ok')
  gen.input.coal = 5
  run(w, 1)
  expect(w.network.get(lab.id)).toBe(Math.min(gen.id, pole.id, lab.id))
  expect(w.grid(legacy)!.load).toBe(0)
  expect(w.powered(lab)).toBe(true)
})

it('Speichern mitten im Brennintervall: Laden und Weiterlauf entsprechen dem Dauerlauf', () => {
  const continuous = world()
  const { g } = grid(continuous)
  g.input.coal = 3
  run(continuous, 63)
  expect(g.burn).toBe(37)
  const saved = decode(encode(continuous, spawn)).world
  expect(saved.at(50, 45)!.burn).toBe(37)
  // Network state is known right after loading, before the first tick.
  expect(saved.powered(saved.at(54, 45)!)).toBe(true)
  expect(saved.status(saved.at(50, 45)!)).toBe('Liefert Strom')
  run(continuous, 200)
  run(saved, 200)
  expect(JSON.parse(encode(saved, spawn))).toEqual(JSON.parse(encode(continuous, spawn)))
})

it('decode lehnt ungültige Leitungen und Brennzähler ab', () => {
  const w = world()
  const { g, p, r } = grid(w)
  const far = place(w, 'power_pole', 52, 54)
  const raw = JSON.parse(encode(w, spawn))
  const reject = (change: object, message: string) =>
    expect(() => decode(JSON.stringify({ ...raw, ...change }))).toThrow(message)
  expect(raw.lines).toEqual([
    [g.id, p.id],
    [p.id, r.id],
  ])
  reject({ lines: [[g.id, 9999]] }, 'Leitung')
  reject({ lines: [[p.id, g.id]] }, 'Leitung')
  reject({ lines: [[g.id, p.id], [g.id, p.id]] }, 'Leitung')
  reject({ lines: [[g.id, r.id]] }, 'Leitung')
  reject({ lines: [[p.id, far.id], [g.id, p.id]] }, 'Leitung')
  reject({ lines: [[p.id, r.id], [r.id, far.id]] }, 'Leitung')
  reject({ lines: [[g.id, p.id, r.id]] }, 'Leitung')
  reject(
    { buildings: raw.buildings.map((b: { kind: string }) => (b.kind === 'coal_generator' ? { ...b, burn: 101 } : b)) },
    'Brennzähler',
  )
  reject(
    { buildings: raw.buildings.map((b: { kind: string }) => (b.kind === 'power_pole' ? { ...b, burn: 0 } : b)) },
    'Brennzähler',
  )
})
