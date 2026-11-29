# Oswald und bestätigte Themenkarten-Bezeichnungen

Ergänzung zur Druckkorrektur PR203; gemeinsamer Release, keine Zwischenveröffentlichung.
Die Originalbegriffe aus der Excel-Datei passen teilweise nicht bei mindestens 10 pt
in das vereinbarte Endformat 92,5 mm. Der Benutzer hat die schmale Schrift und zehn
konkrete Kartenaliase bestätigt; die letzten beiden heißen Santa Clause – Bescherung
und Versprochen ist verspr. Die vollständigen Fragenlösungen werden nicht ersetzt.

Die schon vorhandene Schriftdatei wird nun in der vorhandenen Druckauswahl angeboten.
Keine neue Abhängigkeit, kein neues Asset, keine Migration und keine Änderung an
bestehenden Druck-Snapshots, Standardfonts, Karten, Codes oder Bewertungen.

## Lokale Prüfung

- Echter glyphenbasierter Fit aller 150 bestätigten Kartenbegriffe bei mindestens
  10 pt; keine fehlenden, abgeschnittenen oder ersetzten Zeichen.
- 75 eindeutige nummerierte Begriffe pro Thema, exakt zehn bestätigte Aliase.
- Zwei echte SRA3-Duplex-PDFs mit zwölf synthetischen Karten; korrektes Seitenformat,
  zwei Seiten pro Testbogen, eingebettete und checksumgeprüfte Oswald-Schrift.
- Überschrift und Zahlen behalten Phil Gud; nur die Begriffe werden explizit gewählt.
- Typecheck und ESLint für die geänderten TypeScript-Dateien: erfolgreich.
- Vier vorhandene Druckregressionen aus printDesign.test.ts und lovdPrint.test.ts:
  erfolgreich, einschließlich echter Duplex-PDFs und unveränderter alter Snapshots.

Production bleibt bis zur grünen CI des finalen gemeinsamen main-Commits und den
vorgeschriebenen geschützten Releasegates unverändert. Endgültige Kartendrucke,
Vorder-/Rückseitenübersicht und Production-Sichtprüfung sind weiterhin offen.
