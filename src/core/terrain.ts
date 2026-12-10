export const SEED = 9146,
  SIZE = 64,
  CELL = 4
export const station = { x: 29, z: 31 }
export const spawn = { x: 126, y: 1.75, z: 126, yaw: -1.6, pitch: 0.06 }
export type Pose = typeof spawn
export function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
export function ore(x: number, z: number) {
  if (z !== 30 && z !== 31) return null
  return x === 24 ? ('iron_ore' as const) : x === 38 ? ('copper_ore' as const) : null
}
export function buildable(x: number, z: number) {
  return (
    Number.isInteger(x) &&
    Number.isInteger(z) &&
    x >= 7 &&
    z >= 7 &&
    x <= 56 &&
    z <= 56 &&
    (x !== station.x || z !== station.z)
  )
}
export function vertexHeight(x: number, z: number) {
  const rim = Math.max(0, 28 - Math.min(x, z, 256 - x, 256 - z))
  return rim * (0.36 + 0.14 * Math.sin(x * 0.073) + 0.13 * Math.cos(z * 0.085))
}
export function ground(x: number, z: number) {
  const a = Math.floor(x / 4) * 4,
    b = Math.floor(z / 4) * 4,
    u = (x - a) / 4,
    v = (z - b) / 4
  const h = vertexHeight(a, b),
    j = vertexHeight(a + 4, b),
    k = vertexHeight(a, b + 4),
    l = vertexHeight(a + 4, b + 4)
  return u + v <= 1 ? h + (j - h) * u + (k - h) * v : l + (k - l) * (1 - u) + (j - l) * (1 - v)
}
export function props(seed: number) {
  const rand = random(seed)
  return Array.from({ length: 540 }, () => {
    const x = rand() * 256,
      z = rand() * 256,
      size = 0.65 + rand() * 1.25,
      angle = rand() * 6.28,
      tree = rand() > 0.26
    return { x, z, size, angle, tree }
  }).filter((p) => Math.min(p.x, p.z, 256 - p.x, 256 - p.z) < 24)
}
