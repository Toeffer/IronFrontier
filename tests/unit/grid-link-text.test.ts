import { expect, it } from 'vitest'
import { industrialEnergy, legacyEnergy } from '../../src/simulation/energy'
import { linkLoad, transferText } from '../../src/ui/grid-links'

// D-81 B: V0.9.13 showed an industrial 300 kW transfer as "Bezug 300 MW" and "300 / 1 MW".
it('Überlandleitung: Bezug, Abgabe, 0, Teil- und Volllast in der Einheit der Welt', () => {
  expect(transferText(300, industrialEnergy)).toBe('<p>Überlandleitung · Bezug 300 kW</p>')
  expect(transferText(-300, industrialEnergy)).toBe('<p>Überlandleitung · Abgabe 300 kW</p>')
  expect(transferText(-1000, industrialEnergy)).toBe('<p>Überlandleitung · Abgabe 1 MW</p>')
  expect(transferText(0, industrialEnergy)).toBe('')
  expect(linkLoad(300, industrialEnergy)).toBe('300 kW von 1 MW · 30 %')
  expect(linkLoad(-300, industrialEnergy)).toBe('300 kW von 1 MW · 30 %')
  expect(linkLoad(1000, industrialEnergy)).toBe('1 MW von 1 MW · 100 %')
  expect(linkLoad(0, industrialEnergy)).toBe('0 kW von 1 MW · 0 %')
  // The legacy MW profiles keep their values.
  expect(transferText(2, legacyEnergy)).toBe('<p>Überlandleitung · Bezug 2 MW</p>')
  expect(transferText(-2, legacyEnergy)).toBe('<p>Überlandleitung · Abgabe 2 MW</p>')
  expect(linkLoad(2, legacyEnergy)).toBe('2 MW von 20 MW · 10 %')
  expect(linkLoad(20, legacyEnergy)).toBe('20 MW von 20 MW · 100 %')
})
