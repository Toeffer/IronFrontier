import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { NO_WATER, registerPlanet, unpackGround, type PlanetGround } from '../../src/core/planet-ground'
import { tileSide } from '../../src/core/sphere'
import { createWorldSpec } from '../../src/core/world-spec'

/** The ground of Planet 2 as the game ships it. */
export const planet2 = () => unpackGround(new Uint8Array(gunzipSync(readFileSync('public/planet/2.bin.gz'))))

/** A small planet of gentle hills with a sea on one side of every chart, to show that no number belongs to Planet 2. */
export function smallPlanet(radius = 400, version = 99): PlanetGround {
  const cell = 4,
    side = tileSide(radius, cell),
    width = 3 * side,
    depth = 2 * side,
    sea = (x: number) => (x % side) < side * 0.2,
    heights = new Int16Array((width + 1) * (depth + 1)),
    water = new Int16Array(width * depth).fill(NO_WATER),
    biome = new Uint8Array(width * depth)
  for (let z = 0; z <= depth; z++)
    for (let x = 0; x <= width; x++) heights[z * (width + 1) + x] = sea(x) ? -200 : Math.round(150 + 100 * Math.sin(x / 9) * Math.cos(z / 11))
  for (let i = 0; i < width * depth; i++)
    if (sea(i % width)) {
      water[i] = 0
      biome[i] = 2
    } else biome[i] = (i % width) % side > side * 0.7 ? 1 : 0
  return {
    version, planet: 9, radius, side, biomes: ['anger', 'hochland', 'see'], grounds: ['wiese'], lab: 'test',
    spawn: { x: Math.floor(side / 2), z: Math.floor(side / 2) }, heights, water, biome, ground: new Uint8Array(width * depth),
  }
}
export const planetSpec = (g: PlanetGround, seed = 27, layout = 'planet') => {
  registerPlanet(g)
  return createWorldSpec({ width: 3 * g.side, depth: 2 * g.side, seed, generator: 'planet', generatorVersion: g.version, layout })
}
