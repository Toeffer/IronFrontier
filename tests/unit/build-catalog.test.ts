import { expect, it } from 'vitest'
import { categories, itemGroups, items, kindMeta, kinds, searchCatalog } from '../../src/data/catalog'
import { defaultQuickSlots, parseQuickSlots } from '../../src/app/settings'
import { portWords, sketchPorts, sketchSvg } from '../../src/ui/build-catalog'

it('V0.9.6-B: jede Art hat eine bekannte Kategorie, und keine Kategorie ist leer', () => {
  for (const k of kinds) expect(categories).toContain(kindMeta[k].category)
  for (const c of categories) expect(kinds.some((k) => kindMeta[k].category === c), c).toBe(true)
})

it('V0.9.6-B: die Inventargruppen enthalten jeden Gegenstand genau einmal', () => {
  const grouped = itemGroups.flatMap(([, list]) => list)
  expect(grouped.sort()).toEqual([...items].sort())
})

it('V0.9.6-B: Suche nach deutschem Namen, Umlauten und Tags', () => {
  expect(searchCatalog('schmelz', kinds)[0]).toBe('smelter')
  expect(searchCatalog('SCHMELZ', kinds)[0]).toBe('smelter')
  expect(searchCatalog('kuehl', kinds)).toEqual(['cooling_station'])
  expect(searchCatalog('kühl', kinds)).toEqual(['cooling_station'])
  expect(searchCatalog('straße', kinds)).toEqual(['road'])
  expect(searchCatalog('strasse', kinds)).toEqual(['road'])
  expect(searchCatalog('Ätzen', kinds)).toEqual(['semiconductor_fab'])
  expect(searchCatalog('aetzen', kinds)).toEqual(['semiconductor_fab'])
  expect(searchCatalog('Stahlträger', kinds)).toContain('steelworks')
  expect(searchCatalog('Lokomotive', kinds)).toContain('rail_station')
  expect(searchCatalog('Vogel', kinds)).toEqual([])
})

it('V0.9.6-B: Rang Namenspräfix vor Namensteil vor Tag, Gleichstand in Listenreihenfolge', () => {
  // "Lager" is the name of storage; buffer contains it in its name; freight_depot only has it as a tag.
  const ranked = searchCatalog('lager', kinds)
  expect(ranked[0]).toBe('storage')
  expect(ranked.indexOf('buffer')).toBeLessThan(ranked.indexOf('freight_depot'))
  // "Kohle" is a name prefix of coal_generator and only a tag of miner.
  const coal = searchCatalog('kohle', kinds)
  expect(coal[0]).toBe('coal_generator')
  expect(coal.indexOf('miner')).toBeGreaterThan(0)
  // Same rank keeps the list order.
  expect(searchCatalog('rohr', ['pipe_curve', 'pipe'])).toEqual(['pipe_curve', 'pipe'])
  expect(searchCatalog('rohr', ['pipe', 'pipe_curve'])).toEqual(['pipe', 'pipe_curve'])
})

it('V0.9.6-B: leere Suche gibt die übergebene Liste zurück', () => {
  expect(searchCatalog('  ', ['valve', 'pipe'])).toEqual(['valve', 'pipe'])
})

it('V0.9.6-B: Standard-Schnellwahl sind die ersten zehn Arten des Katalogs', () => {
  expect(defaultQuickSlots()).toEqual(kinds.slice(0, 10))
  expect(parseQuickSlots(undefined)).toEqual(kinds.slice(0, 10))
  expect(parseQuickSlots('miner')).toEqual(kinds.slice(0, 10))
})

it('V0.9.6-B: Schnellwahl wird geprüft, unbekannte Arten werden leer, Duplikate bleiben', () => {
  const parsed = parseQuickSlots(['smelter', 'nope', 42, 'smelter', 'toString'])
  expect(parsed).toHaveLength(10)
  expect(parsed.slice(0, 5)).toEqual(['smelter', null, null, 'smelter', null])
  expect(parsed.slice(5)).toEqual([null, null, null, null, null])
})

it('D-78 A: Grundrissskizze zählt Anschlüsse und dreht sie mit der Bauausrichtung', () => {
  expect(portWords(sketchPorts('steelworks', 0, false, false))).toBe('2 Eingänge · 2 Ausgänge')
  expect(portWords(sketchPorts('refinery', 0, false, false))).toBe('Fluid 1 Eingang, 2 Ausgänge')
  // A belt facing east hands out east and takes from the west.
  const belt = sketchPorts('belt', 1, false, false)
  expect(belt.filter((p) => p.io === 'out').map((p) => p.dir)).toEqual([1])
  expect(belt.filter((p) => p.io === 'in').map((p) => p.dir)).toEqual([3])
  expect(portWords(sketchPorts('road', 0, false, false))).toBe('keine Anschlüsse')
  for (const r of [0, 1, 2, 3]) {
    const svg = sketchSvg('steelworks', r, false, false)
    expect(svg.match(/class="sk-cell"/g)).toHaveLength(4)
    expect(svg).not.toContain('NaN')
  }
  expect(sketchSvg('steelworks', 0, false, false)).not.toBe(sketchSvg('steelworks', 1, false, false))
})
