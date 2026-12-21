import { expect, it } from 'vitest'
import { deposits } from '../../src/core/terrain-access'
import { WORLD_GENERATOR_VERSION } from '../../src/core/world-terrain'
import { createWorldSpec, type WorldSpec } from '../../src/core/world-spec'
import { decode, encode, MAX_BYTES } from '../../src/persistence/schema'
import { startTrip } from '../../src/simulation/exploration-trip'
import { Exploration } from '../../src/simulation/exploration'
import { SessionWorld } from '../../src/simulation/objectives'
import { spawnPose } from '../../src/core/terrain-access'

// V0.10 G04: Erkundung im Spielstand (Schema 28 nach D-82) — Aufdeckung als Zellenläufe, beprobte Lagerstätten-IDs,
// Wegpunkte wie bisher; nur Abweichungen werden geschrieben, unmögliche Werte abgelehnt, alte Stände starten mit der
// Startfläche und der gespeicherten Spielerposition.
const worldSpec = (width = 128, depth = 96, seed = 7): WorldSpec =>
  createWorldSpec({ width, depth, seed, generator: 'world', generatorVersion: WORLD_GENERATOR_VERSION, layout: 'testgrid' })
const cm = 4
function session(spec = worldSpec()) {
  const w = new SessionWorld(true, 'industrial', spec)
  w.guide.enabled = false
  return w
}
// Aufdeckung, Probe und Wegpunkt herstellen: ein fernes Lager beprobt, ein anderes bleibt unbekannt.
function explore(w: SessionWorld) {
  const known = w.exploration.knownDeposits().map((d) => d.id),
    far = deposits(w.spec).find((d) => !known.includes(d.id))!
  w.exploration.reveal((far.x + 1) * cm, (far.z + 1) * cm)
  w.exploration.sample(far.id)
  w.waypoints.push({ x: far.x, z: far.z, label: 'Fernes Feld' })
  return far
}

it('G04: Rundlauf — unbekanntes, entdecktes und beprobtes Gebiet mit Wegpunkt überstehen Speichern und Laden', () => {
  const spec = worldSpec(),
    w = session(spec),
    pose = spawnPose(spec)
  // Frisch: die Startfläche ist der Standard, nichts wird geschrieben (Schema 26).
  const fresh = JSON.parse(encode(w, pose))
  expect(fresh.schemaVersion).toBe(26)
  expect(fresh.exploration).toBeUndefined()
  expect(fresh.waypoints).toBeUndefined()
  const far = explore(w),
    saved = JSON.parse(encode(w, pose))
  expect(saved.schemaVersion).toBe(28)
  expect(saved.exploration.probed).toEqual([far.id])
  expect(saved.exploration.seen.length).toBeGreaterThan(0)
  expect(saved.waypoints).toEqual([{ x: far.x, z: far.z, label: 'Fernes Feld' }])
  // Laden: identische Aufdeckung, identische Probe, identische Kenntnis; alles andere bleibt unbekannt.
  const back = decode(JSON.stringify(saved)),
    loaded = back.world
  expect(loaded.spec.width).toBe(128)
  expect(loaded.exploration.revealedCount).toBe(w.exploration.revealedCount)
  expect(loaded.exploration.probed()).toEqual(w.exploration.probed())
  expect(loaded.exploration.probed()).toEqual([far.id])
  expect(loaded.exploration.depositState(far.id)).toBe('sampled')
  expect(loaded.exploration.knownDeposits().map((d) => d.id)).toEqual(w.exploration.knownDeposits().map((d) => d.id))
  for (let z = 0; z < spec.depth; z++)
    for (let x = 0; x < spec.width; x++) expect(loaded.exploration.seen(x, z), x + ',' + z).toBe(w.exploration.seen(x, z))
  const hidden = deposits(spec).find((d) => loaded.exploration.depositState(d.id) === 'unknown')!
  expect(hidden).toBeDefined()
  expect(loaded.waypoints).toEqual(w.waypoints)
  // Keine Aufdeckung durch Neustart: ein Stand ohne Erkundung beginnt wieder mit der Startfläche.
  const old = JSON.parse(encode(session(spec), pose))
  expect(old.schemaVersion).toBe(26)
  const restarted = decode(JSON.stringify(old)).world
  expect(restarted.exploration.revealedCount).toBe(new Exploration(spec).revealedCount)
  expect(restarted.exploration.probed()).toEqual([])
  expect(restarted.exploration.depositState(far.id)).toBe('unknown')
})

it('G04: maximal erkundete Welt bleibt kompakt (ein Lauf je Zeile) und lädt mit denselben Werten', () => {
  const spec = worldSpec(64, 48, 3),
    w = session(spec),
    pose = spawnPose(spec)
  // Alles aufdecken: ein Lauf je Zeile ist die kompakte Form.
  const full = { seen: Array.from({ length: spec.depth }, (_, z) => [z, 0, spec.width - 1] as [number, number, number]), probed: [] as number[] }
  w.exploration.restore(full)
  expect(w.exploration.revealedCount).toBe(spec.width * spec.depth)
  const saved = JSON.parse(encode(w, pose))
  expect(saved.schemaVersion).toBe(28)
  expect(saved.exploration.seen).toEqual(full.seen)
  expect(saved.exploration.seen.length).toBe(spec.depth)
  const loaded = decode(JSON.stringify(saved)).world
  expect(loaded.exploration.revealedCount).toBe(spec.width * spec.depth)
  expect(loaded.exploration.snapshot().seen).toEqual(full.seen)
  // Die kompakte Form ist eindeutig: benachbarte Läufe einer Zeile werden zusammengeführt, nie doppelt gespeichert.
  const again = session(spec)
  again.exploration.restore({ seen: [[5, 0, 2], [5, 4, 6]], probed: [] })
  expect(again.exploration.snapshot().seen).toEqual([[5, 0, 2], [5, 4, 6]])
})

it('G04: fehlerhafte Erkundungsdaten werden abgelehnt — IDs, Läufe, Reihenfolge, Schema', () => {
  const spec = worldSpec(),
    w = session(spec),
    pose = spawnPose(spec),
    far = explore(w),
    base = JSON.parse(encode(w, pose))
  const bad = (patch: (raw: { schemaVersion: number; exploration?: { seen: unknown; probed: unknown } }) => void) => {
    const raw = JSON.parse(JSON.stringify(base))
    patch(raw)
    return () => decode(JSON.stringify(raw))
  }
  // Unbekannte Lagerstätten-ID, Probe ohne Entdeckung, doppelte oder fallende IDs.
  expect(bad((r) => (r.exploration!.probed = [123456789]))).toThrow('Erkundung')
  expect(bad((r) => (r.exploration!.probed = [far.id, far.id]))).toThrow('Erkundung')
  expect(bad((r) => (r.exploration!.probed = [far.id].map((id) => id + 1)))).toThrow('Erkundung')
  const hidden = deposits(spec).find((d) => w.exploration.depositState(d.id) === 'unknown')!
  expect(bad((r) => (r.exploration!.probed = [hidden.id]))).toThrow('Erkundung')
  expect(bad((r) => (r.exploration!.probed = ['x']))).toThrow('Erkundung')
  // Fehlerhafte Läufe: außerhalb der Karte, x0 > x1, überlappend, unsortiert, falsche Länge.
  expect(bad((r) => (r.exploration!.seen = [[0, 0, spec.width]]))).toThrow('Erkundung')
  expect(bad((r) => (r.exploration!.seen = [[0, 5, 2]]))).toThrow('Erkundung')
  expect(bad((r) => (r.exploration!.seen = [[0, -1, 2]]))).toThrow('Erkundung')
  expect(bad((r) => (r.exploration!.seen = [[0, 0, 3], [0, 3, 5]]))).toThrow('Erkundung')
  expect(bad((r) => (r.exploration!.seen = [[5, 0, 2], [2, 0, 2]]))).toThrow('Erkundung')
  expect(bad((r) => (r.exploration!.seen = [[0, 0, spec.depth]]))).toThrow('Erkundung')
  expect(bad((r) => (r.exploration!.seen = [[0, 0]]))).toThrow('Erkundung')
  expect(bad((r) => (r.exploration = { seen: 'x', probed: [] }))).toThrow('Erkundung')
  expect(bad((r) => (r.exploration = { seen: [], probed: [], extra: 1 } as never))).toThrow('Erkundung')
  // Schema: Erkundung nur mit Schema 28; ein 27er-Stand mit Erkundung wird abgelehnt (nichts geht still verloren).
  expect(bad((r) => (r.schemaVersion = 27))).toThrow('Erkundung')
  // Nur neue Welten kennen Erkundung: eine Testgitter-Welt (Generator 'testflat') mit Erkundung wird abgelehnt.
  const flatSpec = createWorldSpec({ width: 48, depth: 48, seed: 3, generator: 'testflat', generatorVersion: 0, layout: 'testgrid' }),
    flat = JSON.parse(encode(session(flatSpec), spawnPose(flatSpec)))
  expect(flat.schemaVersion).toBe(26)
  expect(() => decode(JSON.stringify({ ...flat, schemaVersion: 28, exploration: { seen: [], probed: [] } }))).toThrow('Erkundung')
})

it('G04: alte Spielstände ohne Erkundung starten mit der Startfläche und der gespeicherten Spielerposition', () => {
  const spec = worldSpec(),
    w = session(spec),
    far = explore(w),
    raw = JSON.parse(encode(w, spawnPose(spec)))
  expect(raw.schemaVersion).toBe(28)
  // Wie ein Stand aus Paket F: Erkundung entfernen, Schema 27 (ohne Lagerstätten-Abweichung bleibt 26).
  delete raw.exploration
  raw.schemaVersion = 26
  const pose = { x: (far.x + 1.5) * cm, y: 4, z: (far.z + 1.5) * cm, yaw: 0, pitch: 0 }
  raw.player = pose
  const back = decode(JSON.stringify(raw))
  expect(back.world.spec.generator).toBe('world')
  // Der gespeicherte Spieler steht am fernen Feld: seine Position deckt die Umgebung auf (G00), die Probe fehlt.
  expect(back.world.exploration.depositState(far.id)).toBe('discovered')
  expect(back.world.exploration.probed()).toEqual([])
  expect(back.world.exploration.seen(Math.floor(pose.x / cm), Math.floor(pose.z / cm))).toBe(true)
  expect(back.world.exploration.revealedCount).toBeGreaterThan(new Exploration(spec).revealedCount)
})

it('G06: Speichergrenze mit Beständen aus F und Erkundungsdaten aus G zusammen', () => {
  const spec = worldSpec(256, 256, 7),
    w = session(spec),
    pose = spawnPose(spec)
  // F: alle Lagerstätten bis an die Fördergrenze abgebaut (größte Abweichung). G: ganze Welt aufgedeckt, Proben,
  // Wegpunkt und laufende Erkundungsfahrt — zusammen muss der Stand klein bleiben und unverändert zurückladen.
  const all = deposits(spec)
  expect(all.length).toBeGreaterThan(2)
  w.stock.restore(all.map((d) => [d.id, d.stock - d.limit]))
  w.exploration.restore({ seen: Array.from({ length: spec.depth }, (_, z) => [z, 0, spec.width - 1]), probed: [] })
  const first = all[0],
    last = all[all.length - 1]
  expect(w.exploration.sample(first.id)).toBe(true)
  expect(w.exploration.sample(last.id)).toBe(true)
  w.waypoints.push({ x: last.x, z: last.z, label: 'Fernes Feld' })
  w.inventory.battery_cell = 3
  expect(startTrip(w, last.x, last.z, { x: Math.floor(pose.x / cm), z: Math.floor(pose.z / cm) })).toBe('ok')
  const raw = encode(w, pose)
  expect(raw.length).toBeLessThanOrEqual(MAX_BYTES)
  const back = decode(raw).world
  expect(back.trip).toEqual(w.trip)
  expect(back.exploration.probed()).toEqual(w.exploration.probed())
  expect(back.exploration.revealedCount).toBe(spec.width * spec.depth)
  expect(back.stock.snapshot()).toEqual(w.stock.snapshot())
  expect(back.waypoints).toEqual(w.waypoints)
  // Keine Auffüllung: erneutes Speichern desselben Stands ist gleich lang.
  expect(encode(back, pose).length).toBe(raw.length)
})

