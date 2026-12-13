import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'
import { spawn } from '../../src/core/terrain'
import { decode, encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'

const dir = join(dirname(fileURLToPath(import.meta.url)), '../fixtures/saves')
const load = (name: string) => readFileSync(join(dir, name), 'utf8')

it('Schema 18 wird ohne Änderung auf Schema 19 gehoben und hat beide Regionen offen', () => {
  const text = load('v18-180-settlement-goal.json')
  const before = JSON.parse(text)
  const { world, pose } = decode(text)
  expect(world.regionsUnlocked).toEqual(['home', 'east'])
  const saved = JSON.parse(encode(world, pose))
  expect(saved.schemaVersion).toBe(21)
  expect(saved.buildings).toEqual(before.buildings)
  expect(saved).not.toHaveProperty('regionsUnlocked')
})

it('ein neuer Spielstand schreibt die Regionen nur, wenn sie vom Standard abweichen', () => {
  const w = new SessionWorld()
  expect(JSON.parse(encode(w, spawn))).not.toHaveProperty('regionsUnlocked')
})

it('Regionen werden nur mit bekannten, eindeutigen Kennungen und mit Werk und Ostregion angenommen', () => {
  const saved = JSON.parse(encode(new SessionWorld(), spawn))
  const with_ = (regionsUnlocked: unknown) => JSON.stringify({ ...saved, regionsUnlocked })
  expect(decode(with_(['east', 'home'])).world.regionsUnlocked).toEqual(['home', 'east'])
  expect(() => decode(with_(['home']))).toThrow('Regionen')
  expect(() => decode(with_(['east']))).toThrow('Regionen')
  expect(() => decode(with_(['home', 'east', 'home']))).toThrow('Regionen')
  expect(() => decode(with_(['home', 'east', 'moon']))).toThrow('Regionen')
  expect(() => decode(with_('home'))).toThrow('Regionen')
})
