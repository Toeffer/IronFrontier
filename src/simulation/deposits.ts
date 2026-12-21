// V0.10 F02: einzige weltbezogene Bestandsverwaltung für Lagerstätten. Regeln, Einheiten und Rechenbeispiele stehen
// in docs/DECISIONS.md (D-83). Kurz:
//   · Vorrat in Stück Gestein; Konzentration c % ergibt je Fördervorgang von m Stück Erz den Verbrauch
//     ceil(m · 100 / c) Vorratseinheiten und höchstens floor(Vorrat · c / 100) förderbare Stück.
//   · Fördergrenze: höchstens `limit` Vorratseinheiten einer Lagerstätte sind zusammen förderbar.
//   · Reservieren → Buchen → Freigeben: `reserve` merkt Vorrat und Speicherbudget vor (nichts wird abgebucht),
//     `commit` bucht den Vorrat und liefert den Ertrag, `release` gibt eine offene Reservierung ohne Ertrag frei.
//     Doppelte Bestätigung bucht nichts; ein Abbruch nach der Buchung gibt nichts zurück.
//   · Gleichzeitige Anfragen werden in der Reihenfolge ihrer laufenden Nummer bedient (`settle`).
//   · Vorkommen ohne Lagerstätte (Bestand, Testgitter) sind unbegrenzt: 1 Vorratseinheit je Stück, kein Vorrat.
import type { Item } from '../data/catalog'
import { depositAt, depositOf, deposits } from '../core/terrain-access'
import type { WorldSpec } from '../core/world-spec'

export type ReservationState = 'held' | 'booked' | 'released'
/** Vorgemerkter Fördervorgang. `units` = belegte Vorratseinheiten (Stück Gestein), `planned` = geplanter Ertrag. */
export type Reservation = {
  id: number
  /** Lagerstätten-ID; 0 = unbegrenztes Vorkommen (kein Vorrat). */
  deposit: number
  item: Item
  units: number
  planned: number
  /** 'hand' oder 'building:<id>'. */
  owner: string
  state: ReservationState
}
export type ReserveResult = { ok: true; res: Reservation } | { ok: false; reason: 'space' | 'empty' | 'limit' }
export type CommitResult = { ok: true; yield: number; duplicate: boolean; left: number } | { ok: false; reason: 'released' }
export type ReleaseResult = { ok: boolean; reason?: 'booked' | 'duplicate' }
export type Plan = { ok: true; planned: number; units: number } | { ok: false; reason: 'space' | 'empty' | 'limit' }
type Held = { left: number; held: number }

export class StockBook {
  // Nur Lagerstätten mit Abweichung oder offener Reservierung stehen hier; sonst gilt der volle Vorrat des Generators.
  private readonly states = new Map<number, Held>()
  private readonly owners = new Map<string, Set<Reservation>>()
  private seq = 0
  constructor(readonly spec: WorldSpec) {}

  private stateOf(id: number, stock: number): Held {
    let s = this.states.get(id)
    if (!s) {
      s = { left: stock, held: 0 }
      this.states.set(id, s)
    }
    return s
  }
  /** Restbestand einer Lagerstätte (Stück Gestein im Boden); 0 für unbekannte IDs. */
  remaining(id: number): number {
    const d = depositOf(this.spec, id)
    return d ? (this.states.get(id)?.left ?? d.stock) : 0
  }
  /** Bereits geförderte Vorratseinheiten einer Lagerstätte. */
  taken(id: number): number {
    const d = depositOf(this.spec, id)
    return d ? d.stock - (this.states.get(id)?.left ?? d.stock) : 0
  }
  /** Noch förderbare Stück (abgerundet, ohne offene Reservierungen) einer Lagerstätte. */
  yieldable(id: number): number | null {
    const d = depositOf(this.spec, id)
    if (!d) return null
    const left = this.states.get(id)?.left ?? d.stock,
      held = this.states.get(id)?.held ?? 0,
      avail = Math.max(0, Math.min(left - held, d.limit - (d.stock - left) - held))
    return Math.floor((avail * d.conc) / 100)
  }
  // Gemeinsame Rechnung für Probe und Reservierung: wie viele Stück liefert ein Vorgang von `want`, und wie viele
  // Vorratseinheiten kostet er? Teilladung: bleibt weniger übrig, gilt der kleinere Ertrag (nie mehr als der Vorrat).
  private plan(depositId: number, want: number, budget: number): Plan {
    const d = depositOf(this.spec, depositId)!
    const st = this.states.get(depositId),
      left = st?.left ?? d.stock,
      held = st?.held ?? 0,
      taken = d.stock - left
    if (d.limit - taken - held <= 0) return { ok: false, reason: 'limit' }
    const avail = Math.min(left - held, d.limit - taken - held),
      yieldable = Math.floor((avail * d.conc) / 100)
    if (yieldable <= 0) return { ok: false, reason: 'empty' }
    const planned = Math.min(want, yieldable, budget)
    if (planned <= 0) return { ok: false, reason: 'space' }
    return { ok: true, planned, units: Math.ceil((planned * 100) / d.conc) }
  }
  /** Prüfung ohne Reservierung: was ein Vorgang von `want` Stück an dieser Zelle liefern könnte. */
  probe(x: number, z: number, want: number, budget = want): Plan {
    const d = depositAt(this.spec, x, z)
    if (!d) {
      const planned = Math.min(want, budget)
      return planned > 0 ? { ok: true, planned, units: planned } : { ok: false, reason: 'space' }
    }
    return this.plan(d.id, want, budget)
  }
  /**
   * Vormerken an einer Zelle (Handabbau, Miner, Kleinminer): prüft Vorrat, Fördergrenze und Speicherbudget und legt
   * eine Reservierung an, ohne etwas abzubuchen. `budget` ist der Platz für den Ertrag in Stück.
   */
  reserve(x: number, z: number, item: Item, want: number, owner: string, budget: number): ReserveResult {
    const d = depositAt(this.spec, x, z)
    if (!d) {
      const planned = Math.min(want, budget)
      return planned > 0 ? { ok: true, res: this.book(0, item, planned, planned, owner) } : { ok: false, reason: 'space' }
    }
    const p = this.plan(d.id, want, budget)
    if (!p.ok) return p
    this.stateOf(d.id, d.stock).held += p.units
    return { ok: true, res: this.book(d.id, d.item, p.units, p.planned, owner) }
  }
  /** Vormerken an einer Lagerstätte ohne Zelle (Wiederherstellung laufender Aufträge beim Laden). */
  reserveDeposit(depositId: number, want: number, owner: string, budget: number): ReserveResult {
    const d = depositOf(this.spec, depositId)
    if (!d) return { ok: false, reason: 'empty' }
    const p = this.plan(depositId, want, budget)
    if (!p.ok) return p
    this.stateOf(depositId, d.stock).held += p.units
    return { ok: true, res: this.book(depositId, d.item, p.units, p.planned, owner) }
  }
  private book(deposit: number, item: Item, units: number, planned: number, owner: string): Reservation {
    const res: Reservation = { id: ++this.seq, deposit, item, units, planned, owner, state: 'held' },
      set = this.owners.get(owner)
    if (set) set.add(res)
    else this.owners.set(owner, new Set([res]))
    return res
  }
  /** Buchen: bucht den Vorrat ab und liefert den Ertrag. Doppelte Bestätigung bucht nichts (duplicate). */
  commit(res: Reservation): CommitResult {
    const left = () => (res.deposit ? this.remaining(res.deposit) : 0)
    if (res.state === 'booked') return { ok: true, yield: 0, duplicate: true, left: left() }
    if (res.state === 'released') return { ok: false, reason: 'released' }
    if (res.deposit) {
      const d = depositOf(this.spec, res.deposit)!,
        st = this.stateOf(res.deposit, d.stock)
      st.held -= res.units
      st.left -= res.units
    }
    res.state = 'booked'
    this.owners.get(res.owner)?.delete(res)
    return { ok: true, yield: res.planned, duplicate: false, left: left() }
  }
  /** Freigeben einer offenen Reservierung (Abbruch): nichts wurde gebucht, der Vorrat ist wieder frei. */
  release(res: Reservation): ReleaseResult {
    if (res.state === 'booked') return { ok: false, reason: 'booked' }
    if (res.state === 'released') return { ok: false, reason: 'duplicate' }
    if (res.deposit) {
      const d = depositOf(this.spec, res.deposit)!,
        st = this.stateOf(res.deposit, d.stock)
      st.held -= res.units
    }
    res.state = 'released'
    this.owners.get(res.owner)?.delete(res)
    return { ok: true }
  }
  /** Alle offenen Reservierungen eines Besitzers freigeben (Abriss, Auftragsabbruch); liefert deren Anzahl. */
  releaseOwner(owner: string): number {
    const set = this.owners.get(owner)
    if (!set) return 0
    let n = 0
    for (const res of [...set]) if (this.release(res).ok) n++
    this.owners.delete(owner)
    return n
  }
  /** Gleichzeitige Anfragen in stabiler Reihenfolge: Buchung nach aufsteigender laufender Nummer. */
  settle(reservations: readonly Reservation[]): CommitResult[] {
    return [...reservations].sort((a, b) => a.id - b.id).map((r) => this.commit(r))
  }
  /** Abweichungen für den Spielstand: nur Lagerstätten mit verändertem Restbestand, [ID, Rest]. */
  snapshot(): [number, number][] {
    const out: [number, number][] = []
    for (const d of deposits(this.spec)) {
      const left = this.states.get(d.id)?.left ?? d.stock
      if (left !== d.stock) out.push([d.id, left])
    }
    return out
  }
  /**
   * Spielstand → Bestand; wirft bei unbekannter ID oder unmöglichem Rest (das Schema prüft die Form vorher).
   * Möglich ist 0..stock, aber nie unter stock − limit: mehr als die Fördergrenze lässt sich nicht abbauen.
   */
  restore(entries: readonly (readonly [number, number])[]): void {
    for (const [id, left] of entries) {
      const d = depositOf(this.spec, id)
      if (!d) throw Error('Unbekannte Lagerstätte ' + id)
      if (!Number.isSafeInteger(left) || left < 0 || left > d.stock) throw Error('Unmöglicher Restbestand ' + left)
      if (left < d.stock - d.limit) throw Error('Restbestand unter der Fördergrenze ' + left)
      this.states.set(id, { left, held: 0 })
    }
  }
}

