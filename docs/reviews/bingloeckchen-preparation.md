# Binglöckchen: Vorbereitung und Preview-Abnahme

Stand: 03.12.2026. **Technische isolierte Preview-Abnahme einschließlich der Nachprüfung von Bingozahlen und hörbaren Testaudios bestanden. Vom Nutzer am 03.12.2026 fachlich abgenommen. Merge und Production-Release sind noch nicht freigegeben.**

[PR #215](https://github.com/justphilgud/pubquiz-web/pull/215) · [geschützte gemeinsame Preview](https://pubquiz-nthpyuqm9-just-phil-gud.vercel.app) · [vollständig erfolgreicher Abnahmelauf 47196854335](https://github.com/justphilgud/pubquiz-web/actions/runs/47196854335). Geprüfter Runtime-Commit: `e833992e05559ff481c6e74d992f87d7a1678691`.

Die Preview verwendet die genehmigte synthetische Review-Datenbank und ein eigenes branchbezogenes AUTH_SECRET. Der vorhandene Automation-Bypass wird ausschließlich per HTTP-Header im Abnahmebrowser verwendet; keine Secrets in URLs oder Nachweisen. Production und Schutzregeln bleiben unverändert.

Unveränderte Production-Basis: `055e86054ee85eb9db202935886beb19058848a3`. Release-Plan im Feature-PR, Typ NO_DELTA, 87 bestehende Migrationen; keine neue Migration oder npm-Abhängigkeit. Der isolierte Testtransport verwendet das bereits vorhandene OpenSSL-Werkzeug; die Anwendung benötigt es nicht. Kein Merge, Production-Deployment, Production-Backup oder produktiver Datenabgleich durchgeführt. Der abschließende Abnahmecommit ändert nur Dokumentation und Nachweise; der geprüfte Anwendungs-/Workflow-/Teststand bleibt identisch.

## Soll, Umsetzung und Abnahme

| AP | Umsetzung | Nachweis / Status |
|---|---|---|
| 1 | Gemeinsame Stift-/Kopieraktionen mit bestehenden Quizgrößen, Farben und zugänglichen Beschriftungen; bestehende Handler bleiben zuständig. | Drei Vergleichsscreenshots; echte Bingo-, Fragen- und Quizkopien über die UI erfolgreich. Bearbeiten öffnet den vorhandenen Dialog. |
| 2 | Medienbestand aus der Veranstaltungsrunde übernehmen; zentrale Definition und bestehende reine Abendverweise erhalten; exakte Revisions-/Inhaltsprüfung. | Alle 150 Quellenzeilen und Druckbegriffe lesend abgeglichen. Film und Musik: 45 Medien-/30 Vorlesequellen. Isolierte Konsolidierung, Idempotenz und direkter Rückweg erfolgreich. Produktive Konsolidierung ausdrücklich nicht ausgeführt. |
| 3 | Mehrfach-Abendcheckboxen in Übersicht und Detail; Content unter Outro vormerken; bewusst per Drag-and-drop oder Positionsauswahl einordnen und zurücknehmen. | Mehrfachauswahl/Reload/Abwahl erfolgreich; konkreter unplatzierter Bingo-Test-Fall reproduziert. Echte Pointer-Platzierung an erster Stelle und zurück unter Outro; persistierte Reihenfolge und Tastaturregression grün. Gedruckte/historische Zuordnung und laufender Ablauf bleiben geschützt. |
| 4 | Negativen Bingo-Ruf mit Pflichtbegründung manuell anerkennen; automatischen Originalbefund erhalten; reguläres Stufenlos, Schutz vor Doppelbestätigung und Rücknahme. | Negativer Befund → begründete Anerkennung → ein Los → Reload → reguläre Publikumsbestätigung gehostet erfolgreich. Rechte, CAS, Retry, Journal, Gewinnernutzung und Rücknahme zusätzlich in echten PostgreSQL-/Logiktests geprüft. |
| 5 | Original oder Übersetzung auswählen; nur ausgewählten Text verlangen; deutsche Originalbeschreibung ohne Übersetzung; passender dauerhafter Freigabefehler. | Reale Serverfreigabe/-ablehnung, persistierte Originalauswahl und exakter deutscher Text/Sprachwert an der Browser-Vorleseschnittstelle erfolgreich. Fehler nach 3,5 Sekunden weiter sichtbar. Stimmen/Aussprache bleiben geräteabhängig. |
| 6 | 18 unabhängige Weihnachtsvarianten: 17 vorwärts, nur Arbeitsnummer 033 rückwärts. Gedruckte Begriffe, Kugeln und alte Fragen erhalten. | 75 vorgemerkte Entwürfe mit 18 unabhängigen Varianten und null Weihnachtsmedien isoliert geprüft. Registry-Pflichtslots korrekt. Tatsächliche Uploads und Wiedergabe bleiben erwartete Zulieferung. |

Eine Vormerkung ist keine Medienquelle und macht eine Runde nicht spielbereit. Nach Upload und regulärer Freigabe muss die neue Medienfassung ausdrücklich übernommen werden. Laufende und historische Fassungen bleiben eingefroren.

## Architektur und geänderte Bereiche

Die bestehenden Redaktions-, Moderations-, Präsentations- und Rechtepfade bleiben zuständig. Gemeinsame UI-Bausteine übernehmen Aktionsicons, Abendcheckboxen und Ablaufdarstellung. Fachlogik bleibt in serverseitigen Transaktionen und reinen Selektoren: Mitgliedschaft/Platzierung, Quellenprüfung, manuelle Entscheidung und Vorlesetextauswahl. CAS, aktuelle Berechtigungen und Druck-/Historienprüfungen bleiben unabhängig von der UI verpflichtend.

Wesentliche Dateien: `app/events/EventContentActionButton.tsx`, `app/bingo/content/{EveningAssignments,christmasPreparation,links.server,consolidation.server}`, `app/bingo/preparation/{ContentFlow,PreparationPanel,repository.server}`, `app/bingo/matching/{SourcePicker,source.server,validation.server}`, `app/bingo/live/{CardChecksPanel,eventRun,raffle}`, `app/fragen/editor/{speechSelection,templates/questionTemplateData,pixelTemplateConfig}` sowie vorhandene Editor-/Content-/Quiz-Renderer, Regressionstests und isolierter Preview-Workflow. Der vollständige Dateidiff ist im PR einsehbar.

## Bestandsprüfung und Karten

Der konkrete Bingo-Test-Fall ist nachvollzogen: Die zentrale Definition Film und Musik hat einen gespeicherten Abendverweis ohne round_id. Es gibt keinen Nachweis einer Löschung. Die neue Vorbereitung zeigt diesen Content unter Outro in Nicht im Ablauf, bevor er bewusst eingeordnet wird.

[Lesender Quellenbestand](assets/bingloeckchen-preparation/quellbestand-lesend.json), geprüft 03.12.2026, 16:26 UTC: zentrale Film-/Weihnachtsdefinitionen jeweils Revision 2 und 75 Texte; Weihnachtsrunde 75 Texte, Filmrunde 45 Medien-/30 Vorlesequellen. Keine produktive Zuordnung geändert.

[Erneuter vollständiger Kartenabgleich](assets/bingloeckchen-preparation/kartenbestand-lesend.json), 18:09 UTC: **840 Karten**, unveränderter SHA-256:

`21f02c9f9d1a4cb2fd82dfaf3ab3e0ae5a1de436abeea639140f21911560d3ff`

Algorithmus: SHA256(UTF8(string_agg(row_to_json(card)::text,'' ORDER BY card.id))). Alle 150 gedruckten Begriffe wurden zusätzlich einzeln gegen jede erhaltene Druck-Snapshot-Fassung der beiden Runden verglichen: keine Abweichung. Keine Karten neu erzeugt; IDs, Codes, Belegungen und produktive Bewertungen unverändert.

Die [150-Zeilen-Zuordnungsliste](assets/bingloeckchen-preparation/zuordnung-150.csv) enthält Runde, Kugel, Arbeitsnummer, vollständige Lösung, Druckbegriff, Produktions-Frage-ID, tatsächliche/geplante Vorlage, Medien-ID, Slot, Datei und Prüfstatus. Die aktuelle 8-Bit-Vorlage ist eine dynamische Vorlage. [75 synthetische Preview-Fragenreferenzen](assets/bingloeckchen-preparation/weihnachten-preview-fragen.json) stehen bewusst separat; sie ersetzen keine Produktions-IDs.

Die benannte Bingloeckchen_150_Raetsel(1).xlsx wurde lokal nicht gefunden. Die ältere vorhandene Vergleichsdatei hat SHA-256 `1851010daf626154c3f25603f3385974bb3ad8208159234d51c4d19f161b844c`. Beide Blätter beginnen bei Arbeitsnummer 1. Zehn freigegebene Kurzbegriffe bleiben erhalten; die ausdrückliche 18er-Tabelle im aktuellen Auftrag ist für AP6 verbindlich.

## Weihnachtsvarianten

Die folgenden neuen IDs gelten **nur in der synthetischen Preview**. In Production wurden keine neuen Fragen angelegt und keine alten überschrieben.

| Arbeitsnr. | Unveränderter Druckbegriff | Neue Vorlage | Production-Altfrage | Preview-Neufrage |
|---|---|---|---|---|
| 027 | Do They Know It's Christmas? | Musik vorwärts | 1868 | 1611 |
| 028 | Happy Xmas (War Is Over) | Musik vorwärts | 1869 | 1613 |
| 029 | Santa Claus Is Coming to Town | Musik vorwärts | 1870 | 1615 |
| 031 | Santa Baby | Musik vorwärts | 1872 | 1618 |
| 032 | Snowman | Musik vorwärts | 1873 | 1620 |
| 033 | Mistletoe | Musik rückwärts | 1874 | 1622 |
| 034 | Underneath the Tree | Musik vorwärts | 1875 | 1624 |
| 035 | Christmas Tree Farm | Musik vorwärts | 1876 | 1626 |
| 036 | The Power of Love | Musik vorwärts | 1877 | 1628 |
| 037 | Step into Christmas | Musik vorwärts | 1878 | 1630 |
| 038 | Lonely This Christmas | Musik vorwärts | 1879 | 1632 |
| 039 | Shake Up Christmas | Musik vorwärts | 1880 | 1634 |
| 040 | Beginning to Look Like Xmas | Musik vorwärts | 1881 | 1636 |
| 041 | Christmas Everyday | Musik vorwärts | 1882 | 1638 |
| 042 | Most Wonderful Time | Musik vorwärts | 1883 | 1640 |
| 043 | Mommy Kissing Santa Claus | Musik vorwärts | 1884 | 1642 |
| 044 | Little Drummer Boy | Musik vorwärts | 1885 | 1644 |
| 045 | Happy New Year | Musik vorwärts | 1886 | 1646 |

Normale Musik nutzt den Registry-Pflichtslot question_audio; 033 nutzt music_reverse_audio. Vor Verarbeitung von 033 Aufnahmerichtung prüfen, damit keine doppelte Umkehr erfolgt. Keine Ersatzdateien oder fiktiven Medienreferenzen. Bis Upload, regulärer Freigabe und tatsächlichem Wiedergabetest ist Weihnachten nicht vollständig spielbereit; diese erwartete Zulieferung blockiert die übrige Softwareabnahme nicht.

## Tatsächliche Film-und-Musik-Medien

[Einzelnachweis der lesenden Browserprüfung](assets/bingloeckchen-preparation/medienpruefung-film-musik.json): Alle 30 gespeicherten Audio-Clips angespielt, readyState=4, fortgeschrittene Spielzeit, gültige Dauer, kein Medienfehler. Alle 15 Pixelbilder vollständig geladen. Alle 30 Vorlesequellen über Vorlesen probehören geprüft: Kugel 31 und 61–75 (16 Quellen) melden Text wird vorgelesen; Kugeln 32–45 (14 Quellen) melden, dass die gespeicherte Stimme Google Nederlands auf diesem Gerät fehlt. Abschließend Keine ungespeicherten Änderungen; keine Stimmen, Texte oder Quellrevisionen geändert und kein stiller Stimmfallback.

Dies belegt technische Wiedergabe der tatsächlichen Bestandsdateien, keine gehörmäßige Identifikation jedes Lieds. Eine lokal neu generierte Rückwärtsdatei war bei Kugel 12 nicht byteidentisch mit dem gespeicherten Asset; das belegt keinen Defekt. Geprüft wurden deshalb die tatsächlichen gespeicherten Dateien. Die 14 Stimmen und die Aussprache müssen auf dem Veranstaltungsgerät geprüft werden.

## Prüfprotokoll

- TypeScript und ESLint der geänderten Dateien: grün. Gesamt-Repository-Lint bleibt die bestehende informative Prüfung.
- [CI des geprüften Runtime-Commits](https://github.com/justphilgud/pubquiz-web/actions/runs/47166255082), Safety und Bridge vollständig grün; exakter PR-Head wird über die [aktuellen PR-Checks](https://github.com/justphilgud/pubquiz-web/pull/215/checks) geprüft.
- Vollständige lokale PostgreSQL-Bingo-Prüfung PASS (163 Sekunden); dazu gezielte Quellen-/Planungstests, Release-/Workflowtests und Vorlese-/Template-/Renderingregressionen.
- Echte lokale ContentFlow-Browserregression: erster/zweiter Zielblock, Rücknahme, Außenbereich ohne Änderung und Space/ArrowUp/Space-Tastatursteuerung. Matching-internes Drag-and-drop, Hydrierung, Druckschutz und Quellenwähler ebenfalls grün.
- PDF-Leistung: 720 Karten in 14,8 Sekunden, 840 Karten in 16,9 Sekunden innerhalb des bestehenden 60-Sekunden-Budgets; keine neuen produktiven Kartensätze.
- Gehosteter Lauf 47196854335: vollständige Bedienprüfung, tatsächliche UI-Kopien, Kalender/ICS/JSON-Datenschutz, Archivierung/Wiederherstellung und echte QR-Pixeldecodierung für genau diese Preview-Origin erfolgreich.
- Die Kalenderendpunkte wurden in der geschützten Preview mit dem genehmigten Header-Bypass geprüft. Dauerhafte Abonnements in externen Kalenderprogrammen wurden nicht getestet.
- Abschließender **READ ONLY**-Abgleich: 12 unveränderte synthetische Karten, genau eine manuelle Entscheidung, 75 Weihnachtsentwürfe, 18 unabhängige Varianten (17/1), null Weihnachtsmedien. Die 12 Review-Karten sind kein Ersatz für den separaten 840-Karten-Production-Nachweis.
- [Strukturierter gehosteter Nachweis](assets/bingloeckchen-preparation/preview-abnahme.json) einschließlich Runtime-SHA, Workflow-Schritten, Browserfehlerliste und Kartenabgleich.

## Browser-Testanbindung und behobene Abnahmefehler

Die gehostete Prüfung deckte einen echten DnD-Zielversatz auf: umbrochene Quellzeile und gemeinsamer Sortierkontext verschoben Zielblöcke. Getrennte Sortierkontexte, Ziel unter Mauszeiger und vorhandene Client-Bereitschaft beheben ihn; vor Testgesten werden Schrift-/Layoutanimationen abgewartet. Die Mehrfach-Abendauswahl bleibt auf 20 rem begrenzt und intern scrollbar. Ein veralteter Test erwartete noch das Label Übersetzung statt des neutralen Vorlesetexts; die unveränderte Dauer-/Audiologik wurde separat erneut geprüft.

Vier frühere Invalid-InterceptionId-Meldungen ließen sich trotz zusätzlicher Aufzeichnung nicht eindeutig tatsächlichen Fetch-Abbrüchen zuordnen. Sie wurden deshalb nicht aus der Fehlerliste entfernt. Der alternative Erklärungshelfer wurde verworfen; bestehende strikte Regeln anderer Testwerkzeuge bleiben unverändert.

Die Header-Zugabe erfolgt nun ausschließlich über einen auf genau diese Preview begrenzten HTTPS-Proxy an 127.0.0.1. Der Browser behält echte Origin, Cookies, CSP, Anwendungscode und Prefetching. Nur ein kurzlebiger lokaler Zertifikat-SPKI-Pin gilt im eigenen Testprofil; keine globale TLS-Ausnahme oder System-CA. Ausgehend zu Vercel bleibt die Zertifikatsprüfung aktiv. Host/Origin/SNI sind begrenzt, CONNECT ist gesperrt; keine Header an Drittanbieter. Bodies, komprimierte Bytes, Cookies und Redirects bleiben erhalten; Schlüsseldateien werden mit dem Testprofil entfernt. Die Chromium-Quellen belegen [Host/Port-Zuordnung](https://chromium.googlesource.com/chromium/src/+/HEAD/components/vrp_flags/vrp_flags.cc) und den [auf Public-Key-Hashes begrenzten Test-Pin](https://chromium.googlesource.com/chromium/src/+/HEAD/services/network/ignore_errors_cert_verifier.h).

CDP steuert die UI und erfasst Runtime-Fehler, pausiert aber keine Requests mehr. Echte Upstreamfehler, 5xx und unerwartete Proxy-Ziele bleiben Abnahmefehler. Ein unabhängig beobachteter vorzeitiger Browser-Verbindungsabbruch beendet nur den zugehörigen Upstreamrequest. Acht gezielte lokale Tests sichern Native-Node-Start, Zielgrenzen, Streams und Fehlerverhalten ab. Eine native Chrome-Probe mit 170 öffentlichen Anfragen, 20 Navigationen und gezielten Abbrüchen lief ohne Fehler bei unverändert sicherer Preview-Origin. Der frühere Strip-only-Startfehler ist behoben; dieser Lauf war keine Bedienabnahme. Windows-Profil-Aufräumfehler und ein bestehender DevTools-Datei-Lesefehler wurden getrennt behandelt; die erfolgreichen Einzel-/CI-/Hosted-Prüfungen sind maßgeblich.

## Screenshots der erfolgreichen gemeinsamen Preview

| Quizübersicht | Bingo-Content | Fragen-Content |
|---|---|---|
| ![Quiz-Aktionen](assets/bingloeckchen-preparation/quiz-overview-icons.png) | ![Bingo-Aktionen](assets/bingloeckchen-preparation/bingo-content-icons.png) | ![Fragen-Aktionen](assets/bingloeckchen-preparation/quiz-content-icons.png) |

![Mehrere Abende mit bestätigten Häkchen](assets/bingloeckchen-preparation/multiple-evening-checkboxes.png)
![Bingo-Test-Content unter dem tatsächlichen Outro](assets/bingloeckchen-preparation/bingo-test-under-outro.png)
![Begründete manuelle Anerkennung und reguläres Los](assets/bingloeckchen-preparation/manual-negative-accepted.png)
![Reguläre Publikumsbestätigung](assets/bingloeckchen-preparation/manual-audience-confirmed.png)
![Originaltext ohne Übersetzung als Vorlesequelle](assets/bingloeckchen-preparation/speech-original-only.png)
![Dauerhaft sichtbarer tatsächlicher Freigabefehler](assets/bingloeckchen-preparation/speech-approval-error.png)
![Unabhängige Weihnachtsvariante 027, Medien offen](assets/bingloeckchen-preparation/christmas-converted-027.png)

Weitere Nachweise: [75 Weihnachtspositionen](assets/bingloeckchen-preparation/christmas-pending-75.png), [redaktioneller Quellenwähler](assets/bingloeckchen-preparation/planning-source-picker.png), [Kopie und Platzierung](assets/bingloeckchen-preparation/central-copy-assignment.png), [Matching mobil](assets/bingloeckchen-preparation/matching-390.png), [öffentlicher Kalender](assets/bingloeckchen-preparation/public-calendar.png), [gerenderte QR-Folie](assets/bingloeckchen-preparation/calendar-qr.png) und [tatsächlich decodierte Ziele](assets/bingloeckchen-preparation/calendar-qr.json).

## Grenzen und Release-Gate

Der Nutzer hat den geprüften Preview-Stand am 03.12.2026 im Chat ausdrücklich mit „Fachlich abgenommen“ bestätigt. Dieser Vermerk ist keine Freigabe für Merge, Production-Deployment oder produktive Datenänderungen. Weihnachtsmedien und ihre tatsächliche Wiedergabe bleiben offen. Die synthetische Review-Datenbank enthält nicht jede historische dynamische 8-Bit-Vorlage; ursprüngliche QA-Fragen können dort ohne Vorlagen-ID sein. Die 18 neuen Zielvarianten verwenden echte Registry-Vorlagen; tatsächliche Produktionsvorlagen sind separat in der 150-Zeilen-Liste dokumentiert.

Produktive Konsolidierung und Fragenvorbereitung erfordern ausdrücklich fachliche Freigabe und ein verifiziertes Backup. Der direkte Rückweg wurde isoliert geprüft; nach weiteren Datenänderungen ist ein frischer Konflikt-/Rückwegabgleich erforderlich. Bestehende Grenze: Der neu angelegte Quellrundenverweis wird beim direkten Rollback nicht zusätzlich auf detached_at, revision und template_revision geprüft. Deshalb ist nur der unmittelbare Rückweg ohne solche Zwischenänderungen abgenommen; nach Änderungen am Quellverweis ist ein gesonderter unabhängiger Konfliktabgleich erforderlich. Dieser bestehende Operationspfad ist nicht als öffentliche Server-Action zugänglich und wurde nicht in Production ausgeführt.

Ältere Software versteht neue manuelle Journalentscheidungen und Vormerkungen nicht vollständig; ein Rollback nach erster Nutzung benötigt einen geprüften Adapter. Keine improvisierte Löschung oder Wiederherstellung. Bestehende Schutzmaßnahmen und der Release-Plan im Feature-PR bleiben erhalten.

## Nachprüfung: Bingozahlen und hörbare Musikvorschau

Nutzerfeedback 03.12.2026: Die gelbe Kugel sowie Quelle/Ziel zeigten künstlich
aufgefüllte Zahlen (001 statt 1). Speicherung enthielt bereits die korrekte Zahl 1;
Dateinamen waren nicht die Ursache. Die Anzeige ist ohne führende Nullen korrigiert.
Dateinamen, Zahlenbelegung, Kartenbegriffe und Prüfcodes bleiben unverändert.

Lesende Prüfung im angemeldeten Preview-Tab: Erste Audiodatei vorhanden,
readyState 4, kein Medienfehler, nach Wiedergabe ended=true, Dauer 0,125 Sekunden.
Die synthetische Fixture hatte ausschließlich Nullsamples: kein brauchbarer Hörtest.
Der bisherige gehostete Lauf prüfte diese Wiedergabe nicht und belegt daher
keinen hörbaren Musiktest. Neue Fixture mit drei Sekunden Testtönen und explizitem
Vorlagennamen ersetzt diese Testlücke für künftige Abnahmen; alte Assets bleiben
unverändert.

Nachprüfung im vollständig erfolgreichen Lauf 47196854335: Alle 75 beziehungsweise
90 Bingozahlen ohne führende Nullen geprüft. Alle 30 Testaudios über die geschützte
Preview geladen (HTTP 200), im nativen Audioplayer abgespielt und nach echter
Browser-Decodierung auf nicht stumme PCM-Daten geprüft: je 3 Sekunden, RMS >0,1,
fortschreitende Spielzeit und kein Medienfehler. Vorwärts-, Rückwärts- und
8-Bit-Slots sind abgedeckt. Diese Nachweise belegen technische Audiowiedergabe;
keine Prüfung echter Songs oder ihrer inhaltlichen Identität.

[Direkter Hörtest mit synthetischen Testtönen](https://pubquiz-nthpyuqm9-just-phil-gud.vercel.app/bingo/content/6ae1bb39-110c-420d-8cfc-9ca39c06b70e)
mit dem bereits angelegten Preview-Konto; „Vorschau“ einer Audiozeile aufklappen
und Wiedergabe starten. Ältere Testkopien behalten ihre unveränderlichen alten
Assets, darunter die frühere stumme Datei. Für den Hörtest diese neue Definition
verwenden. Vorlagen- und Assetdaten wurden nur synthetisch neu angelegt.

Geänderte Bereiche dieser Nachprüfung: `MatchingEditor.tsx` und
`MoveMatchingToolbar.tsx` formatieren weiterhin nur die Anzeige.
`MatchingEditor.central.browser.test.ts` prüft Zahlenbereiche, Umordnung und
Kartenschutz; `synthetic-bingo-audio.ts` kapselt ausschließlich Testdaten.
Die bestehenden Fixture- und HTTP-Browsertests erzeugen und prüfen die
synthetischen Audios. Datenmodell, Medienzugriff und Berechtigungen bleiben
unverändert; keine Migration und keine neue Abhängigkeit.

TypeScript, ESLint und acht gezielte lokale Regressionen grün. Vollständige
PR-CI 47195161626 grün. Die gehostete Wiederholungsabnahme umfasst außerdem
die bisherigen sechs AP, echte QR-Decodierung und den finalen lesenden Nachweis
unveränderter synthetischer Karten. Kein Merge, Backup oder Production-Eingriff.
