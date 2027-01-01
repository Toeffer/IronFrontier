// V0.10 H01/H02: Kartenstufen und Freigabe laut Gesamtplan. Je Größe genau eine Prüfung (H01a–H01d); nur geprüfte
// Größen sind für „Neue Partie“ freigegeben, ungeprüfte oder gescheiterte größere Stufen bleiben deaktiviert.
// Jede freigegebene Größe nennt dokumentierte Startwerte einschließlich eines schwierigen Randfalls (Gebirgsstart).
// Seit D-113 (verteilte Vorkommen) sind alle Startwerte erneut geprüft; die früher entfallenen bestehen jetzt auch.
// createWorldSpec begrenzt eine Kante auf MAX_SIDE = 1.024 Zellen (H01c); Groß (2.048) bleibt gesperrt (H01d).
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
    seeds: [7, 3, 2, 99],
    note: 'geprüft H01a (22.12.2026): Seeds 7 (Wald), 3 (Wüste), 2 und 99 (Gebirgsstart); 62 entfiel (Kupfer nur mit Beton, D-89)',
  },
  { id: 'small', label: 'Klein', width: 512, depth: 512, enabled: true, seeds: [7, 4, 65, 135], note: 'geprüft H01b (22.12.2026): Seeds 7 (Wald), 4 (Wüste), 65 und 135 (Gebirgsstart); 3 und 15 entfielen (Startfelder nur mit Beton, D-89)' },
  {
    id: 'standard',
    label: 'Standard',
    width: 1024,
    depth: 1024,
    enabled: true,
    seeds: [2, 15, 33, 73],
    note: 'geprüft H01c (22.12.2026): Seeds 2 (Wald), 15 (Wüste), 33 und 73 (Gebirgsstart); 1 und 14 entfielen (Startfelder nur mit Beton, D-89)',
  },
  {
    id: 'large',
    label: 'Groß',
    width: 2048,
    depth: 2048,
    enabled: false,
    seeds: [],
    note: 'H01d nicht bestanden: zerklüftete Aufdeckung kann den 5-MiB-Spielstand sprengen; Kante über MAX_SIDE = 1.024',
  },
]
/** Freigegebene Größen für die Kartenwahl (H02). */
export function enabledMapSizes(): MapSize[] {
  return MAP_SIZES.filter((m) => m.enabled)
}
