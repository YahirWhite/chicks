import path from 'node:path';
import { app, BrowserWindow } from 'electron';
import { disconnectPrisma } from './db/prisma';
import { registerIpcHandlers } from './ipc/register-handlers';
import { getOrCreateAppConfig } from './services/config.service';

let mainWindow: BrowserWindow | null = null;

function createMainWindow(): BrowserWindow {
  const preloadPath = path.join(__dirname, '..', 'preload', 'preload.js');

  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 1024,
    minHeight: 700,
    title: 'Chiks POS — Grupo Chiks 2026, C.A.',
    webPreferences: {
      // Zero Trust obligatorio en Electron
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      preload: preloadPath,
    },
  });

  // Bloquear ventanas emergentes y navegación externa no autorizada
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event, targetUrl) => {
    const allowedDevUrl = process.env.VITE_DEV_SERVER_URL;
    const isAllowed =
      (allowedDevUrl && targetUrl.startsWith(allowedDevUrl)) || targetUrl.startsWith('file://');
    if (!isAllowed) {
      event.preventDefault();
    }
  });

  if (process.env.VITE_DEV_SERVER_URL) {
    void win.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    void win.loadFile(path.join(__dirname, '..', '..', 'dist', 'index.html'));
  }

  return win;
}

app.whenReady().then(async () => {
  await getOrCreateAppConfig();
  registerIpcHandlers();
  mainWindow = createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      mainWindow = createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  void disconnectPrisma();
});

export { mainWindow };
