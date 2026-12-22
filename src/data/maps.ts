// V0.10 H01/H02: Kartenstufen und Freigabe laut Gesamtplan. Je Größe genau eine Prüfung (H01a–H01d); nur geprüfte
// Größen sind für „Neue Partie“ freigegeben, ungeprüfte oder gescheiterte größere Stufen bleiben deaktiviert.
// Jede freigegebene Größe nennt dokumentierte Startwerte einschließlich eines schwierigen Randfalls (Gebirgsstart).
// Hinweis: createWorldSpec begrenzt eine Kante heute auf MAX_SIDE = 512 Zellen (A01); Standard (1.024) und Groß
// (2.048) brauchen daher zuerst eine bestandene kleinere Stufe, eine Lastprüfung und eine angehobene Grenze.
export type MapSizeId = 'tutorial' | 'small' | 'standard' | 'large'
export type MapSize = {
  id: MapSizeId
  label: string
  width: number
  depth: number
  /** für „Neue Partie“ freigegeben (H02); nur nach bestandener Prüfung (H01) */
  enabled: boolean
  /** geprüfte Startwerte; leer, solange die Größe nicht freigegeben ist */
  seeds: readonly number[]
  /** Vermerk zur Prüfung */
  note: string
}
export const MAP_SIZES: readonly MapSize[] = [
  {
    id: 'tutorial',
    label: 'Tutorial',
    width: 128,
    depth: 128,
    enabled: true,
    seeds: [7, 3, 2, 62],
    note: 'geprüft H01a (22.12.2026): Seeds 7 (Wald), 3 (Wüste), 2 und 62 (Gebirgsstart)',
  },
  { id: 'small', label: 'Klein', width: 512, depth: 512, enabled: false, seeds: [], note: 'Prüfung folgt (H01b)' },
  {
    id: 'standard',
    label: 'Standard',
    width: 1024,
    depth: 1024,
    enabled: false,
    seeds: [],
    note: 'erst nach bestandener kleiner Stufe und eigener Lastprüfung; Kante über MAX_SIDE = 512 (A01)',
  },
  {
    id: 'large',
    label: 'Groß',
    width: 2048,
    depth: 2048,
    enabled: false,
    seeds: [],
    note: 'erst nach eigenem Nachweis für Leistung, Speicher und Ladezeit; Kante über MAX_SIDE = 512 (A01)',
  },
]
/** Freigegebene Größen für die Kartenwahl (H02). */
export function enabledMapSizes(): MapSize[] {
  return MAP_SIZES.filter((m) => m.enabled)
}
