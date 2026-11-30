# Abnahme: Bingo-Live-Moderation

Stand: 30.11.2026. Arbeitsbranch `codex/bingo-live-moderation`, Basis `7c5b34feb3a088ee91c5a3ecf0f73082f624c6fe`. Umsetzung des bestätigten Auftrags aus `Codex-Auftrag_Bingo-Live-Moderation.md`.

## Ergebnis und fachliche Änderungen

- Ein gemeinsamer Runden-/Ziehungskopf, Statistik oben rechts und Zeiten direkt darunter; aktive Decks mit Kennungsbereich/Anzahl am Prüfplatz. Zusatzrunde bei den Rundenaktionen. Separate Kartenentscheidungs-/Verbindungs-/Fortschrittsboxen entfallen.
- Zahleneingabe mit reservierter Geometrie, Submit- statt Tipp-Dublettenprüfung, Enter und Plus erhalten. Ein erkannter Ausfall heißt präzise „Statusabruf unterbrochen“; kein erfundener Projektor-Verbindungsnachweis.
- Neue gültige Kartenprüfung erfasst die höchste noch nicht verbuchte Gewinnstufe atomar. Wiederholungen bleiben im Verlauf und zählen nicht doppelt. Direktes Rückgängig ohne Begründung/Bestätigungsdialog. Alte Journale bleiben unverändert.
- Offenes Bingo, eine Zahl vor Bingo und erfasste Gewinne als Moderationsaggregate. Grundlage sind eingefrorene aktive Decks einschließlich möglicherweise unverteilter Karten.
- Normaler Anwendungsstart zeigt Intro; Rundentitel und Spielfeld folgen ausdrücklichen Rundenaktionen, der letzte Abschluss zeigt Outro. Keine manuelle Abschnitts-/Folienauswahl im Live-Arbeitsplatz. Vor-/Weiter-, Musik-, Preisenthüllungs- und Abschlussverlosungsaktionen bleiben im aktiven Intro-/Outro-Abschnitt erhalten.
- Keine neue Migration und keine neue Abhängigkeit. Releaseplan im selben Feature-PR; keine zusätzliche Operationsregistrierung. Kein Merge/Production-Deployment in diesem Auftrag.

## Lokale Prüfergebnisse

| Prüfung | Ergebnis |
| --- | --- |
| TypeScript `npm run typecheck` | PASS |
| ESLint für alle geänderten TypeScript-/Browserdateien | PASS |
| A-005: 55,33,12,18,68 / 41,7,24,64; Diagonale 12/24/Frei/55/64 | PASS, erst nach Ziehung 9 gültig |
| Wiederholung, höhere Stufen, Rückgängig, Korrektur, alte/neue Journalbefehle | PASS |
| Headless-Chromium: 1366×768 und 390×844, Verlauf/Fokus/Uhren, direkter Widerruf | PASS |
| Headless-Chromium: 1280×720, 1366×768, 1920×1080 und Mobil; stabile Eingabe bei O 71 mit 4→43 und Dubletten-Submit; dynamische Themenvorschau unter der Historie | PASS |
| Echte isolierte PostgreSQL-Gesamtabnahme mit Konkurrenz, Retry, Rollen, Nachprüfung, Karten/Print-Snapshots und Dump/Restore | PASS, 185 s |
| Preview-/Workflow-Schutztests | PASS |

Der erste gemeinsame lokale Bingo-Testlauf scheiterte ohne Netzfreigabe an der lokalen Chrome-Verbindung. Nach Freigabe bestanden 73 von 75 Tests; zwei Tests scheiterten ausschließlich beim Aufräumen temporärer Chrome-Profile unter Windows. Beide und die erweiterte Layoutregression wurden anschließend einzeln/seriell erfolgreich ausgeführt. Kein fachlicher Test wurde dafür abgeschwächt.

## Isolierte Preview

Vom Nutzer ausdrücklich freigegeben: ausschließlich dieser Branch, bestehende synthetische Review-Datenbank/AUTH_SECRET, branchbezogene Variablen, vorhandener Bypass nur als HTTP-Header für die Abnahme. Production bleibt unverändert.

Preview-Link und gehostete Ergebnisse werden nach erfolgreicher exakter PR-CI und Preview-Prüfung ergänzt. Fachliche Nutzerabnahme ist noch offen.

## Grenzen

- Offene Bingo-Zahlen beziehen sich auf generierte Karten in aktiven eingefrorenen Decks, nicht auf individuell belegte Ausgabe/Verteilung.
- Konfigurierte deaktivierte Intro-/Outro-Folien werden nicht eigenmächtig aktiviert. Browser-Audiofreigabe bleibt browserabhängig.
- Neue Journalbefehle können nicht mit einem alten Anwendungscode gelesen werden; kein ungeprüftes Downgrade oder Umschreiben von Spielständen.
- Lokale Tests ersetzen weder die gehostete HTTP-Abnahme noch die fachliche Freigabe.
- Keine echten Quizdaten oder Bewertungen geändert. Lokale Testdaten und künftige Preview-Fixtures sind synthetisch.
