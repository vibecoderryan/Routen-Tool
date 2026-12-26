# Prüfung – Routen Tool 1.1

Erfolgreich geprüft:
- JavaScript-Syntax (Node.js).
- Einmalige HTML-IDs, Referenzen aus JavaScript und aria-controls sowie vorhandene lokale Skript- und Stylesheet-Dateien.
- Funktionssimulation der gesamten Anwendungsinitialisierung mit Test-DOM, Test-Karte und lokalem Speicher: bestehende Projekte der Version 1.0, Projektübersicht und Suche, Auswahl eines Projekts, Theme-Wechsel und Speicherung, Navigation ohne Verlust des geöffneten Projekts, Punktwerkzeug, Routenverarbeitung mit simuliertem OSRM-Ergebnis, Projektspeicherung und Kopieren, 45°-Ansicht und Aufruf von SVG-/JSON-Export und Druck, Eigenschaften-Register und mobiles Ein-/Ausklappen, Neuanlage.
- ZIP-Integritätsprüfung.

Einschränkungen:
- Die Tests simulieren DOM, Kartenbibliothek und OSRM und ersetzen keinen visuellen Browsertest.
- Kein echter Browser verfügbar (/usr/bin/chromium verweist auf ein fehlendes Browserprogramm).
- Responsive Darstellung, Druckergebnis, echte OSM-Kacheln und Live-Routing konnten deshalb nicht in Chromium/Safari visuell geprüft werden.
- Noch kein Deployment auf Netlify durchgeführt.

Zusätzliche Paketprüfung: Alle Dateien im ZIP-Hauptverzeichnis. Die umgestellten HTML- und CSS-Asset-Verweise wurden statisch auf Existenz geprüft.
