# Bingo-Matching: Zuordnung, Druck und Präsentation

Erweiterung 03.12.2026: Neue Vorlesequellen übernehmen gemäß
ausdrücklicher Auswahl Original oder Übersetzung; Altbestand ohne Auswahl bleibt
bei Übersetzung. Nur gewählter Text ist Pflicht. Gespeicherte Bingo-Sprechfassungen
werden nicht rückwirkend verändert. [Vorlesequelle und Grenzen](bingloeckchen-preparation.md).

Nachtrag 02.12.2026: Die gehostete Preview wies beim gemeinsamen Speichern von
30 verschiedenen Vorlesequellen ein Transaktionszeitlimit nach. Die Validierung
lädt deshalb Quellen, Berechtigungsmetadaten und gespeicherte Assets gebündelt je
Transaktion (`matching/validation.server.ts`, `authorizedSources`). Einzel- und
Sammelabruf verwenden dieselbe Quellenpolicy. Jede Zeile behält ihre vollständige
Identitäts-, Revisions-, Varianten-, Antwort- und Textprüfung. Vorprüfung und
gesperrte Schreibtransaktion laden unabhängig frisch; kein Berechtigungscache über
Transaktionsgrenzen. Rechtmäßig eingefrorene Quellen bleiben nur im selben Spiel
wiederverwendbar. Kartenvergleich, CAS, Sperren, Medienbudgets und die vorhandenen
Zeitlimits bleiben erhalten. Regressionen prüfen die begrenzten Abfragen und 30
verschiedene Quellen im echten PostgreSQL, einschließlich Ablehnung manipulierter
Texte, fremder Assets und veralteter Revisionen.

## Vorlesetext als eigener Inhalt (01.12.2026)

`SPEECH` erweitert V2 additiv neben `TEXT` und `MEDIA`. Der Quellenwähler bietet
bei vorhandenen `TRANSLATION_READ_ALOUD`-Fragen „Vorlesen übernehmen“ an. Er
übernimmt den ausdrücklich gewählten Original-/Übersetzungstext samt Sprache, Stimme und Tempo
(ohne Auswahl weiterhin Übersetzung).
Kein Fragentitel, Lösungstext, ungewählter Text oder neu erzeugter Beschreibungstext.
Leerraum und Zeilenumbrüche bleiben exakt erhalten. Die Quelle muss weiterhin
freigegeben, gültig und nach Quiz- sowie Bingo-Rechten sichtbar sein. Entwürfe
werden nicht automatisch freigegeben. Ein eigener Suchfilter „Vorlesen“ lädt keine
Medienbytes. Der Editor hält gedruckte Kartenbegriffe unverändert fest.

Der strikte Vertrag speichert Frage-ID, Quellrevision und den kleinen Text- und
Einstellungssnapshot in der vorhandenen unveränderlichen Setfassung. Neue Quellen
werden vor und innerhalb der Schreibtransaktion frisch autorisiert und vollständig
verglichen; manipulierte Texte/Settings und veraltete Quellen scheitern. Bereits
rechtmäßig gespeicherte identische Vorlesefassungen desselben Spiels bleiben nach
Archivierung der Originalfrage wiederverwendbar. Kein synthetischer Medien-ID-Wert,
keine Audiodatei und kein Upload. Keine Schemaänderung und keine Datenmigration.

Sonderbingo akzeptiert diesen Typ zusätzlich zu Audio/Bild; Vorlesen sucht Song-
oder Filmtitel. `specialAudience` liefert nur den aktuellen Sprechtext mit Settings
und einem neutralen Antworttyp-Hinweis, keine Kartenlösung oder Quellidentität.
Der Text steht nicht sichtbar im Publikum oder in der regulären Sondermoderation.
Er ist technisch im autorisierten Publikumspayload nötig und kein geheimer Inhalt
gegenüber dem Betreiber des Präsentationsgeräts. Die Moderation bietet weiterhin
das vorhandene Wiederholen; Ziehungen, Prüfungen und Punkte bleiben unabhängig.

`BingoSpeech` verwendet den bestehenden `SynchronizedSpeech`-Player. Bewusste lokale
Audioaktivierung, Startverzögerung, Journalbefehle und Kontextgrenzen bleiben erhalten.
Polling startet keine neue Äußerung; Pause/Fortsetzen erhält die lokale Äußerung,
Wiederholen beginnt neu. Ende kehrt zur neutralen Ansicht zurück. Neue Kugel,
Korrektur, Rundenwechsel, Verbindungsabbruch und Ende stoppen die alte Ausgabe.
Browser-TTS kann keine Audiosekunden seeken: Nach Reload/Verbindungsabbruch beginnt
eine noch laufende Äußerung beim Wiederverbinden am Textanfang; keine behauptete
samplegenaue Synchronisation zwischen Geräten. Ein ausdrücklich wiederholtes Rätsel
bleibt der sichere Wiederanlauf. Parallele Publikumsgeräte sprechen jeweils lokal.

Neue fehlende Einstellungen verwenden niederländische Auto-Stimme und 1,2×.
Vorhandene individuelle Werte (auch `default`, 1× und Zielsprache Deutsch) bleiben
erhalten. Kein stiller Ersatz einer fehlenden ausdrücklich gewählten Stimme; der
Player meldet den Fehler. Systemstimmen hängen vom Präsentationsgerät ab. Tests mit
deterministischem Speech-Adapter beweisen Steuerung, nicht hörbare Aussprache einer
installierten niederländischen Stimme; diese muss auf dem Veranstaltungsgerät geprüft
werden. Ohne Browser-TTS oder passende Stimme ist die betreffende Ausgabe blockiert.

Regressionsnachweise: `preparation/speech.test.ts`, `live/speech.browser.test.ts`,
die erweiterten echten PostgreSQL-Tests in `scripts/testing/bingo-matching.acceptance.ts`
sowie bestehende Matching-, Karten-, Sonderbingo-, Quellenwähler- und Medienregressionen.
Vor Produktionsnutzung muss die neue Software veröffentlicht sein. Alte Software
versteht neue `SPEECH`-Fassungen nicht; ein späterer Software-Rollback nach deren
Anlage benötigt einen separat geprüften Rückweg auf eine alte Zuordnungsfassung.
Keine automatische Umschreibung oder Rücksetzung echter Daten.

Ergänzung 30.11.2026: Neue Zahlen-Wildcards (`scope=NUMERIC`) haben eine
Ursprungsreferenz ausschließlich für ihren dauerhaften Code 00. Eine solche
unzugeordnete Serie ist keine gedruckte Themenkarte dieser Ursprungsrunde und
darf deren spätere Medienergänzung nicht sperren. Der Druckschutz berücksichtigt
weiterhin alle tatsächlich zugeordneten Serien sowie normale/Legacy-Ursprungsserien.
Kartenbegriffe, bestehende Druckfassungen, Rechte, CAS und laufende Rundensperren
bleiben unverändert geschützt. Der echte PostgreSQL-Test ergänzt nach dem Druck
ein gespeichertes Medium trotz zusätzlicher Zahlen-Wildcards und weist anschließend
eine Änderung der Kartenbeschriftung weiterhin ab.

Implementierungsbranch `codex/bingo-matching-table`, Basis Main
`338887775389567fd2703cf177f3927cf89a1086`. Kein Merge oder Production-Auftrag.
Der tatsächliche Prüf-/Previewstand wird im zugehörigen Abnahmebericht geführt;
die Beschreibung allein ist kein Nachweis einer erfolgreichen Browserabnahme.

## Wiederverwendung und Grenzen

`game_drafts` bleibt die Spielidentität, AP1 unverändert die 75er-Regel- und
Gewinnquelle. Bestehende Begriffssätze werden um Vertragsversion 2 erweitert:
90 sortierte eindeutige Nummern, getrennte Präsentation und Kartenbeschriftung,
gespeicherte inaktive Alternativen und ausdrückliche Textkopplung. Alte V1-Sets,
Karten, Kennungen, PDF- und Rundensnapshots werden nicht konvertiert. Keine neue
Template-/Medienverwaltung, Quizvorlage oder allgemeine Laufzeitengine.

- `matching.ts`: reiner Datenvertrag, Bereichs-/Dublettenprüfung, tatsächliche
  Antwortbedeutungen. Vorwärts/Rückwärts/Bitcrush und Interpret/Titel/Kombination
  sind unabhängig. Leere bzw. nicht akzeptierte Lösungen und falsche
  Auswahlantworten werden nicht zu Standards. Nur eine eindeutige Antwort wird
  vorausgewählt. Felder werden anhand ihrer Beschriftung erkannt, nie ihrer Position.
- `matching/MatchingEditor` und `SourcePicker`: Entwurf, Bereichsauswahl, Vorschau,
  explizites Speichern/Abbrechen, bestehender Dirty-Guard. Filtern entfernt keine
  Zeilen aus dem Entwurf. Gleichzeitiges Speichern verwendet die Vorbereitungs-CAS.
- `matching/source.server`: begrenzte serverseitige Quellensuche und Projektion
  tatsächlicher Medien-Slots, kanonischer/akzeptierter Antwortfelder und dynamischer
  Vorlagen. Browser-TTS ohne Datei liefert keine erfundene Audiodatei.
- `matching/repository.server`: aktuelle Bingo-Rechte/Produkt/Archiv, Quelle,
  eingefrorene Medien-/Antwortfassung, Spielsperre und atomare neue Setfassung.
- Bestehende Druckrenderer besitzen weiterhin Passung, Originalfonts/Logos,
  Duplex und Kurzkennung. Nur neue V2-Zuordnungen verzweigen pro Zelle zwischen
  vorhandener Zahlenschrift und Textschrift. Keine Kürzung oder kleinere Mindestschrift.
- `eventRepository`/`eventRun`: vorhandene Runde, Kartenbindung, CAS, Request-ID,
  Journal, Rufgrenzen und Zahlenkorrektur. Kleine Matching-Referenz und Medienbefehle
  ergänzen diese Verträge, ohne Quizlaufzeit oder AP1-Regeln zu ändern.
- `MatchingPresentation`: verwendet den vorhandenen exportierten
  `SynchronizedMedia` unverändert. Bingo liefert eigenen persistierten Kontext und
  Befehle. Aktivierung im Publikumsfenster bleibt ausdrücklich; kein Autoplay-Attribut.

## Geltungsbereich, Veröffentlichung und Modus

Jeder Satz ist wie bisher spielgebunden und als benannte Fassung für andere
Runden desselben Spiels wiederverwendbar. Speichern erzeugt eine neue unveränderliche
Fassung; keine Aktualisierung alter Fassung. 1–90 ist ein Verwaltungsbereich.
Karten, Ziehung, Spaltenverteilung, Freifeld und Gewinne bleiben ausschließlich 1–75.
76–90 sind sichtbar als außerhalb des Modus gekennzeichnet. Bereich 15–26 bedeutet
keine Einschränkung des Ziehungspools. Gleiche effektive Kartenbeschriftungen im
aktiven 75er-Bereich werden einschließlich Zahlen/Text-Kollisionen abgewiesen.

„Zahl beibehalten“ verwendet die Zahl auf beiden Flächen und behält gespeicherte
Alternativen. „Gleicher Text“ gilt ausschließlich für Text. Medien haben eine
unabhängige Kartenantwort; ein Variantenwechsel setzt diese nicht zurück.
Ein Quellwechsel verlangt eine neue gültige Auswahl, wenn der alte Schlüssel nicht
mehr zur Fassung passt. Der endgültige Drucktext wird pro Zeile angezeigt.

DIRECT/APPROVAL/HIDDEN behalten ihren bisherigen Veröffentlichungsvertrag für
Text. Bei Medien wird die ausgewählte Aufnahme/das Bild nach bewusster
Zahlenveröffentlichung präsentiert; die Kartenlösung wird nicht als Dateiname,
Fragentitel oder Medienlabel eingeblendet. HIDDEN bietet die ausdrückliche
Auflösung. Bei gemischten Karten mit mindestens einer gedruckten Zahl bleiben Board und Historie nummernbasiert. Wenn alle 75 Kartenfelder Begriffe statt Kugelnummern tragen (`keepNumber: false`), zeigt die reguläre Matching-Präsentation stattdessen nur Fortschritt, Spalte, Fragehinweis und den aktuellen Medien-/Textinhalt (einschließlich bewusst ausgelöster Auflösung). Die eingefrorene Zuordnung bestimmt den Modus bereits vor Ziehung 1; Verwaltungsalternativen 76–90 sind unerheblich. Im Publikumszustand werden keine Kugelnummern oder Zahlenhistorie ausgegeben, nur Anzahl und opake aktuelle Ziehungs-ID zur Zuordnung der bestehenden manuellen Medienbefehle. Moderationssteuerung, automatische Sonderbingo-Cues, eingefrorene Karten, Medien und numerische Gewinnprüfung bleiben unverändert. Browser- und PostgreSQL-Abnahme prüfen Audio, Bild, Video, leeren Zustand und Wechsel zurück zum Zahlenboard.

## Quellrechte und Erhalt

Neue Auswahl benötigt gleichzeitig aktuellen Bingo-Verwaltungszugriff und die
bestehenden Quiz-Quellenrechte. Wiederverwendet werden `getActorPermissions`,
`canViewScopedQuestion`, `isQuestionEligibleForQuiz` und der echte Spielkontext.
Nur freigegebene, nicht archivierte, nicht abgelaufene globale Quellen oder Quellen
derselben Eventreihe sind geeignet. Eine Menüanzeige erteilt keine Rechte.
Admin umgeht das Bingo-Produktgate nicht. Editor/alleinige Reihenverwaltung
erhalten keine neue Bingo- oder Karaoke-Funktion. Jeder Assetabruf prüft aktuelle
Spielrechte und Produkt, auch mit bekannter UUID; kein öffentlicher Assetzugriff.

Bewusste technische Entscheidung: Eine rechtmäßig eingefrorene Quelle ist wie ein
bestehender Druck-/Liveasset-Snapshot ein Bestandteil des berechtigten Bingo-Spiels.
Spätere Quelländerung, Archivierung oder Löschung ändert diese ausgegebene Fassung
nicht. Die vorhandenen Löschsperren im Quiz bleiben unverändert. Quellenrechte werden
bei neuer Übernahme erneut geprüft; archivierte/fremde Quellen sind keine neuen
Auswahlquellen. Bereits verwendete eingefrorene Kopien bleiben nach Spielrechten
lesbar. Entzug dieser Spielrechte sperrt Editor, Status, Schreiben und Assetabrufe.
Das ist keine Freigabe der veränderlichen Originalfrage über eine Bingo-Referenz.

Medienbytes, MIME, Variante, Quellidentität/-revision, SHA-256 und die tatsächlichen
Antwortoptionen liegen einmalig im eigenen unveränderlichen Assetdatensatz.
Die Setfassung referenziert dessen UUID, niemals signierte URLs. Auswahl anderer
Antworten aus dieser eingefrorenen Fassung bleibt auch nach Quelländerung möglich.
Neue Quelldaten überschreiben keine alten Antwortoptionen. Eigener Text bleibt möglich.

Es gelten die vorhandenen Formatbudgets: Bild 10 MB, Audio 25 MB, Video 100 MB;
zusätzlich 200 MB neu aufzunehmende Medien pro Speichervorgang. Aufnahme nur von
autorisierten bestehenden lokalen Medien bzw. dem authentifizierten vorhandenen
Blob-Store, begrenzte Leseoperation ohne Redirect oder beliebige Remotehosts.
Bestehendes Sharp/FFmpeg entfernt Antwort-Metadaten; Audio/Video nutzt Stream-Copy,
keine Generierung/Umkehrung oder neue kostenpflichtige Verarbeitung. Originalfrage
und Originaldatei bleiben unverändert. Die aufbewahrte Datei kann durch das Entfernen
von Metadaten andere Bytes haben; ihr eigener Hash ist maßgeblich.

## Karten und Livebindung

Kartenproduktion übernimmt den vollständigen geprüften Satz in den vorhandenen
Drucksnapshot. Bei Start muss jede zugeordnete Serie denselben Satz besitzen;
PostgreSQL vergleicht das vor dem Start, ohne Druckassets an die Anwendung zu senden.
Die Runde speichert nur ID, Hash und Veröffentlichungsart der unveränderlichen
Setfassung. Bereits verwendete Runden können nicht umgestellt werden. Kein
automatischer Ersatz gedruckter Karten und kein Reset.

Die bestehende geometrische Druckprüfung bleibt maßgeblich. Auch eine Auswahl
unter 40 Zeichen kann bei mindestens 10 pt zu breit/hoch sein. Konkret wurde die
lange Beispielkombination „Bob Dylan – Blowin’ in the Wind“ im vorhandenen kleinen
Kartenfeld abgewiesen. Die sechs fachlichen Kombinationen bleiben auswählbar;
überlange Kartenbeschriftungen benötigen eine passende vorhandene Schrift/Format
oder bewusst gewählten kürzeren eigenen Text. Keine stillschweigende Kürzung,
kleinere Schrift oder neue Kartengeometrie. Fehlgeschlagene Produktion speichert
keine Teilkarten. Ein eigener Test erhält diese Grenze ausdrücklich.

Medienbefehle PLAY/PAUSE/REPLAY sind revisionsgebundene, idempotente vorhandene
Journalereignisse und an die aktuelle Ziehungs-ID gebunden. Sie verändern weder
Rufgrenze noch Gewinnregel. Runden-/Zahlenwechsel, Korrektur und Abschluss stoppen
den alten Medienkontext. Wiedergabe hängt an Befehlsidentität, nicht an Pollantworten.
Mehrere Moderationsfenster müssen denselben CAS-Vertrag erfüllen. Medienfehler
werden sichtbar, während numerische Verwaltung und Gewinnprüfung unabhängig bleiben.

## Leistung, additive Migration und Betrieb

`20261107150000_bingo_matching` ergänzt nur eine Assettabelle, einen nullable
Hash an Sets, die zwei Versions-CHECK-Erweiterungen und zwei exakt geprüfte
Immutable-Trigger auf Basis der bestehenden Funktion. Kein Backfill, neue Funktion,
Rechteänderung, Änderung alter Migrationsdateien oder bestehender Daten.

Unveränderte Statusabfragen verwenden weiterhin den frisch autorisierten ETag-Weg
ohne Karten/Journal/Snapshots. Ein voller Zustandswechsel lädt nur die aktuelle
Matching-Zeile per JSON-Projektion in PostgreSQL. Vollständige Matching-Konfiguration,
Quellfragen, Antwortoptionen und Medienbytes gehören nicht in Pollantworten.
Die Moderationsvorbereitung lädt dort keine V2-Sets. Bibliothek und Quellensuche
werden separat bewusst aufgerufen. Medien laden nur für Vorschau/aktuelle Zahl;
keine unbegrenzte Vorabladung. Bestehende serielle Polling-Queue und Cleanup bleiben.

Die dynamische Backupinventur und der schemaweite Dump erfassen neue Spalten und
alle Binärdaten. Exakte Migrations-/Triggerreferenz in
`schema-reference/bingo-matching-routines.json`; unbekannte/fehlende/veränderte oder
deaktivierte Objekte bleiben Fehler. Für genau die neue bytea-Spalte berechnet
PostgreSQL SHA-256, Länge und Signatur aus den tatsächlichen Bytes. Diese kompakte
Inventur vermeidet eine hundert-MB-Hexzeile am libpq-Ausgabelimit. Der Dump enthält
weiterhin sämtliche Bytes; nach isoliertem Restore werden die tatsächlichen
restaurierten Bytes erneut gehasht und vollständig verglichen. Ein gespeicherter
deklarierter Hash allein ist kein Integritätsnachweis. Bestehende Tabellen und
deren Prüfungen bleiben unverändert. Kein manueller Production-Backup/Restore.

## Verifikation

### Matching-Editor: Bedienung und Vorlagenfilter

Die Matching-Seite gruppiert Einstellungen, Bereichsauswahl und Zuordnungszeilen.
Die vorhandene Medien-Lupe steht bündig neben der Präsentationsauswahl. Auf kleinen
Bildschirmen stehen Präsentation und Kartenantwort innerhalb jeder Kugel untereinander.
Eine am unteren Rand sichtbare Leiste zeigt Speicherstatus, Konflikt-/Fehlermeldungen
und Speichern/Abbrechen. Die Bereichsauswahl filtert ausschließlich die Ansicht;
der gespeicherte Satz enthält weiterhin alle 90 Einträge und die 75er-Regel bleibt.

Der Filter „Fragevorlage“ ist eine durchsuchbare Einzelauswahl. Er verwendet stabile
Vorlagencodes und bevorzugt `source_vorlage` gegenüber der technischen Basisvorlage.
Angeboten werden nur Vorlagen mindestens einer freigegebenen, gültigen, nicht
archivierten und für Spielreihe sowie aktuellen Quiz-Zugriff sichtbaren Quelle.
Fehlende Preview-Daten können daher Optionen reduzieren; sie erklären aber nicht das
frühere Freitextfeld. Medienverfügbarkeit wird weiterhin bei der Quellenauswahl geprüft.

Das Öffnen des Dialogs lädt einmalig Vorlagen- und Berechtigungsmetadaten in Seiten
von 200 Datensätzen; Frageninhalte, Antworten und Medien werden dafür nicht geladen.
Es gibt keine zusätzliche Pollingabhängigkeit. Die neue Serveraktion prüft Sitzung,
Bingo-Spielzugriff und Quiz-Quellenrechte erneut. Die Freitext-Filteroption bleibt für
bestehende Aufrufer kompatibel; die Oberfläche nutzt den exakten Codefilter.

CSS bleibt lokal im Matching-Modul. Keine Änderung gemeinsamer UI-Komponenten,
Quizansichten, Druckvorlagen, Laufzeit-, Speicher- oder Snapshot-Verträge.
Lokale Nachweise und Prüfgrenzen: [Matching-UX](../reviews/bingo-matching-ux/README.md).

Verbindlich: `test:bingo-preparation`, `test:bingo`, Typecheck, geänderte-Dateien-ESLint,
vollständige erforderliche CI und Build. Die echte PostgreSQL-Abnahme erweitert
`bingo-preparation.integration.test.ts`: leere/befüllte additive Migration, alte
Karten/Druckstände/Läufe unverändert, sechs Auswahlkombinationen, Quelllebenszyklus,
CAS, Rechte/Produkt und ID-Manipulation, numerischer Ablauf, Pollingprojektionen und
vollständiger isolierter Snapshot-/Restorevergleich. Menschliche und automatische
Browsernachweise, konkrete Viewports, PDFs und DB-/HTTP-Messwerte getrennt im Bericht.
Historische Bootstrap- und Backup-Betriebspunkte werden dadurch nicht als behoben
markiert. Echtes 90er-Bingo, kleinerer Ziehungspool, OCR und neue TTS gehören nicht dazu.

Abnahme, konkrete Nachweise, Transfermessungen und Grenzen: [bingo-matching-acceptance.md](./bingo-matching-acceptance.md). Die Kartenbeschriftung bei Textkopplung wird abgeleitet und auch im gesperrten Eingabefeld entsprechend angezeigt; die manuelle Alternative bleibt erhalten. Fehlende gespeicherte Medien werden nicht als Browser-TTS ausgegeben. Der Audio-Countdown besitzt einen eigenen Inline-Size-Container und keine scrollbare Innenfläche.

### Quellensuche: Filterung vor Pagination (PR #160)

Die Matching-eigene SQL-Projektion wendet Freigabe, Archivierung, Gültigkeit,
Spielreihe, aktuelle effektive Quiz-Leserechte, Fragetext, ursprüngliche Vorlage
(`source_vorlage` vor technischer Basis) und Medientyp **vor** `skip/take` an.
Das verhindert leere Seiten trotz passender Quellen hinter den ersten 20 Fragen.
Die abschließende Objektpolicy bleibt zusätzlich erhalten. Bingo-Zugriff allein
berechtigt weiterhin nicht zu Quizquellen oder deren Vorlagenmetadaten.

`sourceQuery.ts` bildet die vorhandene Policy ausschließlich für freigegebene
Quellen ab und verwendet die vorhandenen Medienslotdefinitionen sowie die
bestehende Typnamenspriorität Bild → Audio → Video. Antwortbilder zählen nur in
passenden Antwortslots, bei einfachen Antworten nur für richtige Antworten.
Die Suche liefert höchstens 20 Kennungen/Titel/Vorlagennamen und ein `more`-Flag;
keine Antworten, Medienpfade, Bytes oder vollständigen Quelldetails. Erst die
bewusste Auswahl lädt über den vorhandenen autorisierten Detailweg tatsächliche
Varianten und Kartenantworten. Eine vorhandene Quelle bzw. Vorlage garantiert
keine verfügbare Datei. Browser-Sprachausgabe bleibt ausdrücklich keine Audiodatei.

Die Vorlagenliste lädt beim Öffnen oder ausdrücklichem Wiederholen ausschließlich
Berechtigungs-/Vorlagenmetadaten in 200er-Seiten. Identische Namen verschmelzen
keine unterschiedlichen Codes. Kein neuer Pollingpfad, Schema- oder Laufzeitvertrag.
Automatische Nachweise: `sourceQuery.test.ts`, `sourceOptions.test.ts` und die echte
PostgreSQL-Abnahme mit 210 Bild- und 50 Audioquellen (20/20/10), Vorlagen jenseits
200, Produkt-/Quellenentzug und Kontrolle der tatsächlichen SQL-Projektion.

### Dialog, Entwurf und lokale Bedienung (PR #160)

`SourcePicker` verwendet die bestehende durchsuchbare Vorlagenauswahl und den
vorhandenen Modal-/Medienplayer-Vertrag. Matching-eigene Request-Lanes lassen pro
Leseweg nur eine Anfrage gleichzeitig laufen, ersetzen wartende überholte Suchen
und ignorieren verspätete Antworten. Filterwechsel invalidieren Ergebnisse sofort,
setzen die Seite zurück und suchen nach 250 ms Ruhe neu. Explizites Suchen bzw.
Wiederholen bleibt möglich. Schließen invalidiert ausstehende UI-Aktualisierungen;
bereits laufende serverseitige Leseanfragen werden dadurch nicht rückgängig gemacht.
Es gibt kein zeitgesteuertes Quellenpolling.

Laden, technischer Fehler mit Wiederholen, keine berechtigten Vorlagen und keine
Suchtreffer sind getrennte sichtbare Zustände. Lange ausgewählte Vorlagennamen
stehen zusätzlich vollständig unter der Auswahl; Variante und tatsächlich
wirksamer Drucktext bleiben im Kontext sichtbar. Escape schließt zuerst die offene
Vorlagenliste, danach den Dialog; der Fokus kehrt zur Medien-Lupe zurück.
Unmittelbar vor Übernahme werden Quelle, Revision, Antworten und tatsächliche
Dateiverfügbarkeit erneut über den vorhandenen autorisierten Detailweg geprüft.
Entzug, Änderung oder Fehler übernehmen nichts und erhalten Auswahl und Entwurf.

Der Editor behält seinen 90-Zeilen-Entwurf, CAS und Navigationsschutz. „Zahl
beibehalten“ erklärt ausdrücklich die weiterhin gespeicherten Alternativen.
Ausgeblendete ausgewählte Zeilen zählen sichtbar zu Sammelaktionen; Validierungsfehler
außerhalb des Bereichs bleiben zusammengefasst. Schreibgeschützte Runden werden vor
der Tabelle erklärt. Bestehende Zuordnungen/Karten werden nicht still neu erzeugt.
Nur Matching-CSS ergänzt Scrollabstände für fokussierte Felder über der Speicherleiste.
Vorhandene gemeinsame Quiz-/Modal-/Navigationskomponenten werden nicht verändert.

Regressionen: `sourceRequests.test.ts`, `SourcePicker.browser.test.ts`, bestehender
Combobox-Browsertest und `scripts/testing/bingo-matching-ux.browser.mjs` für die volle
Next-Seite mit echtem AppHeader, realer Datenbank, frischen getrennten Rollensitzungen,
nativem Abbruch/Tab/Escape, echtem Zwei-Fenster-CAS, Save/Reload und allen drei Viewports.
Komponententests mit simulierten Actions sind getrennt von diesen lokalen echten
Serveraktionen und der weiterhin offenen gehosteten Abnahme auszuweisen.


## Bingoglöckchen-Erweiterung (25.11.2026)

Der [ergänzende Bedienvertrag](bingo-bell-operation.md) dokumentiert die neue
Zahlenanzeige, gespeicherte Kartenprüfungen, Content-Kopien und den Gesamtabenddruck.
Historische AP1/AP3-Daten und bestehende Druckstände bleiben erhalten.

## Sonderbingo (29.11.2026, ausdrücklich aktivierbare Erweiterung)

Der [Sonderbingo-Vertrag](sonderbingo.md) ergänzt neue Matching-Fassungen um Motto,
Zeitvorgaben und gesuchten Antworttyp. Nur dieser Modus ersetzt das bisherige
numerische Board/Medienbedienen bewusst durch lösungsfreie Rätsel, automatische
Wiedergabe, neutrale Zwischenansicht und gemeinsamen Replay-Button. Alte Fassungen,
Karten, Print-Snapshots und normale Matching-Veröffentlichungsregeln bleiben bestehen.


## Verwaltungsangleichung und Vollständigkeit (01.12.2026)

`completeness.ts` kombiniert die vorhandenen `matchingErrors` mit
`specialEntryError`, ohne eine zweite Definition der Spielreife einzuführen.
Alle/Noch offen/Vollständig filtern nur die Ansicht; Bereich und Kugelnummer bleiben
unverändert, alle 90 Verwaltungszeilen bleiben im Entwurf. Der Zähler bezieht sich
immer auf 1–75. Normales Textmatching bleibt unterstützt; Sonderbingo benötigt
weiterhin gespeicherte Rätselmedien. Eine Übersetzung im Fragenbestand allein ist
keine Aufnahme und macht eine Sonderbingo-Zeile nicht vollständig.

Geänderte Zeilen bleiben unabhängig vom Vollständigkeitsfilter sichtbar, bis der
vorhandene Server-Speicherweg erfolgreich war. Ein Fehler oder Verbindungsabbruch
erhält Eingaben und Baseline. Der äußere MatchingEditor behält den lokalen Filter
über den revisionsgebundenen inneren Formularrefresh. Die innere Form besitzt
weiterhin Entwurf, Dirty-Guard, CAS, Quellenwahl und Speichern. Es gibt keine neue
Persistenz, keine Änderung von Karten-, Quellen- oder Laufverträgen. Gespeicherte
Fassungen werden wie bisher unveränderlich angelegt. Nach vollständigem Seitenreload
beginnt der lokale Filter bewusst bei Alle.

Bingo-Content und Intro/Outro-Einstellungen erhalten denselben vorhandenen
AdminAppearance-Scope wie Quiz. Moderation/Publikum bleiben ausgeschlossen.
Markenwerte werden aus PHIL_GUD als CSS-Variablen bereitgestellt; Matching behält
nur sein eigenes Tabellenlayout. Vollständigkeitshinweis über alle Spalten,
Bilddauer maximal 13rem, weiterhin mindestens 44px Eingabehöhe. Der gemeinsame
Initialenavatar verwendet Pink/Ink aus PHIL_GUD und verändert keine Menüaktion.

Tests: completeness.test.ts, MatchingEditor.browser.test.ts (Filter, Entwurf,
Speicherfehler, Netzwerkfehler, erfolgreicher Save und Serverrefresh), bestehender
Druckschutztest und Phil-Gud-Routengrenzen. Gehostete tatsächliche Actions und
Screenshots werden im separaten Abnahmebericht ausgewiesen.


Pixel-Slotkorrektur: Die bisherige Syntax erlaubte keine Ziffern und wies deshalb
Registry-Slots `pixel_stage_2_image` (auch 3/1) vor der Quellprüfung ab. Die
begrenzte Slotnamensyntax erlaubt jetzt Ziffern nach dem ersten Zeichen. Rechte,
Quellrevision, tatsächlicher Medien-Slot, Typ und Assetbindung werden unverändert
serverseitig geprüft; keine URL, kein eigener Dateipfad, kein Pixel-Originalfallback.
Der Roundtrip-Test sichert reale Slots sowie ungültige Zeichen/IDs ab. Die
bestehende Sonderbingo-Anzeige hält genau das ausgewählte immutable Bild für die
Bilddauer und bei Replay; sie verwendet keine Quiz-Stufenprogression. Der
beauftragte Content-Import wählt ausschließlich Stufe 2. Die Quellfrage behält
ihre regulären erzeugten 3/2/1-Bilder für spätere Quizverwendung.


### Persistente Medien-Slotnamen (PR #210)

Parser und CHECK `bingo_matching_assets_variant_check` verwenden dieselbe begrenzte
Syntax `^[a-z_][a-z0-9_]{0,79}$`. Die additive Migration
`20261201130000_bingo_media_variant_slots` ersetzt ausschließlich diesen CHECK;
Asset-Inhalt, Quellenrevision, Immutable-Trigger, alle weiteren Constraints und
Druck-/Kartenzuordnungen bleiben unverändert. Kein Backfill. Namen wie
`pixel_stage_2_image` stammen weiterhin aus der tatsächlichen Template-Registry;
ein syntaktisch zulässiger Name allein autorisiert keine Quelle.

Der exakte Feature-Releaseplan `BINGO_MEDIA_VARIANTS` bindet Basis, 85 unveränderte
Migrationen, genau diese neue SQL-Datei sowie das unveränderte Prisma-Modell.
Der isolierte PostgreSQL-17-Test prüft den vollständigen Schema-Diff, sämtliche
vorhandenen Tabellenzeilen, alte alphabetische Varianten, reale Pixel-Slots,
negative Namen, Asset-Constraints und Immutable-Trigger. Ein Rollback der
DDL-Transaktion erhält Schema und Zeilen. Der alte CHECK ist vor Nutzung neuer
Slots wiederherstellbar; mit gespeicherten Ziffern-Slots muss er fehlschlagen.
Keine Assets zum Erzwingen eines Rollbacks löschen oder umbenennen. Eine alte
Softwarefassung kann solche neuen Quellen nicht auswählen; ein späterer Rückweg
benötigt den geregelten Release-/Wiederherstellungsprozess oder eine geprüfte
Vorwärtskorrektur. Historische Matching-/Druckfassungen bleiben erhalten.

Preview-Anwendung ausschließlich über den exakten Branch-/Repository-/Datenbank-
Guard auf `bingo_evening_review`, transaktional und idempotent bei nachgewiesenem
Ziel-CHECK. Unbekannte Constraint-Fassungen blockieren. Production-Anwendung ist
nicht Bestandteil dieses Auftrags. Kein allgemeiner SQL- oder Schema-Freibrief.


Der gemeinsame Quiz/Bingo-Preview-Smoke setzt auch das bestehende Quiz-Schema
voraus. In der älteren Bingo-Review fehlte `quiz.quiz_modus`. Der Review-Bootstrap
bindet ausschließlich die unveränderte historische Migration
`20261119150000_add_quiz_mode` an SHA-256, läuft innerhalb desselben geprüften
Review-Kontexts und erhält alle bisherigen Quizspalten/-werte. Typ, Länge,
Default, NOT NULL und kanonischer CHECK müssen exakt passen; eine bekannte
vorhandene Fassung bleibt unverändert. Kein neuer Production-Migrationsschritt.
PostgreSQL-17-Test: fehlende Spalte ergänzen, Default VARIED, explizites THEMED
bei Wiederholung erhalten, unbekannte Nullable-Fassung blockieren.


## Hydrierung gespeicherter Fassungen

Die Zeitstempel im Fassungswahlschalter verwenden den gemeinsamen Bingo-Formatter
`journalDateTime` mit expliziter Veranstaltungszeitzone `Europe/Berlin`. SSR und
Browser erzeugen dadurch auch bei verschiedenen Host-Zeitzonen identische Texte.
Gespeicherte Zeitstempel, Auswahlwerte und Matching-Persistenz bleiben unverändert.
Kein `suppressHydrationWarning` oder nachträglicher Client-Ersatz.
Regression: echte Production-React-Hydrierung des MatchingEditors (UTC-SSR,
Los Angeles/Tokyo, Mitternacht, Sommerzeit und Zeitumstellung), bestehende
Bearbeitungs-/Druckschutztests sowie gehostete Preview mit Berlin/LA/Tokyo.


## Zentraler Bingo-Content (Vertragserweiterung)

Für zentrale Themen-Definitionen gelten jetzt [Referenzen, Duplizieren, Umordnen
und Archivierung](bingo-central-content.md). Die frühere unabhängige
Vorlagenkopie gilt nur als historischer Altbestand; neue zentrale Zuordnungen
sind kontrolliert materialisierte Referenzen mit unveränderlichen Laufzeitfassungen.

## Bingozahlen und Medienprüfung (03.12.2026)

Die Zahlenanzeige im Editor, in Quelle/Ziel und Umordnungsmeldungen verwendet
`entry.number` ohne führende Nullen: 1–75 beziehungsweise im sichtbaren Bereich
1–90. Dateinamen wie `001.mp3` sind davon unabhängig und bleiben unverändert.
Der Bereichswechsel filtert nur die Ansicht; er ändert weder Spielmodus noch
Karten, Zahlenbelegung, Begriffe oder Prüfcodes. 76–90 bleiben im 75er-Spiel inaktiv.
Regression: `MatchingEditor.central.browser.test.ts` prüft beide Bereiche, die
Verschiebeoptionen und dass der Wechsel nicht speichert.

Die isolierte Abnahme nutzt drei Sekunden lange synthetische Testtöne für
Original-, Rückwärts- und 8-Bit-Slots, ausdrücklich im Vorlagennamen bezeichnet.
Der Test erzeugt neue Assets; alte unveränderliche Fassungen bleiben erhalten.
Die gehostete Prüfung spielt alle 30 Audios ab, prüft HTTP-Erfolg, Dauer,
fortschreitende Spielzeit und hörbaren PCM-Pegel nach echter Browser-Decodierung.
Dies bestätigt die technische Wiedergabe, nicht die Erkennung echter Songs.

## Bingo-Betriebserweiterung vom 04.12.2026

Die explizite initiale Pixelstufe und autorisierten vier Bildvarianten ergänzen den Matchingvertrag. Standard ist Stufe 2; ein reiner Präsentationswechsel verändert die Konfiguration nicht. Bestehende Quellen werden vor Ergänzung erneut auf unveränderte Quellfassung und Rechte geprüft. Vollständiger Vertrag und Migrations-/Rückweggrenzen: [Bingo-Veranstaltungsbetrieb](bingo-event-operations.md).
