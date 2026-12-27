import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'
import { decode } from '../../src/persistence/schema'
import { settlementRegionsOf } from '../../src/simulation/settlement'
import { planetaryProgress } from '../../src/ui/planetary-goal'

// D-100: die Heimatsiedlung gibt es nur im Zivilisationsprofil. Alte Stände zählen weiter Ost und Nord (gefunden im e2e-Lauf nach Z6).
const saves = join(dirname(fileURLToPath(import.meta.url)), '../fixtures/saves')
const load = (name: string) => decode(readFileSync(join(saves, name), 'utf8')).world

it('D-100: alte Stände kennen nur Ost- und Nordsiedlung; der planetare Auftrag läuft wie vorher', () => {
  const w = load('v23-240-planetary-goal.json')
  expect(w.civilization).toBe(false)
  expect(settlementRegionsOf(w)).toEqual(['east', 'north'])
  expect(settlementRegionsOf({ civilization: true })).toEqual(['home', 'east', 'north'])
  expect(planetaryProgress(w)).toContain('19/20 volle Minuten')
})
