# Video Downloader Pro

A professional video downloader for Windows with Chrome/Edge extension support. Download videos from YouTube, TikTok, Instagram, Vimeo, and 100+ other websites.

## 🎯 Features

- ✅ Download videos from 100+ websites
- ✅ Support for multiple video qualities (4K, 1080p, 720p, 480p, Audio-only)
- ✅ Chrome and Edge browser extension
- ✅ Pause/Resume downloads
- ✅ Batch downloading support
- ✅ Dark mode UI
- ✅ Video quality detection
- ✅ Progress tracking with speed and ETA
- ✅ Download scheduler
- ✅ Proxy support
- ✅ Lightweight and fast

## 📋 Requirements

- Windows 10/11 (64-bit)
- Node.js 14+
- Python 3.8+
- Chrome or Edge browser
- 100MB free disk space

## 🚀 Quick Start

### Automatic Setup (Recommended)

**Windows:**
```bash
setup.bat
```

**Linux/Mac:**
```bash
bash setup.sh
```

### Manual Setup

1. **Install dependencies:**
```bash
cd desktop-app
npm install
pip install yt-dlp
```

2. **Start desktop app:**
```bash
npm start
```

3. **Install Chrome Extension:**
   - Open Chrome → `chrome://extensions/`
   - Enable Developer mode
   - Click "Load unpacked"
   - Select `chrome-extension` folder

## 📖 Usage

### Desktop Application
1. Launch Video Downloader Pro
2. Navigate to "Add Download" tab
3. Paste video URL
4. Select quality
5. Click "Start Download"

### Chrome/Edge Extension
1. Click the extension icon
2. Paste video URL
3. Select quality
4. Click "Download"

## 🌐 Supported Websites

- YouTube
- TikTok
- Instagram
- Vimeo
- Dailymotion
- Facebook
- Twitter/X
- Twitch
- Plus 100+ more via yt-dlp

## 📁 Project Structure

```
├── desktop-app/           # Main Electron application
│   ├── src/              # Source code
│   │   ├── main.js       # Electron main process
│   │   ├── download-manager.js
│   │   ├── video-detector.js
│   │   └── extension-bridge.js
│   ├── public/           # UI files
│   │   ├── index.html
│   │   └── app.js
│   └── package.json
│
├── chrome-extension/      # Browser extension
│   ├── manifest.json
│   ├── background.js
│   ├── content.js
│   ├── popup.html
│   └── popup.js
│
├── SETUP.md              # Quick setup guide
└── INSTALLATION_GUIDE.md # Detailed installation
```

## ⌨️ Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| Ctrl+Shift+V | Toggle extension |
| Ctrl+N | New download |
| Ctrl+P | Pause all |
| Ctrl+R | Resume all |
| Ctrl+Q | Quit app |

## 🔧 Build for Distribution

```bash
cd desktop-app
npm run build:win
```

Installer will be in `dist/` folder.

## 🆘 Troubleshooting

**Extension won't connect:**
- Ensure desktop app is running
- Check Windows Firewall settings
- Restart both browser and app

**yt-dlp not found:**
```bash
pip install --upgrade yt-dlp
```

**Slow downloads:**
- Close bandwidth-heavy applications
- Try different video quality
- Check internet connection speed

## 📚 Documentation

- [SETUP.md](SETUP.md) - Quick setup guide
- [INSTALLATION_GUIDE.md](INSTALLATION_GUIDE.md) - Detailed instructions

## 🔐 Privacy & Security

- No data collection
- No registration required
- All downloads are local
- Open source code
- No ads or tracking

## 📝 License

MIT License - Free for personal and commercial use

## 🤝 Contributing

Contributions welcome! Fork the repository and submit pull requests.

## 💬 Support

- Check documentation files
- Review GitHub issues
- Contact support

## 🎁 Features Coming Soon

- [ ] Video preview thumbnails
- [ ] Playlist download support
- [ ] Cloud integration
- [ ] Video converter
- [ ] Download scheduler
- [ ] Advanced filtering
- [ ] REST API

## 📊 Changelog

### Version 1.0.0
- Initial release
- Desktop app with full download management
- Chrome/Edge extension support
- Video detection from 100+ websites
- Pause/Resume functionality

---

**Download Videos Easily with Video Downloader Pro** 🎬

Made with ❤️ for video enthusiasts
