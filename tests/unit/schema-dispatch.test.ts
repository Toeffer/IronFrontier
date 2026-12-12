import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'
import { decode, encode } from '../../src/persistence/schema'

const saves = fileURLToPath(new URL('../fixtures/saves/', import.meta.url))
const load = (name: string) => readFileSync(join(saves, name), 'utf8')

it('D-51 Schema 11 wird auf 12 gehoben: Soll offen, Priorität 5, Log beginnt beim Spielstand', () => {
  const { world, pose } = decode(load('v11-100-rail-line.json'))
  expect(world.routes.length).toBeGreaterThan(0)
  for (const r of world.routes)
    expect([r.target, r.priority, r.created, r.log, r.logMinute]).toEqual([
      null,
      5,
      world.tick,
      new Array(16).fill(0),
      Math.floor(world.tick / 600),
    ])
  const saved = JSON.parse(encode(world, pose))
  expect(saved.schemaVersion).toBe(13)
  expect(Object.keys(saved.freight.routes[0])).toEqual([
    'id', 'source', 'destination', 'item', 'wait', 'locked', 'every', 'target', 'priority', 'created', 'log', 'logMinute',
  ])
  expect(decode(encode(world, pose)).world.routes).toEqual(world.routes)
})

it('D-51 nimmt gültige Soll- und Priorität-Werte an und lehnt jedes ungültige Feld ab', () => {
  const { world, pose } = decode(load('v11-100-rail-line.json'))
  const raw = JSON.parse(encode(world, pose))
  const ok = structuredClone(raw)
  Object.assign(ok.freight.routes[0], { target: 2400, priority: 9, created: 0, logMinute: 0 })
  expect(decode(JSON.stringify(ok)).world.routes[0]).toMatchObject({ target: 2400, priority: 9, created: 0, logMinute: 0 })
  const tick = world.tick
  const bad: Record<string, unknown>[] = [
    { priority: 0 },
    { priority: 10 },
    { priority: 1.5 },
    { target: 0 },
    { target: 2401 },
    { target: 1.5 },
    { log: new Array(15).fill(0) },
    { log: [-1, ...new Array(15).fill(0)] },
    { logMinute: Math.floor(tick / 600) + 1 },
    { created: tick + 1 },
    { created: -1 },
  ]
  for (const change of bad) {
    const o = structuredClone(raw)
    Object.assign(o.freight.routes[0], change)
    expect(() => decode(JSON.stringify(o)), JSON.stringify(change)).toThrow()
  }
})
