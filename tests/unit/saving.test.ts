import { beforeEach, expect, it, vi } from 'vitest'
import { createSaving, saveError } from '../../src/app/saving'
import { writeSlot } from '../../src/persistence/repository'

vi.mock('../../src/persistence/repository', () => ({ maxSaves: 20, writeSlot: vi.fn() }))
const write = vi.mocked(writeSlot)
beforeEach(() => void write.mockReset().mockResolvedValue(1))

it('speichert nach 60 s laufender Fabrik, nur in einer Partie und nie doppelt (D-86, D-88)', async () => {
  let inSession = false,
    done = () => {}
  const saving = createSaving(() => 'stand', () => inSession, () => {})
  saving.ran(60000)
  inSession = true
  saving.ran(59999)
  await Promise.resolve()
  expect(write).not.toHaveBeenCalled()
  write.mockImplementationOnce(() => new Promise((resolve) => (done = () => resolve(1))))
  saving.ran(1)
  saving.ran(60000)
  await vi.waitFor(() => expect(write).toHaveBeenCalledTimes(1))
  done()
  await vi.waitFor(() => expect(saving.raw).toBe('stand'))
  await saving.save()
  expect(write).toHaveBeenCalledTimes(2)
})

it('behält nach einem Fehler den letzten gültigen Stand und speichert danach weiter', async () => {
  const said: string[] = []
  let text = 'eins'
  const saving = createSaving(() => text, () => true, (t) => said.push(t))
  expect(await saving.save()).toBe(true)
  text = 'zwei'
  write.mockRejectedValueOnce(Object.assign(Error('voll'), { name: 'QuotaExceededError' }))
  expect(await saving.save()).toBe(false)
  expect(saving.raw).toBe('eins')
  expect(said.at(-1)).toContain('Browserspeicher voll')
  expect(await saving.save(false)).toBe(true)
  expect(saving.raw).toBe('zwei')
  expect(said).toHaveLength(2)
})

it('schreibt eine neue Partie in einen eigenen Platz und „als neuen Stand“ in einen weiteren (D-89)', async () => {
  const saving = createSaving(() => 'stand', () => true, () => {})
  saving.name = 'Neues Spiel'
  write.mockResolvedValue(3)
  await saving.save()
  await saving.save()
  expect(write.mock.calls).toEqual([['stand', null, 'Neues Spiel'], ['stand', 3, 'Neues Spiel']])
  // Scheitert der neue Stand, läuft die Partie im bisherigen weiter.
  write.mockRejectedValueOnce(Error('Speicherplätze belegt'))
  expect(await saving.save(false, 'Kopie')).toBe(false)
  expect([saving.id, saving.name]).toEqual([3, 'Neues Spiel'])
  write.mockResolvedValueOnce(4)
  expect(await saving.save(false, 'Kopie')).toBe(true)
  expect(write).toHaveBeenLastCalledWith('stand', null, 'Kopie')
  expect([saving.id, saving.name]).toEqual([4, 'Kopie'])
  expect(saveError(Error('Speicherplätze belegt'))).toContain('Alle 20 Speicherplätze sind belegt')
})

it('nennt einen nicht ladbaren Stand getrennt von einem gesperrten Speicher', () => {
  expect(saveError(Error('Ungültiger Spielstand · Lachen'))).toContain('Speichern abgelehnt, der Stand ließe sich nicht wieder laden (Ungültiger Spielstand · Lachen)')
  expect(saveError(Error('Datenbank durch ein anderes Fenster gesperrt'))).toContain('Speicher gesperrt oder voll')
})
