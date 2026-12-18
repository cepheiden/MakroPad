# MakroPad für macOS

Konfigurations-App für das USB-Pad mit der Kennung `1189:8890`, sechs Tasten in zwei Reihen und einem Drehregler rechts. Die USB-Kennung wird auch von anderen Varianten verwendet. Dieses Layout nummeriert die Tasten von links nach rechts, zuerst die obere Reihe.

[English](README.md) · [Firmware und Pinbelegung](docs/firmware.md) · [MIT-Lizenz der App](LICENSE)

![Editor mit Beispielbelegung](docs/images/de/editor.png)

## Sprache auswählen

Über die Weltkugel oben rechts wechselst du sofort zwischen Deutsch, Englisch, Spanisch, Französisch, Italienisch, Portugiesisch und Türkisch. Mit „Wie macOS“ verwendet die App die erste unterstützte Sprache deiner Mac-Einstellungen. Falls keine passt, erscheint Englisch. Die Auswahl gilt auch für das Menüleistensymbol und bleibt auf diesem Mac gespeichert.

Tastenbelegungen, LED-Farben und der Rückgängig-Verlauf bleiben beim Sprachwechsel erhalten. Die physischen Tasten sind weiterhin nach deutschem QWERTZ beschriftet.

## Installation

Getestet auf einem Mac mit Apple Silicon und Rust 1.94. Du brauchst die Xcode Command Line Tools und [Rust mit Cargo](https://www.rust-lang.org/tools/install). Der Build signiert die App lokal. Sie ist nicht von Apple notarisiert.

```sh
git clone https://github.com/cepheiden/MakroPad.git
cd MakroPad
./build-app.sh
open dist/MakroPad.app
```

Schließe nur ein Pad an. Du kannst die App mit der unterstützten Originalfirmware verwenden. Ein Flash löscht die Originalfirmware. Ein Werksabbild liegt nicht vor. Gleiche USB-IDs garantieren keine identische Verdrahtung.

## Optionale RGB-Firmware

Für die geprüfte Platinenvariante gibt es ein [fertiges Firmware-Paket](https://github.com/cepheiden/MakroPad/releases/tag/rgb-v1.02). Der Download enthält eine Binärdatei, Prüfsummen und eine Kurzanleitung. Die drei Ebenen starten mit F13 bis F18 und Lautstärke am Regler. Nach dem Ausstecken gelten wieder diese Startbelegungen. Die LED-Farben bleiben gespeichert. Die Mac-App wird separat aus dem Quellcode gebaut.

**Vor dem Flashen** Chip und [Pinbelegung](docs/firmware.md) prüfen. Die USB-Kennung allein reicht nicht aus. Das Flashen ersetzt die Werksfirmware. Bei Zweifeln die Originalfirmware beibehalten.

## Vorlagen für Coding-Agents

Wähle die gewünschte Ebene und dann „Vorlagen“ → „Claude Code CLI“ oder „Codex CLI“. Eine Vorlage ersetzt nur den lokalen Entwurf dieser Ebene. Mit dem Rückgängig-Pfeil lässt sich das zurücknehmen. Prüfe alle Ebenen vor „Alle Profile senden …“. Öffne die CLI im Terminal und gib ihr den Fokus. Die Tasten senden Tastenkürzel, starten keine CLI und schicken keine Prompts ab.

| Position | Claude Code CLI | Codex CLI |
| --- | --- | --- |
| 1 oben links | ⌃R Verlauf durchsuchen | ⌃R Verlauf durchsuchen |
| 2 | ⌃O Transkript | ⌃T Transkript |
| 3 | ⌃G Externer Editor | ⌃G Externer Editor |
| 4 unten links | ⌃V Bild einfügen | ⌃V Bild einfügen |
| 5 | ⌃T Aufgabenliste | ⌃O Letzte Antwort kopieren |
| 6 | Esc Abbrechen | Esc Abbrechen |
| Links / rechts drehen | ↑ / ↓ | ↑ / ↓ |

Je nach Fokus navigiert der Regler durch Verlauf, Textzeilen oder Menüs. Die Zuordnung folgt den Standardkürzeln von [Claude Code](https://code.claude.com/docs/en/interactive-mode) und [Codex CLI 0.178.0](https://github.com/openai/codex/blob/rust-v0.178.0/codex-rs/tui/src/keymap.rs). Terminal und eigene Einstellungen können die Funktion verändern.

![Claude-Code-Vorlage mit Beispielbelegung](docs/images/de/claude.png)

## Firmware-Varianten

Auf dem CH552 läuft [MakroPad RGB 1.02](firmware/README.md). Mit einem Doppelklick am Regler wechselst du zwischen drei Ebenen. Ein einzelner Klick sendet die Stummtaste. Die Beleuchtung funktioniert auch ohne Mac-App.

**Menüleiste** · Beim Schließen des Fensters bleibt MakroPad ab Version 0.7.0 in der Menüleiste aktiv. Über das Symbol mit sechs Feldern kannst du das Fenster wieder öffnen, die LED-Option umschalten oder die App beenden. Nach ⌘Q oder einem Neustart die App wieder öffnen.

**LEDs beim Sperren ausschalten** · Der Schalter unten im Hauptfenster für Firmware 1.02 und das Häkchen im Menü steuern dieselbe Option. Sie ist standardmäßig aktiv und wird auf dem Mac für alle Ebenen gespeichert. Beim Entsperren leuchtet wieder die aktive Geräteebene. Die App erneuert alle zwei Sekunden eine vorübergehende schwarze Vorschau, ohne gespeicherte Farben zu verändern. Wird der Regler im gesperrten Zustand doppelt gedrückt, kann die neue Ebene bis zur nächsten Aktualisierung aufleuchten.

1. Wähle im Editor die Ebene und öffne „LED-Farben“. Die Punkte auf den Tasten zeigen die gespeicherten Farben.
2. Wähle eine Taste oder „Alle 6 Tasten“. Verwende ein Farbfeld, die drei RGB-Regler oder einen Hex-Code. Schwarz schaltet die jeweilige LED aus.
3. „Vorschau“ zeigt die Farben sechs Sekunden am Pad. „Auf Pad speichern“ sichert die sechs Farben der gewählten Ebene dauerhaft. Die aktive Tastenebene ändert sich dabei nicht.

„Alle Profile senden“ betrifft die Tastenbelegungen im Arbeitsspeicher. Beim Ausstecken bleiben die LED-Farben gespeichert. Die Tasten kehren beim nächsten Start zur einprogrammierten Belegung zurück. Auf Ebene 2 übernehmen leere Positionen die Belegung von Ebene 1.

Die App nutzt für RGB-Geräte die HID-Konfigurationsschnittstelle. Die folgenden Abschnitte beschreiben das Verhalten mit der Originalfirmware.

## Ebenenwechsel mit dem Drehregler

Unter „Regler & LED“ lässt sich der Ebenenwechsel einrichten und deaktivieren. Bei aktiver Funktion öffnet „Aktiv · Ebene …“ denselben Dialog. Die Einrichtung ersetzt den Druck des Reglers auf Geräteebene 1 durch das systemweit reservierte Kürzel ⌃⌥F19. Auch von einer anderen Tastatur aus löst dieses Kürzel die gleiche Funktion aus. Beim Deaktivieren erhält der Regler die Stummtaste.

- **Ein Klick** schaltet die Audioausgabe nach 350 ms über CoreAudio stumm oder wieder an. Hat der aktuelle Ausgang keinen Stummschalter, versucht die App den gleichnamigen Monitor über BetterDisplay zu steuern. Bei reiner Lautstärkeregelung merkt sie sich den Pegel bis zum nächsten Druck innerhalb derselben Sitzung. Nach einem Neustart die Lautstärke bei Bedarf mit dem Regler wieder erhöhen.
- **Ein Doppelklick** aktiviert die nächste belegte Ebene, ohne den Ton zu ändern. Den Regler nach dem ersten Loslassen innerhalb von 350 ms erneut drücken. Gedrückthalten ab 0,8 Sekunden löst keine Aktion aus. Leere Ebenen werden übersprungen.
- **Licht am Pad** zeigt die Ebene mit einem, zwei oder drei kurzen Impulsen. Jeder Impuls dauert 650 ms. Zwischen zwei Impulsen liegen 420 ms Pause. Das Pad bestimmt die Farbe während des Impulses selbst.
- **Anzeige am Mac** erscheint unten mittig für zehn Sekunden in Grün (Ebene 1), Blau (Ebene 2) oder Violett (Ebene 3). Sie nimmt keine Mausklicks an und lässt den Tastaturfokus in der aktuellen App. Ein erneuter Wechsel startet beide Signale neu. „LED testen“ verwendet die im Editor gewählte Ebene und ändert keine Tasten.
- **Fenster schließen** lässt MakroPad im Hintergrund laufen. Wähle „MakroPad öffnen“ in der Menüleiste, um den Editor wieder anzuzeigen. Nach ⌘Q oder einem Neustart MakroPad erneut öffnen, damit der Reglerdruck funktioniert.

Die drei lokalen Profile teilen sich Geräteebene 1. Der farbige Punkt markiert das zuletzt aktivierte Profil. Ein Klick auf die Ebenen im Editor wählt zunächst nur den Entwurf. Beim Aktivieren oder per Doppelklick werden die belegten Positionen des jeweiligen gespeicherten Entwurfs auf dem Pad überschrieben. Leere Positionen behalten ihre bisherige Funktion. Die App spart bereits gesendete, unveränderte Belegungen innerhalb einer Sitzung aus. Reglerstatus und letzte Aktivierung liegen in Regler.json neben dem Entwurf.

## Belegung bearbeiten

1. Pad per USB anschließen und MakroPad öffnen. „USB verbunden“ zeigt an, dass die App die passende Schnittstelle gefunden hat.
2. Ebene wählen und eine Taste oder eine der drei Regleraktionen anklicken. Bei ausgeschaltetem Reglerwechsel und ohne physischen Ebenenschalter nur Ebene 1 verwenden. Die Auswahl im Fenster wechselt nur die Ansicht im Editor.
3. Kürzel, Tastenfolge mit bis zu fünf Schritten, Medienfunktion oder Mausaktion einstellen. Bei der Aufnahme wird nur im App-Fenster nach Klick auf „Kürzel aufnehmen“ ein Tastendruck erfasst. Reservierte Kurzbefehle über die Einzelauswahl zusammenstellen. Die Beschriftung entspricht einem deutschen QWERTZ-Layout. Das Betriebssystem interpretiert die gesendeten physischen Tasten nach seiner aktiven Eingabequelle.
4. „Auf Pad übertragen …“ öffnen. Zunächst ist nur die aktuelle Position markiert. Häkchen prüfen und bestätigen. Das Pad bis zum Abschluss angeschlossen lassen und die Aktion danach testen.

**Vor dem ersten Schreiben** die ursprünglichen Aktionen selbst festhalten, falls sie später gebraucht werden. Die App kann bestehende Belegungen nicht auslesen. „Mac-Basics“ ist eine lokale Vorlage. „Nicht übertragen“ überspringt die Position und löscht keine Taste auf dem Pad. „Rückgängig“ betrifft ausschließlich den Entwurf. Die Erfolgsmeldung bestätigt den USB-Transfer. Die Firmware lässt sich darüber nicht auf den gespeicherten Inhalt prüfen.

Änderungen speichert die App unter `~/Library/Application Support/MakroPad/Entwurf.json`. Es gibt keinen Server und keinen separaten Hintergrunddienst. Bei mehreren Pads mit derselben USB-Kennung deaktiviert die App das Übertragen.

## LED-Befehle für 1189:8890

Das Windows-Tool „MINI KEYBOARD TOOL V1“ (Juni 2022) sendet bei Report-ID 3 zunächst `03 A1 LL`, dann `03 B0 TT MM` und abschließend `03 AA A1`. Für die Geräteebenen 1, 2 und 3 sind die Paare `LL/TT` jeweils `01/18`, `02/28` und `03/38`. Das Tool bietet für `MM` drei Werte an. Auf diesem Pad schaltet `00` das Licht aus, `01` lässt eine einzelne Taste blinken und `02` startet ein mehrfarbiges Lauflicht. Das Tool überträgt keinen RGB-Wert.

Beim Vergleich am angeschlossenen Pad blinkte nach 650 ms Lauflicht und anschließendem Wechsel auf `01` auf allen drei Geräteebenen die Taste oben links grün. Nach längerem Lauflicht war auch Blau zu sehen. Eine reproduzierbare Auswahl von Blau, Rot und Weiß als Dauerlicht ist damit bisher nicht gelungen.

## Entwicklung

Benötigt Rust mit Cargo und macOS-Entwicklertools einschließlich Swift und iconutil. Der Rust-Teil validiert den Entwurf, speichert ihn und sendet 64-Byte-Pakete über rusb mit eingebautem libusb. Die eingebettete Oberfläche läuft lokal in WebKit über Wry und Tao. Die App ist für den lokalen Gebrauch ad hoc signiert.

```sh
cargo test --release
cargo clippy --release --all-targets -- -D warnings
cargo run --release --features smoke-test
./build-app.sh
dist/MakroPad.app/Contents/MacOS/makropad --check
open dist/MakroPad.app
```

Der Oberflächentest mit `smoke-test` läuft in einem separaten temporären Entwurf und ersetzt die USB-Ausgabe vollständig durch eine Paketprüfung. Der Aufruf mit `--led-test` startet die normale App mit einer Lichtprobe für Ebene 3. Der Aufruf mit `--check` öffnet die Konfigurationsschnittstelle des echten Pads und gibt sie ohne Schreibvorgang wieder frei. Optional rendert `swift tests/render.swift` die Oberfläche mit simuliertem Verbindungsstatus nach `target/screenshots/de/`.

Die Paketstruktur folgt [ch57x-keyboard-tool 1.8.0](https://docs.rs/crate/ch57x-keyboard-tool/1.8.0/source/src/keyboard/k8890.rs) von Mikhail Trishchenkov, siehe [MIT-Lizenz](LICENSE-ch57x).
