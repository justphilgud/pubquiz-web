# Bingo Weiterentwicklung · Abnahme Januar 2027

Ausgangsstand `5e3f08c4`. Ausschließlich isolierte synthetische Review-Daten verwenden. Die Freigabe für Produktion ist Gegenstand eines späteren Auftrags.

| Arbeitspaket | Abnahme |
| --- | --- |
| 1 | Vorwärts, rückwärts, 8-Bit und Vorlesen; Typ, Suchauftrag und echte Karten-Spalte vor Start und beim Abspielen; 1366×768 und 1920×1080 |
| 2 | Private Notiz in Moderation, Glühbirne ein/aus, neue Ziehung blendet Hinweis aus; laufender Ton bleibt unverändert |
| 3 | Verzögerung, Autoplay-Freigabe, Pause/Fortsetzen und Replay; bei Wiederverbindung tatsächliche Position prüfen |
| 4 | Runde schließen, Pause mit und ohne Countdown, +/− Minute, Ende, Reload, nächster Rundenstart manuell |
| 5 | Gültige negative Karte, erste positive Karte mit Enter, zwei weitere Stufen derselben Karte, Wiederholungsprüfung, Rücknahme und Name in einer neuen Runde |
| 6 | 120 Originalkarten und unabhängiger Abend mit 050–120; 71 aktive Karten, Original-PDF und IDs unverändert, inaktive Nummer 049 ablehnen, 050/120 zulassen |

## Entscheidungen

Eine erste Meldung mit mehreren gültigen Linien erzeugt die bestätigte höchste Stufe; alle fachlich zustehenden Lose bleiben bestehen. Die Präsentation zeigt Audioanimationen nur bei tatsächlichem Playback. Die gemeinsame Quiz-Wellenform wird wiederverwendet, für 8-Bit gibt es ein animiertes Pixelmotiv. Die Pausenvoreinstellung beträgt fünf Minuten und ist frei wählbar.

## Lokale Nachweise

- TypeScript mit `npm run typecheck -- --incremental false` und gezielte ESLint-Prüfung.
- Browserregressionen zu Sonderbingo, Kartenprüfungsdialog, Matching-Audio und Quiz-Renderer.
- Journaltests für Stufen, Name, Ticketanzahl und Pausen.
- PostgreSQL 18 auf einem eigens gestarteten lokalen isolierten Testserver: 120 Karten, vollständige und begrenzte Nutzung, 050/120, Fremdreihen, unveränderte Karten und transaktionaler Rollback der Migration.
- [Lokaler Browsernachweis](assets/bingo-evening-2027-01-ux/local-special-bingo.png) mit synthetischem Bild. Die vollständige durchgehende Hosted-Preview-Abnahme wird separat als Workflow-Artefakt protokolliert.
