# Bingo-Abendkartensatz und SRA3-Sammeldruck

## Bedienpräzisierung 30.11.2026: volle Wildcard-Bögen und eindeutige Drucksätze

Die jüngste Nutzerentscheidung ersetzt die zuvor angebotene freie Wildcard-Kartenmenge
in der **Bedienoberfläche**: Neue Planungen und Zusatzbestellungen verwenden wie die
Runden ausschließlich ganze Druckbögen. Zehn SRA3-Bögen sind 120 Karten, zehn A4-Bögen
40 Karten. Ein Formatwechsel erhält die Bogenanzahl und zeigt die neue Kartenmenge vor
einer ausdrücklichen Speicher-/Vorbereitungsaktion. Gebrochene Bogenmengen sind gesperrt.
Eine alte V3-Planung mit Teilbogen erhält einen ausdrücklich benannten Vorschlag zum
nächsten vollen Bogen; Lesen schreibt nichts. Überschreitet der Vorschlag 999 Karten,
muss der Nutzer eine zulässige Bogenmenge wählen. V1-/V2-/V3-Manifeste einschließlich
historischer Teilbögen bleiben unverändert lesbar; die persistierte V3-Kartenmenge
und die Wildcard-Gültigkeit werden nicht durch einen neuen Speichertyp ersetzt.

„Druckbögen für Wildcards“ ist die gewünschte Gesamtmenge im nächsten Satz. Der
aufklappbare Bereich „Weitere Wildcards nachbestellen“ enthält ausdrücklich zusätzliche
Bögen für den Bestand und erklärt den Unterschied zur Gesamtmenge. Er verändert diese
nicht automatisch. Vorhandene Karten werden nicht gelöscht oder neu erzeugt.

Gespeicherte Kartensätze zeigen die eingefrorenen Rundennamen und Mengen sowie einen
separaten Wildcard-Abschnitt. Ihre Angaben kommen ausschließlich aus dem unveränderlichen
Manifest, niemals aus heutigen Rundennamen oder der aktuellen Planung. Der Downloadname
enthält Abendtitel, enthaltene Rundennummern, gegebenenfalls Wildcard-Menge, Gesamtzahl,
Papierformat und eine kurze eindeutige Drucksatzreferenz. Er wird auf sichere ASCII-
Dateizeichen begrenzt und steht identisch im Downloadlink und HTTP-Dateinamen. PDF-Bytes,
MIME-Typ, Authentifizierung, private/no-store und Streaminggrenzen bleiben erhalten.

Die Nutzerkorrektur **„Wildcard“ mit C und D** ersetzt bei neuen Druckständen die frühere
Rückseitenbeschriftung „Wildkart“. Ein optionales, streng auf den Literalwert `Wildcard`
begrenztes `wildcardHeading` im V3-/V4-Drucksnapshot friert dies ein. Fehlt das Feld,
bleibt die historische Beschriftung erhalten. Nur explizites Vorbereiten eines neuen
Drucksatzes nimmt die korrigierte Fassung auf und kann dazu bestehende Karten mit
denselben IDs, Zahlenbelegungen und Codes wiederverwenden. Downloads ändern weder alte
Snapshots noch Beschriftungen bestehender Sätze. Bei einem Rückweg auf alten Code
dürfen neue Snapshots mit diesem Zusatz nicht still umgeschrieben werden; alte strenge
Leser kennen ihn nicht. Keine neue Schema-Migration und keine automatische Promotion.

`CardSetPanel` behält Formzustand und Aktionen. `cardSetPresentation.ts` hält die reine
Bogenumrechnung und die Projektion der eingefrorenen Drucksatzangaben. Der Reader gibt
nur die knappen Beschreibungen weiter, keine zusätzlichen Asset-Bytes; der PDF-Pfad liest
wie bisher genau einmal unter Autorisierung und READ ONLY. Druckrendering und Transport
bleiben getrennt. Tests prüfen SRA3/A4, Formatwechsel, ungültige Bruchteile, historische
Teilbögen, tatsächliche CMap-/Textausgabe beider PDF-Renderer, unveränderte Legacy-Texte,
eingefrorene Namen, sichere Header und echte PostgreSQL-Lese-/Schreibpfade.

Stand: 28.11.2026. Ergänzt die bestehende [Vorbereitung](bingo-preparation.md),
[SRA3-Ausgabe](bingo-sra3.md) und den [Abendablauf](bingo-evening-dramaturgy.md).
Der bisherige Abenddruck und alle gespeicherten Einzelserien bleiben verfügbar.

## Zweck und Bedienung

`/bingo/<id>/karten#abendkartensatz` ist der zentrale Einstieg. Alle bis zu zehn
Runden erscheinen in ihrer Abend-Reihenfolge, unabhängig von Zahlen-/Themeninhalten.
Bei Neuanlage wird die Standardmenge (1–1000, Vorgabe 100) mit den Runden atomar
gespeichert. Historische Abende erhalten beim Lesen dieselbe Vorgabe, ohne Backfill.
Ein leeres Mengenfeld übernimmt den Standard; eine eigene Menge überschreibt nur
diese Runde. Abgewählte Runden bleiben erhalten und werden weder erzeugt noch gedruckt.
Wildcards haben unabhängig davon eine Menge von 0–1000.

| Aktion | Wirkung auf Bestand | Wirkung auf Druck |
| --- | --- | --- |
| Auswahl/Mengen bearbeiten | Keine | Noch kein gespeicherter Satz |
| Auswahl und Mengen speichern | Keine | Planung revisioniert gespeichert |
| Kartensatz vorbereiten, Bestand leer | Erstmalige Erzeugung für ausgewählte Abschnitte | Unveränderliches Manifest |
| Kartensatz vorbereiten, Bestand ausreichend | Bestehende Karten wiederverwenden | Dieselben stabil ausgewählten IDs |
| Bestand vorhanden, Menge zu klein | Sperre mit konkreter Fehlmenge | Kein unvollständiger Satz |
| Zusatzkarten erzeugen | Ausschließlich ausdrücklich angeforderte Zusatzmenge | Alte Manifeste unverändert |
| PDF herunterladen / Vorschau | Nur lesen | Gefrorene IDs und Druckstände |

Weniger geplante Karten wählt die ersten N Karten in stabiler Bestandsreihenfolge
(Serien-Anlagezeit, Serien-ID, Kartenordinal). Überzählige Karten werden weder
gelöscht noch neu zugeordnet. Nicht mehr zugeordnete alte Serien werden nicht als
leerer Bestand verschwiegen: Wiederzuordnung oder ausdrücklicher Zusatzschritt.
Die Zusatzmenge erhöht den Bestand, nicht eigenmächtig die gewünschte Druckmenge.

## Wildcards und Spielzuordnung

Wildcards sind eigenständige, unveränderliche Serien im vorhandenen Kartenmodell.
Sie verwenden das eingefrorene Zahlen-/Themenmapping der tatsächlichen letzten
Runde, auch wenn diese vom normalen Druck abgewählt ist. Die Druckbarkeit aller
75 Begriffe wird mit den bestehenden V3-/V4-Prüfungen vor Abschluss geprüft.
Fehlende Runde, ungültige oder nicht passende Inhalte verhindern die gesamte Aktion.

Die öffentliche Kennung lautet `WC-<Serienbuchstaben>-<Ordinal>`, beispielsweise
`WC-C-001`. Das normale `C-001` löst diese Karte ausdrücklich nicht auf. Die interne
unveränderte UUID/BG-Identität bleibt erhalten; bestehende normale Kurzkennungen
ändern sich nicht. Export, Kartenliste, Moderation und eingefrorene Deckanzeige
verwenden denselben Formatter. Die Rückseite verwendet STELP-Dunkelblau (`#062C3D`) aus der bestätigten
Sieben-Farben-Palette. Wie bei den Rundenkarten stehen LOVD und Phil Gud darauf,
Phil Gud immer im farbigen Original. Oben steht „Wildkart“ statt der Rundennummer, der WC-Code bleibt erhalten;
auf ausdrücklichen Nutzerwunsch gibt es keine zusätzlichen Texte „WILDCARD“ oder
„Nur in der letzten Runde“ auf der Karte.
Ein individuelles Umgestalten dieser neuen Serien ist gesperrt.

Die Datenbank verhindert Fremdrunden-Zuordnungen. Nach angelegten Wildcards bleibt
deren Ziel die letzte Runde; eine neue Runde dahinter oder eine entsprechende
Umsortierung wird verständlich abgewiesen. Andere Runden dürfen untereinander
verschoben werden. Dies verhindert eine nachträgliche Umdeutung gedruckter Karten.
Bestehende Lauf-Mitgliedschaften und die Gewinn-/Ziehungsregeln bleiben maßgeblich.
Ein laufender Abend oder bereits verwendete Zielrunde sperrt neue Karten im neuen
Sammelpfad; gespeicherte Sätze bleiben lesbar.

## Persistenz und Zuständigkeiten

- `bingo_card_set_settings`: eine aktuelle, streng validierte Planung je Abend.
- `bingo_evening_card_sets`: unveränderliches Manifest mit geordneten Abschnitten,
  Karten-UUIDs und vollständigen gefrorenen Druck-Snapshots; Anfrage-ID/Hash für Retry.
- `bingo_wildcard_series`: unveränderliche Zuordnung Serie/Abend/letzte Runde mit
  zusammengesetzten Fremdschlüsseln und verzögert geprüfter Letztrunden-Invariante.

`cardSet.ts` hält Mengen-/Auswahlregeln, `cardSetManifest.ts` die gespeicherte Form.
`cardSetRead.server.ts` liest Bestand/Planung ohne Asset-Ingestion. Der Writer nutzt
frische bestehende Autorisierung, Spiel-Lock, Serienprüfung und Vorbereitungs-CAS.
Er delegiert Erzeugung und Druck-Snapshot-Aufnahme an die bestehenden Funktionen;
neue parallele Karten- oder Zufallslogik gibt es nicht. Fehler rollen die gesamte
Transaktion zurück. Wiederholte Erzeugungsanfragen werden vor CAS, nach erneuter
Autorisierung, auf denselben Hash geprüft. Archive bleiben lesend zugänglich.

Der PDF-Endpunkt hat einen getrennten Read-only-Importgraphen und eine
`REPEATABLE READ`-Transaktion. Er liest alle Manifest-Karten und prüft Integrität,
Abend- und Wildcard-Zuordnung. Spätere Quellassets, Druckversionen, Mengenänderungen
oder Zusatzkarten können den gespeicherten Satz nicht verändern. `no-store` und
Autorisierung gelten auch für eingebettete PDF-Vorschauen.

Die additive Migration schreibt keine alten Daten um. Backup-Inventar und strikte
JSON-/Routine-/Triggerprüfung berücksichtigen die neuen Tabellen und eingebetteten
Druckassets. Der exakte Release-Plan ist im Feature-PR enthalten; Owner-Freigaben,
geschützter Preflight und Deployment bleiben unverändert vorgeschrieben.

## Verbindliche Druckgeometrie des neuen Sammelsatzes

| Eigenschaft | Wert |
| --- | --- |
| Alle PDF-Seiten | SRA3, 320 × 450 mm, Hochformat |
| Ausschießung | 3 Spalten × 4 Zeilen, höchstens 12 Karten |
| Karten-Endformat | 92,5 × 92,5 mm, keine nachträgliche Skalierung |
| Anschnitt | 3 mm an den Außenkanten des gemeinsamen Kartenblocks; innen gemeinsame Schnittkante ohne separaten Anschnittstreifen |
| Abstand zwischen Endformaten | 0 mm: Endformate liegen unmittelbar aneinander |
| Schnittmarken | Nur am Papieraußenrand: 1 mm eingerückt, 4 mm lang, 0,3 pt, gestrichelt und kontrastgerecht hell/dunkel |
| Ausrichtung | Links/rechts waagerecht, oben/unten senkrecht: jeweils orthogonal zur Papierkante und exakt auf den Karten-Endkanten |
| Freiraum zum Außenanschnitt | Mindestens 13,25 mm; keine Marken in Karten- oder Anschnittflächen |
| Rückseiten | Gesamter SRA3-Bogen vollflächig in Rundenfarbe, einschließlich Rändern, Stegen und leeren Plätzen |
| Vorderseiten | Gesamter SRA3-Bogen in der gespeicherten Vorderseiten-Hintergrundfarbe, ebenfalls mit Rändern, Stegen und freien Plätzen |
| Duplex | Lange Kante; Spalten gespiegelt, Zeilen unverändert |
| Teilbogen | Keine zusätzlichen Kartenmotive; auch die unbesetzten Rückseitenplätze sind voll eingefärbt; Spiegelung im vollen Raster |
| Ausgabe | 100 %, tatsächliche Größe; keine Druckdialog-Zugabe nötig |

Die alten Renderer zeichnen weiterhin die Karten, Schriften, Logos, Zahlen und
Begriffe. `cardSetPdf.server.ts` bettet deren einzelne Vektorkarten ohne Skalierung
ein und ergänzt ausschließlich die neue Ausschießung, Anschnittflächen und Marken.
Runden beginnen jeweils auf einem neuen Duplex-Bogenpaar. Rundennummer und Farbe
stehen auf jeder Rückseite; der separate beschriftete Wildcard-Abschnitt folgt
zuletzt. Es gibt keine Trennseiten mit anderem Papierformat.

Die Seitenzahl lautet je Abschnitt `2 × ceil(Karten / 12)`; Wildcards sind ein
eigener Abschnitt. Beispiel: 13 + 14 + 13 Wildcards = 40 Karten, 12 Seiten/6 Bögen.
Es gilt die bestehende 20-MB-Grenze; ein zu großer Export liefert keine Teil-PDF.

Eine PDF-Seite besitzt technisch nur jeweils **eine** TrimBox und BleedBox, keine
zwölf unabhängig zuweisbaren Seitenboxen. Media/Crop/Trim/BleedBox beschreiben
deshalb den vollständigen SRA3-Bogen. Die pro Karte eindeutigen Endformat- und
Anschnittkoordinaten stehen in der eingebetteten `ausschiessung.json`; die
Schnittmarken kennzeichnen die einzelnen Endformate. Die UI-Geometrievorschau
unterscheidet Schnittkante (blau), Anschnitt (rosa) und Marken (schwarz). Diese
Hilfslinien werden nicht auf den fertigen Karten gedruckt.

## Ansatzmarken für die Schneidemaschine

Letzte Nutzerkorrektur: Die Marken dienen zum Ansetzen der Schneidemaschine und
liegen deshalb ausschließlich am Papieraußenrand. Die bisherigen kurzen Marken
an den Kartenecken im Bogeninneren entfallen ausdrücklich. Die zentrale Funktion
`cardSetCutMarks()` liefert die 18 eindeutigen Vektoren: vier senkrechte
Schnittpositionen mit Marken oben/unten und fünf waagerechte Schnittpositionen
mit Marken links/rechts. Alle zeigen rechtwinklig zur jeweiligen Papierkante
auf die Karten-Endkante, nicht auf den äußeren Anschnitt. Sie beginnen 1 mm im
Bogen und reichen 4 mm nach innen; die Strichelung beträgt 1 mm / 0,75 mm Pause.
PDF und UI-Geometrievorschau verwenden dieselbe Quelle. Voll- und Teilbögen
besitzen auf Vorder- und Rückseite dasselbe Raster. Es werden keine Schnittlinien
über die fertigen Karten gedruckt. Die vollflächigen Hintergrundfarben bleiben.

## Gemeinsame Innenkanten statt doppelter Schnitte

Die letzte Nutzerpräzisierung ersetzt den bisherigen 12-mm-Zwischensteg:
Drei Spalten und vier Reihen liegen jetzt ohne Zwischenraum aneinander. Jede
Nachbarpaarung hat eine gemeinsame Schnittkante. Das Endformat bleibt unverändert
92,5 × 92,5 mm. Der Block misst 277,5 × 370 mm und liegt mittig bei x=21,25 mm,
y=40 mm auf SRA3. Die Schnittkoordinaten sind x=21,25/113,75/206,25/298,75 mm
und y=40/132,5/225/317,5/410 mm. Innen gibt es damit nur zwei senkrechte und drei
waagerechte Schnittpositionen statt jeweils zweier getrennter Kartenränder.

Diese ausdrückliche Entscheidung für gemeinsame Schnitte ersetzt auch die
bisherige Anforderung eigenständiger 3-mm-Anschnittstreifen an allen Innenkanten:
Solche Streifen und direkt aneinanderliegende Endformate sind nicht gleichzeitig
möglich. Außen bleibt der 3-mm-Hintergrundanschnitt erhalten. Innen entfallen getrennte
Anschnittstreifen; dort teilen sich die Karten direkt eine Endkante. Die
vollflächige Bogenfarbe bleibt erhalten. Innenkanten besitzen dadurch keine
unabhängige Anschnittreserve für abweichende Motive an der jeweiligen Kante. Die eingebetteten
Kartenzeichnungen werden nicht skaliert oder beschnitten; keine Anschnittfläche
einer Karte wird über die Nachbarkarte gezeichnet. Die PDF-Beilage benennt dies
als `bleedScope=outer-block-only`, `sharedInnerCuts=true` und `gap=0`. Die
UI-Zusammenfassung und die Geometrievorschau machen den Außenanschnitt sichtbar.
Die Ansatzmarken bleiben ausschließlich am Papieraußenrand und zeigen pro
gemeinsamer Schnittachse nur eine Position an. Maße, Inhalte, Kennungen,
Seitenzahl, beidseitige Flächenfarbe und Duplex-Spiegelung bleiben erhalten.

## Rückseitenkorrektur 28.11.2026

Die sieben HEX-Werte wurden auf der vom Nutzer genannten
[LOVD/STELP-Farbseite](https://www.branddoq.io/stelp/farben) gegengeprüft.
Die neue Aufnahme erzwingt beide Logos auch bei ausdrücklich neu gestalteten
Serien. Auf hellen Flächen darf ausschließlich LOVD zur dunklen Kontrastvariante
wechseln. Die eingebetteten PNG-Bytes von Phil Gud bleiben identisch zum farbigen
Original. Das transparente LOVD-Lockup ersetzt bei neuen Aufnahmen das ältere opake
quadratische Logo-Bild, auch bei ausdrücklich neu gestalteten Serien ohne
Rundennummer. Das bestehende 40-%-Breitenlimit bleibt erhalten. Dies ist die
bewusste Korrektur des alten Quadratbild-Vertrags für die nun freigegebenen
farbigen Rückseiten; Vorderseiten und historische gespeicherte Logo-/
Farbsnapshots werden nicht umgeschrieben.
Alle sieben Rückseiten sind durchgehend über den gesamten Bogen eingefärbt;
transparente Logobereiche erhalten keinen weißen Unterleger.

Präzisierung des Nutzers: Auch die bisherigen weißen Stege und Außenränder
werden auf der Rückseite eingefärbt. Der Export zeichnet deshalb zuerst eine
Hintergrundfläche über die vollständige MediaBox (320 × 450 mm), auch bei
Teilbögen über alle freien Plätze. Das ersetzt ausdrücklich die frühere
Begrenzung auf Kartenfläche/Anschnitt. Schnittmarken verwenden dieselbe
kontrastgeprüfte helle/dunkle Tinte wie die Rundenbeschriftung. Die nachfolgend ebenfalls freigegebenen Vorderseiten erhalten denselben
vollflächigen Bogenauftrag, jedoch mit ihrer gespeicherten Vorderseiten-
Hintergrundfarbe. Kartenmotive, Zahlenfelder, Maße, 3-mm-Anschnitt und
Duplex-Zuordnung bleiben erhalten.

Der Offline-Generator `scripts/testing/generate-bingo-color-examples.ts` liefert
sieben Rundenfarben plus dunkelblaue Wildcard ohne Datenbankzugriff. Er prüft
beide Logoassets und die unveränderten Phil-Gud-Bildbytes. Das Übersichts-PDF ist
für die Designprüfung, das separate SRA3-PDF enthält vollständige Duplex-Bögen.

## Regressionen und Grenzen

`cardSet.test.ts` prüft Mengen, Überschreibungen, Auswahl, Seitenzahlen und alle
zwölf Geometrien/Spiegelungen/Abstände. `exportBoundary.test.ts` schützt beide
PDF-Endpunkte und die Kartenübersicht vor Importen des Erzeugungs-/Assetpfads.
`cardSetPdf.test.ts` prüft die neue Ausschießung mit tatsächlichen V3- und
V4-Vektorkarten ohne Datenbankzugriff oder Veränderung der gefrorenen Eingaben.
`bingo-card-set.acceptance.ts` erweitert die echte isolierte PostgreSQL-Abnahme um
Retry, Rollen, Bestandserhalt, Themen-Wildcards, Codes, mehrteilige Zusatzserien,
Laufsperren und Read-only-Downloads. Der eigenständige Release-Delta-Test prüft
exakte SQL-/Schema-Bytes, leere neue Tabellen, alte Zeilen/Leser, Constraints und
Transaktionsrückweg. Bestehende V3/V4-/Matching-/Lauf-/Restore-Regressionen bleiben.

Der lokale HTTP-Browsertest deckt Neuanlage, Mengen, Abwahl, Speichern/Reload,
Erzeugen, wiederholten PDF-Abruf und Desktop/Mobil ab. Der
[Abnahmebericht](../acceptance/bingo-card-set-2026-11-28.md) enthält echte gerenderte
PDFs, Messwerte und Screenshots. Ein physischer Duplex-Test am konkreten Drucker
bleibt erforderlich: Papiertransport/Registrierungsabweichungen des Geräts können
Softwaretests nicht nachweisen. Kein Merge oder Production-Deployment aus der
technischen lokalen Abnahme ableiten.

## Ausbau: Druckbögen und numerische Codes

Der aktuelle Ausbau ist in [Druckbögen und numerische Kartencodes](bingo-sheet-workflow.md)
verbindlich spezifiziert. Er ersetzt für neue Planungen die obigen freien
Kartenmengen durch ganze Druckbögen, ergänzt A4 und vergibt neue numerische Codes.
Die obigen V1-Mengen und WC-Buchstabencodes beschreiben weiterhin unveränderte
historische Daten. Der neue Vertrag erweitert die Wildcard-Prüfung auf andere
Runden ausschließlich bei identischem eingefrorenem Inhalt; Erzeugung und
Bestandsbindung an die letzte Runde bleiben erhalten.

## Medien nach dem Kartendruck

Bei Themenkarten wird die Kompatibilität über die effektiven Kartenbegriffe der
Kugeln 1–75 geprüft. Medien dürfen vor dem Spielstart ergänzt werden. Vorhandene
Manifestdateien und Druck-Snapshots bleiben exakt erhalten. Geänderte Begriffe,
Kugelzuordnungen oder Zahlenkarten statt Themenkarten bleiben inkompatibel.
Siehe [Sonderbingo](sonderbingo.md#ergänzung-drucken-vor-der-medienvorbereitung-29112026).
# Ergänzung 30.11.2026: Gesamt-PDF und Zahlen-Wildcards

Diese Ergänzung ersetzt die Letztrunden-Regel nur für **neu geplante Zahlen-Wildcards**.
Alle gespeicherten älteren Pläne, Drucksätze und Wildcards behalten ihre Bedeutung.

| Typ | Planung | Gültigkeit | Druck |
| --- | --- | --- | --- |
| Bisherige Wildcards (`FINAL`) | Alte Pläne V1/V2 unverändert | Bisherige Inhaltskompatibilität, Bindung an letzte Runde erhalten | Historischer Drucksatz unverändert |
| Zahlen-Wildcards (`NUMERIC`) | Plan V3: ausdrücklich 0–999 einzelne Karten | Jede Zahlenrunde desselben Abends; jede Themenzuordnung ist ausgeschlossen | Eigenständiger Bestand, Runde 00 im Code, Wildkart-Rückseite mit beiden Logos; am PDF-Ende |

Bei bisheriger Menge null bietet die Oberfläche die neue Zahlenplanung an; gespeichert
wird sie erst durch eine ausdrückliche Aktion. Vorhandene Letztrunden-Wildcards werden
nicht umgedeutet. Bei bestehenden Legacy-Mengen ist der Wechsel zur neuen Planung
eine eigene Schaltfläche. 120 Wildcards bedeuten zehn SRA3-Bögen. Auch 13 Karten sind
möglich: zwei beidseitig vollständig eingefärbte Bögen, elf freie Plätze auf dem zweiten.
Rundenmengen bleiben als volle Druckbögen geplant. Wiederholte Downloads erzeugen keine
Karten; Nachbestellung und höhere Druckmenge bleiben ausdrücklich getrennt.

Persistenz: additive Migration `20261130120000_bingo_numeric_wildcards` ergänzt
`bingo_wildcard_series.scope` mit dem kompatiblen Default `FINAL`. Die bestehenden
Unveränderlichkeitstrigger bleiben aktiv. Exakt geprüfte neue Triggerfassungen schützen
Legacy-Zuordnungen weiter und verbieten Zahlen-Wildcards in Themenbeständen. Ihre
Ursprungsrunde ist nur der unveränderliche Anker für den bereits reservierten Code 00;
neue Zahlen-Wildcards werden keinem gewöhnlichen Rundenbestand hinzugefügt. Damit
können sie auch neben bestehenden Letztrunden-Wildcards mit fortlaufenden eindeutigen
Codes bestehen. Die Laufzeit prüft den neuen Typ gegen die eingefrorene aktive Runde:
weder `terms` noch `matching` darf vorhanden sein. Keine automatische Änderung einer
Ziehung, Prüfung, Bewertung oder Historie. Aktive Abende sperren neue Kartenerzeugung.

Der autorisierte Gesamt-PDF-Download bleibt eine reine RepeatableRead-Lesetransaktion
mit gespeicherten Karten und eingefrorenen Asset-Bytes. V3/V4-Zeichner verwenden je
PDF dieselben Glyphenkonturen als wiederverwendete Vektorobjekte; V4 berechnet jede
der 75 Begriffseinpassungen einmal. Keine Änderungen an Zeichenpositionen, Mindestschrift,
Seitengeometrie, Logos, Farben, Kartenbelegung oder Prüfcodes. Kontur-Caches sind schwach
an die konkrete PDF-Schrift/Seite gebunden und werden nicht zwischen Druckständen geteilt.
Das fertig validierte PDF wird in 64-KiB-Blöcken übertragen, ohne Content-Length und
mit `private, no-store`; dadurch greift keine gepufferte 4,5-MB-Antwort. Die bestehenden
60 Sekunden und 20 MiB bleiben erhalten. Es wird kein unfertiges PDF gestreamt und kein
zusätzlicher öffentlicher Dateispeicher angelegt.

Regressionen: `cardSetPerformance.test.ts` (720 mit beiden vollständigen Themen und
zusätzlich 120 Zahlen-Wildcards), `pdfDownload.test.ts`, Mengen-/Manifest-Tests,
Chromium-Mengenplanung, echte PostgreSQL-Gültigkeits-/Rechte-/Idempotenztests und
der enge Release-Delta-/Rollback-Test. Der Releaseplan liegt im selben Feature-PR;
Production-Freigaben werden durch diese Vorbereitung nicht erteilt.

### Wiederverwendung gedruckter Bestände über mehrere Abende

Ein vorbereiteter Abend kann auf einen Kartensatz eines anderen Bingo-Abends derselben Eventreihe verweisen. Die Zuordnung ist unabhängig vom Druckbestand, standardmäßig vollständig und optional inklusive zweier gedruckter Kartenkennungen begrenzt. Der eingefrorene Kartensatz pro Lauf und Runde bleibt die maßgebliche Prüfung und Statistik. Bereiche werden auf die gedruckte dreistellige Nummer angewendet; bei historischen Kennungen gilt die Serienordinalzahl. Mehrere passende Karten erfordern eine vollständige Kennung. Wildcards behalten ihre vorhandenen abendspezifischen Regeln. Begriffe und Nummernzuordnung müssen übereinstimmen.

Die Migration `20261220120000_bingo_reusable_card_sets` ergänzt zwei nullable Grenzen und bindet Kartenserien unabhängig vom Zielabend. Datenbanktrigger sichern Eventreihenbindung, Kartenzugehörigkeit und Grenzen. Original-PDFs werden am Quellbestand geöffnet. Ein neuer Abend-Druckauftrag mit fremden Serien ist gesperrt, damit kein neuer Druckstand für alte Karten entsteht. Die Rückkehr zur vorherigen Anwendung nach erstmals gespeicherter Wiederverwendung erfordert einen abgestimmten Restore beziehungsweise eine fachlich geprüfte Datenmigration. Keine automatische Rückmigration oder Änderung alter Karten.
