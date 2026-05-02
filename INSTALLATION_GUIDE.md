# Video Downloader Pro - Installation Guide

## Overview
Video Downloader Pro is a professional video downloader for Windows that works with a Chrome/Edge extension. Download videos from YouTube, TikTok, Instagram, Vimeo, and other websites.

## System Requirements
- Windows 10 or later (64-bit)
- .NET Framework 4.5+
- Python 3.8+ (for yt-dlp backend)
- Node.js 14+ (for development)
- Chrome or Edge browser (for extension)

## Installation Steps

### 1. Install Desktop Application

#### Option A: Using Installer
```bash
cd desktop-app
npm install
npm run build:win
```

The installer will be created in `dist/` folder. Run it to install the application.

#### Option B: Manual Setup
```bash
cd desktop-app
npm install
npm start
```

### 2. Install Required Dependencies

#### yt-dlp (Video Downloader Backend)
```bash
# Install yt-dlp (requires Python)
pip install yt-dlp

# Or download from: https://github.com/yt-dlp/yt-dlp/releases
```

#### FFmpeg (Optional, for video conversion)
```bash
# Using Chocolatey
choco install ffmpeg

# Or download from: https://ffmpeg.org/download.html
```

### 3. Install Chrome/Edge Extension

1. **For Chrome:**
   - Open Chrome
   - Go to `chrome://extensions/`
   - Enable "Developer mode" (top right)
   - Click "Load unpacked"
   - Select the `chrome-extension` folder
   - Grant permissions when prompted

2. **For Edge:**
   - Open Edge
   - Go to `edge://extensions/`
   - Enable "Developer mode"
   - Click "Load unpacked"
   - Select the `chrome-extension` folder
   - Grant permissions when prompted

### 4. Configuration

Edit `desktop-app/src/config.js` to customize:
- Default download folder
- Default video quality
- Maximum concurrent downloads
- Proxy settings
- Notifications

## Usage

### Desktop App
1. Launch Video Downloader Pro
2. Go to "Add Download" tab
3. Paste video URL
4. Select quality
5. Click "Start Download"

### Browser Extension
1. Click extension icon in browser
2. Paste video URL or right-click video
3. Select quality
4. Click "Start Download"
5. Monitor progress in app

## Features

✅ Download from 100+ websites
✅ Multiple quality options (4K, Full HD, HD, SD, Audio)
✅ Pause/Resume downloads
✅ Batch downloads
✅ Chrome/Edge extension support
✅ Dark theme UI
✅ Download scheduler
✅ Auto-organize downloads
✅ Speed limiter
✅ Proxy support

## Supported Websites

- YouTube
- TikTok
- Instagram
- Vimeo
- Dailymotion
- Facebook
- Twitter/X
- Twitch
- 100+ more sites supported by yt-dlp

## Troubleshooting

### Extension not connecting to app
1. Make sure desktop app is running
2. Check Windows Firewall settings
3. Restart both browser and app

### Downloads not starting
1. Check internet connection
2. Verify URL is valid
3. Try different quality setting
4. Check download folder permissions

### Slow download speed
1. Close other applications
2. Check internet connection
3. Try different quality
4. Check if ISP is throttling

## Command Line Usage

```bash
# Start application
npm start

# Build for distribution
npm run build

# Run in development mode
npm run dev
```

## File Structure

```
├── desktop-app/          # Main desktop application
│   ├── src/             # Source code
│   ├── public/          # Static assets
│   └── package.json     # Dependencies
│
├── chrome-extension/     # Chrome/Edge extension
│   ├── manifest.json    # Extension manifest
│   ├── background.js    # Service worker
│   ├── content.js       # Content script
│   ├── popup.html       # Extension popup
│   └── popup.js         # Popup logic
│
└── shared/              # Shared utilities
    └── config.json      # Configuration
```

## Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| Ctrl+Shift+V | Toggle extension |
| Ctrl+N | New download |
| Ctrl+P | Pause all |
| Ctrl+R | Resume all |
| Ctrl+Q | Quit app |

## API Integration

### Add Download
```javascript
await window.downloadAPI.addDownload({
  url: 'https://example.com/video.mp4',
  title: 'Video Title',
  quality: 'best'
});
```

### Get Download Status
```javascript
const downloads = await window.downloadAPI.getAllDownloads();
```

### Pause Download
```javascript
await window.downloadAPI.pauseDownload(downloadId);
```

## Firewall Rules

Make sure your firewall allows:
- Outbound: HTTPS (port 443)
- Local: TCP (port 9222) - for extension communication

## Settings File Location

Windows: `C:\Users\[YourUsername]\AppData\Roaming\video-downloader-pro\`

## Support & Issues

Report issues on GitHub or contact support@videodl.pro

## License

MIT License - See LICENSE file for details

## Updates

The app will check for updates automatically. To update:
1. Run the installer again
2. Or download latest version from releases

---

**Version:** 1.0.0  
**Last Updated:** 2026-01-01
