import { expect, it } from 'vitest'
import { createWorldSpec, LEGACY_WORLD } from '../../src/core/world-spec'
import {
  candidateSurvey,
  cellOwner,
  SECTION_CANDIDATES,
  SECTION_SIZE,
  sectionChanges,
  sectionGrid,
  sectionKey,
  sectionOfKey,
  sectionRect,
  sectionRects,
  sectionsInView,
  SectionView,
  viewRect,
} from '../../src/rendering/sections'

// V0.10 B02: Abschnittseinteilung der Darstellung — reine Funktionen über den Weltmaßen, getrennt von den
// Spielregionen (dieses Modul kennt weder `data/regions` noch Gebäude).
const twin = createWorldSpec({ width: 512, depth: 512, seed: 7, generator: 'testflat', generatorVersion: 0, layout: 'testgrid' })
const rect = createWorldSpec({ width: 128, depth: 96, seed: 7, generator: 'testflat', generatorVersion: 0, layout: 'testgrid' })
const odd = createWorldSpec({ width: 100, depth: 50, seed: 1, generator: 'testflat', generatorVersion: 0, layout: 'testgrid' })

it('B02: Ecken und Restabschnitte werden korrekt beschnitten', () => {
  expect(SECTION_CANDIDATES).toEqual([16, 32])
  expect(SECTION_SIZE).toBe(32)
  // Ecken der 512er-Welt (16 × 16 Abschnitte): (0,0), (31,31), (32,31), (511,511).
  expect(cellOwner(twin, 0, 0)).toBe(sectionKey({ sx: 0, sz: 0 }))
  expect(cellOwner(twin, 31, 31)).toBe(sectionKey({ sx: 0, sz: 0 }))
  expect(cellOwner(twin, 32, 31)).toBe(sectionKey({ sx: 1, sz: 0 }))
  expect(cellOwner(twin, 511, 511)).toBe(sectionKey({ sx: 15, sz: 15 }))
  // Außerhalb der Karte oder nicht ganzzahlig: kein Besitzer.
  for (const [x, z] of [[-1, 0], [0, -1], [512, 0], [0, 512], [1.5, 2], [NaN, 3]] as const)
    expect(cellOwner(twin, x, z), `${x},${z}`).toBeNull()
  // Restmaße 100 × 50: 4 Spalten, 2 Zeilen; letzte Spalte 4 Felder breit, letzte Zeile 18 Felder hoch.
  expect(sectionGrid(odd)).toEqual({ cols: 4, rows: 2 })
  expect(sectionRect(odd, { sx: 3, sz: 0 })).toEqual({ sx: 3, sz: 0, x0: 96, z0: 0, x1: 99, z1: 31 })
  expect(sectionRect(odd, { sx: 0, sz: 1 })).toEqual({ sx: 0, sz: 1, x0: 0, z0: 32, x1: 31, z1: 49 })
  expect(sectionRect(odd, { sx: 4, sz: 0 })).toBeNull()
  expect(sectionRect(odd, { sx: 0, sz: 2 })).toBeNull()
  expect(cellOwner(odd, 99, 49)).toBe(sectionKey({ sx: 3, sz: 1 }))
  expect(cellOwner(odd, 100, 0)).toBeNull()
  expect(cellOwner(odd, 0, 50)).toBeNull()
  // Schlüssel und ID sind eindeutige Gegenpaare.
  for (let sz = 0; sz < 5; sz++)
    for (let sx = 0; sx < 5; sx++) expect(sectionOfKey(sectionKey({ sx, sz }))).toEqual({ sx, sz })
})

it('B02: jede gültige Zelle hat genau einen Besitzer (Restkanten inklusive)', () => {
  for (const [name, spec, size] of [
    ['512', twin, 32], ['128×96', rect, 32], ['100×50', odd, 32], ['100×50/16', odd, 16], ['Bestand', LEGACY_WORLD, 32],
  ] as const) {
    const counts = new Uint8Array(spec.width * spec.depth),
      owner = new Int32Array(spec.width * spec.depth).fill(-1),
      { cols, rows } = sectionGrid(spec, size),
      rects = sectionRects(spec, size)
    expect(rects, name).toHaveLength(cols * rows)
    for (const r of rects) {
      const key = sectionKey(r)
      for (let z = r.z0; z <= r.z1; z++)
        for (let x = r.x0; x <= r.x1; x++) {
          const i = z * spec.width + x
          counts[i]++
          owner[i] = key
        }
    }
    let wrong = -1
    for (let i = 0; i < counts.length; i++) if (counts[i] !== 1) { wrong = i; break }
    expect(wrong, `${name}: Zelle mit falscher Besitzerzahl`).toBe(-1)
    // Stichprobe über die ganze Karte (jede 37. Zelle): Zellbesitzer gleich Rechteckbesitzer.
    for (let i = 0; i < counts.length; i += 37)
      expect(cellOwner(spec, i % spec.width, Math.floor(i / spec.width), size), `${name} ${i}`).toBe(owner[i])
  }
})

it('B02: Sichtweite und Randbeschnitt ergeben nur die überdeckten Abschnitte', () => {
  // Kamera in der Kartenmitte (256 m, 256 m) mit 70 m Reichweite: Zellen 46..81 → Abschnitte 1 und 2 je Achse.
  expect(viewRect(twin, { x: 256, z: 256, reach: 70 })).toEqual({ x0: 46, z0: 46, x1: 81, z1: 81 })
  expect([...sectionsInView(twin, { x: 256, z: 256, reach: 70 })].sort((a, b) => a - b)).toEqual(
    [{ sx: 1, sz: 1 }, { sx: 1, sz: 2 }, { sx: 2, sz: 1 }, { sx: 2, sz: 2 }].map(sectionKey).sort((a, b) => a - b),
  )
  // Am Kartenrand wird beschnitten: Kamera (1 m, 1 m) mit 5 m Reichweite liegt nur in Abschnitt (0, 0).
  expect(viewRect(twin, { x: 1, z: 1, reach: 5 })).toEqual({ x0: 0, z0: 0, x1: 1, z1: 1 })
  expect([...sectionsInView(twin, { x: 1, z: 1, reach: 5 })]).toEqual([sectionKey({ sx: 0, sz: 0 })])
  // Außerhalb der Karte oder ungültige Reichweite: keine Abschnitte.
  expect(sectionsInView(twin, { x: -100, z: -100, reach: 10 }).size).toBe(0)
  expect(sectionsInView(twin, { x: 100, z: 100, reach: -1 }).size).toBe(0)
  expect(sectionsInView(twin, { x: Infinity, z: 100, reach: 10 }).size).toBe(0)
  // Restkante 100 × 50: Kamera über der schmalen Spalte (x 392 m, z 60 m) mit 4 m Reichweite → Zellen 97..99 → (3, 0).
  expect(viewRect(odd, { x: 392, z: 60, reach: 4 })).toEqual({ x0: 97, z0: 14, x1: 99, z1: 16 })
  expect([...sectionsInView(odd, { x: 392, z: 60, reach: 4 })]).toEqual([sectionKey({ sx: 3, sz: 0 })])
})

it('B02: gleiche Sicht löst keine Neuaufbauten aus, Teleport wechselt die aktive Menge', () => {
  const view = new SectionView(),
    home = { x: 8, z: 8, reach: 6 } // Zellen 0..3 → Abschnitt (0, 0)
  expect(view.update(twin, home)).toEqual({ enter: [sectionKey({ sx: 0, sz: 0 })], leave: [] })
  // Mehrfach dieselbe Kamera und kleine Bewegung innerhalb desselben Abschnitts: keine Änderung, kein Neuaufbau.
  expect(view.update(twin, home)).toBeNull()
  expect(view.update(twin, { ...home, x: 11 })).toBeNull()
  expect([...view.active]).toEqual([sectionKey({ sx: 0, sz: 0 })])
  // Teleport an den fernen Rand: (0, 0) verlassen, (15, 15) betreten.
  expect(view.update(twin, { x: 2040, z: 2040, reach: 6 })).toEqual({
    enter: [sectionKey({ sx: 15, sz: 15 })],
    leave: [sectionKey({ sx: 0, sz: 0 })],
  })
  // Überlappender Wechsel: nur die Differenz wird gemeldet, die gemeinsame Ecke bleibt.
  expect(view.update(twin, { x: 2000, z: 1900, reach: 100 })).toEqual({
    enter: [sectionKey({ sx: 14, sz: 14 }), sectionKey({ sx: 15, sz: 14 }), sectionKey({ sx: 14, sz: 15 })],
    leave: [],
  })
  expect(view.has(sectionKey({ sx: 15, sz: 15 }))).toBe(true)
  expect(view.clear().sort((a, b) => a - b)).toEqual(
    [sectionKey({ sx: 14, sz: 14 }), sectionKey({ sx: 14, sz: 15 }), sectionKey({ sx: 15, sz: 14 }), sectionKey({ sx: 15, sz: 15 })].sort((a, b) => a - b),
  )
  // Reine Mengenfunktion: gleiche Mengen → null; sonst sortierte Ein- und Austritte.
  const a = new Set([1, 2, 3]),
    b = new Set([3, 4])
  expect(sectionChanges(a, new Set([1, 2, 3]))).toBeNull()
  expect(sectionChanges(a, b)).toEqual({ enter: [4], leave: [1, 2] })
})

it('B02: Kandidaten 16 und 32 Felder — gewählt ist 32 (16 ergäbe viermal so viele Abschnitte)', () => {
  expect(candidateSurvey(twin)).toEqual([
    { size: 16, cols: 32, rows: 32, sections: 1024, metres: 64 },
    { size: 32, cols: 16, rows: 16, sections: 256, metres: 128 },
  ])
  expect(candidateSurvey(rect)).toEqual([
    { size: 16, cols: 8, rows: 6, sections: 48, metres: 64 },
    { size: 32, cols: 4, rows: 3, sections: 12, metres: 128 },
  ])
  expect(sectionRects(twin)).toHaveLength(256)
  expect(sectionRects(rect)).toHaveLength(12)
})

