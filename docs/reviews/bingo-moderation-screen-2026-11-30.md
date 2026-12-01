# Review: Bingo-Moderation auf einem Bildschirm und Rundenwechsel

Stand: 30.11.2026. Branch `codex/bingo-moderation-screen`, Basis `25ba1d510cf12dc3c5cfeaa04e532653733c5bdf`.

## Übernahme und Umfang

Der angegebene lokale Commit `96d4a6ef91eb7037b5d67ee6d5c343536009f861` war im vorhandenen Checkout nicht verfügbar. Der eingebettete Mail-Patch aus dem bestätigten Auftrag wurde mit `git am --3way` konfliktfrei übernommen: `848f971fc029370280bcbdacdf0da2b385333e03`. Origin wurde vor dem Upload als `git@github.com:justphilgud/pubquiz-web.git` bestätigt; origin/main stand auf der angegebenen Basis. Kein bestehender PR für diesen Branch, keine doppelte Umsetzung.

Die sieben betroffenen Live-Komponenten/-Services behalten ihre Verantwortlichkeiten: Panel für Bedienung, Statusmeldungen und Layout; Repository für autorisierte, transaktionale Zielrundenvalidierung; RoundTitle/AudienceClient für die reine Zwischenfolienprojektion. Keine neue Abhängigkeit oder Migration. Releaseplan im selben Feature-PR auf die zuvor unabhängig verifizierte Production-Basis `25ba1d51` aktualisiert, Schema- und alle 85 Migrationsbytes unverändert.

- Desktop 1366 × 768 bei 25 Ziehungen: Eingabe, Kartenprüfung, Statistik und Hauptaktionen sichtbar; Verläufe scrollen in ihrem Bereich.
- Chance bei nächster Ziehung dauerhaft sichtbar; separate Live-Rundenbox entfernt, Abschluss/Zusatzrunde bei Hauptaktionen.
- Neue Gewinnstufe weiterhin atomar gespeichert; Erfolgsmeldung erst nach bestätigter Speicherung und gelesenem Prüfnachweis. Wiederholungen behalten ihre Historie und zählen nicht doppelt.
- Zwischenfolie benennt abgeschlossene/nächste Runde; separates Intro und Outro erhalten.
- Konkreter Wechsel-Fehler sichtbar; folgende Planrunde kann angewählt werden, ohne das blockierte Ziel einzufrieren oder zu starten. Alte `navigateRound`-Nachbarschaftsregel bleibt erhalten.

## Erneute lokale Prüfungen

| Prüfung | Ergebnis |
| --- | --- |
| TypeScript `npm run typecheck` | PASS |
| ESLint aller acht geänderten TypeScript-/TSX-Dateien | PASS |
| `npm run test:bingo` | 74/77 PASS; drei ausschließlich Windows-EPERM beim Aufräumen temporärer Chrome-Profile |
| Drei betroffene Browserregressionen einzeln/seriell erneut | 3/3 PASS, keine Assertions abgeschwächt |
| Erweiterte `bingo-evening.browser.test.ts` innerhalb der Gesamtsuite | PASS: Layout mit 25 Ziehungen, Erfolgsmeldung, Zwischenfolie, Wechsel-Fehler, Überspringen und bestehende Laptop/Mobil/Präsentationsregressionen |
| `bingo-preparation.integration.test.ts` mit neuer Live-Abnahme, echte lokale isolierte PostgreSQL-Datenbank | PASS, 193 s: atomare Registrierung, Konkurrenz/Retry, Historie, blockiertes Ziel und Überspringen, spätere Rückkehr, Kartenintegrität und Dump/Restore |
| `feature-release-plan.test.ts` | 4/4 PASS |
| `git diff --check` | PASS |

Die lokale Datenbank ist ausschließlich die vorhandene Testinstanz auf 127.0.0.1:55491; der Test legt eine eigene synthetische Datenbank an. Keine Verbindung zu Production oder zur gehosteten Review-Datenbank. PostgreSQL-Instanz nach Testabschluss gestoppt. Bestehende fremde lokale PDFs und unversionierte Dateien wurden erhalten und nicht in den PR aufgenommen.

![Lokaler Browsernachweis bei 1366 × 768 und 25 Ziehungen](assets/bingo-moderation-screen/moderation-25-ziehungen.png)

## Grenzen und Freigabe

Draft-PR zur Review, kein Merge oder Production-Deployment autorisiert. Keine neue gehostete Preview für diesen Übernahmeauftrag erstellt. Der Browsernachweis stammt aus dem lokalen synthetischen Test. Die Ursache des konkreten früheren Fehlers in Runde 3 des echten Binglöckchen-Abends wurde nicht live untersucht und wird nicht als behoben nachgewiesen. Text-Themen ohne Medien und strikte Medienvalidierung mit Kugelnummer bleiben durch die bestehenden Matching-/Sonderbingo-Regressionen abgedeckt. Keine echten Quizdaten, Ziehungen, Kartenprüfungen oder Bewertungen geändert. GitHub-CI-Status ist im Draft-PR direkt einsehbar.

## GitHub-CI: bestehender Chrome-Start-Race

Der erste CI-Lauf 46509866472 bestand den gesamten PostgreSQL-/Browserjob, scheiterte aber in `matchingPlayback.browser.test.ts` vor den fachlichen Medien-Assertions mit `SyntaxError: TypeError: Invalid URL` beim WebSocket-Aufbau. Dieser bereits vorhandene Starter wartete nur auf die Existenz von DevToolsActivePort, nicht auf beide vollständig geschriebenen Zeilen. Der Test verwendet jetzt den bestehenden `waitForChromeEndpoint`-Helfer wie andere Browser-Suites. Das bisherige gemeinsame 45-Sekunden-Budget und alle fachlichen Assertions bleiben unverändert; kein Neustart oder Überspringen. Ein früher Prozessabbruch wird abgewiesen. Anwendung und Schutzmaßnahmen sind von dieser Testkorrektur unberührt.

Erneut geprüft: drei vorhandene Helferregressionen (fehlend/leer/teilweise/ungültig, verzögert, Timeout und Prozessende) plus echter Medien-Browserablauf: 4/4 PASS. Typecheck und ESLint der zusätzlichen Testdatei bestanden. Der neue exakte PR-Head wird regulär in GitHub geprüft; kein bloßes Wiederholen des fehlgeschlagenen Laufs.
