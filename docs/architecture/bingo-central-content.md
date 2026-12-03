# Zentraler Bingo-Content

## Zweck und verbindlicher Vertrag

`bingo_round_templates` ist die führende Definition einschließlich 90 gespeicherter
Positionen (gespielt werden 001–075), Kartenbegriffe, Quellen und Wiedergabeparameter.
Dieser Vertrag ersetzt ausdrücklich die frühere unabhängige Vorlagenkopie aus
`bingo-matching.md`. Zuordnungen sind Referenzen, keine zweite redaktionelle Quelle.

## Persistenz, Rechte und Zustände

`bingo_content_assignments` verbindet Definition, Abend und optional Runde. Pro
Runde darf nur eine aktive Definition bestehen; eine zusätzliche reine
Abendzuordnung ist möglich. Entfernte Verweise werden mit `detached_at` erhalten.
Eine ausdrücklich entfernte unbenutzte Runde löst ihren Rundenschlüssel, ohne die
Content-Definition zu löschen. Karten und Laufhistorie verhindern das Entfernen.

Zentrale Änderungen materialisieren dieselbe Revision atomar in allen aktiven,
noch nicht gestarteten, nicht archivierten Zielrunden. `term_snapshot` ist dort
kontrollierte Materialisierung; der Rundeneditor verweist auf Content. Historische
und gestartete Runden behalten ihre eingefrorene Fassung. Immutable Term-Sets und
Assets bleiben erhalten. Medien werden referenziert, nicht je Ziel kopiert.
Assetzugriff benötigt aktuelle Zielabend-Berechtigung und entweder eigenen
Asset-Kontext oder eine vorhandene unveränderliche Zielabendfassung mit genau
jener Asset-ID. Neue Quellen in einer anderen Reihe benötigen deren Freigabe. Dabei zählt die
vollständige Quellrevision: dieselbe Fragen-ID autorisiert keine neue Fassung.

Neue Definitionen brauchen keinen echten Abend: eine verborgene technische
Medienablage pro Reihe ist kein Zuordnungsziel, kein öffentlicher Termin und kein
Eintrag der Abendübersicht. Bestehende Quellenkontexte bleiben erhalten.

Schreibvorgänge prüfen aktuelle Rechte, Revisionen und Zielzugehörigkeit. Belegte
Runden werden nicht überschrieben. Neuer Standard: direkte Mehrfachcheckboxen in
Content-Übersicht und Detailansicht; die frühere Rundenauswahl entfällt dort.
Abendverweise erscheinen automatisch unter dem Outro in „Nicht im Ablauf“.
Ausdrückliche Platzierung/Reihenfolge/Rücknahme mit DnD oder Positionsauswahl
beschreibt [Binglöckchen-Vorbereitung](bingloeckchen-preparation.md).
Zusätzliche Spiel-Sperren werden mit NOWAIT genommen, damit die bestehende
Spiel→Reihen-Sperrreihenfolge nicht durch blockierendes Warten umgekehrt wird.
Konflikte rollen vollständig zurück und behalten den Browserentwurf.

## Duplizieren und Umordnen

Eine Kopie erhält neue UUID, neuen Namen und alle Inhalte/Parameter, aber keine
Zuordnungen, Karten, Codes oder Laufdaten. Medien und Quizfragen werden gemeinsam
referenziert; ihre Bearbeitung betrifft weiterhin die gemeinsame Quelle. Eine
Request-UUID verhindert versehentliche Wiederholung; andere Parameter unter
derselben Kennung werden abgewiesen. Die Kopie ist unabhängig bearbeitbar.

Native Drag-Handles sowie Quelle/Ziel-Selects tauschen vollständige Inhalte an
festen Zahlen; ein leeres Ziel bedeutet Verschieben und Leeren der Quelle. Keine
Verschiebung dazwischenliegender Zahlen. Auch inaktive Alternativwerte reisen mit.
Undo und Verwerfen schreiben nicht; erst Speichern persistiert mit CAS. Abgeleitete
Antwort-Caches werden invalidiert. Bei Karten/Historie zeigt die UI vorab den
Hinweis zum Duplizieren. Der Server vergleicht alle tatsächlich gedruckten Begriffe
und blockiert inkompatible Änderungen unabhängig von der UI.

## Archivierung

`game_drafts.archived_at` ist getrennt von öffentlicher Freigabe. Archivierte Abende
werden aus Standardliste und neuen Zuordnungszielen entfernt; alte Zuordnungen,
Karten und Historie bleiben sichtbar bzw. abrufbar. Wiederherstellen setzt nur das
Archivdatum zurück. Laufende/pausierte Durchläufe müssen vorher regulär enden.
Die bestehende PubQuiz-Regel wird übernommen: archivierte Termine entfallen aus
öffentlichen Feeds; explizite Absagen werden gesondert als CANCELLED veröffentlicht.

## Film-und-Musik-Konsolidierung

Vorbereitung, keine automatische produktive Bereinigung. Lesend bestätigte Basis:
Production `d7e43f0e649168e80e568df0d5f861a5b9b88e0e`, Abend
`d24b58b0-60cf-4fe2-9a0f-7c2a614dda08`, Runde
`a4261527-d397-458b-b39b-4306feef0daf`, zentrale Definition
`120d79f4-6888-4c1a-bc83-2418dca84fd0` Revision 2.
Alle 75 Begriffe abgeglichen. Einziger Konflikt 038: gedruckt
„I Wanna Dance with Somebody“, zentral bisher Langform mit „(Who Loves Me)“.
Nutzer hat die gedruckte Kurzform für Vorbereitung/Preview ausdrücklich bestätigt.
Die vollständige Quizlösung bleibt unverändert. Weihnachten wird nicht bereinigt.

Sollgruppen: 001–010 `music_original_audio`, 011–020 `music_reverse_audio`,
021–030 `question_audio` (fertige 8-Bit-Aufnahmen), 031–045 SPEECH,
046–060 ausschließlich `pixel_stage_2_image`, 061–075 SPEECH. Bereits gespeicherte
Sprache/Stimme/Geschwindigkeit bleiben identisch; fehlende individuelle Angaben
verwenden weiterhin den bestehenden niederländischen Standard 1,2.

Der nicht öffentlich exponierte Konsolidierungsadapter prüft Rundenschlüssel,
Quellkontext, zentrale CAS-Revision, beide kanonischen Hashes, sämtliche Gruppen
und den exakt bestätigten Konflikt. Er übernimmt die korrekte Runde in Content
und legt den Verweis an; die korrekte Runde, Fragen, Medien und Karten werden
nicht geschrieben. Idempotenter Wiederaufruf bestätigt den Zielstand. Die alte
Content-Fassung bleibt als unveränderliche Version erhalten. Rollback benötigt
exakte Receipt/Hashes/Revision und unveränderte Zuordnung; sonst manueller Review.
Keine Bereinigung wird automatisch beim Upgrade ausgeführt.

## Migration und Rückweg

`20261203100000_bingo_central_content`: zwei neue Tabellen, drei additive Spalten,
Fremdschlüssel/Checks und begrenzte Unique-Indizes; kein Backfill. Feature-Plan
`BINGO_CENTRAL_CONTENT` im selben PR bindet exakte Basis, SQL und Modellhash.
Bestehende geschützte CI-/Environment-Freigaben bleiben erhalten.
Die Preview-Konfiguration meldet bei Fehlern nur feste Prüfschrittkennungen und
HTTP-Statuscodes; Assertion-Werte und Secret-Inhalte werden nie protokolliert.
Für exakt `codex/bingo-central-content` ist seit 03.12.2026 ein neues zufälliges,
branchbezogenes Preview-AUTH_SECRET ausdrücklich genehmigt. Die administrative
Konfiguration erzeugt es einmalig aus 48 kryptografischen Zufallsbytes, speichert
es als sensitive ausschließlich für Preview und erhält es bei Wiederaufrufen.
Andere Secrets werden dafür weder gelesen noch entschlüsselt oder rotiert.
Vor Nutzung ist ein DDL-Rückweg möglich; bei Zuordnungen, Veröffentlichung,
Archivierung, technischen Ablagen oder Duplikaten blockiert der geprüfte Rückweg.
Keine Nutzerdaten zur Erzwingung eines Rollbacks löschen. Ein späterer Rückweg
braucht einen neuen geprüften Plan bzw. eine Vorwärtskorrektur.

Kein Production-Backup oder Production-Dump. Nur die ausdrücklich genehmigten
bestehenden synthetischen lokalen/CI-Dump-/Restore-Proben laufen unverändert.

## Regressionen

- `moveEntry.test.ts`: vollständige Feldübertragung, feste Nummern, Leeren/Swap.
- `consolidation.test.ts`: alle Gruppen, Pixel-Stufe 2, bestätigter Konflikt 038.
- `MatchingEditor.central.browser.test.ts`: echte Chrome-Drag-Events, Zielwahl,
  Undo, Verwerfen, explizites Speichern und Drucksperre.
- `bingo-central-content.acceptance.ts` im bestehenden PostgreSQL-Harness:
  technische Ablage, Mehrfach-/Abendzuordnung, Rechte/CAS, Duplizieren, Reload,
  Archiv/Restore, serverseitiger Druckschutz, vollständige alte Karten/History.
- Exakter PostgreSQL-17-Delta-/Rollbacktest im bestehenden CI-Job; unbekannte
  SQL-/Schema-/Manifeständerungen bleiben gesperrt.


### Abnahme-Artefakte

Die isolierte Hosted-Abnahme legt ihren unveränderlichen `report.json`, Fixture-IDs,
Karten-/Druckschutzbestätigung und Desktop-/Mobilbilder als GitHub-Actions-Artefakt
`bingo-central-acceptance` ab. Dort wird auch die vorbereitete Film-und-Musik-
Konsolidierung einschließlich idempotentem Rückweg ausschließlich synthetisch
geprüft. Der aktuelle PR-Bericht verlinkt den konkreten Lauf und die Preview.
Der Draft-Status entfällt erst nach erfolgreicher gehosteter Prüfung.

Die QR-Regressionsprüfung rendert die echte Phil-Gud-Folie mit Originalschrift,
decodiert die Pixel beider SVG-QRs mit der ausdrücklich genehmigten reinen
Testabhängigkeit `jsqr` und schreibt Ziele/Origin sowie Screenshot. Im Preview-Lauf
wird die echte Deployment-Origin eingesetzt; die Hosted-Prüfung ruft zusätzlich
die dahinterliegenden ICS-Endpunkte ab. Keine produktive URL wird im Preview
fest eingetragen.
