# Binglöckchen: Vorbereitung und Preview-Abnahme

Stand: 03.12.2026. **Umsetzung vorhanden; gehostete Bedienabnahme noch offen.**

[PR #215](https://github.com/justphilgud/pubquiz-web/pull/215) enthält alle sechs Arbeitspakete. Basis und unveränderte Production: `055e86054ee85eb9db202935886beb19058848a3`. Release-Plan im Feature-PR, Typ `NO_DELTA`; keine neue Migration oder Abhängigkeit. Kein Merge, Production-Deployment oder produktiver Datenabgleich im Rahmen der Preview-Vorbereitung.

## Soll, Umsetzung und Abnahme

| AP | Implementiertes Verhalten | Nachweis / verbleibende Prüfung |
|---|---|---|
| 1 | Gemeinsame Stift-/Kopieraktionen mit bestehenden Quizgrößen, Farben und zugänglichen Beschriftungen; bestehende Handler bleiben zuständig. | TypeScript und ESLint grün; Vergleichsscreenshots aller drei Ansichten und tatsächliche Aktionen gehostet noch offen. |
| 2 | Medienbestand aus der Veranstaltungsrunde übernehmen; zentrale Definition und bestehende Abendverweise erhalten; exakte Revisions-/Inhaltsprüfung. | Alle 150 Quellenzeilen und Druckbegriffe lesend abgeglichen. Film und Musik: 45 Medien-/30 Vorlesequellen in der Runde, zentral bisher 75 Texte. Isolierte Konsolidierung, Wiederholung und direkter Rückweg erfolgreich. Gehostete Bedienabnahme offen; produktive Konsolidierung nicht ausgeführt. |
| 3 | Mehrfach-Abendcheckboxen in Übersicht und Detail; Content unter Outro vormerken; bewusst per Drag-and-drop oder Positionsauswahl einordnen und zurücknehmen. | Echte PostgreSQL-Tests für Zuordnung, Platzierung, Reihenfolge, CAS und Berechtigungen grün. Gehostete Bedienprüfung und Screenshots offen. |
| 4 | Negativen Bingo-Ruf mit Pflichtbegründung manuell anerkennen; Originalbefund erhalten, reguläres Stufenlos, Schutz vor Doppelbestätigung und Rücknahme. | Logik- und PostgreSQL-Tests einschließlich konkurrierender Änderung, Wiederholung, Reload und Rücknahme grün. Moderator-/Publikumsablauf gehostet offen. |
| 5 | Original oder Übersetzung auswählen; nur ausgewählten Text verlangen; deutsche Originalbeschreibung ohne Übersetzung; passender dauerhafter Freigabefehler. | Template-, Validierungs-, Render- und Vorlesetests grün. Gehostete Ergebnislisten-/Editorprüfung offen. Systemstimme und hörbare Aussprache zusätzlich auf Veranstaltungsgerät prüfen. |
| 6 | 18 unabhängige Weihnachtsvarianten: 17 vorwärts, nur Arbeitsnummer 033 rückwärts. Gedruckte Begriffe, Kugeln und alte Fragen erhalten. | Synthetische Einrichtung erzeugt 75 vorgemerkte Entwürfe mit 18 unabhängigen Varianten und ohne Weihnachtsmedien. Registry-Pflichtslots geprüft. Tatsächliche Uploads und Wiedergabe bleiben erwartete Zulieferung. |

Eine Vormerkung ist keine Medienquelle und macht eine Runde nicht spielbereit. Nach Upload und regulärer Freigabe muss die neue Medienfassung ausdrücklich übernommen werden. Laufende und historische Fassungen bleiben eingefroren.

## Bestandsprüfung und Karten

Der konkrete „Bingo-Test“-Fall ist nachvollzogen: Die zentrale Definition „Film und Musik“ hat einen gespeicherten Abendverweis ohne `round_id`. Es gibt keinen Nachweis einer Löschung. Die neue Vorbereitung zeigt diesen Content unter Outro in „Nicht im Ablauf“, bevor er bewusst eingeordnet wird.

Alle **840 vollständigen Kartenzeilen** wurden geordnet nach ID lesend geprüft. Erneut bestätigter SHA-256:

`21f02c9f9d1a4cb2fd82dfaf3ab3e0ae5a1de436abeea639140f21911560d3ff`

Algorithmus: `SHA256(UTF8(string_agg(row_to_json(card)::text,'' ORDER BY card.id)))`. Zusätzlich wurden alle 150 gedruckten Begriffe einzeln gegen jede erhaltene Druck-Snapshot-Fassung der beiden Runden verglichen: **keine Abweichung**. Keine Karten neu erzeugt; keine produktiven Bewertungen oder Zuordnungen geändert.

Die [150-Zeilen-Zuordnungsliste](assets/bingloeckchen-preparation/zuordnung-150.csv) enthält Runde, Kugel, Arbeitsnummer, vollständige Lösung, Druckbegriff, Produktions-Frage-ID, tatsächliche Vorlage, geplante Variante, Medien-ID, Slot, Datei und Prüfstatus. Bestehende IDs werden nicht durch synthetische Preview-IDs ersetzt. Die aktuelle 8-Bit-Vorlage ist eine dynamische Vorlage; die technische Musikbasis wird nicht als ihre tatsächliche Vorlage ausgegeben.

Die im Auftrag genannte `Bingloeckchen_150_Raetsel(1).xlsx` wurde lokal nicht gefunden. Die vorhandene ältere Datei dient nur als Vergleichsquelle, SHA-256: `1851010daf626154c3f25603f3385974bb3ad8208159234d51c4d19f161b844c`. Beide Blätter beginnen bei Arbeitsnummer 1. Die zehn bereits freigegebenen Kurzbegriffe bleiben erhalten; die ausdrückliche 18er-Tabelle im aktuellen Auftrag ist für AP6 verbindlich.

## Tatsächliche Film-und-Musik-Medien

[Einzelnachweis der lesenden Browserprüfung](assets/bingloeckchen-preparation/medienpruefung-film-musik.json):

- Alle 30 gespeicherten Audio-Clips über native Browsersteuerung angespielt: `readyState=4`, fortgeschrittene Spielzeit, gültige Dauer, kein Medienfehler.
- Alle 15 Pixelbilder geöffnet und vollständig geladen.
- Alle 30 Vorlesequellen über „Vorlesen probehören“ geprüft. Kugel 31 und 61–75 (16 Quellen) melden „Text wird vorgelesen“. Kugeln 32–45 (14 Quellen) melden, dass die gespeicherte Stimme `Google Nederlands` auf diesem Gerät fehlt.
- Abschließender UI-Status: „Keine ungespeicherten Änderungen“. Keine Stimme, Texte oder Quellrevisionen geändert; kein stiller Stimmfallback.

Dies belegt die technische Wiedergabe der tatsächlichen Bestandsdateien, keine vollständige gehörmäßige Identifikation jedes Lieds. Eine lokal neu generierte Rückwärtsdatei war bei Kugel 12 nicht byteidentisch mit dem gespeicherten Asset; das belegt keinen Defekt. Für die Abnahme wurden deshalb die tatsächlichen gespeicherten Dateien verwendet.

## Prüfprotokoll und Preview

- TypeScript und ESLint der geänderten Dateien: grün.
- Vollständige lokale PostgreSQL-Bingo-Prüfung: PASS, 163 Sekunden; umfasst unveränderte Karten, manuelle Anerkennung und reguläre Publikumsrückmeldung.
- Gezielte Quellen-/Planungstests: 16 PASS; Release-/Workflowtests: 45 PASS; Vorlese-/Template-/Renderingregressionen: 118 PASS.
- Die unter Windows beim Aufräumen gescheiterten Chrome-Profile wurden einzeln erneut geprüft; die betroffenen Browserregressionen sind grün.
- PDF-Leistungstest: 720 Karten in 14,8 Sekunden, 840 Karten in 16,9 Sekunden, jeweils innerhalb des bestehenden 60-Sekunden-Budgets.
- CI für `361147ab41ca876a38cc38645d7423f82b0bdf89`: vollständig grün.
- CI für `167ea85745ba8eea5fe505b76cf2a9bc9d455e72`: Bingo-Suite 87/87 und Datenbank-/Browserjob grün; ein bestehender Design-Browsertest las eine noch unvollständige Chrome-DevTools-Datei. Nur der fehlgeschlagene Job wurde erneut ausgeführt; die vollständige CI ist jetzt grün (Lauf 47120459058, Versuch 2).

Die erste gehostete Einrichtung deckte fehlende Standardvorlagen in der synthetischen Review-Datenbank auf. Die vier vorhandenen kanonischen Vorlagen wurden dort ergänzt; bestehende Zeilen und Migrationen unverändert. Die Einrichtung ist im Prüfskript reproduzierbar. Anschließend bestand die vollständige synthetische Einrichtung. Der Browsertest zählte danach ein zusätzliches Abendauswahl-`details` als Matching-Zeile; die Assertion ist nun auf die Tabelle begrenzt und muss gehostet erneut laufen.

**Die bisherigen Preview-Läufe sind keine bestandene Bedienabnahme.** Finaler Preview-Link, Prüflauf und aussagekräftige Screenshots werden erst nach erfolgreicher gehosteter Prüfung eingetragen.

## Grenzen und Freigabe

Weihnachtsmedien sind erwartete Zulieferung. Für die 17 normalen Musikfragen ist der Registry-Pflichtslot `question_audio` vorgesehen, für 033 `music_reverse_audio`. Aufnahme und Dateirichtung vor Verarbeitung prüfen, damit 033 nicht doppelt umgekehrt wird. Keine Ersatzdateien oder fiktiven Medienreferenzen. Bis Upload, regulärer Freigabe und Wiedergabetest ist diese Runde **nicht vollständig spielbereit**.

Die 14 nicht verfügbaren niederländischen Stimmen und die Aussprache müssen auf dem Veranstaltungsgerät geprüft werden. Der deterministische Browsertest kann Text und Sprache an der Vorleseschnittstelle prüfen, ersetzt kein Hören.

Die fachliche Abnahme obliegt dem Nutzer. Produktive Konsolidierung und Fragenvorbereitung erfordern danach ausdrückliche Freigabe und ein verifiziertes Backup. Der vorhandene direkte Rückweg wurde isoliert geprüft; nach weiteren Änderungen an den Daten ist ein neuer Konflikt-/Rückwegabgleich nötig. Ältere Software versteht neue manuelle Journalentscheidungen und Vormerkungen nicht vollständig; Rückwege nach erster Nutzung benötigen einen geprüften Adapter. Keine improvisierte Löschung oder Wiederherstellung.

Preview-Nachtrag: Lauf 47123672456 auf 167ea857 hat die Einrichtung und die Bedienabläufe bis zum letzten Quiz-Kopierdialog durchlaufen, ohne Browserfehler. Der sichtbare Knopf war aktiviert; der Test suchte fälschlich auch in geschlossenen Dialogen. Die Knopfauswahl ist nun auf sichtbare Elemente begrenzt. Die direkte Vorbereitungsseite erhält außerdem denselben lesend geladenen Intro-/Outro-Stand wie der Haupteditor; die nächste Prüfung kontrolliert Content ausdrücklich hinter dem sichtbaren Outro. Fehler- und Icon-Screenshots werden gezielt auf die relevanten Elemente gescrollt. Vollständige gehostete Abnahme bleibt bis zum erneuten Lauf offen.

Drag-and-drop-Nachtrag: Preview 47130863891 auf 849a3fd7 zeigte Intro/Outro korrekt, deckte aber beim Ablegen auf Block 1 eine verschobene Zielwahl auf. Lokal reproduziert: gemeinsame Sortierliste und versetzte Mitte einer umbrochenen Quellzeile verschoben die Zielblöcke. Korrektur: getrennte Sortierkontexte, Ziel unter Mauszeiger, unveränderte Tastaturgeometrie. Neuer realer Browsertest für Block 1/2, Rücknahme unter Outro, Außenbereich und Tastatur ist grün; er läuft künftig in der Pflichtsuite. Vor dem nächsten automatisierten Ziehen werden endliche Layoutanimationen abgewartet. Die vollständige gehostete Abnahme bleibt bis zum erneuten Lauf offen.

Transport-Nachtrag: Lauf 47136472301 auf 046a57b3 hat sämtliche fachlichen Bedienprüfungen einschließlich Quizkopie, Drag-and-drop, Kalender und Archivierung abgeschlossen. Die abschließende Fehlerprüfung blieb wegen dreier unbestätigter CDP-Meldungen Invalid InterceptionId rot; QR-Decodierung und Schluss-Readback liefen deshalb noch nicht. Ein rein lesender, nicht angemeldeter Kontrollversuch auf öffentlichen Preview-Seiten reproduzierte den Fehler durch explizit abgebrochene GETs, jeweils mit passender Network-Abbruchmeldung. Für den gehosteten Lauf ist diese Zuordnung noch nachzuweisen. Das Prüfskript protokolliert jetzt nur sichere Request-/Frame-IDs und URL-Pfade ohne Query oder Header und wartet höchstens zwei Sekunden auf verspätete Abbruchereignisse. Die strenge bestehende Zuordnungsregel bleibt unverändert; unbestätigte Fehler bleiben rot. Die Abendcheckboxen sind auf eine scrollbare Liste begrenzt; Screenshots zeigen die tatsächlich ausgewählten Einträge.

Bereitschafts-Nachtrag: Lauf 47142806023 blieb beim ersten Pointer-Drag stehen. Die bisherige Testbedingung prüfte nur einen bereits im SSR sichtbaren Select; die DnD-Griffe berücksichtigten die vorhandene Client-Bereitschaft noch nicht. Vorbereitung und Runden verwenden jetzt dieselbe Bereitschaftssperre wie die vorhandene Rundenerzeugung. Der Browser wartet zusätzlich auf die von DnD erst nach dem Mount erzeugten zugänglichen Bedienhinweise und protokolliert diesen Zustand. Transportnachweise werden auch bei frühem Abbruch gespeichert. Kein serverseitiger Platzierungs-, Rechte- oder Kartenvertrag geändert; erneute vollständige Preview-Abnahme bleibt offen.

Transportdiagnose 47149051551: Alle fachlichen Bedienprüfungen liefen durch; zehn abgelaufene Fetch-Interceptions enthielten jedoch keine optionale Netzwerk-ID. Die bestehende Network-Korrelation kann sie deshalb nicht zuordnen. Ergänzt wird ein isolierter Renderer-Beobachter, der ausschließlich gleichursprüngliche GETs ohne keepalive beobachtet und Originalargumente, Antworten und Fehler unverändert weitergibt. Nur ein eindeutig passender URL-Hash einschließlich Query, Frame, Sitzung und Zeitfenster mit tatsächlicher Signal-Abbruchablehnung oder unabhängig belegtem Dokumentwechsel darf die exakte CDP-Ablaufmeldung erklären. Abgeschlossene Antworten, echte Fehler, mehrdeutige Zuordnungen, POSTs und unbelegte Abläufe bleiben rot. Keine Querys, Header oder Zugangsdaten gelangen in den Bericht. Gehostete Bestätigung weiterhin offen.

Startregression: Preview 47156827388 erreichte die synthetische Einrichtung, der Browser-Einstieg scheiterte jedoch vor jeder Bedienprüfung an einer TypeScript-Parameter-Property im neuen Testhelfer. Der Workflow nutzt direkt Node und dessen Strip-only-Unterstützung. Die Klasse verwendet jetzt ausschließlich löschbare TypeScript-Syntax; eine echte Node-CLI-Regression lädt den vollständigen Browser-Einstieg und verlangt anschließend die sichere Umgebungsablehnung. Alle neun gezielten Tests sind lokal grün; vollständige CI und gehostete Prüfung werden erneut ausgeführt. Kein Anwendungscode oder Schutzvertrag geändert.

Transportbefund 47161497863: Alle fachlichen Bedienprüfungen erfolgreich, aber vier CDP-Ablaufmeldungen blieben eindeutig unbelegt (keine passende Renderer-Anfrage beziehungsweise bereits abgeschlossene oder spätere Anfragen). Die Erklärungsheuristik wird deshalb entfernt. Stattdessen nutzt der Test einen strikt auf die Preview-Origin begrenzten Loopback-HTTPS-Header-Proxy mit kurzlebigem lokalem Zertifikat-Pin und normaler TLS-Prüfung zu Vercel. Keine globalen Header, System-CA oder Änderungen am Prefetching. Echte Fehler bleiben rot. Acht gezielte lokale Tests sind grün; eine native Chrome-Probe mit 170 öffentlichen Anfragen, 20 Navigationen und gezielten Abbrüchen ist ohne Fehler bestanden. Die neue vollständige CI und gehostete Abnahme stehen noch aus.
