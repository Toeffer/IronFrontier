import { describe, expect, it } from 'vitest'
import { crossSeam, directionOf, distance, faceOf, FACES, frameAt, HALF_WIDTH, onFace, placeSeen, pointOf, scaleAt, seenFrom, spotOf, type Vec } from '../../src/core/sphere'

const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
// Evenly spread directions, without the ones that fall exactly on a seam.
const around = Array.from({ length: 2000 }, (_, i): Vec => {
  const y = 1 - (2 * (i + 0.5)) / 2000,
    r = Math.sqrt(1 - y * y),
    a = i * Math.PI * (3 - Math.sqrt(5))
  return [Math.cos(a) * r, y, Math.sin(a) * r]
})

// The radius comes from the data of the planet: everything holds for a small and a large one.
describe.each([1304, 1630])('Kugel mit Radius %i m', (R) => {
  it('findet von jeder Richtung in die Karte und zurück', () => {
    for (const d of [...around, ...FACES.map((f) => f.up)]) {
      const s = spotOf(R, d)
      expect(onFace(R, s.x, s.z, -1e-6)).toBe(true)
      directionOf(R, s.face, s.x, s.z).forEach((c, i) => expect(c).toBeCloseTo(d[i], 12))
    }
  })

  it('hält die Zellen überall quadratisch: Achsen stehen senkrecht, beide Seiten sind gleich lang', () => {
    for (const d of around) {
      const s = spotOf(R, d),
        f = frameAt(R, s.face, s.x, s.z)
      expect(Math.abs(dot(f.u, f.v)) + Math.abs(dot(f.u, f.up)) + Math.abs(dot(f.v, f.up))).toBeLessThan(1e-12)
      const here = pointOf(R, s.face, s.x, 0, s.z),
        side = (dx: number, dz: number) => Math.hypot(...pointOf(R, s.face, s.x + dx, 0, s.z + dz).map((c, i) => c - here[i])),
        k = scaleAt(R, s.x, s.z)
      expect(side(4, 0) / 4).toBeCloseTo(k, 2)
      expect(side(0, 4) / 4).toBeCloseTo(k, 2)
      expect(k).toBeGreaterThan(0.788)
    }
  })

  // East, up and north as the design lab has them: every chart turns the same way, so none is mirrored against another.
  it('kennt keine gespiegelte Karte', () => {
    for (const { u, up, v } of FACES) {
      const c: Vec = [u[1] * up[2] - u[2] * up[1], u[2] * up[0] - u[0] * up[2], u[0] * up[1] - u[1] * up[0]]
      expect(dot(c, v)).toBe(-1)
    }
  })

  it('wechselt an der Naht die Karte ohne Sprung: gleicher Ort, gleiche Größe, gleiche Blickrichtung', () => {
    const half = HALF_WIDTH * R
    for (let face = 0; face < 6; face++)
      for (const [x, z] of [[half, 0], [-half, 0], [0, half], [0, -half], [half * 0.95, half * 0.4], [-half * 0.6, half * 0.97]]) {
        // Just beyond the seam.
        let t = 1
        while (onFace(R, x * t, z * t)) t += 1e-4
        while (!onFace(R, x * t, z * t, 1)) t -= 1e-5
        t += 2 / half
        const at = { face, x: x * t, z: z * t },
          next = crossSeam(R, at)!
        expect(next.face).not.toBe(face)
        expect(distance(R, directionOf(R, face, at.x, at.z), directionOf(R, next.face, next.x, next.z))).toBeLessThan(1e-6)
        expect(scaleAt(R, next.x, next.z) / scaleAt(R, at.x, at.z)).toBeCloseTo(1, 2)
        // One metre straight ahead leads to the same place in both charts.
        const a = directionOf(R, face, at.x, at.z + 1),
          b = directionOf(R, next.face, next.x + Math.sin(next.turn), next.z + Math.cos(next.turn))
        expect(distance(R, a, b)).toBeLessThan(0.01)
        expect(crossSeam(R, next)).toBeNull()
      }
  })

  it('misst Wege entlang der Oberfläche', () => {
    expect(distance(R, [0, 0, 1], [0, 1, 0])).toBeCloseTo((Math.PI / 2) * R, 6)
    expect(distance(R, [0, 1, 0], [0, -1, 0])).toBeCloseTo(Math.PI * R, 6)
    expect(distance(R, directionOf(R, 0, 10, 0), directionOf(R, 0, 14, 0))).toBeCloseTo(4, 3)
  })

  it('zeigt die Nähe unverzerrt und die Ferne unter dem Horizont, auch über die Naht', () => {
    for (const d of around.filter((_, i) => i % 40 === 0)) {
      const eye = spotOf(R, d),
        near = seenFrom(R, eye, { ...eye, x: eye.x + 3, z: eye.z + 4 }, 2)
      expect(near[0]).toBeCloseTo(3, 1)
      expect(near[1]).toBeCloseTo(2, 1)
      expect(near[2]).toBeCloseTo(4, 1)
      // The other side of the planet, whichever chart it lies on.
      const down = seenFrom(R, eye, spotOf(R, d.map((c) => -c) as Vec), 0)
      expect(down[1]).toBeCloseTo((-2 * R) / scaleAt(R, eye.x, eye.z), 6)
    }
  })

  it('findet von jedem Punkt des Bildes zurück zum Ort auf der Karte, auch über die Naht', () => {
    for (const d of around) {
      const eye = spotOf(R, d),
        k = scaleAt(R, eye.x, eye.z)
      for (const seen of [[3, 1.2, -7], [0, 9, 0], [210, -14, 160]] as Vec[]) {
        const at = placeSeen(R, eye, seen),
          again = seenFrom(R, eye, at, at.h)
        expect(Math.hypot(...again.map((c, i) => c - seen[i])) * k).toBeLessThan(1e-6)
        expect(onFace(R, at.x, at.z, -1e-6)).toBe(true)
      }
    }
  })
  it('rechnet die Grenze der Karte wie die nächste Achse', () => {
    for (const d of around) {
      const face = faceOf(d)
      for (let other = 0; other < 6; other++) {
        if (dot(d, FACES[other].up) < -0.5) continue
        const s = spotOf(R, d, other)
        expect(onFace(R, s.x, s.z)).toBe(other === face)
      }
    }
  })
})
