// Shared blocks: stepped foundation, inlets and outlets of a 2 x 2 or 3 x 3 building.
export const row = (n, u) => -(n - 1) * 2 + 4 * u - 0.55
export const base = (n, ins, outs, front = []) => {
  const e = n * 2 - 0.4
  return [
    ['b', 0, 0, 0, e * 1.7, e * 1.6, 0.15, 's'],
    ...ins.map((u) => ['b', -n * 2 + 0.75, row(n, u), 0, 1.2, 1.2, 1.1, 'w']),
    ...outs.map((u) => ['b', n * 2 - 0.75, row(n, u), 0, 1.2, 1.2, 1.1, 'w']),
    ...front.map((v) => ['b', row(n, v) + 0.55, -n * 2 + 0.75, 0, 1.2, 1.2, 1.1, 'w']),
  ]
}
