import { expect, it } from 'vitest'
import { freeName, saveFileName, savesPanel } from '../../src/ui/saves'

const save = (id: number, name: string) => ({ id, name, saved: 0, info: 'Industrie' })

it('D-89: Namen in der Liste sind maskiert, der laufende Stand ist nicht lösch- oder ladbar', () => {
  const html = savesPanel([save(1, '<img src=x onerror="a">'), save(2, 'Zwei')], 1, true)
  expect(html).not.toContain('<img')
  expect(html).toMatch(/save-delete\/1"[^>]* disabled/)
  expect(html).toMatch(/save-load\/1"[^>]* disabled/)
  expect(html).not.toMatch(/save-(delete|load)\/2"[^>]* disabled/)
  expect(savesPanel([save(1, 'A')], 1, false)).not.toContain('disabled')
})

it('D-89: Namen bleiben eindeutig, Dateinamen gültig', () => {
  expect(freeName([], '  ')).toBe('Spielstand')
  expect(freeName([save(1, 'Klassik'), save(2, 'Klassik 2')], 'Klassik')).toBe('Klassik 3')
  expect(freeName([], 'x'.repeat(99)).length).toBeLessThanOrEqual(40)
  expect(saveFileName('Werk: Süd/2')).toBe('iron-frontier-Werk-Süd-2.json')
  expect(saveFileName('???')).toBe('iron-frontier-spielstand.json')
})
