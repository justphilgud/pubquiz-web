# Bingo-Gewinnerrunde – technische Abnahme

Stand: 01.12.2026. **Technische Abnahme grün. Fachliche Abnahme offen.**

## Prüfrevision und Preview

- Gemeinsamer Draft-PR: [#209](https://github.com/justphilgud/pubquiz-web/pull/209), Branch `codex/bingo-winner-round`.
- Anwendung/Preview: `18ca4e46204fff11c6a669aef5f875e28d2285cc`; Basis `8f382fbc6fa0c581c5d68354f39d21d0059a7a00`.
- [Preview](https://pubquiz-1e3ojn0v0-just-phil-gud.vercel.app), [Moderation des synthetischen Testabends](https://pubquiz-1e3ojn0v0-just-phil-gud.vercel.app/bingo/067324b8-85e7-4e00-ab23-185eff16ae8b/moderation?run=d7c69acf-9642-453f-a0ff-77cbf08de6cd), [Präsentation](https://pubquiz-1e3ojn0v0-just-phil-gud.vercel.app/bingo/067324b8-85e7-4e00-ab23-185eff16ae8b/praesentation).
- [Anwendungs-CI 46618380060](https://github.com/justphilgud/pubquiz-web/actions/runs/46618380060): alle Jobs erfolgreich.
- [Gehostete Endabnahme 46620275151](https://github.com/justphilgud/pubquiz-web/actions/runs/46620275151): erfolgreich; [dauerhafter Ergebnisbericht](assets/bingo-winner-round-2026-12-01/hosted/report.json).
- Authentifizierter Runtime-Nachweis bestätigt exakt diese Revision, Umgebung `preview` und erreichbare synthetische Review-Datenbank. Vorhandener Automation-Bypass ausschließlich per HTTP-Header und nur für den Preview-Origin.

Der Abschlusscommit ergänzt Bericht, Screenshots und einen zusätzlichen Sichtbarkeitstest des optionalen Namensfeldes. Der Anwendungscode der geprüften Preview bleibt unverändert. Kein Merge, Production-Backup oder Production-Deployment und keine Änderungen echter Quizdaten/Bewertungen.

## Architektur und Änderungen

`eventRun.ts` bleibt deterministischer Journal-Replay, `raffle.ts` die Losprojektion. Neue Prüfungen markieren ihre Stufen-Losregel ausdrücklich; historische Ereignisse behalten ihre ursprüngliche Regel. `winnerRound.ts` enthält die reine Platzierungs-/Rücknahmelogik. Persistenz und CAS verwenden die vorhandene `game_ceremonies.state` sowie frische Berechtigungs- und Archivprüfungen. Kein neues SQL-Schema und keine neue Migration.

`EventModerationPanel` behält Polling und den vorhandenen Ablauf. Eigene Komponenten kapseln Namensentwurf und Gewinnerrunden-Eingabe. `PodiumCeremony` erhält einen optionalen Einzelplatz-Modus; Quiz verwendet weiterhin den bisherigen Mehrplatz-Modus. Antwortvorschauen bleiben im geschützten Quellensuchpfad. Details und Invarianten: [Spezifikation](../architecture/bingo-winner-round.md).

## Prüfergebnisse

| Bereich | Ergebnis |
|---|---|
| TypeScript und ESLint der geänderten Dateien | Grün; bestehende repo-weite ESLint-Schuld bleibt separat informational |
| Losvergabe/90er-Grenze/Wiederholung/Widerruf/Rekonfirmation | Grün; ein stabiles Los je neu bestätigter Stufe, keine Nummer 91, Überlauf bleibt gespeichert |
| PostgreSQL-Berechtigungen, CAS, parallele Prüfungen, Wiederholung, Kartenintegrität, Dump/Restore | Vollständig grün; letzte lokale Gesamtabnahme 219 Sekunden, außerdem echte GitHub-PostgreSQL-CI grün |
| Wildcards | Folgeziehung nach bestätigtem Wildcard-Bingo in zwei Zahlenrunden grün; Themenrunden lehnen Zahlen-Wildcards weiterhin ab |
| Namen | Optional, gespeichert und korrigierbar; kein Pflichtschritt der Prüfung; veröffentlichte Namen bleiben als Snapshot erhalten |
| Gewinnerrunde | Manuell 3–2–1, aktuelle Intro-Preise, ungültige/doppelte Nummern abgewiesen, Korrekturen gespeichert |
| Explizite Losrücknahme nach Ziehung | Nummer wird ungültig, nicht recycelt; veröffentlichter Gewinner bleibt stehen, Fortsetzung anderer Plätze gesperrt, manuelle Korrektur erfolgreich |
| Öffentliche Daten | Keine Losnummer, private Namenstabelle, Rücknahmeliste oder Gewinnerhistorie in der Publikumsprojektion |
| Gehosteter Sechs-Runden-Test | Alle sechs Runden inklusive beider Themen und Zahlen-Wildcard vollständig abgeschlossen; erste Runde 20, übrige je 14 Testziehungen |
| Gehostete Auslosung | Drei Platzierungen, fünf ausdrückliche Veröffentlichungen einschließlich Korrekturen, eine Losrücknahme; Reload und Zwei-Fenster-Synchronisation grün |
| Animation/Design | Bestehende Figuren/Konfetti/Gudi-Rakete, Einzelplatz-Folien, Haltezustand nach Reload; LOVD-Rot #74291D; Rundenfarben unverändert |
| Quiz-Regression | Bestehende Ranking-/Snapshot-Tests und vollständiger `presentationWindowSync.browser.test.ts` grün |
| Antwortvorschau | Identische 8-Bit-Titel mit unterschiedlichen Lösungen unterscheidbar; mehrere richtige Werte, keine falschen/nicht akzeptierten Werte, fehlender Text, Filter und frische Berechtigungen geprüft |
| Browser/Screenshots | Keine Browserfehler. Alle gehosteten Aufnahmen erfolgreich, kein Fallback nötig; 1280×720 und 1920×1080 per PNG-Abmessungen verifiziert |

Die abschließende gehostete Prüfung erfasste 18 stabile Losnummern: eines war durch den regulären Testwiderruf ungültig, ein weiteres wurde später ausdrücklich zurückgezogen. Die Nummern wurden nicht neu vergeben. Der Testabend steht nach Abschluss in der korrigierten Gewinnerrunde; bereits veröffentlichte Plätze können zur Sichtung wieder angewählt werden.

## Visuelle Nachweise

| Ansicht | Nachweis |
|---|---|
| Positives Prüfergebnis mit erreichbarem optionalem Namensfeld | [Lokale tatsächliche Komponente nach Scrollen](assets/bingo-winner-round-2026-12-01/nickname-visible.png); [gehosteter Gesamtarbeitsplatz](assets/bingo-winner-round-2026-12-01/hosted/nickname.png) |
| Rundenübergreifende Losübersicht, Rücknahme und Prüfmarkierung | [Gehostet](assets/bingo-winner-round-2026-12-01/hosted/withdrawn-winner-review.png) |
| Outro-Konfiguration, ausdrücklich deaktiviert | [Aktiv](assets/bingo-winner-round-2026-12-01/gewinnerrunde-konfiguration.png), [deaktiviert](assets/bingo-winner-round-2026-12-01/gewinnerrunde-deaktiviert.png) |
| Intro/Outro | [Intro](assets/bingo-winner-round-2026-12-01/hosted/intro.png), [Outro](assets/bingo-winner-round-2026-12-01/hosted/outro.png) |
| Platz 3 | [Vorher HD](assets/bingo-winner-round-2026-12-01/hosted/winner-3-before-1280.png), [nachher Full-HD](assets/bingo-winner-round-2026-12-01/hosted/winner-3-after-1920.png), [Reload](assets/bingo-winner-round-2026-12-01/hosted/winner-3-reload-1920.png) |
| Platz 2 | [Vorher HD](assets/bingo-winner-round-2026-12-01/hosted/winner-2-before-1280.png), [nachher Full-HD](assets/bingo-winner-round-2026-12-01/hosted/winner-2-after-1920.png), [Reload](assets/bingo-winner-round-2026-12-01/hosted/winner-2-reload-1920.png) |
| Platz 1 | [Vorher HD](assets/bingo-winner-round-2026-12-01/hosted/winner-1-before-1280.png), [nachher Full-HD](assets/bingo-winner-round-2026-12-01/hosted/winner-1-after-1920.png), [Reload](assets/bingo-winner-round-2026-12-01/hosted/winner-1-reload-1920.png) |
| Gewinnerrunden-Moderation/Korrektur | [Moderation](assets/bingo-winner-round-2026-12-01/hosted/winner-3-moderation.png), [Korrektur](assets/bingo-winner-round-2026-12-01/hosted/winner-correction.png) |
| Antwortvorschau gleicher 8-Bit-Fragetexte | [HD](assets/bingo-winner-round-2026-12-01/answers-1280.png), [Full-HD](assets/bingo-winner-round-2026-12-01/answers-1920.png); tatsächliche Komponenten/App-CSS, synthetische lokale Antworten |

Alle Vorher-/Nachher-Aufnahmen liegen zusätzlich für beide Auflösungen im verlinkten Asset-Verzeichnis. Die gehosteten Nachweise verwenden ausschließlich neu angelegte synthetische Daten.

## Im Test gefundene und behobene Ursachen

1. Ein alter Workflow-Test erwartete die bisherige exakte Preview-Allowlist. Er enthält jetzt ausschließlich den zusätzlich genehmigten Branch; alle bisherigen Schutzprüfungen bleiben bestehen.
2. Ein bestehender Bildtest prüfte nach festen 150 ms. Er wartet nun begrenzt auf das tatsächliche Decodieren; Größen-/Trennungsassertionen wurden nicht gelockert.
3. Lauf 46606787222 zeigte eine fehlende Folgeziehung nach Wildcard-Bingo. Schreib- und Replay-Pfad berücksichtigen jetzt die zuvor zulässig geprüfte Wildcard; neue reale Datenbankregression in zwei Zahlenrunden grün.
4. Lauf 46611919848 zeigte einen Harness, der vor UI-Abschluss eine veraltete Ziehungsrevision absendete. Der Test wartet jetzt auf den bestätigten Arbeitsplatz; CAS bleibt unverändert.
5. Lauf 46615706111 absolvierte Abend, Auslosungen und erste Korrektur, hing dann an einem Hintergrund-Screenshot. Vordergrundaufnahme, Viewport-Begrenzung und zeitlich begrenzter nativer Fallback beheben den Testfehler. Endlauf 46620275151 ist vollständig grün, ohne Fallback.

## Fachliche Entscheidungen und Grenzen

- Physische Grenze 90: weitere gültige Stufen bleiben unnummeriert erhalten und sperren die Verlosung bis zur Klärung. Kein Verlust, keine Kugel 91, keine Umnummerierung.
- Dieselbe Karte darf mit unterschiedlichen gültigen Losen mehrfach gewinnen. Nicht gepflegte Preisplätze werden übersprungen; bei zu wenigen Losen bleiben Preise offen. Direkt erstmals bestätigte höhere Stufen erzeugen nur das tatsächlich bestätigte Stufenlos.
- Losrücknahme erfordert zwei ausdrückliche Aktionen und ist endgültig. Historische Bingo-Nachweise bleiben erhalten. Namen-/Bingoänderungen ersetzen veröffentlichte Gewinner nicht automatisch.
- Neue JSON-Felder und Journalmarker benötigen die neue Anwendung. Nach ersten neuen Schreibaktionen ist kein ungeprüfter Rücksprung auf den alten strikten Parser vorgesehen; vorwärtskompatibel beheben, keine improvisierte Datenlöschung.
- Chrome geprüft; physischer Beamer, reale Trommel, Safari/iOS und framegenaue geräteübergreifende Choreografie nicht neu geprüft.
- Fachliche Preview-Abnahme und jede Merge-/Production-Freigabe stehen aus. Production blieb unverändert.
