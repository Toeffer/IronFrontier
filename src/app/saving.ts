import { maxSaves, writeSlot } from '../persistence/repository'

/** Words for a failed save. D-81 A: a state that would not load again is named apart from a locked or full browser store. */
export function saveError(error: unknown) {
  const text = String(error)
  return text.includes('Ungültiger Spielstand')
    ? 'Speichern abgelehnt, der Stand ließe sich nicht wieder laden (' + text.replace(/^Error: /, '') + '). Der letzte gültige Spielstand bleibt erhalten.'
    : text.includes('Speicherplätze belegt')
      ? 'Speichern fehlgeschlagen. Alle ' + maxSaves + ' Speicherplätze sind belegt. Lösche unter „Spielstände“ einen Stand.'
    : (error as Error)?.name === 'QuotaExceededError' || /quota/i.test(text)
      ? 'Speichern fehlgeschlagen. Browserspeicher voll. Der letzte gültige Spielstand bleibt erhalten, JSON-Export ist verfügbar.'
      : 'Speichern fehlgeschlagen. Speicher gesperrt oder voll. JSON-Export ist verfügbar.'
}

/** Saving of the running game (D-88): one write at a time, and an autosave after 60 s of running factory. */
export function createSaving(capture: () => string, inSession: () => boolean, feedback: (text: string) => void) {
  let queue = Promise.resolve(true),
    busy = false,
    activeMs = 0
  const slot = {
    /** The save this game writes to; null until a new game is saved for the first time (D-89). */
    id: null as number | null,
    name: '',
    raw: null as string | null,
    damaged: false,
    unreadable: undefined as string | undefined,
    /** With `as` the game continues in a new save of that name; the old one stays as it is. */
    save(showConfirmation = true, as?: string) {
      queue = queue.then(async () => {
        try {
          const raw = capture()
          slot.id = await writeSlot(raw, as === undefined ? slot.id : null, as ?? slot.name)
          slot.name = as ?? slot.name
          slot.raw = raw
          if (showConfirmation) feedback('Spielstand lokal gespeichert.')
          return true
        } catch (error) {
          feedback(saveError(error))
          return false
        }
      })
      return queue
    },
    autosave(showConfirmation = false) {
      activeMs = 0
      if (!inSession() || busy) return
      busy = true
      void slot.save(showConfirmation).finally(() => (busy = false))
    },
    /** Counts the time the factory runs. */
    ran(ms: number) {
      activeMs += ms
      if (activeMs >= 60000) slot.autosave(true)
    },
  }
  return slot
}
