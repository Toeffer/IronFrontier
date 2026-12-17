import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'
import { spawn } from '../../src/core/terrain'
import { decode, encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'
import { logisticsMap, mapLayers, waypointHint, waypointList, type MapLayer } from '../../src/ui/logistics'

const fixture = (name: string) => readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../fixtures/saves', name), 'utf8')
const player = { x: 30, z: 30, yaw: 0 }

// 0.9.9-C (D-74): each layer is one group; a switched-off layer leaves nothing on the map.
it('Kartenlayer lassen sich einzeln abschalten', () => {
  const w = decode(fixture('v25-099-rail-signals.json')).world
  const all = logisticsMap(w, player, w.regionsUnlocked)
  for (const [layer] of mapLayers) {
    const shown = new Set<MapLayer>(mapLayers.map(([k]) => k).filter((k) => k !== layer))
    const svg = logisticsMap(w, player, w.regionsUnlocked, shown)
    expect(svg).not.toContain('data-layer="' + layer + '"')
  }
  for (const layer of ['rail', 'goods', 'deposits'] as const) expect(all).toContain('data-layer="' + layer + '"')
  expect(logisticsMap(w, player, w.regionsUnlocked, new Set())).toContain('data-vehicle')
})

it('Wegpunkte bleiben im Spielstand und werden nur geschrieben, wenn es welche gibt', () => {
  const w = new SessionWorld(false)
  expect(JSON.parse(encode(w, spawn)).waypoints).toBeUndefined()
  w.waypoints.push({ x: 40, z: 12, label: 'Wegpunkt 1' }, { x: 3, z: 50, label: 'Erzfeld <Nord>' })
  const loaded = decode(encode(w, spawn)).world
  expect(loaded.waypoints).toEqual(w.waypoints)
  expect(waypointList(loaded.waypoints)).toContain('Erzfeld &lt;Nord&gt;')
  const raw = JSON.parse(encode(w, spawn))
  raw.waypoints = Array.from({ length: 9 }, (_, i) => ({ x: i, z: 0, label: 'P' + i }))
  expect(() => decode(JSON.stringify(raw))).toThrow('Wegpunkt')
  raw.waypoints = [{ x: 96, z: 0, label: 'P' }]
  expect(() => decode(JSON.stringify(raw))).toThrow('Wegpunkt')
})

it('der HUD-Hinweis zeigt Richtung und Entfernung zum Wegpunkt', () => {
  const p = { x: 10, z: 20, label: 'Wegpunkt 1' }
  // Facing +z (yaw 0), a waypoint 80 m ahead points up; in the overhead view north is up.
  expect(waypointHint({ x: 42, z: 2, yaw: 0 }, p, false)).toBe('↑ Wegpunkt 1 · 80 m')
  expect(waypointHint({ x: 42, z: 82, yaw: Math.PI / 2 }, p, false)).toBe('● Wegpunkt 1 · erreicht')
  expect(waypointHint({ x: 2, z: 82, yaw: 0 }, p, true)).toBe('→ Wegpunkt 1 · 40 m')
})
