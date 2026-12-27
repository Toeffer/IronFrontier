import { expect, it } from 'vitest'
import { spawnPose } from '../../src/core/terrain-access'
import { catalog, cityLimits, limits, type Kind } from '../../src/data/catalog'
import { decode, encode } from '../../src/persistence/schema'
import { WORLD_GENERATOR_VERSION } from '../../src/core/world-terrain'
import { why } from '../../src/app/build-actions'
import { entryBytes, saveReserve } from '../../src/simulation/world'
import { civilizationRun } from '../fixtures/civilization-run'
import { loadWorld } from '../fixtures/load-world'

// D-103 (G5): Zivilisationswelten der zweiten Runde tragen 8.192 Gebäude; alle anderen Welten behalten 4.096.
it('eine laufende Großfabrik über 4.096 Gebäuden speichert, lädt und läuft gleich weiter', () => {
  const w = loadWorld(4300)
  expect(w.buildings.size).toBeGreaterThan(limits.buildings)
  for (let i = 0; i < 600; i++) w.step()
  const machines = [...w.buildings.values()].filter((b) => b.kind === 'smelter' || b.kind === 'constructor')
  expect(machines.filter((b) => w.status(b) === 'Arbeitet').length).toBeGreaterThan(machines.length * 0.9)
  const raw = encode(w, { ...spawnPose(w.spec), yaw: 0, pitch: 0 }),
    loaded = decode(raw).world
  expect(loaded.buildings.size).toBe(w.buildings.size)
  // Die Platzprüfung rechnet mit der wirklichen Größe, nicht mit vollen Lagern in jedem Gebäude.
  const listed = JSON.stringify(JSON.parse(raw).buildings).length
  expect(w.saveBytes()).toBeGreaterThan(listed * 0.8)
  expect(w.saveBytes()).toBeLessThan(listed * 1.2)
  for (let i = 0; i < 100; i++) {
    w.step()
    loaded.step()
  }
  expect(loaded.inventory).toEqual(w.inventory)
  expect([...loaded.buildings.values()].map((b) => b.output)).toEqual([...w.buildings.values()].map((b) => b.output))
}, 120_000)

it('die Grenze gilt je Welt, und die Meldung nennt die richtige Zahl', () => {
  const { w } = civilizationRun('standard'),
    old = civilizationRun('standard', WORLD_GENERATOR_VERSION).w
  expect(w.bounds).toBe(cityLimits)
  expect(old.bounds).toBe(limits)
  expect(w.room(cityLimits.buildings, 0)).toBe('ok')
  expect(w.room(cityLimits.buildings + 1, 0)).toBe('full')
  expect(old.room(limits.buildings + 1, 0)).toBe('full')
  expect(why(w, 'full')).toContain('Höchstens 8192')
  expect(why(old, 'full')).toContain('Höchstens 4096')
  // Selbst 8.192 Gebäude mit den größten denkbaren Einträgen passen in die Dateigrenze: Was gebaut ist, lädt immer.
  const largest = Math.max(...(Object.keys(catalog) as Kind[]).map(entryBytes))
  expect(cityLimits.buildings * largest + saveReserve).toBeLessThanOrEqual(cityLimits.saveBytes)
})
