// Puente mínimo entre las ventanas y el proceso principal.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('pet', {
  getSettings: () => ipcRenderer.invoke('settings:get'),
  set: (key, value) => ipcRenderer.invoke('settings:set', key, value),
  patch: (p) => ipcRenderer.invoke('settings:patch', p),
  undo: () => ipcRenderer.send('app:undo'),
  menu: () => ipcRenderer.send('app:menu'),
  ignoreMouse: (v) => ipcRenderer.send('pet:ignore-mouse', !!v),
  dragStart: () => ipcRenderer.send('pet:drag-start'),
  dragMove: (dx, dy) => ipcRenderer.send('pet:drag-move', dx, dy),
  dragEnd: () => ipcRenderer.send('pet:drag-end'),
  onSettings: (fn) => ipcRenderer.on('settings:changed', (e, s) => fn(s)),
  onRewind: (fn) => ipcRenderer.on('pet:rewind', (e, info) => fn(info)),
});
