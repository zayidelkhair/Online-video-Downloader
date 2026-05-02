const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('downloadAPI', {
  addDownload: (downloadInfo) => ipcRenderer.invoke('download:add', downloadInfo),
  pauseDownload: (downloadId) => ipcRenderer.invoke('download:pause', downloadId),
  resumeDownload: (downloadId) => ipcRenderer.invoke('download:resume', downloadId),
  cancelDownload: (downloadId) => ipcRenderer.invoke('download:cancel', downloadId),
  getAllDownloads: () => ipcRenderer.invoke('download:getAll'),
  setDownloadFolder: () => ipcRenderer.invoke('download:setFolder'),
  onDownloadProgress: (callback) => ipcRenderer.on('download:progress', callback),
  onDownloadComplete: (callback) => ipcRenderer.on('download:complete', callback),
  onDownloadError: (callback) => ipcRenderer.on('download:error', callback),
});

contextBridge.exposeInMainWorld('videoAPI', {
  detectVideos: (url) => ipcRenderer.invoke('video:detect', url),
});

contextBridge.exposeInMainWorld('settingsAPI', {
  saveSettings: (settings) => ipcRenderer.invoke('settings:save', settings),
  loadSettings: () => ipcRenderer.invoke('settings:load'),
});

contextBridge.exposeInMainWorld('extensionAPI', {
  sendExtensionMessage: (message) => ipcRenderer.send('extension-message', message),
  onExtensionMessage: (callback) => ipcRenderer.on('extension-message', callback),
});
