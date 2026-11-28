# Abnahme: Druckbögen und numerische Bingo-Kartencodes

28.11.2026 · Basis: veröffentlichter Commit `9ae07c12` nach PR #198/#199.
Separater Feature-Branch `codex/bingo-sheet-workflow`. Keine Production-Daten
verwendet oder geändert; keine Production-Einstellungen, Freigaben oder Backups verändert.

## Bedienung

1. Im Bingo-Abend **Karten und PDF → Kartensatz für den Bingo-Abend** öffnen.
2. SRA3 mit zwölf oder A4 mit vier Karten je Bogen auswählen.
3. Ganze Standardbögen je Runde festlegen; eigene Bogenmenge überschreibt nur diese Runde.
4. Runden auswählen und Wildcardbögen unabhängig eingeben. Für Inhalte führt jede
   Runde direkt zu ihrem vorhandenen Runden-/Matchingeditor.
5. Zusammenfassung prüfen, Planung speichern oder **Kartensatz vorbereiten**.
6. Den gespeicherten Drucksatz herunterladen. Weitere Downloads verwenden dieselben Karten.

Neue Karten tragen `JJ-MM-A-RR-NNN`; Monat und Jahr stammen aus dem Abenddatum.
Die Moderation füllt alle vorderen Codefelder vor und benötigt im Normalfall nur
NNN. **Wildcard prüfen** setzt RR=00; die tatsächliche Prüfung erfolgt erst nach
serverseitigem Vergleich mit der eingefrorenen aktuellen Runde. Historische
Kennungen sind über **Alte / vollständige Kennung eingeben** weiterhin nutzbar.

Alte Planungen zeigen einen ausdrücklich benannten Vorschlag für volle Bögen.
Die Übernahme benötigt eine bewusste Aktion. Alte Karten und Drucksätze werden
nicht konvertiert, gelöscht oder umnummeriert. Veraltete Schreibformulare werden
mit einer Aufforderung zum Neuladen abgewiesen; historische PDF-Downloads bleiben möglich.

## Technische Abnahme

| Prüfung | Ergebnis |
| --- | --- |
| TypeScript-Typecheck | bestanden |
| ESLint aller geänderten Quellen | bestanden, keine Warnungen |
| Next.js-Production-Build | erfolgreich |
| Gezielte Karten-/Geometrie-/PDF-/Laufzeit-/Release-Gates | 33 Tests bestanden; keine Addition mit überlappenden Einzelläufen |
| Tatsächlicher Chrome: Mengen, SRA3/A4, Abwahl und gespeicherter Payload | bestanden |
| Tatsächlicher Chrome: Drei-Ziffern-Prüfung, normale Runde und Wildcards | bestanden |
| Formular-Regression beider Eventformate | bestanden |
| Hydration | Steuerelemente vor Client-Bereitschaft gesperrt; SSR- und Browserregression |
| Lokaler HTTP-Ablauf mit echter Anmeldung und Next.js | bestanden; Speichern/Reload, Erzeugung und wiederholte authentifizierte PDF-GETs |
| Desktop und 390-px-Mobilansicht | geprüft, kein horizontaler Überlauf |
| Additive Migration, isolierter Delta-/Constraint-/Rückwegtest | bestanden |
| Gesamte PostgreSQL-Bingo-/Matching-/Karten-/Restore-Abnahme | bestanden, einschließlich kompatibler/inkompatibler Wildcards und vollständigem Dump/Restore |

Der erweiterte synthetische Bestand überschritt erstmals den 100-MB-Node-Puffer
des bestehenden Restore-Testhelfers. Der Helfer streamt den Dump jetzt über
Dateideskriptoren in seine eigene temporäre Datei und zurück in pg_restore.
Alle bisherigen Zielgrenzen, leere neue Restore-Datenbank, Katalog-, Daten-,
Referenz-, Asset- und Prüfsummenvergleiche bleiben erhalten. Production-Backup-
und Restore-Werkzeuge wurden dadurch nicht geändert.

Lokale PostgreSQL-Abnahme: PostgreSQL 18 auf einer neuen Loopback-Testinstanz;
CI verwendet weiterhin das vorhandene PostgreSQL-17-Serviceziel. Neue Datenbanken
und Konten sind rein synthetisch. Zugangsdaten stehen nicht im Bericht oder PR.

## Beispiele und visuelle Kontrolle

Der gemischte Beispielabend enthält eine Zahlenrunde, eine Themenrunde mit 75
zugeordneten Begriffen sowie die unabhängigen Wildcards der letzten Themenrunde.
SRA3: 1 + 2 + 1 Bögen = 48 Karten auf acht Duplexseiten.
A4: dieselben Bogenmengen = 16 ausgewählte vorhandene Karten auf acht Duplexseiten.
Der Formatwechsel erzeugt keine zusätzlichen Karten. Wiederholte PDF-Downloads
lassen den Bestand unverändert. Jeder gedruckte Bogen ist vollständig belegt.

Die PDF-Vektortests prüfen beide Papierformate mit beiden vorhandenen Renderern,
92,5-mm-Endformat ohne Skalierung, volle Hintergründe, beide Logos, Außenmarken
mit Strichelung und exakten Koordinaten sowie die gespiegelten Rückseiten.
Die gerenderten Vorder-/Rückseiten werden zusätzlich visuell kontrolliert.

- [SRA3-Beispiel](assets/bingo-sheet-workflow/beispiel-sra3.pdf)
- [A4-Beispiel](assets/bingo-sheet-workflow/beispiel-a4.pdf)
- [Geheimnisfreier HTTP-Prüfnachweis](assets/bingo-sheet-workflow/http-results.json)

![Zentrale Bogenplanung](assets/bingo-sheet-workflow/kartensatz-desktop.png)

![Zusammenfassung auf Mobilgerät](assets/bingo-sheet-workflow/kartensatz-mobile.png)

## Architektur und geänderte Verantwortlichkeiten

- `cardSet.ts`/`cardSetGeometry.ts`: reine Mengen-, Format- und Geometrieverträge.
- `CardSetPanel.tsx`/`GameDraftForm.tsx`: Eingaben, Vorschau und verständliche Hinweise.
- `cardSetRepository.server.ts`/`cardSetManifest.ts`/`cardSetPdf.server.ts`: dieselben
  Writer-/Read-only-Grenzen, gefrorenes Format, v2-Schreibvertrag, alte PDF-Leser.
- `numericCardCode.ts`/`.server.ts`: Format und transaktionsgebundene Namespacevergabe.
- `CardCodeFields.tsx`/`CardChecksPanel.tsx`/Live-Repository: kurze Eingabe und
  serverseitige Wildcard-Kompatibilität; keine automatische Gewinnentscheidung.
- Schema/Migration/Prisma-Client, enge Release-Planvalidierung und exakte
  Backup-Referenzen: additive Persistenz und unveränderte Schutzmaßnahmen.
- Tests und [Living Specification](../architecture/bingo-sheet-workflow.md) sind aktualisiert.

## Grenzen und Bereitstellung

- Die zuletzt ausdrücklich abgenommenen gemeinsamen inneren Schnittkanten bleiben
  erhalten. Die erneut beigefügte allgemeine Einzelanschnittforderung wird damit
  bewusst ersetzt: 3 mm Außenanschnitt, keine unabhängige innere Anschnittreserve.
- Die abgenommenen sieben Farben, Logos, Phil Gud in Farbe und Wildkart-Kopfzeile bleiben.
- Numerische Codes unterstützen 2000–2099, neun Abende je Monat und 999 Karten pro
  Runden-/Wildcardbereich. Grenzen werden erklärt und nicht durch doppelte Codes umgangen.
- Wildcard-Inhalte werden konservativ als vollständige eingefrorene Fassung
  verglichen. Unterschiedliche Publikations-/Matchingfassungen bleiben abgewiesen.
- Physischer Druck-, Duplex- und Schneidemaschinen-Proof steht weiterhin aus.
- Lokale Vorschau und echte HTTP-Abnahme; kein neuer gehosteter Vercel-Previewbranch
  freigeschaltet. Production bleibt auf dem zuvor freigegebenen Release.
- Der geprüfte Feature-Plan liegt im selben PR. Kein zusätzlicher Operations-PR,
  keine Merge-/Environment-Freigabe ersetzt oder Schutzregel abgeschwächt.

### Messnachweise der ausgelieferten Beispiele

[PDF-Prüfnachweis](assets/bingo-sheet-workflow/pdf-checks.json): acht Seiten je
Datei, 48 eindeutige numerische Codes im SRA3-Satz beziehungsweise 16 im A4-Satz;
Wildcards mit RR=00, unverändertes Endformat und gemeinsame Schnittkanten geprüft.

![A4-Rückseite mit neuen Codes](assets/bingo-sheet-workflow/a4-2.png)

### Historische Regressionen

Die historische Vor-Bingo-Backupfixture klassifiziert die beiden neuen Modelle
jetzt ausdrücklich in ihrer Ausschlussliste; die Assertion gegen unklassifizierte
Bingo-Modelle bleibt bestehen. Der historische PR-#198-Releaseplantest liest sein
Nachher-Schema aus dem unveränderlichen veröffentlichten Commit `9ae07c12` statt
aus dem heute weiterentwickelten Arbeitsbaum. Die historischen Hashgrenzen und
Manipulationsprüfungen bleiben unverändert. Der neue Releaseplan prüft weiterhin
das aktuelle Kandidatenschema separat. Keine Assertion wurde übersprungen.
