@echo off
REM Setup script for Video Downloader Pro - Windows

REM Add Node.js default installation path to PATH
set "PATH=%PATH%;C:\Program Files\nodejs\"

echo.
echo 🎬 Video Downloader Pro - Windows Setup
echo ======================================== 
echo.

REM Check for Node.js
echo Checking Node.js installation...
where node >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo ❌ Node.js is not installed. Please install from https://nodejs.org/
    pause
    exit /b 1
)
for /f "tokens=*" %%i in ('node --version') do set NODE_VERSION=%%i
echo ✓ Node.js %NODE_VERSION% found
echo.

REM Check for Python
echo Checking Python installation...
where python >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo ❌ Python is not installed. Please install from https://www.python.org/
    pause
    exit /b 1
)
for /f "tokens=*" %%i in ('python --version') do set PYTHON_VERSION=%%i
echo ✓ %PYTHON_VERSION% found
echo.

REM Install yt-dlp
echo Installing yt-dlp...
python -m pip install yt-dlp
if %ERRORLEVEL% EQU 0 (
    echo ✓ yt-dlp installed successfully
) else (
    echo ⚠ Warning: yt-dlp installation may have issues
)
echo.

REM Install desktop app dependencies
echo Installing desktop application dependencies...
cd desktop-app
call npm install
if %ERRORLEVEL% EQU 0 (
    echo ✓ Desktop app dependencies installed
) else (
    echo ❌ Failed to install desktop app dependencies
    pause
    exit /b 1
)
cd ..
echo.

echo ✓ Setup completed successfully!
echo.
echo Next steps:
echo 1. Start desktop app: cd desktop-app ^&^& npm start
echo 2. In Chrome/Edge, go to chrome://extensions/ or edge://extensions/
echo 3. Enable Developer mode
echo 4. Click 'Load unpacked' and select the chrome-extension folder
echo 5. Start downloading videos!
echo.
pause
