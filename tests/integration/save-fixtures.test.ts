import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { decode, encode } from '../../src/persistence/schema'

const dir = join(dirname(fileURLToPath(import.meta.url)), '../fixtures/saves')
const fixtures = {
  v1: 'v1-m7-running-factory.json',
  v2: 'v2-020-follow-up.json',
}
const golden = JSON.parse(
  readFileSync(join(dir, 'golden-10000-ticks.json'), 'utf8'),
) as Record<string, unknown>

type Raw = {
  schemaVersion: number
  tick: number
  buildings: { kind: string; slots: (string | null)[]; job: unknown; input: Record<string, number> }[]
  inventory: Record<string, number>
  delivered: Record<string, number>
  completedFollowUps?: string[]
  followUp?: { id: string; delivered: Record<string, number>; qualified: boolean } | null
}

function load(name: string) {
  return readFileSync(join(dir, name), 'utf8')
}

function summary(buildings: Raw['buildings']) {
  const kinds: Record<string, number> = {}
  for (const b of buildings) kinds[b.kind] = (kinds[b.kind] ?? 0) + 1
  return {
    kinds,
    beltItems: buildings
      .filter((b) => b.kind === 'belt' || b.kind === 'curve')
      .reduce((n, b) => n + b.slots.filter((s) => s !== null).length, 0),
    storageItems: buildings
      .filter((b) => b.kind === 'storage')
      .reduce((n, b) => n + Object.values(b.input).reduce((a, c) => a + c, 0), 0),
    jobs: buildings.filter((b) => b.job !== null).length,
  }
}

describe.each(Object.entries(fixtures))('Spielstand-Fixture %s', (key, name) => {
  const text = load(name)
  const raw = JSON.parse(text) as Raw

  it('wird geladen und stellt den Zustand wieder her', () => {
    const { world, pose } = decode(text)
    const restored = summary(world.sorted() as unknown as Raw['buildings'])
    const expected = summary(raw.buildings)
    expect(restored).toEqual(expected)
    expect(expected.jobs).toBeGreaterThan(0)
    expect(expected.beltItems).toBeGreaterThan(0)
    expect(expected.storageItems).toBeGreaterThan(0)
    expect(world.tick).toBe(raw.tick)
    expect(world.inventory).toEqual(raw.inventory)
    expect(world.delivered).toEqual(raw.delivered)
    expect(pose.x).toBe(126)
    if (key === 'v2') {
      expect(world.won).toBe(true)
      expect(world.completedFollowUps).toEqual(raw.completedFollowUps)
      expect(world.followUp?.id).toBe(raw.followUp?.id)
      expect(world.followUp?.delivered).toEqual(raw.followUp?.delivered)
      expect(world.followUp?.qualified).toBe(raw.followUp?.qualified)
      expect(world.followUp?.delivered.iron_plate).toBeGreaterThan(0)
    } else {
      expect(world.won).toBe(false)
      expect(world.followUp).toBeNull()
    }
  })

  it('ist deterministisch über 10.000 Ticks', () => {
    const run = () => {
      const { world, pose } = decode(text)
      for (let i = 0; i < 10000; i++) world.step()
      return encode(world, pose)
    }
    expect(run()).toBe(run())
  })

  it('entspricht nach 10.000 Ticks dem V0.2-Goldstand (ohne Versionsschlüssel)', () => {
    const { world, pose } = decode(text)
    for (let i = 0; i < 10000; i++) world.step()
    const state = JSON.parse(encode(world, pose))
    delete state.schemaVersion
    delete state.contentVersion
    delete state.terrainVersion
    expect(state).toEqual(golden[name])
  })
})

it('V0.1-Spielstand wird auf Schema 3 gehoben und behält seinen Zustand', () => {
  const { world, pose } = decode(load(fixtures.v1))
  const migrated = encode(world, pose)
  expect(JSON.parse(migrated).schemaVersion).toBe(3)
  // Beim ersten Laden ohne guide-Objekt ändert sich nur die Schlüsselreihenfolge, daher Objektvergleich.
  const again = decode(migrated)
  expect(JSON.parse(encode(again.world, again.pose))).toEqual(JSON.parse(migrated))
})

it.each(Object.entries(fixtures))('Spielstand %s: decode → encode → decode → encode ist byteweise stabil', (_key, name) => {
  const first = decode(load(name))
  const once = encode(first.world, first.pose)
  const second = decode(once)
  const twice = encode(second.world, second.pose)
  expect(once).toBe(twice)
})
