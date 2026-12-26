import { base } from './sockel.mjs'
const B = base(2, [0, 1], [1], [0]), helix = (R, z0, z1, n, a0 = 0) => Array.from({ length: 81 }, (_, k) => { const a = a0 + (k / 80) * n * 2 * Math.PI; return [Math.cos(a) * R, Math.sin(a) * R, z0 + ((z1 - z0) * k) / 80] })
export default [
  ['Kugel mit Wendelrutsche', [...B, ['s', 0, 0, 6.0, 2.0, 'b'], ['a', 0, 0, 6.0, 2.15, 0.16, 20, 340, 'xy'], ['c', 0, 0, 0, 0.55, 4.2, 'd'], ['t', helix(1.9, 1.2, 4.2, 2.0), 0.42, 'r'], ['c', 0, 0, 7.9, 0.7, 0.6, 'w']]],
  ['Wendelturm', [...B, ['c', 0, 0, 0, 0.7, 7.6, 'w'], ['t', helix(2.3, 1.0, 7.0, 3.2), 0.48, 'r'], ['c', 0, 0, 7.4, 1.5, 0.6, 'w']]],
  ['Karussellpresse', [...B, ['c', 0, 0, 0, 2.6, 1.4, 'd'], ['c', 0, 0, 1.4, 0.8, 4.6, 'w'], ['c', 0, 0, 4.8, 2.9, 0.9, 2.2, 'w'], ...[0, 60, 120, 180, 240, 300].map((a) => ['c', Math.cos(a / 57.3) * 2, Math.sin(a / 57.3) * 2, 2.4, 0.4, 2.4, 'r'])]],
]
