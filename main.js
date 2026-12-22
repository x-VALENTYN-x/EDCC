// main.js
// Electron Main Process for Elite Dangerous Command Center (CC-13 + CC-15 — Alpha v0.9)
// - Native Windows standalone wrapper around the local Node.js backend + HUD renderer
// - Persistent userdata in %APPDATA%\ED-Command-Center\ (with 1-time legacy migration)
// - Native multi-monitor window bounds & fullscreen persistence
// - Unlocked Chromium audio autoplay for COVAS 5.1 & power-down tones
// - Native secondary pop-out windows (NEW WINDOW), OS clipboard, single-instance lock
// - CC-15: Silent GitHub Releases auto-updater via electron-updater + IPC progress broadcast

const { app, BrowserWindow, Menu, ipcMain, screen, shell, clipboard, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

let electronAutoUpdater = null;
try {
  ({ autoUpdater: electronAutoUpdater } = require('electron-updater'));
} catch (e) {
  electronAutoUpdater = null;
}

// 1. Unlock COVAS / WebAudio autoplay natively in Chromium
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('disable-background-timer-throttling');

// 2. Enforce clean %APPDATA%\ED-Command-Center user data directory
const CUSTOM_USERDATA_DIR = path.join(app.getPath('appData'), 'ED-Command-Center');
if (!fs.existsSync(CUSTOM_USERDATA_DIR)) {
  fs.mkdirSync(CUSTOM_USERDATA_DIR, { recursive: true });
}
app.setPath('userData', CUSTOM_USERDATA_DIR);

// Pass paths to backend/storage.js BEFORE requiring ./server or ./backend/updater_engine
process.env.ED_CC_USERDATA_DIR = CUSTOM_USERDATA_DIR;
const legacyCandidate = app.isPackaged
  ? path.join(path.dirname(process.execPath), 'userdata')
  : path.join(__dirname, 'userdata');
process.env.ED_CC_LEGACY_USERDATA_DIR = legacyCandidate;

const WINDOW_BOUNDS_FILE = path.join(CUSTOM_USERDATA_DIR, 'window_bounds.json');

// 3. Single-instance lock: launching a second time focuses existing cockpit window
const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
}

let mainWindow = null;
const childWindows = new Set();
let serverModule = null;
let updaterEngine = null;
let serverUrl = 'http://127.0.0.1:3847';
let isQuitting = false;
let boundsSaveTimer = null;

function loadSavedWindowBounds() {
  try {
    if (!fs.existsSync(WINDOW_BOUNDS_FILE)) return null;
    const raw = JSON.parse(fs.readFileSync(WINDOW_BOUNDS_FILE, 'utf8'));
    if (!raw || typeof raw !== 'object') return null;

    const displays = screen.getAllDisplays();
    const x = Number(raw.x);
    const y = Number(raw.y);
    const width = Math.max(1024, Number(raw.width || 1440));
    const height = Math.max(680, Number(raw.height || 900));

    const visibleOnSomeDisplay = displays.some(d => {
      const b = d.workArea;
      const cx = x + width * 0.5;
      const cy = y + height * 0.5;
      return cx >= b.x - 100 && cx <= b.x + b.width + 100 && cy >= b.y - 100 && cy <= b.y + b.height + 100;
    });

    if (!visibleOnSomeDisplay || Number.isNaN(x) || Number.isNaN(y)) {
      return { width, height, isMaximized: !!raw.isMaximized, isFullScreen: !!raw.isFullScreen };
    }
    return {
      x: Math.round(x),
      y: Math.round(y),
      width: Math.round(width),
      height: Math.round(height),
      isMaximized: !!raw.isMaximized,
      isFullScreen: !!raw.isFullScreen
    };
  } catch (e) {
    return null;
  }
}

function saveMainWindowBoundsNow() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  try {
    const isFullScreen = mainWindow.isFullScreen();
    const isMaximized = mainWindow.isMaximized();
    const b = (!isFullScreen && !isMaximized)
      ? mainWindow.getBounds()
      : (mainWindow.getNormalBounds ? mainWindow.getNormalBounds() : mainWindow.getBounds());
    const data = {
      x: Math.round(b.x),
      y: Math.round(b.y),
      width: Math.round(b.width),
      height: Math.round(b.height),
      isMaximized,
      isFullScreen,
      updatedAt: new Date().toISOString()
    };
    fs.writeFileSync(WINDOW_BOUNDS_FILE, JSON.stringify(data, null, 2), 'utf8');
  } catch (e) {}
}

function scheduleSaveWindowBounds() {
  if (boundsSaveTimer) clearTimeout(boundsSaveTimer);
  boundsSaveTimer = setTimeout(saveMainWindowBoundsNow, 300);
}

function resolveAppIconPath() {
  const candidates = [
    path.join(__dirname, 'icons', 'app_icon.ico'),
    path.join(__dirname, 'icons', 'app_icon.png'),
    path.join(__dirname, 'renderer', 'icons', 'app_icon.ico')
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return undefined;
}

function wireCommonWindowBehaviors(win, isMain = false) {
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') {
      event.preventDefault();
      win.setFullScreen(!win.isFullScreen());
      if (isMain) scheduleSaveWindowBounds();
    } else if ((input.control || input.meta) && input.shift && String(input.key).toLowerCase() === 'i') {
      event.preventDefault();
      win.webContents.toggleDevTools();
    }
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    try {
      const parsed = new URL(url);
      const isLocalApp = parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost';
      if (!isLocalApp) {
        shell.openExternal(url).catch(() => {});
        return { action: 'deny' };
      }
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 1360,
          height: 860,
          minWidth: 960,
          minHeight: 620,
          backgroundColor: '#0b0f19',
          autoHideMenuBar: true,
          icon: resolveAppIconPath(),
          webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            contextIsolation: true,
            nodeIntegration: false,
            backgroundThrottling: false, defaultFontFamily: { standard: 'Segoe UI', serif: 'Segoe UI', sansSerif: 'Segoe UI', monospace: 'Consolas' }
          }
        }
      };
    } catch (e) {
      return { action: 'deny' };
    }
  });

  win.webContents.on('did-create-window', (childWin) => {
    childWindows.add(childWin);
    childWin.setMenuBarVisibility(false);
    wireCommonWindowBehaviors(childWin, false);
    childWin.on('closed', () => {
      childWindows.delete(childWin);
    });
  });
}

function createMainWindow() {
  const saved = loadSavedWindowBounds();
  const primaryArea = screen.getPrimaryDisplay().workArea;

  const opts = {
    width: saved ? saved.width : Math.min(1600, primaryArea.width),
    height: saved ? saved.height : Math.min(960, primaryArea.height),
    minWidth: 1024,
    minHeight: 680,
    backgroundColor: '#0b0f19',
    title: 'ED - Command Center',
    show: false,
    autoHideMenuBar: true,
    icon: resolveAppIconPath(),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false, defaultFontFamily: { standard: 'Segoe UI', serif: 'Segoe UI', sansSerif: 'Segoe UI', monospace: 'Consolas' }
    }
  };

  if (saved && typeof saved.x === 'number' && typeof saved.y === 'number') {
    opts.x = saved.x;
    opts.y = saved.y;
  }

  mainWindow = new BrowserWindow(opts);
  mainWindow.setMenuBarVisibility(false);
  wireCommonWindowBehaviors(mainWindow, true);

  mainWindow.once('ready-to-show', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (saved && saved.isFullScreen) {
      mainWindow.setFullScreen(true);
    } else if (!saved || saved.isMaximized) {
      mainWindow.maximize();
    }
    mainWindow.show();
    mainWindow.focus();
  });

  mainWindow.on('move', scheduleSaveWindowBounds);
  mainWindow.on('resize', scheduleSaveWindowBounds);
  mainWindow.on('maximize', scheduleSaveWindowBounds);
  mainWindow.on('unmaximize', scheduleSaveWindowBounds);
  mainWindow.on('enter-full-screen', scheduleSaveWindowBounds);
  mainWindow.on('leave-full-screen', scheduleSaveWindowBounds);

  mainWindow.on('close', () => {
    saveMainWindowBoundsNow();
    childWindows.forEach(cw => {
      try { if (cw && !cw.isDestroyed()) cw.close(); } catch (e) {}
    });
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  mainWindow.loadURL(serverUrl);
}

function registerIpcHandlers() {
  ipcMain.handle('ed:get-version', () => app.getVersion());

  ipcMain.handle('ed:toggle-fullscreen', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender) || mainWindow;
    if (!win || win.isDestroyed()) return false;
    const next = !win.isFullScreen();
    win.setFullScreen(next);
    if (win === mainWindow) scheduleSaveWindowBounds();
    return next;
  });

  ipcMain.handle('ed:is-fullscreen', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender) || mainWindow;
    return !!(win && !win.isDestroyed() && win.isFullScreen());
  });

  ipcMain.handle('ed:quit-app', async () => {
    if (isQuitting) return true;
    isQuitting = true;
    saveMainWindowBoundsNow();
    if (updaterEngine && typeof updaterEngine.stopUpdaterTimers === 'function') {
      updaterEngine.stopUpdaterTimers();
    }
    if (serverModule && typeof serverModule.stopServer === 'function') {
      await serverModule.stopServer();
    }
    app.quit();
    return true;
  });

  ipcMain.handle('ed:open-folder-dialog', async (event, defaultPath) => {
    const win = BrowserWindow.fromWebContents(event.sender) || mainWindow;
    const res = await dialog.showOpenDialog(win, {
      title: 'Select Elite Dangerous Journals Folder',
      defaultPath: defaultPath || undefined,
      properties: ['openDirectory']
    });
    if (res.canceled || !res.filePaths || res.filePaths.length === 0) return null;
    return res.filePaths[0];
  });

  ipcMain.handle('ed:open-external', async (_event, url) => {
    if (!/^https?:\/\//i.test(String(url || ''))) return false;
    await shell.openExternal(url);
    return true;
  });

  ipcMain.handle('ed:get-displays', () => {
    return screen.getAllDisplays().map((d, i) => ({
      index: i + 1,
      id: d.id,
      bounds: d.bounds,
      workArea: d.workArea,
      scaleFactor: d.scaleFactor
    }));
  });

  ipcMain.handle('ed:write-clipboard', (_event, text) => {
    clipboard.writeText(String(text ?? ''));
    return true;
  });

  // CC-15: Auto-Updater IPC Handlers
  ipcMain.handle('ed:updater-get-state', () => {
    return updaterEngine ? updaterEngine.getUpdaterState() : { status: 'idle', currentVersion: app.getVersion() };
  });

  ipcMain.handle('ed:updater-check', async () => {
    return updaterEngine ? await updaterEngine.checkForUpdates(true) : { status: 'idle', currentVersion: app.getVersion() };
  });

  ipcMain.handle('ed:updater-download', async () => {
    return updaterEngine ? await updaterEngine.downloadUpdate() : { ok: false };
  });

  ipcMain.handle('ed:updater-install', async () => {
    return updaterEngine ? await updaterEngine.quitAndInstallUpdate() : { ok: false };
  });

  ipcMain.handle('ed:updater-save-config', (_event, cfg) => {
    return updaterEngine ? updaterEngine.updateUpdaterConfig(cfg || {}) : { ok: false };
  });
}

app.on('second-instance', () => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  }
});

app.whenReady().then(async () => {
  Menu.setApplicationMenu(null);
  registerIpcHandlers();

  try {
    serverModule = require('./server');
    updaterEngine = require('./backend/updater_engine');

    const started = await serverModule.startServer({
      host: '127.0.0.1',
      port: 3847,
      allowFallbackPort: true,
      isElectron: true,
      appVersion: app.getVersion(),
      onClipboard: (text) => clipboard.writeText(String(text ?? '')),
      onToggleFullscreen: () => {
        if (!mainWindow || mainWindow.isDestroyed()) return false;
        const next = !mainWindow.isFullScreen();
        mainWindow.setFullScreen(next);
        scheduleSaveWindowBounds();
        return next;
      },
      onSaveWindowPrefs: () => {
        saveMainWindowBoundsNow();
      },
      onShutdown: async () => {
        if (isQuitting) return;
        isQuitting = true;
        saveMainWindowBoundsNow();
        if (updaterEngine && typeof updaterEngine.stopUpdaterTimers === 'function') {
          updaterEngine.stopUpdaterTimers();
        }
        if (serverModule && typeof serverModule.stopServer === 'function') {
          await serverModule.stopServer();
        }
        app.quit();
      }
    });
    serverUrl = started.url;
    createMainWindow();

    // Attach CC-15 Auto-Updater (detects NSIS vs Portable automatically via PORTABLE_EXECUTABLE_DIR)
    const isPortable = !!process.env.PORTABLE_EXECUTABLE_DIR;
    updaterEngine.attachElectronAutoUpdater(electronAutoUpdater, {
      isElectron: true,
      isPackaged: app.isPackaged,
      isPortable,
      appVersion: app.getVersion(),
      onBeforeInstall: async () => {
        isQuitting = true;
        saveMainWindowBoundsNow();
        if (serverModule && typeof serverModule.stopServer === 'function') {
          await serverModule.stopServer();
        }
      },
      onStateBroadcast: (state) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          try { mainWindow.webContents.send('ed:updater-state', state); } catch (e) {}
        }
      }
    });
  } catch (err) {
    dialog.showErrorBox(
      'ED Command Center — Startup Error',
      `Could not start the local telemetry backend:\n\n${err && err.message ? err.message : String(err)}`
    );
    app.quit();
  }
});

app.on('before-quit', () => {
  isQuitting = true;
  saveMainWindowBoundsNow();
  if (updaterEngine && typeof updaterEngine.stopUpdaterTimers === 'function') {
    updaterEngine.stopUpdaterTimers();
  }
  if (serverModule && typeof serverModule.flushAllCaches === 'function') {
    serverModule.flushAllCaches();
  }
});

app.on('window-all-closed', async () => {
  if (updaterEngine && typeof updaterEngine.stopUpdaterTimers === 'function') {
    updaterEngine.stopUpdaterTimers();
  }
  if (serverModule && typeof serverModule.stopServer === 'function') {
    await serverModule.stopServer();
  }
  app.quit();
});
