export const regions = { home: 'Werk', east: 'Ostregion' } as const
export type Region = keyof typeof regions
// The ridge at x 64 (256 m) separates the regions; each half of the pass belongs to its side (D-48).
export function regionOf(x: number): Region {
  return x < 64 ? 'home' : 'east'
}
