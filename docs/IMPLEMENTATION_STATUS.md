# Entwicklungsstand
Verbindliche Quelle ist IRON_FRONTIER_HANDOVER.md. Ausgangslage am 09.12.2026 waren ein leeres Git-Repository mit unversionierter Spezifikation und dem HTML-Prototyp.
## M0 in Arbeit
Lokales Vite-Projekt mit separatem Renderer und Prüfbefehlen. Einstieg über npm ci und npm run dev. M1–M7 sind offen.

## M0 – Projektstart
npm ci --offline, Typecheck, ESLint, Vitest (1), Build und Edge-WebGL-2-Smoke (1) bestanden. Der Standardport war belegt, die Browserprüfung nutzt Port 43871. Node 24.18.0, npm 11.16.0. Der Prototyp liegt bytegleich in legacy. Renderer lädt beide Shaderübersetzer lokal. Weiter mit Welt, Bewegung und Fokusprüfung.

