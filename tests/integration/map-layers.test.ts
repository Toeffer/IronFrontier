import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'
import { spawn } from '../../src/core/terrain'
import { LEGACY_WORLD, createWorldSpec } from '../../src/core/world-spec'
import { decode, encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'
import { logisticsMap, mapCell, mapLayers, waypointHint, waypointList, type MapLayer } from '../../src/ui/logistics'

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

// V0.10 A11: Die Karte zeichnet im Maß der Welt (viewBox 0 0 width depth, Einheiten = Felder). Auf 128 × 96
// liegen Ecken und Mitte weder gespiegelt (x/z vertauscht) noch abgeschnitten an der alten 96er-Kante.
const grid = createWorldSpec({ width: 128, depth: 96, seed: 7, generator: 'testflat', generatorVersion: 0, layout: 'testgrid' })

it('A11: die Karte der 128 × 96-Testwelt hält Ecken und Mitte an ihrem Platz', () => {
  const w = new SessionWorld(false, 'legacy', grid)
  w.guide.enabled = false
  w.researched = ['regional_mapping']
  w.waypoints.push({ x: 0, z: 0, label: 'SW' }, { x: 64, z: 48, label: 'Mitte' }, { x: 127, z: 95, label: 'NO' })
  const svg = logisticsMap(w, { x: 0.5, z: 0.5, yaw: 0 }, w.regionsUnlocked)
  expect(svg).toContain('viewBox="0 0 128 96"')
  expect(svg).toContain('<rect width="128" height="96" fill="#2b3134"/>')
  // D-97: Norden (+z) liegt oben; Beschriftungen sind zurückgedreht.
  expect(svg).toContain('<g transform="translate(0 96) scale(1 -1)">')
  expect(svg).not.toMatch(/<text (?!transform="translate\([^)]*\) scale\(1 -1\)")/)
  // Wegpunktmarken in Feldern: cx = x + 0,5, cy = z + 0,5 — nicht vertauscht, nicht verschoben.
  expect(svg).toContain('cx="0.5" cy="0.5"')
  expect(svg).toContain('cx="64.5" cy="48.5"')
  expect(svg).toContain('cx="127.5" cy="95.5"')
  // Regionsrahmen aus der Testtabelle: Werk 0–63/0–47, Osten 64–127/0–47, Norden ab z 48 über die volle Breite.
  expect(svg).toContain('x="0" y="0" width="64" height="48"')
  expect(svg).toContain('x="64" y="0" width="64" height="48"')
  expect(svg).toContain('x="0" y="48" width="128" height="48"')
  // Gemeinsame Umrechnung für Klick und Darstellung: derselbe Kartenpunkt (Felder) wird zur Zelle.
  expect(mapCell(grid, 0.2, 0.2)).toEqual({ x: 0, z: 0 })
  expect(mapCell(grid, 64.9, 47.9)).toEqual({ x: 64, z: 47 })
  expect(mapCell(grid, 127.9, 95.9)).toEqual({ x: 127, z: 95 })
  expect(mapCell(grid, 128, 0)).toBeNull()
  expect(mapCell(grid, 0, 96)).toBeNull()
  expect(mapCell(LEGACY_WORLD, 96, 0)).toBeNull()
})

it('A11: Wegpunktliste und HUD-Hinweis rechnen mit dem Zellmaß der Welt', () => {
  const p = { x: 127, z: 48, label: 'Wegpunkt 1' }
  expect(waypointList([p], grid)).toContain('508 m, 192 m')
  // Vom Westrand auf Höhe des Wegpunkts (194 m): 508 m nach Osten, nicht gespiegelt nach Süden.
  expect(waypointHint({ x: 2, z: 194, yaw: 0 }, p, true, grid)).toBe('→ Wegpunkt 1 · 508 m')
  expect(waypointHint({ x: 2, z: 194, yaw: 0 }, p, false, grid)).toBe('→ Wegpunkt 1 · 508 m')
})
