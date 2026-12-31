'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('appApi', {
  openExternal: (url) => ipcRenderer.invoke('app:open-external', url),
  copy: (text) => ipcRenderer.invoke('app:copy', text),
  saveText: (payload) => ipcRenderer.invoke('app:save-text', payload),
  openText: (payload) => ipcRenderer.invoke('app:open-text', payload),
});
