# Asset-Katalog und grafische Skalierung

Verbindliche Farbpalette, PBR-Materialien, UI-Stil und Originalkonzept siehe `../reference/ART_DIRECTION.md` und `../reference/docs/concepts/`. Frontier Industrial: Industrieorange #D88A2D, Graphit #29343A, Stahl #849398, Petrol #32666A, Energie-Cyan #53CFD0, Prozesshitze #FF9B42. Natürliche Landschaft, glaubwürdige Gebrauchsspuren, klare maschinenspezifische Silhouetten. Kein Kopieren von Originalspielmodellen.

## Technischer Vertrag

1 Welt-Einheit = 1 m; bestehendes 4-m-Raster als Basis. Pivot Boden/Zellmitte, Standardausgang +z, Eingang -z; Ports nach Rotation und Footprint testen. Visueller Portstandard aus Art Direction (Mitte 0,95 m, Bandoberfläche 0,85 m) nur übernehmen, sofern bestehende Implementierung kompatibel; Multi-Zellen-Portpositionen explizit in Daten. Kollisionsproxy und logischer Footprint sind unabhängig von optischer Detailgeometrie. GLB mit einheitlichem Importadapter, keine individuellen zufälligen Korrekturrotationen. Maschinenanimation aus Simulationsstatus, keine Logik durch Animation. Instancing/LOD nach Messung, Texturen gemeinsam, PBR, keine 4K-Textur pro Kleinteil.

| Assetgruppe | Maße / Budget (Startwerte) | Merkmal |
|---|---|---|
| Miner, Schmelzer, Konstruktor, Generator | je 4×4 m Zelle; ca. 3–4k Dreiecke | Bohrturm, Glutkammer, Presse, Turbine |
| Lager, Splitter, Bänder | 4×4 m Zelle; 500–1.800 Dreiecke | Ports, Füllstand, Pfeile, sichtbare Items |
| Assembler / Stahlwerk V0.3 | 8×8 m Footprint; ≤8k Dreiecke | mehrere Inputports / getrennte Schlackeabfuhr |
| Koksofen / Forschungslabor | 4×4 m; ≤4k | Kammer / Terminal mit Status |
| Fundamente, Masten, Merger | 4×4 m Raster; 300–1.500 | modular, funktionale klare Silhouette |
| Chemie V0.4 | 4×4 bis 8×8 m; ≤8k | Tanks, Pumpen, Rohrports, farblich/mit Symbol markiert |
| Elektronik V0.5 | 4×4 bis 8×8 m; ≤8k | saubere Fertigungskammer, Signalpanel |
| Logistik V0.6 | Fahrzeug- und Schienenmodule | definierte Spurweite und Depotanschlüsse |
| Energie V0.7 | Multi-Zellen-Gebäude | Kühlturm, Turbine, Speicherstatus; keine echten Bauanleitungen |
| Siedlungen V0.8–0.9 | modulare Gebäudekits, LOD-Gruppen | Wohn-/Service-/Versorgungsgebäude, regionale Silhouette |
| Orbit 1.x (früher V0.10–1.0) | Raumhafen-/Stationsmodule | Andockpunkte, Hitzeschutz, Solarflächen |
| Stellar/galaktisch V2–3 | prozedurale Modulsets und Kartenicons | Größenmaßstab durch Vergleich, nicht jedes Objekt gleichzeitig rendern |

## Asset-Metadaten und QA

Pro Asset `assetId`, `file`, `source`, `license`, `author`, `generatedBy` (falls KI), `footprint`, `pivot`, `portMapping`, `bounds`, `triangleCount`, `materialIds`, `lods`, `animationClips`. Herkunft/Download-/Generierungsdatum dokumentieren. Lizenz- und Rechteprüfung vor Nutzung, keine vertraulichen Projektdateien an externe Generatoren. Jede Assetänderung in Vierfachrotation, neben Band, bei Tag/Nacht (falls vorhanden) und in Abstand prüfen. Fehlerhafte Geometrie, Clipping, Z-Fighting und fehlende Texturen beheben. Screenshot-Referenzen mit Seed, Kamera, Grafikprofil und Releaseversion sichern.

## Vertical Slice V0.3

Eine tatsächlich produzierende Referenzfabrik mit Originalmaschinen + Stahlwerk/Assembler, fünf Materialarten auf Bändern, Stromstatus, zwei Rohstoffstellen, gut lesbarer HUD/Technologieansicht und stimmiger Landschaft. Erst einfache maßhaltige Modelle, danach hochwertige modulare Details. Qualitätsstandard auf neue Maschinen übertragen, keine 100 Modelle im Voraus. Prozedurale Fallback-Assets bleiben nutzbar, wenn Blender/GLB nicht verfügbar. UI und Bauvorschau ebenso Teil der visuellen Abnahme wie Landschaft.
