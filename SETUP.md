# Video Downloader Pro - Setup Instructions

## Quick Start

### Step 1: Install Dependencies
```bash
cd desktop-app
npm install
```

### Step 2: Install yt-dlp
```bash
# Make sure you have Python 3.8+ installed
pip install yt-dlp
```

### Step 3: Start Desktop App
```bash
npm start
```

### Step 4: Install Chrome Extension
1. Open Chrome and go to `chrome://extensions/`
2. Enable "Developer mode"
3. Click "Load unpacked"
4. Select the `chrome-extension` folder from this project
5. Grant all permissions

### Step 5: Start Downloading!
- Use the desktop app or browser extension
- Paste any video URL
- Select quality
- Click Download

## Build for Distribution

```bash
cd desktop-app
npm run build:win
```

The installer will be created in `dist/` folder.

## Project Structure

```
IDM - implemination open sourced/
├── desktop-app/
│   ├── src/
│   │   ├── main.js                 # Electron main process
│   │   ├── preload.js              # IPC bridge
│   │   ├── download-manager.js     # Download logic
│   │   ├── video-detector.js       # Video detection
│   │   ├── extension-bridge.js     # Extension communication
│   │   └── config.js               # Settings management
│   ├── public/
│   │   ├── index.html              # Main UI
│   │   └── app.js                  # UI logic
│   └── package.json
│
├── chrome-extension/
│   ├── manifest.json               # Extension config
│   ├── background.js               # Service worker
│   ├── content.js                  # Page content script
│   ├── popup.html                  # Extension popup UI
│   └── popup.js                    # Popup logic
│
└── Documentation files
```

## Features Implemented

✅ Desktop Application (Electron)
✅ Chrome Extension with popup UI
✅ Video detection and download management
✅ Quality selection (4K to audio-only)
✅ Pause/Resume functionality
✅ Progress tracking
✅ Settings management
✅ Dark theme UI
✅ Extension bridge for app communication
✅ Download scheduler support

## Technologies Used

- **Desktop:** Electron, Node.js
- **Extension:** Chrome Extension API
- **Backend:** yt-dlp, FFmpeg
- **UI:** HTML5, CSS3, Vanilla JavaScript
- **Communication:** WebSocket, Native Messaging

## Next Steps

1. **Customize Settings:** Edit `desktop-app/src/config.js`
2. **Add More Features:**
   - Download scheduler
   - Proxy support
   - Video preview
   - Playlist support
   - Cloud integration
3. **Package for Release:** Run `npm run build:win`
4. **Publish Extension:** Submit to Chrome Web Store

## Troubleshooting

### "Extension connection failed"
- Ensure desktop app is running
- Check Windows Firewall

### "yt-dlp command not found"
- Install Python and yt-dlp: `pip install yt-dlp`
- Make sure Python is in PATH

### Download not starting
- Check internet connection
- Verify URL format
- Try different video quality

## Support

For issues or questions, check:
- INSTALLATION_GUIDE.md for detailed setup
- Individual component README files
- GitHub issues section

## Keyboard Shortcuts

| Key | Action |
|-----|--------|
| Ctrl+Shift+V | Toggle extension |
| Ctrl+N | New download |
| Ctrl+Q | Quit app |

---

Ready to download videos! 🎬
