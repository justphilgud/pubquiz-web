# Vorlesen für Film und Musik – Preview-Abnahme

Stand: 02.12.2026. Separater Feature-PR, kein Merge und kein Production-Deployment.

## Umfang und Architektur

Neuer strikter Matching-Typ `SPEECH` mit unverändertem Quelltext und eingefrorenen
individuellen Stimmeinstellungen. Quellenwähler, Rollen-/Quellenfreigabe,
CAS, atomare Setfassung, Druckschutz und Zahlen-/Gewinnlogik bleiben erhalten.
`BingoSpeech` verwendet den bestehenden `SynchronizedSpeech`-Player; keine zweite
Sprachengine, keine generierte Aufnahme, keine Abhängigkeit und keine Migration.
Details: [Matching-Vertrag](../architecture/bingo-matching.md).

Die Änderung ist auf `codex/bingo-text-speech` gegen main/Production
`3e1bcee2e5e70f004c15cf1223afb1f39331c617` vorbereitet. Der Releaseplan liegt im
Feature-PR als `NO_DELTA`; kein zusätzlicher Operations-PR. Produktion bleibt
unverändert, einschließlich sämtlicher echten Texte, Karten und Prüfcodes.

## Lokale Prüfungen

CI-Nachtrag: Der historische Medien-Slot-Delta-Test las bisher `release/plan.json`
des jeweils neuen Features. Er prüft jetzt den unveränderten exakten Plan aus dem
veröffentlichten PR-#210-Commit `3e1bcee2e5e70f004c15cf1223afb1f39331c617`.
Alle positiven und negativen Guard-Assertions bleiben erhalten. Keine Änderung
an Release-/Produktionsschutzmaßnahmen.

Die historische PR-#180-Abnahme verglich außerdem die komplette heutige
Präsentationsdatei mit dem damaligen Renderer. Die ausdrücklich neue SPEECH-
Verzweigung widerspricht dieser Dateigleichheit. Der Test erhält nun exakte
Vergleiche des alten `SynchronizedMedia`-Elements, der Bilddarstellung und der
Befehlsfreigabe. Sein eingefrorener Kandidat, zwölf fachliche Fälle und die
historische Browsersequenz bleiben unverändert; die neuen Vorlesefälle werden
zusätzlich am aktuellen Renderer geprüft.

Testausgabe-Grenze: Die bestehende PostgreSQL-Abnahme schrieb zwei synthetische
Prüf-PDFs unter `output/pdf` erneut. Beide waren zuvor bereits lokal geändert;
ihre vorherigen lokalen Bytes sind nicht verlässlich wiederherstellbar. Sie sind
nicht Bestandteil dieses PRs. Es handelt sich um die bestehenden synthetischen
Beispiele `bingo-sechs-runden-abenddruck-sra3.pdf` und
`bingo-zehn-runden-rueckseiten-sra3.pdf`, nicht um echte gespeicherte Drucksätze.
Der Test schreibt diese Ausgaben künftig ausschließlich unter
`.artifacts/bingo-evening-acceptance`. Production-Karten und Druckaufträge wurden
nicht verändert.

- TypeScript erfolgreich.
- ESLint aller geänderten TypeScript-/TSX-/MJS-Dateien erfolgreich.
- Strikte Parser-/Default-/Manipulationsprüfungen erfolgreich.
- 30 unterschiedliche Vorlesetexte: Wortlaut einschließlich Leerraum und Umbrüchen
  sowie vorhandene Werte `default`/1× bleiben erhalten; Druckbegriffe unverändert.
- Echter Chrome mit deterministischem Speech-Adapter: Aktivierung, 30 Sprechaufträge,
  kein Polling-Neustart, Pause/Fortsetzen ohne neue Äußerung, Wiederholung, Ende,
  Verbindungsabbruch und Rundenwechsel erfolgreich. Fehlende niederländische und
  explizit gespeicherte Stimmen werden sichtbar abgewiesen. Der Test beweist die
  Steuerung, nicht hörbare Aussprache einer installierten Systemstimme.
- Bestehende Sonderbingo-, Audio-/Bild-, Matching-Editor- und Quellenwähler-Browser-
  regressionen erfolgreich. Ein unveränderter Medien-Browsertest scheiterte beim
  Windows-Aufräumen seines Chrome-Profils; die unmittelbare Einzelwiederholung war
  erfolgreich. Keine fachliche Assertion dafür geändert.
- Echte PostgreSQL-Abnahme läuft ausschließlich in einer frisch angelegten lokalen
  Wegwerf-Datenbank. Sie ergänzt Ablehnung einer Entwurfsquelle, manipulierten Text,
  30 persistierte Vorleseverknüpfungen, CAS, Erhalt bereits gedruckter Karten und
  Drucksnapshots sowie Wiederverwendung einer rechtmäßig eingefrorenen Quelle nach
  Archivierung. Vollständiger Lauf erfolgreich (174 s); auch Bestands-, Rechte-, Druck-,
  Lifecycle- und Restore-Regressionen bestanden.

## Gehostete Preview

Die branchbezogene Nutzung der isolierten synthetischen Review-Datenbank samt
AUTH_SECRET und des vorhandenen Header-Bypasses ist am 02.12.2026 ausdrücklich
freigegeben. Keine produktiven Daten werden dorthin kopiert. Vorgesehene Abnahme: 75 vollständige
synthetische Zuordnungen einschließlich 30 Vorlesefragen; echte Auswahl, Speichern
und Neuladen; Vergleich der Testkarten/Druckfassung; Desktop/Mobil-Screenshots.

Der erste gehostete Versuch `46766312718` veröffentlichte den geprüften Stand
`a2c61bce`, scheiterte anschließend bei der synthetischen Datenanlage an P2028.
Lesende Diagnose ausschließlich in `bingo_evening_review`: zwölf Testkarten und
30 synthetische Quellen vorhanden; die neue Vorlese-Zuordnung wurde nicht
teilweise gespeichert. Die Korrektur bündelt die Validierungsabfragen, statt
Zeitlimits oder Schutzmaßnahmen aufzuweichen. Ein neuer lokaler Test verwendet
30 verschiedene Quellen und bestätigt je Validierungstransaktion eine gemeinsame
Fragenabfrage und eine gemeinsame Abfrage der gespeicherten Assets. Die komplette
lokale Karten-/Rechte-/Lifecycle-Abnahme ist damit erneut erfolgreich (148 s),
einschließlich vollständigem isoliertem Dump-/Restore-Vergleich. Typecheck und
ESLint der geänderten Dateien sind ebenfalls erfolgreich.

Die vorher fehlende Environment-Zulassung wurde nur für den exakten Branch
`codex/bingo-text-speech` ergänzt; alle anderen Branch- und Schutzregeln blieben
erhalten. Lauf `46766114368` war davor bestimmungsgemäß blockiert und veröffentlichte
keine Anwendung. Finale Preview-URL und Ergebnisse folgen nach erfolgreicher Abnahme.

## Grenzen und nötige fachliche Schritte

Die echten 30 Production-Zuordnungen werden in diesem PR-/Preview-Auftrag nicht
umgestellt. Die 14 noch nicht freigegebenen Filmquellen benötigen weiterhin eine
bewusste redaktionelle Freigabe. Diese Schutzregel wird nicht gelockert.

Individuelle Einstellungen bleiben erhalten; nur fehlende Einstellungen verwenden
Niederländisch/1,2×. Benötigte Systemstimmen müssen auf dem Präsentationsgerät
vorhanden sein. Keine heimliche Ersatzstimme. Nach Reload/Verbindungsabbruch besitzt
Browser-TTS keine Audiosekunden-Suche: Wiederanlauf beginnt gegebenenfalls beim
Textanfang. Die bestehende Wiederholen-Aktion bleibt der ausdrückliche Neustart.

Der unabhängig beobachtete Production-Hydrierungsfehler #418 wird hier nicht
ungefragt repariert. Keine Aussage, dass Production bereits 75/75 spielbereit sei.
