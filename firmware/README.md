# MakroPad RGB für CH552

**Version 1.02** wurde auf dem CH552 installiert und durch den Bootloader geprüft. Das Gerät startet als MakroPad RGB. Die Reihenfolge der sechs LEDs wurde am Pad bestätigt, von links nach rechts, zuerst die obere Reihe. Die Pinbelegung folgt dem [PadKit-Referenzmodell](https://github.com/denniswjpg/padkit/blob/cc10519289225cc314206a21d0d89b502a528bf8/firmware). Die Originalfirmware wurde beim ersten Flash überschrieben. Ein Backup der Originalfirmware liegt nicht vor.

## Öffentliches Startprofil

Das [Download-Paket](https://github.com/cepheiden/MakroPad/releases/tag/rgb-v1.02) enthält auf jeder Ebene F13 bis F18 und Lautstärke links/rechts. Die Tastentabelle ist der einzige Unterschied im Binärvergleich mit der auf dem Referenzpad getesteten Firmware. Das öffentliche Image wurde separat kompiliert und offline geprüft. Vor dem Flashen [Pinbelegung und Anleitung](../docs/firmware.md) prüfen. Die USB-Kennung allein reicht nicht.

Mit `./firmware/build.sh --public` entsteht das neutrale Image unter `dist/firmware-public/` ohne Zugriff auf den Mac-Entwurf. Der Build ohne Parameter verwendet den lokalen Entwurf.

## Bedienung

- Beim Einschalten startet das Pad auf Ebene 1. Ein Doppelklick schaltet zyklisch durch die drei Ebenen. Die Standardfarben sind Blau, Rot und Weiß. Jede der sechs LEDs kann pro Ebene unabhängig eingestellt werden. Bei USB-Ruhezustand wird das Licht ausgeschaltet, beim Aufwachen kehrt die gewählte Farbe zurück.
- Die zweite Betätigung muss innerhalb von 350 ms nach dem ersten Loslassen beginnen. Ein einzelner Klick sendet nach 350 ms die USB-Stummtaste. Ab 800 ms gilt der Druck als Halten und wird ignoriert. Der Mac muss die Stummtaste am aktuellen Audioausgang unterstützen. Die BetterDisplay-Funktion der bisherigen App kommt bei dieser Firmware nicht zum Einsatz.
- Es gibt keine Mac-Einblendung. Der Reglerdruck und die Ebenen arbeiten im Gerät. Tasten und Drehrichtungen senden einzelne kurze HID-Aktionen oder ganze Folgen mit bis zu fünf Schritten. Gedrückthalten einer Taste erzeugt keine Wiederholung.
- Beim persönlichen Build entspricht die Belegung beim Einschalten dem Mac-Entwurf zum Zeitpunkt des Builds. Freie Positionen von Rot übernehmen jeweils Blau. Eigene Belegungen auf Rot haben Vorrang. Freie Positionen von Blau und Weiß senden nichts.
- MakroPad ab 0.6.0 erkennt die programmierbaren LEDs an 1189:8890 mit bcdDevice 0x0102 und 32-Byte-OUT-Endpunkt. Die ältere RGB-Variante 0x0101 unterstützt nur die festen Standardfarben. „Alle Profile senden“ überträgt nach Bestätigung alle drei Entwürfe in den Arbeitsspeicher. Bei Stromverlust gelten wieder die einkompilierten Belegungen. Der Mac speichert die Entwürfe weiterhin lokal. Eine Bestätigung des USB-Versands garantiert keine Rückmeldung der Firmware.

## Erstellen und prüfen

Im Projektordner mit Rust, Xcode Command Line Tools, Python 3 und SDCC 4.6.0 einschließlich makebin ausführen.

```sh
./firmware/build.sh
./build-app.sh
```

Der erste Aufruf exportiert die gültigen Belegungen des angemeldeten Benutzers aus der Mac-App, kompiliert den CH552-Code und führt die Tests aus. Er erzeugt unter `dist/firmware/` eine Binärdatei, dasselbe Image im Intel-HEX-Format und SHA-256-Prüfsummen. Diese Dateien enthalten persönliche Belegungen. Vor Weitergabe prüfen. Der zweite Aufruf baut und signiert die Mac-App lokal in `dist/`.

Die nativen Tests in `test.c` verwenden dieselbe Logik wie der Mikrocontroller. Sie prüfen Klickgrenzen, Lichtzustände, Drehung, HID-Ausgaben und den Wechsel zwischen zwei vollständigen Konfigurationssätzen. `verify.py` kontrolliert die Größe, USB-Deskriptoren, Profile und Farben direkt im Binärabbild. Die LED-Vorschau sowie das Speichern und Zurücklesen wurden am angeschlossenen Pad getestet. Die Tastenreihenfolge und Reglerdrehrichtung sind separat zu prüfen.

## Protokoll und Hardware

Der CH552 läuft mit 16 MHz. Timer 2 liefert einen 1-ms-Takt. Die Eingänge werden über acht Messungen entprellt. Die Pinzuordnung steht in `include/config.h`, die Farbwerte in `core.h`. Der LED-Pegel ist zum ersten Test auf 32 von 255 pro Kanal begrenzt.

Interface 0 sendet Tastatur-, Medien- und Mausberichte. Interface 1 empfängt zwölf aufeinanderfolgende 32-Byte-Pakete an Endpunkt 0x02. Byte 0–3 enthalten MPR1, Byte 4 die Nummer 0–11, Byte 5–26 zwei Aktionen, Byte 27–30 Nullen und Byte 31 die XOR-Prüfsumme. Pro Ebene kommen sechs Tasten und zwei Drehrichtungen. Aktionen beginnen mit der Schrittzahl 1–5 und Paaren aus Modifikatormaske und HID-Code, mit 0x80 für Medien oder 0x81 für Maus. Null deaktiviert die Aktion. Erst das zwölfte gültige Paket aktiviert den neuen Satz. Die Tastenbelegungen werden nur im RAM geändert.

Für LED-Farben nutzt die App dasselbe Interface über macOS HID, Usage Page 0xFF60 und Usage 0x61. Ein MPC2-Report enthält den Befehl in Byte 4 (0 lesen, 1 speichern, 2 Vorschau, 3 Vorschau beenden), die Ebene 0–2 in Byte 5 und 18 RGB-Komponenten in Byte 6–23. Das Pad antwortet mit den Farben, der aktiven Ebene und dem Fehlerstatus in Byte 24 und 25. Byte 26–30 identifizieren die Anfrage, Byte 31 ist jeweils die XOR-Prüfsumme. Die Vorschau endet nach sechs Sekunden oder beim Wechsel der Ebene.

Pro Ebene belegen zwei abwechselnd beschriebene Datensätze je 21 Bytes im DataFlash. Die Firmware prüft die CRC-8 und setzt die Gültigkeitsmarkierung zuletzt. Unveränderte Farben werden nicht erneut geschrieben. Die Helligkeit wird auf 32 von 255 pro Kanal begrenzt. Die App speichert die ursprünglichen RGB-Werte mit acht Bit pro Kanal.

Die Firmware steht unter [CC BY-SA 3.0](LICENSE). Herkunft und Anpassungen sind in [ATTRIBUTION.md](ATTRIBUTION.md) dokumentiert.
