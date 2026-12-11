import { describe, expect, it } from 'vitest'
import { catalog, names, portTable, recipes, type Item, type Kind, type Recipe, type Tech } from '../../src/data/catalog'
import { fluidPortsOf } from '../../src/data/fluids'
import { implemented, techs } from '../../src/data/tech'
import { buildable, deposits, fluidAt, fluidDeposits, ore, TERRAIN_VERSION } from '../../src/core/terrain'

const v05Items = [
  'quartz',
  'rare_earth_ore',
  'silicon',
  'silicon_wafer',
  'semiconductor',
  'pcb',
  'processor',
  'computer',
  'sensor',
  'controller',
] as Item[]
const v05Techs = ['silicon_processing', 'semiconductors', 'circuit_boards', 'computing', 'programmable_control'] as Tech[]
const v05Recipes = [
  'make_silicon',
  'make_wafer',
  'make_semiconductor',
  'make_pcb',
  'make_processor',
  'make_computer',
  'make_sensor',
  'make_controller',
] as Recipe[]
const v05Kinds = [
  'silicon_furnace',
  'wafer_station',
  'semiconductor_fab',
  'pcb_line',
  'electronics_assembler',
  'signal_sensor',
  'signal_controller',
] as Kind[]
const v05Machines = v05Kinds.slice(0, 5)
const ores = ['quartz', 'rare_earth_ore'] as Item[]
const pumps = ['water', 'crude_oil']
const v05Goods = ['silicon', 'silicon_wafer', 'semiconductor', 'pcb', 'processor', 'computer', 'sensor', 'controller']
const orderSet = ['pcb', 'computer', 'controller']
const bagOf = (b: object) => b as Partial<Record<string, number>>

// Strict ancestors of a tech in the requirement graph.
function ancestorsOf(id: Tech) {
  const out = new Set<Tech>()
  const walk = (t: Tech) => {
    for (const r of techs[t].requires)
      if (!out.has(r)) {
        out.add(r)
        walk(r)
      }
  }
  walk(id)
  return out
}

// Fixpoint: every recipe whose inputs and fluids are known adds its outputs and fluid outputs.
function close(available: Recipe[], start: Set<string>) {
  const have = new Set(start)
  let grew = true
  while (grew) {
    grew = false
    for (const id of available) {
      const r = recipes[id]
      if (![...Object.keys(r.input), ...Object.keys(r.fluidIn)].every((k) => have.has(k))) continue
      for (const k of [...Object.keys(r.output), ...Object.keys(r.fluidOut)])
        if (!have.has(k)) {
          have.add(k)
          grew = true
        }
    }
  }
  return have
}

describe('V0.5-Datenkatalog, Paket A', () => {
  it('D-44 Waren: zehn neue Namen', () => {
    expect(Object.fromEntries(v05Items.map((i) => [i, names[i]]))).toEqual({
      quartz: 'Quarz',
      rare_earth_ore: 'Seltenerderz',
      silicon: 'Silizium',
      silicon_wafer: 'Siliziumwafer',
      semiconductor: 'Halbleiter',
      pcb: 'Leiterplatte',
      processor: 'Prozessor',
      computer: 'Computer',
      sensor: 'Sensor',
      controller: 'Controller',
    })
  })

  it('D-44 Rezepte: Anlage, Zutaten, Produkte, Fluide, Dauer, Forschung', () => {
    const pick = (id: Recipe) => {
      const r = recipes[id]
      return { machine: r.machine, input: r.input, output: r.output, fluidIn: r.fluidIn, ticks: r.ticks, unlock: r.unlock }
    }
    expect(Object.fromEntries(v05Recipes.map((id) => [id, pick(id)]))).toEqual({
      make_silicon: { machine: 'silicon_furnace', input: { quartz: 2, coke: 1 }, output: { silicon: 1 }, fluidIn: {}, ticks: 40, unlock: 'silicon_processing' },
      make_wafer: { machine: 'wafer_station', input: { silicon: 2, rare_earth_ore: 1 }, output: { silicon_wafer: 4 }, fluidIn: {}, ticks: 120, unlock: 'silicon_processing' },
      make_semiconductor: { machine: 'semiconductor_fab', input: { silicon_wafer: 1 }, output: { semiconductor: 2 }, fluidIn: { acid: 5000 }, ticks: 80, unlock: 'semiconductors' },
      make_pcb: { machine: 'pcb_line', input: { plastic: 1, copper_wire: 2, semiconductor: 1 }, output: { pcb: 1 }, fluidIn: {}, ticks: 60, unlock: 'circuit_boards' },
      make_processor: { machine: 'electronics_assembler', input: { pcb: 1, semiconductor: 2 }, output: { processor: 1 }, fluidIn: {}, ticks: 120, unlock: 'computing' },
      make_computer: { machine: 'electronics_assembler', input: { processor: 1, pcb: 2, frame: 1 }, output: { computer: 1 }, fluidIn: {}, ticks: 150, unlock: 'computing' },
      make_sensor: { machine: 'electronics_assembler', input: { pcb: 1, semiconductor: 1, rare_earth_ore: 1 }, output: { sensor: 1 }, fluidIn: {}, ticks: 100, unlock: 'programmable_control' },
      make_controller: { machine: 'electronics_assembler', input: { processor: 1, pcb: 1, cable: 2 }, output: { controller: 1 }, fluidIn: {}, ticks: 150, unlock: 'programmable_control' },
    })
  })

  it('D-44 Gebäude: Größe, Baukosten, Strom, Forschung', () => {
    const pick = (id: Kind) => {
      const b = catalog[id]
      return { size: b.size, cost: b.cost, mw: b.mw, unlock: b.unlock }
    }
    expect(Object.fromEntries(v05Kinds.map((id) => [id, pick(id)]))).toEqual({
      silicon_furnace: { size: 2, cost: { steel_plate: 30, frame: 10, concrete: 20, cable: 20 }, mw: 12, unlock: 'silicon_processing' },
      wafer_station: { size: 2, cost: { steel_plate: 20, frame: 10, electric_motor: 4, plastic: 10 }, mw: 6, unlock: 'silicon_processing' },
      semiconductor_fab: { size: 2, cost: { steel_plate: 20, frame: 10, plastic: 20, cable: 20 }, mw: 10, unlock: 'semiconductors' },
      pcb_line: { size: 2, cost: { steel_plate: 20, frame: 10, electric_motor: 4, cable: 20 }, mw: 8, unlock: 'circuit_boards' },
      electronics_assembler: { size: 2, cost: { steel_plate: 20, frame: 10, electric_motor: 6, cable: 30, plastic: 10 }, mw: 8, unlock: 'computing' },
      signal_sensor: { size: 1, cost: { sensor: 1, cable: 2, steel_plate: 2 }, mw: 0, unlock: 'programmable_control' },
      signal_controller: { size: 1, cost: { controller: 1, cable: 4, steel_plate: 2 }, mw: 0, unlock: 'programmable_control' },
    })
  })

  it('D-44 Forschung: Voraussetzung, Kosten, Dauer', () => {
    const pick = (id: Tech) => ({ requires: techs[id].requires, cost: techs[id].cost, ticks: techs[id].ticks })
    expect(Object.fromEntries(v05Techs.map((id) => [id, pick(id)]))).toEqual({
      silicon_processing: { requires: ['industrial_chemistry'], cost: { plastic: 40, frame: 20, electric_motor: 10 }, ticks: 600 },
      semiconductors: { requires: ['silicon_processing'], cost: { silicon_wafer: 20, plastic: 20, cable: 30 }, ticks: 750 },
      circuit_boards: { requires: ['semiconductors'], cost: { semiconductor: 30, copper_wire: 40, plastic: 20 }, ticks: 750 },
      computing: { requires: ['circuit_boards'], cost: { pcb: 20, semiconductor: 20, frame: 10 }, ticks: 900 },
      programmable_control: { requires: ['computing'], cost: { processor: 10, pcb: 20, cable: 30 }, ticks: 900 },
    })
  })

  it('Paket B macht die Elektronikkette erforschbar, Programmierbare Steuerung bleibt „in Vorbereitung“', () => {
    expect(v05Techs.filter((t) => implemented.includes(t))).toEqual(['silicon_processing', 'semiconductors', 'circuit_boards', 'computing'])
  })

  it('jede V0.5-Technologie ist aus dem Start erreichbar: Kosten und Gebäude herstellbar, Rezepte laufen', () => {
    const base = new Set<string>([...deposits.filter((d) => d.since <= TERRAIN_VERSION).map((d) => d.item), ...pumps])
    for (const t of v05Techs) {
      const anc = ancestorsOf(t)
      const open = (Object.keys(recipes) as Recipe[]).filter((id) => !recipes[id].unlock || anc.has(recipes[id].unlock!))
      const have = close(open, base)
      const own = (Object.keys(recipes) as Recipe[]).filter((id) => recipes[id].unlock === t)
      const after = close([...open, ...own], base)
      // Sensor and controller for Messstelle and Regler come from programmable_control's own recipes, so buildings use the closure after them.
      const buildings = (Object.keys(catalog) as Kind[]).filter((k) => catalog[k].unlock === t)
      for (const k of Object.keys(techs[t].cost)) expect(have.has(k)).toBe(true)
      for (const k of buildings.flatMap((b) => Object.keys(catalog[b].cost))) expect(after.has(k)).toBe(true)
      for (const id of own) {
        const r = recipes[id]
        for (const k of [...Object.keys(r.input), ...Object.keys(r.fluidIn)]) expect(after.has(k)).toBe(true)
      }
    }
  })

  it('Maschinen und Stufe Siliziumverarbeitung brauchen keine Elektronikwaren', () => {
    for (const good of v05Goods) {
      for (const k of v05Machines) expect(Object.keys(catalog[k].cost)).not.toContain(good)
      expect(Object.keys(techs.silicon_processing.cost)).not.toContain(good)
    }
  })

  it('Materialbilanz 100 Leiterplatten, 30 Computer, 10 Controller über die V0.5-Rezepte', () => {
    const need: Record<string, number> = {}
    const producer = (id: string) => v05Recipes.find((r) => bagOf(recipes[r].output)[id])
    const expand = (id: string, qty: number) => {
      const r = producer(id)
      if (!r || ores.includes(id as Item)) {
        need[id] = (need[id] ?? 0) + qty
        return
      }
      const recipe = recipes[r],
        runs = qty / bagOf(recipe.output)[id]!
      for (const [k, n] of Object.entries(recipe.input)) expand(k, runs * n!)
      for (const [k, ml] of Object.entries(recipe.fluidIn)) expand(k, runs * ml!)
    }
    expand('pcb', 100)
    expand('computer', 30)
    expand('controller', 10)
    expect(need).toEqual({
      quartz: 145,
      coke: 72.5,
      rare_earth_ore: 36.25,
      plastic: 210,
      copper_wire: 420,
      frame: 30,
      cable: 20,
      acid: 725000,
    })
  })

  it('jede V0.5-Ware hat einen Hersteller und einen Verbraucher', () => {
    const recipesMaking = (item: string) => v05Recipes.filter((r) => bagOf(recipes[r].output)[item])
    const deposited = (item: string) => deposits.some((d) => d.item === item && d.since <= TERRAIN_VERSION)
    for (const item of v05Items) {
      const producers = recipesMaking(item).length + (deposited(item) ? 1 : 0)
      expect(producers).toBeGreaterThan(0)
      if (!ores.includes(item)) expect(recipesMaking(item)).toHaveLength(1)
      const consumed =
        (Object.values(recipes) as { input: object; fluidIn: object }[]).some((r) => bagOf(r.input)[item]) ||
        (Object.values(catalog) as { cost: object }[]).some((b) => bagOf(b.cost)[item]) ||
        (Object.values(techs) as { cost: object }[]).some((t) => bagOf(t.cost)[item]) ||
        orderSet.includes(item)
      expect(consumed).toBe(true)
    }
  })

  it('Anschlüsse der neuen Gebäude liegen im Footprint, Maschinen haben Eingänge und einen Ausgang', () => {
    for (const kind of v05Kinds) {
      const size = catalog[kind].size
      for (const p of [...(portTable[kind] ?? []), ...fluidPortsOf(kind)]) {
        expect(p.u).toBeGreaterThanOrEqual(0)
        expect(p.u).toBeLessThan(size)
        expect(p.v).toBeGreaterThanOrEqual(0)
        expect(p.v).toBeLessThan(size)
      }
    }
    for (const kind of v05Machines) {
      const goods = portTable[kind] ?? []
      expect(goods.filter((p) => p.io === 'in').length).toBeGreaterThanOrEqual(1)
      expect(goods.filter((p) => p.io === 'out')).toHaveLength(1)
    }
    expect(fluidPortsOf('semiconductor_fab').filter((p) => p.io === 'in')).toHaveLength(1)
  })

  it('Vorkommen: Quarz und Seltenerderz liegen bebaubar, ohne Überlagerung und ab Version 4', () => {
    const occupied = new Map<string, number>()
    for (const d of [...deposits, ...fluidDeposits]) for (const [x, z] of d.cells) occupied.set(x + ',' + z, (occupied.get(x + ',' + z) ?? 0) + 1)
    for (const d of deposits.filter((d) => ores.includes(d.item)))
      for (const [x, z] of d.cells) {
        expect(buildable(x, z)).toBe(true)
        expect(ore(x, z, 3)).toBeNull()
        expect(ore(x, z, 4)).toBe(d.item)
        expect(fluidAt(x, z)).toBeNull()
        expect(occupied.get(x + ',' + z)).toBe(1)
      }
  })
})
