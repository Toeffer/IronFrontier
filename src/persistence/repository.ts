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
// The main save this session has already checked; comparing text is far cheaper than decoding a large map twice (D-88).
let checked: string | undefined
export async function readSlot() {
  const db = await open()
  try {
    return await new Promise<{ raw: string | null; backup: boolean; damaged: boolean; unreadable?: string }>(
      (resolve, reject) => {
        const tx = db.transaction('slots', 'readonly'),
          store = tx.objectStore('slots'),
          main = store.get('main'),
          backup = store.get('backup'),
          kept = store.get('unreadable')
        tx.oncomplete = () => {
          const a = main.result,
            b = backup.result,
            ok = valid(a),
            // The save this version cannot read: still in the main slot, or put aside by writeSlot.
            unreadable = !ok && typeof a === 'string' ? a : kept.result
          if (ok) checked = a
          resolve({
            ...(ok
              ? { raw: a, backup: false, damaged: false }
              : valid(b)
                ? { raw: b, backup: true, damaged: true }
                : { raw: null, backup: false, damaged: a !== undefined || b !== undefined }),
            unreadable,
          })
        }
        tx.onabort = () => reject(tx.error)
      },
    )
  } finally {
    db.close()
  }
}
export async function writeSlot(raw: string) {
  decode(raw)
  const db = await open()
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('slots', 'readwrite'),
        store = tx.objectStore('slots'),
        old = store.get('main')
      old.onsuccess = () => {
        if ((old.result !== undefined && old.result === checked) || valid(old.result)) store.put(old.result, 'backup')
        // Unreadable here, but maybe written by a newer version: keep it instead of losing it.
        else if (old.result !== undefined) store.put(old.result, 'unreadable')
        store.put(raw, 'main')
      }
      tx.oncomplete = () => {
        checked = raw
        resolve()
      }
      tx.onabort = () => reject(tx.error ?? Error('Speichern abgebrochen'))
    })
  } finally {
    db.close()
  }
}
export function download(raw: string, name = 'iron-frontier.json') {
  const url = URL.createObjectURL(new Blob([raw], { type: 'application/json' })),
    a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
