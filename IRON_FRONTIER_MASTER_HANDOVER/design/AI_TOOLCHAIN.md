# Toolchain für KI-gestützte Spielentwicklung

## Pflicht und optionale Werkzeuge

Pflicht: bestehendes Git-Projekt, TypeScript/Vite/Babylon.js, vorhandene npm-Skripte, Vitest/Playwright oder dokumentierte äquivalente Tests, Browserprofiling, Build. Optionale Entwicklungswerkzeuge (keine Laufzeitabhängigkeit): Blender und ggf. Blender-MCP, Playwright-MCP, Chrome DevTools MCP, glTF Transform, Babylon Inspector/Sandbox/Node Material Editor, Figma/Penpot für UI, Poly Haven/ambientCG/Kenney für passend lizenzierte Assets, Material Maker und Gaea für Materialien/Terrain, Meshy/Tripo/fal für Konzept- oder Dekorationsmodelle. Integrationen nur nach tatsächlicher Verfügbarkeit, geprüfter Lizenz, genehmigter Konfiguration und Kostenfreigabe. Keine Behauptung, Tools seien installiert oder verbunden; Toolversionen vor Integration prüfen. Kein Zugriff auf Firmeninfrastruktur ohne Erlaubnis.

## Asset-Workflow

1. Aus Logikdaten Footprint, Ports, Kollision, Animation und LOD-Budget lesen; Asset-Task anlegen.
2. Konzeptbild/Blockout erzeugen; visuelles Ziel aus Art Direction übernehmen. Konzeptbild ist keine technische Zeichnung. Funktionale Maschinen bevorzugt prozedural/Blender; generative 3D-Modelle für Dekoration nur nach Cleanup und Lizenzprüfung.
3. Blender optional per Python-Script/headless in freigegebener Umgebung steuern; MCP optional. GLB exportieren, Maße/Pivot/Rotation/Materialien prüfen, ggf. glTF Transform nutzen. Kompression nur wenn Decoder lokal gebündelt und Offline-Test erfolgreich.
4. In Babylon importieren, Instancing und Animationen statusabhängig implementieren; keine Spielmechanik im Asset.
5. Playwright-Screenshot + Inspector + manuelle GPU-Prüfung. Bei Abweichung konkrete visuelle Fehler dokumentieren und korrigieren. Keine generierten Konzeptbilder als echte Spielscreenshots ausgeben.

## Agentenwechsel

AGENTS.md enthält tatsächliche Start-/Testbefehle und Architekturregeln. CLAUDE.md verweist darauf und auf Master-Handover. Fortschrittsdatei mit aktivem Release, Commit/Branch, P0-Status, ausgeführten Befehlen/Resultaten, offenen Blockern, Migrationen, Screenshots, Performance-Messungen und nächsten drei Aufgaben. Keine fremden Änderungen überschreiben. Dokumentationsänderungen am Release als ADR erfassen. Bei Neustart erst Baseline und letzten lauffähigen Stand verifizieren, dann eine konkrete offene Aufgabe implementieren. Deployment nur ausdrücklich freigegeben.
