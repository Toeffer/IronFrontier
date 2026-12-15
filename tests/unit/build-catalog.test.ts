import { expect, it } from 'vitest'
import { categories, itemGroups, items, kindMeta, kinds, searchCatalog } from '../../src/data/catalog'
import { defaultQuickSlots, parseQuickSlots } from '../../src/app/settings'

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
