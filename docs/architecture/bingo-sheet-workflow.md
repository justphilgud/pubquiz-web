# Druckbögen und numerische Bingo-Kartencodes

Stand: 28.11.2026. Ergänzt und ersetzt die Mengen-/Codeabschnitte in
[bingo-evening-card-set.md](bingo-evening-card-set.md). Historische Sätze bleiben
in ihrer gespeicherten Version lesbar.

## Zweck und Ablauf

Der zentrale Bereich „Kartensatz für den Bingo-Abend“ enthält Papierformat,
Standardbögen, Rundenauswahl, individuelle Bögen, Wildcardbögen und Zusammenfassung.
Rundeninhalt wird im vorhandenen Runden-/Matchingeditor bearbeitet; die Verknüpfung
führt direkt zum jeweiligen Rundenblock. Keine zweite Inhaltsverwaltung.

1. SRA3 (320 × 450 mm, zwölf Karten) oder A4 (210 × 297 mm, vier Karten) wählen.
2. Ganze Standardbögen pro Runde festlegen; leere Einzelangabe übernimmt sie.
3. Runden auswählen und Wildcardbögen unabhängig festlegen.
4. Bögen, Karten und Duplexseiten prüfen; Planung speichern oder Satz vorbereiten.
5. Gespeicherten Satz wiederholt herunterladen. Downloads lesen ausschließlich.

Neue Eventanlage verwendet neun SRA3-Bögen (108 Karten) pro Runde als Vorgabe.
Die spätere Planung kann unabhängig geändert werden. Formatwechsel erhält die
Bogenanzahl und zeigt die neue Kartenanzahl vor einer ausdrücklichen Aktion.
Höchstens 999 neue Karten pro Runde/Wildcardbestand; damit maximal 83 SRA3- oder
249 A4-Bögen. Es werden keine zufälligen oder doppelten Füllkarten eingesetzt.
Überzählige bestehende Karten bleiben erhalten; ein Satz verwendet nur die
geplanten IDs. Fehlen Karten in einem bereits vorhandenen Bestand, fordert der
Writer ausdrücklich Zusatzbögen; er erzeugt sie nicht durch Lesen/Formatwechsel.

Plan v2 speichert `format`, `defaultSheets`, `rounds[].sheets`, `wildcardSheets`.
Satzmanifest v2 friert zusätzlich das Papierformat ein. V1-Kartenmengen und alte
Manifeste bleiben unverändert lesbar. Neue Schreibaktionen benötigen v2; veraltete
Formulare werden mit einer Aufforderung zum Neuladen abgewiesen. Die UI zeigt bei alten Planungen einen sichtbar
benannten Vorschlag für volle Bögen; erst Speichern/Vorbereiten übernimmt ihn.

## Unverändertes abgenommenes Druckdesign

| Eigenschaft | SRA3 | A4 |
| --- | --- | --- |
| Karten pro Bogen | 12 (3 × 4) | 4 (2 × 2) |
| Endformat je Karte | 92,5 × 92,5 mm | 92,5 × 92,5 mm |
| Abstand innen | 0 mm, gemeinsame Schnittkante | 0 mm, gemeinsame Schnittkante |
| Anschnitt | 3 mm außen um den Kartenblock | 3 mm außen um den Kartenblock |
| Schnittachsen / Außenmarken | 4 vertikal + 5 horizontal / 18 | 3 vertikal + 3 horizontal / 12 |
| Duplex | lange Kante, Spalten gespiegelt | lange Kante, Spalten gespiegelt |
| Papierfläche | beide Seiten vollständig eingefärbt | beide Seiten vollständig eingefärbt |

Bewusste Konfliktentscheidung: Der erneut beigefügte Auftrag nennt umlaufenden
Einzelanschnitt. Die zuletzt ausdrücklich abgenommene gemeinsame Innenkante ohne
Zwischensteg bleibt verbindlich. Separate innere Anschnittstreifen sind damit nicht
kombinierbar. Beide Logos, Phil Gud in Farbe, sieben Farben, Wildkart-Kopfzeile und
dunkelblaue Wildcard bleiben erhalten. Keine Skalierung der Einzelkarten.

## Identität, Persistenz und Invarianten

Neue Karten erhalten zusätzlich zum unveränderten internen BG-Code einen
öffentlichen Code `JJ-MM-A-RR-NNN`, etwa `26-12-1-01-001`; Wildcards nutzen `RR=00`.
`public_code` ist nullable, eindeutig und unterliegt der vorhandenen Kartenimmutable-
Sperre. Historische Karten bekommen keinen Backfill und behalten ihre Kennungen.
Alle Anzeige-/PDF-/Suchpfade bevorzugen den neuen Code, wenn vorhanden.

`bingo_code_evenings` reserviert einmalig Monat/Jahr aus dem Abenddatum und eine
freie Monatsnummer 1–9. Ein monatlicher Advisory-Lock serialisiert konkurrierende
Abende; UNIQUE schützt zusätzlich. Nummer 10 wird verständlich abgewiesen.
Datum fehlt oder liegt außerhalb 2000–2099: neue Erzeugung wird erklärt gesperrt.
Nach reservierten Codes muss der Monat zum ursprünglichen Namespace passen.

`bingo_code_rounds` bindet den Rundenteil dauerhaft an die Runden-UUID, unabhängig
von späterer Reihenfolge. Neue Karten zählen je Namespace fortlaufend bis 999,
auch über atomar aufgeteilte Serien und Zusatzschritte. Die bestehende Spielzeilen-
Sperre serialisiert Erzeugungen. Datenbanktrigger prüfen die Zuordnung neuer
öffentlicher Kennungen zum Abend und zur Ursprungsrunde. Bestehende UUIDs,
BG-Kennungen, Layouts, Druckstände und Laufjournale werden nicht umgeschrieben.

## Kartenprüfung

Der Moderator sieht getrennte vorausgefüllte Felder für Jahr, Monat, Abend und
Runde; er gibt nur die drei Ziffern ein. „Wildcard prüfen“ setzt Runde 00.
„Alte / vollständige Kennung eingeben“ erhält den bisherigen Suchweg. Rundewechsel
setzt den Prüfbereich zurück. Erfolgreiche Prüfungen leeren die Nummer und geben
den Fokus zurück. Fehler behalten die Eingabe; Pending sperrt Doppelanfragen.

Wildcards werden weiterhin mit dem Inhalt der letzten Runde erzeugt und bleiben
unveränderlich an deren Bestand gebunden. Ihre Prüfung in einer anderen Runde
ist möglich, wenn der eingefrorene vollständige Karteninhalt exakt zur eingefrorenen
aktuellen Runde passt. Bei Musik wird die unveränderliche Matchingfassung geladen;
verschiedene Inhalte oder Publikationskonfigurationen werden konservativ abgewiesen.
Die Prüfung speichert die aktuelle Runde im vorhandenen Prüfjournal, verändert
keine Deckzuordnung und bestätigt keinen Gewinn. Normale Fremdrundenkarten bleiben
abgewiesen. Gewinnentscheidungen bleiben ausdrücklich beim Moderator.

## Migration, Schutz und Tests

Additive Migration `20261128190000_bingo_numeric_card_codes`; keine alten Werte
werden geändert. Der Feature-PR enthält die enge Planart `BINGO_SHEET_CODES`,
exakte SQL-/Schema-/Manifestprüfsummen, isolierten Delta-/Bestands-/Constraint-/
Transaktionsrückwegtest sowie die exakten Backup-Routine-/Triggerreferenzen.
Unbekannte Planarten und manipulierte Bytes bleiben gesperrt. Bestehende Release-
Freigaben, Reader-Rechte und Environment-Gates bleiben erhalten.

Regressionen: `cardSetSheets.test.ts`, reale A4-/SRA3-Vektoren in
`cardSetPdf.test.ts`, `bingo-sheet-ui.browser.test.ts`, vollständige isolierte
PostgreSQL-Abnahme inklusive gemischter Rundentypen, wiederholter Downloads,
Formatwechsel, numerischer Auflösung und inkompatibler Wildcard; dazu eigener
`bingo-sheet-code.integration.test.ts` und Release-Plan-Manipulationstests.
Physischer Druck-/Duplex-/Schneide-Proof bleibt eine Geräteprüfung.
