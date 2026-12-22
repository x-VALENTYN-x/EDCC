// preload.js
// Secure Electron ContextBridge for ED Command Center (CC-13 + CC-15 Auto-Updater)

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('edElectron', {
  isElectron: true,
  platform: process.platform,
  getVersion: () => ipcRenderer.invoke('ed:get-version'),
  toggleFullscreen: () => ipcRenderer.invoke('ed:toggle-fullscreen'),
  isFullscreen: () => ipcRenderer.invoke('ed:is-fullscreen'),
  quitApp: () => ipcRenderer.invoke('ed:quit-app'),
  openFolderDialog: (defaultPath) => ipcRenderer.invoke('ed:open-folder-dialog', defaultPath || ''),
  openExternal: (url) => ipcRenderer.invoke('ed:open-external', String(url || '')),
  getDisplays: () => ipcRenderer.invoke('ed:get-displays'),
  writeClipboard: (text) => ipcRenderer.invoke('ed:write-clipboard', String(text ?? '')),
  updater: {
    getState: () => ipcRenderer.invoke('ed:updater-get-state'),
    check: () => ipcRenderer.invoke('ed:updater-check'),
    download: () => ipcRenderer.invoke('ed:updater-download'),
    install: () => ipcRenderer.invoke('ed:updater-install'),
    saveConfig: (cfg) => ipcRenderer.invoke('ed:updater-save-config', cfg || {}),
    onStateChange: (cb) => {
      if (typeof cb !== 'function') return () => {};
      const listener = (_event, state) => cb(state);
      ipcRenderer.on('ed:updater-state', listener);
      return () => ipcRenderer.removeListener('ed:updater-state', listener);
    }
  }
});
