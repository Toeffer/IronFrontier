@echo off
rem Baut ein Gebaeude: build.cmd <name> [--cells N] [--no-render]
rem Ergebnis: art\blender\out\<name>\<name>.glb und Vorschaubilder <name>_*.png
setlocal
if "%~1"=="" (echo Aufruf: build.cmd ^<name^> [--cells N] [--no-render] & exit /b 2)
if "%BLENDER%"=="" set "BLENDER=%LOCALAPPDATA%\Programs\Blender\blender-5.3.1-windows-x64\blender.exe"
if not exist "%BLENDER%" (echo Blender nicht gefunden: %BLENDER% & exit /b 2)
set "HERE=%~dp0"
set "NAME=%~1"
shift
"%BLENDER%" --background --factory-startup --python-exit-code 1 --python "%HERE%buildings\%NAME%.py" -- --out "%HERE%out\%NAME%" %1 %2 %3
exit /b %ERRORLEVEL%
