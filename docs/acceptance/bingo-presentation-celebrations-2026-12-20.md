# Bingo-Musikpräsentation und Gewinneranimationen

Stand: 20.12.2026. Abnahme im isolierten Entwicklungsworktree mit synthetischen Daten und dem vorhandenen Phil-Gud-/LOVD-Rundenrenderer.

## Umsetzung

- Die Sonderbingo-Musikfolie nutzt das vorhandene Play-/Richtungssymbol und den vorhandenen Equalizer. Das Symbol steht mittig oberhalb der breiteren Wellenform, Spalte und gesuchter Antworttyp stehen kompakt rechts unten. Die normale Audio-Statuszeile entfällt. Verbindungsfehler, Medienfehler und die notwendige Audio-Aktivierung bleiben sichtbar.
- Vorwärts- und Rückwärtswiedergabe verwenden weiterhin den vorhandenen `DirectedAudio`-Player. Die kompakten zugeordneten Audioinhalte innerhalb des Zahlenboards behalten ihre platzsparende Darstellung.
- Das bestehende Kartenprüfungs- und Ereignisjournal liefert Name und Stufe. Die reguläre positive Anzeige hat ein serverseitiges Zeitfenster von **5.000 ms**, zuvor **3.500 ms**. Negative Rückmeldungen behalten 3.500 ms. Aufeinanderfolgende Rückmeldungen sind chronologisch geordnet. Nach Ablauf des absoluten Fensters ist die darunter weiterlaufende Präsentationsansicht wieder sichtbar. Bei später Verbindung wird die verbleibende Zeit angezeigt.
- Einfaches Bingo verwendet 28 Konfettiteile und grüne Akzente. Double Bingo verwendet 48 Teile, blaue Akzente und intensivere Typografieanimation. Triple Bingo verwendet 80 Teile, eine Explosion, goldene Strahlen und besonders große Typografie. Die Überschriften entsprechen dem Auftrag. Bei aktivierter Bewegungsreduktion erscheinen die Texte statisch.

## Visuelle Nachweise

Die Full-HD-Screenshots und die kurzen lokalen Aufzeichnungen wurden mit der echten `AudienceClient`-Komponente und synthetischer Audioaufnahme erstellt. Die Videos enthalten auch die Übergänge vor und nach dem fünfsekündigen Anzeigefenster.

| Ansicht | Screenshot | Aufzeichnung |
| --- | --- | --- |
| Musik während der Wiedergabe | [PNG](assets/bingo-presentation-celebrations/musik-wiedergabe.png) | |
| Musik vor Audio-Aktivierung | [PNG](assets/bingo-presentation-celebrations/musik-aktivierung.png) | |
| Bingo | [PNG](assets/bingo-presentation-celebrations/bingo.png) | [MP4](assets/bingo-presentation-celebrations/bingo.mp4) |
| Double Bingo | [PNG](assets/bingo-presentation-celebrations/double.png) | [MP4](assets/bingo-presentation-celebrations/double.mp4) |
| Triple Bingo | [PNG](assets/bingo-presentation-celebrations/triple.png) | [MP4](assets/bingo-presentation-celebrations/triple.mp4) |

Der Browser-Regressionscheck misst die Musik- und Gewinnerflächen bei 1092×614, 1366×768 und 1920×1080, prüft Audio-Aktivierung, die tatsächlichen positiven Anzeigefenster, Rückkehr zur vorherigen Ansicht, fortgesetzte Audiowiedergabe, dynamische Namen und reduzierte Bewegung. Die Journalregression prüft die Dauer jeder Stufe, Namenskorrekturen, die Reihenfolge der Rückmeldungen und unveränderte Losanzahl.

```powershell
npm run test:bingo
npm run typecheck
$env:BINGO_CELEBRATION_ARTIFACT_DIR='.artifacts/bingo-presentation-celebrations'
$env:BINGO_CELEBRATION_RECORD='1'
node --import tsx --test app/bingo/live/presentationCelebrations.browser.test.ts
```

Der lokale Releaseplan enthält 89 unveränderte Migrationen und kein Datenbankdelta.
