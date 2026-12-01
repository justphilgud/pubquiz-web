# Bingo-Gewinnerrunde – technische Abnahme

Stand 01.12.2026. Branch `codex/bingo-winner-round`, Basis `8f382fbc6fa0c581c5d68354f39d21d0059a7a00`.

## Umsetzung

Ein gemeinsamer Feature-PR: zusätzliche Lose je neu bestätigter Gewinnstufe, optionale Spitznamen, manuelle Platzierungen 3–2–1 mit vorhandenen Podiumsanimationen, LOVD-Rot und geschützte richtige Antwortvorschauen. Die reine Fachlogik bleibt außerhalb der Komponenten; vorhandene Journal-, Berechtigungs-, Revisions- und Ceremony-Speicherung wird erweitert. Keine neue SQL-Migration, kein Production-Eingriff.

## Nachweise lokal

| Prüfung | Ergebnis |
|---|---|
| TypeScript `npm run typecheck` | Grün |
| ESLint geänderte TypeScript-/Browserdateien | Grün |
| Neue Gewinnerrunden-Logiktests | 4/4 grün |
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
