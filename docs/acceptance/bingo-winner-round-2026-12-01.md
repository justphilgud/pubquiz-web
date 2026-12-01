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
