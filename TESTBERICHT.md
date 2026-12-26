# Prüfung – Routen Tool 1.2

Erfolgreich geprüft:
- JavaScript-Syntax aller eigenen Skripte und Leaflet.
- HTML-IDs, referenzierte lokale Assets und Dateistruktur ohne Unterordner.
- Simulierte Anwendungsinitialisierung mit Test-DOM und Test-Karte aus Version 1.1: Projektübersicht, Suche, Theme, Altprojekt öffnen, Wegpunkte, OSRM-Ergebnisverarbeitung, Kopie, Speichern, Export-Aufrufe, mobile Eigenschaften.
- Simulierter Arbeitsablauf für alle fünf neuen Zeichentypen: Fläche, Gebäude, Pfeil, Text, Symbol. Eigenschaften, Ebenen anlegen/benennen, Sichtbarkeit, Sperre, Mehrfachauswahl, gruppieren/auflösen, Kopieren/Einfügen, duplizieren, Verschieben, Löschen, Rückgängig/Wiederholen, Snap-Einstellung, schematischer SVG-Aufbau, gespeicherte Ebenen und Objekte.
- Projektmodell: Migration älterer Daten, Layer-Referenzen sowie geometrische Objektvalidierung; Gruppen und Kopien erhalten IDs und Referenzen.
- ZIP-Integritätsprüfung.

Einschränkungen:
- Die Tests ersetzen keinen vollständigen Browser- oder visuellen Test. Chromium ist in dieser Umgebung nicht installiert; reale Leaflet-Zeicheninteraktionen, iPhone/iPad-Darstellung, Live-OSRM/OSM und Druckausgabe wurden daher nicht im Browser verifiziert.
- Raster ist bildschirmbezogen und zoomabhängig, nicht metrisch.
- Freie direkte Bearbeitung erfolgt im Geo-Modus; schematische Linien bleiben abgeleitet.
- Dauerhafte Projektversionshistorie, weitere Symbolbibliotheken, PWA und neue Kartenstile bleiben für kommende Versionen geplant.
