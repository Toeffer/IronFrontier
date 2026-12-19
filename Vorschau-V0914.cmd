@echo off
setlocal
cd /d "%~dp0desktop" || exit /b 1
if not exist "..\dist\index.html" (
  echo Bitte zuerst im Projektordner npm.cmd run build ausfuehren.
  pause
  exit /b 1
)
if not exist "node_modules\electron\dist\electron.exe" (
  echo Bitte zuerst im Ordner desktop npm.cmd ci ausfuehren.
  pause
  exit /b 1
)
set "ELECTRON_RUN_AS_NODE="
set "IRON_FRONTIER_USER_DATA=%~dp0.local\v0914-spielprofil"
if not exist "%IRON_FRONTIER_USER_DATA%" (
  mkdir "%IRON_FRONTIER_USER_DATA%" || exit /b 1
)
"node_modules\electron\dist\electron.exe" .
