import { base } from './sockel.mjs'
const B = base(2, [], []), R = Math.PI / 180
const circle = (n, a0, a1, f) => Array.from({ length: n }, (_, i) => f((a0 + ((a1 - a0) * i) / (n - 1)) * R, i)).flat()
export default [
  ['Steinkreis: Säulen', [...B, ...circle(9, -60, 240, (a, i) => [['c', Math.cos(a) * 2.8, Math.sin(a) * 2.8, 0, 0.62, 4.6 + 2.0 * Math.sin((i / 8) * Math.PI), 0.55, 'w'], ['c', Math.cos(a) * 2.8, Math.sin(a) * 2.8, 4.6 + 2.0 * Math.sin((i / 8) * Math.PI), 0.4, 0.5, 'r']]), ['c', 0, 0, 0, 1.1, 0.8, 'd'], ['s', 0, 0, 2.6, 1.1, 'b']]],
  ['Schwungringe', [...B, ...[1.2, 2.9, 4.6].map((z) => ['a', 0, 0, z, 2.5, 0.65, 20 + z * 40, 350 + z * 40, 'xy']), ['c', 0, 0, 0, 0.6, 6, 'd'], ['c', 0, 0, 6, 0.8, 0.6, 'r']]],
  ['Klingen: Fächer', [...B, ...[-40, -24, -8, 8, 24, 40].map((a) => ['b', Math.sin(a * R) * 2.6, 0, 0.6, 0.5, 4.2, 5.6, 0, -a, 'w']), ['b', 0, 0, 0, 4, 4.4, 0.9, 'd']]],
]
