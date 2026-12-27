# Prüfbericht – Routen Tool 1.8, 27.12.2026

**Prüfumgebung:** tatsächlicher Chromium-Browser über Playwright, lokaler HTTP-Server; Desktop 1366×900 und mobiler Viewport 430×932 mit Touch, DPR 2. Kein Netlify-Deployment und kein Raspberry Pi oder Safari/iPhone-Hardware verändert oder getestet. Alle verwendeten Koordinaten/Testdaten öffentlich und synthetisch, keine persönlichen Projekte.

## Erfolgreich
- Seite startet ohne JavaScript-Ausnahme, Projektübersicht und Editor, mehrere Wegpunkte im Karteneditor, mobile Touchpunkte, mobile Breite 430 px ohne horizontales Seitenoverflow. Screenshots von Desktop und Mobile visuell angesehen.
- 45°- und 90°-SVG-Pfade numerisch geprüft; Schema-Wegpunkt tatsächlich per Maus gezogen, Original-Koordinaten unverändert. 90°-Geometrie mit rechtwinkligen Segmenten.
- Import eines Altprojekts im bisherigen JSON-Format (v1), bestehende Koordinaten erhalten. Lokale Projektspeicherung, Neuöffnung nach Reload, Ordnerinformation, Duplizieren, Papierkorb/Wiederherstellung.
- Plan-Untertitle, Bemerkung sichtbar. Eigene lokale Bilddatei als Symbol und Logo importiert und im Diagramm angezeigt.
- SVG, PNG, JPEG, GeoJSON und GPX über echte Download-Klicks erzeugt. PNG und JPEG geprüft (756×1122 px bei A5 Hochformat / 150 dpi / 10 mm Rand), transparenter PNG-Kanal tatsächlich transparent.
- Browserdruck als reale PDF-Datei: exakt 1 Seite A5 Hochformat, Titel, Untertitel, Wegpunkte, Bemerkungen, Legende und Quellen im extrahierten PDF-Text geprüft.
- Service Worker aktiviert; App nach Umschalten des Browserkontexts auf offline erfolgreich erneut geladen, gespeicherte Projektkarten vorhanden.
- FOSSGIS-OSRM: echte öffentliche Anfragen per HTTPS an Auto und Fußgänger (öffentliche Berliner Testkoordinaten, 1,2 s Pause), beide Status Ok, Auto 1232,6 m/77 Geometriepunkte, Fuß 573,4 m/34 Geometriepunkte; CORS Header *, echter Antwortparser validiert beide Antworten. Im Browser-Testnetz direkte Anfragen mit „Failed to fetch“ fehlgeschlagen; vorhandene Daten bleiben unverändert. Mit kontrollierter OSRM-Antwort wurde die komplette UI-Verarbeitung einschließlich Geometrie erfolgreich geprüft. Kein Live-Browserrouting behauptet.

## Zu beachten
- Live-OSM-Rasterkacheln und OpenFreeMap-Vektorkacheln konnten im Browser-Testnetz nicht bestätigt werden. In der Netlify-Fassung Internet, WebGL und Routingdienst testen. Auf öffentliche Dienste nur nach Zustimmung zugreifen; keine automatischen Tile-Scans, keine Hintergrund-/Offline-Downloads.
- Native Safari, iOS-PWA-Installation und echter Drucker bleiben zu prüfen. Ausgabefähigkeit auf Browser- und Gerätespeicher begrenzt; PDF entsteht über Browserdruckdialog. Automatische Labelplatzierung ist eine Heuristik, keine Garantie für konfliktfreie Netzpläne.
- Pi-Konten, zentrale Datenbank und gemeinsame Synchronisierung gehören zur getrennten späteren Pi-Version und sind nicht Bestandteil dieser lokalen GitHub-/Netlify-Fassung.

## Ergänzende Regression
- Automatische Speicherung ohne manuellen Klick, früheren Versionsstand als Kopie geöffnet, keine Originaldaten überschrieben. Nach Offline-Neuladen Projekttitel tatsächlich bearbeitet, automatisch gespeichert und nach erneutem Offline-Reload in Projektübersicht verifiziert.
- Semantisches Erste-Hilfe-Symbol und Gebäude gezeichnet. Rasterkarten-Einbindung mit kontrollierter lokaler Testkachel erfolgreich, ohne echte Online-Kacheln vorzutäuschen.
- Geografischer Kartendruck (leere Zeichenfläche) als reale 1-seitige A4-Querformat-PDF verifiziert; PDF-Paginierung korrigiert, vorhandene Karte nach Druck wiederhergestellt.
