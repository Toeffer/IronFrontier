import { base } from './sockel.mjs'
const B = base(2, [0, 1], [1], [0]), rad = Math.PI / 180
const spool = (R, cx, cy, cz, plane, n, r) => Array.from({ length: n }, (_, i) => { const a = (i / n) * 360 * rad, u = Math.cos(a) * R, v = Math.sin(a) * R; return ['s', cx + (plane === 'xz' ? u : 0), cy + (plane === 'yz' ? u : 0), cz + v, r, i % 3 ? 'd' : 'g'] })
export default [
  ['Rad: stehendes Magazin', [...B, ['a', 0, 0.6, 4.4, 3.2, 0.34, 105, 435, 'xz'], ['a', 0, 1.7, 4.4, 3.2, 0.34, 105, 435, 'xz'], ...spool(3.2, 0, 1.15, 4.4, 'xz', 12, 0.5), ['t', [[0, 0.4, 4.4], [0, 2.2, 4.4]], 0.6, 'r'], ['b', 0, 2.2, 0, 1.4, 0.7, 4.8, 'w'], ['b', 0, -0.6, 0, 5, 1.4, 1.2, 'd']]],
  ['Orgel: Rollentürme', [...B, ...[-2.4, -1.2, 0, 1.2, 2.4].flatMap((x, i) => [['c', x, 1.6, 0, 0.5, 4.2 + 2.6 * Math.sin((i + 0.6) * 0.75), 0.5, i % 2 ? 'w' : 'g'], ['c', x, 1.6, 4.2 + 2.6 * Math.sin((i + 0.6) * 0.75), 0.6, 0.3, 'r']]), ['b', 0, -0.8, 0, 5.4, 1.6, 1.4, 'd']]],
  ['Fächer: Karten', [...B, ...[-50, -30, -10, 10, 30, 50].map((a) => ['t', [[0, 1.0, 0.8], [Math.sin(a * rad) * 6.5, 1.0, 0.8 + Math.cos(a * rad) * 6.5]], 0.5, 0.85, a % 20 ? 'g' : 'w']), ['s', 0, 1.0, 0.8, 1.1, 'r'], ['b', 0, -1, 0, 5, 1.6, 1.2, 'd']]],
]
