import { registerPlanet, unpackGround } from '../core/planet-ground'

/** Grounds of the round planets that come with the game (D-114). Without its file a planet is not offered; the flat maps go on. */
const FILES = ['planet/2.bin.gz']

async function read(file: string) {
  // The menu waits for this file, so a stalled connection must end.
  const answer = await fetch(file, { signal: AbortSignal.timeout(30_000) })
  if (!answer.ok) throw Error(file + ': ' + answer.status)
  let bytes = new Uint8Array(await answer.arrayBuffer())
  // Some servers unpack .gz files on their own.
  if (bytes[0] === 0x1f && bytes[1] === 0x8b)
    bytes = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
  registerPlanet(unpackGround(bytes))
}

/** False if a ground is missing. */
export async function loadPlanets() {
  const failed = (await Promise.allSettled(FILES.map(read))).filter((r) => r.status === 'rejected')
  for (const r of failed) console.warn('Planetendaten nicht geladen', r.reason)
  return !failed.length
}
