const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  storeGet: (key) => ipcRenderer.invoke('store:get', key),
  storeSet: (key, value) => ipcRenderer.invoke('store:set', key, value),
  notify: (title, body) => ipcRenderer.invoke('notify', title, body),
  updateTray: (status, timeText) => ipcRenderer.invoke('update-tray', status, timeText),
  onCommand: (callback) => ipcRenderer.on('command', (_, cmd) => callback(cmd))
});
