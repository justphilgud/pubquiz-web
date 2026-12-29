# Bingo-Optimierungen und Soundeffekte

Stand 21.12.2026. Ausgangspunkt ist der veröffentlichte Merge-Commit `5dc0bcc0`. Die Entwicklung und Browserabnahme erfolgten mit lokalen synthetischen Daten.

## Arbeitspakete

| Paket | Ergebnis |
| --- | --- |
| 2 · Gewinneranimationen | Drei vorhandene positive Animationen mit abgestimmtem Sound, jeweils 5 s. Anonyme negative Animation „NOT A BINGO!“ mit 3,5 s und Posaunenton. Abschaltbar in der Moderation, lokale Vorschau für alle vier Effekte. |
| 3 · Pausenfolie | Bestehende Phil-Gud-Folie mit veränderbarer Dauer und nächster Runde. Serverzeitbasierte Pause, Fortsetzen und Rücksetzen auf die eingestellte, pausierte Dauer. Kein automatischer Rundenstart. |
| 4 · Hinweise | Bereits umgesetzt. Explizites Ein- und Ausblenden des aktuellen Hinweises. Die Notiz wird erst auf ausdrücklichen Moderationsbefehl in den Publikumszustand übernommen. |
| 5 · Audiostart | Bingo-Audioelement lädt bereits während der Rätselverzögerung. Beobachtete Medienposition bleibt Grundlage von Pause/Fortsetzen und Replay. Der Player verarbeitet auch vorübergehende Pause bei identischer Cue-ID. Video- und Sprachausgabe werden bei Sound kontrolliert pausiert. |
| 6 · Kartendecks | Bereits umgesetzt und veröffentlicht. Nutzung vorhandener Karten vollständig oder als Bereich, unveränderte Kartenidentität und frozen Round Membership. Kartenprüfung prüft gegen den aktiven Rundenbestand. |

Excel-Import und Video-Template bleiben die bestehenden Implementierungen aus PR #232/#233. Der bereits veröffentlichte Nachweis zu Hinweisen, Kartenbereichen und aktiver Kartenprüfung ist [Abnahme Januar 2027](bingo-evening-2027-01-ux.md).

## Bedienung

In der Eventmoderation „Gewinneranimationen und Sound“ aufklappen. Die vier Testschaltflächen spielen die jeweilige Animation lokal mit dem Beispielnamen Kerstin. Das Kontrollkästchen steuert die Live-Soundeffekte des aktiven Durchlaufs. In der Präsentation einmal „Soundeffekte aktivieren“ anklicken. Auch eine bereits vorhandene Medienaktivierung kann die Soundfreigabe auslösen.

Die positiven Zeitfenster bleiben fünf Sekunden, die negative Rückmeldung behält 3,5 Sekunden. Einmal gestartete Rückmeldungen werden innerhalb derselben Präsentationssitzung per ID gegen Wiederholung gesichert. Die zeitlich geordneten Rückmeldungen haben jeweils maximal eine Audioquelle. Der Sound endet mit einer kurzen Ausblendung, auch bei verspätetem Statusabruf. Bei freigegebenem Sound wird das aktuelle Rätselmedium angehalten und anschließend anhand des dann geltenden Moderationsbefehls gesteuert. Der Spielstand und das Kartenjournal bleiben dabei unverändert.

## Tonquellen und Lizenzen

Alle Produktionsassets befinden sich unter `public/bingo/sounds/`. Die unterschiedlichen Mischungen verwenden echte Aufnahmen.

| Originalaufnahme | Urheber | Freigabe |
| --- | --- | --- |
| [Sound Effects – Applause after a concert](https://commons.wikimedia.org/wiki/File:Sound_Effects_-_Applause_after_a_concert.ogg) | Amada44 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| [Clapping for Carers in Oxford, April 2020](https://commons.wikimedia.org/wiki/File:Clapping_for_Carers_in_Oxford,_April_2020.opus) | Pierre Marshall (Extua) | CC0 1.0 |
| [Hurray](https://commons.wikimedia.org/wiki/File:Hurray.ogg) | starlite / Zack and friends | Gemeinfrei, vom Urheber für beliebige Zwecke freigegeben |

Die unbearbeiteten Dateien wurden über Wikimedia bezogen und gegen die veröffentlichten SHA-1-Prüfsummen geprüft (`4e9a9f7235b36cc46702f40934d8949449cbeca4`, `36b51a35bbc25db7fa05ed6917392c2a311e54fc`, `1c9b67f9090c4b102864026672d9c7b57d8baf53`). Die Fanfare und absteigende Posaune sind eigens synthetisierte Sequenzen ohne externe Samples oder Melodien. Das Triple verwendet verflochtene Konzert-/Straßenjubelspuren mit kurzem Echo für einen stadionartigen Eindruck. Die Aufnahmen sind zugeschnitten, in Stereo gemischt und mit sanften Pegelübergängen versehen. Die Dateien sind MP3, 44,1 kHz, 160 kbit/s.

| Effekt | Dauer | RMS vor MP3-Kodierung | Peak |
| --- | --- | --- | --- |
| Bingo | 5 s | −20,9 dBFS | −5,5 dBFS |
| Double | 5 s | −19,9 dBFS | −3,9 dBFS |
| Triple | 5 s | −19,0 dBFS | −3,9 dBFS |
| Ungültig | 3,5 s | −20,8 dBFS | −12,5 dBFS |

## Bild- und Tonbelege

Die Screenshots stammen aus dem isolierten Chrome-Render der echten Präsentationskomponenten. Die MP4-Dateien bestehen aus aufgezeichneten Browserframes und den zugehörigen Sounddateien, zeitlich am Animationsfenster ausgerichtet.

| Variante | Screenshot | Aufzeichnung |
| --- | --- | --- |
| Bingo | [PNG](assets/bingo-sound-effects/bingo.png) | [MP4 mit Audio](assets/bingo-sound-effects/bingo.mp4) |
| Double | [PNG](assets/bingo-sound-effects/double.png) | [MP4 mit Audio](assets/bingo-sound-effects/double.mp4) |
| Triple | [PNG](assets/bingo-sound-effects/triple.png) | [MP4 mit Audio](assets/bingo-sound-effects/triple.mp4) |
| Ungültig | [PNG](assets/bingo-sound-effects/invalid.png) | [MP4 mit Audio](assets/bingo-sound-effects/invalid.mp4) |

Weitere Nachweise: [pausierter Countdown](assets/bingo-sound-effects/pause.png), [manueller Hinweis](assets/bingo-sound-effects/hinweis.png), [Musikpräsentation](assets/bingo-sound-effects/musik-wiedergabe.png), [lokale Triple-Vorschau](assets/bingo-sound-effects/moderation-triple-bingo.png).

## Tests

- Bingo-Suite seriell: 124/124 (einschließlich Excel-Import, Video-, Matching-, Sonderbingo-, Karten- und Live-Regressionsprüfungen).
- Vorbereitungssuite seriell: 94/94.
- Kartensatz-Performance, gemeinsamer Präsentationsrenderer und Releaseplan: 59/59. Export mit 720 bzw. 840 Karten innerhalb des vorgesehenen Zeitbudgets.
- Finale Wiederholung der beiden geänderten Browserprüfungen: 2/2. Normale Chrome-Autoplay-Regeln, tatsächliche Audiofreigabe per Klick, tatsächliche MP3-Decodierung, vier Effekte mit jeweils genau einem Start, Ausschalten, pausierte Medienposition, Rückkehr zur vorherigen Ansicht, lokale Moderationsvorschau, Countdown-Fortsetzung und Hinweis-Overlay. Vorwärts und Rückwärts sowie 8-Bit mit nichtstummem Testsignal ab Position null geprüft.
- Vollständiger TypeScript-Check und ESLint aller geänderten TS-/JS-Dateien mit null Warnungen erfolgreich.
- Releaseplan NO_DELTA mit 90 unveränderten Migrationen.

## Grenzen und Entscheidungen

Die Prüfung des Dateianfangs misst tatsächliche Medienereignisse und Positionen im Browser. Die physische Wiedergabe über die Veranstaltungsanlage, insbesondere das Aufwachen eines Bluetooth-Geräts, bedarf einer Probe vor Ort. Die Soundmischung verwendet vorhandene gemeinfreie Jubelaufnahmen mit eigener Fanfare für den stadionartigen Eindruck. Die Moderationsvorschau erfordert keine echten Bingo-Datensätze. Es ist keine Datenbankmigration erforderlich. Die automatische Steuerung einer separaten Hintergrundmusikanwendung gehört zu einem eigenständigen Auftrag.

## Produktionsprüfung und Vorschaukorrektur

Der Release ce862831 wurde am 21.12.2026 per GitHub-Lauf 50851573376 veröffentlicht. Die angemeldete Runtime-Meldung bestätigte genau diesen Merge-SHA, die Datenbank war erreichbar, alle Migrationen waren aktuell und der HTTP-Smoke war erfolgreich. Alle vier ausgelieferten MP3-Dateien stimmten bytegleich mit dem Release überein. Alle vier Vorschauen wurden in der beendeten Binglöckchen-Moderation ausgelöst und kehrten automatisch zur Moderation zurück. Die Ton-Ausgabe war im Browser aktiv. Der Durchlauf und die 29 gültigen Lose blieben erhalten. Die Pausensteuerung wurde mit dem bytegleichen Mergebaum und synthetischen Zuständen abgenommen.

Bei der produktiven lokalen Vorschau überschrieben die allgemeinen Moderationsstile die Gewinnerüberschrift. Die Bedienelemente erforderten zudem einen Scrollvorgang. Der getrennte Hotfix rendert den vorhandenen Vorschau-Dialog über ein Portal und verwendet kompakte, spezifische Moderationsstile für die Testbedienelemente. Der Browser-Regressionscheck lädt die tatsächlichen Moderationsstile, überprüft die erreichbaren Schaltflächen bei Desktop- und Mobilgröße sowie die Font-Familie und Schriftgröße aller vier Varianten. Browser- und Journaltests 11/11, TypeScript und ESLint erfolgreich. Der Hotfix wird separat zur Freigabe vorgelegt.
