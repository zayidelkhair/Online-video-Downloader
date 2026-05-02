const WebSocket = require('ws');

class ExtensionBridge {
  constructor(getMainWindow) {
    this.getMainWindow = getMainWindow;
    this.wss = null;
    this.clients = new Set();
    this.initWebSocketServer();
  }

  initWebSocketServer() {
    // WebSocket server for Chrome/Edge extension communication
    this.wss = new WebSocket.Server({ host: '127.0.0.1', port: 9222 });

    this.wss.on('connection', (ws) => {
      this.clients.add(ws);

      ws.on('message', (data) => {
        try {
          const message = JSON.parse(data.toString());
          this.handleExtensionMessage(message, ws);
        } catch (error) {
          console.error('Error parsing extension message:', error);
          this.sendResponse(ws, { error: 'Invalid JSON' });
        }
      });

      ws.on('close', () => {
        this.clients.delete(ws);
      });

      ws.on('error', (error) => {
        console.error('WebSocket error:', error);
        this.clients.delete(ws);
      });
    });

    this.wss.on('listening', () => {
      console.log('Extension WebSocket server listening on ws://127.0.0.1:9222');
    });
  }

  handleExtensionMessage(message, socket) {
    const { type, payload } = message;

    switch (type) {
      case 'DETECT_VIDEO':
        this.detectVideo(payload, socket);
        break;
      case 'ADD_DOWNLOAD':
        this.addDownload(payload, socket);
        break;
      case 'GET_STATUS':
        this.getDownloadStatus(payload, socket);
        break;
      case 'PING':
        this.sendResponse(socket, { type: 'PONG', status: 'connected' });
        break;
      default:
        console.log('Unknown message type:', type);
    }
  }

  async detectVideo(payload, socket) {
    try {
      const mainWindow = this.getMainWindow?.();
      if (!mainWindow) {
        this.sendResponse(socket, { error: 'App window not ready' });
        return;
      }

      const urlLiteral = JSON.stringify(payload.url);
      const result = await mainWindow.webContents.executeJavaScript(
        `window.videoAPI.detectVideos(${urlLiteral})`
      );

      this.sendResponse(socket, {
        type: 'VIDEO_DETECTED',
        videos: result,
      });
    } catch (error) {
      this.sendResponse(socket, { error: error.message });
    }
  }

  async addDownload(payload, socket) {
    try {
      const mainWindow = this.getMainWindow?.();
      if (!mainWindow) {
        this.sendResponse(socket, { error: 'App window not ready' });
        return;
      }

      const payloadLiteral = JSON.stringify(payload);
      const result = await mainWindow.webContents.executeJavaScript(
        `window.downloadAPI.addDownload(${payloadLiteral})`
      );

      this.sendResponse(socket, {
        type: 'DOWNLOAD_ADDED',
        data: result,
      });
    } catch (error) {
      this.sendResponse(socket, { error: error.message });
    }
  }

  async getDownloadStatus(payload, socket) {
    try {
      const mainWindow = this.getMainWindow?.();
      if (!mainWindow) {
        this.sendResponse(socket, { error: 'App window not ready' });
        return;
      }

      const result = await mainWindow.webContents.executeJavaScript(
        'window.downloadAPI.getAllDownloads()'
      );

      this.sendResponse(socket, {
        type: 'DOWNLOAD_STATUS',
        downloads: result,
      });
    } catch (error) {
      this.sendResponse(socket, { error: error.message });
    }
  }

  sendResponse(socket, response) {
    try {
      socket.send(JSON.stringify(response));
    } catch (error) {
      console.error('Error sending response:', error);
    }
  }

  broadcastMessage(message) {
    const data = JSON.stringify(message);
    this.clients.forEach((socket) => {
      try {
        socket.send(data);
      } catch (error) {
        console.error('Error broadcasting:', error);
      }
    });
  }
}

module.exports = ExtensionBridge;
