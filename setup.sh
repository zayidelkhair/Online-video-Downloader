#!/bin/bash
# Setup script for Video Downloader Pro - Windows

echo "🎬 Video Downloader Pro - Windows Setup"
echo "========================================"
echo ""

# Check for Node.js
echo "Checking Node.js installation..."
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 14+ from https://nodejs.org/"
    exit 1
fi
echo "✓ Node.js $(node --version) found"
echo ""

# Check for Python
echo "Checking Python installation..."
if ! command -v python &> /dev/null; then
    echo "❌ Python is not installed. Please install Python 3.8+ from https://www.python.org/"
    exit 1
fi
echo "✓ Python $(python --version) found"
echo ""

# Install yt-dlp
echo "Installing yt-dlp..."
pip install yt-dlp
if [ $? -eq 0 ]; then
    echo "✓ yt-dlp installed successfully"
else
    echo "⚠ Warning: yt-dlp installation may have issues"
fi
echo ""

# Install desktop app dependencies
echo "Installing desktop application dependencies..."
cd desktop-app
npm install
if [ $? -eq 0 ]; then
    echo "✓ Desktop app dependencies installed"
else
    echo "❌ Failed to install desktop app dependencies"
    exit 1
fi
cd ..
echo ""

echo "✓ Setup completed successfully!"
echo ""
echo "Next steps:"
echo "1. Start desktop app: cd desktop-app && npm start"
echo "2. In Chrome/Edge, go to chrome://extensions/ (or edge://extensions/)"
echo "3. Enable Developer mode"
echo "4. Click 'Load unpacked' and select chrome-extension folder"
echo "5. Start downloading videos!"
echo ""
