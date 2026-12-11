import { describe, expect, it } from 'vitest'
import { catalog, kinds, recipes, type Kind, type Recipe, type Tech } from '../../src/data/catalog'
import { fluids, fluidPorts, fluidPortsOf, litres, type Fluid } from '../../src/data/fluids'
import { implemented, techs } from '../../src/data/tech'

const chemistry = ['refinery', 'polymer_plant', 'chemical_plant'] as const

describe('V0.4-Datenkatalog, Paket A', () => {
  it('jede Rezeptmaschine ist ein Katalogobjekt', () => {
    for (const r of Object.values(recipes)) expect(kinds).toContain(r.machine)
  })

  it('Fluide sind bekannt und Mengen positive ganze mL', () => {
    for (const r of Object.values(recipes))
      for (const bag of [r.fluidIn, r.fluidOut])
        for (const [fluid, ml] of Object.entries(bag)) {
          expect(fluids).toContain(fluid as Fluid)
          expect(Number.isInteger(ml) && ml > 0).toBe(true)
        }
  })

  it('jede Freischaltung ist eine bekannte Technologie', () => {
    const known = Object.keys(techs)
    for (const b of Object.values(catalog)) if (b.unlock) expect(known).toContain(b.unlock)
    for (const r of Object.values(recipes)) if (r.unlock) expect(known).toContain(r.unlock)
  })

  it('Technologiegraph verweist nur auf Vorhandenes und ist kreisfrei', () => {
    const ids = Object.keys(techs) as Tech[]
    for (const id of ids) for (const r of techs[id].requires) expect(ids).toContain(r)
    const done = new Set<Tech>()
    let progress = true
    while (progress) {
      progress = false
      for (const id of ids)
        if (!done.has(id) && techs[id].requires.every((r) => done.has(r))) {
          done.add(id)
          progress = true
        }
    }
    expect(done.size).toBe(ids.length)
  })

  it('Fluidtechnik und Ölförderung sind implementiert, die übrigen drei nicht', () => {
    expect(implemented).toContain('fluid_handling')
    expect(implemented).toContain('oil_extraction')
    for (const id of ['refining', 'polymers', 'industrial_chemistry'] as const) expect(implemented).not.toContain(id)
  })

  it('Kunststoff kostet nur Gebäude aus Polymere oder Industriechemie', () => {
    for (const b of Object.values(catalog))
      if (b.cost.plastic) expect(['polymers', 'industrial_chemistry']).toContain(b.unlock)
  })

  it('jeder Fluidanschluss liegt im Footprint', () => {
    for (const [kind, ports] of Object.entries(fluidPorts)) {
      const size = catalog[kind as Kind].size
      for (const p of ports!) {
        expect(p.u).toBeGreaterThanOrEqual(0)
        expect(p.u).toBeLessThan(size)
        expect(p.v).toBeGreaterThanOrEqual(0)
        expect(p.v).toBeLessThan(size)
      }
    }
  })

  it('Chemieanlagen haben genug Fluidanschlüsse für ihre Rezepte', () => {
    for (const kind of chemistry) {
      const ports = fluidPortsOf(kind),
        rs = Object.values(recipes).filter((r) => r.machine === kind)
      expect(ports.filter((p) => p.io === 'in').length).toBeGreaterThanOrEqual(
        Math.max(...rs.map((r) => Object.keys(r.fluidIn).length)),
      )
      expect(ports.filter((p) => p.io === 'out').length).toBeGreaterThanOrEqual(
        Math.max(...rs.map((r) => Object.keys(r.fluidOut).length)),
      )
    }
  })

  it('Rohrbogen links spiegelt Seite 1 auf 3, ohne Fluidtabelle keine Anschlüsse', () => {
    expect(fluidPortsOf('pipe_curve').map((p) => p.side)).toEqual([2, 1])
    expect(fluidPortsOf('pipe_curve', true).map((p) => p.side)).toEqual([2, 3])
    expect(fluidPortsOf('constructor')).toEqual([])
  })

  it('D-37 Rezepte: Anlage, Zutaten, Produkte, Fluide, Dauer, Forschung', () => {
    const pick = (id: Recipe) => {
      const r = recipes[id]
      return { machine: r.machine, input: r.input, output: r.output, fluidIn: r.fluidIn, fluidOut: r.fluidOut, ticks: r.ticks, unlock: r.unlock }
    }
    expect({
      refine_crude: pick('refine_crude'),
      make_fuel: pick('make_fuel'),
      recover_residue: pick('recover_residue'),
      make_plastic: pick('make_plastic'),
      make_acid: pick('make_acid'),
      make_rubber: pick('make_rubber'),
    }).toEqual({
      refine_crude: { machine: 'refinery', input: {}, output: {}, fluidIn: { crude_oil: 30000 }, fluidOut: { light_oil: 20000, heavy_oil: 10000 }, ticks: 300, unlock: 'refining' },
      make_fuel: { machine: 'refinery', input: {}, output: {}, fluidIn: { heavy_oil: 20000 }, fluidOut: { fuel: 20000 }, ticks: 200, unlock: 'refining' },
      recover_residue: { machine: 'refinery', input: {}, output: {}, fluidIn: { residue: 20000 }, fluidOut: { heavy_oil: 10000 }, ticks: 200, unlock: 'polymers' },
      make_plastic: { machine: 'polymer_plant', input: {}, output: { plastic: 10 }, fluidIn: { light_oil: 20000 }, fluidOut: { residue: 5000 }, ticks: 300, unlock: 'polymers' },
      make_acid: { machine: 'chemical_plant', input: { sulfur: 2 }, output: {}, fluidIn: { water: 20000 }, fluidOut: { acid: 20000 }, ticks: 200, unlock: 'industrial_chemistry' },
      make_rubber: { machine: 'chemical_plant', input: { salt: 1 }, output: { rubber: 2 }, fluidIn: { light_oil: 10000, acid: 5000 }, fluidOut: {}, ticks: 300, unlock: 'industrial_chemistry' },
    })
  })

  it('D-37 Gebäude: Größe, Baukosten, Strom, Forschung', () => {
    const pick = (id: Kind) => {
      const b = catalog[id]
      return { size: b.size, cost: b.cost, mw: b.mw, unlock: b.unlock }
    }
    expect({
      pipe: pick('pipe'),
      pipe_curve: pick('pipe_curve'),
      pipe_tee: pick('pipe_tee'),
      valve: pick('valve'),
      tank: pick('tank'),
      water_pump: pick('water_pump'),
      oil_pump: pick('oil_pump'),
      refinery: pick('refinery'),
      polymer_plant: pick('polymer_plant'),
      chemical_plant: pick('chemical_plant'),
    }).toEqual({
      pipe: { size: 1, cost: { steel_plate: 1 }, mw: 0, unlock: 'fluid_handling' },
      pipe_curve: { size: 1, cost: { steel_plate: 1 }, mw: 0, unlock: 'fluid_handling' },
      pipe_tee: { size: 1, cost: { steel_plate: 2 }, mw: 0, unlock: 'fluid_handling' },
      valve: { size: 1, cost: { steel_plate: 2, gear: 2 }, mw: 0, unlock: 'fluid_handling' },
      tank: { size: 1, cost: { steel_plate: 20, steel_beam: 4 }, mw: 0, unlock: 'fluid_handling' },
      water_pump: { size: 1, cost: { steel_beam: 6, electric_motor: 1, cable: 4 }, mw: 4, unlock: 'fluid_handling' },
      oil_pump: { size: 1, cost: { steel_beam: 10, frame: 4, electric_motor: 2, cable: 6 }, mw: 8, unlock: 'oil_extraction' },
      refinery: { size: 3, cost: { steel_beam: 40, frame: 20, electric_motor: 6, cable: 20, concrete: 20 }, mw: 20, unlock: 'refining' },
      polymer_plant: { size: 3, cost: { steel_beam: 30, frame: 15, electric_motor: 8, cable: 20 }, mw: 15, unlock: 'polymers' },
      chemical_plant: { size: 3, cost: { steel_beam: 30, frame: 20, electric_motor: 6, cable: 30, concrete: 10 }, mw: 15, unlock: 'industrial_chemistry' },
    })
  })

  it('D-37 Forschung: Voraussetzung, Kosten, Dauer', () => {
    const pick = (id: Tech) => ({ requires: techs[id].requires, cost: techs[id].cost, ticks: techs[id].ticks })
    expect({
      fluid_handling: pick('fluid_handling'),
      oil_extraction: pick('oil_extraction'),
      refining: pick('refining'),
      polymers: pick('polymers'),
      industrial_chemistry: pick('industrial_chemistry'),
    }).toEqual({
      fluid_handling: { requires: ['industrial_mastery'], cost: { steel_plate: 30, gear: 20, cable: 20 }, ticks: 450 },
      oil_extraction: { requires: ['fluid_handling'], cost: { steel_beam: 20, frame: 10, electric_motor: 10 }, ticks: 600 },
      refining: { requires: ['oil_extraction'], cost: { frame: 20, electric_motor: 10, cable: 30 }, ticks: 600 },
      polymers: { requires: ['refining'], cost: { steel_plate: 30, frame: 10, electric_motor: 10 }, ticks: 600 },
      industrial_chemistry: { requires: ['polymers'], cost: { plastic: 30, electric_motor: 10, cable: 30 }, ticks: 750 },
    })
  })

  it('Litreranzeige in Deutsch', () => {
    expect(litres(20000)).toBe('20 L')
    expect(litres(200)).toBe('0,2 L')
    expect(litres(1_000_000)).toBe('1.000 L')
  })
})
