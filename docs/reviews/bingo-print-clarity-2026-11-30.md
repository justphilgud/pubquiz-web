# Bingo-Druck: Wildcard-Beschriftung, volle Bögen und eindeutige Dateinamen

**Technische Preview-Abnahme bestanden.**
[Korrektur-PR](https://github.com/justphilgud/pubquiz-web/pull/206) und
[isolierte Preview](https://pubquiz-m9d9nels6-just-phil-gud.vercel.app/bingo/47f20afe-ed9d-441e-84a6-d51fabac7746/karten#abendkartensatz).
Die Preview verwendet ausschließlich synthetische Daten; Plattformschutz und App-
Anmeldung bleiben aktiv. Der Nutzer hat die branchbezogene Nutzung der vorhandenen
Review-Datenbank und des bestehenden Automation-Headers ausdrücklich freigegeben.

## Umfang und Architektur

- Neue Druckstände verwenden **Wildcard** mit C und D. Das optionale, streng validierte
  Snapshotfeld `wildcardHeading=Wildcard` hält diese Fassung fest. Alte Manifeste ohne
  dieses Feld behalten ihre gespeicherte Beschriftung; kein Umschreiben historischer PDFs.
- Nach Veröffentlichung einmal ausdrücklich **Kartensatz vorbereiten**, danach den
  neuen Satz herunterladen. Der bestehende Kartenbestand wird wiederverwendet, einschließlich
  IDs, Belegung und Prüfcodes. Erneutes Herunterladen eines alten Satzes korrigiert ihn nicht.
- Wildcards werden wie Runden als ganze Druckbögen eingegeben, einschließlich Zusatzbestellungen.
  Zehn SRA3-Bögen ergeben 120 Karten, zehn A4-Bögen 40. Der Formatwechsel erhält die Bögen.
- Nachbestellung ist ein eigener aufklappbarer Bereich und erklärt die Trennung von
  vorhandenem Bestand und gewünschter Gesamtmenge. Sie erhöht die Druckmenge nicht still.
- Gespeicherte Sätze zeigen ihre tatsächlich enthaltenen, eingefrorenen Rundennamen und
  Kartenmengen sowie die Wildcards. Heutige Umbenennungen oder die aktuelle Planung sind
  keine Quelle dieser Beschreibung.
- Sichere Downloadnamen enthalten Abendtitel, Rundennummern, gegebenenfalls Wildcards,
  Gesamtmenge, Format und kurze eindeutige Referenz. HTTP und Downloadlink stimmen überein.

`CardSetPanel` hält weiter Formzustand und Aktionen. Die reine Darstellung-/Mengenlogik
liegt in `cardSetPresentation.ts`; der bestehende Reader projiziert nur kurze Manifest-
Beschreibungen. Der Download liest weiterhin einmal autorisiert und READ ONLY, rendert
vollständig vor dem Stream und behält 60 Sekunden / 20 MiB / private-no-store bei.
Keine neue Abhängigkeit und keine neue Schema-Migration. Der Releaseplan `NO_DELTA`
pinnt die bestätigte Production-Basis `5449b28e740ae2be2e407dcf6c7f607b2bf723ea` und alle
85 unveränderten Migrationen. Keine zusätzliche Operationsregistrierung.

Wesentliche Dateien: `CardSetPanel.tsx`, `cardSetPresentation.ts`, `cardSetRead.server.ts`,
`cardSetPdf.server.ts`, `pdfDownload.ts`, PDF-Route, `printSnapshot.ts`,
`repository.server.ts`, `bingoPrint.ts`, beide V3-/V4-Renderer und zugehörige Tests.
[Verbindliche Spezifikation](../architecture/bingo-evening-card-set.md).

## Bisherige technische Prüfung

- TypeScript und ESLint der geänderten Anwendungsdateien erfolgreich.
- 20 gezielte Tests: Mengen, historische Teilbögen, SRA3/A4-Formatwechsel, Bruchteilsperre,
  Browser-Speicherpayloads und ganze Zusatzbögen, eingefrorene Namen, Downloadnamen,
  Header-Injection-Abwehr, Stream-Bytes und Export-/Berechtigungsgrenzen erfolgreich.
- 52 zusätzliche Workflow-/Preview-/Identitäts-/Konfigurationsregressionen erfolgreich.
- Tatsächliche V3- und V4-PDFs mit eingebetteten Schriften erzeugt und ihre CMap-/Textausgabe
  geprüft: neu `Wildcard`, alt weiter `Wildkart`, normale Rückseiten weiter `Runde 6`.
  Snapshots und Kartenidentitäten unverändert. V4-Proof mit Poppler gerendert.
- Vollständige lokale PostgreSQL-Regression erfolgreich: neue Snapshot-Beschriftung,
  gespeicherte Rundendetails und Dateinamen über echte Repositories, Bestands-/Rechte-/
  Retry-Schutz, numerische Gültigkeit und isolierter Dump/Restore. Ausschließlich lokale,
  wegwerfbare synthetische Daten; keine Production-Mutation dieses Korrekturauftrags.

## Lokaler synthetischer Druckproof

Noch keine Production-Datei: Der tatsächlich gerenderte V4-Test zeigt die neue
Beschriftung und erhält dunkelblauen Hintergrund sowie beide Original-Logos.

![Lokaler synthetischer Wildcard-Proof](assets/bingo-print-clarity/wildcard-caption-local.png)

## CI-Nachtrag

Der erste CI-Lauf scheiterte an der historischen Wildcard-Delta-Regression, die
fälschlich den jeweils aktuellen Feature-Releaseplan einlas. Wie bei den übrigen
historischen Planverträgen pinnt der Test nun Plan und Schema aus dem tatsächlich
veröffentlichten Wildcard-Commit. Die strengen SQL-/Schema-/Manifest- und Manipulations-
prüfungen bleiben vollständig erhalten. Der aktuelle Korrekturplan bleibt NO_DELTA.

## Gehostete Abnahme

- Geprüfter Anwendungscode `f4c44375390d96185ea30461e368d6b6899fec1e`.
- Alle 26 PR-Checks grün; [CI](https://github.com/justphilgud/pubquiz-web/actions/runs/46394062024),
  Safety und Bridge erfolgreich.
- [Geschützter Preview-Lauf](https://github.com/justphilgud/pubquiz-web/actions/runs/46395631206)
  vollständig erfolgreich. Runtime-SHA, Preview-Umgebung und Datenbankzugriff geprüft.
- Vollständige authentifizierte Downloads über den tatsächlichen Anwendungspfad:

| Karten | Seiten | Dauer | Bytes |
| ---: | ---: | ---: | ---: |
| 720 | 120 | 18.727 ms | 12.957.137 |
| 840 inklusive 120 Wildcards | 140 | 27.318 ms | 14.695.045 |

Keine Browserfehler, keine horizontale Überbreite. Die Eingabe zeigt **10 Bögen = 120 Karten**;
beide gespeicherten Sätze zeigen ihre enthaltenen Runden und Mengen. Downloadattribute
und tatsächliche HTTP-Dateinamen enthalten die sechs Runden, korrekte Kartenanzahl und
bei 840 Karten ausdrücklich die zusätzlichen 120 Wildcards.

Alle 140 Seiten des vollständigen 840er-PDFs wurden geladen; SRA3-Format bestätigt.
Die tatsächliche Wildcard-Rückseite auf Seite 122 wurde mit Poppler gerendert und sichtbar
auf **Wildcard**, Hintergrund und Logos geprüft. Keine neue Migration in der Review-DB.

![Gehostete Bögen-Eingabe und Zusammenfassung](assets/bingo-print-clarity/wildcard-planner-hosted.png)

![Ausschnitt der tatsächlichen gehosteten Wildcard-Rückseite](assets/bingo-print-clarity/wildcard-corrected-hosted.png)

[Maschinenlesbarer Bericht mit Dateinamen und SHA-256](assets/bingo-print-clarity/hosted-report.json).
Nach dieser gehosteten Prüfung werden ausschließlich Bericht und Nachweisbilder ergänzt;
die Anwendung bleibt bytegleich. Die CI des abschließenden Dokumentationscommits wird
zusätzlich kontrolliert, ohne weiteren identischen Vercel-Build.

## Offene Freigaben und Grenzen

- Fachliche Abnahme und regulärer, geschützter Release. Der derzeitige Production-Stand
  enthält die neue Korrektur noch nicht. Der Nutzer hat für **diesen** Korrektur-Release
  ausdrücklich **kein neues Backup** gewünscht. Vorgeschriebene Owner-/Environment-
  Freigaben sowie Preflight-/Datenbank-Gates bleiben erforderlich.
- Alte strenge Leser kennen das neue optionale Snapshotfeld nicht. Nach ersten neuen
  Schreibvorgängen kein improvisierter Rückweg mit Snapshot-Manipulation; alte PDFs bleiben
  lesbar, neue erfordern diesen oder einen kompatiblen Anwendungsstand.
- Physischer Duplex-/Schneide-Proof bleibt eine Druckerprüfung bei 100 Prozent.
- Die synthetische Review-Datenbank war durch die Vorbereitung vorgewärmt. Keine Zusage
  zu beliebiger Parallelbelastung oder isolierten Provider-Kaltstarts; 60 Sekunden und
  20 MiB bleiben bestehen.
