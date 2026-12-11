const { app, BrowserWindow, protocol, net, dialog } = require('electron');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

// Hybrid laptops pick the iGPU otherwise; same switch as benchmark.config.ts
app.commandLine.appendSwitch('force_high_performance_gpu');

// Secure origin needed for WebGPU, IndexedDB, ES modules and service workers
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, allowServiceWorkers: true, corsEnabled: true, stream: true } }]);

const root = path.resolve(__dirname, '..', 'dist');

app.whenReady().then(() => {
  if (!fs.existsSync(path.join(root, 'index.html'))) {
    dialog.showErrorBox('Iron Frontier', 'dist/index.html fehlt. Bitte "npm run build" im Hauptordner ausführen.');
    app.quit();
    return;
  }

  protocol.handle('app', (request) => {
    const urlPath = decodeURIComponent(new URL(request.url).pathname);
    const file = path.resolve(root, '.' + (urlPath === '/' ? '/index.html' : urlPath));
    if (!file.startsWith(root + path.sep)) return new Response('Forbidden', { status: 403 });
    return net.fetch(pathToFileURL(file).toString());
  });

  const win = new BrowserWindow({
    width: 1600,
    height: 900,
    title: 'Iron Frontier',
    autoHideMenuBar: true,
    backgroundColor: '#000000',
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  win.loadURL('app://game/index.html');
});

app.on('window-all-closed', () => app.quit());
