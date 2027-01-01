import { decode, encode } from '../../src/persistence/schema'
import { ore, spawnPose, stationCell } from '../../src/core/terrain-access'
import { createWorldSpec } from '../../src/core/world-spec'
import { catalog, names, type Bag, type Item, type Kind, type Recipe, type Tech } from '../../src/data/catalog'
import { blows, blowTicks, harvest, standAt, startWork } from '../../src/simulation/fieldwork'
import { addRoute, addVehicle } from '../../src/simulation/freight'
import { SessionWorld } from '../../src/simulation/objectives'
import { anchor } from '../../src/simulation/roads'
import type { Building } from '../../src/simulation/world'
import { newWorldDraft, readNewWorld } from '../../src/ui/new-world'

// D-100 (Z0): automatischer Durchlauf einer neuen Partie im Zivilisationsprofil auf „Neue Welt“ (Tutorial, Startwert 7).
// Kein vorbereiteter Bestand, keine Freischaltung: jede Ware ist geschlagen, geerntet, gefertigt oder gefördert, jede
// Forschung bezahlt, Fußwege kosten Zeit. Die Abschnitte bauen aufeinander auf und schreiben eine Zeitleiste.
export type Mark = { tick: number; step: string }
export type Wait = { from: number; ticks: number; what: string }

function is(actual: unknown, wanted: unknown, what = '') {
  if (actual !== wanted) throw Error('Durchlauf ' + what + ': ' + String(actual) + ' statt ' + String(wanted))
}

// Die Startfelder beider Karten liegen gleich um den Start; die Standardkarte ist nur um 448 Zellen versetzt. Alle Zellen
// im Durchlauf sind Zellen der Tutorialkarte, die Werkzeuge unten rechnen den Versatz dazu.
export type RunMap = 'tutorial' | 'standard'
const maps = {
  tutorial: { seed: '7', shift: 0, oil: [13, 13], coal: [9, 12], salt: [9, 15], iron: [75, 12] },
  standard: { seed: '2', shift: 448, oil: [-16, -15], coal: [167, 47], salt: [-28, 32], iron: [-43, -43] },
} as const
// Stand am Ende einer Etappe: Spielstand, Ort des Spielers und Zeitleiste. Spätere Messungen beginnen hier.
export type RunSave = { raw: string; at: { x: number; z: number }; marks: Mark[]; waits: Wait[]; hand: Bag }
export function civilizationRun(size: RunMap = 'tutorial', version = 4, from?: RunSave) {
  const map = maps[size],
    o = map.shift
  const read = readNewWorld({ ...newWorldDraft(), size, seed: map.seed, profile: 'civilization' })
  if ('error' in read) throw Error(read.error)
  // Feste Zellen: Version 4 sind die Zivilisationswelten vor D-113, Version 3 die der ersten Vorschau.
  const spec = createWorldSpec({ ...read.spec, generatorVersion: version })
  const w = from ? decode(from.raw).world : new SessionWorld(true, 'industrial', spec, true)
  if (!from) is(Object.keys(w.inventory).length, 0, 'leeres Inventar')
  const cm = spec.cellMeters,
    metres = 4.5 // Gehen ohne Umschalttaste
  const tile = (x: number, z: number) => w.at(x + o, z + o)
  let at = from ? { ...from.at } : { x: spawnPose(spec).x, z: spawnPose(spec).z }
  const marks: Mark[] = from ? [...from.marks] : [],
    waits: Wait[] = from ? [...from.waits] : []
  const mark = (step: string) => marks.push({ tick: w.tick, step })
  // Ereignisse, die nebenher eintreten, während der Spieler baut (etwa 40 versorgte Einwohner).
  let watched: { done: () => boolean; step: () => string }[] = []
  const watch = (done: () => boolean, step: () => string) => void watched.push({ done, step })
  const run = (n: number) => {
    for (let i = 0; i < n; i++) {
      w.step()
      if (watched.length && w.tick % 10 === 0) watched = watched.filter((e) => !e.done() || (mark(e.step()), false))
    }
  }
  // Warten, bis etwas eintritt. Wartezeiten über fünf Minuten ohne andere Aufgabe kommen in die Zeitleiste.
  const until = (done: () => boolean, what: string, max = 12000) => {
    const from = w.tick
    for (let i = 0; i < max && !done(); i++) run(1)
    is(done(), true, what)
    if (w.tick - from > 3000) waits.push({ from, ticks: w.tick - from, what })
  }
  // Fußweg mit einem Viertel Umweg; neben die Zelle, in Reichweite.
  const walk = (x: number, z: number) => {
    const to = { x: (x + o + 0.5) * cm + 2.7, z: (z + o + 0.5) * cm }
    run(Math.ceil((Math.hypot(to.x - at.x, to.z - at.z) * 1.25 * 10) / metres))
    at = to
    w.exploration.reveal(at.x, at.z)
  }
  // Von Hand geschlagen oder gefertigt, für das Ziel „höchstens 100 Teile Kalkstein und Beton“.
  const hand: Bag = from ? { ...from.hand } : {}
  const mine = (item: Item, x: number, z: number, n: number) => {
    hand[item] = (hand[item] ?? 0) + n
    walk(x, z)
    is(ore(spec, x + o, z + o), item)
    for (let i = 0; i < n; i++) {
      run(blows(w, item) * blowTicks(w))
      is(w.gather(x + o, z + o, 2.7), 'ok')
    }
  }
  const cut = (x: number, z: number) => {
    walk(x, z)
    until(() => w.work.cuts[standAt(x + o, z + o, spec)] <= w.tick, 'Niederwald nachgewachsen')
    run(10)
    is(harvest(w, x + o, z + o, 2.7), 'ok')
  }
  const make = (id: Parameters<typeof startWork>[1], n = 1) => {
    if (id === 'make_concrete') hand.concrete = (hand.concrete ?? 0) + n
    for (let left = n; left > 0; left -= 10) {
      is(startWork(w, id, Math.min(10, left)), 'ok', id)
      const job = w.work.job!
      run(job.ticks * job.count)
    }
  }
  const build = (kind: Kind, x: number, z: number, rotation = 0, left = false) => {
    // Bei größeren Gebäuden steht der Spieler links neben der Grundfläche.
    walk(x - (catalog[kind].size > 1 ? catalog[kind].size : 0), z)
    const result = w.place({ kind, x: x + o, z: z + o, left, rotation }, { x: x + o, z: z + o, px: at.x + 2, pz: at.z, range: 4.7 })
    is(result, 'ok', kind + ' ' + x + '/' + z)
    return tile(x, z)!
  }
  const recipe = (x: number, z: number, id: Recipe) => is(w.setRecipe(tile(x, z)!, id), 'ok', id)
  // Rezept wechseln; was in den Puffern liegt, geht wie im Spiel ins Inventar zurück.
  const switchTo = (x: number, z: number, id: Recipe) => is(w.setRecipe(tile(x, z)!, id, true), 'ok', 'Rezeptwechsel ' + id)
  const wire = (pole: { id: number }, ...ends: { id: number }[]) => {
    for (const e of ends) is(w.connect(pole.id, e.id, 4), 'ok', 'Stromleitung')
  }
  const research = (tech: Tech, lab: { id: number }) => {
    is(w.startResearch(tech, lab.id), 'ok', 'Forschung ' + tech + ': ' + JSON.stringify(w.researchShortage(tech, lab.id)))
    until(() => w.researched.includes(tech), tech, 24000)
    mark('Forschung ' + w.techs[tech].label)
  }
  return {
    w, spec, cm, marks, waits, hand, mark, watch, run, until, walk, mine, cut, make, build, recipe, switchTo, wire, research, is, map, tile, shift: o,
    at: () => at,
    save: (): RunSave => ({ raw: encode(w, { ...spawnPose(spec), ...at, yaw: 0, pitch: 0 }), at, marks, waits, hand }),
    station: { x: stationCell(spec)!.x - o, z: stationCell(spec)!.z - o },
  }
}
export type CivRun = ReturnType<typeof civilizationRun>

// Abschnitt 1, Ankunft: Handarbeit, Eisen- und Kupferlinie, Lieferung an der Station, Forschungsstation.
export function arrival(r: CivRun) {
  const { w, cut, make, mine, build, recipe, wire, until, walk, mark, is } = r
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
  mark('Feldwerkstatt und erste Teile von Hand')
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
  mark('erste automatische Eisenplatte')
  until(() => (store.input.iron_plate ?? 0) >= 50, '50 Platten')
  walk(60, 56)
  is(w.withdraw(store), 'ok')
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
  until(() => (wireStore.input.copper_wire ?? 0) >= 1, 'erster automatischer Kupferdraht')
  mark('erster automatischer Kupferdraht')
  until(() => (store.input.iron_plate ?? 0) >= 160 && (wireStore.input.copper_wire ?? 0) >= 100, 'Ware für die Lieferung')
  walk(60, 56)
  is(w.withdraw(store), 'ok')
  walk(55, 62)
  is(w.withdraw(wireStore), 'ok')
  // Die Station nimmt nur, was bei ihr ankommt: ein Lager neben der Station, von Hand befüllt.
  const depot = build('storage', r.station.x - 1, r.station.z - 1)
  is(w.stow(depot), 'ok')
  for (const [k, n] of [['iron_plate', 60], ['iron_rod', 30], ['copper_wire', 60]] as const) is(w.deliver(k, n), n, 'Lieferung ' + k)
  is(w.won, true, 'erste Lieferung')
  mark('erste Lieferung an der Station')
  is(w.withdraw(depot), 'ok')
  const pole = build('power_pole', 56, 58),
    power = build('generator', 57, 57),
    lab = build('research_lab', 57, 58)
  wire(pole, power, lab)
  cut(57, 66)
  is(w.refuel(power), 'ok')
  mark('Forschungsstation läuft')
  return { store, wireStore, depot, lab, pole, power, ironPower, copperPower }
}

// Abschnitt 2, frühe Siedlung: Bauwesen und Siedlungsdienste an der Forschungsstation, Hub am Werk, Kohle per Band,
// Stangen von Hand. „Versorgt“ heißt: fünf voll versorgte Minuten in Folge, die Siedlung darf wachsen.
export function settle(r: CivRun, a: ReturnType<typeof arrival>) {
  const { w, build, mine, make, research, until, walk, wire, mark, is } = r
  // Die Eisenlinie walzt eine Weile Stangen statt Platten: für Forschung, Hub und Siedler.
  walk(60, 57)
  r.switchTo(60, 57, 'make_rod')
  walk(57, 58)
  research('civil_works', a.lab)
  research('settlement_services', a.lab)
  mine('limestone', 62, 59, 30)
  make('make_concrete', 20)
  // Hub nach Süden offen: der Kohleminer am Kohlelager fördert über fünf Bänder in den mittleren Eingang.
  const hub = build('supply_hub', 58, 50, 2)
  mark('Versorgungshub steht · ' + w.settlements[0]?.population + ' Siedler kommen an')
  const coal = build('miner', 59, 58, 2)
  for (let z = 57; z >= 53; z--) build('belt', 59, z, 2)
  wire(a.pole, coal, hub)
  until(() => (a.store.input.iron_rod ?? 0) >= 60, '60 Stangen')
  walk(60, 56)
  is(w.withdraw(a.store), 'ok')
  r.switchTo(60, 57, 'make_plate')
  walk(58, 52)
  is(w.stow(hub), 'ok', 'Stangen von Hand')
  until(() => (hub.input.coal ?? 0) >= 1, 'erste Kohle am Hub')
  mark('erste Kohle per Band am Hub')
  const s = w.settlements[0]
  until(() => s.full >= 5, 'fünf voll versorgte Minuten', 6000)
  mark('erste versorgte Siedlung · ' + s.population + ' Einwohner')
  return { hub, coal, settlement: s }
}

// Abschnitt 3, die Siedlung gibt zurück: Wohnhaus, Kohlestrom, Wachstum. Ab 10 versorgten Einwohnern öffnen sich Kohle
// und Stromnetz, mit 40 Einwohnern später die Frachtfahrzeuge.
export function grow(r: CivRun, a: ReturnType<typeof arrival>, z: ReturnType<typeof settle>) {
  const { w, build, mine, make, research, until, walk, wire, mark, is } = r
  walk(60, 57)
  r.switchTo(60, 57, 'make_rod')
  mine('limestone', 62, 59, 60)
  make('make_concrete', 30)
  until(() => (a.store.input.iron_rod ?? 0) >= 60, '60 Stangen')
  walk(60, 56)
  r.switchTo(60, 57, 'make_plate')
  is(w.withdraw(a.store), 'ok')
  walk(57, 58)
  research('housing', a.lab)
  research('surveying', a.lab)
  mine('iron_ore', 61, 61, 20)
  research('coal_processing', a.lab)
  mine('coal', 58, 58, 40)
  research('power_grid', a.lab)
  // Wohnhaus und Kohlegenerator bilden ein eigenes Netz: der Mast an der Forschungsstation hat keinen Anschluss mehr frei.
  const house = build('housing_module', 54, 50),
    pole = build('power_pole', 56, 53),
    coalPower = build('coal_generator', 55, 54)
  wire(pole, house, coalPower)
  mark('Wohnhaus steht · Wohnraum ' + (20 + 50))
  walk(55, 54)
  is(w.refuel(coalPower), 'ok')
  // Kohlestrom ersetzt den Biomassegenerator der Forschungsstation; der frei gewordene Anschluss verbindet beide Netze.
  walk(57, 57)
  is(w.demolish(a.power.id, 4), 'ok', 'Biomassegenerator abbauen')
  wire(a.pole, pole)
  mark('Kohlegenerator läuft')
  until(() => w.skilled >= 40, '40 versorgte Einwohner', 12000)
  mark(w.skilled + ' versorgte Einwohner (Siedlung ' + z.settlement.population + ') · Forschung +' + w.researchBonus + ' %')
  return { house, pole, coalPower }
}

// Abschnitt 4, Stahl: Koks aus einem zweiten Kohleminer, eine zweite Eisenlinie am freien Erzfeld mit Stahlwerk,
// Konstruktor und Betonlinie im offenen Land östlich davon. Den Koks trägt der Spieler hinüber.
export function steel(r: CivRun, a: ReturnType<typeof arrival>, g: ReturnType<typeof grow>) {
  const { w, build, mine, make, recipe, research, until, walk, wire, mark, is } = r
  research('logistics_1', a.lab)
  mine('limestone', 62, 59, 40)
  make('make_concrete', 20)
  // Koks: Kohleminer am freien Kohlefeld, Band und Koksofen nach Westen, Lager am Ende.
  const coalMiner = build('miner', 58, 59, 3)
  build('belt', 57, 59, 3)
  const coke = build('coke_oven', 56, 59, 3),
    cokeStore = build('storage', 55, 59, 3),
    cokePole = build('power_pole', 55, 57)
  recipe(56, 59, 'make_coke')
  wire(g.pole, cokePole)
  wire(cokePole, coalMiner, coke)
  mark('Koksofen läuft')
  // Zweite Eisenlinie mit Stahlwerk, Kohlegenerator und Betonlinie.
  mine('coal', 58, 58, 20)
  walk(60, 56)
  is(w.withdraw(a.store), 'ok')
  const ironMiner = build('miner', 61, 61, 1),
    smelter = build('smelter', 62, 61, 1),
    power = build('coal_generator', 61, 62),
    pole = build('power_pole', 62, 63)
  recipe(62, 61, 'smelt_iron')
  wire(pole, power, ironMiner, smelter)
  walk(61, 62)
  is(w.refuel(power), 'ok')
  until(() => (cokeStore.input.coke ?? 0) >= 10, '10 Koks')
  walk(55, 59)
  is(w.withdraw(cokeStore), 'ok')
  research('steelmaking', a.lab)
  // Zwischen Schmelzer und Stahlwerk ein Lager mit Ausgabe „Eisenbarren“: dort passen auch getragene Barren hinein.
  const works = build('steelworks', 64, 61, 1),
    ingots = build('storage', 63, 61, 1),
    feed = build('storage', 63, 62, 1),
    slag = build('storage', 66, 61, 1),
    maker = build('constructor', 66, 62, 1),
    products = build('storage', 67, 62, 1),
    steelPole = build('power_pole', 67, 63)
  recipe(64, 61, 'make_steel')
  is(w.setOutlet(feed, 'coke'), 'ok')
  is(w.setOutlet(ingots, 'iron_ingot'), 'ok')
  walk(63, 61)
  is(w.stow(ingots), 'ok', 'Eisenbarren einlagern')
  wire(pole, steelPole)
  wire(steelPole, works, maker)
  // Koks von Hand ans Stahlwerk: das Lager mit Ausgabe „Koks“ nimmt nur Koks.
  const haul = () => {
    // D-101: mit den Stadtregeln verbrennt der Generator am Stahlwerk spürbar Kohle; der Spieler füllt ihn mit nach.
    if (w.cityRules && (power.input.coal ?? 0) < 15) {
      mine('coal', 58, 58, 20)
      walk(61, 62)
      is(w.refuel(power), 'ok')
    }
    walk(55, 59)
    is(w.withdraw(cokeStore), 'ok')
    walk(63, 62)
    is(w.stow(feed), 'ok', 'Koks einlagern')
    if (w.inventory.iron_ingot) is(w.stow(ingots), 'ok', 'Eisenbarren einlagern')
  }
  haul()
  mark('Stahlwerk läuft')
  until(() => (works.output.steel_ingot ?? 0) >= 20, '20 Stahlbarren')
  walk(64, 61)
  is(w.withdraw(works), 'ok')
  research('advanced_fabrication', a.lab)
  haul()
  until(() => (works.output.steel_ingot ?? 0) >= 20, '20 Stahlbarren')
  walk(64, 61)
  is(w.withdraw(works), 'ok')
  recipe(66, 62, 'steel_plate')
  mark('erste Stahlplatten')
  return { coke, cokeStore, works, ingots, feed, slag, maker, products, pole, steelPole, power, haul }
}

// Stahlteile in Menge: der Spieler trägt Koks nach, sobald das Lager am Stahlwerk zur Neige geht.
export function produce(r: CivRun, s: ReturnType<typeof steel>, item: 'steel_plate' | 'steel_beam', n: number) {
  const { until, walk, is } = r
  if (s.maker.recipe !== item) {
    walk(66, 62)
    r.switchTo(66, 62, item)
  }
  for (let i = 0; (s.products.input[item] ?? 0) < n; i++) {
    is(i < 40, true, n + ' ' + names[item])
    until(() => (s.products.input[item] ?? 0) >= n || ((s.feed.input.coke ?? 0) < 10 && (s.cokeStore.input.coke ?? 0) >= 20),
      n + ' ' + names[item], 30000)
    if ((s.products.input[item] ?? 0) < n) s.haul()
  }
}

// Abschnitt 5, Chemie im Westen: Ölpumpe, Raffinerie, ein Chemiewerk für Kautschuk (Leichtöl und Salz) und eines
// für Brennstoffkanister (Schweröl und Eisenplatten). Strom aus zwei Kohlegeneratoren.
export function chemistry(r: CivRun, a: ReturnType<typeof arrival>, s: ReturnType<typeof steel>) {
  const { w, make, mine, research, until, walk, wire, mark, is } = r
  // Die Anlage steht auf jeder Karte gleich um das Ölfeld; die Zahlen unten sind die Zellen der Tutorialkarte.
  const [dx, dz] = [r.map.oil[0] - 13, r.map.oil[1] - 13],
    build = (kind: Kind, x: number, z: number, rotation = 0) => r.build(kind, x + dx, z + dz, rotation)
  const take = (b: { id: number }, x: number, z: number) => {
    walk(x, z)
    is(w.withdraw(w.buildings.get(b.id)!), 'ok')
  }
  research('fluid_handling', a.lab)
  produce(r, s, 'steel_plate', 54)
  produce(r, s, 'steel_beam', 45)
  take(s.products, 67, 62)
  mark('54 Stahlplatten und 45 Stahlträger')
  // Beton von Hand: Forschung, Raffinerie und Chemiewerke samt Fundamenten.
  mine('limestone', 62, 59, 190)
  make('make_concrete', 95)
  mark('95 Beton von Hand')
  research('oil_extraction', a.lab)
  research('refining', a.lab)
  mark('Material für die Chemie')
  // Eisen- und Kohlefeld am Werk sind ausgefördert: der Abbau der leeren Miner bringt Stangen, Platten und Draht zurück.
  if (!w.cityRules) for (const [x, z] of [[60, 60], [61, 61], [62, 61], [58, 59], [59, 58], [62, 57]]) {
    walk(x, z)
    is(w.demolish(r.tile(x, z)!.id, 4), 'ok', 'Abbau ' + x + '/' + z)
  }
  if (!w.cityRules) mark('erschöpfte Miner abgebaut')
  walk(55, 62)
  is(w.withdraw(a.wireStore), 'ok')
  // Westen: erst die Anlagen, dann Kohle und Salz von Hand. Jedes Chemiewerk nimmt sein Öl am ersten Fluideingang:
  // Leichtöl geradeaus ins Kautschukwerk, Schweröl über zwei Rohrbögen nach Osten ins Kanisterwerk.
  const pump = build('oil_pump', 13, 13),
    refinery = build('refinery', 12, 15)
  build('pipe', 13, 14)
  build('pipe', 12, 18)
  build('pipe_curve', 14, 18)
  build('pipe', 15, 18, 1)
  build('pipe_curve', 16, 18, 2)
  const rubber = build('chemical_plant', 12, 19),
    canisters = build('chemical_plant', 16, 19),
    salt = build('storage', 11, 20, 1),
    plates = build('storage', 15, 20, 1),
    rubberStore = build('storage', 12, 22),
    canisterStore = build('storage', 16, 22),
    power1 = build('coal_generator', 15, 13),
    power2 = build('coal_generator', 17, 15),
    pole1 = build('power_pole', 15, 14),
    pole2 = build('power_pole', 13, 18)
  r.recipe(12 + dx, 15 + dz, 'refine_crude')
  r.recipe(12 + dx, 19 + dz, 'make_rubber')
  r.recipe(16 + dx, 19 + dz, 'fill_canister')
  is(w.setOutlet(salt, 'salt'), 'ok')
  is(w.setOutlet(plates, 'iron_plate'), 'ok')
  wire(pole1, power1, pump, refinery, pole2)
  wire(pole2, rubber, canisters, power2)
  mine('coal', r.map.coal[0], r.map.coal[1], 50)
  for (const [b, x, z] of [[power1, 15, 13], [power2, 17, 15]] as const) {
    walk(x + dx, z + dz)
    is(w.refuel(b), 'ok')
  }
  mine('salt', r.map.salt[0], r.map.salt[1], 20)
  walk(11 + dx, 20 + dz)
  is(w.stow(salt), 'ok')
  walk(15 + dx, 20 + dz)
  is(w.stow(plates), 'ok')
  mark('Chemie im Westen läuft')
  until(() => (rubberStore.input.rubber ?? 0) >= 1, 'erster Kautschuk')
  mark('erster Kautschuk')
  until(() => (canisterStore.input.fuel_canister ?? 0) >= 1, 'erster Brennstoffkanister')
  mark('erster Brennstoffkanister')
  return { pump, refinery, rubber, canisters, salt, plates, rubberStore, canisterStore, power1, power2 }
}

// Fahrweg auf dem kürzesten freien Weg zwischen den Anschlüssen zweier Depots; jede Zelle gebaut wie von Hand.
export function road(r: Pick<CivRun, 'w' | 'spec' | 'build' | 'is' | 'shift'>, a: Building, b: Building, keep: (x: number, z: number) => boolean = () => false) {
  const { w, spec, build } = r
  const start = anchor(a),
    end = anchor(b),
    key = (x: number, z: number) => z * spec.width + x,
    // Vorhandener Fahrweg zählt mit und kostet nichts; `keep` hält Zellen für spätere Anlagen frei.
    laid = (x: number, z: number) => w.at(x, z)?.kind === 'road',
    free = (x: number, z: number) => laid(x, z) || (!keep(x - r.shift, z - r.shift) && w.check({ kind: 'road', x, z, rotation: 0, left: false }, { x, z, range: 0, px: 0, pz: 0 }) === 'ok'),
    from = new Map<number, number>([[key(start.x, start.z), -1]]),
    queue = [start]
  for (let i = 0; i < queue.length && !from.has(key(end.x, end.z)); i++) {
    const c = queue[i]
    for (const [dx, dz] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
      const x = c.x + dx,
        z = c.z + dz
      if (from.has(key(x, z)) || !free(x, z)) continue
      from.set(key(x, z), key(c.x, c.z))
      queue.push({ x, z })
    }
  }
  const path: { x: number; z: number }[] = []
  for (let i = key(end.x, end.z); from.has(i) && i >= 0; i = from.get(i)!) path.unshift({ x: i % spec.width, z: Math.floor(i / spec.width) })
  if (path[0]?.x !== start.x || path[0]?.z !== start.z) throw Error('Durchlauf: kein Fahrweg zwischen den Depots')
  const fresh = path.filter((c) => !laid(c.x, c.z)),
    cost = fresh.reduce((n, c) => n + (w.buildCost('road', c).concrete ?? 0), 0)
  is((w.inventory.concrete ?? 0) >= cost, true, 'Beton für ' + fresh.length + ' Zellen Fahrweg (' + cost + ')')
  for (const c of fresh) build('road', c.x - r.shift, c.z - r.shift)
  return path
}

// Abschnitt 6, der erste LKW: Eisen aus dem Osten zu Fuß (das Werk ist ausgefördert), die letzten Stahlteile,
// Frachtfahrzeuge erforschen, Depot an der Westkohle und am Hub, Fahrweg, LKW. Er bringt Kohle zum Hub.
export function truck(r: CivRun, a: ReturnType<typeof arrival>, s: ReturnType<typeof steel>, c: ReturnType<typeof chemistry>) {
  const { w, build, cut, make, mine, research, until, walk, mark, is } = r
  const [dx, dz] = [r.map.oil[0] - 13, r.map.oil[1] - 13]
  const take = (b: Building, x: number, z: number) => {
    walk(x, z)
    is(w.withdraw(b), 'ok')
  }
  mine('iron_ore', r.map.iron[0], r.map.iron[1], 70)
  mark('Eisenerz aus dem Osten')
  cut(57, 66)
  make('charcoal', 7)
  make('smelt_iron', 70)
  walk(63, 61)
  is(w.stow(s.ingots), 'ok', 'Eisenbarren einlagern')
  produce(r, s, 'steel_plate', 10)
  produce(r, s, 'steel_beam', 19)
  take(s.products, 67, 62)
  // Kautschuk und Kanister im Westen abholen.
  until(() => (c.rubberStore.input.rubber ?? 0) >= 14 && (c.canisterStore.input.fuel_canister ?? 0) >= 9, 'Kautschuk und Kanister')
  take(c.rubberStore, 12 + dx, 22 + dz)
  take(c.canisterStore, 16 + dx, 22 + dz)
  research('freight_vehicles', a.lab)
  // Beton für Depots und Fahrweg von Hand.
  mine('limestone', 62, 59, 130)
  make('make_concrete', 65)
  mine('limestone', 62, 59, 160)
  make('make_concrete', 80)
  mine('limestone', 62, 59, 100)
  make('make_concrete', 50)
  // Depot am Hub: es gibt Kohle über ein Band in den östlichen Hubeingang.
  const home = build('freight_depot', 60, 54, 2)
  build('belt', 60, 53, 2)
  is(w.setOutlet(home, 'coal'), 'ok')
  // Depot im Westen: zwei Lager dahinter geben Kohle und Kanister hinein. Die Eisenplatten dafür leiht sich der Spieler
  // aus dem Plattenlager des Kanisterwerks und legt den Rest zurück.
  take(c.plates, 15 + dx, 20 + dz)
  const west = build('freight_depot', 20 + dx, 21 + dz),
    coalFeed = build('storage', 20 + dx, 20 + dz),
    fuelFeed = build('storage', 21 + dx, 20 + dz)
  walk(15 + dx, 20 + dz)
  is(w.stow(c.plates), 'ok', 'Platten zurück')
  is(w.setOutlet(coalFeed, 'coal'), 'ok')
  is(w.setOutlet(fuelFeed, 'fuel_canister'), 'ok')
  const path = road(r, west, home)
  mark('Fahrweg West–Werk · ' + path.length + ' Zellen')
  is(addRoute(w, west.id, home.id, 'coal', 300), 'ok', 'Strecke')
  const route = w.routes[w.routes.length - 1]
  is(addVehicle(w, route.id), 'ok', 'LKW')
  mark('erster LKW')
  mine('coal', r.map.coal[0], r.map.coal[1], 100)
  walk(20 + dx, 20 + dz)
  is(w.stow(coalFeed), 'ok', 'Kohle ins Depotlager')
  walk(21 + dx, 20 + dz)
  is(w.stow(fuelFeed), 'ok', 'Kanister ins Depotlager')
  const v = w.vehicles[w.vehicles.length - 1]
  until(() => v.order !== null, 'LKW fährt ab', 6000)
  mark('erster LKW fährt ab')
  const order = v.order!
  until(() => !w.orders.some((o) => o.id === order && (o.status === 'loading' || o.status === 'transit')), 'LKW liefert', 6000)
  is(route.log.some((n) => (n ?? 0) > 0), true, 'Lieferung gezählt')
  mark('erste LKW-Lieferung am Werk')
  return { home, west, route, path }
}
