import { SessionWorld } from '../simulation/objectives'
import { buildable, SEED, ore, type Pose } from '../core/terrain'
import {
  kinds,
  recipes,
  items,
  goal,
  products,
  total,
  type Bag,
  type Kind,
  type Recipe,
  type Item,
} from '../data/catalog'
import type { Building } from '../simulation/world'
export const MAX_BYTES = 5 * 1024 * 1024
export function encode(w: SessionWorld, pose: Pose) {
  return JSON.stringify({
    schemaVersion: 1,
    terrainVersion: 1,
    seed: SEED,
    tick: w.tick,
    nextBuildingId: w.nextId,
    buildings: w.sorted(),
    inventory: w.inventory,
    delivered: w.delivered,
    tutorial: w.flags,
    produced: w.produced,
    stored: w.stored,
    player: pose,
  })
}
function check(ok: unknown, field: string): asserts ok {
  if (!ok) throw Error('Ungültiger Spielstand · ' + field)
}
function record(v: unknown, field: string): Record<string, unknown> {
  check(v !== null && typeof v === 'object' && !Array.isArray(v), field)
  return v as Record<string, unknown>
}
function integer(v: unknown, field: string, max = Number.MAX_SAFE_INTEGER, min = 0) {
  check(typeof v === 'number' && Number.isSafeInteger(v) && v >= min && v <= max, field)
  return v
}
function number(v: unknown, field: string, min: number, max: number) {
  check(typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max, field)
  return v
}
function bag(v: unknown, cap: number, field: string): Bag {
  const obj = record(v, field),
    result: Bag = {}
  for (const [k, n] of Object.entries(obj)) {
    check(items.includes(k as Item), field)
    const count = integer(n, field, cap)
    if (count) result[k as Item] = count
  }
  check(total(result) <= cap, field)
  return result
}
function sameBag(a: Bag, b: Bag) {
  return items.every((k) => (a[k] ?? 0) === (b[k] ?? 0))
}
function building(v: unknown): Building {
  const o = record(v, 'Gebäude'),
    kind = o.kind as Kind
  check(kinds.includes(kind), 'Gebäudetyp')
  const x = integer(o.x, 'Raster', 63),
    z = integer(o.z, 'Raster', 63)
  check(buildable(x, z) && Boolean(ore(x, z)) === (kind === 'miner'), 'Baugrund')
  check(typeof o.left === 'boolean', 'Kurve')
  const recipe = o.recipe as Recipe | null
  check(
    recipe === null ||
      (typeof recipe === 'string' &&
        Object.hasOwn(recipes, recipe) &&
        recipes[recipe].machine === kind),
    'Rezept',
  )
  const machine = kind === 'smelter' || kind === 'constructor'
  const input = bag(o.input, kind === 'storage' ? 300 : machine ? 20 : 0, 'Eingang'),
    output = bag(o.output, machine || kind === 'miner' ? 20 : 0, 'Ausgang')
  const r = recipe
    ? recipes[recipe]
    : kind === 'miner'
      ? { input: {} as Bag, output: { [ore(x, z)!]: 1 } as Bag, ticks: 20 }
      : null
  if (kind !== 'storage')
    for (const k of items) {
      check(!input[k] || r?.input[k], 'Eingangsware')
      check(!output[k] || r?.output[k], 'Ausgangsware')
    }
  let job: Building['job'] = null
  if (o.job !== null) {
    const j = record(o.job, 'Auftrag')
    check(r, 'Auftragsrezept')
    const consumed = bag(j.consumed, 20, 'Auftragsmaterial')
    check(sameBag(consumed, r.input) && total(output) + total(r.output) <= 20, 'Reservierung')
    job = { remaining: integer(j.remaining, 'Restzeit', r.ticks, 1), consumed }
  }
  const count = kind === 'belt' || kind === 'curve' ? 2 : kind === 'splitter' ? 1 : 0
  check(
    Array.isArray(o.slots) &&
      o.slots.length === count &&
      o.slots.every((k) => k === null || items.includes(k)),
    'Bandplätze',
  )
  return {
    id: integer(o.id, 'Gebäude-ID', Number.MAX_SAFE_INTEGER - 1, 1),
    kind,
    x,
    z,
    rotation: integer(o.rotation, 'Drehung', 3),
    left: o.left,
    recipe,
    input,
    output,
    job,
    slots: [...o.slots],
    cursor: integer(o.cursor, 'Splitter', kind === 'splitter' ? 2 : 0),
  }
}
export function decode(text: string) {
  check(
    typeof text === 'string' &&
      text.length <= MAX_BYTES &&
      new TextEncoder().encode(text).length <= MAX_BYTES,
    'Dateigröße',
  )
  const o = record(JSON.parse(text), 'Format')
  check(o.schemaVersion === 1, 'Schemaversion ' + String(o.schemaVersion))
  check(o.seed === SEED && o.terrainVersion === 1, 'Geländeversion')
  const w = new SessionWorld()
  w.tick = integer(o.tick, 'Zeit')
  w.nextId = integer(o.nextBuildingId, 'Nächste ID', Number.MAX_SAFE_INTEGER - 1, 1)
  w.inventory = bag(o.inventory, 500, 'Inventar')
  w.delivered = bag(o.delivered, 150, 'Lieferungen')
  check(
    Object.keys(w.delivered).every((k) => Object.hasOwn(goal, k)) &&
      products.every((k) => (w.delivered[k] ?? 0) <= goal[k]),
    'Lieferziel',
  )
  Object.assign(w.produced, bag(o.produced, Number.MAX_SAFE_INTEGER, 'Produktion'))
  Object.assign(w.stored, bag(o.stored, Number.MAX_SAFE_INTEGER, 'Einlagerung'))
  const flags = record(o.tutorial, 'Schichtbuch')
  for (const k of Object.keys(w.flags) as (keyof typeof w.flags)[]) {
    const value = flags[k]
    check(typeof value === 'boolean', 'Schichtbuch')
    w.flags[k] = value
  }
  check(Array.isArray(o.buildings) && o.buildings.length <= 4096, 'Gebäudeliste')
  for (const entry of o.buildings) {
    const b = building(entry)
    check(
      !w.buildings.has(b.id) && !w.at(b.x, b.z) && w.nextId > b.id,
      'Doppelte ID, Zelle oder ID-Folge',
    )
    w.index(b)
  }
  const p = record(o.player, 'Spieler'),
    pose = {
      x: number(p.x, 'Position', 0.3, 255.7),
      y: number(p.y, 'Höhe', 0, 50),
      z: number(p.z, 'Position', 0.3, 255.7),
      yaw: number(p.yaw, 'Blickwinkel', -1e9, 1e9),
      pitch: number(p.pitch, 'Blickhöhe', -1.48, 1.48),
    }
  w.power()
  return { world: w, pose }
}
