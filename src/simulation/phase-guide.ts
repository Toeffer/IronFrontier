import { deposits as legacyDeposits, TERRAIN_VERSION } from '../core/terrain'
import { depositCells, deposits as worldDeposits, stationCell } from '../core/terrain-access'
import { catalog, items, listing, names, shortfall, type Item, type Kind, type Tech } from '../data/catalog'
import { phases, type PhaseId } from '../data/phases'
import { techs } from '../data/tech'
import type { GuideStep } from './guide'
import { settlementGoal } from './settlement'
import { planetaryGoalMinutes } from './planetary-goal'
// cycle with objectives.ts: these constants are only read at call time
import { motorTarget, motorWindow, motorWindows, type SessionWorld } from './objectives'

type Phase = (typeof phases)[number]
type Entry = { step: GuideStep; done: boolean; tech?: Tech }
type Plan = (w: SessionWorld, phase: Phase) => Entry[]

function step(title: string, instruction: string, target?: GuideStep['target']): GuideStep {
  return { title, instruction, target, stage: 'phase' }
}

function firstOf(w: SessionWorld, kind: Kind) {
  const b = w.sorted().find((b) => b.kind === kind)
  return b && { x: b.x, z: b.z, label: catalog[kind].label }
}

function research(w: SessionWorld, tech: Tech): Entry {
  const label = techs[tech].label
  const target = firstOf(w, 'research_lab')
  const running = w.research
  if (running?.tech === tech)
    return {
      tech,
      done: false,
      step: step(
        'Forschung läuft: ' + label,
        'Noch ' + Math.ceil(running.remaining / 10) + ' s. Die Forschungsstation braucht Strom.',
        target,
      ),
    }
  const shortage = w.researchShortage(tech)
  const missing = listing(shortage)
  return {
    tech,
    done: w.researched.includes(tech),
    step: step(
      label + ' erforschen',
      'Öffne die Forschungsstation mit E und starte „' + label + '“.' +
        (missing ? ' Es fehlen: ' + missing : ''),
      target,
    ),
  }
}

function produce(w: SessionWorld, item: Item, title: string, instruction: string, kind?: Kind): Entry {
  return {
    done: (w.produced[item] ?? 0) > 0,
    step: step(title, instruction, kind && firstOf(w, kind)),
  }
}

function mine(w: SessionWorld, item: Item, title: string, instruction: string): Entry {
  // V0.10 H00: Ziel je Welt und Kenntnisstand — der Bestand behält seine festen Vorkommen; neue Welten nennen nur eine
  // bekannte, nicht erschöpfte Lagerstätte der Ware und sonst kein Ziel (nie eine leere oder unbekannte).
  let cell: { x: number; z: number } | undefined
  if (w.spec.generator === 'terrain') {
    const hit = legacyDeposits
      .filter((d) => d.item === item && d.since <= TERRAIN_VERSION)
      .flatMap((d) => d.cells)
      .find(([x, z]) => !w.at(x, z))
    cell = hit && { x: hit[0], z: hit[1] }
  } else {
    const d = worldDeposits(w.spec).find(
      (d) => d.item === item && w.exploration.depositState(d.id) !== 'unknown' && (w.stock.yieldable(d.id) ?? 0) > 0,
    )
    cell = d && depositCells(d).find((c) => !w.at(c.x, c.z))
  }
  const target = cell && { x: cell.x, z: cell.z, label: names[item] + 'feld' }
  return {
    done: (w.produced[item] ?? 0) > 0,
    step: step(title, instruction, target),
  }
}

// 0.7.2 (D-57, N2): a coal generator in a pole's area is wired without a line.
function coalInPoleArea(w: SessionWorld) {
  w.power()
  return [...w.areaPole.keys()].some((id) => w.buildings.get(id)?.kind === 'coal_generator')
}
function build(w: SessionWorld, kind: Kind, title: string, instruction: string, extra = true): Entry {
  const done = extra && w.sorted().some((b) => b.kind === kind)
  const short = listing(shortfall(w.inventory, w.buildCost(kind)))
  return {
    done,
    step: step(title, instruction + (!done && short ? ' Es fehlen im Inventar: ' + short + '.' : '')),
  }
}

function deliver(w: SessionWorld, phase: Phase): Entry {
  const keys = items.filter((k) => phase.goal[k])
  const locked = phase.research && !w.researched.includes(phase.research)
  const status = keys.map((k) => names[k] + ' ' + (w.phaseDelivered[k] ?? 0) + '/' + phase.goal[k])
  // V0.10 H02: Bestand und neue Welten haben eine Station; nur die Testwelt nennt kein Ziel.
  const site = stationCell(w.spec)
  return {
    done: keys.every((k) => (w.phaseDelivered[k] ?? 0) === phase.goal[k]),
    step: step(
      'An der Station liefern',
      (locked ? 'Liefern erst nach Forschung ' + techs[phase.research!].label + '. ' : '') +
        status.join(' · ') + '. Geliefert wird aus deinen Lagern.',
      site ? { ...site, label: 'Versorgungsstation' } : undefined,
    ),
  }
}

const plans: Record<PhaseId, Plan> = {
  mechanization: (w, phase) => [
    build(w, 'research_lab', 'Forschungsstation bauen', w.foundations ? 'Baue die Forschungsstation mit B und verkable sie mit einem Strommast.' : 'Die Lieferung hat die Forschungsstation freigeschaltet. Baue sie mit B in Reichweite eines Generators; ohne Strom pausiert die Forschung.'),
    research(w, 'surveying'),
    research(w, 'civil_works'),
    research(w, 'coal_processing'),
    mine(w, 'limestone', 'Kalkstein fördern', 'Setze einen Miner auf ein Kalksteinfeld. Der Scanner zeigt Richtung und Entfernung.'),
    produce(w, 'concrete', 'Beton mischen', 'Baue einen Konstruktor, wähle das Rezept „Beton mischen“ und lagere den Beton ein.', 'constructor'),
    mine(w, 'coal', 'Kohle fördern', 'Setze einen Miner auf ein Kohlefeld. Der Scanner zeigt Richtung und Entfernung.'),
    produce(w, 'coke', 'Koks brennen', 'Baue einen Koksofen mit B, führe ihm Kohle zu und lagere den Koks ein.', 'coke_oven'),
    deliver(w, phase),
  ],
  industrialization: (w, phase) => [
    research(w, 'steelmaking'),
    produce(w, 'steel_ingot', 'Stahl kochen', 'Stahlwerk (2×2): Eisenbarren und Koks hinten in die Eingänge, vorne kommen Stahl und Schlacke heraus. Schlacke in ein Lager leiten, sonst stoppt das Werk.', 'steelworks'),
    research(w, 'advanced_fabrication'),
    produce(w, 'steel_beam', 'Stahlträger formen', 'Konstruktor mit Rezept „Stahlträger formen“ betreiben und ins Lager liefern lassen.', 'constructor'),
    produce(w, 'screw', 'Schrauben drehen', 'Konstruktor mit Rezept „Schrauben drehen“ betreiben.', 'constructor'),
    research(w, 'logistics_1'),
    research(w, 'assembly'),
    produce(w, 'frame', 'Rahmen montieren', 'Montageanlage (2×2) mit Stahlträgern und Schrauben versorgen.', 'assembler'),
    deliver(w, phase),
  ],
  electromechanics: (w, phase) => [
    research(w, 'power_grid'),
    build(w, 'coal_generator', 'Kohlegenerator anschließen', w.foundations ? 'Verbinde den Kohlegenerator über eine Stromleitung mit dem Mast und fülle Kohle nach.' : 'Kohlegenerator mit Kohle versorgen. Einen Strommast so setzen, dass Generator und Verbraucher in seiner Fläche von 5 × 5 Feldern (20 m) liegen. Was außerhalb liegt, im Baumenü (B) mit „Stromleitung“ verbinden.', w.foundations ? w.lines.some((pair) => pair.some((id) => w.buildings.get(id)?.kind === 'coal_generator')) : w.lines.length > 0 || coalInPoleArea(w)),
    research(w, 'industrial_electrics'),
    research(w, 'logistics_2'),
    research(w, 'process_recovery'),
    produce(w, 'electric_motor', 'Ersten Motor montieren', 'Kabel, Spulen, Rotor und Stator fertigen, dann in der Montageanlage (2×2) „Motor montieren“ wählen. Der Planer in der Statistik (P) rechnet den Bedarf.', 'assembler'),
    research(w, 'industrial_mastery'),
    {
      done: w.motorTest.streak >= motorWindows,
      step: step(
        'Stabilitätstest bestehen',
        motorWindows + ' × ' + motorWindow / 600 + '-Minuten-Fenster in Folge mit je mindestens ' + motorTarget + ' Motoren. Die Statistik (P) zeigt die Ist-Rate.',
      ),
    },
    deliver(w, phase),
  ],
}

// Befund 8 (D-100, Z6): after the last phase the station names the first open order; free play only when none is left.
export function afterPhases(w: SessionWorld) {
  const east = w.settlements.find((s) => s.region === 'east')
  const open = !w.chemistryComplete ? 'Chemieauftrag' : !w.electronicsComplete ? 'Elektronikauftrag' : !w.energyComplete ? 'Energieauftrag'
    : east?.goal?.minutes !== settlementGoal.minutes ? 'Siedlungsauftrag'
    : w.planetaryGoal?.minutes !== planetaryGoalMinutes ? 'Planetarer Auftrag' : null
  return open ? open + ' offen' : 'Freies Spiel'
}
// The open order stands as its own panel above the heading, so the heading does not repeat it.
export function phasesDoneTitle(w: SessionWorld) {
  const next = afterPhases(w)
  return 'Alle Phasen abgeschlossen' + (next === 'Freies Spiel' ? ' · ' + next : '')
}

// Steps of the current phase, derived from saved state only. Empty once every phase is complete.
export function phaseSteps(w: SessionWorld): { step: GuideStep; done: boolean; tech?: Tech }[] {
  const phase = w.phase
  return phase ? plans[phase.id](w, phase) : []
}

export function phaseStep(w: SessionWorld): GuideStep | null {
  return phaseSteps(w).find((entry) => !entry.done)?.step ?? null
}
