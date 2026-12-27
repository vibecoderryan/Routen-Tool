# Routen Tool – Changelog

## 1.8 – 27.12.2026
- Vollständiger abgestimmter statischer Ausbau 1.5–1.8.
- 90°- und individuelles Schema, unabhängige Wegpunktpositionen, vereinfachte Routen und Beschriftungsoptimierung.
- Plan-Metadaten, Legende, Logo, Bilder, Symbolbibliothek, Schriften, Nord und Maßstab.
- A5–A0, Druckvorschau, Bild- und geografische Exporte, PDF über Browserdruck.
- Projektordner/-kategorien, Zwischenspeichern, Versionsverlauf, Duplikate, Papierkorb, Offline-PWA.
- Lokale Datenspeicherung und frühere Projekte bleiben erhalten; Pi-Konten separat.
- Echte Desktop-/Mobilbrowser- und Exporttests; technische Grenzen siehe README und Testbericht.

# Changelog

## 1.4 – Erweiterte Routenplanung
- Neues Routenregister mit Auto-/Fußgängerprofil, Zwischenzielen und Abschnittsauswahl.
- Manuelle und automatische Abschnitte kombinierbar; automatische Berechnung lässt manuelle Geometrie unangetastet.
- Abschnittsfarben, manuelles Einfügen/Entfernen/Verschieben von Knicken, Distanzübersicht.
- Richtungspfeile, Start-/Zielmarkierungen, Wegpunktnummern und paralleler Darstellungsversatz.
- Gemeinsame Wegpunkte, Verzweigungen und explizite Kreuzungsverbindungen mit Sperrschutz.
- Öffentlicher FOSSGIS-OSRM-Dienst, Zustimmung pro Berechnung, begrenzte Anfragen, Erhalt früherer Verläufe bei Fehler.
- Migration bereits gespeicherter Gesamtstrecken in Abschnittsdaten; Export der sichtbaren Route und ihrer Stile.
- Bestehende Editor- und Kartenfunktionen erhalten; ZIP ohne Unterordner.

## 1.3 – Kartengrundlagen und Kartenstile
- Leere Zeichenfläche, OpenStreetMap Standard, helle und dunkle Vektorkarte, Schwarz-Weiß, Nur Straßen, Ohne Beschriftungen, individuelle Farben.
- Individuelle Farben für sechs Kartenkategorien und separate Kartenbeschriftungen.
- Kartenstil und Farben in JSON-/Browserprojekten gespeichert; ältere Projekte behalten die leere Zeichenfläche als Standard.
- Externer Kartenrenderer nur nach Zustimmung, isoliertes iframe, sichtbarer Lade-/Fehlerzustand und erneuter Ladeversuch.
- Vektor-Kartenhintergrund für Kartendruck als temporäres Bild erfassen.
- Leaflet-Zoomanimation deaktiviert, damit Vektorkarte und Zeichenebenen besser synchron bleiben.
- Alle bisherigen Zeichen- und Ebenenfunktionen bleiben erhalten.
- ZIP ohne Unterordner.

## 1.2 – Zeichenwerkzeuge und Ebenen
- Flächen, rechteckige Gebäude, Pfeile, Texte und fünf geometrische Symbole.
- Ebenen anlegen, umbenennen, ein-/ausblenden, sperren, Reihenfolge ändern und leere Ebenen löschen.
- Mehrfachauswahl, Gruppierung, Kopieren/Einfügen, Duplizieren, Verschieben und Löschen.
- Rückgängig/Wiederholen innerhalb der Bearbeitungssitzung.
- Einrasten am Bildschirmraster und vorhandenen Punkten; Eckpunkte und Wegpunkte verschiebbar.
- Grundlegende Objekt- und Linien-Stile, Tastaturkürzel.
- Sichtbare Zeichenobjekte in SVG/Diagramm-PDF; alle Objekte und Ebenen in JSON.
- Bestehende Projektdateien und Browserspeicherdaten bleiben verwendbar. ZIP ohne Unterordner.

## 1.1 – Professioneller Karteneditor
- Alternative ZIP-Auslieferung ohne Unterordner; Leaflet-Verweise entsprechend angepasst. Keine Funktionsänderung.
- Umbenennung in Routen Tool.
- Neue Projektübersicht mit Suchfunktion und echten, aus gespeicherten Routen erzeugten Vorschaubildern.
- Neue Editoroberfläche: Werkzeugleiste links (mobil unten), Kartenfläche mittig, einklappbare Eigenschaften rechts mit Linien-, Karten- und Export-Register.
- Umschaltbares helles und dunkles Design; Einstellung bleibt im Browser erhalten.
- Vorhandene Funktionen und Projektdaten (JSON-Format 1 und bestehender Browserspeicherschlüssel) erhalten.
- Verbesserung der Verarbeitung großer Straßenverläufe bei der Ermittlung des Diagrammausschnitts.
- Noch keine neuen Zeichenwerkzeuge, frei anlegbaren Ebenen, Versionshistorie oder PWA; diese folgen gemäß Entwicklungsplan.

## 1.0 – Web Edition
- Statische Bereitstellung über GitHub und Netlify vorbereitet.
- Projektablage auf lokalen Browserspeicher umgestellt.
- OSRM-Abfrage direkt aus dem Browser statt über den Pi.
- Bestehendes Design, Diagramm-Modi, Projektformat und Exporte erhalten.
- Pi-Paket bleibt separat unverändert.
