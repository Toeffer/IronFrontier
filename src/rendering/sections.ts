// V0.10 B02: reine Abschnittseinteilung der Darstellung — Abschnitts-ID, Randbeschnitt und Änderungen der
// aktiven Menge. Renderabschnitte sind kein Spielbegriff: dieses Modul kennt weder Regionen noch Gebäude, nur die
// Weltmaße der Weltbeschreibung. Kandidaten sind 16 und 32 Felder Kantenlänge; gewählt ist 32 Felder (128 m) —
// 16 Felder ergäbe auf 512 × 512 viermal so viele Abschnitte (1.024 statt 256) bei gleicher Gesamtfläche; die
// Messung dazu steht in B09. Es werden nur Abschnittsschlüssel und Rechtecke geführt, keine Zellobjekte je Zelle,
// und leere Bereiche kosten nur ihren Schlüssel in der aktiven Menge.
import { chartsNear } from '../core/planet-ground'
import type { WorldSpec } from '../core/world-spec'

export const SECTION_CANDIDATES = [16, 32] as const
export const SECTION_SIZE = 32
// Spaltenobergrenze für den Schlüssel: 512 Felder / 16 Felder = 32 Spalten; 64 lässt Reserve.
const KEY_STRIDE = 64

/** Abschnitts-ID: Spalte und Zeile im Abschnittsraster, 0-basiert. */
export type SectionId = { sx: number; sz: number }
/** Abschnittsrechteck in Zellgrenzen, inklusiv und an der Karte beschnitten. */
export type SectionRect = SectionId & { x0: number; z0: number; x1: number; z1: number }
/** Sicht einer Kamera: Position und Reichweite in Metern. */
export type View = { x: number; z: number; reach: number }
/** Sichtrechteck in Zellen, inklusiv. */
export type ViewRect = { x0: number; z0: number; x1: number; z1: number }
export type SectionChanges = { enter: number[]; leave: number[] }

export function sectionKey(id: SectionId): number {
  return id.sz * KEY_STRIDE + id.sx
}
export function sectionOfKey(key: number): SectionId {
  return { sx: key % KEY_STRIDE, sz: Math.floor(key / KEY_STRIDE) }
}
export function sectionGrid(spec: WorldSpec, size = SECTION_SIZE) {
  return { cols: Math.ceil(spec.width / size), rows: Math.ceil(spec.depth / size) }
}

/** Besitzer einer gültigen Zelle als Abschnittsschlüssel; außerhalb der Karte oder nicht ganzzahlig null. */
export function cellOwner(spec: WorldSpec, x: number, z: number, size = SECTION_SIZE): number | null {
  if (!Number.isSafeInteger(x) || !Number.isSafeInteger(z) || x < 0 || z < 0 || x >= spec.width || z >= spec.depth) return null
  if (!Number.isSafeInteger(size) || size < 1) return null
  return sectionKey({ sx: Math.floor(x / size), sz: Math.floor(z / size) })
}

/** Rechteck eines Abschnitts in Zellen (inklusive), am Kartenrand beschnitten; null außerhalb des Rasters. */
export function sectionRect(spec: WorldSpec, id: SectionId, size = SECTION_SIZE): SectionRect | null {
  const { cols, rows } = sectionGrid(spec, size)
  if (!Number.isSafeInteger(id.sx) || !Number.isSafeInteger(id.sz) || id.sx < 0 || id.sz < 0 || id.sx >= cols || id.sz >= rows) return null
  return {
    sx: id.sx,
    sz: id.sz,
    x0: id.sx * size,
    z0: id.sz * size,
    x1: Math.min(spec.width - 1, (id.sx + 1) * size - 1),
    z1: Math.min(spec.depth - 1, (id.sz + 1) * size - 1),
  }
}
/** Alle Abschnitte der Karte, jede Zelle in genau einem (Restabschnitte sind schmaler). */
export function sectionRects(spec: WorldSpec, size = SECTION_SIZE): SectionRect[] {
  const { cols, rows } = sectionGrid(spec, size),
    out: SectionRect[] = []
  for (let sz = 0; sz < rows; sz++) for (let sx = 0; sx < cols; sx++) out.push(sectionRect(spec, { sx, sz }, size)!)
  return out
}

/** Sichtrechteck einer Kamera in Zellen, an der Karte beschnitten; null, wenn nichts auf der Karte liegt. */
export function viewRect(spec: WorldSpec, view: View): ViewRect | null {
  const cm = spec.cellMeters
  if (!Number.isFinite(view.x) || !Number.isFinite(view.z) || !Number.isFinite(view.reach) || view.reach < 0) return null
  const x0 = Math.max(0, Math.floor((view.x - view.reach) / cm)),
    x1 = Math.min(spec.width - 1, Math.floor((view.x + view.reach) / cm)),
    z0 = Math.max(0, Math.floor((view.z - view.reach) / cm)),
    z1 = Math.min(spec.depth - 1, Math.floor((view.z + view.reach) / cm))
  return x0 > x1 || z0 > z1 ? null : { x0, z0, x1, z1 }
}
/** Abschnitte, die ein Sichtrechteck überdeckt — nur Schlüssel, keine Zellobjekte. */
export function sectionsCovering(spec: WorldSpec, rect: ViewRect, size = SECTION_SIZE): Set<number> {
  const out = new Set<number>(),
    { cols, rows } = sectionGrid(spec, size)
  const sx0 = Math.max(0, Math.floor(rect.x0 / size)),
    sx1 = Math.min(cols - 1, Math.floor(rect.x1 / size)),
    sz0 = Math.max(0, Math.floor(rect.z0 / size)),
    sz1 = Math.min(rows - 1, Math.floor(rect.z1 / size))
  for (let sz = sz0; sz <= sz1; sz++) for (let sx = sx0; sx <= sx1; sx++) out.add(sectionKey({ sx, sz }))
  return out
}
/** Abschnitte in Sichtweite einer Kamera (Meter). */
export function sectionsInView(spec: WorldSpec, view: View, size = SECTION_SIZE): Set<number> {
  const out = new Set<number>()
  if (!Number.isFinite(view.x) || !Number.isFinite(view.z) || !(view.reach >= 0)) return out
  for (const c of chartsNear(spec, view.x, view.z, view.reach)) {
    const r = viewRect(spec, { ...view, x: c.x, z: c.z }),
      cm = spec.cellMeters
    if (!r) continue
    const own = { x0: Math.max(r.x0, c.x0 / cm), z0: Math.max(r.z0, c.z0 / cm), x1: Math.min(r.x1, c.x1 / cm - 1), z1: Math.min(r.z1, c.z1 / cm - 1) }
    if (own.x0 <= own.x1 && own.z0 <= own.z1) for (const key of sectionsCovering(spec, own, size)) out.add(key)
  }
  return out
}
/** Änderungen der aktiven Menge; null, wenn beide Mengen gleich sind (gleiche Sicht löst keinen Neuaufbau aus). */
export function sectionChanges(active: ReadonlySet<number>, wanted: ReadonlySet<number>): SectionChanges | null {
  const enter: number[] = [],
    leave: number[] = []
  for (const key of wanted) if (!active.has(key)) enter.push(key)
  for (const key of active) if (!wanted.has(key)) leave.push(key)
  if (!enter.length && !leave.length) return null
  return { enter: enter.sort((a, b) => a - b), leave: leave.sort((a, b) => a - b) }
}
/** Hält die aktive Abschnittsmenge einer Ansicht und meldet nur echte Änderungen. */
export class SectionView {
  private current = new Set<number>()
  get active(): ReadonlySet<number> {
    return this.current
  }
  has(key: number) {
    return this.current.has(key)
  }
  /** Neue Sicht: liefert die einzutretenden und zu verlassenden Abschnitte oder null bei unveränderter Sicht. */
  update(spec: WorldSpec, view: View, size = SECTION_SIZE): SectionChanges | null {
    return this.apply(sectionsInView(spec, view, size))
  }
  apply(wanted: ReadonlySet<number>): SectionChanges | null {
    const changes = sectionChanges(this.current, wanted)
    if (changes) this.current = new Set(wanted)
    return changes
  }
  clear(): number[] {
    const keys = [...this.current].sort((a, b) => a - b)
    this.current = new Set()
    return keys
  }
}
/** Vergleich der Kandidaten 16 und 32 Felder: Raster, Abschnittszahl und Kantenlänge in Metern. */
export function candidateSurvey(spec: WorldSpec) {
  return SECTION_CANDIDATES.map((size) => {
    const { cols, rows } = sectionGrid(spec, size)
    return { size, cols, rows, sections: cols * rows, metres: size * spec.cellMeters }
  })
}

