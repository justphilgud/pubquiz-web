# Binglöckchen – Vorbereitung 08.12.2026

Erweiterung der Bestandsverträge `bingo-central-content.md`, `bingo-matching.md`
und `bingo-event-operation.md`. Implementiert und isoliert technisch geprüft.
Fachliche Abnahme und Production-Freigabe stehen aus; Nachweise im
[Abnahmebericht](../reviews/bingloeckchen-preparation.md).

## Abendzuordnung (AP3)

Content-Übersicht und Detaileditor verwenden dieselbe Mehrfachauswahl mit
Checkboxen. Eine reine Abendzuordnung ist noch keine Runde: sie erscheint unter
dem Outro in „Nicht im Ablauf“. Neue Zuordnungen erzeugen keine Matching-Kopien
oder Karten. Die zentrale Definition bleibt die redaktionelle Quelle.

`setContentEvening` prüft aktuelle Content-/Abendrechte, Archiv, Template-Revision
und vollständige Membership-Revision in einer Transaktion. Seriensperre und
NOWAIT-Spielsperre verhindern stille Überschreibung/Lock-Inversion. Abwahl
gedruckter oder historischer Platzierungen wird atomar abgewiesen. Fehler bleiben
sichtbar, Erfolg erst nach bestätigter Action. Andere Zuordnungen bleiben erhalten.

`placeContent` platziert nur ausdrücklich vorgemerkten Content, verschiebt ihn
atomar oder nimmt eine unbenutzte Runde zurück. Reihenfolge wird mit kollisionsfreier
zweiphasiger Nummerierung persistiert. Finale Wildcard-Runde bleibt zuletzt.
Laufende/pausierte Abläufe, Karten, Ausgabeverlauf und historische/geplante Runden
schützen Rücknahme/Entfernung. Zentrale Definition bleibt erhalten. DnD und eine
barrierearme Positionsauswahl verwenden dieselbe serverseitige Operation.
Echte PostgreSQL-Mitgliedschaft/Placement-Tests und gehostete Browserabnahme
des Bingo-Test-Falls sind grün.
Matching-internes Drag-and-drop bleibt unverändert.

Auch der direkte Einstieg `/bingo/[gameId]/vorbereitung` lädt nach der bestehenden
Vorbereitungs-Berechtigungsprüfung den vorhandenen Rahmenzustand und übergibt ihn
an dieselbe `PreparationPanel`-Komponente wie der Haupteditor. Intro/Outro bleiben
fixiert; „Nicht im Ablauf“ folgt dem tatsächlichen Outro. Die gehostete Prüfung
kontrolliert diese DOM-Reihenfolge vor dem echten Ziehen mit dem Mauszeiger.

Runden und vorgemerkter Content haben getrennte Sortierkontexte innerhalb eines
gemeinsamen DnD-Kontexts. So verschieben vorgemerkte Zeilen keine Zielrunde bereits
während des Ziehens. Bei Mausbedienung zählt der Bereich unter dem Zeiger statt
der gegebenenfalls versetzten Mitte einer umbrochenen Quellzeile. Ein Drop außerhalb
expliziter Bereiche ändert nichts. Tastaturbedienung behält die Sortiergeometrie;
die Positionsauswahl bleibt eine gleichwertige Alternative. Die Browserregression
`ContentFlow.browser.test.ts` prüft verschiedene Zielpositionen, Rücknahme unter
Outro, Außenbereich und echte Tastatureingaben mit einem umbrochenen Griff.

## Datenvorbereitung (AP2/AP6)

Lesende Basis `055e8605`: Film und Musik besitzt 45 Medien-/30 Vorlesequellen;
Weihnachten noch keine Medien. Arbeitsnummern gegen Kugelnummern und Karten
abgleichen, nie gleichsetzen. Je 75 aktive Kugeln, Positionen 76–90 erhalten.
Referenzdatei `(1).xlsx` bislang nicht gefunden; ältere Datei nicht still als neue
Quelle ausgeben. Verbindliche AP6-Tabelle: 17 vorwärts, 033 rückwärts. Gedruckte
Begriffe, Karten und Originalfragen erhalten. Keine fiktiven Medienreferenzen.

Bewusste Erweiterung des bisherigen Musikvertrags: Die 18 Weihnachtskarten
behalten Songtitel, auch wenn sie jetzt mit normalen Vorwärts-/Rückwärtsaufnahmen
gespielt werden. Deshalb ist bei diesen Varianten ein ausdrücklich gewählter
Antworttyp SONG zusätzlich zu ARTIST zulässig. Keine globale Umstellung:
Bestandsrunden ohne explizite Auswahl behalten Künstler/Band als Standard.
Quellantwort und gedruckter Begriff müssen weiterhin geprüft übereinstimmen.

Produktive Änderungen erst nach fachlicher Freigabe und verifiziertem Backup.
Fehlende Weihnachtsdateien sind erwartete Zulieferung; bis zum tatsächlichen
Upload/Wiedergabetest keine vollständige Veranstaltungsbereitschaft behaupten.

## Aktionsicons (AP1)

`EventContentActionButton` übernimmt vorhandene Quizgrößen/-farben für Edit und
Copy in beiden Content-Ansichten und im Quiz-Kopierdialog. Bestehende Handler und
Berechtigungen bleiben. Vergleichsscreenshots und tatsächliche UI-Kopien sind
im erfolgreichen gehosteten Abnahmebericht belegt.

## Manuelle Anerkennung (AP4)

Ein aktueller `decideCheck`-Befehl darf ausdrücklich `manualStage` (BINGO, DOUBLE,
TRIPLE) mit Aktion CONFIRM und nicht leerer Begründung enthalten. Er gilt nur für
eine konkrete gespeicherte Prüfung der offenen Runde. Aktuelle Rechte, Karten- und
Rundenbindung, CAS und Request-Idempotenz des vorhandenen Dienstes bleiben Pflicht.
Der unveränderliche automatische Originalbefund bleibt erhalten. Die Entscheidung
speichert zusätzlich `method: MANUAL`; die UI zeigt sie getrennt samt Begründung.
Dies erweitert bewusst die bisher ausschließlich geometrische Bestätigung.

Die manuelle Anerkennung verwendet den regulären Stufen-Los-/Gewinnerablauf und
dieselben Eindeutigkeitsregeln. Ohne geometrische Linie wird `line: null` statt
einer erfundenen Gewinnlinie gespeichert. Erneute Anerkennung desselben wirksamen
Rufs wird abgewiesen; Rücknahme erhält alte Nachweise und macht das Los ungültig.
Korrekturen können weiterhin Nachprüfung auslösen. Keine Zahlen, Karten, Texte
oder globalen Zuordnungen ändern. Historische call/identify/decide-Befehle bleiben
für neue Schreibvorgänge gesperrt; ihre unveränderte Wiedergabe bleibt kompatibel.

Neue Journalbefehle versteht ältere Software nicht vollständig. Ein Software-
Rollback nach erster Nutzung erfordert deshalb einen separat geprüften Adapter;
kein Löschen neuer Historie und kein improvisiertes Rücksetzen.

Tests `manualCheck.test.ts`: negativer Originalbefund, Begründung/Stufe,
Gewinner-/Losnutzung ohne Fake-Linie, Doppelbestätigung und Rücknahme. Die
gehostete Moderator-/Publikumsprüfung ist grün. Die PostgreSQL-Prüfung mit Rollen,
konkurrierender CAS, Request-Retry, Journalreload und Rücknahme ist grün.

## Vorlesequelle (AP5)

`templateData.speechSource` ist optional ORIGINAL/TRANSLATION. Ohne Feld gilt
weiterhin Übersetzung. `selectedSpeech` liefert exakt den ausgewählten Text und
dessen Sprache, ohne Fallback, Kürzen, Übersetzen oder Doppelfüllung. Nur gewählter
Text ist Pflicht; rein deutsche Original-Filmbeschreibungen sind zulässig.
Editorvorschau, Lesedauer, Quiz-TTS und neue Bingo-Quellen verwenden denselben
Selektor. Alte eingefrorene Bingo-Snapshots bleiben unverändert. Vorhandene
Übersetzungs-Audiodateien werden nicht als Originalaufnahme fehlverwendet:
Originalquelle nutzt Browser-TTS. Generatorprovider sind weiterhin inaktiv.

Freigabe meldet fehlenden ausgewählten Text vor generischen Layoutfehlern.
Vorlesefragen werden nicht auf irrelevante Pixelstufen-Grenzen geprüft, echte
Pixel-Fragen behalten deren strenge Prüfung. Auswahl wird im bestehenden JSON
persistiert; keine Text-/Datenmigration. Änderungen der Vorlesequelle erzeugen
eine neue Quellrevision, vorhandene ausgegebene Medienfassungen bleiben erhalten.
Gerenderte/Browser-/Ergebnislistenprüfung und gehostete Abnahme sind grün.
Hörbare Aussprache und tatsächlich verfügbare Stimmen am Veranstaltungsgerät prüfen.

## Regressionen

`eveningMembership.test.ts`: reihenfolgeunabhängiger CAS-Fingerabdruck erkennt
geänderte Platzierung/Revision und entfernte Links. Ersetzt keine PG-/Browserprüfung.
Alle sechs AP brauchen isolierte Preview mit Soll/Ist, Screenshots und vollständiger
150-Zeilen-Zuordnungsliste. Alle 840 Karten geordnet vor/nach vergleichen. Keine
produktiven Schreibtests, Bewertungsänderungen oder externe Website-Veröffentlichung.

## Redaktionell vorgemerkte Frage ohne Medium

Optionales `MatchingEntry.plannedQuestion={questionId,revision}` ist ausschließlich
bei MEDIA/source:null, unabhängiger Beschriftung und deaktiviertem Zahlmodus erlaubt.
Es ist keine abspielbare Quelle und enthält keine Medien-/Asset-ID. Speichern
prüft beide Transaktionen frisch auf redaktionelles Fragenrecht, Gültigkeit,
Archiv, Zielserien-Kompatibilität, Quellrevision und ausgewählte Antwort.
Zielserienübernahme prüft vorgemerkte Fragen separat; gespeicherte Vormerkungen
gewähren keine Freigabe. Quellensuche bietet diesen Modus ausdrücklich zusätzlich
zur unverändert strengen Suche freigegebener Medien an.

Die Vollständigkeitsanzeige zählt Vormerkungen als offen. `frozenMatching` blockiert
sie im aktiven Bereich auch außerhalb Sonderbingo. Nach Upload/Freigabe muss der
Nutzer die echte frische Medien-/Vorlesefassung ausdrücklich übernehmen; erst dann
entfällt die Vormerkung. Keine automatische Quellumschaltung oder globale Änderung.
Alte gespeicherte Sets bleiben unverändert. Ältere Software versteht neue
Vormerkungen nicht; vor einem Rückweg muss die Kompatibilität separat geprüft werden.

`planChristmasQuestions` trennt Arbeitsnummer und Kugelnummer. Die 18 neuen
Musikvarianten benötigen unabhängige Fragen, erhalten vollständige Lösungen und
bestehende kurze Druckbegriffe. Keine fremden/alten Fragen überschreiben. Isolierte
Fixture erstellt unabhängige Entwürfe und weist fehlende Uploads offen aus.

## Bestandsnachweis und Konsolidierung

Erneut rein lesend bestätigt: 840 Karten, SHA256 über vollständige geordnete
Kartenzeilen `21f02c9f9d1a4cb2fd82dfaf3ab3e0ae5a1de436abeea639140f21911560d3ff`.
Film/Musik zentral Revision 2 enthält75TEXT; der vollständige Medienbestand bleibt
in der Veranstaltungsrunde. Es liegt genau ein reiner Abendverweis auf „Bingo-Test“
ohne round_id vor. Er wurde weder gelöscht noch ausgeführt. Die neue UI zeigt ihn
unter Outro. Dies erklärt den konkreten Sichtbarkeitsfehler ohne Datenverlustbehauptung.

Der Konsolidierungsadapter darf bereits bestehende reine Abendverweise nur nach
exaktem Membership-CAS-Abgleich erhalten. Platzierte zusätzliche Ziele bleiben
blockiert und benötigen einen eigenen Konfliktplan. Receipt/Rollback prüfen alle
beibehaltenen Verweise unverändert; deren Zeilen werden nicht umgeschrieben.
Produktive Ausführung bleibt bis fachlicher Freigabe und verifiziertem Backup gesperrt.

Bestehende Rückweggrenze: Beim neu angelegten Quellrundenverweis werden
`detached_at`, `revision` und `template_revision` im direkten Rollback nicht
zusätzlich verglichen. Abgenommen ist nur der unmittelbare Rückweg ohne solche
Zwischenänderungen. Nach Änderungen am Quellverweis ist ein eigener unabhängiger
Konfliktabgleich nötig; der Adapter ist keine öffentliche Server-Action.

AP6-Registry-Abgleich: Die17neuen normalen Musikfragen nutzen den tatsächlichen
Pflichtslot `question_audio` der Vorlage `musik`. Nur033verwendet
`music_reverse_audio` in `musik_rueckwaerts`; dort Original/Rückwärtsdatei und
Aufnahmerichtung vor Generierung prüfen. Kein optionaler Slot wird fälschlich als
Pflichtupload geplant. Registry-Regression prüft jeden geplanten Slot.
Alle150gedruckten Labels wurden einzeln gegen jede erhaltene Print-Snapshot-Fassung
lesend abgeglichen, ohne Konflikt. Das ist zusätzlich zum geordneten840Kartenhash.

Die Mehrfach-Abendauswahl bleibt auch bei vielen Abenden kompakt: maximal 20 rem hoch, intern vertikal scrollbar, weiterhin native Checkboxen mit sichtbarem bestätigtem Häkchenstatus. Keine zusätzliche Datenquelle oder geänderte Rechteprüfung.

Die Vorbereitung deaktiviert Griffe und Einordnung bis zur bestehenden Client-Bereitschaft. Server-Markup allein ist keine bedienbare Drag-and-drop-Oberfläche. Die gehostete Prüfung wartet auf aktivierte Steuerelemente und auf die clientseitig montierten DnD-Bedienhinweise; serverseitige CAS-/Rechte-/Schutzprüfungen bleiben unabhängig davon Pflicht.

Die isolierte Browserabnahme verwendet einen ausschließlich auf die freigegebene
Preview-Origin begrenzten HTTPS-Header-Proxy an 127.0.0.1. Der Browser behält die
wirkliche HTTPS-Origin, Cookies, CSP, Anwendungscode und normales Prefetching.
Nur ein kurzlebiger lokaler Zertifikat-SPKI-Pin wird im eigenen Testprofil vertraut;
keine globale Zertifikatsausnahme oder System-CA. Die ausgehende Verbindung zu
Vercel validiert TLS unverändert (rejectUnauthorized=true, exakter Servername).
Host, Origin, SNI und Methoden werden begrenzt; kein CONNECT oder offener Proxy.
Der genehmigte Bypass wird nur für diesen festen Zielhost per Header ergänzt und
niemals an Drittanbieter gesendet oder protokolliert. Bodies, komprimierte Streams,
Cookies und Redirects werden erhalten. Schlüsseldateien leben nur im temporären
Testprofil und werden kontrolliert entfernt.

CDP steuert weiterhin die UI und erfasst Runtime-Fehler, pausiert aber keine
Netzwerkanfragen mehr. Die zuvor uneindeutigen Invalid-InterceptionId-Meldungen
werden nicht ignoriert; die verursachenden Interception-Befehle entfallen. Echte
Upstreamfehler, 5xx und unerwartete Proxy-Ziele lassen die Abnahme scheitern.
Nur unabhängig beobachtetes vorzeitiges Schließen der Browserverbindung erklärt
den gezielten Abbruch ihres eigenen Upstreamrequests. Der bestehende strikte
PreviewInterceptions-Vertrag für andere Testwerkzeuge bleibt unverändert.
Regression: preview-header-proxy.test.ts (Native-Node-CLI, Zielgrenzen, Bodies,
Cookies, Redirects, komprimierte Bytes, echte Fehler und Browserabbruch).
