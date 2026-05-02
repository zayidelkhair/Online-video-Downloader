# Video Downloader Pro - Developer Guide

## Project Overview

Video Downloader Pro is a modern desktop application with browser extension support for downloading videos from any website. Built with Electron and Node.js.

## Architecture

### Components

1. **Desktop Application (Electron)**
   - Main process: `desktop-app/src/main.js`
   - Renderer: `desktop-app/public/index.html` + `app.js`
   - Download management
   - Settings persistence

2. **Chrome/Edge Extension**
   - Manifest v3
   - Service worker background script
   - Content scripts
   - Popup interface

3. **Backend Services**
   - Download Manager: Handles file downloads
   - Video Detector: Detects videos on pages
   - Extension Bridge: Native messaging with browser

## Development Setup

### Prerequisites
```bash
# Install Node.js 14+
# Install Python 3.8+
# Install yt-dlp: pip install yt-dlp
```

### Installation
```bash
cd desktop-app
npm install
npm start
```

### Development Commands
```bash
npm run dev           # Run with dev tools
npm run build        # Build installer
npm run build:win    # Windows build only
```

## File Structure

```
desktop-app/
├── src/
│   ├── main.js              # Electron main process
│   ├── preload.js          # IPC bridge
│   ├── download-manager.js # Download logic
│   ├── video-detector.js   # Video detection
│   ├── extension-bridge.js # App/Extension comm
│   └── config.js           # Settings
├── public/
│   ├── index.html          # Main UI
│   └── app.js              # UI logic
└── package.json

chrome-extension/
├── manifest.json           # Extension config
├── background.js           # Service worker
├── content.js             # Page scripts
├── popup.html             # Popup UI
└── popup.js               # Popup logic

shared/
├── config.json            # Default config
└── utils.js              # Shared utilities
```

## Key Modules

### Download Manager
```javascript
// Usage
const dm = new DownloadManager();
dm.addDownload({
  url: 'https://example.com/video.mp4',
  title: 'Video Title',
  quality: 'best'
});
```

### Video Detector
```javascript
// Usage
const vd = new VideoDetector();
const videos = await vd.detectVideos('https://example.com');
```

### Extension Bridge
```javascript
// Usage
const bridge = new ExtensionBridge(mainWindow);
// Automatically handles browser communication
```

## IPC Communication

### Download APIs
```javascript
// Add download
ipcMain.handle('download:add', (event, downloadInfo) => {...});

// Pause/Resume
ipcMain.handle('download:pause', (event, downloadId) => {...});
ipcMain.handle('download:resume', (event, downloadId) => {...});

// Get all downloads
ipcMain.handle('download:getAll', (event) => {...});
```

### Settings APIs
```javascript
ipcMain.handle('settings:save', (event, settings) => {...});
ipcMain.handle('settings:load', (event) => {...});
```

## Extension APIs

### Background Script
```javascript
// Detect videos
chrome.runtime.onMessage.addListener((request) => {
  if (request.action === 'detect-videos') {
    detectVideos(request.url);
  }
});
```

### Content Script
```javascript
// Inject UI for video download
function showDownloadUI(url, title) {
  // Creates overlay with download options
}
```

## Configuration

Edit `desktop-app/src/config.js`:
```javascript
{
  downloadFolder: '~/Downloads/VideoDownloads',
  defaultQuality: 'best',
  maxConcurrentDownloads: 3,
  showNotifications: true,
  // ... more options
}
```

## Building & Distribution

### Windows Build
```bash
cd desktop-app
npm run build:win
```

Output: `dist/Video Downloader Pro Setup 1.0.0.exe`

### Code Signing (Optional)
Add certificate path in `package.json`:
```json
"build": {
  "win": {
    "certificateFile": "path/to/cert.pfx"
  }
}
```

## Testing

### Desktop App
```bash
npm start
# Test in development mode with devtools
```

### Extension
```bash
1. Load unpacked in chrome://extensions/
2. Test in browser console
3. Check background script logs
```

## Common Issues

### yt-dlp not found
```bash
python -m pip install --upgrade yt-dlp
```

### Extension connection failed
- Ensure desktop app is running
- Check firewall settings
- Verify port 9222 is available

### Slow downloads
- Check internet speed
- Try lower quality
- Disable proxy if enabled

## Performance Tips

1. **Limit concurrent downloads:** Set `maxConcurrentDownloads` to 3-5
2. **Use quality appropriate for speed:** Lower quality = faster
3. **Enable browser caching** for metadata
4. **Optimize FFmpeg** if doing conversions

## Security Considerations

1. Validate all URLs before downloading
2. Sanitize filenames to prevent path traversal
3. Use HTTPS for all connections
4. Verify extension permissions
5. Keep dependencies updated

## Future Enhancements

- [ ] Playlist support
- [ ] Video preview
- [ ] Download scheduler
- [ ] Advanced filters
- [ ] Cloud storage integration
- [ ] Video converter
- [ ] REST API
- [ ] Firefox extension

## Contributing

1. Fork repository
2. Create feature branch
3. Make changes
4. Add tests
5. Submit pull request

## License

MIT License - See LICENSE file

## Support

- GitHub Issues: Report bugs
- Documentation: See README.md
- FAQ: See INSTALLATION_GUIDE.md

---

Happy coding! 🚀
