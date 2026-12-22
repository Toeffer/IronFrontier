const { app, BrowserWindow, protocol, net, dialog } = require('electron')
const fs = require('fs')
const path = require('path')
const { pathToFileURL } = require('url')

// Hybrid laptops pick the iGPU otherwise; same switch as benchmark.config.ts
app.commandLine.appendSwitch('force_high_performance_gpu')

// Saves live here; the folder name must stay stable between start.cmd and the portable exe.
// The env var lets tests use a temporary profile.
app.setPath('userData', process.env.IRON_FRONTIER_USER_DATA || path.join(app.getPath('appData'), 'iron-frontier-desktop'))

// Secure origin needed for WebGPU, IndexedDB, ES modules and service workers
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, allowServiceWorkers: true, corsEnabled: true, stream: true } }])

const root = app.isPackaged ? path.join(__dirname, 'game') : path.resolve(__dirname, '..', 'dist')

app.whenReady().then(() => {
  if (!fs.existsSync(path.join(root, 'index.html'))) {
    dialog.showErrorBox('Iron Frontier', app.isPackaged
      ? 'Die Spieldateien fehlen. Bitte den kompletten Ordner IronFrontier-win32-x64 verwenden.'
      : 'dist/index.html fehlt. Bitte "npm run build" im Hauptordner ausführen.')
    app.quit()
    return
  }

  protocol.handle('app', (request) => {
    const urlPath = decodeURIComponent(new URL(request.url).pathname)
    const file = path.resolve(root, '.' + (urlPath === '/' ? '/index.html' : urlPath))
    if (!file.startsWith(root + path.sep)) return new Response('Forbidden', { status: 403 })
    return net.fetch(pathToFileURL(file).toString())
  })

  const win = new BrowserWindow({
    width: 1600,
    height: 900,
    title: 'Iron Frontier',
    autoHideMenuBar: true,
    backgroundColor: '#000000',
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false },
  })
  // Save before closing. The page reports false when the save was refused; a hung page counts as not saved.
  let closing = false,
    asked = false
  win.on('close', (event) => {
    if (closing) return
    event.preventDefault()
    if (asked) return
    asked = true
    const save = win.webContents.executeJavaScript('window.ironFrontierSave ? window.ironFrontierSave() : true')
    const timeout = new Promise((resolve) => setTimeout(resolve, 5000, false))
    Promise.race([save, timeout]).catch(() => false).then((saved) => {
      asked = false
      if (win.isDestroyed()) return
      if (!saved && dialog.showMessageBoxSync(win, {
        type: 'warning',
        title: 'Iron Frontier',
        message: 'Der Spielstand konnte nicht gespeichert werden.',
        detail: 'Beim Beenden geht der Fortschritt seit dem letzten Speichern verloren.',
        buttons: ['Zurück ins Spiel', 'Trotzdem beenden'],
        defaultId: 0,
        cancelId: 0,
      }) !== 1) return
      closing = true
      win.close()
    })
  })
  win.loadURL('app://game/index.html')
})

app.on('window-all-closed', () => app.quit())
