import { createHash } from 'node:crypto'
import { expect, it } from 'vitest'
import { bakeGroundMap, depositPatch, groundColourAt } from '../../src/rendering/groundmap'
import { CELL, deposits, fluidDeposits } from '../../src/core/terrain'

// 0.9.7-C1 (D-72): the concept ground colour map. Colours are linear 0..1, as conceptGround was.
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
const gap = ([cx, cz]: [number, number], x: number, z: number) =>
  Math.hypot(Math.max(cx * CELL - x, 0, x - (cx + 1) * CELL), Math.max(cz * CELL - z, 0, z - (cz + 1) * CELL))

it('die Bodenkarte ist deterministisch', () => {
  const hash = (b: Uint8Array) => createHash('sha256').update(b).digest('hex')
  expect(hash(bakeGroundMap())).toBe(hash(bakeGroundMap()))
})

it('die Talsohle am Spawn ist Gras mit mehr Grün als Rot', () => {
  const [r, g] = groundColourAt(126, 126)
  expect(g).toBeGreaterThan(r)
})

it('ein hoher Rand ist Fels: neutral und dunkler als das Talgras', () => {
  const [r, g, b] = groundColourAt(6, 200)
  expect(Math.abs(r - g)).toBeLessThan(0.08)
  expect(g).toBeLessThan(groundColourAt(126, 126)[1])
  expect(b).toBeGreaterThan(0)
})

it('das Zentrum eines festen Vorkommens hat seine Farbe', () => {
  const [cell] = deposits.filter((d) => d.item === 'iron_ore' && d.since === 1)[0].cells
  const colour = rgb(depositPatch.iron_ore!)
  const [r, g, b] = groundColourAt(cell[0] * CELL + 2, cell[1] * CELL + 2)
  for (const [i, v] of [r, g, b].entries()) expect(Math.abs(v - colour[i])).toBeLessThanOrEqual(0.08)
})

it('drei Meter neben jedem Vorkommen liegt keine Vorkommensfarbe', () => {
  const cells = deposits.flatMap((d) => d.cells.map((c) => [c, d.item] as const))
  // A point 3 m west of a cell at least 3 m from every other solid cell.
  const [cell, item] = cells.find(([c]) => cells.every(([o]) => o === c || gap(o, c[0] * CELL - 3, c[1] * CELL + 2) >= 3))!
  const x = cell[0] * CELL - 3,
    z = cell[1] * CELL + 2
  const colour = rgb(depositPatch[item]!)
  const away = groundColourAt(x, z)
  expect(away.some((v, i) => Math.abs(v - colour[i]) > 0.08)).toBe(true)
})

// 0.9.7-D (D-72): a water pool is wet inside its cells, shore-coloured 1 m out and neither 4 m out.
it('ein Wasserfeld ist innen nass, 1 m außen Ufer und 4 m außen keins von beiden', () => {
  const [cx, cz] = fluidDeposits.find((d) => d.fluid === 'water')!.cells[0]
  const [r, g, b] = groundColourAt(cx * CELL + 2, cz * CELL + 2)
  const wet = rgb('#4a4536'),
    shore = rgb('#9a8a68')
  for (const [i, v] of [r, g, b].entries()) expect(Math.abs(v - wet[i])).toBeLessThanOrEqual(0.08)
  const near = groundColourAt(cx * CELL - 1, cz * CELL + 2)
  for (const [i, v] of near.entries()) expect(Math.abs(v - shore[i])).toBeLessThanOrEqual(0.08)
  const far = groundColourAt(cx * CELL - 4, cz * CELL + 2)
  const isWet = far.every((v, i) => Math.abs(v - wet[i]) <= 0.08),
    isShore = far.every((v, i) => Math.abs(v - shore[i]) <= 0.08)
  expect(isWet || isShore).toBe(false)
})
