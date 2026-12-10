export function offlineStatus(update: (text: string) => void) {
  if (!import.meta.env.PROD) return
  if (!('serviceWorker' in navigator)) {
    update('Onlinebetrieb · Offline-Speicher nicht verfügbar')
    return
  }
  navigator.serviceWorker
    .register('./sw.js', { scope: './' })
    .then((reg) => {
      const waiting = () =>
        update('Neue Version verfügbar · Alle Spielfenster schließen und erneut öffnen.')
      if (reg.waiting) waiting()
      reg.addEventListener('updatefound', () => {
        const worker = reg.installing
        worker?.addEventListener('statechange', () => {
          if (worker.state === 'installed' && navigator.serviceWorker.controller) waiting()
          if (worker.state === 'redundant' && !reg.active)
            update('Onlinebetrieb · Offline-Paket konnte nicht geladen werden.')
        })
      })
      void navigator.serviceWorker.ready.then(() => {
        if (!reg.waiting) update('Offline bereit')
      })
    })
    .catch(() => update('Onlinebetrieb · Offline-Speicher nicht verfügbar'))
}
