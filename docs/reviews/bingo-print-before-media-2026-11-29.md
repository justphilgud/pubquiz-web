# Bingo: Karten vor Medien drucken – technische Abnahme

Stand: 29.11.2026. Lokale Abnahme abgeschlossen; PR-CI und gehostete Preview noch offen.
Kein Merge, Production-Deployment oder Backup in dieser Vorbereitung ausgeführt.

## Verhalten

75 feste Kartenbegriffe pro Themenrunde dürfen vor den Medien gedruckt werden.
Alle 75 Begriffe sind erforderlich; reine Platzhalter-Zahlen im Sondermodus werden
abgewiesen. Später ergänzte Medien ändern weder die Beschriftung noch numerische
Belegung, Karten-ID, Prüfcode oder vorhandene Druckdatei. Änderungen und Vertauschungen
der Kartenbegriffe werden unter dem bestehenden Spiel-Lock abgewiesen.

Die bereits vorhandenen Generator-, Mengen-, SRA3-, Druckprüfungs- und Journalwege
bleiben verantwortlich. `cardTerms.ts` vergleicht die gedruckte Bedeutung je Kugel.
Der Matching-Editor sperrt Kartenfelder, erlaubt vor dem Start Medien und erhält
bei der Quellenauswahl ausdrücklich die gedruckte Lösung. Laufende/pausierte Runden
bleiben gesperrt; historische Durchläufe behalten ihre gespeicherte Fassung.

## Nachweise

- TypeScript und ESLint der geänderten Dateien erfolgreich.
- 13 gezielte Matching-/Sonderbingo-/Kompatibilitätstests erfolgreich.
- Gerenderter echter Matching-Editor: feste Kartenfelder, verfügbare Medienfelder,
  weiterhin gesperrte laufende Runde und verständlicher Spielreife-Hinweis erfolgreich.
- `test:bingo-preparation`: 56/58 beim ersten Lauf; die zwei Browserfälle scheiterten
  an lokal gesperrten WebSockets. Beide unverändert mit lokaler Browserverbindung
  erneut erfolgreich. Sämtliche 58 Fälle damit erfolgreich ausgeführt.
- `test:bingo`: 69/71 im parallelen Lauf; zwei Windows-Browser-Cleanup-Fehler.
  Beide unverändert und einzeln erneut erfolgreich. Sämtliche 71 Fälle bestanden.
- Vollständige PostgreSQL-Abnahme in einer neu erzeugten lokalen Testinstanz:
  erfolgreich, einschließlich aller Migrationen auf leeren/belegten synthetischen
  Schemas, Autorisierung/CAS, unveränderlichen Karten, Dump/Restore und SRA3-Ausgabe.
- Neuer echter Datenbankablauf: fehlende Kartenbegriffe verhindern Druck; 75 Begriffe
  ohne Medien → zwölf Karten → Start abgewiesen → sechs echte Medienvarianten
  zugeordnet → Karten/Prüfcodes/Belegung/Druck-Snapshot identisch → Start erfolgreich.
- Kein neues Schema, keine Migration, keine neue Abhängigkeit. NO_DELTA-Plan im
  selben Feature-PR gegen die dokumentierte aktuelle Production-Basis.

## Tatsächliche Abendvorbereitung

In Production wurden ausschließlich auf ausdrücklichen Benutzerauftrag zwei
wiederverwendbare Content-Vorlagen angelegt: Weihnachtsbingo und Film und Musik,
jeweils LOVD, 25 geplante Ziehungen, exakt 75 Begriffe aus Spalte C der bereitgestellten
Excel-Datei. Die gespeicherten Listen wurden vollständig gegen die eingegebenen
Listen geprüft. Noch keine Karten aus diesen Vorlagen erzeugt und keine bestehende
Runde, Ziehung oder Bewertung verändert.

Die zwei irrtümlich LOVD-begrenzten Frageentwürfe sind archiviert. Die zwei globalen
Ersatzentwürfe bleiben erhalten. Die restlichen 148 Fragen werden auf Wunsch des
Benutzers erst nach den druckfertigen Kartensätzen angelegt.

## Offene Abnahmeschritte

- Exakte PR-CI, isolierte Preview/Sichtprüfung und fachliche Freigabe.
- Regulärer geschützter Release nach ausdrücklicher Freigabe; keine Umgehung von
  Environment-Reviews, CI oder Backupregeln. Keine neue Backup-Ausnahme erteilt.
- Der bestehende Testdurchlauf des echten Bingoabends wurde noch nicht beendet
  oder zurückgesetzt. Die neue Standard-Resetfunktion ist noch nicht umgesetzt.
- Danach die beiden Content-Vorlagen als Sonderbingo vorbereiten, 25 Ziehungen für
  alle sechs Runden konfigurieren, Kartenbestände berücksichtigen und je 120 Karten
  in zehn SRA3-Duplexbögen ausgeben. Bei Duplex entsprechen zehn Bögen zwanzig PDF-Seiten.
- Endgültige PDFs für die Druckerei und Sichtprüfung aller Begriffe stehen noch aus.
