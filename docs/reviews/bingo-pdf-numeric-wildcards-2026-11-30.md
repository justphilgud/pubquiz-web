# Gesamt-PDF und Zahlen-Wildcards – technische Abnahme

Auftrag: separater PR mit Tests und isolierter Preview. Kein Merge, kein Production-
Deployment und keine Änderungen an produktiven Karten, Ziehungen oder Bewertungen.
Preview-Nutzung der bestehenden synthetischen Datenbank, branchbezogener Variablen
und des bestehenden Automation-Headers ist vom Benutzer ausdrücklich freigegeben.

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

## Bisher gemessene Ergebnisse

- Echter lokaler V4-/Oswald-Test mit beiden vollständigen bestätigten Themen:
  720 Karten in rund 11 Sekunden, 120 SRA3-Seiten; zusätzlich 120 Zahlen-Wildcards:
  140 Seiten erfolgreich, jeweils unter 20 MiB. Diese Werte sind lokale Messungen.
- Chromium: genaue Mengen 120 und 13, Teilbogen-Berechnung, sichtbarer Themenausschluss,
  gespeicherter Plan V3 und bestehende numerische Kartenprüfung erfolgreich.
- Typecheck erfolgreich; abschließende Regressionen, CI und gehostete Messung werden
  vor Abschluss dieses Berichts ergänzt.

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

## Noch zu ergänzen

Exakter PR-Head, CI, Preview-URL, gehosteter 720-/840-Download, Screenshots und
abschließende PostgreSQL-/Lint-Ergebnisse. Druckerregistrierung bleibt ein physischer
Duplex-Test bei 100 Prozent; diese Softwareprüfung ersetzt ihn nicht.
