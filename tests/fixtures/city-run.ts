import { add, catalog, limits, names, total, type Bag, type Item, type Kind, type Recipe, type Tech } from '../../src/data/catalog'
import { wireSpec } from '../../src/simulation/energy'
import type { Building, Outlet } from '../../src/simulation/world'
import { cityNeeds } from '../../src/data/civilization'
import { activeNeeds, heatedPeople, hubStock } from '../../src/simulation/settlement'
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

// Rohrleitung entlang von Eckpunkten; `tees` ersetzt einzelne Zellen durch Abzweige (Anschlüsse hinten, links, rechts).
export const pipes = (points: Cell[], end?: number, start?: number, tees: readonly (readonly [number, number, number])[] = []) =>
  lane(points, end, start, 'pipe').map((p): Part => {
    const t = tees.find(([x, z]) => x === p[1] && z === p[2])
    return t ? ['pipe_tee', t[0], t[1], t[2]] : p
  })
// Werkstattplatz: Lager → Maschine → Lager, nach Osten. Der Spieler füllt links ein und holt rechts ab.
export type Shop = { recipe: Recipe; from: Cell; to: Cell }
const bench = (kind: Kind, recipe: Recipe, x: number, z: number): { parts: Part[]; shop: Shop } => {
  const big = catalog[kind].size > 1,
    from: Cell = [x, z + (big ? 1 : 0)],
    to: Cell = [x + (big ? 3 : 2), z]
  return { parts: [['storage', from[0], from[1], 1, 'all'], [kind, x + 1, z, 1, recipe], ['storage', to[0], to[1], 1]], shop: { recipe, from, to } }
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
  const shops: Shop[] = []
  const open = (...list: Shop[]) => {
    for (const s of list) {
      shops.push(s)
      source(Object.keys(w.recipes[s.recipe].output)[0] as Item, s.to)
    }
  }
  const makers = (k: Item) => shops.filter((s) => w.recipes[s.recipe].output[k])
  // Aus Lagern am Hub lässt der Spieler den Siedlern vier Minuten Vorrat.
  const spare = (b: Building | undefined, k: Item) => {
    const s = w.settlements[0],
      hub = w.buildings.get(s?.hub ?? 0),
      rate = hub && b?.kind === 'storage' && w.near('storage', hub).includes(b) ? (activeNeeds(w, s.population).find(([c]) => c === k)?.[1] ?? 0) : 0
    return Math.max(0, stockOf(b, k) - Math.ceil((rate * (s?.population ?? 0) * 4) / 100))
  }
  const avail = (k: Item) => (sources.get(k) ?? []).reduce((n, [x, z]) => n + spare(tile(x, z), k), w.inventory[k] ?? 0)
  // Werkstattauftrag: rechnet die Zwischenteile aus und geht reihum, bis alles gefertigt ist.
  let chores = () => {},
    busy = false
  const tend = () => {
    if (busy) return
    busy = true
    chores()
    busy = false
  }
  let wanting: Bag = {},
    stock: Bag = {}
  // Daueraufträge: Waren der Siedler, die nur die Werkstatt fertigt, laufen bei jedem Auftrag mit.
  const standing = (): Bag => {
    const s = w.settlements[0],
      hub = w.buildings.get(s?.hub ?? 0),
      out: Bag = {}
    if (hub)
      for (const n of cityNeeds) {
        // Konsumgüter brauchen lange Ketten: ein großer Auftrag aus mehreren Werken statt vieler kleiner.
        if (n.good === 'potable_water' || n.good === 'consumer_goods' || !makers(n.good).length || s.population < n.from - 10) continue
        const rate = (Math.max(s.population, n.from) * n.per100) / 100
        if (hubStock(w, hub, n.good) + avail(n.good) < rate * 12) out[n.good] = Math.ceil(rate * 25)
      }
    return out
  }
  // Warten und dabei jede Minute erledigen, was am Werk anliegt.
  const spend = (done: () => boolean, what: string, max = 40) => {
    for (let i = 0; !done() && i < max; i++) {
      if (i % 10 === 9 && !busy) r.waits.push({ from: w.tick - 6000, ticks: 6000, what })
      for (let t = 0; t < 600 && !done(); t++) r.run(1)
      if (done()) break
      if (!busy && Object.keys(standing()).length) work({}, 'Daueraufträge')
      tend()
    }
    until(done, what, 24000)
  }
  const work = (own: Bag, what = 'Werkstatt') => {
    const outer = wanting,
      want: Bag = { ...standing(), ...own }
    // Vorprodukte mit langer Kette laufen bei jedem Auftrag nebenher auf Vorrat, das Warten gilt nur dem Auftrag.
    for (const [k, n] of Object.entries(stock) as [Item, number][]) if (Object.keys(own).length) want[k] = (own[k] ?? 0) + n
    wanting = own
    const order: Item[] = [],
      visit = (k: Item) => {
        if (order.includes(k) || !makers(k).length) return
        for (const i of Object.keys(w.recipes[makers(k)[0].recipe].input) as Item[]) visit(i)
        order.push(k)
      }
    for (const k of Object.keys(want) as Item[]) visit(k)
    const gross: Bag = { ...want },
      todo = new Map<Item, number>()
    for (const k of [...order].reverse()) {
      const recipe = w.recipes[makers(k)[0].recipe],
        runs = Math.ceil(Math.max(0, (gross[k] ?? 0) - avail(k)) / recipe.output[k]!)
      todo.set(k, runs)
      for (const [i, n] of Object.entries(recipe.input) as [Item, number][]) gross[i] = (gross[i] ?? 0) + n * runs
    }
    const start = w.tick,
      ready = () => (Object.keys(own).length > 0 || ![...todo.values()].some(Boolean)) && (Object.entries(own) as [Item, number][]).every(([k, n]) => !makers(k).length || avail(k) >= n)
    let idle = w.tick
    // Warten heißt: seit dem letzten Handgriff kam keiner dazu. Wege und Umladen eines Durchgangs sind Arbeit.
    const rest = (until: number) => {
      if (until - idle > 3000) r.waits.push({ from: idle, ticks: until - idle, what })
    }
    while (!ready()) {
      if (w.tick - start > 72000) throw Error('Durchlauf: Werkstatt ' + what + ' ' + JSON.stringify([...todo]) + ' ' + JSON.stringify(want))
      const before = w.tick
      for (const k of [...order].reverse())
        for (const s of makers(k)) {
          const recipe = w.recipes[s.recipe],
            parts = Object.entries(recipe.input) as [Item, number][],
            each = total(recipe.input),
            store = tile(s.from[0], s.from[1])!,
            room = limits.player - total(w.inventory) + parts.reduce((n, [i]) => n + (w.inventory[i] ?? 0), 0)
          const left = todo.get(k)!,
            share = Math.ceil(left / makers(k).length),
            n = Math.min(Math.max(share, Math.min(left, 20)), Math.floor((limits.storage - total(store.input)) / each), Math.floor(room / each), ...parts.map(([i, c]) => Math.floor(avail(i) / c)))
          if (!left || n < Math.min(left, 20)) continue
          fetch(Object.fromEntries(parts.map(([i, c]) => [i, c * n])), what)
          walk(s.from[0], s.from[1])
          for (const [i, c] of parts) is(w.stow(store, i, c * n), 'ok', 'Werkstatt ' + names[i])
          todo.set(k, left - n)
        }
      tend()
      if (w.tick === before) r.run(50)
      else {
        rest(before)
        idle = w.tick
      }
    }
    rest(w.tick)
    wanting = outer
    if (w.tick - start > 300) trips.push({ tick: start, ticks: w.tick - start, what: 'Werkstatt ' + what + ': ' + JSON.stringify(own) })
  }
  const craft = (need: Bag, what: string) => {
    const part = Object.fromEntries((Object.entries(need) as [Item, number][]).filter(([k, n]) => makers(k).length && avail(k) < n)) as Bag
    if (Object.keys(part).length) work(part, what)
  }
  const fetch = (need: Bag, what = 'Material') => {
    craft(need, what)
    const from = w.tick,
      lacking = (Object.entries(need) as [Item, number][]).filter(([k, n]) => n > (w.inventory[k] ?? 0)).map(([k, n]) => n - (w.inventory[k] ?? 0) + ' ' + names[k]).join(', ')
    // Nebenarbeiten beim Warten können schon Geholtes verbrauchen: nachfassen, bis alles beisammen ist.
    const missing = () => (Object.entries(need) as [Item, number][]).some(([k, n]) => (w.inventory[k] ?? 0) < n)
    for (let i = 0; i < 5 && missing(); i++) gather(need, what)
    if (w.tick - from > 300) trips.push({ tick: from, ticks: w.tick - from, what: what + ': ' + lacking })
  }
  const gather = (need: Bag, what: string) => {
    for (const [k, n] of Object.entries(need) as [Item, number][]) {
      const lack = () => n - (w.inventory[k] ?? 0)
      const places = sources.get(k) ?? []
      const best = () => places.map(([x, z]) => ({ x, z, b: tile(x, z)! })).filter((p) => p.b).sort((p, q) => spare(q.b, k) - spare(p.b, k))[0]
      while (lack() > 0) {
        const p = best()
        if (!p) throw Error('Durchlauf: keine Quelle für ' + n + ' ' + names[k] + ' (' + what + ', ' + JSON.stringify(w.inventory) + ')')
        walk(p.x, p.z)
        const free = () => limits.player - Object.values(w.inventory).reduce((s, v) => s + (v ?? 0), 0)
        if (!free()) throw Error('Durchlauf: Inventar voll vor ' + names[k] + ' ' + JSON.stringify(w.inventory))
        const enough = () => spare(best().b, k) >= Math.min(lack(), best().b.kind === 'storage' || best().b.kind === 'freight_depot' ? 40 : 15, free()) || (spare(best().b, k) > 0 && avail(k) >= n)
        spend(enough, Math.min(lack(), 40) + ' ' + names[k] + ' für ' + what)
        is(w.withdraw(best().b, k, Math.min(lack(), spare(best().b, k))), 'ok', 'Entnahme ' + names[k])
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
    const need: Bag = { ...w.buildCost('power_pole', { x: x + r.shift, z: z + r.shift }) }
    add(need, { copper_wire: 4 })
    fetch(need, 'Mast')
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
    const from = poles().filter((p) => wires(p.id) < wireSpec.poleConnections).sort((p, q) => d(p) - d(q))[0],
      n = Math.ceil(d(from) / 6) + 1
    // Material für die ganze Strecke auf einmal, sonst läuft der Spieler für jeden Mast zurück.
    if (n > 3) {
      tidy()
      fetch({ iron_rod: 2 * n, copper_wire: 8 * n, concrete: n }, 'Leitung')
    }
    return hookChain(from, x, z)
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
  // Übrige Rohstoffe in die Kiste am Werk, damit das Inventar für Baumaterial frei bleibt.
  const tidy = () => {
    const box = tile(chest[1], chest[2]),
      raw = (['limestone', 'coal', 'salt', 'rare_earth_ore', 'sulfur', 'quartz', 'coke'] as Item[]).filter((k) => w.inventory[k])
    if (!box || raw.reduce((n, k) => n + w.inventory[k]!, 0) < 60 || total(box.input) > 280) return
    walk(chest[1], chest[2])
    for (const k of raw) w.stow(box, k)
  }
  // Eine Anlage bauen: Material in Etappen holen, setzen, Rezepte wählen, anschließen.
  const raise = (parts: readonly Part[], what: string, power = true) => {
    reserve(parts)
    tidy()
    craft(costOf(parts), what)
    tend()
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
    const wired = power ? made.filter((b) => catalog[b.kind].mw || w.fuelItem(b) || b.kind === 'reactor') : []
    // Draht und Stangen für alle Anschlüsse auf einmal mitnehmen.
    if (wired.length > 3) fetch({ copper_wire: Math.min(240, 9 * wired.length), iron_rod: Math.min(60, 2 * wired.length) }, what)
    for (const b of wired) hook(b)
    tend()
    return made
  }
  // Forschung beginnen und nebenher weiterbauen; vor der nächsten wartet der Spieler auf die laufende.
  let lab: Cell = [0, 0]
  const done = () => {
    if (w.research) {
      const t = w.research.tech
      spend(() => !w.research, 'Forschung ' + w.techs[t].label)
    }
  }
  const begin = (tech: Tech) => {
    done()
    spend(() => w.skilled >= w.techs[tech].people, w.techs[tech].people + ' versorgte Einwohner für ' + w.techs[tech].label, 120)
    // Erst die Nebenarbeiten: Sie könnten das Forschungsmaterial wieder verteilen.
    tend()
    fetch(w.techs[tech].cost, w.techs[tech].label)
    walk(lab[0], lab[1])
    is(w.startResearch(tech, tile(lab[0], lab[1])!.id), 'ok', 'Forschung ' + tech)
    r.mark('Forschung begonnen: ' + w.techs[tech].label)
  }
  const kept = (x: number, z: number) => reserved.has(x + '/' + z)
  return { ...r, tidy, kept, shops, spend, wants: (k: Item) => wanting[k] !== undefined, open, work, avail, keep: (b: Bag) => void (stock = b), setTend: (f: () => void) => void (chores = f), trips, source, fetch, raise, hook, link, poleAt, extend, begin, done, reserve, stockOf, poles, setLab: (c: Cell) => void (lab = c) }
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
const oilWorks = at([['refinery', 12, 15, 0, 'refine_crude'], ['pipe_tee', 12, 18, 1], ['pipe_curve', 14, 18], ['pipe_tee', 15, 18, 0], ['pipe_curve', 16, 18, 2],
  ['chemical_plant', 12, 19, 0, 'make_rubber'], ['chemical_plant', 16, 19, 0, 'fill_canister'], ['storage', 11, 20, 1, 'salt'], ['storage', 15, 20, 1, 'iron_plate'],
  // Ein Band braucht eine Maschine als Antrieb: vom Chemiewerk bis zum Lager, das Lager grenzt ans Depot.
  ...lane([[12, 22], [14, 22]], 0, 0), ['storage', 14, 23, 0, 'rubber'], ...lane([[16, 22], [15, 22]], 0, 0), ['storage', 15, 23, 0, 'fuel_canister']])
// Kunststoff: zwei Polymeranlagen am Leichtöl, Tanks für Schweröl, eigenes Depot mit Kanisterlager.
const polymer = at([['tank', 15, 17], ['tank', 15, 16], ['tank', 15, 15], ['pipe_tee', 11, 18, 0], ...pipes([[11, 17], [11, 14]], 3), ['polymer_plant', 8, 17, 3, 'make_plastic'], ['polymer_plant', 8, 13, 3, 'make_plastic'],
  ['belt', 7, 13, 3], ['curve', 6, 13, 3], ...lane([[6, 14], [6, 16]]), ['belt', 7, 17, 3], ['merger', 6, 17, 0], ...lane([[6, 18], [6, 20]]), ['storage', 6, 21, 0, 'plastic'], ['storage', 7, 21, 0, 'fuel_canister']])
// Zweite Ölpumpe und zweite Raffinerie nur für Kunststoff; ihr Schweröl braucht niemand, es brennt in der Fackel.
const polymer2 = at([['oil_pump', 13, 12, 2], ...pipes([[13, 11], [13, 10], [12, 10]], 3, 2), ['refinery', 9, 9, 3, 'refine_crude'], ['pipe', 8, 9, 3], ['pipe', 7, 9, 3], ['polymer_plant', 4, 8, 3, 'make_plastic'],
  ...lane([[3, 8], [3, 17], [5, 17]], 1, 3)])
const polymerDepot = at([['freight_depot', 6, 22]])
// Kunststoffdepot am Hub und daneben die Kleidung: drei Konstruktoren, das Lager liegt am Hub.
const plasticDepot: Part[] = [['freight_depot', 56, 44]]
const clothing: Part[] = [...[46, 47, 48].flatMap((z): Part[] => [['splitter', 57, z, 0], ['constructor', 58, z, 1, 'make_clothing']]), ['curve', 59, 46, 1, undefined, true], ['merger', 59, 47, 0], ['merger', 59, 48, 0], ['belt', 59, 49, 0], ['storage', 59, 50, 0]]
// Koks für Silizium und Aluminium am Ende des Kohlebands.
const cokeEnd: Part[] = [['splitter', 37, 53, 3], ['belt', 36, 53, 3], ['coke_oven', 35, 53, 3, 'make_coke'], ['storage', 34, 53, 3], ['coke_oven', 37, 54, 0, 'make_coke'], ['storage', 37, 55, 0]]
// Säure und Halbleiter an der Hauptleitung.
const acid: Part[] = [['chemical_plant', 100, 20, 1, 'make_acid'], ['storage', 101, 23, 2, 'sulfur'], ['pipe', 103, 20, 1], ['storage', 103, 21, 1, 'all'], ['semiconductor_fab', 104, 20, 1, 'make_semiconductor'], ['storage', 106, 20, 1]]
const acidShop: Shop = { recipe: 'make_semiconductor', from: [103, 21], to: [106, 20] }
// Haushaltsgeräte: eine zweite Kupferlinie speist zwei gleiche Gruppen aus Spule, Kabel und Montage; Stangen und Stahlplatten
// liegen in Lagern daneben.
const applianceUnit = (x: number, z: number): Part[] => [['splitter', x + 4, z + 1, 3], ['belt', x + 3, z + 1, 3], ['constructor', x + 2, z + 1, 3, 'make_cable'], ['curve', x + 4, z, 2],
  ['storage', x + 4, z - 1, 3, 'iron_rod'], ['assembler', x + 2, z - 1, 3, 'make_coil'], ['storage', x + 1, z - 1, 0, 'steel_plate'], ['assembler', x, z, 3, 'make_appliance'], ['storage', x - 1, z + 1, 3]]
const appliances: Part[] = [['miner', 59, 63, 3], ['belt', 58, 63, 3], ['smelter', 57, 63, 3, 'smelt_copper'], ['constructor', 56, 63, 3, 'make_wire'], ['belt', 55, 63, 3], ['belt', 54, 63, 3], ['curve', 53, 63, 3], ['splitter', 53, 64, 0],
  ['belt', 52, 64, 3], ['belt', 53, 65, 0], ['belt', 53, 66, 0], ['curve', 53, 67, 0, undefined, true], ['belt', 52, 67, 3], ...applianceUnit(47, 63), ...applianceUnit(47, 66)]
// Vorratslager, die der Spieler nachfüllt, sobald sie zur Neige gehen.
const larder: readonly (readonly [x: number, z: number, item: Item, fill: number])[] = [[70, 39, 'salt', 100], [70, 37, 'salt', 100], [70, 41, 'salt', 100],
  [51, 62, 'iron_rod', 120], [51, 65, 'iron_rod', 120], [48, 62, 'steel_plate', 120], [48, 65, 'steel_plate', 120], [101, 23, 'sulfur', 60], [90, 31, 'coke', 150], [95, 31, 'coke', 150]]
// Aluminium am Bauxit, 32 Zellen östlich des Werks.
const aluminum: Part[] = [90, 93].flatMap((x, i): Part[] => [['miner', 92 + i, 32, 2], ['belt', 92 + i, 31, 2], ['aluminum_plant', x, 28, 2, 'smelt_aluminum'], ['storage', x + (i ? 2 : 0), 31, 2, 'coke'], ['storage', x + 1, 27, 2]])
// Drittes Kohlekraftwerk an der Kohle im Osten.
const powerC: Part[] = [['miner', 167, 47, 3], ['belt', 166, 47, 3], ['miner', 167, 48, 0], ['belt', 167, 49, 0], ['curve', 167, 50, 0, undefined, true], ['belt', 166, 50, 3],
  ...[47, 50].flatMap((z) => [165, 164, 163, 162].flatMap((x): Part[] => [['splitter', x, z, 3], ['coal_generator', x, z + 1, 0], ['coal_generator', x, z - 1, 2]]))]
// Kernkraft nahe am See: Brennelementfabrik → Reaktor → Abklinglager, Kühlstation an der Hauptleitung.
// Eigene Pumpen und eigene Leitung: Am gemeinsamen Wassernetz trinken Höfe und Aufbereitung zuerst, und ein Reaktor schaltet ohne Kühlwasser nach einer Sekunde ab.
const nuclear: Part[] = [['water_pump', 101, -67], ['water_pump', 103, -67], ...pipes([[101, -66], [101, -52]], 0, 0, [[101, -65, 3]]), ...pipes([[103, -66], [103, -65], [102, -65]], 3, 0), ['cooling_station', 101, -51],
  ['storage', 103, -50, 1, 'uranium_ore'], ['storage', 103, -52, 1, 'advanced_alloy'], ['fuel_plant', 104, -52, 1, 'make_nuclear_fuel'], ['belt', 107, -51, 1], ['reactor', 108, -52, 1], ['belt', 111, -51, 1], ['spent_fuel_store', 112, -52, 1]]
const oilDepot = at([['freight_depot', 14, 24]])
const homeDepot: Part[] = [['freight_depot', 54, 42], ['storage', 55, 44]]
// Wasser: zwei Pumpen am See im Südosten, die Hauptleitung läuft nach Norden, an den Höfen vorbei zur Aufbereitung am Hub.
const waterMain: Part[] = [['water_pump', 99, -68], ['water_pump', 100, -68], ['pipe', 100, -67], ['pipe_tee', 100, -66, 0],
  ...pipes([[99, -67], [99, 34], [66, 34], [66, 43], [60, 43]], 0, 0, [[99, -66, 3], [99, -50, 3], [99, 22, 3], [90, 34, 2], [86, 34, 2], [82, 34, 2], [64, 43, 2], [62, 43, 2]])]
const potable: Part[] = [['water_treatment', 60, 44, 0, 'treat_water'], ['water_treatment', 62, 44, 0, 'treat_water'], ['water_treatment', 64, 44, 0, 'treat_water'],
  ...pipes([[65, 46], [62, 46]], 0, 0, [[63, 46, 0]]).slice(0, -1), ['pipe_tee', 62, 46, 2], ['pipe_curve', 61, 46, 0], ...pipes([[62, 47], [61, 47], [61, 53]], 3, 0)]
const farms: Part[] = [90, 86, 82].map((x): Part => ['farm', x - 1, 35, 0, 'grow_biomass'])
const food: Part[] = [['curve', 90, 38, 0, undefined, true], ...lane([[89, 38], [72, 38]], 3).map((p): Part => ([86, 82].includes(p[1]) ? ['merger', p[1], 38, 3] : p)),
  ['splitter', 71, 38, 3], ['belt', 70, 38, 3], ['belt', 71, 39, 0], ['curve', 71, 40, 0, undefined, true], ['belt', 70, 40, 3], ['belt', 71, 37, 2], ['curve', 71, 36, 2], ['belt', 70, 36, 3],
  ...[38, 36, 40].flatMap((z): Part[] => [['food_factory', 68, z, 3, 'make_food'], ['storage', 70, z + 1, 3, 'salt']]),
  ['curve', 67, 37, 3], ...lane([[67, 38], [67, 51], [63, 51]], 3, 0).map((p): Part => (p[1] === 67 && [39, 41].includes(p[2]) ? ['merger', 67, p[2], 0] : p)), ['storage', 62, 51, 3]]
// Zweites Kraftwerk am vierten Kohlefeld.
const powerB: Part[] = [['miner', 58, 58, 2], ...lane([[58, 57], [58, 55], [57, 55], [57, 50]], 3, 2), ...[56, 55, 54, 53, 52, 51, 50, 49].flatMap((x): Part[] => [['splitter', x, 50, 3], ['coal_generator', x, 51, 0]])]
// Werkstatt nördlich der Forschungsstation.
const benches = {
  screw: bench('constructor', 'make_screw', 50, 68), gear: bench('constructor', 'make_gear', 50, 70), cable: bench('constructor', 'make_cable', 54, 68), coil: bench('assembler', 'make_coil', 54, 70),
  frame1: bench('assembler', 'make_frame', 58, 68), frame2: bench('assembler', 'make_frame', 58, 71), rotor: bench('assembler', 'make_rotor', 50, 73), stator: bench('assembler', 'make_stator', 54, 73),
  motor1: bench('assembler', 'make_motor', 58, 74), motor2: bench('assembler', 'make_motor', 45, 73),
  silicon: bench('silicon_furnace', 'make_silicon', 50, 77), wafer: bench('wafer_station', 'make_wafer', 55, 77), pcb: bench('pcb_line', 'make_pcb', 60, 77), processor: bench('electronics_assembler', 'make_processor', 45, 83),
  computer: bench('electronics_assembler', 'make_computer', 50, 80), controller: bench('electronics_assembler', 'make_controller', 55, 80), alloy1: bench('alloy_foundry', 'make_alloy', 60, 80), alloy2: bench('alloy_foundry', 'make_alloy', 50, 86),
  turbine: bench('alloy_foundry', 'make_turbine_component', 50, 83), shielding1: bench('assembler', 'make_shielding', 55, 83), shielding2: bench('assembler', 'make_shielding', 55, 86), goods: bench('consumer_goods_factory', 'make_consumer_goods', 45, 86),
  pcb2: bench('pcb_line', 'make_pcb', 65, 71), goods2: bench('consumer_goods_factory', 'make_consumer_goods', 45, 80), goods3: bench('consumer_goods_factory', 'make_consumer_goods', 65, 74),
  exchanger: bench('assembler', 'make_heat_exchanger', 70, 78), heatpump: bench('assembler', 'make_heat_pump', 70, 82),
}
export type Bench = keyof typeof benches
const chest: Part = ['storage', 54, 58]
export const plans = { chest: [chest], powerC, appliances, polymer, polymer2, polymerDepot, plasticDepot, clothing, cokeEnd, acid, aluminum, nuclear, waterMain, potable, farms, food, powerB, workshop: Object.values(benches).flatMap((b) => b.parts), oilPump, oilWorks, oilDepot, homeDepot, early, ironA, ironB, copperA, hub, concrete, heat, household, coalWest, powerA, west, houses, oreWest, s1: Object.values(steel1).flat(), s2: Object.values(steel2).flat(), s3: Object.values(steel3).flat() }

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
  r.source('coke', [34, 53], [37, 55], [50, 54], [45, 54])
  r.source('steel_ingot', [48, 57], [43, 57], [38, 57])
  r.source('steel_beam', [46, 57], [41, 57], [36, 57])
  r.source('steel_plate', [46, 57], [41, 57], [36, 57])
  r.source('iron_ore', [60, 60], [61, 60], [61, 61])
  r.source('rubber', [55, 44], [14 + ox, 24 + oz], [14 + ox, 23 + oz])
  r.source('fuel_canister', [14 + ox, 24 + oz], [15 + ox, 23 + oz])
  r.source('salt', [-29, 32])
  r.source('appliance', [46, 64], [46, 67])
  r.source('quartz', [31, -28])
  r.source('sulfur', [121, 62])
  r.source('plastic', [56, 44])
  for (const k of ['rare_earth_ore', 'salt', 'sulfur', 'quartz', 'coke', 'limestone', 'coal'] as Item[]) r.source(k, [54, 58])
  r.source('copper_ingot', [57, 62], [57, 63])
  r.source('uranium_ore', [211, 32])
  r.source('aluminum_ingot', [91, 27], [94, 27])
  r.source('food', [62, 51])
  r.source('biomass', [89, 35], [85, 35], [81, 35])
  r.setLab([54, 65])
  for (const b of Object.values(benches)) if (r.tile(b.shop.from[0], b.shop.from[1])) r.open(b.shop)
  if (r.tile(103, 21)) r.open(acidShop)
  r.setTend(() => chores(r))
}
// Werkstattplätze einrichten; ab dann gehören sie zu den Quellen und Aufträgen des Spielers.
function equip(r: CityRun, ...names: Bench[]) {
  r.raise(names.flatMap((n) => benches[n].parts), 'Werkstatt')
  r.open(...names.map((n) => benches[n].shop))
}
// Nebenbei: was die Siedler nur über die Werkstatt bekommen, trägt der Spieler zum Hub, bevor es knapp wird.
function chores(r: CityRun) {
  const { w } = r,
    s = w.settlements[0],
    hub = w.buildings.get(s?.hub ?? 0)
  if (!hub) return
  const jobs = larder.filter(([x, z, item]) => r.tile(x, z) && (r.tile(x, z)!.input[item] ?? 0) < 25)
  if (jobs.length) refill(r, larder.filter(([x, z, item]) => jobs.some((j) => j[2] === item) && r.tile(x, z)))
  // Kanister für die LKW und Platten für das Kanisterwerk am Ölfeld.
  const field = r.tile(6 + ox, 22 + oz)
  if (field && (field.input.fuel_canister ?? 0) < 12 && total(w.inventory) > 240) r.tidy()
  if (field && (field.input.fuel_canister ?? 0) < 12 && r.avail('fuel_canister') >= 60 && total(w.inventory) <= 240) {
    r.fetch({ iron_plate: 100 }, 'Platten für die Kanister')
    r.walk(15 + ox, 20 + oz)
    r.is(w.stow(r.tile(15 + ox, 20 + oz)!, 'iron_plate', 100), 'ok')
    const n = Math.min(250, r.avail('fuel_canister'))
    r.fetch({ fuel_canister: n }, 'Kanister für die LKW')
    r.walk(7 + ox, 21 + oz)
    r.is(w.stow(r.tile(7 + ox, 21 + oz)!, 'fuel_canister', n), 'ok')
  }
  for (const n of cityNeeds) {
    if (n.good !== 'concrete' && n.good !== 'appliance' && !r.shops.some((b) => w.recipes[b.recipe].output[n.good as Item])) continue
    const good = n.good as Item
    if (r.wants(good)) continue
    const rate = (Math.max(s.population, n.from) * n.per100) / 100,
      have = hubStock(w, hub, good),
      give = Math.min(r.avail(good), Math.ceil(rate * 20) - have, limits.player - total(w.inventory))
    if (have > rate * (good === 'concrete' ? 4 : 8) || give < rate * 2) continue
    r.fetch({ [good]: give }, 'Versorgung')
    r.walk(58, 50)
    r.is(w.stow(hub, good, give), 'ok', 'Hub ' + names[good])
  }
}
// Je Ware ein Gang: holen, was in alle Lager dieser Ware passt, und verteilen.
function refill(r: CityRun, jobs: typeof larder) {
  for (const item of new Set(jobs.map((j) => j[2]))) {
    const list = jobs.filter((j) => j[2] === item && total(r.tile(j[0], j[1])!.input) < limits.storage),
      n = Math.min(list[0][3], Math.floor(Math.min(r.avail(item), limits.player - total(r.w.inventory)) / list.length))
    if (n < 20) continue
    r.fetch({ [item]: n * list.length }, 'Vorrat')
    for (const [x, z] of list) {
      r.walk(x, z)
      r.is(r.w.stow(r.tile(x, z)!, item, Math.min(n, r.w.inventory[item] ?? 0)), 'ok', 'Vorrat ' + names[item])
    }
  }
}
// Außenposten: Miner und Lager am Ende einer Stromleitung.
function outpost(r: CityRun, item: Item, x: number, z: number) {
  r.fetch({ iron_rod: 6, iron_plate: 12 }, 'Außenposten')
  r.link(r.extend(x - 1, z - 2), r.raise([['miner', x, z, 3], ['storage', x - 1, z, 3]], 'Außenposten ' + names[item], false)[0])
  r.mark('Außenposten ' + names[item])
}

// Kraftwerke geben in der Reihenfolge ihres Baus Strom: neu gesetzte Generatoren laufen als Reserve hinter allen anderen.
function standby(r: CityRun, cells: Cell[]) {
  for (const [x, z] of cells) {
    const old = r.tile(x, z)
    if (!old) continue
    r.walk(x, z === 51 ? 52 : 51)
    r.is(r.w.demolish(old.id, 4), 'ok', 'Abbau')
    const g = r.raise([['coal_generator', x, z, old.rotation]], 'Reserve')[0]
    if (r.w.inventory.coal) r.w.refuel(g)
  }
}
// Abschnitt 6: zweites Kohlekraftwerk, drittes Stahlwerk, Wasserleitung, Höfe und Küche.
export function cityFood(r: CityRun) {
  const { w, raise, begin, mark, until, is, tile } = r
  raise([chest], 'Kiste')
  raise(powerB, 'Kraftwerk 2')
  is(w.setGridPriority(tile(58, 58)!, 1), 'ok', 'Netzpriorität')
  // Das ältere Kraftwerk verbrennt sonst zuerst die Kohle, die am selben Band die Koksöfen brauchen: abbauen und als
  // Reserve hinter Kraftwerk 2 neu setzen.
  standby(r, [54, 53, 52, 51, 49, 48].map((x): Cell => [x, 52]))
  mark('Kraftwerk 2 läuft')
  begin('process_recovery')
  equip(r, 'screw')
  begin('assembly')
  raise([...steel2.next, ...steel3.coke, ...steel3.steel], 'Stahlwerk 3')
  r.recipe(37, 57, 'steel_plate')
  mark('Stahlwerk 3 läuft')
  raise([houses[1]], 'Wohnhaus')
  for (const [x, z] of [[88, 50], [97, 30], [97, -66]]) r.extend(x, z)
  raise(waterMain, 'Wasserleitung')
  mark('Wasserleitung · ' + waterMain.length + ' Teile')
  raise(potable, 'Trinkwasser')
  raise(farms, 'Höfe')
  raise(food, 'Küche')
  outpost(r, 'salt', -28, 32)
  until(() => r.avail('salt') >= 240, 'Salz')
  refill(r, larder.filter((j) => j[2] === 'salt'))
  const s = w.settlements[0]
  until(() => s.population > 60, 'Nahrung und Wasser für die Siedlung', 12000)
  mark('Nahrung und Wasser · ' + s.population + ' Einwohner')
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
  r.fetch({ steel_beam: 50, steel_plate: 54, concrete: 70, iron_rod: 80, iron_plate: 60, copper_wire: 160 }, 'Ölfeld')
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
  r.fetch({ rubber: 4, steel_beam: 12, steel_plate: 12 }, 'LKW')
  raise(oilDepot, 'Depot am Ölfeld', false)
  const field = tile(14 + ox, 24 + oz)!
  const path = road(r, field, home, r.kept)
  mark('Fahrweg Ölfeld–Werk · ' + path.length + ' Zellen')
  is(addRoute(w, field.id, home.id, 'rubber', 300), 'ok', 'Strecke')
  const route = w.routes[w.routes.length - 1]
  is(addVehicle(w, route.id), 'ok', 'LKW')
  mark('erster LKW')
  r.watch(() => route.log.some((n) => (n ?? 0) > 0), () => 'erste LKW-Lieferung am Werk')
  begin('water_and_food')
  until(() => route.log.some((n) => (n ?? 0) > 0), 'erste LKW-Lieferung', 6000)
  r.run(10)
}

// Abschnitt 7: Werkstatt mit Rahmen, Spulen und Motoren, Haushaltsgeräte für mehr als 100 Einwohner.
export function cityElectric(r: CityRun) {
  const { begin, mark, raise } = r
  equip(r, 'frame1', 'frame2', 'gear')
  begin('industrial_electrics')
  begin('logistics_2')
  equip(r, 'cable', 'coil', 'rotor', 'stator', 'motor1', 'motor2')
  mark('Werkstatt für Motoren')
  begin('industrial_mastery')
  raise([houses[2]], 'Wohnhaus')
  raise(appliances, 'Haushaltsgeräte')
  chores(r)
  mark('Haushaltsgeräte laufen')
}

// Abschnitt 8: Ostkraftwerk, Kunststoff am Ölfeld, zweiter LKW, Kleidung am Hub, Silizium und Halbleiter.
export function cityChips(r: CityRun) {
  const { w, begin, done, mark, raise, is, tile, walk, mine } = r
  // Rechtzeitig, bevor die Kohle am Werk knapp wird: Haus und Hochofen brauchen sie noch lange, der Strom kommt von anderswo.
  r.extend(160, 44)
  raise(powerC, 'Kraftwerk am Ostfeld')
  for (const z of [47, 48]) r.is(w.setGridPriority(r.tile(167, z)!, 1), 'ok', 'Netzpriorität')
  standby(r, [...[56, 55, 54, 53, 52, 51, 50, 49].map((x): Cell => [x, 51]), ...[54, 53, 52, 51, 49, 48, 44, 43, 39, 38].map((x): Cell => [x, 52])])
  mark('Kraftwerk am Ostfeld schont die Kohle am Werk')
  begin('polymers')
  r.work({ frame: 55, electric_motor: 36, cable: 120 }, 'Polymeranlagen')
  done()
  raise([...steel3.next.slice(0, 4), ...cokeEnd], 'Koks für die Elektronik')
  raise(polymer, 'Kunststoff')
  raise(polymer2, 'Kunststoff 2')
  raise([...polymerDepot, ...plasticDepot], 'Kunststoffdepots', false)
  const from = tile(6 + ox, 22 + oz)!,
    to = tile(56, 44)!
  r.fetch({ iron_plate: 150 }, 'Platten für die Kanister')
  walk(15 + ox, 20 + oz)
  is(w.stow(tile(15 + ox, 20 + oz)!, 'iron_plate', 150), 'ok')
  r.fetch({ fuel_canister: 20 }, 'Kanister für die LKW')
  walk(7 + ox, 21 + oz)
  is(w.stow(tile(7 + ox, 21 + oz)!, 'fuel_canister', 20), 'ok')
  is(w.setOutlet(to, 'all'), 'ok')
  r.fetch({ concrete: 120 }, 'Fahrweg')
  road(r, from, to, r.kept)
  r.fetch({ rubber: 8, steel_beam: 8, steel_plate: 8 }, 'LKW')
  is(addRoute(w, from.id, to.id, 'plastic', 300), 'ok', 'Strecke')
  const route = w.routes[w.routes.length - 1]
  for (let i = 0; i < 2; i++) is(addVehicle(w, route.id), 'ok', 'LKW')
  mark('Kunststoff kommt per LKW')
  begin('industrial_chemistry')
  raise(clothing, 'Kleidung')
  mark('Kleidung läuft')
  begin('silicon_processing')
  outpost(r, 'quartz', 32, -28)
  outpost(r, 'sulfur', 122, 62)
  equip(r, 'silicon', 'wafer')
  mine('rare_earth_ore', 272, -28, 160)
  mark('Seltene Erden geholt')
  r.fetch({ quartz: 180 }, 'Quarz auf Vorrat')
  r.tidy()
  begin('semiconductors')
  raise(acid, 'Säure und Halbleiter')
  r.fetch({ sulfur: 100 }, 'Säure')
  walk(101, 23)
  is(w.stow(tile(101, 23)!, 'sulfur', 100), 'ok')
  r.open(acidShop)
  begin('circuit_boards')
  mark('Halbleiter laufen')
}

// Abschnitt 9: Computer und Regler, Aluminium und Legierung.
export function cityAlloys(r: CityRun) {
  const { w, begin, mark, raise, done } = r
  equip(r, 'pcb', 'pcb2')
  r.keep({ semiconductor: 40, pcb: 40 })
  begin('computing')
  raise([houses[3]], 'Wohnhaus')
  r.work({ pcb: 90, semiconductor: 60, frame: 30, cable: 120, electric_motor: 24 }, 'Elektronik')
  done()
  equip(r, 'processor', 'computer')
  begin('programmable_control')
  begin('advanced_alloys')
  equip(r, 'controller')
  mark('Kraftwerk am Ostfeld · ' + [...w.gridPlan.values()].reduce((n, g) => Math.max(n, g.capacity), 0) / 1000 + ' MW')
  done()
  raise(aluminum, 'Aluminium')
  equip(r, 'alloy1', 'alloy2')
  r.keep({ semiconductor: 40, pcb: 60, advanced_alloy: 60 })
  mark('Aluminium und Legierung laufen')
}

// Abschnitt 10: Konsumgüter aus drei Werken in einem Auftrag, Computer und Legierung, Wachstum bis 250 Einwohner.
export function cityWealth(r: CityRun) {
  const { w, begin, mark, raise, done, spend } = r
  begin('civic_industry')
  chores(r)
  raise([houses[4], houses[5]], 'Wohnhaus')
  r.work({ computer: 30, advanced_alloy: 60 }, 'Computer und Legierung')
  equip(r, 'goods', 'goods2', 'goods3')
  begin('nuclear_fuel')
  equip(r, 'turbine')
  done()
  equip(r, 'shielding1', 'shielding2')
  r.work({ consumer_goods: 300, turbine_component: 20, shielding: 20 }, 'Konsumgüter')
  mark('Konsumgüter laufen · ' + w.settlements[0].population + ' Einwohner')
  chores(r)
  spend(() => w.skilled >= 250, '250 versorgte Einwohner', 120)
  mark('250 versorgte Einwohner')
}

// Abschnitt 11: Uran, Reaktor.
export function cityReactor(r: CityRun) {
  const { w, begin, mark, raise, done, until, walk, is, tile } = r
  begin('fission')
  r.keep({})
  outpost(r, 'uranium_ore', 212, 32)
  r.work({ shielding: 60, turbine_component: 10, advanced_alloy: 60, controller: 16, electric_motor: 6 }, 'Reaktor')
  done()
  raise(nuclear, 'Kernkraft')
  mark('Reaktor gebaut')
  r.fetch({ uranium_ore: 200, advanced_alloy: 20 }, 'Brennelemente')
  walk(103, -50)
  is(w.stow(tile(103, -50)!, 'uranium_ore', 200), 'ok')
  is(w.stow(tile(103, -52)!, 'advanced_alloy', 20), 'ok')
  until(() => w.generationCapacity(tile(108, -52)!) > 0, 'Reaktor läuft', 24000)
  mark('erster Reaktor läuft')
  r.run(3000)
  if (!w.generationCapacity(tile(108, -52)!)) throw Error('Reaktor: ' + w.status(tile(108, -52)!))
  // Der Reaktor macht die Kohle des Ostkraftwerks frei: Ein Band bringt sie zu den Siedlern, deren Kohlefeld am Werk leer ist.
  for (const z of [50, 51]) {
    walk(57, z - 1)
    is(w.demolish(tile(57, z)!.id, 4), 'ok', 'altes Kohleband')
  }
  raise([...trail(r, [161, 50], [57, 50]), ['storage', 57, 51]], 'Kohleband zum Hub', false)
  mark('Kohle aus dem Osten für die Siedler')
  settled(r)
}
// Danach, D-105: Wärmepumpen statt Kohle. Wo das Kautschukwerk stand, entsteht das Kältemittelwerk, den Rest macht die Werkstatt.
export function cityHeat(r: CityRun) {
  const { w, walk, is, tile, mark, until } = r,
    s = w.settlements[0],
    n = Math.ceil(s.population / 10) + 2,
    feed = tile(11 + ox, 20 + oz)!,
    out: Cell = [14 + ox, 23 + oz]
  equip(r, 'exchanger', 'heatpump')
  // Der erste Brennstoff reicht 100 Minuten: nachfüllen, bevor die Umrüstung mehr Strom braucht.
  r.fetch({ uranium_ore: 200, advanced_alloy: 20 }, 'Brennelemente')
  walk(103, -50)
  is(w.stow(tile(103, -50)!, 'uranium_ore', 200), 'ok')
  is(w.stow(tile(103, -52)!, 'advanced_alloy', 20), 'ok')
  // Stahlwerk 1 steht vor einem vollen Trägerlager: Platz schaffen und Platten walzen, die Verdichter brauchen sie.
  r.fetch({ steel_beam: 120 }, 'Stahlwerk 1')
  walk(chest[1], chest[2])
  is(w.stow(tile(chest[1], chest[2])!, 'steel_beam', 120), 'ok')
  walk(47, 57)
  r.switchTo(47, 57, 'steel_plate')
  // Das Kohlefeld am Werk ist leer, in den Kokslagern der Elektronik liegen aber noch Hunderte: ein Lager ersetzt den Koksofen.
  walk(50, 53)
  is(w.demolish(tile(50, 54)!.id, 4), 'ok', 'Koksofen')
  r.raise([['storage', 50, 54, 0, 'coke']], 'Kokslager')
  // Eine Füllung reicht rund 20 Minuten; ohne Nachschub fehlen den Haushaltsgeräten die Platten.
  const coke = () => {
    const count = Math.min(150, r.avail('coke') - 60, limits.storage - total(tile(50, 54)!.input))
    if (count < 20) return
    r.tidy()
    r.fetch({ coke: count }, 'Koks für Stahlwerk 1')
    walk(50, 53)
    is(w.stow(tile(50, 54)!, 'coke', count), 'ok')
  }
  coke()
  mark('Stahlwerk 1 walzt wieder Platten')
  r.work({ electric_motor: n }, 'Verdichter')
  mark('Motoren für die Verdichter')
  coke()
  if (r.avail('limestone') < 9) r.mine('limestone', 62, 59, 9)
  r.fetch({ iron_plate: Math.ceil(n / 2), limestone: 9 }, 'Kältemittel')
  walk(11 + ox, 20 + oz)
  is(w.stow(feed, 'iron_plate', Math.ceil(n / 2)), 'ok')
  is(w.setOutlet(feed, 'iron_plate'), 'ok')
  is(w.demolish(tile(12 + ox, 19 + oz)!.id, 4), 'ok', 'Kautschukwerk')
  // Das Leichtöl aus dem Puffer liegt auf neun Zellen, je ein Kalkstein bindet es.
  for (let i = 0; i < 9; i++) is(w.clean(12 + ox + (i % 3) + r.shift, 19 + oz + Math.floor(i / 3) + r.shift, 4), 'ok', 'Reinigen')
  r.raise([['chemical_plant', 12 + ox, 19 + oz, 0, 'fill_refrigerant']], 'Kältemittelwerk')
  r.source('refrigerant', out)
  until(() => r.avail('refrigerant') >= n, 'Kältemittel', 12000)
  mark('Kältemittel abgefüllt')
  coke()
  r.work({ heat_exchanger: 2 * n }, 'Wärmetauscher')
  coke()
  r.work({ controller: n }, 'Regler')
  coke()
  r.work({ heat_pump: n }, 'Wärmepumpen')
  r.fetch({ heat_pump: n }, 'Wärmepumpen')
  walk(58, 50)
  is(w.stow(w.buildings.get(s.hub!)!, 'heat_pump', n), 'ok')
  mark('Wärmepumpen am Hub')
  r.spend(() => heatedPeople(s) >= s.population, 'Umrüstung', 60)
  mark('Stadt heizt mit Strom · ' + s.population + ' Einwohner, ' + s.heatPumps + ' Wärmepumpen')
}
// Der Endstand zeigt die Stadt im Betrieb: Während das neue Band anläuft, entstehen die nächsten Konsumgüter.
export function settled(r: CityRun) {
  r.work({ consumer_goods: 90 }, 'Konsumgüter')
  chores(r)
  r.spend(() => r.w.skilled >= 200, 'Siedler wieder versorgt', 30)
  r.mark('Stadt mit Reaktor versorgt · ' + r.w.settlements[0].population + ' Einwohner')
}
// Nur für den Spieltest, nicht für die Zielwerte: Der Endstand bekommt Vorräte geschenkt, damit ihr eine
// Viertelstunde nichts fehlt, und einen Montageplatz mit den Zutaten für acht Wärmepumpen.
export function cityStocked(r: CityRun) {
  const { w, tile } = r,
    hub = w.buildings.get(w.settlements[0].hub!)!
  equip(r, 'heatpump')
  r.walk(58, 50)
  Object.assign(hub.input, { coal: 400, appliance: 400, consumer_goods: 400 })
  tile(57, 51)!.input = { coal: 300 }
  tile(59, 55)!.input = { coal: 300 }
  tile(103, -50)!.input = { uranium_ore: 200 }
  tile(103, -52)!.input = { advanced_alloy: 20 }
  tile(benches.heatpump.shop.from[0], benches.heatpump.shop.from[1])!.input = { electric_motor: 8, heat_exchanger: 16, refrigerant: 8, controller: 8 }
}
// Kürzester Bandweg über freie Zellen, von der ersten bis zur letzten Zelle; das letzte Band läuft nach Norden.
function trail(r: CityRun, from: Cell, to: Cell): Part[] {
  const free = (x: number, z: number) => {
    const at = { x: x + r.shift, z: z + r.shift }
    return ['ok', 'cost'].includes(r.w.check({ kind: 'belt', ...at, rotation: 0, left: false }, { ...at, px: at.x * r.cm - 6, pz: at.z * r.cm + 2, range: 4.7 }))
  }
  const back = new Map<string, Cell | null>([[String(from), null]]),
    queue = [from]
  for (const [x, z] of queue) {
    if (x === to[0] && z === to[1]) break
    for (const next of [[x - 1, z], [x, z - 1], [x, z + 1], [x + 1, z]] as Cell[])
      if (!back.has(String(next)) && Math.abs(next[0]) < 200 && Math.abs(next[1]) < 120 && free(...next)) {
        back.set(String(next), [x, z])
        queue.push(next)
      }
  }
  const path: Cell[] = []
  for (let at: Cell | null | undefined = to; at; at = back.get(String(at))) path.unshift(at)
  if (path.length < 2) throw Error('Durchlauf: kein Bandweg')
  return lane(path.filter(([x, z], i) => !path[i - 1] || !path[i + 1] || (path[i - 1][0] !== path[i + 1][0] && path[i - 1][1] !== path[i + 1][1]) || (x === from[0] && z === from[1])), 0)
}
