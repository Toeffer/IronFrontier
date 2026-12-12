// Cell bounds are inclusive. The ridge at x 64 (256 m) separates home and east; the ridge at z 64 (256 m) separates the north (D-62).
// The arrival cell is where a fast travel puts the player (D-61); it lies on open buildable ground.
export const regions = {
  home: { label: 'Werk', x0: 0, x1: 63, z0: 0, z1: 63, arrival: { x: 31, z: 31 } },
  east: { label: 'Ostregion', x0: 64, x1: 95, z0: 0, z1: 63, arrival: { x: 72, z: 31 } },
  north: { label: 'Nordregion', x0: 0, x1: 95, z0: 64, z1: 95, arrival: { x: 31, z: 74 } },
} as const
export type Region = keyof typeof regions
export const regionIds = Object.keys(regions) as Region[]
// V0.9 (D-62): the north stays locked until regional_mapping is researched.
export const startRegions: Region[] = ['home', 'east']
// System and body are fixed until V2.0 (D-48, D-61).
export const world = { system: 'heimat', body: 'grenzwelt' } as const
export const worldLabels = { system: 'Heimatsystem', body: 'Grenzwelt' } as const
// Pass halves belong to their side: z 64 and above is the north, then the ridge at x 64 splits home and east.
export function regionOf(x: number, z: number): Region {
  if (z >= regions.north.z0) return 'north'
  return x <= regions.home.x1 ? 'home' : 'east'
}
// A fast travel needs an unlocked target that is not the current region (D-61, D-62).
export function canTravel(unlocked: readonly Region[], current: Region, target: Region) {
  return unlocked.includes(target) && target !== current
}
export function addressOf(x: number, z: number) {
  const region = regionIds.find((r) => x >= regions[r].x0 && x <= regions[r].x1 && z >= regions[r].z0 && z <= regions[r].z1)
  return { system: world.system, body: world.body, region: region ?? regionOf(x, z) }
}
