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

Technische gehostete Abnahme: **PASS**. Fachliche Nutzerabnahme bleibt offen.

- [Preview](https://pubquiz-pla56gt3n-just-phil-gud.vercel.app)
- [Synthetischer Abend: neuen Testdurchlauf vorbereiten](https://pubquiz-pla56gt3n-just-phil-gud.vercel.app/bingo/1452a6f8-a732-4090-80fe-9f147c944a58/moderation?new=1)
- [Erfolgreiche exakte Code-CI](https://github.com/justphilgud/pubquiz-web/actions/runs/46477187800)
- [Erfolgreicher Preview-/Abnahmelauf](https://github.com/justphilgud/pubquiz-web/actions/runs/46479084148)
- Tatsächlich authentifiziert geprüfter Runtime-Commit: `362004e3f42517ef225188f9754a40e87abcc9b5`, Umgebung `preview`, DB ok. Der anschließende Dokumentationscommit ändert Anwendung und Releaseplan nicht.
- [Maschinenbericht](assets/bingo-live-moderation/hosted-report.json) und [reproduzierbare synthetische Fixture](assets/bingo-live-moderation/fixture.json).

Der gehostete Test verwendete sechs neue synthetische Runden mit zwei Themenrunden, 25 geplanten Ziehungen und in Runde 1 zwei Decks mit 100 und 20 Karten. Er prüfte nach fünf Ziehungen einen ungültigen Ruf ohne Gewinn, nach neun Ziehungen eine gültige Karte: offener Bestand minus eins, erfasste Gewinne eins. Wiederholung ergab keinen zusätzlichen Gewinn; Rückgängig stellte offenen Bestand und Gewinnzähler wieder her. Anschließend wurden alle sechs Runden über die echten Moderationsaktionen gestartet/abgeschlossen und der Abend beendet. Intro, Rundentitel, konfiguriertes Weihnachtsbingo, Spielfeld und abschließendes Outro wurden in einem eigenen Publikumsfenster geprüft. Erfasste Browser-Laufzeitfehler: keine.

Die genaue im Auftrag genannte A-005-Ziehungsfolge wurde deterministisch mit der vorgegebenen Diagonale im Regeltest geprüft. Die gehostete Abnahme verwendete bewusst eine eigene zufällig erzeugte Karte und deren im Fixturebericht gespeicherte neun Ziehungen; keine produktive A-005 oder andere Production-Karte wurde kopiert oder verändert.

Der erste Preview-Lauf veröffentlichte die Anwendung erfolgreich, scheiterte aber vor jeder Datenanlage am Teststarter (Top-Level-await im CJS-Aufruf). Behoben durch eine async-main-Funktion und einen Regressionstest des tatsächlichen CLI-Aufrufs einschließlich Ablehnung unzulässiger Umgebungen vor DB-Zugriff. Der anschließende vollständig grüne Lauf ist oben verlinkt.

## Gehostete Bildschirmnachweise

Moderation bei 1366×768 und 100 %: nach Rückgängig ist ein offenes Bingo sichtbar, Gewinnzähler null; Statistik und beide Zeiten sind ohne Herauszoomen lesbar. Ergebnisverlauf bleibt im scrollbaren Arbeitsplatz erreichbar.

![Live-Moderation nach Rückgängig](assets/bingo-live-moderation/moderation-1366.png)

Automatischer Rundentitel aus der Themenkonfiguration bei 1920×1080:

![Runde 3 mit konfiguriertem Namen Weihnachtsbingo](assets/bingo-live-moderation/theme-title.png)

Automatisches Outro nach dem letzten Rundenabschluss und Eventende:

![Outro des synthetischen Abnahmeabends](assets/bingo-live-moderation/outro.png)

Zusätzliche Nachweise: [Intro](assets/bingo-live-moderation/intro.png), [erste Rundentitelfolie](assets/bingo-live-moderation/round-title.png).

Der Abnahmedurchlauf ist abgeschlossen und bleibt als Historie lesbar. Über den oben verlinkten Einstieg kann ein neuer synthetischer Durchlauf bewusst gestartet werden; Öffnen allein erzeugt keinen Lauf.

## Grenzen

- Offene Bingo-Zahlen beziehen sich auf generierte Karten in aktiven eingefrorenen Decks, nicht auf individuell belegte Ausgabe/Verteilung.
- Konfigurierte deaktivierte Intro-/Outro-Folien werden nicht eigenmächtig aktiviert. Browser-Audiofreigabe bleibt browserabhängig.
- Neue Journalbefehle können nicht mit einem alten Anwendungscode gelesen werden; kein ungeprüftes Downgrade oder Umschreiben von Spielständen.
- Technische lokale und gehostete Tests ersetzen keine fachliche Nutzerfreigabe. Reale Drucker-/Projektorhardware und Provider-Kaltstarts sind nicht Bestandteil dieser Prüfung.
- Keine echten Quizdaten oder Bewertungen geändert. Lokale Testdaten und künftige Preview-Fixtures sind synthetisch.
