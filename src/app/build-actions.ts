import { add, catalog, describe, limits, listing, names, shortfall, total, type Bag, type Kind } from '../data/catalog'
import { fluidNames, litres, type Fluid, type FluidBag } from '../data/fluids'
import { groupPlacements, groupResults, outsideLinks, placeBlueprint, type Blueprint } from '../simulation/blueprints'
import { demolishAll, pasteOnNew, recordBuild, undoBuild, type BuildRecord, type Removal, type Settings } from '../simulation/buildTools'
import type { SessionWorld } from '../simulation/objectives'
import { errors, type Aim, type Building, type Placement, type Result } from '../simulation/world'

// D-88: building and demolition behind the mouse. Each action changes the world and returns what the player hears and
// reads; aim, selection and drags stay in game.ts.
export type Outcome = { text: string; sound?: 'build' | 'remove'; undo?: BuildRecord | null }
export type Clip = { kind: Kind; settings: Settings }

export function fluidText(bag: FluidBag, spilled = false) {
  return (Object.keys(bag) as Fluid[])
    .map((f) => (spilled && f === 'water' ? 'Wasser versickert' : fluidNames[f] + ' ' + litres(bag[f]!)))
    .join(' · ')
}
const spillText = (bag: FluidBag) => (Object.keys(bag).length ? ' · Läuft aus: ' + fluidText(bag, true) : '')
export function buildingName(world: SessionWorld, k: Kind) {
  return world.foundations && k === 'generator' ? 'Biomassegenerator' : catalog[k].label
}
// D-81 A: limit messages also name the free room for the selected kind.
export function why(world: SessionWorld, r: Result, selected: Kind | null = null) {
  const room = selected ? ` · noch ${world.free(selected)} frei` : ''
  if (r === 'full') return errors.full.replace(String(limits.buildings), String(world.bounds.buildings)) + ` · ${world.buildings.size} von ${world.bounds.buildings} belegt` + room
  if (r === 'saveSize')
    return errors.saveSize.replace(String(limits.saveBytes / 1048576), String(world.bounds.saveBytes / 1048576)) + ` · ${(world.saveBytes() / 1048576).toFixed(1)} von ${world.saveRoom / 1048576} MiB für Bauwerke belegt` + room
  if (r === 'lineLimit') return errors.lineLimit.replace(String(limits.lines), String(world.bounds.lines))
  return errors[r]
}
// D-78 D: with build sites the shortage counts the stores in range as well (industrial profile, D-77).
export function costHint(world: SessionWorld, cost: Bag, sites?: Placement[]) {
  const short = shortfall(sites ? world.supply(sites) : world.inventory, cost)
  const where = sites && world.profile === 'industrial' ? ' in Inventar und Lagern: ' : ' im Inventar: '
  return total(short) ? errors.cost + where + listing(short) : errors.cost
}

// One click on a cell. 0.9.6-D: a copied kind takes its settings; if the recipe is not researched, it is built without them.
export function buildOne(world: SessionWorld, p: Placement, aim: Aim & { floor: boolean }, clip: Clip | null): Outcome {
  const first = world.nextId,
    r = aim.floor ? world.place(p, aim) : 'occupied'
  // V0.10 C02: der Kostenhinweis rechnet den Fundamentbedarf am Standort mit (Bestand und Testwelt: 0).
  if (r !== 'ok') return { text: r === 'cost' ? costHint(world, world.buildCost(p.kind, p), [p]) : why(world, r, p.kind) }
  const pasted =
    clip?.kind !== p.kind
      ? ''
      : pasteOnNew(world, world.buildings.get(first)!, clip.settings)
        ? ' · Einstellungen übernommen'
        : ' · Rezept noch nicht erforscht: ohne Einstellungen gebaut'
  return { text: 'Gebaut · ' + catalog[p.kind].label + pasted, sound: 'build', undo: recordBuild(world, first) }
}

// "6 × Förderband", or "5 × Förderband, 1 × Kurvenband" for a route around a corner (D-78 D).
function kindCounts(cells: Placement[]) {
  const n = new Map<Kind, number>()
  for (const c of cells) n.set(c.kind, (n.get(c.kind) ?? 0) + 1)
  return [...n].map(([k, count]) => count + ' × ' + catalog[k].label).join(', ')
}
function lineTotal(world: SessionWorld, cells: Placement[]) {
  const sum: Bag = {}
  for (const c of cells) add(sum, world.buildCost(c.kind, c))
  return sum
}
// 0.9.6-C: the whole line or nothing.
export function buildLine(world: SessionWorld, cells: Placement[], player: { px: number; pz: number }, selected: Kind): Outcome {
  const cost = lineTotal(world, cells),
    first = world.nextId,
    r = world.placeLine(cells, player)
  if (r.result === 'ok')
    return { text: 'Linie gebaut · ' + kindCounts(cells) + ' · ' + describe(cost), sound: 'build', undo: recordBuild(world, first) }
  return { text: r.result === 'cost' ? costHint(world, cost, cells) : 'Feld ' + (r.index + 1) + ': ' + why(world, r.result, selected) }
}
export function lineHint(world: SessionWorld, cells: Placement[], results: Result[], selected: Kind) {
  if (!cells.length) return 'Linie · Boden anvisieren · Rechtsklick oder Esc bricht ab'
  const cost = lineTotal(world, cells),
    bad = results.findIndex((r) => r !== 'ok')
  return (
    'Linie ' + cells.length + ' Felder · ' + describe(cost) + ' · ' +
    (bad < 0 ? 'Loslassen baut' : 'Feld ' + (bad + 1) + ': ' + (results[bad] === 'cost' ? costHint(world, cost, cells) : why(world, results[bad], selected))) +
    (selected === 'belt' || selected === 'belt_mk2' ? ' · Umschalt hält: um die Ecke' : '') +
    ' · Rechtsklick oder Esc bricht ab'
  )
}

// 0.9.6-D: the copied settings in the hint, e.g. "Einstellungen: Schmelzer · Eisenbarren".
export function clipText(world: SessionWorld, c: Clip) {
  const s = c.settings,
    parts = [buildingName(world, c.kind)]
  if (s.recipe) parts.push(world.recipes[s.recipe].label)
  if (s.item) parts.push(names[s.item])
  if (s.filter) parts.push(fluidNames[s.filter])
  return 'Einstellungen: ' + parts.join(' · ') + (parts.length === 1 ? ' · ohne Einstellungen' : '')
}

// One building under the aim: a plain click, as before 0.9.6-D.
export function demolishOne(world: SessionWorld, id: number, range: number): Outcome {
  const quote = world.demolitionQuote(id, range),
    r = quote.result === 'ok' ? world.demolish(id, range) : quote.result
  if (r !== 'ok' || quote.result !== 'ok') return { text: why(world, r) }
  return { text: 'Abgebaut · Zurück im Inventar: ' + describe(quote.refund) + spillText(quote.spilled), sound: 'remove', undo: null }
}
export function demolishMany(world: SessionWorld, ids: number[], range: number): Outcome {
  if (!ids.length) return { text: 'Kein Gebäude im Rahmen' }
  const r = demolishAll(world, ids, range)
  if (!r.ok) return { text: r.reason }
  return { text: 'Abgebaut · ' + ids.length + ' Gebäude · Zurück im Inventar: ' + describe(r.refund) + spillText(r.spilled), sound: 'remove', undo: null }
}
// 0.9.6-D: the hint of an area drag.
export function areaHint(count: number, removal: Removal) {
  if (!count) return 'Abriss · Kein Gebäude im Rahmen · Rechtsklick oder Esc bricht ab'
  return (
    'Abriss · ' + count + ' Gebäude · ' +
    (removal.ok
      ? 'Rückgabe: ' + describe(removal.refund) + spillText(removal.spilled) + ' · Loslassen entfernt sie alle'
      : removal.reason + ' · Loslassen bricht ab') +
    ' · Rechtsklick oder Esc bricht ab'
  )
}
// 0.9.6-D: Ctrl+Z takes back the last build action, if nothing has happened to it since.
export function undoLast(world: SessionWorld, record: BuildRecord | null): Outcome {
  if (!record) return { text: 'Nichts zum Rückgängigmachen' }
  const r = undoBuild(world, record)
  if (!r.ok) return { text: r.reason }
  return { text: 'Rückgängig · ' + record.ids.length + ' Gebäude entfernt · Zurück im Inventar: ' + describe(r.refund), sound: 'remove', undo: null }
}

export function groupCost(world: SessionWorld, b: Blueprint) {
  const cost: Bag = {}
  for (const e of b.buildings) add(cost, world.buildCost(e.kind))
  return cost
}
function connectWarning(n: number) {
  return 'Verbindet sich mit ' + (n === 1 ? 'einem vorhandenen Gebäude' : n + ' vorhandenen Gebäuden') + ' · erneut klicken zum Bauen'
}
export function groupHintText(world: SessionWorld, name: string, ps: Placement[], res: Result[], cost: Bag) {
  const bad = res.findIndex((r) => r !== 'ok')
  if (bad >= 0) return (res[bad] === 'cost' ? costHint(world, cost, ps) : why(world, res[bad])) + ' · ' + buildingName(world, ps[bad].kind) + ' · R drehen · Rechtsklick beendet'
  const links = outsideLinks(world, ps).length
  if (links) return connectWarning(links) + ' · R drehen · Rechtsklick beendet'
  return name + ' · ' + describe(cost) + ' · R drehen · Klick baut · Rechtsklick beendet'
}
// The first click on a group that joins existing buildings only warns; a second click on the same cell builds.
export function buildGroup(world: SessionWorld, group: Blueprint, aim: Aim, confirmed: boolean): Outcome & { joins?: Building[] } {
  const ps = groupPlacements(group, aim),
    res = groupResults(world, ps, aim, aim),
    bad = res.findIndex((r) => r !== 'ok'),
    cost = groupCost(world, group)
  if (bad >= 0) return { text: res[bad] === 'cost' ? costHint(world, cost, ps) : why(world, res[bad]) + ' · ' + buildingName(world, ps[bad].kind) }
  const joins = outsideLinks(world, ps)
  if (joins.length && !confirmed) return { text: connectWarning(joins.length), joins }
  const r = placeBlueprint(world, group, aim, aim)
  if (r.result !== 'ok') return { text: why(world, r.result) }
  return {
    text:
      'Baugruppe gebaut · ' + group.name + ' · ' + ps.length + ' Gebäude · ' + describe(cost) +
      (r.bare ? ' · ' + r.bare + ' ohne Einstellungen: Rezept noch nicht erforscht' : ''),
    sound: 'build',
    undo: recordBuild(world, r.first),
  }
}
