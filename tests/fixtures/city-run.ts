import { add, catalog, limits, names, type Bag, type Item, type Kind, type Recipe, type Tech } from '../../src/data/catalog'
import { wireSpec } from '../../src/simulation/energy'
import type { Building, Outlet } from '../../src/simulation/world'
import { addRoute, addVehicle } from '../../src/simulation/freight'
import { civilizationRun, road, type RunSave } from './civilization-run'

// D-101: der Durchlauf der zweiten Runde auf der Standardkarte, nach den Stadtregeln und ohne geschenkte Waren. Zellen sind
// wie in civilization-run.ts die der Tutorialkarte (Versatz 448). Der Spieler baut Bandlinien, sein Material holt er aus
// Lagern; was fehlt, wartet er ab, und jede Wartezeit über fünf Minuten steht in der Zeitleiste.
type Cell = readonly [x: number, z: number]
type Part = readonly [kind: Kind, x: number, z: number, rotation?: number, recipe?: Recipe | Outlet, left?: boolean]
const steps = [[0, 1], [1, 0], [0, -1], [-1, 0]] as const
const heading = (a: Cell, b: Cell) => (b[0] > a[0] ? 1 : b[0] < a[0] ? 3 : b[1] > a[1] ? 0 : 2)

// Band entlang von Eckpunkten; die letzte Ecke gehört noch dazu, `end` ist die Richtung, in die sie weitergibt, `start` die,
// aus der die Ware in die erste Zelle kommt. Bänder nehmen nur von hinten an; mehrere Maschinen brauchen Zusammenführer.
export function lane(points: Cell[], end?: number, start?: number, kind: 'belt' | 'pipe' = 'belt'): Part[] {
  const cells: Cell[] = [points[0]]
  for (let i = 1; i < points.length; i++) {
    const d = heading(points[i - 1], points[i])
    while (cells[cells.length - 1][0] !== points[i][0] || cells[cells.length - 1][1] !== points[i][1]) {
      const [x, z] = cells[cells.length - 1]
      cells.push([x + steps[d][0], z + steps[d][1]])
    }
  }
  return cells.map((c, i) => {
    const out = i + 1 < cells.length ? heading(c, cells[i + 1]) : (end ?? heading(cells[i - 1], c)),
      into = i ? heading(cells[i - 1], c) : (start ?? out)
    return into === out
      ? ([kind, c[0], c[1], out] as Part)
      : ([kind === 'belt' ? 'curve' : 'pipe_curve', c[0], c[1], into, undefined, out === (into + 3) % 4] as Part)
  })
}

export function cityRun(from?: RunSave) {
  const r = civilizationRun('standard', undefined, from),
    { w, is, walk, until, tile } = r
  // Lager, aus denen der Spieler eine Ware holt; mehrere je Ware, das vollste zuerst.
  const sources = new Map<Item, Cell[]>()
  const source = (item: Item, ...cells: Cell[]) => void sources.set(item, [...(sources.get(item) ?? []), ...cells])
  const reserved = new Set<string>()
  const reserve = (...parts: (readonly Part[])[]) => {
    for (const p of parts.flat())
      for (let i = 0; i < catalog[p[0]].size; i++) for (let j = 0; j < catalog[p[0]].size; j++) reserved.add(p[1] + i + '/' + (p[2] + j))
  }
  const stockOf = (b: Building | undefined, k: Item) => (b ? (b.input[k] ?? 0) + (b.output[k] ?? 0) : 0)
  // Fehlendes Material holen: aus den bekannten Lagern, sonst dort warten, bis es gefertigt ist.
  // Längere Beschaffungen, zum Suchen von Engpässen im Durchlauf selbst.
  const trips: { tick: number; ticks: number; what: string }[] = []
  const fetch = (need: Bag, what = 'Material') => {
    const from = w.tick,
      lacking = (Object.entries(need) as [Item, number][]).filter(([k, n]) => n > (w.inventory[k] ?? 0)).map(([k, n]) => n - (w.inventory[k] ?? 0) + ' ' + names[k]).join(', ')
    gather(need, what)
    if (w.tick - from > 300) trips.push({ tick: from, ticks: w.tick - from, what: what + ': ' + lacking })
  }
  const gather = (need: Bag, what: string) => {
    for (const [k, n] of Object.entries(need) as [Item, number][]) {
      const lack = () => n - (w.inventory[k] ?? 0)
      const places = sources.get(k) ?? []
      const best = () => places.map(([x, z]) => ({ x, z, b: tile(x, z)! })).filter((p) => p.b).sort((p, q) => stockOf(q.b, k) - stockOf(p.b, k))[0]
      while (lack() > 0) {
        const p = best()
        if (!p) throw Error('Durchlauf: keine Quelle für ' + n + ' ' + names[k] + ' (' + what + ', ' + JSON.stringify(w.inventory) + ')')
        walk(p.x, p.z)
        const free = () => limits.player - Object.values(w.inventory).reduce((s, v) => s + (v ?? 0), 0)
        if (!free()) throw Error('Durchlauf: Inventar voll vor ' + names[k] + ' ' + JSON.stringify(w.inventory))
        until(() => stockOf(best().b, k) >= Math.min(lack(), 40, free()), Math.min(lack(), 40) + ' ' + names[k] + ' für ' + what, 24000)
        is(w.withdraw(best().b, k, lack()), 'ok', 'Entnahme ' + names[k])
      }
    }
  }
  const costOf = (parts: readonly Part[]) => {
    const need: Bag = {}
    for (const [kind, x, z] of parts) add(need, w.buildCost(kind, { x: x + r.shift, z: z + r.shift }))
    return need
  }
  const poles = () => [...w.buildings.values()].filter((b) => b.kind === 'power_pole')
  const wires = (id: number) => w.lines.filter((l) => l.includes(id)).length
  const span = (a: Building, b: Building) => {
    const c = (e: Building) => [e.x + catalog[e.kind].size / 2, e.z + catalog[e.kind].size / 2],
      [p, q] = [c(a), c(b)]
    return Math.hypot(p[0] - q[0], p[1] - q[1]) * r.cm
  }
  // Mast mit freiem Anschluss in Reichweite; sonst einen neuen setzen und an den nächsten Mast des Netzes hängen.
  const link = (a: Building, b: Building) => {
    fetch({ copper_wire: w.wireCost(a.id, b.id) }, 'Leitung')
    walk(a.x - r.shift, a.z - r.shift)
    is(w.connect(a.id, b.id, 4), 'ok', 'Leitung ' + a.kind + ' – ' + b.kind)
  }
  const poleAt = (x: number, z: number, grid?: Building) => {
    fetch({ iron_rod: 2, copper_wire: 6 }, 'Mast')
    const p = r.build('power_pole', x, z)
    if (grid) link(grid, p)
    return p
  }
  const hook = (b: Building): void => {
    if (w.lines.some((l) => l.includes(b.id))) return
    const near = poles().filter((p) => wires(p.id) < wireSpec.poleConnections && span(p, b) <= limits.line).sort((p, q) => span(p, b) - span(q, b))
    // Ein Anschluss je Mast bleibt frei, damit das Netz weiter wachsen kann.
    const roomy = near.find((p) => wires(p.id) < wireSpec.poleConnections - 1)
    if (roomy) return link(roomy, b)
    const grid = poles().filter((p) => wires(p.id) < wireSpec.poleConnections).sort((p, q) => span(p, b) - span(q, b))[0]
    if (!grid) throw Error('Durchlauf: kein freier Mast im Netz')
    // Freie Zelle möglichst nah am Gebäude und in Reichweite des Netzes.
    let best: { x: number; z: number; d: number } | null = null
    for (let dx = -7; dx <= 7; dx++)
      for (let dz = -7; dz <= 7; dz++) {
        const x = b.x - r.shift + dx,
          z = b.z - r.shift + dz,
          at = { x: x + r.shift, z: z + r.shift, kind: 'power_pole', rotation: 0, left: false } as const
        if (reserved.has(x + '/' + z) || tile(x, z)) continue
        const probe = { ...at, id: -1 } as unknown as Building
        if (span(probe, b) > limits.line - 1) continue
        const d = Math.max(0, span(grid, probe) - limits.line + 1) * 100 + span(probe, b)
        if (best && best.d <= d) continue
        if (['ok', 'cost'].includes(w.check(at, { x: at.x, z: at.z, px: at.x * r.cm - 9, pz: at.z * r.cm - 9, range: 3 }))) best = { x, z, d }
      }
    if (!best) throw Error('Durchlauf: kein Platz für einen Mast bei ' + b.kind)
    if (best.d >= 100) {
      // Zu weit weg vom Netz: ein Zwischenmast auf halbem Weg.
      const mx = Math.round((grid.x + b.x) / 2) - r.shift,
        mz = Math.round((grid.z + b.z) / 2) - r.shift
      hookChain(grid, mx, mz)
      return hook(b)
    }
    link(poleAt(best.x, best.z, grid), b)
  }
  // Mastreihe vom Netz bis zu einer Zelle, je höchstens 7 Zellen weit.
  const hookChain = (start: Building, x: number, z: number) => {
    let last = start
    for (;;) {
      const [lx, lz] = [last.x - r.shift, last.z - r.shift],
        d = Math.hypot(x - lx, z - lz),
        k = Math.min(1, 6.5 / Math.max(d, 0.1))
      const at = free(Math.round(lx + (x - lx) * k), Math.round(lz + (z - lz) * k))
      last = poleAt(at[0], at[1], last)
      if (k === 1) return last
    }
  }
  // Leitung vom nächsten Mast mit freiem Anschluss bis zu einer Zelle.
  const extend = (x: number, z: number) => {
    const d = (p: Building) => Math.hypot(p.x - r.shift - x, p.z - r.shift - z)
    return hookChain(poles().filter((p) => wires(p.id) < wireSpec.poleConnections).sort((p, q) => d(p) - d(q))[0], x, z)
  }
  const free = (x: number, z: number): Cell => {
    for (let n = 0; n < 5; n++)
      for (let dx = -n; dx <= n; dx++)
        for (let dz = -n; dz <= n; dz++) {
          const at = { x: x + dx + r.shift, z: z + dz + r.shift }
          if (reserved.has(x + dx + '/' + (z + dz)) || tile(x + dx, z + dz)) continue
          if (['ok', 'cost'].includes(w.check({ kind: 'power_pole', ...at, rotation: 0, left: false }, { ...at, px: at.x * r.cm - 9, pz: at.z * r.cm - 9, range: 3 }))) return [x + dx, z + dz]
        }
    throw Error('Durchlauf: kein freier Platz bei ' + x + '/' + z)
  }
  // Eine Anlage bauen: Material in Etappen holen, setzen, Rezepte wählen, anschließen.
  const raise = (parts: readonly Part[], what: string, power = true) => {
    reserve(parts)
    const made: Building[] = []
    for (let i = 0; i < parts.length; ) {
      let n = 1
      const size = (m: number) => Object.values(costOf(parts.slice(i, i + m))).reduce((s, v) => s + (v ?? 0), 0)
      while (i + n < parts.length && size(n + 1) <= 260) n++
      fetch(costOf(parts.slice(i, i + n)), what)
      for (const [kind, x, z, rotation = 0, set, left = false] of parts.slice(i, i + n)) {
        const b = r.build(kind, x, z, rotation, left)
        if (set && kind === 'storage') is(w.setOutlet(b, set as Outlet), 'ok', 'Ausgang ' + String(set))
        else if (set) {
          if (!w.canUseRecipe(set as Recipe)) done()
          r.recipe(x, z, set as Recipe)
        }
        made.push(b)
      }
      i += n
    }
    if (power) for (const b of made) if (catalog[b.kind].mw || w.fuelItem(b) || b.kind === 'reactor') hook(b)
    return made
  }
  // Forschung beginnen und nebenher weiterbauen; vor der nächsten wartet der Spieler auf die laufende.
  let lab: Cell = [0, 0]
  const done = () => {
    if (w.research) {
      const t = w.research.tech
      until(() => !w.research, 'Forschung ' + w.techs[t].label, 24000)
    }
  }
  const begin = (tech: Tech) => {
    done()
    until(() => w.skilled >= w.techs[tech].people, w.techs[tech].people + ' versorgte Einwohner für ' + w.techs[tech].label, 24000)
    fetch(w.techs[tech].cost, w.techs[tech].label)
    walk(lab[0], lab[1])
    is(w.startResearch(tech, tile(lab[0], lab[1])!.id), 'ok', 'Forschung ' + tech)
    r.mark('Forschung begonnen: ' + w.techs[tech].label)
  }
  return { ...r, trips, source, fetch, raise, hook, link, poleAt, extend, begin, done, reserve, stockOf, poles, setLab: (c: Cell) => void (lab = c) }
}
export type CityRun = ReturnType<typeof cityRun>

// ---- Lageplan (Zellen der Tutorialkarte) ----
// Eisen 60–61/60–61, Kupfer 59–60/62–63, Kalkstein 62–63/59–60, Kohle 58–59/58–59, Station 62/64.
const ironA: Part[] = [['miner', 60, 60, 2], ['belt', 60, 59, 2], ['smelter', 60, 58, 2, 'smelt_iron'], ['constructor', 60, 57, 2, 'make_plate'], ['storage', 60, 56, 2]]
const ironB: Part[] = [['miner', 61, 60, 2], ['belt', 61, 59, 2], ['smelter', 61, 58, 2, 'smelt_iron'], ['splitter', 61, 57, 2], ['constructor', 61, 56, 2, 'make_rod'],
  ['storage', 61, 55, 2], ['constructor', 62, 57, 1, 'make_plate'], ['storage', 63, 57, 1]]
const copperA: Part[] = [['miner', 59, 62, 3], ['belt', 58, 62, 3], ['smelter', 57, 62, 3, 'smelt_copper'], ['constructor', 56, 62, 3, 'make_wire'], ['storage', 55, 62, 3]]
const hub: Part[] = [['supply_hub', 58, 52, 0]]
const concrete: Part[] = [['miner', 63, 59, 1], ['splitter', 64, 59, 1], ['constructor', 65, 59, 1, 'make_concrete'], ['storage', 66, 59, 1],
  ['constructor', 64, 58, 2, 'make_concrete'], ...lane([[64, 57], [64, 54], [63, 54]], 3), ['storage', 62, 54, 3]]
const heat: Part[] = [['miner', 59, 58, 2], ['belt', 59, 57, 2], ['belt', 59, 56, 2], ['storage', 59, 55, 2]]
const household: Part[] = [['miner', 61, 61, 1], ...lane([[62, 61], [68, 61]], 1), ['smelter', 69, 61, 1, 'smelt_iron'], ['splitter', 70, 61, 1], ['splitter', 71, 61, 1],
  ['constructor', 70, 60, 2, 'make_plate'], ['constructor', 71, 60, 2, 'make_plate'], ['curve', 70, 59, 2, undefined, true], ['merger', 71, 59, 1],
  ...[72, 73, 74, 75, 76, 77].map((x): Part => ['splitter', x, 59, 1]),
  ...[72, 73, 74, 75, 76, 77].map((x): Part => ['constructor', x, 58, 2, 'make_household_goods']),
  ['curve', 77, 57, 2], ...[76, 75, 74, 73, 72].map((x): Part => ['merger', x, 57, 3]), ...lane([[71, 57], [66, 57], [66, 52], [63, 52]], 3), ['storage', 62, 52, 3]]
const early: Part[] = [['generator', 62, 58], ['power_pole', 63, 58], ['generator', 57, 64], ['generator', 56, 64], ['storage', 61, 63], ['research_lab', 54, 65]]
// Kohle nach Westen: zwei Miner auf ein Band; nach Süden zweigen Generatoren ab, nach Norden später die Koksöfen.
const coalWest: Part[] = [['miner', 58, 59, 3], ['miner', 59, 59, 0], ...lane([[59, 60], [57, 60]], 2, 0), ['merger', 57, 59, 3], ...lane([[56, 59], [56, 53], [55, 53]], 3, 3)]
const powerRow = (xs: number[]): Part[] => xs.flatMap((x): Part[] => [['splitter', x, 53, 3], ['coal_generator', x, 52, 2]])
const powerA = powerRow([54, 53, 52])
// Stahl: Erz von Norden, Koks von Süden, dazwischen je Spalte Schmelzer, Koksofen, Stahlwerk und Konstruktor.
const oreWest: Part[] = [['miner', 60, 61, 3], ...lane([[59, 61], [51, 61]], 3)]
const steelColumn = (x: number): { coke: Part[]; steel: Part[]; next: Part[] } => ({
  coke: [['splitter', x, 53, 3], ['coke_oven', x, 54, 0, 'make_coke'], ...lane([[x, 55], [x, 57]], 3)],
  steel: [['splitter', x, 61, 3], ['smelter', x, 60, 2, 'smelt_iron'], ...lane([[x, 59], [x, 58]], 3), ['steelworks', x - 2, 57, 3, 'make_steel'],
    ['curve', x - 3, 58, 3], ['storage', x - 3, 59, 0, 'slag'], ['storage', x - 3, 60, 0],
    ['constructor', x - 3, 57, 3], ['storage', x - 4, 57, 3]],
  next: [...powerRow([x - 1, x - 2]), ...lane([[x - 3, 53], [x - 4, 53]], 3), ...lane([[x - 1, 61], [x - 4, 61]], 3)],
})
const steel1 = steelColumn(50), steel2 = steelColumn(45), steel3 = steelColumn(40)
const west: Part[] = Array.from({ length: 16 }, (_, i): Part => ['coal_generator', 36 + i, 52, 2])
const houses: Part[] = [['housing_module', 52, 48], ['housing_module', 49, 48], ['housing_module', 46, 48], ['housing_module', 43, 48], ['housing_module', 40, 48], ['housing_module', 52, 45], ['housing_module', 49, 45], ['housing_module', 46, 45]]
// Ölfeld im Südwesten: Kautschukwerk (Leichtöl und Salz) und Kanisterwerk (Schweröl und Platten) geben über Lager ins Depot.
const [ox, oz] = [-29, -28]
const at = (parts: Part[]): Part[] => parts.map(([kind, x, z, ...rest]) => [kind, x + ox, z + oz, ...rest] as Part)
const oilPump = at([['oil_pump', 13, 13], ['pipe', 13, 14]])
const oilWorks = at([['refinery', 12, 15, 0, 'refine_crude'], ['pipe', 12, 18], ['pipe_curve', 14, 18], ['pipe', 15, 18, 1], ['pipe_curve', 16, 18, 2],
  ['chemical_plant', 12, 19, 0, 'make_rubber'], ['chemical_plant', 16, 19, 0, 'fill_canister'], ['storage', 11, 20, 1, 'salt'], ['storage', 15, 20, 1, 'iron_plate'],
  // Ein Band braucht eine Maschine als Antrieb: vom Chemiewerk bis zum Lager, das Lager grenzt ans Depot.
  ...lane([[12, 22], [14, 22]], 0, 0), ['storage', 14, 23, 0, 'rubber'], ...lane([[16, 22], [15, 22]], 0, 0), ['storage', 15, 23, 0, 'fuel_canister']])
const oilDepot = at([['freight_depot', 14, 24]])
const homeDepot: Part[] = [['freight_depot', 54, 42], ['storage', 55, 44]]
export const plans = { oilPump, oilWorks, oilDepot, homeDepot, early, ironA, ironB, copperA, hub, concrete, heat, household, coalWest, powerA, west, houses, oreWest, s1: Object.values(steel1).flat(), s2: Object.values(steel2).flat(), s3: Object.values(steel3).flat() }

// Abschnitt 1: Handarbeit, zwei Eisenlinien, Kupfer, Lieferung, Forschungsstation.
export function cityArrival(r: CityRun) {
  const { w, cut, make, mine, raise, until, walk, mark, is, tile } = r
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
  resume(r)
  raise(ironA, 'Eisenlinie A', false)
  const power = r.build('generator', 62, 58),
    pole = r.build('power_pole', 63, 58)
  is(w.refuel(power), 'ok')
  r.link(pole, power)
  const store = tile(60, 56)!
  for (const [kind, x, z] of ironA) if (catalog[kind].mw) r.hook(tile(x, z)!)
  until(() => r.stockOf(store, 'iron_plate') >= 1, 'erste automatische Eisenplatte')
  mark('erste automatische Eisenplatte')
  raise(copperA, 'Kupferlinie')
  // Drei Biomassegeneratoren tragen die Linien der Ankunft; Nachschub liegt am Weg.
  const fuel = (x: number, z: number, wood: readonly [number, number]) => {
    const g = raise([['generator', x, z]], 'Generator')[0]
    cut(wood[0], wood[1])
    walk(x, z)
    is(w.refuel(g), 'ok')
  }
  fuel(57, 64, [59, 61])
  raise(ironB, 'Eisenlinie B')
  fuel(56, 64, [57, 66])
  mark('zweite Eisenlinie mit Stangen, Kupferlinie')
  // Lieferung: ein Lager neben der Station, von Hand befüllt.
  const depot = raise([['storage', 61, 63]], 'Stationslager')[0]
  r.fetch({ iron_plate: 60, iron_rod: 30, copper_wire: 60 }, 'erste Lieferung')
  walk(61, 63)
  for (const [k, n] of [['iron_plate', 60], ['iron_rod', 30], ['copper_wire', 60]] as const) {
    is(w.stow(depot, k, n), 'ok')
    is(w.deliver(k, n), n, 'Lieferung ' + k)
  }
  is(w.won, true, 'erste Lieferung')
  mark('erste Lieferung an der Station')
  raise([['research_lab', 54, 65]], 'Forschungsstation')
  mark('Forschungsstation läuft')
}

// Quellen und Lageplan sind Wissen des Spielers und stehen nicht im Spielstand; ein geladener Stand bekommt sie zurück.
export function resume(r: CityRun) {
  r.reserve(...Object.values(plans))
  r.source('iron_plate', [60, 56], [63, 57])
  r.source('iron_rod', [61, 55])
  r.source('copper_wire', [55, 62])
  r.source('concrete', [66, 59], [62, 54])
  r.source('household_goods', [62, 52])
  r.source('coal', [59, 55])
  r.source('iron_ingot', [60, 58], [61, 58], [69, 61])
  r.source('coke', [50, 54], [45, 54])
  r.source('steel_ingot', [48, 57], [43, 57], [38, 57])
  r.source('steel_beam', [46, 57], [41, 57], [36, 57])
  r.source('steel_plate', [46, 57], [41, 57], [36, 57])
  r.source('iron_ore', [60, 60], [61, 60], [61, 61])
  r.source('rubber', [14 + ox, 24 + oz], [14 + ox, 23 + oz])
  r.source('fuel_canister', [14 + ox, 24 + oz], [15 + ox, 23 + oz])
  r.setLab([54, 65])
}

// Biomasse nachlegen, solange noch kein Kohlestrom läuft.
function stoke(r: CityRun, wood: readonly (readonly [number, number])[]) {
  for (const [i, [x, z]] of ([[62, 58], [57, 64], [56, 64]] as const).entries()) {
    const g = r.tile(x, z)!
    if ((g.input.biomass ?? 0) > 6) continue
    r.cut(wood[i % wood.length][0], wood[i % wood.length][1])
    r.walk(x, z)
    r.is(r.w.refuel(g), 'ok')
  }
}

// Abschnitt 2: Betonlinie statt Handarbeit, Hub mit Kohle per Band, Stangen und Beton aus den Lagern daneben, Wohnhaus,
// Haushaltswaren. „Versorgt“ heißt: fünf voll versorgte Minuten in Folge.
export function citySettle(r: CityRun) {
  const { w, raise, begin, done, mark } = r
  begin('civil_works')
  done()
  begin('settlement_services')
  raise(concrete, 'Betonlinie')
  mark('Betonlinie läuft')
  stoke(r, [[66, 59], [70, 62], [68, 66]])
  done()
  raise(hub, 'Versorgungshub')
  mark('Versorgungshub steht · ' + w.settlements[0].population + ' Siedler kommen an')
  raise(heat, 'Kohle für den Hub')
  begin('surveying')
  const s = w.settlements[0]
  r.watch(() => s.full >= 5, () => 'erste versorgte Siedlung · ' + s.population + ' Einwohner')
  begin('coal_processing')
  raise(coalWest.slice(0, 2), 'Kohleminer im Westen')
  begin('logistics_1')
  begin('power_grid')
  raise(coalWest.slice(2), 'Kohleband nach Westen')
  raise(powerA, 'Kohlekraftwerk')
  // Notstart von Hand, und die Kohleminer bleiben bei Überlast als letzte am Netz.
  r.fetch({ coal: 90 }, 'Notstart')
  for (const x of [54, 53, 52]) {
    r.walk(x, 52)
    r.is(w.refuel(r.tile(x, 52)!), 'ok', 'Notstart')
  }
  for (const [x, z] of [[58, 59], [59, 59], [59, 58]]) r.is(w.setGridPriority(r.tile(x, z)!, 1), 'ok', 'Netzpriorität')
  mark('Kohlekraftwerk läuft')
  begin('housing')
  raise(household, 'Haushaltswaren')
  mark('Haushaltswaren laufen')
  done()
  raise([houses[0]], 'Wohnhaus')
  mark('Wohnhaus steht')
}

// Abschnitt 3: Koks und Stahl in zwei Spalten, dann Fluidtechnik.
export function cityIndustry(r: CityRun) {
  const { w, raise, begin, done, mark } = r
  r.watch(() => w.skilled >= 40, () => '40 versorgte Einwohner · Forschung +' + w.researchBonus + ' %')
  raise([...powerRow([51]), ...steel1.coke], 'Koksofen und Generator')
  begin('steelmaking')
  raise(oreWest, 'Erzband nach Westen')
  done()
  raise(steel1.steel, 'Stahlwerk 1')
  mark('Stahlwerk 1 läuft')
  begin('advanced_fabrication')
  raise([...steel1.next, ...steel2.coke, ...steel2.steel], 'Stahlwerk 2')
  mark('Stahlwerk 2 läuft')
  begin('fluid_handling')
  r.recipe(47, 57, 'steel_beam')
  r.recipe(42, 57, 'steel_plate')
  begin('oil_extraction')
  mark('Ölförderung begonnen')
}

// Abschnitt 4: Ölfeld mit eigener Stromleitung vom Werk; Kautschuk und Kanister. Nebenher Wohnraum und Nahrungsforschung.
export function cityOil(r: CityRun) {
  const { w, raise, begin, done, mark, until, walk, is, mine, tile } = r
  begin('refining')
  r.fetch({ steel_beam: 32, steel_plate: 40, concrete: 70, iron_rod: 80, iron_plate: 60, copper_wire: 160 }, 'Ölfeld')
  r.extend(15 + ox, 14 + oz)
  mark('Stromleitung zum Ölfeld')
  raise(oilPump, 'Ölpumpe')
  done()
  raise(oilWorks, 'Raffinerie und Chemie')
  mine('salt', r.map.salt[0], r.map.salt[1], 20)
  walk(11 + ox, 20 + oz)
  is(w.stow(tile(11 + ox, 20 + oz)!, 'salt'), 'ok')
  is(w.stow(tile(15 + ox, 20 + oz)!, 'iron_plate', 30), 'ok')
  mark('Chemie am Ölfeld läuft')
  until(() => r.stockOf(tile(14 + ox, 23 + oz), 'rubber') >= 10 && r.stockOf(tile(15 + ox, 23 + oz), 'fuel_canister') >= 5, 'Kautschuk und Kanister', 9000)
  mark('erster Kautschuk, erste Kanister')
}

// Abschnitt 5: Frachtfahrzeuge, zwei Depots, Fahrweg aus der Betonlinie, erster LKW mit Kautschuk zum Werk.
export function cityTruck(r: CityRun) {
  const { w, raise, begin, done, mark, until, tile, is } = r
  r.fetch({ rubber: 10, fuel_canister: 5 }, 'Frachtfahrzeuge')
  begin('freight_vehicles')
  r.fetch({ concrete: 160 }, 'Fahrweg')
  done()
  raise(homeDepot, 'Depot am Werk', false)
  const home = tile(54, 42)!
  is(w.setOutlet(home, 'all'), 'ok')
  r.fetch({ rubber: 4, steel_beam: 8, steel_plate: 8 }, 'LKW')
  raise(oilDepot, 'Depot am Ölfeld', false)
  const field = tile(14 + ox, 24 + oz)!
  const path = road(r, field, home)
  mark('Fahrweg Ölfeld–Werk · ' + path.length + ' Zellen')
  is(addRoute(w, field.id, home.id, 'rubber', 300), 'ok', 'Strecke')
  const route = w.routes[w.routes.length - 1]
  is(addVehicle(w, route.id), 'ok', 'LKW')
  mark('erster LKW')
  r.watch(() => route.log.some((n) => (n ?? 0) > 0), () => 'erste LKW-Lieferung am Werk')
  begin('water_and_food')
  until(() => route.log.some((n) => (n ?? 0) > 0), 'erste LKW-Lieferung', 6000)
}
