# Bingo-Gewinnerrunde – technische Abnahme

Stand 01.12.2026. Branch `codex/bingo-winner-round`, Basis `8f382fbc6fa0c581c5d68354f39d21d0059a7a00`.

## Umsetzung

Ein gemeinsamer Feature-PR: zusätzliche Lose je neu bestätigter Gewinnstufe, optionale Spitznamen, manuelle Platzierungen 3–2–1 mit vorhandenen Podiumsanimationen, LOVD-Rot und geschützte richtige Antwortvorschauen. Die reine Fachlogik bleibt außerhalb der Komponenten; vorhandene Journal-, Berechtigungs-, Revisions- und Ceremony-Speicherung wird erweitert. Keine neue SQL-Migration, kein Production-Eingriff.

## Nachweise lokal

| Prüfung | Ergebnis |
|---|---|
| TypeScript `npm run typecheck` | Grün |
| ESLint geänderte TypeScript-/Browserdateien | Grün |
| Neue Gewinnerrunden-Logiktests | 5/5 grün |
| Quiz-Podium/Ranking und Preview-Kontextgrenzen | 5/5 grün |
| Antwortvorschau realer Chrome | Grün: Antworten vor Auswahl, Filter, veraltete Antworten, frische Übernahmeberechtigung |
| Bingo-Regressionssuite | 79 Fälle grün; zwei Windows-Profil-Aufräumfehler im Sammellauf, beide separat grün nachgeprüft |
| HD/Full-HD Gewinnfolien und bisherige Abendoberfläche | Grün: alle Plätze vor/nach Veröffentlichung, Animation, Reload-Haltephase, Figuren, keine Punkte/Fotos |
| Vollständige isolierte PostgreSQL-Abnahme | Grün, 156 Sekunden: Migrationen/Bestand, Dump/Restore, Matching, Karten, Wildcards, Laufzeit, neue Gewinnerbefehle |

Die neue PostgreSQL-Prüfung belegt explizit: unveränderte veröffentlichte Namens-Snapshots, unberechtigte Befehle abgewiesen, veraltete Revision abgewiesen, ungültige und doppelte Losnummer abgewiesen und kein privates Gewinnerledger/Spitznamenverzeichnis/Losnummer in der öffentlichen Projektion.

## Festgelegte Grenzen

Die physische Trommel bleibt auf 90 Lose beschränkt. Weitere Gewinne werden ohne Nummer erhalten; vor der Verlosung ist eine Klärung erforderlich. Keine automatische Umnummerierung. Nicht gepflegte Preisplätze werden übersprungen; bei zu wenigen Losen bleiben Preise offen. Unterschiedliche Lose derselben Karte dürfen mehrfach gewinnen. Erstmalig direkt bestätigte höhere Stufen erzeugen nur das tatsächlich bestätigte Stufenlos. Historische Journalereignisse behalten ihre ursprüngliche Linien-Losregel. Korrekturen veröffentlichter Ergebnisse sind ausdrücklich und im Verlauf sichtbar. Nachträgliche Spitznamenänderungen ändern veröffentlichte Gewinner nicht.

## Preview und fachliche Abnahme

Die isolierte Preview ist vom Nutzer freigegeben. Gehostete Prüfung und Preview-Link werden nach erfolgreicher CI ergänzt. Fachliche Abnahme bleibt offen. Kein Merge oder Production-Deployment in diesem Auftrag.

## Lokale visuelle Nachweise

Die Galerie enthält alle drei Plätze vor Veröffentlichung, im Einlauf und nach Reload jeweils in 1280×720 und 1920×1080. Sie wurde mit tatsächlichen Komponenten, App-CSS, Schriften und vorhandenen Figurenassets erzeugt.

| Platz | Vorher (HD) | Nachher (Full-HD) | Reload (Full-HD) |
|---|---|---|---|
| 3 | [Screenshot](assets/bingo-winner-round-2026-12-01/winner-3-before-1280.png) | [Screenshot](assets/bingo-winner-round-2026-12-01/winner-3-reveal-1920.png) | [Screenshot](assets/bingo-winner-round-2026-12-01/winner-3-hold-1920.png) |
| 2 | [Screenshot](assets/bingo-winner-round-2026-12-01/winner-2-before-1280.png) | [Screenshot](assets/bingo-winner-round-2026-12-01/winner-2-reveal-1920.png) | [Screenshot](assets/bingo-winner-round-2026-12-01/winner-2-hold-1920.png) |
| 1 | [Screenshot](assets/bingo-winner-round-2026-12-01/winner-1-before-1280.png) | [Screenshot](assets/bingo-winner-round-2026-12-01/winner-1-reveal-1920.png) | [Screenshot](assets/bingo-winner-round-2026-12-01/winner-1-hold-1920.png) |

Die GitHub-Prüfung deckte zusätzlich eine bestehende 150-ms-Annahme des Bildtests auf. Der Test wartet jetzt mit fester Fehlergrenze auf das tatsächliche Decodieren des Bildes; Größen- und Trennungsassertionen bleiben unverändert. Ein früherer exakter Preview-Allowlist-Test wurde um den ausdrücklich genehmigten Branch ergänzt. Schutzregeln wurden nicht gelockert.

Weitere geprüfte Ansichten: [Gewinnerrunde konfigurieren](assets/bingo-winner-round-2026-12-01/gewinnerrunde-konfiguration.png), [ausdrücklich deaktiviert](assets/bingo-winner-round-2026-12-01/gewinnerrunde-deaktiviert.png). Der vollständige vorhandene Quiz-Präsentations-/Podium-Browsertest `presentationWindowSync.browser.test.ts` ist ebenfalls grün. Die abschließende lokale PostgreSQL-Prüfung mit zwei identischen Fragetiteln und verschiedenen richtigen Lösungen ist grün (138 Sekunden).

Antwortvorschau mit identischen 8-Bit-Fragetexten und unterschiedlichen Lösungen: [HD](assets/bingo-winner-round-2026-12-01/answers-1280.png), [Full-HD](assets/bingo-winner-round-2026-12-01/answers-1920.png). Lokaler Chrome verwendet tatsächliche Komponenten und App-CSS mit synthetischen Testantworten. Auswahl, mehrere Antworten, fehlende Antwort, verspätete Antworten und erneute Berechtigungsprüfung bleiben Bestandteil des Tests; die korrekte serverseitige Abgrenzung belegt zusätzlich die echte PostgreSQL-Abnahme.

## Gehosteter Erstlauf und gezielte Behebung

Preview-Erstlauf [46606787222](https://github.com/justphilgud/pubquiz-web/actions/runs/46606787222) veröffentlichte den exakt geprüften Stand und bestand Laufzeit-/DB-Nachweis, erste Losvergabe, Wiederholung, Spitzname und Widerruf. Danach stoppte die Abnahme bei der nächsten Ziehung nach einem Wildcard-Bingo. Lesende Diagnose ausschließlich des neu erzeugten synthetischen Durchlaufs zeigte die bestätigte Wildcard und die fehlende Folgeziehung. Ursache: regulärer Schreib- und Replay-Pfad übergaben bei Folgeziehungen nur das reguläre Deck an die Anspruchsprüfung.

Die Korrektur ergänzt alle zuvor zulässig geprüften Karten in beiden Pfaden, ohne Deckzugehörigkeiten zu ändern. Der neue echte PostgreSQL-Fall prüft die Folgeziehung nach bestätigtem Wildcard-Bingo in zwei Zahlenrunden. Zusätzlich geprüft: drei bestätigte Gewinnstufen, endgültige Losrücknahme nach Veröffentlichung, unveränderter veröffentlichter Stand, gesperrte Fortsetzung und ausdrückliche Korrektur mit einem anderen gültigen Los. Vollständige lokale PostgreSQL-Abnahme einschließlich Restore danach grün (219 Sekunden).

Die Losrücknahme ist eine ausdrückliche Teilnahmeentscheidung mit zweiter Bestätigung, keine Löschung oder Umschreibung des historischen Bingo-Nachweises. Zurückgezogene Nummern werden nicht wiederverwendet; die Rücknahmeliste bleibt privat. Der gehostete Wiederholungslauf wird nach der neuen CI ergänzt.

Im zweiten gehosteten Lauf 46611919848 wartete der Test nach einer regulären Kartenprüfung nicht auf den vollständigen UI-Abschluss und schickte eine Ziehung mit veralteter Revision. Die Schutzprüfung lehnte diese Anfrage ab; Browserfehler wurden keine erfasst. Der Harness wartet jetzt vor der nächsten Aktion auf den bestätigten und wieder bedienbaren Arbeitsplatz. Keine Lockerung der CAS-/Revisionsregeln und keine neue Anwendungsänderung. Bei Fehlern werden Phase, sichtbarer synthetischer UI-Text und Screenshot als Diagnose gesichert.

Der gehostete Lauf 46615706111 absolvierte alle sechs Runden, sämtliche Platzierungen 3–2–1, ungültige/doppelte Nummern, HD-/Full-HD-Ansichten, Reload und eine ausdrückliche Ziehungskorrektur. Danach blieb Chromium bei `Page.captureScreenshot` eines Hintergrundfensters hängen; der gespeicherte Spielzustand blieb korrekt, ohne Browserfehler. Der Harness holt das aufzunehmende Fenster jetzt vor, begrenzt die Aufnahme auf den Viewport und verwendet einen zeitlich begrenzten nativen Fallback. Anwendungscode und Schutzprüfungen bleiben unverändert. Der abschließende gehostete Rücknahmetest ist bis zum erfolgreichen Wiederholungslauf offen.
