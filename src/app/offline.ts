const activateUpdate = 'iron-frontier:activate-update'

function waitForWorker(
  worker: ServiceWorker,
  settled: (state: ServiceWorkerState) => boolean,
  signal: AbortSignal,
) {
  return new Promise<void>((resolve) => {
    function check() {
      if (!signal.aborted && !settled(worker.state)) return
      worker.removeEventListener('statechange', check)
      signal.removeEventListener('abort', check)
      resolve()
    }
    worker.addEventListener('statechange', check)
    signal.addEventListener('abort', check)
    check()
  })
}

export async function restartWithSafeGraphics() {
  const url = new URL(location.href)
  url.searchParams.set('renderer', 'webgl2')
  url.searchParams.set('graphics', 'low')
  url.searchParams.delete('benchmark')
  url.searchParams.delete('view')
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    const signal = AbortSignal.timeout(6000)
    const update = async () => {
      const scope = new URL('./', url).href
      const reg = await navigator.serviceWorker.getRegistration(scope)
      if (!reg || reg.scope !== scope || signal.aborted) return
      await reg.update().catch(() => undefined)
      if (reg.installing)
        await waitForWorker(
          reg.installing,
          (state) => state !== 'installing' && state !== 'parsed',
          signal,
        )
      const waiting = reg.waiting
      if (!waiting || signal.aborted) return
      waiting.postMessage(activateUpdate)
      await waitForWorker(waiting, (state) => state === 'activated' || state === 'redundant', signal)
    }
    await Promise.race([
      update().catch(() => undefined),
      new Promise<void>((resolve) => signal.addEventListener('abort', () => resolve(), { once: true })),
    ])
  }
  location.replace(url.href)
}

export function offlineStatus(update: (text: string) => void) {
  if (!import.meta.env.PROD) return
  // Desktop shell serves the files locally; the worker fails under app://, so drop any old one
  if (location.protocol === 'app:') {
    update('Desktop-App · Alle Dateien lokal')
    void navigator.serviceWorker?.getRegistrations().then((rs) =>
      rs.forEach((r) => void r.unregister()),
    )
    return
  }
  if (!('serviceWorker' in navigator)) {
    update('Onlinebetrieb · Offline-Speicher nicht verfügbar')
    return
  }
  if (!navigator.serviceWorker.controller) {
    // First visit: models that arrived before the worker took over are asked for once more, so that it keeps them (D-98).
    const claimed = new Promise((resolve) => navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true })),
      asked = new Set<string>()
    new PerformanceObserver((list) => {
      for (const { name, workerStart } of list.getEntries() as PerformanceResourceTiming[])
        // workerStart is 0 for what did not come through the worker.
        if (!workerStart && name.includes('/models/labor/') && !asked.has(name)) {
          asked.add(name)
          void claimed.then(() => fetch(name)).catch(() => undefined)
        }
    }).observe({ type: 'resource', buffered: true })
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
