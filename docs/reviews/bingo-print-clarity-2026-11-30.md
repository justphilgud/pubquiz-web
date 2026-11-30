# Bingo-Druck: Wildcard-Beschriftung, volle Bögen und eindeutige Dateinamen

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

## Noch offen

- PR-CI, ausdrücklich freigegebene isolierte Preview und deren gehostete 720-/840-Abnahme.
- Fachliche Abnahme und regulärer, geschützter Release. Der derzeitige Production-Stand
  enthält die neue Korrektur noch nicht. Keine neue Backup-Ausnahme aus älteren Releases
  ableiten; spätere Owner-/Environment-Freigaben bleiben erforderlich.
- Alte strenge Leser kennen das neue optionale Snapshotfeld nicht. Nach ersten neuen
  Schreibvorgängen kein improvisierter Rückweg mit Snapshot-Manipulation; alte PDFs bleiben
  lesbar, neue erfordern diesen oder einen kompatiblen Anwendungsstand.
- Physischer Duplex-/Schneide-Proof bleibt eine Druckerprüfung bei 100 Prozent.
