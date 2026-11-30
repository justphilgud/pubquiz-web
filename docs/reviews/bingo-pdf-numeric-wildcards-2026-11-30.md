# Gesamt-PDF und Zahlen-Wildcards – technische Abnahme

Auftrag: separater PR mit Tests und isolierter Preview. Kein Merge, kein Production-
Deployment und keine Änderungen an produktiven Karten, Ziehungen oder Bewertungen.
Preview-Nutzung der bestehenden synthetischen Datenbank, branchbezogener Variablen
und des bestehenden Automation-Headers ist vom Benutzer ausdrücklich freigegeben.

**Technische Preview-Abnahme bestanden.**
[PR #205](https://github.com/justphilgud/pubquiz-web/pull/205) bleibt offen.
[Preview mit synthetischem Abend](https://pubquiz-n5j0haeli-just-phil-gud.vercel.app/bingo/8586776d-58af-4c2c-b043-144a54084cfe/karten#abendkartensatz).
Plattformschutz und App-Anmeldung bleiben aktiv.

Gehosteter Commit: `d32a4134f1e28b88602a1ac9540684856fcda128`.
Alle 26 PR-Checks dieses Stands grün; [CI](https://github.com/justphilgud/pubquiz-web/actions/runs/46374781047),
[geschützter Preview-Lauf einschließlich Abnahme](https://github.com/justphilgud/pubquiz-web/actions/runs/46376138201)
erfolgreich. Nachträglich werden ausschließlich dieser Bericht und seine Nachweise
ergänzt; die geprüfte Anwendung bleibt bytegleich. Die jeweils neuesten Checks sind
im PR sichtbar. Dafür wird kein weiterer identischer Vercel-Build erzeugt.

## Verhalten

- Die bisherigen Dateien enthalten keine Wildcards: Die gespeicherte Menge war null.
- Neue Zahlen-Wildcards sind ein eigener Bestand mit frei wählbarer Kartenanzahl,
  beispielsweise 120. Sie gelten im selben Abend in allen Zahlenrunden, niemals in
  Themenrunden. Bestehende Letztrunden-Wildcards werden nicht umgedeutet.
- 720 reguläre Karten plus 120 Wildcards ergeben 840 Karten, 70 SRA3-Duplex-Bögen
  und 140 PDF-Seiten. Die Wildcards stehen am Ende.
- Vollständige PDF-Erzeugung und Validierung erfolgen vor der blockweisen Auslieferung;
  kein neuer Kartensatz beim Download, keine öffentliche Ablage und keine zusätzliche
  Datenbank- oder Medienabhängigkeit. Bestehende Limits bleiben erhalten.

## Bedienung und Architektur

Im Abend unter **Karten → Abendkartensatz** steht der eigene Abschnitt
**Wildcards für alle Zahlenrunden**. Dort beispielsweise **120** Karten eintragen,
Plan speichern und den Satz vorbereiten. Das sind zehn zusätzliche SRA3-Duplex-Bögen.
Auch andere Mengen wie 13 sind möglich; der letzte Bogen enthält dann freie Plätze.
Zusatzkarten werden ausdrücklich mit einer eigenen Mengenangabe erzeugt. Das
Herunterladen eines vorhandenen Drucksatzes erzeugt dagegen keine neuen Karten.

`CardSetPanel.tsx` bleibt für Formulare und Rückmeldungen zuständig. Mengen,
Gültigkeit, Versionsverträglichkeit und Persistenz bleiben in den bestehenden
Vorbereitungs-/Live-Modulen. `pdfDownload.ts` übernimmt ausschließlich die private,
blockweise HTTP-Auslieferung. Der bestehende Zeichner erzeugt weiterhin zuerst
ein vollständiges, validiertes PDF; wiederverwendete Vektorglyphen und einmalige
Begriffseinpassung reduzieren seine Arbeit. Die Datenbankabfrage lädt pro Karte nur
die tatsächlich benötigten Serienfelder statt wiederholter großer Druck-Snapshots.
Es gibt keine neue Abhängigkeit, keinen öffentlichen Dateispeicher und keinen
Hintergrunddienst.

Wesentliche geänderte Dateien: `app/bingo/preparation/CardSetPanel.tsx`,
`cardSet.ts`, `cardSetRepository.server.ts`, `cardSetPdf.server.ts`,
`pdfDrawing.server.ts`, `pdfReference.server.ts`, `pdfDownload.ts`, die zugehörige
`karten/kartensatz-pdf/route.ts`, Vorbereitungs-/Live-/Matching-Repositories,
`prisma/schema.prisma` und die additive Migration. Spezifikationen:
[Abendkartensatz](../architecture/bingo-evening-card-set.md) und
[Matching](../architecture/bingo-matching.md). Releaseplan und enge Validatoren
liegen im selben Feature-PR; kein zusätzlicher Operations-PR.

## Geprüfte Regressionen

| Prüfung | Ergebnis |
| --- | --- |
| TypeScript | erfolgreich |
| ESLint für geänderte Dateien | erfolgreich; bestehende globale Lint-Schulden separat informativ |
| Echte PostgreSQL-Integration | Rechte, Lifecycle, Druck-Snapshots, Wiederherstellung und numerische Wildcards erfolgreich |
| Numerische Gültigkeit | Dieselbe Karte in zwei Zahlenrunden akzeptiert, in Themenrunde abgewiesen |
| Medien nach dem Druck | Echte gespeicherte synthetische Audiodatei nachträglich zugeordnet; IDs, Prüfcodes und Zahlenbelegung unverändert; Umbenennen gedruckter Begriffe bleibt gesperrt |
| Legacy-Verträglichkeit | 12 alte Letztrunden- und 13 neue Zahlen-Wildcards gleichzeitig; 25 eindeutige Codes; alte IDs/Codes/Belegungen unverändert |
| Mengen und UI | 120 und 13 exakt, Teilbogenberechnung, gespeicherter Plan V3, sichtbarer Themenausschluss, keine horizontale Überbreite |
| PDF-Auslieferung | Private/no-store, 64-KiB-Blöcke, große Antwort bytegleich, vorhandene Authentifizierung bleibt aktiv |
| Druck | 720 Karten/120 Seiten und 840 Karten/140 Seiten; SRA3 320 × 450 mm, Wildcards am Ende; volle Hintergründe, LOVD und farbiges Phil-Gud-Logo |
| Migration | Exakter Delta-Test auf verworfener lokaler Datenbank, Constraints, alte Leser, Rückrollen vor neuen Schreibvorgängen erfolgreich |

Der bestehende Sonderbingo-Browsertest las die Chrome-Endpunktdatei gelegentlich
vor dem vollständigen Schreiben. Er verwendet jetzt den vorhandenen geprüften
Wartehelfer; fachliche Assertions und Schutzgrenzen bleiben erhalten.

## Messungen

Alle Karten stammen für diese Prüfung aus **synthetischen** Beständen. Die gehostete
Prüfung verwendet den echten authentifizierten Download-Endpunkt, prüft PDF-Typ,
Cache-Header, Seitenzahl, Dateigröße und SHA-256 und speichert die vollständigen Bytes.
Die Review-Datenbank ist durch die Fixture-Vorbereitung bereits vorgewärmt.

| Umgebung | Karten | Dauer | Dateigröße | Seiten |
| --- | ---: | ---: | ---: | ---: |
| Lokaler echter Repository-/V4-/LOVD-/Oswald-Pfad | 720 | 8.795 ms | 12.927.065 Bytes | 120 |
| Lokaler echter Repository-/V4-/LOVD-/Oswald-Pfad | 840 | 9.535 ms | 14.665.840 Bytes | 140 |
| Vercel, Commit `dace0701`, Lauf `46373829063` | 720 | 17.508 ms | 12.929.966 Bytes | 120 |
| Vercel, Commit `dace0701`, Lauf `46373829063` | 840 | 16.050 ms | 14.668.589 Bytes | 140 |
| Vercel, abschließender Commit `d32a4134`, Lauf `46376138201` | 720 | 21.113 ms | 12.893.985 Bytes | 120 |
| Vercel, abschließender Commit `d32a4134`, Lauf `46376138201` | 840 | 15.786 ms | 14.633.147 Bytes | 140 |

Beide gehosteten Downloads gelangen vollständig. Dieser Lauf blieb trotzdem rot:
Der Browser meldete während LOGIN `Connection closed` aus dem RSC-Client. Der Test
navigierte sofort nach dem Login erneut per CDP und konnte die laufende Redirect-
Antwort abbrechen. Der korrigierte Test verwendet den bereits vorhandenen sicheren
Login-Callback direkt zur Kartenansicht und wartet dort auf die bedienbare Oberfläche.
Er unterdrückt keine Browserfehler. Lokal bestanden danach beide HTTP-Downloads
(12.926/12.406 ms) ohne Browserfehler. Auch der abschließende gehostete Lauf bestand
mit `status=PASS` und `browserErrors=[]`. Damit ist die Diagnose eines durch die
zusätzliche Testnavigation verursachten Abbruchs bestätigt; keine App-Loginänderung.

Vollständiger maschinenlesbarer [Abnahmebericht](assets/bingo-pdf-numeric-wildcards/hosted-report.json).
SHA-256 der tatsächlichen Downloads:

- 720: `73e76003c578e121c90f8253681d91b1eda862f469a04a71b0c56a30a48fb474`
- 840: `873d1a6c8e5b160f98928208b25642a33b72acb71ce9fc68f7d791883f94195e`

Die vollständigen synthetischen PDFs liegen im kurzlebigen Workflow-Artefakt,
nicht im Git-Repository. Die Dateien des echten Abends wurden nicht überschrieben.

## Sichtprüfung der tatsächlichen Preview

Die Eingabe ist nach vollständiger Anmeldung bedienbar. 120 zusätzliche Karten,
Themenausschluss sowie insgesamt 840 Karten / 140 Seiten / 70 Duplex-Bögen sind sichtbar:

![Bedienbare Wildcard-Planung mit 120 Karten](assets/bingo-pdf-numeric-wildcards/wildcard-planner.png)

Aus den vollständig heruntergeladenen PDFs mit Poppler gerendert und visuell geprüft:
Themenkarte unverändert lesbar, Zahlen-Wildcards mit eigener numerischer Belegung,
Rückseite vollständig dunkelblau mit LOVD, farbigem Phil Gud und Code 00.

![Themenvorderseite, PDF-Seite 41](assets/bingo-pdf-numeric-wildcards/theme-front.png)

![Wildcard-Vorderseite, PDF-Seite 121](assets/bingo-pdf-numeric-wildcards/wildcard-front.png)

![Wildcard-Rückseite, PDF-Seite 122](assets/bingo-pdf-numeric-wildcards/wildcard-back.png)

## Migration und Rückweg

85. Migration ergänzt einen Gültigkeitstyp mit Default `FINAL`; Karten, Codes,
Druckstände und alte Zuordnungen bleiben unverändert. Zwei Triggerfunktionen werden
exakt erweitert, nicht deaktiviert. Die Backup-Sicherheitsprüfung akzeptiert weiterhin
nur vollständige bekannte Funktionsfassungen. Der enge Plan enthält die Production-
Basis `458567cfdd2bb96cedf8dba177189a6031b677b6`, vollständige Migrationsprüfsummen
und Schema-Hash. Keine separate Operationsregistrierung.

Ein Rückweg wird isoliert mit einem Transaktions-Rollback vor neuen Schreibvorgängen
geprüft. Nach dem Anlegen neuer Zahlen-Wildcards darf ein alter Anwendungsstand deren
neuen Typ nicht bedienen; kein improvisiertes Entfernen der Spalte oder Umdeuten von
Karten. Vor einem später ausdrücklich freigegebenen Production-Release muss dessen
Backup-/Wiederherstellungsentscheidung erneut nach dem regulären Verfahren erfolgen.

## Offene Grenzen

- Technische Abnahme abgeschlossen; fachliche Freigabe, Merge und Production-Veröffentlichung
  sind nicht Teil dieses Auftrags.
- Die unveränderten Grenzen von 60 Sekunden und 20 MiB bleiben bestehen. Die Messungen
  belegen die geprüften 720-/840-Sätze, keine beliebige Menge oder Parallelbelastung.
- Kein belegter Provider-Kaltstart: Die synthetische Datenbank wurde zuvor vorbereitet.
- Die Druckerregistrierung braucht einen physischen Duplex-Test bei 100 Prozent.
- In Production wurden weder Wildcards angelegt noch vorhandene Karten oder Bewertungen
  verändert. Die alten Druckdateien enthalten weiterhin null Wildcards. Eine spätere
  Freigabe und Veröffentlichung ist ein eigener Schritt.
