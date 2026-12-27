import { base } from './sockel.mjs'
const B = base(3, [0], [0]), R = Math.PI / 180, ring = (n, f, a0 = 0) => Array.from({ length: n }, (_, i) => f((a0 + (i * 360) / n) * R, i)).flat()
export default [
  ['Käfig aus zwölf Zähnen um die Sonne', [...B, ['s', 0, 0.4, 5.4, 2.3, 1, 'b'], ...ring(12, (a) => [['t', [[Math.cos(a) * 4.9, 0.4 + Math.sin(a) * 4.7, 0], [Math.cos(a) * 5.2, 0.4 + Math.sin(a) * 5.0, 4.0], [Math.cos(a) * 3.9, 0.4 + Math.sin(a) * 3.8, 7.6], [Math.cos(a) * 1.7, 0.4 + Math.sin(a) * 1.6, 9.8]], 0.55, 0.2, 'w']], 15), ['c', 0, 0.4, 0, 2.6, 2.6, 1.4, 'd'], ['c', 0, 0.4, 8.4, 1.0, 2.0, 0.6, 'r']]],
  ['Sanduhr', [...B, ['c', 0, 0.4, 0, 4.9, 5.2, 2.2, 'w'], ['c', 0, 0.4, 5.2, 2.25, 0.8, 'b'], ['c', 0, 0.4, 6.0, 2.2, 4.6, 4.0, 'w'], ['c', 0, 0.4, 10.6, 4.0, 0.3, 'r']]],
  ['Drei Schalen, halb im Boden', [...B, ['s', 0, 0.4, 2.0, 4.8, 1.0, 'w'], ['c', 0, 0.4, 5.9, 2.9, 0.4, 'r'], ['c', 0, 0.4, 6.3, 1.4, 3.0, 'b'], ['c', 0, 0.4, 9.3, 2.0, 0.6, 1.2, 'w'], ...ring(3, (a) => [['b', Math.cos(a) * 4.7, 0.4 + Math.sin(a) * 4.7, 0, 1.0, 1.0, 7.4, (a / R), 'w']], 30)]],
]
