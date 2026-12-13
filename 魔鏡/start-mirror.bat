@echo off
setlocal EnableExtensions
cd /d "%~dp0"

rem ===========================================================
rem  Magic Mirror - local launcher
rem  Camera / mic / speech only work on http://127.0.0.1 .
rem  Opening index.html directly (file://) will not get camera.
rem  This helper is NOT part of the project, delete it anytime.
rem ===========================================================

set PORT=8000
set URL=http://127.0.0.1:%PORT%/index.html

netstat -ano | findstr /r /c:"LISTENING" | findstr /c:":%PORT% " >nul
if not errorlevel 1 (
  echo [OK] A local server is already running on port %PORT%.
  echo [OK] Opening %URL%
  start "" "%URL%"
  ping -n 3 127.0.0.1 >nul
  echo.
  echo If the browser did not open, paste this manually:
  echo %URL%
  ping -n 6 127.0.0.1 >nul
  exit /b 0
)

where python >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Python not found in PATH.
  echo         Install Python, or serve this folder with any static server.
  pause
  exit /b 1
)

echo [INFO] Starting local server on port %PORT% ...
start "Magic Mirror Server" /min python -m http.server %PORT% --bind 127.0.0.1
ping -n 3 127.0.0.1 >nul

start "" "%URL%"
echo.
echo [INFO] Opened: %URL%
echo [INFO] Server runs in the minimized black window. Close it to stop.
echo [INFO] If the page is blank, press refresh once.
ping -n 6 127.0.0.1 >nul
exit /b 0
