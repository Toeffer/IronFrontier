import { depositAt, ore, spawnPose } from '../../src/core/terrain-access'
import type { Item, Kind, Recipe } from '../../src/data/catalog'
import { regionOf } from '../../src/data/regions'
import { blows, blowTicks, harvest, standAt, startWork } from '../../src/simulation/fieldwork'
import { SessionWorld } from '../../src/simulation/objectives'
import { newWorldDraft, readNewWorld } from '../../src/ui/new-world'

// V0.10 H03: eine regulär begonnene Partie auf „Neue Welt“ (Tutorial, Startwert 7) bis zum laufenden Kleinminer in der
// Ostregion. Kein vorbereiteter Bestand, keine Freischaltung: jede Ware ist geschlagen, geerntet, gefertigt oder
// gefördert, jede Forschung bezahlt; Fußwege kosten Zeit.
function is(actual: unknown, wanted: unknown, what = '') {
  if (actual !== wanted) throw Error('H03 ' + what + ': ' + String(actual) + ' statt ' + String(wanted))
}
export function newWorldRun() {
  const read = readNewWorld(newWorldDraft())
  if ('error' in read) throw Error(read.error)
  const { spec } = read
  let w = new SessionWorld(true, 'industrial', spec)
  is(Object.keys(w.inventory).length, 0, 'leeres Inventar')
  const cm = spec.cellMeters,
    metres = 4.5 // Gehen ohne Umschalttaste
  let at = { x: spawnPose(spec).x, z: spawnPose(spec).z }
  const run = (n: number) => {
    for (let i = 0; i < n; i++) w.step()
  }
  const until = (done: () => boolean, what: string, max = 12000) => {
    for (let i = 0; i < max && !done(); i++) run(1)
    is(done(), true, what)
  }
  // Fußweg mit einem Viertel Umweg; neben die Zelle, in Reichweite.
  const walk = (x: number, z: number) => {
    const to = { x: (x + 0.5) * cm + 2.7, z: (z + 0.5) * cm }
    run(Math.ceil((Math.hypot(to.x - at.x, to.z - at.z) * 1.25 * 10) / metres))
    at = to
    w.exploration.reveal(at.x, at.z)
  }
  const mine = (item: Item, x: number, z: number, n: number) => {
    walk(x, z)
    is(ore(spec, x, z), item)
    for (let i = 0; i < n; i++) {
      run(blows(w, item) * blowTicks(w))
      is(w.gather(x, z, 2.7), 'ok')
    }
  }
  const cut = (x: number, z: number) => {
    walk(x, z)
    until(() => w.work.cuts[standAt(x, z, spec)] <= w.tick, 'Niederwald nachgewachsen')
    run(10)
    is(harvest(w, x, z, 2.7), 'ok')
  }
  const make = (id: Parameters<typeof startWork>[1], n = 1) => {
    for (let left = n; left > 0; left -= 10) {
      is(startWork(w, id, Math.min(10, left)), 'ok', id)
      const job = w.work.job!
      run(job.ticks * job.count)
    }
  }
  const build = (kind: Kind, x: number, z: number, rotation = 0) => {
    walk(x, z)
    const result = w.place({ kind, x, z, left: false, rotation }, { x, z, px: at.x + 2, pz: at.z, range: 4.7 })
    is(result, 'ok', kind + ' ' + x + '/' + z)
    return w.at(x, z)!
  }
  const recipe = (x: number, z: number, id: Recipe) => is(w.setRecipe(w.at(x, z)!, id), 'ok')
  const wire = (pole: { id: number }, ...ends: { id: number }[]) => {
    for (const e of ends) is(w.connect(pole.id, e.id, 4), 'ok')
  }
  // 1. Handabbau und Feldwerkstatt.
  for (const [x, z] of [[59, 61], [66, 59], [70, 62], [68, 66], [57, 66]]) cut(x, z)
  make('bench')
  mine('limestone', 62, 59, 14)
  make('kiln')
  make('charcoal', 10)
  mine('iron_ore', 60, 60, 70)
  mine('copper_ore', 60, 62, 22)
  make('smelt_iron', 70)
  make('smelt_copper', 22)
  make('forge')
  make('make_rod', 30)
  make('make_plate', 38)
  make('make_wire', 22)
  // 2. Automatisches Eisen: Miner, Band, Schmelzer, Konstruktor und Lager nach Süden.
  const ironMiner = build('miner', 60, 60, 2)
  build('belt', 60, 59, 2)
  const ironSmelter = build('smelter', 60, 58, 2),
    plates = build('constructor', 60, 57, 2),
    store = build('storage', 60, 56, 2),
    ironPower = build('generator', 62, 57),
    ironPole = build('power_pole', 61, 58)
  recipe(60, 58, 'smelt_iron')
  recipe(60, 57, 'make_plate')
  is(w.refuel(ironPower), 'ok')
  wire(ironPole, ironPower, ironMiner, ironSmelter, plates)
  until(() => (store.input.iron_plate ?? 0) >= 1, 'erste automatische Eisenplatte')
  const ironTick = w.tick
  until(() => (store.input.iron_plate ?? 0) >= 50, '50 Platten')
  walk(60, 56)
  is(w.withdraw(store), 'ok')
  // 3. Automatisches Kupfer: dieselbe Linie nach Westen bis zum Draht.
  const copperMiner = build('miner', 59, 62, 3)
  build('belt', 58, 62, 3)
  const copperSmelter = build('smelter', 57, 62, 3),
    wires = build('constructor', 56, 62, 3),
    wireStore = build('storage', 55, 62, 3),
    copperPower = build('generator', 57, 60),
    copperPole = build('power_pole', 57, 61)
  recipe(57, 62, 'smelt_copper')
  recipe(56, 62, 'make_wire')
  cut(59, 61)
  is(w.refuel(copperPower), 'ok')
  wire(copperPole, copperPower, copperMiner, copperSmelter, wires)
  until(() => (wireStore.input.copper_wire ?? 0) >= 1, 'erster automatischer Kupferdraht: ' + [copperMiner, copperSmelter, wires].map((b) => w.status(b)))
  const copperTick = w.tick
  // Erste Lieferung an die Station, Forschungsstation und Logistik I (Lagerausgang) aus eigener Produktion.
  until(() => (store.input.iron_plate ?? 0) >= 160 && (wireStore.input.copper_wire ?? 0) >= 100, 'Ware für die Lieferung')
  walk(60, 56)
  is(w.stow(store), 'ok')
  for (const [k, n] of [['iron_plate', 60], ['iron_rod', 30], ['copper_wire', 60]] as const) is(w.deliver(k, n), n)
  is(w.won, true)
  is(w.withdraw(store), 'ok')
  walk(55, 62)
  is(w.withdraw(wireStore), 'ok')
  // 4. Entladestelle am Werk: Lager mit Ausgang für Eisenerz, Schmelzer und Barrenlager.
  const unload = build('storage', 55, 58, 2),
    unloadSmelter = build('smelter', 55, 57, 2),
    unloadPole = build('power_pole', 56, 58),
    unloadPower = build('generator', 57, 57)
  build('storage', 55, 56, 2)
  const lab = build('research_lab', 57, 58)
  recipe(55, 57, 'smelt_iron')
  wire(unloadPole, unloadPower, unloadSmelter, lab)
  cut(57, 66)
  is(w.refuel(unloadPower), 'ok')
  is(w.startResearch('logistics_1'), 'ok')
  until(() => w.researched.includes('logistics_1'), 'Logistik I')
  // Das ferne Lager liegt am Hang: der Kleinminer braucht dort ein Fundament (C02), also Bauwesen und einen Beton.
  is(w.startResearch('civil_works'), 'ok')
  until(() => w.researched.includes('civil_works'), 'Bauwesen')
  make('make_concrete')
  is(w.setOutlet(unload, 'iron_ore'), 'ok')
  // 5. Zweite Region: reiches fernes Eisenlager mit Kleinminer, zum Vergleich einer am nahen Lager.
  cut(66, 59)
  const near = build('fuel_miner', 61, 60)
  is(w.refuel(near), 'ok')
  const homeLot = depositAt(spec, 61, 60)!,
    farLot = depositAt(spec, 75, 12)!
  is(regionOf(75, 12, spec), 'east')
  is(w.exploration.depositState(farLot.id), 'unknown', 'das ferne Lager ist noch unbekannt')
  cut(66, 54)
  // Rest der Lager, aus denen die beiden Linien des ersten Werks fördern.
  const lots = () => ({
    iron: w.stock.remaining(depositAt(spec, 60, 60)!.id)!,
    copper: w.stock.remaining(depositAt(spec, 59, 62)!.id)!,
  })
  const leave = w.tick,
    // Bestand des ersten Werks bei der Abreise: Nur ein Zuwachs zeigt später, dass die Linien weiterliefen.
    left = { plates: store.input.iron_plate ?? 0, wire: wireStore.input.copper_wire ?? 0, ...lots() }
  const far = build('fuel_miner', 75, 12)
  is(w.exploration.depositState(farLot.id), 'discovered')
  const outbound = w.tick - leave
  is(w.refuel(far), 'ok')
  return {
    get world() {
      return w
    },
    set world(next: SessionWorld) {
      w = next
    },
    spec, cm, walk, cut, until, at: () => at, homeLot, farLot, ironTick, copperTick, outbound, left, lots,
  }
}
