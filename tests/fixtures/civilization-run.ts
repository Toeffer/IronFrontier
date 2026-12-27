import { ore, spawnPose, stationCell } from '../../src/core/terrain-access'
import { catalog, type Item, type Kind, type Recipe, type Tech } from '../../src/data/catalog'
import { blows, blowTicks, harvest, standAt, startWork } from '../../src/simulation/fieldwork'
import { SessionWorld } from '../../src/simulation/objectives'
import { newWorldDraft, readNewWorld } from '../../src/ui/new-world'

// D-100 (Z0): automatischer Durchlauf einer neuen Partie im Zivilisationsprofil auf „Neue Welt“ (Tutorial, Startwert 7).
// Kein vorbereiteter Bestand, keine Freischaltung: jede Ware ist geschlagen, geerntet, gefertigt oder gefördert, jede
// Forschung bezahlt, Fußwege kosten Zeit. Die Abschnitte bauen aufeinander auf und schreiben eine Zeitleiste.
export type Mark = { tick: number; step: string }
export type Wait = { from: number; ticks: number; what: string }

function is(actual: unknown, wanted: unknown, what = '') {
  if (actual !== wanted) throw Error('Durchlauf ' + what + ': ' + String(actual) + ' statt ' + String(wanted))
}

export function civilizationRun() {
  const read = readNewWorld(newWorldDraft())
  if ('error' in read) throw Error(read.error)
  const { spec } = read
  const w = new SessionWorld(true, 'industrial', spec, true)
  is(Object.keys(w.inventory).length, 0, 'leeres Inventar')
  const cm = spec.cellMeters,
    metres = 4.5 // Gehen ohne Umschalttaste
  let at = { x: spawnPose(spec).x, z: spawnPose(spec).z }
  const marks: Mark[] = [],
    waits: Wait[] = []
  const mark = (step: string) => marks.push({ tick: w.tick, step })
  const run = (n: number) => {
    for (let i = 0; i < n; i++) w.step()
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
    // Bei größeren Gebäuden steht der Spieler links neben der Grundfläche.
    walk(x - (catalog[kind].size > 1 ? catalog[kind].size : 0), z)
    const result = w.place({ kind, x, z, left: false, rotation }, { x, z, px: at.x + 2, pz: at.z, range: 4.7 })
    is(result, 'ok', kind + ' ' + x + '/' + z)
    return w.at(x, z)!
  }
  const recipe = (x: number, z: number, id: Recipe) => is(w.setRecipe(w.at(x, z)!, id), 'ok', id)
  // Rezept wechseln; was in den Puffern liegt, geht wie im Spiel ins Inventar zurück.
  const switchTo = (x: number, z: number, id: Recipe) => is(w.setRecipe(w.at(x, z)!, id, true), 'ok', 'Rezeptwechsel ' + id)
  const wire = (pole: { id: number }, ...ends: { id: number }[]) => {
    for (const e of ends) is(w.connect(pole.id, e.id, 4), 'ok', 'Stromleitung')
  }
  const research = (tech: Tech, lab: { id: number }) => {
    is(w.startResearch(tech, lab.id), 'ok', 'Forschung ' + tech + ': ' + JSON.stringify(w.researchShortage(tech, lab.id)))
    until(() => w.researched.includes(tech), tech, 24000)
    mark('Forschung ' + w.techs[tech].label)
  }
  return {
    w, spec, cm, marks, waits, mark, run, until, walk, mine, cut, make, build, recipe, switchTo, wire, research, is,
    at: () => at,
    station: stationCell(spec)!,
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
  mark('Kohlegenerator läuft')
  until(() => w.skilled >= 40, '40 versorgte Einwohner', 12000)
  mark(w.skilled + ' versorgte Einwohner (Siedlung ' + z.settlement.population + ') · Forschung +' + w.researchBonus + ' %')
  return { house, pole, coalPower }
}
