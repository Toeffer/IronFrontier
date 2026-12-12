// Cell bounds are inclusive. The ridge at x 64 (256 m) separates the regions; each half of the pass belongs to its side (D-48).
// The arrival cell is where a fast travel puts the player (D-61); it lies on open buildable ground.
export const regions = {
  home: { label: 'Werk', x0: 0, x1: 63, z0: 0, z1: 63, arrival: { x: 31, z: 31 } },
  east: { label: 'Ostregion', x0: 64, x1: 95, z0: 0, z1: 63, arrival: { x: 72, z: 31 } },
} as const
export type Region = keyof typeof regions
export const regionIds = Object.keys(regions) as Region[]
// System and body are fixed until V2.0 (D-48, D-61).
export const world = { system: 'heimat', body: 'grenzwelt' } as const
export const worldLabels = { system: 'Heimatsystem', body: 'Grenzwelt' } as const
export function regionOf(x: number): Region {
  return x <= regions.home.x1 ? 'home' : 'east'
}
export function addressOf(x: number, z: number) {
  const region = regionIds.find((r) => x >= regions[r].x0 && x <= regions[r].x1 && z >= regions[r].z0 && z <= regions[r].z1)
  return { system: world.system, body: world.body, region: region ?? regionOf(x) }
}
