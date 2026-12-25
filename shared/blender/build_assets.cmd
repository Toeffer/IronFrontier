@echo off
rem Baut alle Laborassets nach shared\assets\ (GLB) und shared\assets\previews\ (PNG).
rem build_assets.cmd [--only miner,smelter] [--no-render]
setlocal
if "%BLENDER%"=="" set "BLENDER=%LOCALAPPDATA%\Programs\Blender\blender-5.3.1-windows-x64\blender.exe"
if not exist "%BLENDER%" (echo Blender nicht gefunden: %BLENDER% & exit /b 2)
set "HERE=%~dp0"
"%BLENDER%" --background --factory-startup --python-exit-code 1 --python "%HERE%assets.py" -- --out "%HERE%..\assets" %*
exit /b %ERRORLEVEL%
