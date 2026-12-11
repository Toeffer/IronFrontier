import { describe, expect, it } from 'vitest'
import { listing, shortfall } from '../../src/data/catalog'

describe('shortfall and listing', () => {
  it('is empty when the cost is affordable', () => {
    expect(shortfall({ iron_plate: 10, iron_rod: 8 }, { iron_plate: 10, iron_rod: 8 })).toEqual({})
    expect(listing(shortfall({ iron_plate: 12 }, { iron_plate: 10 }))).toBe('')
  })

  it('returns the exact missing amounts in item order', () => {
    const short = shortfall({ copper_wire: 4, iron_plate: 3 }, { iron_plate: 10, iron_rod: 8, copper_wire: 10 })
    expect(short).toEqual({ iron_plate: 7, iron_rod: 8, copper_wire: 6 })
    expect(listing(short)).toBe('7 × Eisenplatte, 8 × Eisenstange, 6 × Kupferdraht')
  })
})
