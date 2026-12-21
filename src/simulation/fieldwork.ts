import { add, affords, handCraftable, limits, total, type Bag, type Item, type Recipe } from '../data/catalog'
import { ore } from '../core/terrain-access'
import {
  BIOME_PURPOSE,
  biomeAtCell,
  HOME_STAND_OFFSETS,
  HOME_STANDS,
  STAND_CHANCE,
  STAND_STEP,
  standCellKey,
} from '../core/world-biome'
import { isWaterCell, sample, worldBuildable, worldSpawnCell } from '../core/world-terrain'
import { LEGACY_WORLD, type WorldSpec } from '../core/world-spec'
import type { SessionWorld } from './objectives'
import type { Result } from './world'

// Coppice stands are fixed world features. A cut stand regrows after 90 seconds of simulation.
export const stands = [[27, 29], [28, 33], [32, 29], [23, 33], [37, 32], [40, 22],
  [19, 41], [47, 42], [72, 32], [32, 73]] as const
export const regrowth = 900

// V0.10 E01: Niederwald des Generators 'world' aus derselben Biomquelle wie die Vegetation (E00). Die Liste ist eine
// reine Funktion der Weltbeschreibung, aufsteigend nach (z, x) sortiert: Start-Hain um die Startzelle, danach
// Rasterzellen nach Biom (Wald dicht, Grasland und Küste verstreut). standCellKey ist die stabile ID eines Standorts;
// work.cuts steht in derselben Reihenfolge, also bleibt der Schnitt eines Standorts über Laden und Neustart erhalten.
type StandBook = { list: [number, number][]; index: Map<number, number> }
const standBooks = new WeakMap<WorldSpec, StandBook>()
function worldBook(spec: WorldSpec): StandBook {
  let book = standBooks.get(spec)
  if (book) return book
  const list: [number, number][] = [],
    seen = new Set<number>()
  const keep = (x: number, z: number) => {
    const key = standCellKey(x, z)
    if (seen.has(key) || !worldBuildable(spec, x, z) || isWaterCell(spec, x, z) || ore(spec, x, z)) return false
    seen.add(key)
    list.push([x, z])
    return true
  }
  // Start-Hain: feste Offsets um die Startzelle, bis HOME_STANDS gültige Zellen gefunden sind.
  const spawn = worldSpawnCell(spec)
  let home = 0
  for (const [dx, dz] of HOME_STAND_OFFSETS) if (home < HOME_STANDS && keep(spawn.x + dx, spawn.z + dz)) home++
  // Raster der übrigen Standorte nach Biom.
  const half = STAND_STEP / 2
  for (let z = half; z < spec.depth; z += STAND_STEP)
    for (let x = half; x < spec.width; x += STAND_STEP) {
      const chance = STAND_CHANCE[biomeAtCell(spec, x, z)]
      if (chance <= 0 || sample(spec.seed, BIOME_PURPOSE.tree, x, z, 1) >= chance) continue
      keep(x, z)
    }
  list.sort((a, b) => a[1] - b[1] || a[0] - b[0])
  const index = new Map<number, number>()
  list.forEach(([x, z], i) => index.set(standCellKey(x, z), i))
  book = { list, index }
  standBooks.set(spec, book)
  return book
}
/** Niederwald-Standorte einer Welt: Bestand ('terrain', 'testflat') → feste Liste; 'world' → aus dem Biom (E00). */
export function standsOf(spec: WorldSpec = LEGACY_WORLD): readonly (readonly [number, number])[] {
  return spec.generator === 'world' ? worldBook(spec).list : stands
}
export function standAt(x: number, z: number, spec: WorldSpec = LEGACY_WORLD) {
  if (spec.generator !== 'world') return stands.findIndex(([a, b]) => a === x && b === z)
  return worldBook(spec).index.get(standCellKey(x, z)) ?? -1
}
export function harvest(w: SessionWorld, x: number, z: number, range: number): Result {
  if (!Number.isFinite(range) || range < 0 || range > limits.interact) return 'range'
  const index = standAt(x, z, w.spec)
  if (!w.foundations || index < 0 || w.at(x, z) || w.work.cuts[index] > w.tick) return 'missing'
  if (total(w.inventory) + 8 > limits.player) return 'space'
  add(w.inventory, { biomass: 8 })
  w.work.cuts[index] = w.tick + regrowth
  return 'ok'
}
// Hand mining: blows per piece × ticks per blow. Classic collects in one 1 s hold.
// D-75: the industrial profile mines 12 ore/min with hammer and chisel and 24 ore/min with the hand drill.
export function blows(w: SessionWorld, item: Item) {
  if (!w.foundations) return 1
  const soft = item === 'limestone' || item === 'coal' || item === 'salt',
    ore = item === 'iron_ore' || item === 'copper_ore'
  if (w.profile === 'industrial') return soft ? 3 : ore ? 5 : 8
  return soft ? 2 : ore ? 3 : 5
}
export function blowTicks(w: SessionWorld) {
  if (!w.foundations) return 10
  if (w.profile !== 'industrial') return 6
  return w.work.stage >= 4 ? 5 : 10
}
export function tool(w: SessionWorld) {
  return w.profile === 'industrial' && w.work.stage >= 4 ? 'Handbohrer' : 'Hammer und Meißel'
}
export const equipment = [
  { id: 'bench', label: 'Klappwerkbank montieren', input: { biomass: 2 }, ticks: 30 },
  { id: 'kiln', label: 'Feldofen mit Meiler bauen', input: { limestone: 4, biomass: 1 }, ticks: 60 },
  { id: 'forge', label: 'Metallwerkbank ausrüsten', input: { iron_ingot: 2 }, ticks: 40 },
  { id: 'drill', label: 'Handbohrer fertigen', input: { iron_plate: 1, iron_rod: 5 }, ticks: 40 },
] as const
// D-75: the hand drill (stage 4) exists only in the industrial profile.
export function lastStage(w: SessionWorld) {
  return w.profile === 'industrial' ? 4 : 3
}
type Task = Recipe | typeof equipment[number]['id'] | 'charcoal'
export type FieldWork = {
  stage: number
  charcoal: number
  cuts: number[]
  job: { id: Task; ticks: number; count: number } | null
}
export function fieldWork(spec: WorldSpec = LEGACY_WORLD): FieldWork {
  return { stage: 0, charcoal: 0, cuts: standsOf(spec).map(() => 0), job: null }
}
export type Operation = { id: Task; label: string; input: Bag; output: Bag; ticks: number; heat: number; upgrade?: boolean }
export function operations(w: SessionWorld): Operation[] {
  const ops: Operation[] = []
  const recipes = w.recipes
  const kit = w.work.stage < lastStage(w) ? equipment[w.work.stage] : null
  if (kit) ops.push({ ...kit, output: {}, heat: 0, upgrade: true })
  if (w.work.stage >= 2) {
    ops.push({ id: 'charcoal', label: 'Meiler · 10 Portionen Holzkohle', input: { biomass: 1 }, output: {}, ticks: 40, heat: 0 })
    for (const id of Object.keys(recipes) as Recipe[]) {
      const r = recipes[id]
      if (!w.canUseRecipe(id) || !handCraftable(id)) continue
      const heat = r.machine === 'smelter' ? 1 : 0
      if (!heat && w.work.stage < 3) continue
      ops.push({ id, label: (heat ? 'Feldofen' : 'Metallwerkbank') + ' · ' + r.label,
        input: r.input, output: r.output, ticks: r.ticks, heat })
    }
  }
  return ops
}
export function possible(w: SessionWorld, op: Operation): Result {
  if (!affords(w.inventory, op.input) || w.work.charcoal < op.heat) return 'input'
  if (total(w.inventory) - total(op.input) + total(op.output) > limits.player ||
    (op.id === 'charcoal' && w.work.charcoal > 90)) return 'space'
  return 'ok'
}
export function startWork(w: SessionWorld, id: string, count = 1): Result {
  if (!w.foundations || w.work.job) return 'busy'
  const op = operations(w).find((o) => o.id === id)
  if (!op || !Number.isInteger(count) || count < 1 || count > (op.upgrade ? 1 : 10)) return 'recipe'
  const result = possible(w, op)
  if (result === 'ok') w.work.job = { id: op.id, ticks: op.ticks, count }
  return result
}
// Inputs and output change together on completion. Cancelling leaves the current batch untouched.
export function advanceWork(w: SessionWorld) {
  const job = w.work.job
  if (!job || --job.ticks > 0) return
  const op = operations(w).find((o) => o.id === job.id)
  w.work.job = null
  if (!op || possible(w, op) !== 'ok') return
  add(w.inventory, op.input, -1)
  add(w.inventory, op.output)
  w.work.charcoal -= op.heat
  if (op.id === 'charcoal') w.work.charcoal += 10
  if (op.upgrade) w.work.stage++
  if (op.id === 'smelt_iron') w.flags.crafted = true
  if (job.count > 1) startWork(w, job.id, job.count - 1)
}
