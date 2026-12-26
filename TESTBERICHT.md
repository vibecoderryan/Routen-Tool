# Prüfung – Routen Tool 1.3

Erfolgreich geprüft:
- JavaScript-Syntax aller Skripte und Leaflet.
- HTML-IDs, referenzierte lokale Assets und Dateistruktur ohne Unterordner.
- Stil-Transformation mit OpenMapTiles-förmigen Testdaten: individuelle Farben, monochrome Palette, Straßenfilter (Legacy- und Ausdrucksfilter), separate Beschriftung, relative Ressourcenpfade, unveränderte Ausgangsdaten.
- Simulierte Anwendungsinitialisierung inklusive der bisherigen Projekte, Zeichenwerkzeuge, Ebenen, Gruppen, Historie, Routenverarbeitung, Projektübersicht und Exporte.
- Simulierte Kartensteuerung: Bestätigung/Ablehnen, Raster- und Vektorstilwechsel, iframe-Sandbox, Nachrichtenvalidierung, Zoomabgleich, Farbanpassung, Beschriftungen, Speicherung und erneute Freigabe. Kein aktiver Hintergrund bei Dashboard-/Schemaansicht.
- Simulierter Vektor-Renderer: Initialisierung, Stilwechsel, Positionsabgleich, PNG-Snapshot für Kartendruck.
- ZIP-Integritätsprüfung.

Einschränkungen:
- Die Tests wurden mit Test-DOM, Test-Karte und Test-Stildaten durchgeführt, nicht mit tatsächlichen WebGL-, Leaflet- oder OpenFreeMap-Netzanfragen.
- Der Chromium-Starter verweist auf ein fehlendes Browserprogramm; ein visueller PC-/iOS-Test und echte Druckprüfung waren nicht möglich.
- Aktuelle Online-Verfügbarkeit, CORS-/WebGL-Verhalten und das isolierte Renderer-Zusammenspiel in Safari müssen nach dem Netlify-Deployment geprüft werden.
- Vektorstile sind optional und internetabhängig; die Standard-Rasterkarte und leere Zeichenfläche bilden die Alternativen. Keine Offline-Kacheln.
