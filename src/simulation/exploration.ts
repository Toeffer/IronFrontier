// V0.10 G00: kompakter Erkundungszustand je Welt — rein in der Simulation, ohne Kamera und ohne Darstellung.
// Drei Stufen: unentdeckt (unknown), entdeckt (discovered) und beprobt (sampled).
//   · Entdeckt wird eine Zelle allein durch die Spielerposition (`reveal`): jede Zelle, deren Mitte höchstens
//     REVEAL_RADIUS Meter vom Spieler entfernt ist. Die Übersichtskamera, ein Renderabschnitt oder eine Kamerafahrt
//     ändern den Zustand nie — sie rufen `reveal` nicht auf (Vertrag D-84).
//   · Eine Zelle einer endlichen Lagerstätte (Generator 'world') wird `sampled`, sobald diese Lagerstätte beprobt ist
//     (G02); die Probe ist die einzige Quelle für genaue Qualitäts- und Tiefenwerte.
//   · Bestandskarten ('terrain') und Testgitter ('testflat') sind vollständig entdeckt — die alte Übersicht bleibt —
//     und kennen keine endlichen Lagerstätten (D-83).
// Kompakt: ein Bit je Zelle (width·depth/8 Bytes; 512 × 512 = 32 KiB) und die Menge beprobter Lagerstätten-IDs.
import { chartsNear, type ChartView } from '../core/planet-ground'
import { depositAt, depositOf, deposits, oilFields, spawnPose } from '../core/terrain-access'
import { FIELD_SIZE, oreFields, START_ITEMS, type Deposit } from '../core/world-deposits'
import { rulesOf, SPREAD_DEPOSITS } from '../core/world-terrain'
import type { Item } from '../data/catalog'
import { natural, inBounds, type WorldSpec } from '../core/world-spec'

/** Radius in Metern, in dem die Spielerposition Zellen aufdeckt (Abstand zur Zellmitte). */
export const REVEAL_RADIUS = 24
/** So viele Meter um jedes Feld der Startlager sind von Anfang an bekannt (D-113). */
const LANDING_SURVEY = 10

/** Kenntnisstand einer Zelle oder Lagerstätte. */
export type Knowledge = 'unknown' | 'discovered' | 'sampled'

export class Exploration {
  // Ein Bit je Zelle, Zeile für Zeile (z · width + x); die Restbits der letzten Zeile bleiben ohne Bedeutung.
  private readonly bits: Uint8Array
  private readonly sampledIds = new Set<number>()
  private revealed = 0

  constructor(readonly spec: WorldSpec) {
    this.bits = new Uint8Array(Math.ceil((spec.width * spec.depth) / 8))
    if (natural(spec)) {
      // Startfläche: dieselbe Startpose, die der Spieler beim neuen Spiel einnimmt (A10).
      const start = spawnPose(spec)
      this.reveal(start.x, start.z)
      // D-113: die Startlager liegen verteilt; die Landung hat sie erkundet, sonst hätten Einführung und Karte kein Ziel.
      if (rulesOf(spec) >= SPREAD_DEPOSITS)
        for (const item of START_ITEMS) {
          const first = oreFields(spec).find((f) => f.item === item)
          for (const f of (first && depositAt(spec, first.x, first.z))?.fields ?? []) this.reveal((f.x + FIELD_SIZE / 2) * spec.cellMeters, (f.z + FIELD_SIZE / 2) * spec.cellMeters, LANDING_SURVEY)
        }
    } else {
      this.bits.fill(0xff)
      this.revealed = spec.width * spec.depth
    }
  }

  /** Anzahl entdeckter Zellen. */
  get revealedCount() {
    return this.revealed
  }

  /** Anzahl beprobter Lagerstätten. */
  get probedCount() {
    return this.sampledIds.size
  }

  private index(x: number, z: number): number | null {
    return inBounds(this.spec, x, z) ? z * this.spec.width + x : null
  }

  private bitAt(i: number) {
    return (this.bits[i >> 3]! >> (i & 7)) & 1
  }

  /**
   * Deckt alle Zellen im Umkreis `radius` (Meter, Abstand zur Zellmitte) um die Spielerposition auf und liefert die
   * Zahl der neu entdeckten Zellen. Punkte außerhalb der Karte werden beschnitten, nie auf die andere Seite gelegt;
   * nicht endliche Werte oder negativer Radius ändern nichts.
   */
  reveal(xMeters: number, zMeters: number, radius = REVEAL_RADIUS): number {
    if (!Number.isFinite(xMeters) || !Number.isFinite(zMeters) || !Number.isFinite(radius) || radius < 0) return 0
    let added = 0
    for (const view of chartsNear(this.spec, xMeters, zMeters, radius)) added += this.revealIn(view, radius)
    this.revealed += added
    return added
  }
  private revealIn(view: ChartView, radius: number): number {
    const { width, cellMeters: cm } = this.spec,
      { x: xMeters, z: zMeters } = view,
      x0 = Math.max(view.x0 / cm, Math.floor((xMeters - radius) / cm)),
      x1 = Math.min(view.x1 / cm - 1, Math.floor((xMeters + radius) / cm)),
      z0 = Math.max(view.z0 / cm, Math.floor((zMeters - radius) / cm)),
      z1 = Math.min(view.z1 / cm - 1, Math.floor((zMeters + radius) / cm)),
      r2 = radius * radius
    let added = 0
    for (let z = z0; z <= z1; z++) {
      const dz = (z + 0.5) * cm - zMeters
      for (let x = x0; x <= x1; x++) {
        const dx = (x + 0.5) * cm - xMeters
        if (dx * dx + dz * dz > r2) continue
        const i = z * width + x
        if (this.bitAt(i)) continue
        this.bits[i >> 3]! |= 1 << (i & 7)
        added++
      }
    }
    return added
  }

  /** Ist die Zelle entdeckt? Außerhalb der Karte oder nicht ganzzahlig: nie. */
  seen(x: number, z: number): boolean {
    const i = this.index(x, z)
    return i !== null && this.bitAt(i) === 1
  }

  private fieldSeen(d: Deposit) {
    for (const f of d.fields)
      for (let dz = 0; dz < FIELD_SIZE; dz++)
        for (let dx = 0; dx < FIELD_SIZE; dx++) if (this.seen(f.x + dx, f.z + dz)) return true
    return false
  }

  /** Kenntnisstand einer Lagerstätte: unbekannt, entdeckt (eine Feldzelle gesehen) oder beprobt. */
  depositState(id: number): Knowledge {
    const d = depositOf(this.spec, id)
    if (!d) return 'unknown'
    if (this.sampledIds.has(id)) return 'sampled'
    return this.fieldSeen(d) ? 'discovered' : 'unknown'
  }

  /** Kenntnisstand einer Zelle: unentdeckt, entdeckt oder beprobt (Zelle einer beprobten Lagerstätte). */
  stateAt(x: number, z: number): Knowledge {
    if (!this.seen(x, z)) return 'unknown'
    const d = depositAt(this.spec, x, z)
    return d && this.sampledIds.has(d.id) ? 'sampled' : 'discovered'
  }

  /**
   * Paketprüfung G: darf ein Hinweis den Rohstoff dieser Zelle nennen? Zellen einer Lagerstätte folgen ihrem
   * Kenntnisstand (wie die Erzfelder im Bild), alle anderen der Aufdeckung. Die Draufsicht zielt mit dem Mauszeiger
   * auch unter den Nebel; der Zielhinweis fragt hier, statt den Rohstoff ungeprüft zu nennen.
   */
  oreKnown(x: number, z: number): boolean {
    const d = depositAt(this.spec, x, z)
    return d ? this.depositState(d.id) !== 'unknown' : this.seen(x, z)
  }

  /** Alle entdeckten oder beprobten Lagerstätten in fester Reihenfolge (nach Ankerzelle). */
  knownDeposits(): Deposit[] {
    return deposits(this.spec).filter((d) => this.depositState(d.id) !== 'unknown')
  }

  /**
   * Zellen aller bekannten Lagerstätten mit ihrer Ware (Darstellung G01: Karte und Erzfelder). Unbekannte
   * Lagerstätten fehlen; Bestand und Testgitter haben keine (leer).
   */
  knownCells(): { x: number; z: number; item: Item }[] {
    const out: { x: number; z: number; item: Item }[] = []
    for (const d of this.knownDeposits())
      for (const f of d.fields)
        for (let dz = 0; dz < FIELD_SIZE; dz++)
          for (let dx = 0; dx < FIELD_SIZE; dx++) out.push({ x: f.x + dx, z: f.z + dz, item: d.item })
    return out
  }

  /** V0.10 H02: Zellen der entdeckten Ölfelder (eine Feldzelle gesehen); leer auf Bestand und Testgitter. */
  knownOil(): { x: number; z: number }[] {
    return oilFields(this.spec)
      .map((f) => Array.from({ length: FIELD_SIZE * FIELD_SIZE }, (_, i) => ({ x: f.x + (i % FIELD_SIZE), z: f.z + Math.floor(i / FIELD_SIZE) })))
      .filter((cells) => cells.some((c) => this.seen(c.x, c.z)))
      .flat()
  }

  /**
   * Probe (G02): markiert eine entdeckte Lagerstätte als beprobt; erst damit gelten genaue Qualitäts- und
   * Tiefenwerte als bekannt. Unbekannte oder bereits beprobte Lagerstätten: false, nichts ändert sich.
   */
  sample(id: number): boolean {
    if (this.sampledIds.has(id) || this.depositState(id) !== 'discovered') return false
    this.sampledIds.add(id)
    return true
  }

  /** Probe an einer Zelle (Kürzel für `sample` über die Lagerstätte der Zelle); false ohne Lagerstätte. */
  sampleAt(x: number, z: number): boolean {
    const d = depositAt(this.spec, x, z)
    return Boolean(d && this.sample(d.id))
  }

  /** Beprobte Lagerstätten-IDs in aufsteigender Reihenfolge (für den Spielstand, G04). */
  probed(): number[] {
    return [...this.sampledIds].sort((a, b) => a - b)
  }

  /**
   * V0.10 G04: kompakte Aufdeckung für den Spielstand — Zellenläufe [z, x0, x1] je Zeile, aufsteigend nach (z, x0),
   * und die beprobten Lagerstätten-IDs. Die Startfläche allein ist der Standard und wird nicht geschrieben.
   */
  snapshot(): { seen: [number, number, number][]; probed: number[] } {
    const seen: [number, number, number][] = []
    for (let z = 0; z < this.spec.depth; z++) {
      let start = -1
      for (let x = 0; x <= this.spec.width; x++) {
        const i = z * this.spec.width + x
        // Eight unseen cells at once: a planet has 2.8 million, and every autosave comes through here.
        if (start < 0 && !(i & 7) && x + 8 <= this.spec.width && !this.bits[i >> 3]) {
          x += 7
        } else if (x < this.spec.width && this.bitAt(i)) {
          if (start < 0) start = x
        } else if (start >= 0) {
          seen.push([z, start, x - 1])
          start = -1
        }
      }
    }
    return { seen, probed: this.probed() }
  }

  /**
   * V0.10 G04: Spielstand → Kenntnisstand (das Schema prüft Form und Grenzen vorher). Ersetzt die bisherige
   * Aufdeckung vollständig; wirft bei unbekannter oder nicht entdeckter Lagerstätte.
   */
  restore(snapshot: { seen: readonly (readonly [number, number, number])[]; probed: readonly number[] }): void {
    if (!natural(this.spec)) throw Error('Erkundung nur für neue Welten')
    this.bits.fill(0)
    this.revealed = 0
    this.sampledIds.clear()
    for (const [z, x0, x1] of snapshot.seen)
      for (let x = x0; x <= x1; x++) {
        const i = z * this.spec.width + x
        if (this.bitAt(i)) continue
        this.bits[i >> 3]! |= 1 << (i & 7)
        this.revealed++
      }
    for (const id of snapshot.probed) {
      const d = depositOf(this.spec, id)
      if (!d) throw Error('Unbekannte Lagerstätte ' + id)
      if (!this.fieldSeen(d)) throw Error('Unentdeckte Lagerstätte ' + id)
      this.sampledIds.add(id)
    }
  }
}
