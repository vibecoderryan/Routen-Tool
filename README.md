# Routen Tool 1.8 – Web Edition

Statische Entwicklungsfassung für GitHub / Netlify. Kein Build, kein Server und keine Installation auf dem Raspberry Pi erforderlich.

## GitHub und Netlify
1. Neues GitHub-Repository `Routen-Tool` anlegen (privat empfohlen).
2. ZIP entpacken: Alle Dateien befinden sich direkt im Hauptverzeichnis, ohne Unterordner. Alle enthaltenen Dateien einschließlich `index.html`, `netlify.toml` und den einzelnen Leaflet-Dateien direkt in das Repository hochladen.
3. In Netlify ein Projekt aus diesem GitHub-Repository importieren, Branch `main` wählen. Build-Befehl leer lassen, Publish-Verzeichnis `.` (Repository-Wurzel). Die mitgelieferte netlify.toml setzt diese Werte.
4. Deploy ausführen. Updates durch Austausch der Dateien im Repository veröffentlichen.

## Neu in 1.8 (abschließende GitHub-/Netlify-Fassung des abgestimmten Ausbaus)

**Vor dem Update:** bestehende Projekte per JSON sichern. Dieselbe Netlify-Adresse und denselben Browser weiterverwenden. Alle ZIP-Dateien liegen ohne Unterordner im Hauptverzeichnis, auch die PWA-Dateien. Die alte Datenablage wird nicht gelöscht. Neue Versionen sind keine Empfehlung zum Downgrade.

- **Schema:** Geografisch, minimalistisch, 45°, 90° und individuell; Wegpunkte in der Schemaansicht ziehen. Gemeinsame Knoten werden gemeinsam verschoben. Die echten Koordinaten und berechneten Straßen-/Fußwege bleiben unverändert. „Schema-Positionen zurücksetzen“ löscht nur die Darstellungsoffsets. Geografische Bearbeitung bleibt in der Karte; Schieben ist eine bewusste manuelle Gestaltung, kein automatischer globaler Netz-Layoutoptimierer. Beschriftungen werden nach freien Alternativpositionen gesucht; bei extrem dichtem Netz können Überschneidungen bleiben. Geografische Zeichnungen sind nicht automatisch auf 45°/90° umgerechnet.
- **Plan:** neues Register Plan mit Titel (im Linienregister), Untertitel, Datum, Ersteller, Bemerkungen, automatischer und zusätzlicher Legende, Nordpfeil und ungefährer Maßstabsleiste nur geografisch. Logos und eigene Bild-/Symbolobjekte aus PNG/JPEG/WebP werden lokal auf maximal 768 Pixel Kantenlänge verkleinert; keine Uploads. SVG-Dateien als Symbol sind wegen aktiver Inhalte bewusst ausgeschlossen. Symbole für Bühne, WC, Gastronomie, Parkplatz, Haltestelle, Straße, Notausgang, Erste Hilfe, Sammelplatz, Gebäude, Strom und Geometrie; frei skalierbar und drehbar. Schriftfamilien Sans Serif, Serif und Monospace, einstellbare Linienecken.
- **Export:** A5, A4, A3, A2, A1, A0, Hoch-/Querformat, Seitenränder 0–30 mm, Druckvorschau, SVG, PNG, JPEG, GeoJSON, GPX. PDF über Browser-Druckdialog („Als PDF speichern“); Vektordiagramm ohne Onlinekarte. PNG/SVG können transparent sein, JPEG weiß; 72/150/300/600 dpi mit Schutzlimit 32 Megapixel und 8192 Pixel Kantenlänge (bei A0 Auflösung reduzieren). GeoJSON/GPX geben echte Koordinaten aus, nicht das Schema; GPX enthält Tracks und Stationen, GeoJSON zusätzlich Flächen und Zeichenobjekte. Karte mit Onlinehintergrund weiterhin separat über Kartendruck; verfügbare Karte zuerst vollständig laden. Für sehr umfangreiche oder dichte Pläne zusätzliche Sichtprüfung der Legenden/Notizen; Beschriftungen können überlappen. Ein Browser kann Papierwahl im Systemdialog überschreiben.
- **Projekte:** Ordner und Kategorien als frei beschriftbare Projektmerkmale mit Filtern, Duplikate, wiederherstellbarer Papierkorb, lokale Zwischenspeicherung nach ca. 1,5 s, explizites Speichern bleibt. Versionsverlauf bis fünf Versionen pro Projekt, bei automatischer Speicherung höchstens ungefähr eine gespeicherte Vorversion je Minute; ab 900 KB Einzelprojekt oder Speicherknappheit kein zusätzlicher Versionsverlauf. Wiederherstellung öffnet alte Version als unabhängige Kopie. Kein ungefragtes endgültiges Löschen. Gleichzeitige Änderungen an demselben Projekt in zwei Tabs führen zur Konfliktmeldung statt Überschreiben. Wichtige Daten weiterhin als JSON sichern – der Browser ist keine Datenbank-Sicherung.
- **PWA:** HTTPS oder localhost, nach erster erfolgreicher Online-Nutzung offline erneut öffnen, Zeichnen und lokale Projekte/Exporte auch ohne Internet. Online-Karten und neue automatische Routen bleiben internetabhängig, keine Offline-Kachelpakete. Updates werden beim nächsten vollständigen Schließen aller App-Tabs und Öffnen aktiviert. Die Raspberry-Pi-Version mit getrennten Konten, zentralem Speicher und Synchronisation ist **separat** für spätere Freigabe vorgesehen.

## Frühere Funktionen (weiterhin enthalten)

## Erweiterte Routenplanung (1.4)
Im neuen Register **Routen** eine Linie auswählen. Danach:
- **Auto oder Fußgänger** als Verkehrsprofil einstellen. Die automatische Berechnung verbindet aufeinanderfolgende Wegpunkte in ihrer Reihenfolge (Start, Zwischenziele, Ziel).
- Einzelne Abschnitte als **automatisch** oder **manuell** einstellen. „Automatische Abschnitte berechnen“ verarbeitet nur passende automatische Gruppen; „Nur diesen Abschnitt berechnen“ bearbeitet genau den ausgewählten automatischen Abschnitt. Manuelle Abschnitte bleiben unberührt.
- „Verlauf manuell bearbeiten“ übernimmt den bisherigen Abschnitt als manuelle Geometrie, vereinfacht ihn dabei auf höchstens 62 Stützpunkte (60 Knicke plus Endpunkte), um bearbeitbar zu bleiben. Auf die Karte tippen, um einen Knick in den nächstgelegenen Verlauf einzufügen; blaue Griffe verschieben. Knicke lassen sich in der Liste oder per Rechtsklick entfernen. Start und Ziel bleiben die tatsächlichen Wegpunkte; diese lassen sich im Auswahlmodus verschieben.
- Eigene Farbe pro Abschnitt, Richtungspfeile, Wegpunktnummern und Start-/Zielsymbole S/Z. Der parallele Versatz (−24 bis +24 Bildschirmpixel) verändert nur die Darstellung, nicht den geografischen Verlauf oder die Entfernung.
- Entfernung in Metern/Kilometern: berechnete Abschnitte verwenden die vom Routingdienst gemeldete Streckenlänge; manuelle/geometrische Abschnitte verwenden die Summe gerader Teilstrecken auf der Erdoberfläche. Unberechnete automatische Abschnitte zählen vorläufig als direkte Entfernung und werden als offen markiert. Geometrisch angefügte kurze Verbindungen zu den Original-Wegpunkten zählen bei automatisch berechneten Abschnitten nicht zur Dienstentfernung. Keine Fahr- oder Gehzeit.
- **Verbindungen/Kreuzungen:** Wegpunkt der aktiven Linie und Zielwegpunkt einer anderen Linie auswählen und verbinden. Gemeinsame Wegpunkte bleiben bei Verschiebung zusammen. Eine Kreuzung ist hier ein bewusst verbundener Wegpunkt, keine automatische Erkennung bloßer Linienüberschneidungen. Bei Gruppenverschiebungen alle verbundenen Linien gemeinsam auswählen; gesperrte/ausgeblendete verbundene Wegpunkte schützen die gemeinsame Verbindung.
- **Verzweigung:** „Neue Linie ab diesem Punkt“ erstellt einen Abzweig mit gemeinsamem Startpunkt, anschließend weitere Wegpunkte setzen. Verbindungen können einzeln gelöst werden.
- Im geografischen SVG erscheinen berechnete und manuell bearbeitete Streckenabschnitte einschließlich individueller Farben, Versatz und Symbole. Die bisherigen schematischen Modi vereinfachen die Wegpunktfolge; Schemafunktionen sind in 1.8 ergänzt.
- Automatische Routen benötigen Internet. Für diese Entwicklungsfassung nutzt das Tool den öffentlichen FOSSGIS-OSRM-Dienst mit getrennten Auto- und Fußgängerprofilen. Bestätigung pro Berechnung, höchstens 4 zusammenhängende Gruppen mit je 25 Wegpunkten, mindestens 1,2 Sekunden zwischen Anfragen in derselben geöffneten Seite. Keine Hintergrundberechnung, kein Scraping und kein Massenbetrieb. Koordinaten und IP-Adresse werden an den Dienst gesendet und können protokolliert werden. Für intensiven Einsatz einen eigenen Routingdienst planen. Nicht für einsatzkritische Navigation.
- Bei Fehlern bleiben die vorherigen Verläufe erhalten. Die Route wird erst nach vollständiger erfolgreicher Berechnung und unveränderter Geometrie übernommen.
- Alte JSON-Projekte mit einer berechneten Gesamtlinie werden beim Öffnen intern in Abschnitte aufgeteilt; Geometrie und Gesamtdistanz werden erhalten, alte Abschnittsdistanzen proportional geschätzt. Neue Abschnittsdaten und Verbindungen werden im ursprünglichen Browser-Speicherbereich und JSON gespeichert. Downgrade auf ältere Programmversionen für neue Projekte nicht empfohlen.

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

Die neuen Vektorstile wurden mit simulierten Kartendaten und Renderer-Tests geprüft. Browser-Editor in 1.8 getestet; Live-Vektorkacheln im Testnetz nicht nachweisbar. Die aktuelle Kartenbibliothek wird erst bei Nutzung eines Vektorstils über das Internet geladen.

## Zeichenwerkzeuge und Ebenen (1.2)
- **Linie / Punkt:** Linie anlegen, dann Punkte setzen. Vorhandene Punkte lassen sich im Auswahlmodus ziehen.
- **Fläche:** mindestens drei Ecken anklicken, dann „Fertig“ bzw. Enter. **Gebäude:** zwei gegenüberliegende Ecken anklicken. **Pfeil:** Start- und Zielpunkt anklicken. **Text / Symbol:** gewünschte Position anklicken; Eigenschaften im Register Objekte bearbeiten.
- **Objekte:** Auswahl über Karte oder Liste. Mehrfachauswahl aktivieren oder beim Klicken Umschalt halten. Auswahl gruppieren, kopieren, einfügen, duplizieren, löschen oder auf eine andere Ebene verschieben. Blauer Verschiebegriff bewegt die ganze Auswahl, kleine blaue Griffe verschieben einzelne Eckpunkte. Rechteckige Gebäude bleiben rechteckig. Kopien entstehen zunächst an derselben Stelle und können anschließend verschoben werden.
- **Ebenen:** Anlegen, umbenennen, ein-/ausblenden, sperren, Reihenfolge ändern, leere Ebenen löschen. Die aktive Ebene wird für neue Objekte verwendet; Wegpunkte gehören zur jeweils ausgewählten Linie. Gesperrte/ausgeblendete Objekte sind nicht bearbeitbar. Mindestens eine Linie und eine Ebene müssen erhalten bleiben.
- **Einrasten:** unter Karte das Ansichts-Raster (28 Bildschirmpixel, zoomabhängig) und/oder vorhandene sichtbare Eck- und Wegpunkte aktivieren. Vorhandene Punkte haben Vorrang. Kein meterbasiertes GIS-Raster.
- **Tastatur:** Strg/Cmd+Z rückgängig, Strg/Cmd+Umschalt+Z wiederholen, Strg+Y wiederholen, Strg/Cmd+C und +V interne Objekt-Zwischenablage, Strg/Cmd+D duplizieren, Strg/Cmd+S speichern, Entf löschen, Esc abbrechen, Enter Fläche abschließen. Tastaturkürzel greifen nicht in Texteingabefeldern.
- Zeichnen und direktes Verschieben geografischer Objekte sind in der geografischen Ansicht verfügbar. Im Schema lassen sich Wegpunkte unabhängig verschieben; Flächen und Symbole behalten die geografische Projektion.
- Die SVG-/Diagramm-PDF-Ausgabe enthält alle sichtbaren Ebenen und Zeichenobjekte; die Karten-Druckfunktion bleibt erhalten. JSON enthält alle Ebenen inklusive ausgeblendeter und gesperrter Objekte.
- Rückgängig/Wiederholen gilt für die aktuelle Bearbeitungssitzung (bis zu 40 Schritte bzw. Speicherlimit); Die dauerhafte Versionshistorie ist seit 1.8 zusätzlich verfügbar.
- Projekte aus 1.0/1.1 erhalten beim Öffnen intern automatisch eine Standardebene. JSON-Projektformat und bestehender Browserspeicherschlüssel bleiben kompatibel; ein Downgrade auf 1.1 wird für Projekte mit neuen Zeichenobjekten nicht empfohlen.
- Vorhandene Designstruktur bleibt bestehen. Symbolbibliotheken, Routenausbau und PWA sind seit 1.8 enthalten.

## Editor (1.1)
- Start auf der Projektübersicht. Gespeicherte Projekte können über die Karten geöffnet werden; die Vorschau zeigt einen vereinfachten geografischen Verlauf ohne Online-Kartendaten.
- Links: Auswahl, Linien und Zeichenwerkzeuge. Karte und Export öffnen die entsprechenden Eigenschaften.
- Rechts: Linien, Objekte, Ebenen, Karte, Export. Auf mobilem Gerät ist die Werkzeugleiste unten; Eigenschaften als ein- und ausklappbarer Bereich.
- Hell und dunkel am oberen Rand umschalten; die Einstellung wird im Browser gespeichert.
- Bestehende Version-1.0-Projekte bleiben auf derselben Netlify-Domain mit demselben Browser verfügbar. Bei Wechsel der Domain vorher JSON exportieren und dann importieren.
- Automatisches Speichern und PWA seit 1.8; Pi-Konten bleiben separat.

## Daten und Funktionen
- Projekte werden automatisch oder nach Klick auf „Speichern“ im lokalen Speicher des aktuellen Browsers gespeichert. Kein Konto, keine Synchronisierung, keine Speicherung bei GitHub oder Netlify.
- Regelmäßig JSON exportieren: Löschen von Browserdaten, privates Browsen, Wechsel der Domain oder des Geräts kann gespeicherte Projekte unzugänglich machen. JSON-Projekte der Pi-Version lassen sich importieren und später wieder auf den Pi übertragen.
- Mehrere Linien, Punkte/Stationen, Straßenroute, geografische und schematische Ansichten, SVG/JSON und Browser-Druck bleiben erhalten.
- Kartenkacheln und Straßenrouting sind freiwillige Online-Funktionen. Nach Bestätigung werden Kartenausschnitt bzw. Routenkoordinaten direkt an öffentliche Dienste übermittelt. Keine vertraulichen Orte eingeben. öffentlichen OSRM-Routingdienst: keine Verfügbarkeitsgarantie; keine einsatzkritische Navigation.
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

- FOSSGIS Routing: https://routing.openstreetmap.de/about.html · Nutzung und Datenschutz
- OSRM Route API: https://project-osrm.org/docs/v26.4.0/http
