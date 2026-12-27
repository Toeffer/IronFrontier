@echo off
rem Startet das Spiel aus dem Nachbarordner mit den neuen Gebaeuden. Eigener Port, also getrennte Spielstaende.
cd /d "%~dp0..\..\IronFrontier_Labormodelle"
if not exist dist\index.html call npm run build
call npx vite preview --host 127.0.0.1 --port 43876 --strictPort --open
if errorlevel 1 pause
