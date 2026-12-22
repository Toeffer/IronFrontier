// D-89: Liste der Spielstände im Hauptmenü und in der Pause. Namen kommen vom Spieler oder aus Dateinamen.
import { maxSaves, type SaveInfo } from '../persistence/repository'

export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')
export const savedAt = (ms: number) =>
  ms ? new Date(ms).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' }) : 'aus einer älteren Version'
export const saveFileName = (name: string) =>
  'iron-frontier-' + (name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'spielstand') + '.json'
/** Hängt eine Nummer an, solange der Name schon vergeben ist. */
export function freeName(saves: SaveInfo[], name: string) {
  const base = name.trim().slice(0, 36) || 'Spielstand'
  let next = base
  for (let n = 2; saves.some((s) => s.name === next); n++) next = base + ' ' + n
  return next
}

/** `active` ist der Stand der laufenden Partie; er lässt sich nicht löschen. */
export function savesPanel(saves: SaveInfo[], active: number | null, inSession: boolean) {
  const action = (act: string, label: string, name: string, disabled = false) =>
    '<button data-act="' + act + '" aria-label="' + label + ' · ' + name + '"' + (disabled ? ' disabled' : '') + '>' + label + '</button>'
  const rows = saves.map((s) => {
    const name = escapeHtml(s.name),
      running = inSession && s.id === active
    return (
      '<div class="entry"><span class="entry-text"><strong>' + name + (running ? ' · läuft gerade' : '') + '</strong><small>' +
      [savedAt(s.saved), escapeHtml(s.info)].filter(Boolean).join(' · ') + '</small></span>' +
      action('save-load/' + s.id, 'Laden', name, running) + action('save-rename/' + s.id, 'Umbenennen', name) +
      action('save-export/' + s.id, 'Exportieren', name) + action('save-delete/' + s.id, 'Löschen', name, running) + '</div>'
    )
  })
  return (
    '<p class="slot-hint">' + saves.length + ' von ' + maxSaves + ' Plätzen belegt' +
    (inSession ? ' · „Laden“ speichert vorher die laufende Partie.' : '') + '</p>' +
    (rows.length ? '<div class="catalog" id="save-list">' + rows.join('') + '</div>' : '<p class="slot-hint">Noch kein Spielstand.</p>') +
    '<div class="catalog-actions">' +
    (inSession ? '<button data-act="save-new"' + (saves.length < maxSaves ? '' : ' disabled') + '>Als neuen Stand speichern</button>' : '') +
    '<button data-act="saves-back">Zurück</button></div>'
  )
}
