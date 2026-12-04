# Bingo-Live-Moderation: schneller Prüfplatz und automatischer Abendablauf

Stand: 30.11.2026. Ergänzt die bisherigen Bingo-Verträge. Neue Anforderungen ersetzen bewusst den manuellen Bestätigungsschritt und die freie Intro-/Outro-Auswahl in der Live-Moderation. AP1-Geometrie, AP3-Altjournale, Karten, Druckstände und Quizbewertung bleiben getrennt.

## Zuständigkeiten und Oberfläche

`EventModerationPanel` behält Polling, monotone Revisionen, Inflight-/Retry-Schutz, Dirty-Guard und bestehende Actions. Eine gemeinsame Zeile über der Zahleneingabe zeigt Position im gespeicherten Abendplan und Ist/Soll-Ziehungen. Live-Statistik und Uhren stehen rechts. Die Hauptaktionen zum Pausieren und Abschließen sowie zur Zusatzrunde stehen direkt am Arbeitsplatz. Im Desktoplayout bleiben Zahleneingabe, Veröffentlichung, Kartenprüfung und Hauptaktionen auf einem Bildschirm. Lange Ziehungs-, Prüf- und Detailverläufe scrollen innerhalb ihrer Bereiche. `RoundDecks` zeigt am Kartenprüfplatz ausschließlich die tatsächlich eingefrorenen Decks der ausgewählten Runde mit echten Kennungsbereichen und Anzahl. Die separate Kartenentscheidungs-, Fortschritts- und Verbunden-Box entfällt.

Der sichtbare Unterbrechungshinweis heißt „Statusabruf unterbrochen“: Das vorhandene Signal stammt aus fehlgeschlagenem Status-HTTP-Polling bzw. unbekanntem Speicherergebnis, nicht aus einer behaupteten Verbindung zum Projektor. Schreibsperren und letzter bestätigter Stand bleiben erhalten.

Zahl, B/I/N/G/O, Button, aktuelle Zahl und Meldung haben reservierte Geometrie. Eine Dublette wird erst bei Submit gemeldet; das Tippen von 43 darf nicht wegen bereits gezogener 4 abgewiesen werden. Enter veröffentlicht, gehaltene Wiederholungen bleiben abgefangen, Plus fokussiert nur. Leerung und lokale Validierung verändern weder Ziehungen noch Historienposition. Dynamische Begriffs-/Medienvorschauen stehen unter der Historie, damit auch ihr asynchrones Laden deren Position nicht verschiebt.

## Atomare Prüfung und Gewinne

Neue UI-Prüfungen senden `checkAndRecord`. Derselbe autorisierte, gesperrte und revisions-/kontextgesicherte Transaktionsschritt speichert den unveränderlichen Prüfnachweis und gegebenenfalls die höchste erreichte neue Gewinnstufe. Gültigkeit folgt unverändert den zwölf Linien mit Freifeld und Bingo/Doppel/Triple. Eine Karte kann später die nächste Stufe erreichen; dieselbe Stufe pro Runde/Karte zählt nicht erneut. Gleichzeitige unabhängige Prüfungen erhalten getrennte Prüf-IDs, aber nur eine Bestätigung. Identische technische Retries erzeugen keinen zweiten Nachweis.

Ungültige Prüfungen speichern nur den konkreten Nachweis, keinen Gewinn. Alle Wiederholungen bleiben im Verlauf; die jüngste Prüfung bestimmt das sichtbare Ergebnis. „Gewinn erfasst“ und „Rückgängig“ stehen direkt am Kartenresultat. Der neue strikte `undoCheck`-Befehl widerruft den referenzierten bestätigten Gewinn ohne Begründung und ohne weiteren Bestätigungsdialog. Widerruf und erneute Prüfung bleiben auditierbar. Bestehende Lose behalten Nummer und Linienidentität, verlieren beim Widerruf ihre Gültigkeit und können durch eine neue gültige Bestätigung wieder gedeckt werden.

Alte `check`-/`decideCheck`-Ereignisse werden unverändert geparst und wiedergegeben, nicht nachträglich automatisch bestätigt. `decideClaim` bleibt standardmäßig begründungspflichtig; ausschließlich die neuen V2-Automatik-/Widerrufsbefehle aktivieren die enge Option für eine echte leere Begründung. Keine erfundene Begründung, keine AP3-Lockerung.

Eine Zahlenkorrektur prüft historische Nachweisgrenzen wie bisher. Nötige Nachprüfungen werden nicht durch eine Wiederholungsprüfung still geheilt. Widerruf am alten Ergebnis und erneute aktuelle Prüfung klären den Fall ausdrücklich. Abschluss bleibt bei ungeklärten direkten Nachprüfungen gesperrt; zusätzliche Ziehungen bleiben möglich.

## Moderationsstatistik

`statistics.ts` ist reine Fachberechnung; keine wartenden Kartenidentitäten oder Zahlen gelangen an das Publikum. Grundlage sind alle generierten Karten der aktiven eingefrorenen Decks, auch möglicherweise unverteilt. Ein erfasster Ausgabe-Gesamtwert ist keine Liste identifizierter ausgegebener Karten.

- „Karten mit Bingo · noch nicht registriert“ zählt jede Karte einmal, wenn ihre aktuell höchste erreichte Gewinnstufe noch keine gültige direkte Bestätigung besitzt.
- „Karten eine Zahl vor Bingo“ behält die geometrische Berechnung einer zusätzlich möglichen vollständigen Linie bei.
- „Registrierte Bingos“ zählt aktuelle direkte Bestätigungen ohne nötige Nachprüfung. Ein späteres Doppel-/Triple-Bingo ist eine weitere Gewinnstufe, nicht eine zweite Erfassung desselben Bingo.
- Ziehung, Korrektur und Rückgängig berechnen aus dem bestätigten aktuellen Zustand neu. Die Chance bei der nächsten Ziehung ist jederzeit sichtbar. Nach bestätigter Speicherung eines neu registrierten Gewinns meldet die Moderation „Bingo registriert“. Prüfungen ohne neuen Gewinn erhalten eine eigene Rückmeldung.

## Journalisierter Präsentationsablauf

Der reguläre UI-Start aktiviert im bestehenden Startservice ausdrücklich `automaticPresentation`. In derselben Transaktion entstehen Durchlauf, eingefrorene erste Runde und erstes `beginIntro`-Journalereignis mit vollständigem Request-Hash. Historische interne Starter ohne diese Option behalten ihren bisherigen Startvertrag für Kompatibilität. Alle neuen Starts über die Anwendungs-Action wählen den automatischen Ablauf.

| Aktion | Publikum | Laufzustand |
| --- | --- | --- |
| Bingoabend starten | erste aktivierte Intro-Folie aus der vorhandenen Konfiguration | PAUSED, noch keine Spielzeit |
| Runde 1 anzeigen | Rundentitel | PAUSED |
| Runde starten (`beginRound`) | Spielfeld | RUNNING |
| Runde abschließen, weitere Runde geplant | Zwischenfolie mit abgeschlossener und nächster Runde | PAUSED |
| Nächste/vorherige Runde (`showRound`) | Titel der gewählten Runde, bei Themen zusätzlich konfigurierter Name | PAUSED |
| Runde starten nach Wechsel | dieselbe eingefrorene Runde; vorhandene Ziehungen bleiben | RUNNING |
| Letzte geplante Runde abschließen | erste aktivierte normale Outro-Folie | PAUSED |
| Event abschließen | Outro/Abschluss; keine weiteren Schreibaktionen | ENDED |

Die Zahl der Runden und Titelnamen kommen aus gespeichertem Plan und eingefrorener Rundenzuordnung. Historischer `navigateRound`-Replay wird nicht geändert; die neue UI verwendet dafür den eigenständigen Befehl `showRound`. Geschlossene Runden bleiben auch bei Rücknavigation schreibgeschützt. Scheitert der Wechsel, zeigt die Moderation den Grund. Bei einer folgenden Planrunde kann die blockierte Runde übersprungen werden. Der Server validiert und friert dabei nur die gewählte Zielrunde ein. Titelfolien sind eine reine Publikumsprojektion mit vorhandener kontrastgeprüfter Rundenfarbe, keine zweite Runtime oder neue Quizfolie. Freie Folienkonfiguration bleibt in der Vorbereitung; die manuelle Abschnitts-/Folienauswahl entfällt aus der Live-Moderation. Im aktiven Intro/Outro bleiben kompakte Vor-/Weiter-, Preisenthüllungs-, Musik- und Abschlussverlosungsaktionen über den bestehenden `CeremonyControls`-Vertrag erhalten; keine dieser Funktionen wird still entfernt. Ein ausdrücklicher Rundenstart verlässt das Intro. Automatik überspringt deaktivierte Konfigurationsfolien, aktiviert keine Medien entgegen Browserregeln und startet keine Ziehungen automatisch.

## Persistenz, Abhängigkeiten und Rückweg

Keine SQL-/Prisma-Migration und keine neue Abhängigkeit. Neue Befehle liegen im vorhandenen append-only Ereignisjournal, Presentation-State wird daraus rekonstruiert; vorhandene Ceremony-Daten nutzen denselben bestehenden Transaktionskontext. Autorisierung, Produkt-/Archivprüfung, CAS, Anfrage-Hashes und Wildcard-Kompatibilitätsprüfung bleiben serverseitig.

Alte Anwendungsversionen verstehen die neuen Journalbefehle nicht. Ein Rückweg darf deshalb neue Durchläufe nicht mit einem alten Parser öffnen oder ihre Journale umschreiben. Bei einem späteren Releaseproblem anhalten und regulär vorwärts korrigieren; kein automatisches Downgrade oder Löschen von Spielständen.

## Ausführbare Prüfungen

- `liveModeration.test.ts`: genaue A-005-Ziehungsfolge, Diagonale 12/24/Frei/55/64, ungültig/gültig/wiederholt, höhere Stufen, Widerruf, Korrektur, alte/neue Navigation und strikte Befehle.
- `bingo-live-moderation.acceptance.ts`: echte PostgreSQL-Transaktionen, erster Intro-Hash/Replay, Start-Retry, konkurrierende Kartenprüfungen, Rollen, Kontextkonflikt, Widerruf, Lose, Kartenintegrität, Rundentitel und letzter Abschluss.
- `bellControls.browser.test.ts`: responsive Kartenprüfung, historischer Verlauf, direkter Widerruf ohne Begründung, Fokus und Uhren.
- `bingo-evening.browser.test.ts`: gemessene stabile Eingabe bei O 71, 4→43 und Submit-Dublette, Laptop-/Mobilgeometrie, aktive Decks, Navigation und bestehende Präsentations-/Vorbereitungsregressionen.
- `bingo-live-moderation.http.browser.mjs`: isolierte gehostete Anwendung mit realem Login/Runtime-SHA, sechs synthetischen Runden, Kartenprüfung/Widerruf und Publikum vom Intro bis Outro.

Gehostete Prüfergebnisse und noch offene Grenzen im zugehörigen Abnahmebericht; technische Tests sind keine menschliche fachliche Freigabe.

## Expliziter Abendreset und Mediensteuerung vom 04.12.2026

Der gesondert beauftragte Reset ist ein eigener V2-Journalbefehl mit Sicherheitsabfrage, CAS und Request-Identität, auch nach Abschluss. Original-/Rückwärts-Musik erhält Richtung und Stopp; Pixelbilder erhalten freie Stufenwahl und Original ohne Lösungstext. Diese Präsentationsbefehle verändern keine Ziehungs-/Rufgrenze. Regeln, Fensterbestätigung, Startstufen und Abnahme: [Bingo-Veranstaltungsbetrieb](bingo-event-operations.md).

Die anschließende Preview-Korrektur präzisiert: Pixelbilder werden nicht mehr nach
`imageSeconds` ausgeblendet. Am letzten Rundenabschluss ist die kompakte
Foliennavigation ausdrücklich an Outro gebunden. Noch offene frühere Runden
erzeugen eine verständliche Meldung; der sichtbare endgültige Abschluss nutzt
weiterhin denselben bestätigungspflichtigen `end`-Befehl. Keine Intro-Navigation
als vermeintliches Outro und keine automatische Umgehung offener Runden.
Alle Bingo-Publikumsfolien erhalten einen gemeinsamen Phil-Gud-Schrift-Scope;
Moderation, Verwaltung und Quiz bleiben davon getrennt.
