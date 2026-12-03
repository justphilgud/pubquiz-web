# Binglöckchen-Vorbereitung – technischer Prüfstand

Stand 03.12.2026. **In Umsetzung; gehostete Preview-Abnahme noch offen.**
Basis und derzeitige Production: `055e86054ee85eb9db202935886beb19058848a3`.
Alle sechs AP in einem Feature-PR, NO_DELTA-Plan im selben PR. Kein Merge oder
Production-Deployment; produktive Konsolidierung/Fragenanlage nicht ausgeführt.

| AP | Implementiert / lokal nachgewiesen | Noch zu prüfen |
|---|---|---|
| 1 | Gemeinsame Edit-/Copy-Icons, bestehende Handler | Vergleich aller3 Ansichten und Aktionen gehostet |
| 2 | 150 Quellenzeilen lesend geprüft, Film45MEDIA/30SPEECH, zentral75TEXT; CAS-Konsolidierung mit Erhalt des Bingo-Test-Verweises | Gehostete Konsolidierung/Wiedergabe und Produktionsfreigabe getrennt |
| 3 | Mehrfach-Abendcheckboxen, unter Outro, atomare Platzierung/Reihenfolge/Rücknahme; echte PG-Tests | Gehostete Checkbox-/DnD-/Schutzprüfung |
| 4 | Begründete manuelle Anerkennung, ursprünglicher negativer Befund, reguläres Los, kein Fake-Linienbeweis; echte PG-Rechte/Race/Retry/Reload/Undo | Sichtbarer Gewinnerablauf gehostet |
| 5 | Original/Übersetzung persistierbar, nur ausgewählter Text Pflicht, de/de möglich; reine Speech ohne Pixelprüfung | Gehostete Freigabe/Fehler/Preview, lokale Systemstimme |
| 6 | Strikter18er-Plan:17vorwärts/033rückwärts; unabhängige Draft-Referenzen ohne Medienattrappen | Isolierte75er-Fragenvorbereitung gehostet; echte Uploads später |

## Karten und Quellen

Alle840 vollständigen Kartenzeilen unverändert, geordnet nach ID:
`21f02c9f9d1a4cb2fd82dfaf3ab3e0ae5a1de436abeea639140f21911560d3ff`.
Algorithmus SHA256(UTF8(string_agg(row_to_json(card)::text,'' ORDER BY card.id))).
Keine Karten neu erzeugt und keine produktiven Bewertungen verändert.

[150-Zeilen-Abgleich](assets/bingloeckchen-preparation/zuordnung-150.csv) enthält
Kugel, Arbeitsnummer, vollständige/gedruckte Lösung, Frage-ID, tatsächliche effektive
Vorlage, gewünschte Änderung, Medien-ID/Slot/Dateiname und offenen Status.
Dateinamen sind Metadaten; die Liste behauptet keine erfolgte Wiedergabe.
Die Vorlage8bit ist eine bestehende dynamische Vorlage; die technische Musikbasis
wird nicht als tatsächliche Vorlage ausgegeben.

Die im Auftrag genannte `(1).xlsx` fehlt lokal. Vorhandene ältere Excel wurde nur
als Vergleichsquelle verwendet (SHA256
`1851010daf626154c3f25603f3385974bb3ad8208159234d51c4d19f161b844c`).
Beide Blätter beginnen bei Arbeitsnummer1.10 bereits freigegebene Kurzbegriffe
bleiben exakt erhalten. Die ausdrückliche18er-Tabelle im aktuellen Auftrag ist
für AP6 verbindlich; keine Änderung anderer Rätsel.

## Prüfungen

- TypeScript: grün (wird vor letztem Commit erneut geprüft).
- ESLint geänderter TS/TSX-Dateien: grün (vor letztem Commit erneut prüfen).
- Vollständige lokale echte PostgreSQL-Bingo-Prüfung:153,3s PASS, einschließlich
  neuer Membership/Placement-, Pending-Source- und Manual-Decision-Szenarien.
- Gezielt16 Template-/Quellen-/Planning-Tests PASS.
- Lokale vollständige Bingo-Suite84/87PASS:3 bestehende Chrome-Testprofile scheiterten
  beim Aufräumen unter Windows mit EPERM. Kein fachlicher Testfehler daraus abgeleitet;
  Die5 betroffenen Matching-/Kartenprüfungs-Browserregressionen liefen anschließend
  nacheinander vollständig grün; die isolierte CI/Preview-Prüfung steht noch aus. Fehlende neue Mock-Exports wurden korrigiert.

## Offene Grenzen und Freigabe

Weihnachtsmedien sind erwartete Zulieferung. Keine Ersatzdateien oder fiktiven
Referenzen; bis Upload, Freigabe und Wiedergabe bleibt diese Runde nicht spielbereit.
Synthetische Preview-Dateien prüfen Technik und ersetzen nicht echte Medienabnahme.
Vorlesestimme/Aussprache muss auf dem Veranstaltungsgerät geprüft werden.

Preview-Link und Screenshots werden nach tatsächlicher gehosteter Prüfung ergänzt.
Die fachliche Abnahme obliegt dem Nutzer. Vor produktiven Datenänderungen sind
zusätzlich ausdrückliche Freigabe und verifiziertes Backup erforderlich.

CI-Nachtrag: Der historische Central-Content-Plantest las fälschlich den neuen
Feature-Plan. Er ist jetzt an den tatsächlich veröffentlichten Plan aus055e8605
gebunden; seine Delta-/Schema-/Rückwegprüfungen bleiben unverändert. Gezielte
45Plan-/Workflowtests grün.

Lesende Browser-Stichprobe auf der aktuellen Production-Ansicht:75von75vorhanden,
Originalaufnahme Kugel1 readyState4 und fortschreitende Wiedergabe ohne Fehler,
alle15Pixelbilder vollständig geladen. Keine Daten gespeichert. Dies ist noch
kein vollständiger Wiedergabenachweis aller45Dateien oder30Systemstimmenausgaben.

150-Zeilen-Nachtrag: Alle150Begriffe wurden zusätzlich einzeln mit allen erhaltenen
Druck-Snapshot-Fassungen der beiden Runden abgeglichen:0Abweichungen. Für die17neuen
normalen Musikfragen ist der Registry-Pflichtslot `question_audio` vorgesehen,
für033`music_reverse_audio`. Die Dateien bleiben erwartete Nutzerzulieferung.

## Tatsächliche Medienprüfung am 03.12.2026 (nur lesend)

[Einzelnachweis](assets/bingloeckchen-preparation/medienpruefung-film-musik.json):
Alle 30 gespeicherten Audio-Clips in der aktuellen Production-Matching-Tabelle
über native Browsersteuerung angespielt: `readyState=4`, fortgeschrittene Spielzeit,
gültige Dauer, kein Medienfehler. Alle 15 Pixelbilder geöffnet und vollständig geladen.
Das prüft die tatsächlichen Bestandsdateien; keine neu erzeugten Ersatzdateien.
Eine vollständige gehörmäßige Identifikation jedes Lieds ist damit nicht behauptet.

Alle 30 Vorlesequellen über ihre echte „Vorlesen probehören“-Aktion geprüft:
Kugel 31 und 61–75 (16 Quellen) melden „Text wird vorgelesen“. Kugeln 32–45
(14 Quellen) melden: gespeicherte Stimme `Google Nederlands` auf diesem Gerät
nicht verfügbar. Das bleibt eine ausdrücklich offene Geräteprüfung für den Abend;
keine Stimme, Texte oder Quellrevisionen wurden geändert, kein stiller Fallback.
Abschließender UI-Status: „Keine ungespeicherten Änderungen“.

Zusatzprüfung lokaler Quelldateien: Eine neu generierte Rückwärtsdatei (mindestens
Kugel 12) ist nicht byteidentisch mit dem gespeicherten Asset. Das ist kein belegter
Defekt der gespeicherten Datei. Die obige frische Wiedergabeprüfung verwendet daher
direkt die tatsächlichen gespeicherten Dateien, nicht lokale Neuberechnungen.

Aktueller lokaler PostgreSQL-Lauf: PASS (163 s), einschließlich unveränderter Karten,
manueller Anerkennung und regulärer Publikumsrückmeldung. Separater Browsertest
für Templateauswahl PASS. PDF-Leistungstest PASS: 720 Karten 14,8 s; 840 Karten
16,9 s, jeweils innerhalb des bestehenden 60-Sekunden-Budgets. Neue CI und die
gehostete Preview-Abnahme bleiben für den abschließenden Stand erforderlich.
