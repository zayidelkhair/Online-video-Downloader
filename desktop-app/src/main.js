const { app, BrowserWindow, Menu, ipcMain, dialog } = require('electron');
const path = require('path');
const DownloadManager = require('./download-manager');
const VideoDetector = require('./video-detector');
const ExtensionBridge = require('./extension-bridge');

let mainWindow;
let downloadManager;
let extensionBridge;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      enableRemoteModule: false,
    },
  });

  const startUrl = `file://${path.join(__dirname, '../public/index.html')}`;

  mainWindow.loadURL(startUrl);

  if (!app.isPackaged) mainWindow.webContents.openDevTools();

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.on('ready', () => {
  downloadManager = new DownloadManager();
  createWindow();
  extensionBridge = new ExtensionBridge(() => mainWindow);
  downloadManager.on('progress', (download) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('download:progress', download);
    }
  });
  downloadManager.on('complete', (download) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('download:complete', download);
    }
  });
  downloadManager.on('error', (download) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('download:error', download);
    }
  });
  createMenu();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (mainWindow === null) {
    createWindow();
  }
});

// IPC Handlers for download management
ipcMain.handle('download:add', async (event, downloadInfo) => {
  return downloadManager.addDownload(downloadInfo);
});

ipcMain.handle('download:pause', async (event, downloadId) => {
  return downloadManager.pauseDownload(downloadId);
});

ipcMain.handle('download:resume', async (event, downloadId) => {
  return downloadManager.resumeDownload(downloadId);
});

ipcMain.handle('download:cancel', async (event, downloadId) => {
  return downloadManager.cancelDownload(downloadId);
});

ipcMain.handle('download:getAll', async (event) => {
  return downloadManager.getAllDownloads();
});

ipcMain.handle('download:setFolder', async (event) => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory'],
  });
  if (!result.canceled) {
    const folder = result.filePaths[0];
    downloadManager.setDownloadFolder(folder);
    return folder;
  }
});

// IPC for video detection
ipcMain.handle('video:detect', async (event, url) => {
  const detector = new VideoDetector();
  return detector.detectVideos(url);
});

// IPC for settings
ipcMain.handle('settings:save', async (event, settings) => {
  const config = require('./config');
  return config.saveSettings(settings);
});

ipcMain.handle('settings:load', async (event) => {
  const config = require('./config');
  return config.loadSettings();
});

// Create application menu
function createMenu() {
  const template = [
    {
      label: 'File',
      submenu: [
        {
          label: 'Exit',
          accelerator: 'CmdOrCtrl+Q',
          click: () => {
            app.quit();
          },
        },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { label: 'Undo', accelerator: 'CmdOrCtrl+Z', role: 'undo' },
        { label: 'Redo', accelerator: 'CmdOrCtrl+Y', role: 'redo' },
        { type: 'separator' },
        { label: 'Cut', accelerator: 'CmdOrCtrl+X', role: 'cut' },
        { label: 'Copy', accelerator: 'CmdOrCtrl+C', role: 'copy' },
        { label: 'Paste', accelerator: 'CmdOrCtrl+V', role: 'paste' },
      ],
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'About',
          click: () => {
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: 'About Video Downloader Pro',
              message: 'Video Downloader Pro v1.0.0',
              detail: 'A professional video downloader for Windows',
            });
          },
        },
      ],
    },
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

// Native messaging with Chrome extension
ipcMain.on('extension-message', (event, data) => {
  if (extensionBridge) {
    extensionBridge.handleExtensionMessage(data, event);
  }
});

module.exports = { mainWindow, downloadManager, extensionBridge };
