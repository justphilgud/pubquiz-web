# Video-Template und Excel-Import für Bingo

Stand 21.12.2026 · isolierte Entwicklungsabnahme

## Video

Im Frageneditor ist `Video` eine reguläre offene Frage mit einem verpflichtenden Video-Slot. MP4 und WebM verwenden die vorhandene lokale Medienauswahl, Upload-Berechtigungen und Medienverwaltung. Die Präsentation zeigt das vollständige Video mit Ton in seinem Seitenverhältnis. Die Moderation steuert Play, Pause und Replay. Bei erforderlicher Browser-Aktivierung erscheint ein zentraler Play-Button. Bei einem Fragewechsel wird das bisherige Video beendet. Im Themenbingo enthält die untere rechte Ecke Spalte und Antworttyp. Kopfzeile, Schrift, Logos und Grundlayout kommen weiterhin aus dem gewählten Präsentationstemplate.

## Ablauf des Imports

1. Einen Bingo-Abend mit einer neuen, leeren Themenrunde anlegen oder auswählen.
2. In der Zuordnung der Runde auf **Excel-Import** gehen.
3. Vorlage herunterladen, 75 Zeilen pflegen und die XLSX-Datei sowie den lokalen Medienordner auswählen.
4. **Importvorschau prüfen**. Die Vorschau zeigt Zahlen, Kartenbegriffe, richtige Antworten, Art des Rätsels, Medien, Kategorie, Hinweis und Moderationsnotizen. Fehler sperren die Bestätigung. Warnungen können bewusst akzeptiert werden.
5. **Import bestätigen und Fragen freigeben**. Der Uploadfortschritt wird je Datei gezeigt; der endgültige Datenbankimport erfolgt nach erfolgreicher Medienprüfung in einer Transaktion.
6. Die Ergebnisliste enthält Kugelnummer, Kartenbegriff und Fragen-ID. Die Runde kann anschließend in der Vorbereitung geprüft und für einen späteren Durchlauf verwendet werden.

Für die nächste Runde denselben Ablauf wiederholen. Fragen werden standardmäßig der Eventreihe zugeordnet; globale Freigabe ist optional und benötigt die entsprechende Berechtigung. Der importierte Hinweis ist für die Moderation separat sichtbar und kann bewusst in der Präsentation eingeblendet werden. Bei importierten Zeilen bleiben Moderationsnotizen intern.

## Vorlage und Dateinamen

- [Leere XLSX-Vorlage](assets/bingo-video-excel-import/bingo-importvorlage.xlsx)
- [Vollständiges XLSX-Beispiel mit 75 Zahlen](assets/bingo-video-excel-import/bingo-beispiel-75.xlsx)

| Tabellenblatt | Primäre Datei | Optionale Dateien |
| --- | --- | --- |
| Musik vorwärts | `001.mp3` | |
| Musik rückwärts | `016.mp3` (bereits rückwärts) | `016-original.mp3` |
| 8-Bit-Musik | `031.mp3` (fertige 8-Bit-Version) | `031-original.mp3` |
| Erklärung | Vorlesetext in Fragestellung, optional `041.mp3` | |
| Pixelgrafik | `046.png` oder `046-stufe2.png` | `046-stufe1.png`, `046-stufe3.png`, `046-original.png` |
| Video | `061.mp4` oder `061.webm` | |
| Bild | `069.png` | |
| Audio | `073.mp3` | |

Führende Nullen sind optional. `1.mp3`, `01.mp3` und `001.mp3` bezeichnen denselben Slot. Mehrere Dateien für denselben Slot sind ein Fehler. Die Dateinamen gelten für den gesamten ausgewählten Ordner, einschließlich Unterordnern. Nicht zugeordnete Dateien werden als Warnung angezeigt.

Die Vorlage enthält acht Tabs für die im Spiel darstellbaren Medien-/Vorlesetypen sowie eine Anleitung. Die Zahl muss über die Tabs hinweg genau einmal vorkommen. Kategorien sind optional und müssen mit einer vorhandenen aktiven Kategorie übereinstimmen. Fehlt bei Rückwärts-/8-Bit-Musik die Originalaufnahme oder bei Pixelgrafik eine weitere Stufe, ist die vorbereitete Version spielbar. Die betreffende zusätzliche Variante steht erst mit ihrer Datei zur Verfügung. Beim Import wird keine Datei geschnitten oder in eine Generatorvariante umgerechnet.

## Schutz der Daten und Architektur

Die vorhandenen Fragen-, Medien-, Kategorien- und Bingo-Zuordnungsmodelle bleiben Grundlage. Die Excel-Auswertung nutzt die gemeinsame XLSX-Archiv- und Tabellenvalidierung. Der Import erhält pro Datei einen kurzlebigen, benutzer- und zielgebundenen Upload-Grant. Dateigröße und SHA-256 werden vor dem Speichern geprüft. Die reguläre Frage verweist auf den unveränderten Upload. Der vorhandene Bingo-Mediensnapshot entfernt verräterische Metadaten; bei Audio und Video werden die Streams unverändert übernommen. Vorbereitete Generatorausgaben werden über ihre tatsächlichen gespeicherten Medien-IDs gekennzeichnet, damit sie auch im Frageneditor wiederverwendbar bleiben.

Der Server prüft Berechtigungen und leeren Zielzustand erneut unter der vorhandenen Vorbereitungssperre. Fragen, Antworten, Medienreferenzen, Snapshots, Zuordnungen und der Importbeleg werden gemeinsam geschrieben. Gleichzeitige Wiederholungen derselben Bestätigung erhalten denselben Beleg. Bestehende Kartensätze, Fragen und Runden bleiben erhalten. Bei einem vollständigen Abbruch können bereits hochgeladene, unverknüpfte Blob-Dateien verbleiben. Innerhalb derselben Vorschau werden erfolgreiche Uploads wiederverwendet; nach Sitzungswechsel muss die Vorschau erneut geprüft werden. Der bereits bestehende Speichergrenzwert für Bingo-Snapshots beträgt 200 MB pro Runde; Einzelmedien sind auf 25 MB Audio, 10 MB Bild und 100 MB Video begrenzt.

Die Datenbankmigration ergänzt ausschließlich den Vorlagenstammdatensatz `video` und ist wiederholbar; Prisma-Schema und vorhandene Datensätze bleiben unverändert. Der Releaseplan bindet die genaue Migration an die bisherige Release-Basis.

## Visuelle Abnahme

Die Screenshots stammen aus lokal ausgeführten echten Quiz- und Bingo-Renderern sowie der echten Import-Komponente mit synthetischen Testdaten. Beim UI-Test sind Serveraktionen und Blob-Upload als isolierte Testgrenzen simuliert. Der separate PostgreSQL-Integrationstest verwendet die wirkliche Import- und Persistenzlogik; Dateispeicher und Medienaufnahme sind mit synthetischen Bytes ersetzt. Die Videowiedergabe im Browser verwendet ein tatsächlich abgespieltes MP4 mit Testton.

- [PubQuiz-Video](assets/bingo-video-excel-import/video-quiz.png)
- [Bingo-Video mit zentraler Aktivierung](assets/bingo-video-excel-import/video-bingo-aktivierung.png)
- [Bingo-Video während der Wiedergabe](assets/bingo-video-excel-import/video-bingo.png)
- [Importauswahl](assets/bingo-video-excel-import/import-auswahl.png)
- [Importvorschau](assets/bingo-video-excel-import/import-vorschau.png)
- [Importergebnis](assets/bingo-video-excel-import/import-ergebnis.png)

Keine produktive Veröffentlichung oder Änderung an Produktivdaten. Der geschützte Produktions-Preflight und das Backup/Deployment sind spätere, separat freizugebende Release-Schritte.

## Automatisierte Prüfnachweise

- Isoliertes PostgreSQL: 75 Fragen, Medienreferenzen und Zuordnungen; erzwungener Datenbankfehler mit vollständigem Rollback, parallele und erneute Bestätigung, Schutz vorhandener Fragen und keine laufenden Spiele. Zweite Runde mit 75 Fragen über alle acht Importtypen, Vorlesetext, zusätzlicher Pixelstufe, Kategorie und serienbezogener Freigabe.
- Echte Chrome-Wiedergabe: Quiz, Themenbingo und reguläres Matching-Bingo, Wiedergabe mit Ton, Pause, Replay, Dateidauer, vollständiges Ende und Wechsel zur nächsten Frage. Importoberfläche mit 75 Zeilen und Ergebnisliste.
- 122 Bingo-Regressionsprüfungen lokal erfolgreich; 80 Template-, Generator-, Wiedergabe- und Releaseplanprüfungen lokal erfolgreich. TypeScript und ESLint für geänderte Dateien erfolgreich.
- Die isolierte Browserabnahme nutzt einen synthetischen Testclip. Der reale produktive Blob-Speicher wurde im Rahmen dieser Abnahme nicht angesprochen.
