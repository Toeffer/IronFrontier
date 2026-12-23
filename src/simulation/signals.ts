import { catalog, limits, names, recipes, total, type Kind } from '../data/catalog'
import { directions, type Building, type Rule, type World } from './world'
// Type-only: production.ts imports this module, so a value import back would be a cycle.
import type { Factory } from './production'

export type Measure = 'stock' | 'load' | 'reserve'
export type SwitchKind = 'splitter' | 'merger' | 'machine'

const unitOf = (w: Factory, m: Measure) => (m === 'stock' ? 'Stück' : m === 'load' ? '%' : w.energySpec.unit)
const machines = new Set<Kind>(Object.values(recipes).map((r) => r.machine))

// The building on the cell in front of b; any cell of a multi-cell building counts.
export function facing(w: World, b: Building): Building | null {
  const [dx, dz] = directions[b.rotation]
  return w.at(b.x + dx, b.z + dz, b.storey) ?? null
}

export function measureOf(t: Building): Measure | null {
  if (t.kind === 'storage') return 'stock'
  if (t.kind === 'miner' || t.kind === 'fuel_miner' || machines.has(t.kind)) return 'load'
  if (t.kind === 'generator' || t.kind === 'coal_generator' || t.kind === 'power_pole') return 'reserve'
  return null
}

export function switchOf(t: Building): SwitchKind | null {
  if (t.kind === 'splitter' || t.kind === 'merger') return t.kind
  return catalog[t.kind].mw > 0 && t.kind !== 'research_lab' ? 'machine' : null
}

function valueOf(w: Factory, s: Building, t: Building): number | null {
  const measure = measureOf(t)
  if (measure === 'stock') return s.item ? (t.input[s.item] ?? 0) : total(t.input)
  if (measure === 'load') return s.level ?? null
  if (measure === 'reserve') {
    w.power()
    const grid = w.grid(t)
    return grid ? grid.capacity - grid.load : null
  }
  return null
}

export function readingOf(w: Factory, s: Building) {
  const target = facing(w, s)
  const measure = target ? measureOf(target) : null
  return {
    target,
    measure,
    unit: measure ? unitOf(w, measure) : null,
    value: target && measure ? valueOf(w, s, target) : null,
  }
}

// The reading of the sensor a controller reads, or null when it reads none.
export function sensedBy(w: Factory, c: Building) {
  const id = c.rule!.sensor
  const sensor = id === null ? undefined : w.buildings.get(id)
  if (sensor?.kind !== 'signal_sensor') return null
  return { sensor, ...readingOf(w, sensor) }
}

// Hysteresis (D-46): between the bounds the previous state stays.
export function stepRule(rule: Rule, value: number | null, on: boolean) {
  if (value === null) return on
  if (!rule.inverse) return value <= rule.low ? true : value >= rule.high ? false : on
  return value >= rule.high ? true : value <= rule.low ? false : on
}

// The state a controller sets: its automatic state unless a manual mode overrules it.
export function effective(c: Building) {
  return c.rule!.mode === 'auto' ? c.on! : c.rule!.mode === 'on'
}

// Machines have one input, so every controller on them uses route 0 (D-46).
export function routeOf(c: Building, t: Building) {
  return switchOf(t) === 'machine' ? 0 : c.rule!.route
}

export function validRule(r: Rule) {
  return (
    Number.isInteger(r.low) &&
    Number.isInteger(r.high) &&
    r.low >= -limits.rule &&
    r.high <= limits.rule &&
    r.low < r.high &&
    Number.isInteger(r.priority) &&
    r.priority >= 1 &&
    r.priority <= 9 &&
    (r.mode === 'auto' || r.mode === 'on' || r.mode === 'off') &&
    (r.route === 0 || r.route === 1 || r.route === 2) &&
    typeof r.inverse === 'boolean'
  )
}

const sign = (n: number) => String(n).replace('-', '−')
const state = (open: boolean) => (open ? 'frei' : 'gesperrt')

// Cause text for the inspector (D-46).
export function causeOf(c: Building, target: Building | null, sensed: ReturnType<typeof sensedBy>) {
  const rule = c.rule!
  if (!target || !switchOf(target)) return 'Kein schaltbares Ziel vor dem Regler'
  if (rule.mode !== 'auto') return `Handbetrieb → ${state(effective(c))}`
  if (!sensed || sensed.value === null || sensed.measure === null) return `Messwert fehlt → bleibt ${state(c.on!)}`
  const { sensor } = sensed,
    value = sensed.value,
    measure = sensed.measure
  const head =
    measure === 'stock'
      ? `Lager · ${sensor.item ? names[sensor.item] : 'alle Waren'}`
      : measure === 'load'
        ? 'Auslastung'
        : 'Netzreserve'
  const measured = `${head} ${sign(value)} ${sensed.unit}`
  const next = stepRule(rule, value, c.on!)
  if (value <= rule.low) return `${measured} ≤ untere Grenze ${sign(rule.low)} → ${state(next)}`
  if (value >= rule.high) return `${measured} ≥ obere Grenze ${sign(rule.high)} → ${state(next)}`
  return `${measured} zwischen ${sign(rule.low)} und ${sign(rule.high)} → bleibt ${state(c.on!)}`
}
