import { expect, it } from 'vitest'
import { scan } from '../../src/simulation/scanner'

// Iron ore cell (24, 30) has its centre at (98, 122) m; the other iron cell (24, 31) lies 4 m further north.
const iron = (x: number, z: number) => scan(x, z).find((s) => s.item === 'iron_ore')!

it('misst Entfernung und Richtung zur nächsten Vorkommenszelle (Nord = +z, Ost = +x)', () => {
  expect(iron(98 + 42, 122)).toMatchObject({ item: 'iron_ore', metres: 42, direction: 'W' })
  expect(iron(98 - 42, 122)).toMatchObject({ item: 'iron_ore', metres: 42, direction: 'O' })
  expect(iron(98, 122 - 42)).toMatchObject({ item: 'iron_ore', metres: 42, direction: 'N' })
  // The cell at (24, 31) is 4 m further north, so the southern probe starts at z = 168.
  expect(iron(98, 168)).toMatchObject({ item: 'iron_ore', metres: 42, direction: 'S' })
  // (88, 112) is 14 m from the cell at (98, 122); the other iron field at (54, 58) is far away.
  expect(iron(88, 112)).toMatchObject({ item: 'iron_ore', metres: 14, direction: 'NO' })
  expect(iron(98, 122).metres).toBe(0)
})

it('überspringt bebaute Vorkommenszellen und meldet belegte Rohstoffe (D-03)', () => {
  // With (24, 30) built over, the nearest free iron cell is (24, 31), 4 m further north.
  const free = (x: number, z: number) => !(x === 24 && z === 30)
  expect(scan(98, 122 - 42, free).find((s) => s.item === 'iron_ore')).toMatchObject({
    item: 'iron_ore',
    metres: 46,
    direction: 'N',
  })
  const none = scan(98, 122, () => false)
  expect(none.every((s) => s.metres === Infinity)).toBe(true)
})

it('liefert für jeden Rohstoff einen Eintrag in fester Reihenfolge', () => {
  expect(scan(126, 126).map((s) => s.item)).toEqual([
    'iron_ore',
    'copper_ore',
    'coal',
    'limestone',
    'sulfur',
    'salt',
    'water',
    'crude_oil',
    'quartz',
    'rare_earth_ore',
    'bauxite',
    'lithium_ore',
    'uranium_ore',
  ])
})

it('nennt Schwefel, Salz, Wasser und Rohöl und misst die Ostfelder (D-39)', () => {
  // Cell (75, 36) is centred at (302, 146) m, cell (79, 22) at (318, 90) m.
  const east = scan(302, 146)
  expect(east.find((s) => s.item === 'water')).toMatchObject({ name: 'Wasser', metres: 0 })
  expect(scan(318, 90).find((s) => s.item === 'crude_oil')).toMatchObject({ name: 'Rohöl', metres: 0 })
  expect(east.find((s) => s.item === 'sulfur')).toMatchObject({ name: 'Schwefel' })
  expect(east.find((s) => s.item === 'salt')).toMatchObject({ name: 'Salz' })
  expect(east.find((s) => s.item === 'iron_ore')).toMatchObject({ name: 'Eisenerz' })
})
