import { flatIndex } from '../core/world-spec'
import { add, catalog, limits, total, type Bag, type Item, type Recipe } from '../data/catalog'
import { addFluid, type Fluid, type FluidBag } from '../data/fluids'
import { isDepot } from '../data/vehicles'
import type { SessionWorld } from './objectives'
import { errors, type Building, type Outlet, type Rule } from './world'

// 0.9.6-D: what Q copies. Only what the inspector sets; never inventory, buffers, jobs, energy, routes or ids.
export type Settings = {
  recipe?: Recipe
  outlet?: Outlet
  item?: Item | null
  reserve?: number
  open?: boolean
  filter?: Fluid | null
  drain?: boolean
  rule?: Rule
}
export function copySettings(b: Building): Settings {
  const s: Settings = {}
  if (b.recipe) s.recipe = b.recipe
  if (b.kind === 'storage' || isDepot(b.kind)) s.outlet = b.outlet ?? null
  if (isDepot(b.kind)) Object.assign(s, { item: b.item ?? null, reserve: b.reserve ?? 0 })
  if (b.kind === 'signal_sensor') s.item = b.item ?? null
  if (b.kind === 'valve') Object.assign(s, { open: b.open ?? true, filter: b.filter ?? null })
  if (b.kind === 'tank' || b.kind === 'fuel_storage') s.drain = b.drain ?? false
  // The sensor is a building id, so the rule is copied without its link.
  if (b.kind === 'signal_controller') s.rule = { ...b.rule!, sensor: null }
  return s
}
// Every setting except the recipe, which goes through the recipe change path. Setters that refuse (for example a
// missing research) are skipped; the copy never forces anything.
export function applySettings(w: SessionWorld, b: Building, s: Settings) {
  if (s.outlet !== undefined) w.setOutlet(b, s.outlet)
  if (isDepot(b.kind) && (s.item !== undefined || s.reserve !== undefined)) w.setDepot(b, { item: s.item, reserve: s.reserve })
  if (b.kind === 'signal_sensor' && s.item !== undefined) w.setSensorItem(b, s.item)
  if (s.open !== undefined) w.setValve(b, s.open)
  if (s.filter !== undefined) w.setFilter(b, s.filter)
  if (s.drain !== undefined) w.setDrain(b, s.drain)
  if (s.rule) w.setRule(b, s.rule)
}
// A new building takes the settings only if its recipe is usable; otherwise it is built without any settings.
export function pasteOnNew(w: SessionWorld, b: Building, s: Settings): boolean {
  if (s.recipe !== undefined) {
    if (!w.canUseRecipe(s.recipe)) return false
    w.setRecipe(b, s.recipe)
  }
  applySettings(w, b, s)
  return true
}

export type Removal = { ok: true; refund: Bag; spilled: FluidBag } | { ok: false; reason: string }
// 0.9.6-D: the buildings on the rectangle from start to end, on both storeys (D-87); at most 16 × 16 cells.
// groundOnly: decks and storey 1 are hidden in the overview, so the drag must not take them.
export function areaIds(w: SessionWorld, start: { x: number; z: number }, end: { x: number; z: number }, groundOnly = false): number[] {
  const reach = (v: number, from: number) => Math.min(from + 15, Math.max(from - 15, v)),
    x1 = reach(end.x, start.x),
    z1 = reach(end.z, start.z),
    ids = new Set<number>()
  for (let x = Math.min(start.x, x1); x <= Math.max(start.x, x1); x++)
    for (let z = Math.min(start.z, z1); z <= Math.max(start.z, z1); z++)
      for (const b of [w.at(x, z), ...(groundOnly ? [] : [w.at(x, z, 1), w.floors.get(flatIndex(w.spec, 0, x, z) ?? -1)])])
        if (b) ids.add(b.id)
  return [...ids].sort((a, b) => a - b)
}
// Decks go last: what stands on them must be gone first.
function removalOrder(w: SessionWorld, ids: number[]) {
  const deck = (id: number) => Number(w.buildings.get(id)?.kind === 'deck')
  return [...ids].sort((a, b) => deck(a) - deck(b) || a - b)
}
// 0.9.6-D: every quote is taken before anything changes. The first refused building names the problem. The room is
// booked in the order and the way demolish() fills it (D-77), so demolishAll cannot stop halfway. A line between two
// removed buildings refunds its wire once, not twice.
export function quoteAll(w: SessionWorld, ids: number[], range: number): Removal {
  const leaving = new Set(ids),
    gone = new Set<number>(),
    rooms = new Map<number, number>(),
    refund: Bag = {},
    spilled: FluidBag = {}
  let room = limits.player - total(w.inventory)
  for (const id of removalOrder(w, ids)) {
    const q = w.demolitionQuote(id, range, leaving)
    // 'space' judges the building alone; the booking below knows what the others already took.
    if (q.result !== 'ok' && q.result !== 'space') return { ok: false, reason: errors[q.result] }
    const goods = { ...q.refund }
    for (const [a, b] of w.lines)
      if ((a === id && gone.has(b)) || (b === id && gone.has(a))) add(goods, { copper_wire: w.wireCost(a, b) }, -1)
    let left = total(goods)
    const own = Math.min(left, Math.max(0, room))
    room -= own
    left -= own
    for (const s of q.stores) {
      const free = rooms.get(s.id) ?? Math.max(0, w.storeCapacity(s) - total(s.input)),
        n = Math.min(left, free)
      rooms.set(s.id, free - n)
      left -= n
    }
    if (left) return { ok: false, reason: errors.space }
    gone.add(id)
    add(refund, goods)
    addFluid(spilled, q.spilled)
  }
  return { ok: true, refund, spilled }
}
// All or nothing: nothing is removed unless every building passes quoteAll.
export function demolishAll(w: SessionWorld, ids: number[], range: number): Removal {
  const quote = quoteAll(w, ids, range)
  if (!quote.ok) return quote
  const leaving = new Set(ids)
  for (const id of removalOrder(w, ids)) w.demolish(id, range, leaving)
  return quote
}

// 0.9.6-D: the last build action (a cell, a line or a pasted building). Lives in memory only.
export type BuildRecord = { first: number; ids: number[]; tick: number; saved: string[] }
export const undoTicks = 600
// Call after the build and any pasted settings, so the saved state includes them.
export function recordBuild(w: SessionWorld, first: number): BuildRecord {
  const ids = Array.from({ length: w.nextId - first }, (_, i) => first + i)
  return { first, ids, tick: w.tick, saved: ids.map((id) => JSON.stringify(w.buildings.get(id))) }
}
// Null when undo is allowed; otherwise the reason in plain words.
export function undoBlock(w: SessionWorld, r: BuildRecord): string | null {
  if (w.tick - r.tick > undoTicks) return 'Rückgängig nicht möglich: Der Bau liegt länger als 10 s zurück'
  const set = new Set(r.ids),
    hub = r.ids.some((id) => w.buildings.get(id)?.kind === 'supply_hub')
  if (hub || (w.guide.practiceBand !== null && set.has(w.guide.practiceBand)))
    return 'Rückgängig nicht möglich: Versorgungsstation und Übungsband bleiben stehen'
  for (const [i, id] of r.ids.entries()) {
    const b = w.buildings.get(id)
    if (!b) return 'Rückgängig nicht möglich: Gebäude nicht mehr vorhanden'
    if (JSON.stringify(b) === r.saved[i]) continue
    const name = catalog[b.kind].label
    if (b.slots.some(Boolean) || total(b.input) || total(b.output) || b.queue?.length)
      return `Rückgängig nicht möglich: ${name} hat bereits Ware transportiert`
    if (Object.keys(b.fluid ?? {}).length) return `Rückgängig nicht möglich: ${name} hat bereits Flüssigkeit aufgenommen`
    if (b.job) return `Rückgängig nicht möglich: ${name} hat bereits einen Auftrag begonnen`
    if (b.burn || b.charge) return `Rückgängig nicht möglich: ${name} hat bereits Energie geleitet`
    return `Rückgängig nicht möglich: ${name} hat sich seit dem Bau verändert`
  }
  if (w.lines.some(([a, b]) => set.has(a) || set.has(b)) || w.gridLinks.some((g) => set.has(g.a) || set.has(g.b)))
    return 'Rückgängig nicht möglich: Das Gebäude hängt an einer Leitung'
  if (
    w.routes.some((x) => set.has(x.source) || set.has(x.destination)) ||
    w.orders.some((o) => set.has(o.source) || set.has(o.destination))
  )
    return 'Rückgängig nicht möglich: Das Gebäude gehört zu einer Strecke oder einem Auftrag'
  if ([...w.buildings.values()].some((c) => c.rule?.sensor != null && set.has(c.rule.sensor)))
    return 'Rückgängig nicht möglich: Ein Regler nutzt die Messstelle'
  return null
}
// The refund is exactly the build cost of the recorded buildings, and the id counter goes back with them.
export function undoBuild(w: SessionWorld, r: BuildRecord): Removal {
  const block = undoBlock(w, r)
  if (block) return { ok: false, reason: block }
  const removal = demolishAll(w, r.ids, 0)
  if (removal.ok) w.nextId = r.first
  return removal
}
