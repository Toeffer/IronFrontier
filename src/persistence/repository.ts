import { natural } from '../core/world-spec'
import type { SessionWorld } from '../simulation/objectives'
import { decode } from './schema'
function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('iron-frontier', 1)
    let blocked = false
    request.onupgradeneeded = () => request.result.createObjectStore('slots')
    request.onerror = () => reject(request.error)
    request.onblocked = () => {
      blocked = true
      reject(Error('Datenbank durch ein anderes Fenster gesperrt'))
    }
    request.onsuccess = () => {
      const db = request.result
      if (blocked) {
        db.close()
        return
      }
      db.onversionchange = () => db.close()
      resolve(db)
    }
  })
}
function valid(value: unknown): value is string {
  if (typeof value !== 'string') return false
  try {
    decode(value)
    return true
  } catch {
    return false
  }
}
// D-89: several saves in the same store and database version, so older versions still open it. The first save keeps
// the keys main, backup and unreadable; save n uses main:n and so on. "index" only adds names and dates: the list
// itself comes from the keys, so a lost index never hides a save.
export const maxSaves = 20
export type SaveInfo = { id: number; name: string; saved: number; info: string }
type Index = Record<number, Omit<SaveInfo, 'id'>>
const parts = ['main', 'backup', 'unreadable'] as const
const key = (part: (typeof parts)[number], id: number) => (id === 1 ? part : part + ':' + id)
const idsOf = (keys: IDBValidKey[]) => [
  ...new Set(keys.flatMap((k) => (/^(?:main|backup|unreadable)(?::\d+)?$/.test(String(k)) ? [Number(String(k).split(':')[1] ?? 1)] : []))),
]
const indexOf = (value: unknown): Index => (value && typeof value === 'object' ? { ...(value as Index) } : {})

function describeWorld(w: SessionWorld) {
  const minutes = Math.floor(w.tick / 600)
  return [
    w.civilization ? 'Zivilisation' : w.profile === 'industrial' ? 'Industrie' : w.foundations ? 'Foundations' : 'Klassik',
    ...(natural(w.spec) ? [w.spec.width + ' × ' + w.spec.depth, 'Startwert ' + w.spec.seed] : []),
    Math.floor(minutes / 60) + ' h ' + String(minutes % 60).padStart(2, '0') + ' min gespielt',
  ].join(' · ')
}
/** One transaction on the slots; resolves with what `work` handed to `done` once everything is stored. */
async function transact<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore, done: (value: T) => void, fail: (e: Error) => void) => void) {
  const db = await open()
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction('slots', mode)
      let result: T
      tx.oncomplete = () => resolve(result)
      tx.onabort = () => reject(tx.error ?? Error('Speichern abgebrochen'))
      work(tx.objectStore('slots'), (value) => (result = value), (e) => {
        reject(e)
        tx.abort()
      })
    })
  } finally {
    db.close()
  }
}
/** All saves, the latest first. */
export function listSaves() {
  return transact<SaveInfo[]>('readonly', (store, done) => {
    const keys = store.getAllKeys(),
      index = store.get('index')
    index.onsuccess = () => {
      const known = indexOf(index.result)
      done(
        idsOf(keys.result)
          .map((id) => ({ id, ...(known[id] ?? { name: 'Spielstand ' + id, saved: 0, info: '' }) }))
          .sort((a, b) => b.saved - a.saved || a.id - b.id),
      )
    }
  })
}
// The main save this session has already checked; comparing text is far cheaper than decoding a large map twice (D-88).
let checked: string | undefined
export async function readSlot(id = 1) {
  const [a, b, kept] = await transact<unknown[]>('readonly', (store, done) => {
    const got = parts.map((part) => store.get(key(part, id)))
    got[2].onsuccess = () => done(got.map((r) => r.result))
  })
  const ok = valid(a)
  if (ok) checked = a
  return {
    ...(ok
      ? { raw: a, backup: false, damaged: false }
      : valid(b)
        ? { raw: b, backup: true, damaged: true }
        : { raw: null, backup: false, damaged: a !== undefined || b !== undefined }),
    // The save this version cannot read: still in the main slot, or put aside by writeSlot.
    unreadable: (!ok && typeof a === 'string' ? a : kept) as string | undefined,
  }
}
/** Writes a save and returns its number; null takes a new one and gives it the name. */
export async function writeSlot(raw: string, slot: number | null = 1, name = '') {
  const info = describeWorld(decode(raw).world)
  const id = await transact<number>('readwrite', (store, done, fail) => {
    const keys = store.getAllKeys(),
      index = store.get('index')
    index.onsuccess = () => {
      const used = idsOf(keys.result)
      if (slot === null && used.length >= maxSaves) return fail(Error('Speicherplätze belegt'))
      // A number is never used twice: another window may still be playing a deleted save and would write into it.
      let id = slot ?? (used.length || index.result ? Date.now() : 1)
      if (slot === null) while (used.includes(id)) id++
      const known = indexOf(index.result),
        old = store.get(key('main', id))
      old.onsuccess = () => {
        if ((old.result !== undefined && old.result === checked) || valid(old.result)) store.put(old.result, key('backup', id))
        // Unreadable here, but maybe written by a newer version: keep it instead of losing it.
        else if (old.result !== undefined) store.put(old.result, key('unreadable', id))
        store.put(raw, key('main', id))
        store.put({ ...known, [id]: { name: known[id]?.name ?? (name || 'Spielstand ' + id), saved: Date.now(), info } }, 'index')
        done(id)
      }
    }
  })
  checked = raw
  return id
}
export function renameSave(save: SaveInfo, name: string) {
  return transact<void>('readwrite', (store) => {
    const index = store.get('index')
    index.onsuccess = () => {
      const known = indexOf(index.result)
      store.put({ ...known, [save.id]: { ...(known[save.id] ?? { saved: save.saved, info: save.info }), name } }, 'index')
    }
  })
}
export function deleteSave(id: number) {
  return transact<void>('readwrite', (store) => {
    const index = store.get('index')
    index.onsuccess = () => {
      const known = indexOf(index.result)
      delete known[id]
      for (const part of parts) store.delete(key(part, id))
      store.put(known, 'index')
    }
  })
}
export function download(raw: string, name = 'iron-frontier.json') {
  const url = URL.createObjectURL(new Blob([raw], { type: 'application/json' })),
    a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
