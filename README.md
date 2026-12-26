# Routen Tool 1.3 – Web Edition

Statische Entwicklungsfassung für GitHub / Netlify. Kein Build, kein Server und keine Installation auf dem Raspberry Pi erforderlich.

## GitHub und Netlify
1. Neues GitHub-Repository `Routen-Tool` anlegen (privat empfohlen).
2. ZIP entpacken: Alle Dateien befinden sich direkt im Hauptverzeichnis, ohne Unterordner. Alle enthaltenen Dateien einschließlich `index.html`, `netlify.toml` und den einzelnen Leaflet-Dateien direkt in das Repository hochladen.
3. In Netlify ein Projekt aus diesem GitHub-Repository importieren, Branch `main` wählen. Build-Befehl leer lassen, Publish-Verzeichnis `.` (Repository-Wurzel). Die mitgelieferte netlify.toml setzt diese Werte.
4. Deploy ausführen. Updates durch Austausch der Dateien im Repository veröffentlichen.

## Kartengrundlagen (1.3)
Im Eigenschaften-Register **Karte** kann die Kartengrundlage unabhängig von den eigenen Linien und Zeichenobjekten gewählt werden:
- **Leere Zeichenfläche:** Raster ohne Online-Kartendaten. Die Zeichnung verwendet weiterhin geografische Koordinaten.
- **OSM Standard:** bisherige Rasterkarte von OpenStreetMap. Rasterfarben und Beschriftungen sind in den Kacheln fest vorgegeben.
- **Hell & minimalistisch**, **Dunkel**: OpenFreeMap-Vektorstile Positron und Dark.
- **Schwarz-Weiß:** monochrom eingefärbte Karte.
- **Nur Straßen:** reduzierte Vektorkarte mit Straßen und optionalen Straßennamen. Andere Kartenschichten wie Gebäude, Parks und Gewässer werden ausgeblendet.
- **Ohne Beschriftungen:** Vektorkarte ohne Symbol-/Text-Layer.
- **Individuelle Kartenfarben:** Hintergrund, Wasser, Grünflächen, Gebäude, Straßen und Beschriftungen können separat eingefärbt werden. Änderungen mit „Farben anwenden“ übernehmen. Kartenbeschriftungen sind bei Vektorstilen unabhängig von eigenen Wegpunktbeschriftungen ein-/ausschaltbar.

Alle Kartenstile werden innerhalb des Projekts gespeichert; frühere Projekte öffnen weiterhin mit der leeren Zeichenfläche. Kartenstile werden in der geografischen Ansicht verwendet, nicht in der schematischen Diagrammansicht. Die Farben ändern nur die Kartengrundlage, nicht die Farbe der eigenen Objekte.

**Internet und Datenschutz:** Online-Karten werden erst nach ausdrücklicher Bestätigung für die laufende Sitzung geladen. OSM Standard benötigt Internet; Vektorstile benötigen zusätzlich WebGL sowie Zugang zu UNPKG (MapLibre GL JS 5.24.0) und OpenFreeMap. Der externe Vektor-Renderer ist in einem nichtinteraktiven, sandboxed iframe mit eigener Sicherheitsrichtlinie eingebunden und bekommt nur Kartenposition, Zoom und Kartenstil, keine Projektdateien. Ohne WebGL oder bei Dienst-/Netzfehlern kann man OSM Standard oder die leere Zeichenfläche weiterverwenden. Kein Offline-Kachel-Download.

**Druck:** SVG/Diagramm-PDF enthalten weiterhin die Zeichnung ohne Online-Kartendaten. „Karte drucken (mit Hintergrund)“ erfasst die Vektorkarte als temporäres PNG-Hintergrundbild, sofern der Renderer die Karte erfolgreich laden und erfassen kann. Übertragungs- oder Browserfehler werden gemeldet statt eine vollständige Karte vorzutäuschen.

Die neuen Vektorstile wurden mit simulierten Kartendaten und Renderer-Tests geprüft. Ein echter Browser- und Online-Test steht noch aus. Die aktuelle Kartenbibliothek wird erst bei Nutzung eines Vektorstils über das Internet geladen.

## Zeichenwerkzeuge und Ebenen (1.2)
- **Linie / Punkt:** Linie anlegen, dann Punkte setzen. Vorhandene Punkte lassen sich im Auswahlmodus ziehen.
- **Fläche:** mindestens drei Ecken anklicken, dann „Fertig“ bzw. Enter. **Gebäude:** zwei gegenüberliegende Ecken anklicken. **Pfeil:** Start- und Zielpunkt anklicken. **Text / Symbol:** gewünschte Position anklicken; Eigenschaften im Register Objekte bearbeiten.
- **Objekte:** Auswahl über Karte oder Liste. Mehrfachauswahl aktivieren oder beim Klicken Umschalt halten. Auswahl gruppieren, kopieren, einfügen, duplizieren, löschen oder auf eine andere Ebene verschieben. Blauer Verschiebegriff bewegt die ganze Auswahl, kleine blaue Griffe verschieben einzelne Eckpunkte. Rechteckige Gebäude bleiben rechteckig. Kopien entstehen zunächst an derselben Stelle und können anschließend verschoben werden.
- **Ebenen:** Anlegen, umbenennen, ein-/ausblenden, sperren, Reihenfolge ändern, leere Ebenen löschen. Die aktive Ebene wird für neue Objekte verwendet; Wegpunkte gehören zur jeweils ausgewählten Linie. Gesperrte/ausgeblendete Objekte sind nicht bearbeitbar. Mindestens eine Linie und eine Ebene müssen erhalten bleiben.
- **Einrasten:** unter Karte das Ansichts-Raster (28 Bildschirmpixel, zoomabhängig) und/oder vorhandene sichtbare Eck- und Wegpunkte aktivieren. Vorhandene Punkte haben Vorrang. Kein meterbasiertes GIS-Raster.
- **Tastatur:** Strg/Cmd+Z rückgängig, Strg/Cmd+Umschalt+Z wiederholen, Strg+Y wiederholen, Strg/Cmd+C und +V interne Objekt-Zwischenablage, Strg/Cmd+D duplizieren, Strg/Cmd+S speichern, Entf löschen, Esc abbrechen, Enter Fläche abschließen. Tastaturkürzel greifen nicht in Texteingabefeldern.
- Zeichnen und direktes Verschieben sind in der geografischen Ansicht verfügbar. Schematische Ansichten stellen gezeichnete Flächen und Symbole anhand ihrer geografischen Position dar; nur Linien werden vereinfacht.
- Die SVG-/Diagramm-PDF-Ausgabe enthält alle sichtbaren Ebenen und Zeichenobjekte; die Karten-Druckfunktion bleibt erhalten. JSON enthält alle Ebenen inklusive ausgeblendeter und gesperrter Objekte.
- Rückgängig/Wiederholen gilt für die aktuelle Bearbeitungssitzung (bis zu 40 Schritte bzw. Speicherlimit); spätere dauerhafte Versionshistorie ist noch nicht enthalten.
- Projekte aus 1.0/1.1 erhalten beim Öffnen intern automatisch eine Standardebene. JSON-Projektformat und bestehender Browserspeicherschlüssel bleiben kompatibel; ein Downgrade auf 1.1 wird für Projekte mit neuen Zeichenobjekten nicht empfohlen.
- Vorhandene Designstruktur bleibt bestehen. Weitere Symbolbibliotheken, Routenausbau und PWA folgen in späteren Versionen.

## Editor (1.1)
- Start auf der Projektübersicht. Gespeicherte Projekte können über die Karten geöffnet werden; die Vorschau zeigt einen vereinfachten geografischen Verlauf ohne Online-Kartendaten.
- Links: Auswahl, Linien und Zeichenwerkzeuge. Karte und Export öffnen die entsprechenden Eigenschaften.
- Rechts: Linien, Objekte, Ebenen, Karte, Export. Auf mobilem Gerät ist die Werkzeugleiste unten; Eigenschaften als ein- und ausklappbarer Bereich.
- Hell und dunkel am oberen Rand umschalten; die Einstellung wird im Browser gespeichert.
- Bestehende Version-1.0-Projekte bleiben auf derselben Netlify-Domain mit demselben Browser verfügbar. Bei Wechsel der Domain vorher JSON exportieren und dann importieren.
- Speichern bleibt manuell. Automatische Speicherung, erweiterte Routenplanung, PWA und Pi-Konten sind spätere Entwicklungsschritte.

## Daten und Funktionen
- Projekte werden nach Klick auf „Speichern“ im lokalen Speicher des aktuellen Browsers gespeichert. Kein Konto, keine Synchronisierung, keine Speicherung bei GitHub oder Netlify.
- Regelmäßig JSON exportieren: Löschen von Browserdaten, privates Browsen, Wechsel der Domain oder des Geräts kann gespeicherte Projekte unzugänglich machen. JSON-Projekte der Pi-Version lassen sich importieren und später wieder auf den Pi übertragen.
- Mehrere Linien, Punkte/Stationen, Straßenroute, geografische und schematische Ansichten, SVG/JSON und Browser-Druck bleiben erhalten.
- Kartenkacheln und Straßenrouting sind freiwillige Online-Funktionen. Nach Bestätigung werden Kartenausschnitt bzw. Routenkoordinaten direkt an öffentliche Dienste übermittelt. Keine vertraulichen Orte eingeben. OSRM-Demoserver: keine Verfügbarkeitsgarantie; keine einsatzkritische Navigation.
- Die Web-Edition ist eine eigenständige statische Entwicklungsfassung. Die ursprüngliche Pi-Version bleibt unverändert.
- Lokaler Test: im entpackten Ordner `python3 -m http.server 8080` ausführen und http://localhost:8080 öffnen.

## Quellen
- Leaflet 1.9.4 (BSD-2-Clause, Lizenz in LEAFLET-LICENSE.txt): https://leafletjs.com/
- OSM: https://www.openstreetmap.org/copyright
- OSM-Kachelregeln: https://operations.osmfoundation.org/policies/tiles/
- OSRM: https://project-osrm.org/ ; Demo-Bedingungen: https://github.com/Project-OSRM/osrm-backend/wiki/Demo-server

- OpenFreeMap (OSM-basierte Vektorkarten): https://openfreemap.org/quick_start/
- MapLibre GL JS (BSD-3-Clause): https://maplibre.org/maplibre-gl-js/docs/ · CDN-Version 5.24.0: https://app.unpkg.com/maplibre-gl@5.24.0/files/dist
- OpenMapTiles: https://openmaptiles.org/
