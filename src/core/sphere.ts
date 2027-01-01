// The round planet as plain maths (K1, D-114): no engine, no DOM, no clock.
//
// The sphere is covered by six charts, one around each axis. A chart is a stereographic map, so it keeps every angle:
// cells stay square on the whole planet and only their size changes, by the same factor in every direction (1 in the
// middle of a chart, 0.854 in the middle of a seam, 0.789 in the corner). Inside a chart the simulation counts x and z
// as on the flat map, with z towards north on the four charts round the equator.
//
// Chart metres are the metres of the simulation. A height is scaled like the cell below it, so a building keeps its shape.
export type Vec = [number, number, number]
type Axes = { u: Vec; up: Vec; v: Vec }

const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
// v × up = u in every chart: with north ahead x runs to the east. The game draws left-handed, the design lab right-handed;
// so the planet looks the same in both and no chart is mirrored against another.
const axes = (up: Vec, v: Vec): Axes => ({ u: cross(v, up), up, v })

// Four charts round the equator, then the north and the south pole.
export const FACES: readonly Axes[] = [
  axes([0, 0, 1], [0, 1, 0]),
  axes([1, 0, 0], [0, 1, 0]),
  axes([0, 0, -1], [0, 1, 0]),
  axes([-1, 0, 0], [0, 1, 0]),
  axes([0, 1, 0], [0, 0, -1]),
  axes([0, -1, 0], [0, 0, 1]),
]

/** Half the width of a chart in radii: the middle of a seam lies 45° from the middle of the chart. */
export const HALF_WIDTH = 2 * Math.tan(Math.PI / 8)

export type Spot = { face: number; x: number; z: number }

/** True size of one chart metre at this place. */
export const scaleAt = (radius: number, x: number, z: number) => 1 / (1 + (x * x + z * z) / (4 * radius * radius))

/** Chart metres → unit direction from the centre of the planet. */
export function directionOf(radius: number, face: number, x: number, z: number): Vec {
  const { u, up, v } = FACES[face],
    k = scaleAt(radius, x, z),
    a = (x * k) / radius,
    b = (z * k) / radius,
    c = 2 * k - 1
  return [0, 1, 2].map((i) => u[i] * a + up[i] * c + v[i] * b) as Vec
}

/** The chart a direction belongs to: the nearest axis. On a seam the first of the charts wins. */
export function faceOf(d: Vec): number {
  let best = 0
  for (let i = 1; i < FACES.length; i++) if (dot(d, FACES[i].up) > dot(d, FACES[best].up) + 1e-12) best = i
  return best
}

/** Direction of any length → chart metres; `face` asks for the place in that chart even beyond its seam. */
export function spotOf(radius: number, d: Vec, face = faceOf(d)): Spot {
  const length = Math.hypot(...d),
    { u, up, v } = FACES[face],
    k = (2 * radius) / (length + dot(d, up))
  return { face, x: dot(d, u) * k, z: dot(d, v) * k }
}

/** Whether the place lies inside its own chart and not beyond a seam; margin in chart metres. */
export function onFace(radius: number, x: number, z: number, margin = 0): boolean {
  // The seam to the chart at +x is the circle round (-2R, 0) with radius 2√2 R.
  const far = 2 * Math.SQRT2 * radius - margin,
    a = Math.abs(x) + 2 * radius,
    b = Math.abs(z) + 2 * radius
  return a * a + z * z <= far * far && b * b + x * x <= far * far
}

/** Chart place and height → point in true metres round the centre of the planet. */
export function pointOf(radius: number, face: number, x: number, h: number, z: number): Vec {
  const r = radius + h * scaleAt(radius, x, z)
  return directionOf(radius, face, x, z).map((c) => c * r) as Vec
}

/** The axes of a chart at a place: unit vectors along x, up and z. They stand at right angles everywhere. */
export function frameAt(radius: number, face: number, x: number, z: number): Axes {
  const { u, up, v } = FACES[face],
    k = scaleAt(radius, x, z),
    p = x / radius,
    q = z / radius,
    // Derivative of directionOf along x and z, divided by the scale.
    along = (a: number, b: number, c: number) => [0, 1, 2].map((i) => u[i] * a + up[i] * c + v[i] * b) as Vec
  return {
    u: along(1 - (k * p * p) / 2, (-k * p * q) / 2, -k * p),
    up: directionOf(radius, face, x, z),
    v: along((-k * p * q) / 2, 1 - (k * q * q) / 2, -k * q),
  }
}

/** Way along the ground between two directions, in true metres. */
export function distance(radius: number, a: Vec, b: Vec): number {
  return radius * Math.atan2(Math.hypot(...cross(a, b)), dot(a, b))
}

/**
 * Steps over a seam: the same place in the chart it belongs to, and the turn from the old chart to the new one
 * (add it to a yaw, which runs from z towards x). Null while the place is still on its chart.
 */
export function crossSeam(radius: number, at: Spot): (Spot & { turn: number }) | null {
  const d = directionOf(radius, at.face, at.x, at.z),
    face = faceOf(d)
  if (face === at.face) return null
  const spot = spotOf(radius, d, face)
  return { ...spot, turn: turnBetween(radius, at, spot) }
}
/** What a look straight ahead gains in yaw between two places close together, so that it goes on along a great circle. */
export function turnBetween(radius: number, from: Spot, to: Spot): number {
  const ahead = frameAt(radius, from.face, from.x, from.z).v,
    next = frameAt(radius, to.face, to.x, to.z)
  return Math.atan2(dot(ahead, next.u), dot(ahead, next.v))
}

/**
 * Where a chart place is seen from another one: metres along the axes of the eye's place, in units of its cells. The
 * shader does the same (see rendering/bend.ts); near the eye it leaves every length as it is.
 */
export function seenFrom(radius: number, eye: Spot, at: Spot, h: number): Vec {
  const f = frameAt(radius, eye.face, eye.x, eye.z),
    p = pointOf(radius, at.face, at.x, h, at.z),
    k = scaleAt(radius, eye.x, eye.z)
  return [dot(p, f.u) / k, (dot(p, f.up) - radius) / k, dot(p, f.v) / k]
}

/** The other way round: what stands at this point of the eye's picture, as a chart place with its height. */
export function placeSeen(radius: number, eye: Spot, seen: Vec): Spot & { h: number } {
  const f = frameAt(radius, eye.face, eye.x, eye.z),
    k = scaleAt(radius, eye.x, eye.z),
    p = [0, 1, 2].map((i) => f.u[i] * seen[0] * k + f.up[i] * (radius + seen[1] * k) + f.v[i] * seen[2] * k) as Vec,
    r = Math.hypot(...p),
    spot = spotOf(radius, p.map((c) => c / r) as Vec)
  return { ...spot, h: (r - radius) / scaleAt(radius, spot.x, spot.z) }
}

// ---------------------------------------------------------------------------
// Atlas: the six charts side by side on one flat map, three in a row, so that the simulation knows a single x and z.
// Every chart lies in the middle of a square tile; what is left of the tile beyond the seams belongs to nobody.
// ---------------------------------------------------------------------------
const COLUMNS = 3

/** Side of a tile in cells: the widest place of a chart and two cells of edge. */
export const tileSide = (radius: number, cell: number) => 2 * (Math.ceil((HALF_WIDTH * radius) / cell) + 2)

/** Atlas metres → chart metres; side is the side of a tile in metres. Null outside the six tiles. */
export function atlasSpot(side: number, x: number, z: number): Spot | null {
  const i = Math.floor(x / side),
    j = Math.floor(z / side)
  if (!(i >= 0 && i < COLUMNS && j >= 0 && j < FACES.length / COLUMNS)) return null
  return { face: j * COLUMNS + i, x: x - (i + 0.5) * side, z: z - (j + 0.5) * side }
}

/** Chart metres → atlas metres. */
export const atlasPlace = (side: number, { face, x, z }: Spot) => ({
  x: ((face % COLUMNS) + 0.5) * side + x,
  z: (Math.floor(face / COLUMNS) + 0.5) * side + z,
})
