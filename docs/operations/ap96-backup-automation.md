# AP9.6 – Backup-Automatisierung und Retention

## Unveränderte Grundlage

AP9.6 erweitert den in AP9.4 abgenommenen Backupkern. Quelle bleibt ausschließlich
`pubquiz_backup_reader` am fest geprüften Production-Direct-Endpoint. Snapshot,
Authausschluss, `pg_dump`, Medienerfassung, Manifest, SHA-256, privater Upload,
Readback und anonymer Zugriffsnegativtest bleiben Pflichtbestandteile jedes Backups.
Transport und Storezugriff verwenden weiterhin GitHub OIDC, die bestehende Trusted
Source, die isolierte Bridge und kurzlebige objektgenaue Berechtigungen. Es gibt
keinen neuen statischen Blobtokenpfad.

Restore bleibt ein gesonderter, ausschließlich manueller Job in
`operations-restore`. Er läuft nur bei der expliziten Workflow-Eingabe
`restore_after_backup=true` und bleibt am Required-Reviewer-Gate geschützt. Der
wöchentliche Schedule startet niemals einen Restore.

## Zeitplan und Aktivierung

Der bestehende Workflow `AP9.4 Manual Backup and Isolated Restore` enthält den
Schedule `30 2 * * 1`: montags um 02:30 UTC, unabhängig von Deployments.
GitHub wertet ihn in UTC aus:

- 03:30 Uhr in Europe/Berlin während der Winterzeit.
- 04:30 Uhr in Europe/Berlin während der Sommerzeit.

Das ist bewusst eine feste UTC-Zeit; der lokale Zeitpunkt verschiebt sich beim
Zeitwechsel um eine Stunde. Alle Backup-, Dry-Run- und optionalen Retentionsschritte
teilen die Concurrency-Gruppe `ap94-manual-acceptance` mit
`cancel-in-progress: false`. Automatische und manuelle Läufe werden dadurch
serialisiert. Ein Retry erhält durch GitHub Run-ID und Run-Attempt eine neue,
unveränderliche Backupkennung und überschreibt kein vorhandenes Objekt.

Solange `BACKUP_AUTOMATION_ENABLED=false` ist, beendet der Schedule den Job vor
Checkout, OIDC, Datenbank- oder Storezugriff. Der tatsächliche Zustand wurde am
23.10.2026 geprüft: Workflow aktiv und `BACKUP_AUTOMATION_ENABLED=true`; der bisherige
tägliche Schedule lief erfolgreich, zuletzt nachgewiesen am 22.10.2026 in
[Run 39743653050](https://github.com/justphilgud/pubquiz-web/actions/runs/39743653050).
Eine aktuelle Deaktivierung wurde damit widerlegt; ein früherer Grund ist aus diesem
Zustand nicht ableitbar. Der Wochenrhythmus wird erst durch Integration dieser
Workflowänderung auf `main` wirksam; ein manueller Test ersetzt keinen Schedule-Nachweis.
GitHub kann geplante Starts verzögern; nach einem fehlgeschlagenen Wochenbackup kann
der ausdrücklich akzeptierte Datenverlust von bis zu sieben Tagen überschritten werden.

Planmäßige Läufe lesen jetzt den neuesten erfolgreichen GitHub-Deploymentnachweis für
`environment=production` mit dem vorhandenen kurzlebigen `GITHUB_TOKEN` und reinem
`deployments:read`. Kein Deployment wird gestartet. Fehlender, noch laufender oder
fehlgeschlagener neuester Deploymentnachweis blockiert die Sicherung mit sichtbarem
Fehler statt sie einem geratenen Release zuzuordnen. Die alte manuell gepflegte
Variable `PRODUCTION_RELEASE_SHA` war veraltet und ist für Schedules keine Quelle mehr.
Manuelle Abnahmen verlangen weiterhin den unabhängig geprüften Production-Commit.

## Manueller vollständiger Lauf

Der manuelle Trigger verwendet denselben Backupkern und dieselben Prüfungen. Beispiel
für ein geschütztes Eventbackup:

```powershell
gh workflow run ap94-acceptance.yml --repo justphilgud/pubquiz-web --ref main `
  -f mode=acceptance `
  -f production_commit=<AKTUELLER-PRODUCTION-SHA> `
  -f backup_type=pre-event `
  -f protect_backup=true `
  -f restore_after_backup=false
```

Zulässige manuelle Typen:

- `manual`: normaler Betreiberlauf; mit `protect_backup=true` dauerhaft vor der
  normalen Retention geschützt.
- `pre-deployment`: immer geschützt.
- `pre-event`: immer geschützt.

Der Schedule kennzeichnet Backups intern als `scheduled` und ungeschützt. Der Typ,
Schutzstatus und Trigger stehen im Manifest Version 3. Bestehende AP9.4-Manifeste
Version 2 bleiben wiederherstellbar und werden von Retention als geschützte
Legacy-Nachweise behandelt.

## Erfolg und Fehler

Ein Lauf ist nur erfolgreich, wenn Production-Identität, read-only Leserrolle,
Snapshot, Authausschluss, Datenbankdump, Medien, Manifest, Hashes, Größen,
privater Upload, privater Readback und anonymer Zugriffsnegativtest bestanden sind.
Retention läuft im Workflow erst nach dem erfolgreichen Backupstep.

Bei einem Fehler:

- schlägt der Workflow mit einer festen, secretsicheren Fehlerkategorie fehl;
- startet keine Retention und kein Restore;
- wird kein vorhandenes Backup verändert;
- bleibt ein teilweise hochgeladener neuer Pfad unvollständig und wird nie als
  gültiges Backup klassifiziert;
- darf der Betreiber erst nach Ursachenklärung einen neuen Attempt starten.

Private Uploads werden weiterhin seriell ausgeführt. Für einen signierten PUT gilt
eine eng begrenzte Transportwiederholung: höchstens vier Versuche, ausschließlich
nach HTTP 429 oder 5xx, mit exponentiellem Backoff und beachtetem `Retry-After`
(höchstens 60 Sekunden). HTTP 400, 401 und 403 werden nicht wiederholt. Jeder
Versuch fordert eine neue objektgenaue Signed URL an. Nach einer transienten
Antwort prüft ein privater Readback zuerst, ob der Provider das Objekt trotz
verlorener Antwort bereits korrekt gespeichert hat. Exakte Größe und SHA-256
müssen übereinstimmen; ein abweichendes vorhandenes Objekt bricht mit
`PRIVATE_UPLOAD_HASH_CONFLICT` ab. Ein Manifest wird weiterhin erst nach allen
vollständigen und verifizierten Datenartefakten hochgeladen.

Bei Backup-Grant-Anfragen (signierte PUT- und Readback-GET-URLs) gilt ebenfalls
eine Grenze von vier Versuchen. Ein expliziter Transport-Timeout, ein eng
allowlist-geprüfter temporärer Netzwerkfehler oder HTTP 429/5xx wird mit
demselben begrenzten Backoff wiederholt. Diese Bridge-Anfragen erzeugen
ausschließlich objektgenaue Grants und ändern keine Blob-Objekte. Eine
Ablehnung, ein Redirect, ein ungültiger oder abgelaufener Grant und ein
Integritätsfehler bleiben sofortige Abbruchgründe. Inventory, Retention-Delete,
synthetische Negativprüfungen und Restore-Requests erhalten keine neuen Retries.
Die Diagnose enthält ausschließlich Operation, Versuch, Status, Fehlerklasse
und Wartezeit. Im geschützten Backup-Lauf 50640263943 (Attempt 1) wurden alle
drei Datenbankteile und 151 Objekte übertragen; die Grant-Anfrage für Objekt 152
endete nach etwa 30 Sekunden ohne erfolgreiche Antwort.

Die Uploaddiagnostik protokolliert nur Objektposition, Gesamtzahl, logischen Typ,
Bytezahl, MIME-Typ, SHA-256, Versuch, HTTP-Status, Endpunktklasse, begrenztes
`Retry-After` und allowlist-geprüfte Provider-Request-/Trace-IDs. Objektpfad,
Signed URL, Token und Providertext werden nie ausgegeben. Der manuelle synthetische
Modus kann mit `diagnostic_upload_matrix=true` zusätzlich eine serielle Matrix aus
1 KB, 100 KB, 1 MB, 5 MB und einer repräsentativen 2-MB-Mediendatei ausführen.
Diese festen Testobjekte liegen ausschließlich unter dem run-spezifischen
Synthetic-Prefix und enthalten keine Production-Daten.

## Retention-Policy V1

Die vorgeschlagene Policy ist:

- alle gültigen ungeschützten Backups der letzten 14 Tage behalten;
- danach je UTC-Kalenderwoche den neuesten Wiederherstellungspunkt für weitere
  acht Wochen behalten;
- keine monatliche Stufe in V1;
- neuestes gültiges Backup immer behalten;
- `pre-deployment`, `pre-event`, ausdrücklich geschützte manuelle Backups und
  AP9.4-Legacy-Backups unabhängig vom Alter behalten.

Grundlage ist das reale Backup vom 17. September 2026 mit 209.290.150 Bytes. Die
maximal 22 regulären Daily-/Weekly-Punkte belegen bei unveränderter Größe rund
4.604.383.300 Bytes (4,60 GB beziehungsweise 4,29 GiB), zuzüglich ausdrücklich
geschützter Backups. Der Store hatte vor AP9.6 204 Objekte und 400,22 MB. Das
Vercel-Team läuft auf Pro; der Store ist Private/FRA1. Vercel berechnet Blobstorage
nach durchschnittlicher GB-Monatsgröße, `list()` als Advanced Operation und
`del()` ohne nutzungsabhängige Löschgebühr, aber innerhalb der Operationslimits.
Die aktuellen Providerangaben stehen unter
<https://vercel.com/docs/vercel-blob/usage-and-pricing>.

Eine monatliche Stufe würde bei sechs zusätzlichen Punkten bereits weitere
1.255.740.900 Bytes bei heutiger Größe belegen. Sie bleibt deshalb aus V1 heraus,
bis Wachstum und reale Kosten über mehrere Wochen vorliegen.

## Löschschutz und Dry Run

Die Bridge inventarisiert ausschließlich den festen Prefix
`production/acceptance/`. Der Runner gruppiert danach jede exakte Backupkennung und
liest ausschließlich deren `manifest.json`. Es gibt keine Prefix- oder
Wildcard-Löschung.

Vor jeder auswählbaren Löschung gelten alle folgenden Bedingungen:

1. Die Kennung entspricht exakt dem Production-Backupformat.
2. Das Manifest ist strukturell gültig und klassifiziert.
3. Manifest und vollständige Objektmenge stimmen in Namen und Größen überein.
4. Der Punkt ist weder neuestes gültiges noch aktuelles Backup.
5. Er ist ungeschützt und liegt nachweislich außerhalb der Policy oder ist ein
   älterer Duplikatpunkt derselben Wochenstufe.
6. Eine unmittelbar zweite Inventarisierung stimmt einschließlich ETags vollständig
   mit der Entscheidungsgrundlage überein.
7. Jedes Objekt wird einzeln und mit `ifMatch` auf seinen inventarisierten ETag
   gelöscht. Das Manifest wird zuerst entfernt, damit ein Abbruch keinen
   teilgelöschten Punkt als gültig erscheinen lässt.

Unvollständige, ungültige und fremde Pfade werden behalten und im Bericht
ausgewiesen. Sie werden nicht stillschweigend bereinigt.

Die Bridge liefert das fest auf `production/acceptance/` begrenzte Inventar in
Seiten von höchstens 1.000 Objekten. Der Runner validiert jede Seite, akzeptiert
nur einen opaken, druckbaren Provider-Cursor, verhindert Cursor-Schleifen, begrenzt
einen Lauf auf 64 Seiten und setzt höchstens 64.000 Objekte zusammen. Damit bleibt die Antwort jeder einzelnen
Bridge-Anfrage klein, während der reguläre Daily-/Weekly-Bestand auch bei der seit
September 2026 auf rund 690 Objekte gewachsenen Medienmenge vollständig erfasst
wird. Wird die Gesamtobergrenze erreicht oder liefert der Provider einen
widersprüchlichen Cursor, bricht der Dry Run weiterhin sicher und ohne Löschung ab.

Solange `BACKUP_RETENTION_VERIFIED=false` ist, erstellt der Workflow nach einem
erfolgreichen Backup ausschließlich die Liste `keep/delete` mit Gründen, Alter,
Typ, Größe sowie Speicher vorher/nachher. Es wird keine Delete-Operation angefordert.
Für eine erneute Prüfung kann `mode=retention-dry-run` ein bereits vollständig
validiertes Backup über dessen exakte Kennung und Manifest-SHA-256 wiederverwenden.
Dieser Modus überspringt Datenbank und Medienbackup, setzt Retention unabhängig von
der Environmentvariable zwingend auf `false` und kann deshalb keine Delete-Operation
anfordern. Ein bestehendes Backup darf im normalen oder destruktiven Retentionpfad
nicht als aktueller Lauf ausgegeben werden.
Nach dem ersten realen Dry Run gilt Gate 1: Löschliste prüfen und ausdrücklich
freigeben. Erst danach darf `BACKUP_RETENTION_VERIFIED=true` gesetzt werden.

### Begrenzte Inventur für große Stores

Der Backup-Lauf `46815399715` vom 02.12.2026 hat das Backup einschließlich
privatem Readback erfolgreich abgeschlossen. Erst die anschließende reine
Retention-Vorschau scheiterte mit `INVENTORY_RESPONSE_INVALID` / `PAGE_BOUND`:
64 Seiten beziehungsweise 64.000 Objekte waren gelesen, eine weitere Seite
stand aus. Das ist die Inventur des gesamten Backuppräfixes, nicht die Größe
des gerade erstellten Backups (1.025 Objekte). Der Fehler darf weder ein
abgeschnittenes Inventar noch eine teilweise Löschplanung als Erfolg ausgeben.

Die Budgets werden deshalb im Workflow-Client getrennt; der deployed Bridge-
Wirevertrag, die SDK-Seitengröße, OIDC und Store-/Pfadrechte bleiben unverändert:

| Kontext | Seiten höchstens | Objekte höchstens | Antwortbytes insgesamt höchstens | Löschung |
| --- | ---: | ---: | ---: | --- |
| Explizit `BACKUP_RETENTION_VERIFIED=false` | 256 | 256.000 | 128 MiB | Keine; nur Vorschau |
| `true`, fehlender oder anderer Wert im Client | 64 | 64.000 | 64 MiB | Unveränderte bestehende Gates; unbekannte Schalterwerte werden bereits vom Retention-Einstieg abgewiesen |

Weiterhin höchstens 1.000 Objekte und 1 MiB pro Seite. Seiten-/Objekt-/Byte-
Überlauf, zyklische Cursor, doppelte Objektpfade, falsche Metadaten oder fremde
Präfixe brechen geschlossen ab. Fehlerdiagnosen nennen nur feste Kategorien,
Budgets und Zähler, keine Objektpfade, Providertexte oder signierte URLs.
Kein Rückfall auf ein Teilinventar und keine automatische Umschaltung eines
Löschlaufs auf die Vorschau. Die Retention-Policy (Schutzpunkte, neuester Punkt,
Legacy- und Fremdobjekte), Manifest-/Hashprüfung und frische Inventur vor
Löschungen bleiben erhalten. Die größere Vorschau ist keine Freigabe zur späteren
Löschung über 64.000 Objekten; das wäre eine separate geprüfte Änderung.

Regressionsnachweise: `bridge.test.ts` liest 64.001/128.000/256.000 eindeutige
synthetische Objekte vollständig, erhält den Abbruch für echte Löschläufe und
prüft Überlauf, Duplikate, Cursor-Schleifen und Seitengröße. `retention.test.ts`
prüft die Byte-/Seiten-/Objektgrenzen sowie einen großen bestehenden Backup-
Dry-Run mit Löschkandidaten im Plan, aber exakt null Löschaufrufen.

Für die reale Nachprüfung nach regulärer Integration der Clientkorrektur das
vorhandene geschützte Verfahren verwenden; kein erneuter Datenbank-/Medienexport
und kein Restore:

```powershell
gh workflow run ap94-acceptance.yml --repo justphilgud/pubquiz-web --ref main `
  -f mode=retention-dry-run `
  -f retention_backup_key=production/acceptance/run-46815399715-1 `
  -f retention_manifest_sha256=a17f2cf29da03c7d5b7fdd9a4fa2eae403ed1a4cf7ed3f7323cc78e59dc467bf `
  -f backup_type=manual -f protect_backup=true -f restore_after_backup=false
```

Der unveränderliche Nachweis `external-import-backup-evidence` aus dem ursprünglichen
Lauf (Artefakt-ID `15575840666`) bestätigt Manifest, Readback und Integrität.
Der ursprüngliche Gesamtworkflow bleibt wegen der Retention rot und wird nicht
nachträglich als erfolgreich bezeichnet. Ein neuer grüner Dry-Run ergänzt diesen
Nachweis; er ersetzt weder den eigentlichen Backupnachweis noch die geschützten
Release-Freigaben. Ist inzwischen ein neueres gültiges Backup vorhanden, bleibt
`RETENTION_CURRENT_BACKUP_NOT_LATEST` verbindlich; nicht automatisch umdeklarieren.
Bis zur tatsächlich erfolgreichen realen Nachprüfung ist diese betriebliche
Abnahme ausdrücklich offen.

Notfallstopp: den jeweiligen Schalter in `operations-backup` auf `false` setzen.
Das deaktiviert den nächsten Schedule beziehungsweise jede echte Retention, ohne
ein Backup oder den Store zu verändern.

## Datenvertrag für Monitoring V1.1

Jedes erfolgreiche Manifest Version 3 liefert ohne Secretwerte:

- Backupkennung, Typ, Schutzstatus und Trigger;
- Snapshot- und Abschlusszeit;
- Production- und Operations-SHA;
- Dauer für Gesamtbackup und Medien;
- exakte Artefaktnamen, Größen und SHA-256;
- Authausschluss und erwarteten Katalog-/Row-Count-Zustand.

Der GitHub-Run ergänzt den Laufstatus, die feste Fehlerkategorie bei Fehlschlag und
die Retention-Zusammenfassung. Monitoring V1.1 kann daraus letzten erfolgreichen
Zeitpunkt, Alter, Dauer, Größe, Integrität, Typ und letzten Fehler ableiten. Die
Production-Anwendung erhält dafür in AP9.6 keine Store-, GitHub- oder
Operationscredentials; eine spätere read-only Aggregationsschnittstelle bleibt
Aufgabe von Monitoring V1.1. Die veraltete V1-Kachel wird in diesem AP nicht
visuell verändert.

## Betriebliche Gates

Vor Gate 1 und Gate 2 bleiben beide Schalter `false`. Phase 1 umfasst nach
Main-Integration und Bridge-Deployment:

1. vollständigen manuellen Backup-Lauf mit Manifest Version 3;
2. unveränderte AP9.4-Integritätsnachweise;
3. Retention-Dry-Run gegen den realen Store;
4. secretsichere synthetische Fehler- und Sicherheitsregression.

Gate 1 gibt ausschließlich echte Retention frei. Gate 2 gibt ausschließlich den
täglichen Schedule frei. Restore, Required Reviewer, isoliertes Ziel und sämtliche
Production-Hostausschlüsse bleiben davon unberührt.

## Secretsichere Phasendiagnose

Ein fehlgeschlagener Backup-CLI-Lauf bleibt Exit-Code 1. Das separate GitHub-
Artefakt `backup-failure-code` enthält ausschließlich Version, Status FAIL,
Phase und festen Fehlercode. Es enthält keine Fehlernachricht, Ursache, URL,
Identität, Dateinamen, Daten oder Credentials und ist kein Backup-Erfolgsnachweis.
Fehlt es (z.B. Runner-Abbruch), ist die interne Ursache unbekannt, nicht PASS.

Die Grenzen sind Vorbereitung, Transport-Preflight, Quellsitzung/Snapshot,
DB_EXPORT, DUMP_INTEGRITY, Sitzungsabschluss, MEDIA_CAPTURE, Auth-Overlay,
DATA_UPLOAD, MANIFEST_UPLOAD, PRIVATE_READBACK, ARTIFACT_INTEGRITY,
ANONYMOUS_READBACK und CLEANUP. Uploads behalten die bestehenden zwingenden
Readback-/Hashprüfungen; verschachtelte Fehler nennen die präzisere Phase.
Eine sekundäre Cleanup-Störung ersetzt keine primäre Backup-Fehlerphase.
Codes stehen versioniert in `scripts/operations/backup-diagnostics.ts`.
Sie klassifizieren den Ort, nicht pauschal die Netzwerk-/Berechtigungsursache.

Bestehende private Backups/Manifeste werden nicht verändert. Neue Diagnosedateien
werden ausschließlich neu angelegt. Kein automatischer Retry des Gesamtbackups,
keine neue Berechtigung, kein ungeschützter Logabruf. Erst nach separater Integration
und Betriebsfreigabe einen neuen regulären Attempt starten; dann ausschließlich
das Diagnoseartefakt lesen. Run 37964063455 erhält rückwirkend keine neue Diagnose.


## Betreiber-Kurzanleitung und Überwachung (23.10.2026)

- Aktuelle erfolgreiche/fehlgeschlagene planmäßige Läufe, Zeitpunkt und Step Summary:
  [GitHub Actions – Schedule](https://github.com/justphilgud/pubquiz-web/actions/workflows/ap94-acceptance.yml?query=event%3Aschedule).
  Der Adminmonitor verlinkt diese laufende Quelle zusätzlich zum ausdrücklich historischen
  kuratierten Nachweis. Die App behauptet keinen Livezugriff auf GitHub; keine neuen
  GitHub-Secrets in der Anwendung. GitHub-Workflowbenachrichtigungen im Betreiberkonto
  aktivieren; keine unabhängige Eskalations-/SMS-Überwachung eingerichtet.
- Speicherung: bestehender privater Vercel-Blobstore `store_BVRjATGCRBW0fBeF`, Prefix
  `production/acceptance/run-<GitHub-ID>-<Attempt>/`, nur verschlüsselt transportiert und
  nicht anonym abrufbar. DB-Snapshot/Dump einschließlich Quizkonfiguration, Flow,
  Teamantworten, Ergebnissen und hochgeladenen referenzierten Medien mit SHA-256-Manifest.
  Meme-Archiv umfasst verschlüsselte PNG-Quellen; Authpasswörter werden bewusst nicht
  gesichert. Wiederhergestellte Konten benötigen daher eine gesonderte Zugangslösung.
  Statische Repositorymedien gehören zum verifizierten Releasecommit. Nicht erlaubte
  externe Medienquellen brechen den bestehenden Export geschlossen ab, statt unbemerkt
  ungesicherte Medien als gesichert auszugeben.
- Aufbewahrung: bestehende Policy 14 Tage vollständig plus acht UTC-Wochen je ein Punkt;
  neuester Punkt immer, geschützte Event-/manuelle und Legacy-Punkte unbegrenzt.
  `BACKUP_RETENTION_VERIFIED=false` bleibt bestehen: derzeit nur Dry Run, tatsächlich
  keine automatische Löschung. Die Policy ist damit ein Auswahlziel, keine Zusage einer
  aktiven Speicherbegrenzung. Vor Aktivierung reale Auswahl und Schutzpunkte prüfen.
  Weniger Wochenläufe sparen Export-/Transferoperationen; bestehende geschützte Punkte
  und der ausgeschaltete Löschlauf können den Speicher weiter wachsen lassen.
- Keine neue Infrastruktur, kein neuer Tarif und keine Abhängigkeit. Bestehende GitHub-,
  Neon- und Vercel-Nutzung kann Kosten verursachen; der oben genannte Größenvergleich
  ist eine historische Größenordnung, kein aktuelles Preisangebot.
- Wiederherstellung: zuerst Backupkennung, Manifest-SHA und erfolgreichen Backup-Run
  prüfen; dann nach [temporärem Restore-Vertrag](temporary-restore.md) eine frische leere
  Datenbank ausschließlich im gepinnten isolierten Projekt erstellen und markieren,
  PUBLIC-Zugriff entziehen, 24h-Lease und Backupbindung als geschützte Variable hinterlegen.
  `mode=restore-preflight` muss READ ONLY bestehen. Danach `mode=restore-only` mit exakt
  derselben Kennung/Hash; Required Reviewer im Environment `operations-restore` muss
  menschlich freigeben. Kein Agent-Selbstapproval und keine Schutzregeländerung.
  Nach dem Restore müssen Schema, Zeilen, Sequenzen und Medienintegrität bestehen;
  anschließend isolierte Appansichten prüfen. Kein Production-Restore, kein Reset einer
  laufenden Session, kein erneutes Beschreiben eines bereits benutzten Restoreziels.
  Bereinigung nur separat für die exakt dokumentierte temporäre Datenbank autorisieren.

Der konkrete Sicherungs-/Restore-Nachweis dieses Auftrags und die tatsächlich
bestandenen beziehungsweise noch blockierten Abnahmen stehen im
[Änderungsbericht](../reports/ten-improvements-20261023.md).

Am 23.10.2026 brach der manuelle Run 39919171978 nach 45 Minuten während der
Medienübertragung ab (627 von 840 Objekten abgeschlossen). Das Jobbudget wird
deshalb auf 90 Minuten erhöht; keine Medien werden ausgelassen und keine
Integritätsprüfung abgeschwächt. Der danach gelaufene bestehende Schedule
39920641414 scheiterte mit `PRIVATE_READBACK_FAILED`; die konkrete Transportursache
ist damit noch nicht nachgewiesen. Eine Budgeterhöhung löst diesen separaten
Readbackfehler nicht nachweislich. Letzter bestätigter erfolgreicher Schedule ist
39743653050 vom 22.10.2026. Fehlgeschlagene Läufe und unvollständige Uploads gelten
nicht als Wiederherstellungspunkt. Der isolierte Preflight des verifizierten
22.10.-Backups ist in Run 39924682983 nach menschlicher Freigabe erfolgreich:
Manifest/Medienintegrität sowie Identität, Rechte und Leerzustand der temporären
Testdatenbank PASS; `restoreExecuted=false`. Die anschließende tatsächliche
Wiederherstellung wurde als Run 39932475893 mit derselben Backupkennung,
Manifest-SHA und isolierten Testdatenbank separat menschlich freigegeben und ist
am 23.10.2026 um 11:51:50 MESZ erfolgreich abgeschlossen: `restoreExecuted=true`,
`databaseIntegrity=PASS`, `mediaIntegrity=PASS`, 834 Medienobjekte. Das Artefakt
`isolated-restore-evidence` (ID 12493356240) belegt den tatsächlichen Restore.
Details, Zielbindung und bewusst nicht ausgeführter Browser-Spieltest stehen im
[Änderungsbericht](../reports/ten-improvements-20261023.md#echter-isolierter-restore--abgeschlossen).
Der heutige Readbackfehler und die erst nach Integration aktive Wochenumstellung
bleiben unabhängig von diesem erfolgreichen Wiederherstellungstest offen.

## Frischer Backup-/Readbacknachweis nach der Ursachenuntersuchung

Operations-PR #126 ist nach vollständiger grüner CI auf Main
`ab82b41798a0106386302f6a515aaf306c2ae5c1` integriert. Das 90-Minuten-Jobbudget
ist damit bereits aktiv, unabhängig von der späteren Wochenumstellung in #125.
Die neue Diagnose gibt ausschließlich Zugriffsstufe und numerischen HTTP-Status
aus; keine Tokens, signierten URLs, Header oder Providertexte. Sie ist noch kein
behaupteter Fix des unbekannten historischen Readback-Auslösers.

Der **frische** manuelle [Run 39974643272](https://github.com/justphilgud/pubquiz-web/actions/runs/39974643272)
ist einschließlich Retention-Dry-Run erfolgreich. Snapshot 23.10.2026 17:02:15 MESZ,
Manifest-SHA256 `5ec1ca5e3571cf88db9627fdac4ccdc77f41844fc7e408301f1341b520af3727`.
Sein eigenes Artefakt `external-import-backup-evidence` bestätigt vollständiges
Backup, vorhandenes Manifest, verifizierten Readback und Integrität. Alle
841 Objekte einschließlich 838 Medienobjekten, Dump, Auth-Overlay und Manifest
werden vollständig zurückgelesen und mit den ursprünglichen Größen/Hashes verglichen.
Anonymer Manifestzugriff bleibt gesperrt. Das ist ein neuer Funktionsnachweis,
kein Verweis auf den älteren Restore. Keine Quelldatenänderung und kein neuer Restore.

Der zweite frische [Run 39980092521](https://github.com/justphilgud/pubquiz-web/actions/runs/39980092521)
hat ebenfalls den vollständigen Backup-Schritt bestanden (Snapshot 17:40:36 MESZ,
Manifest fertig 18:21:36 MESZ, 841 Objekte). Sein eigenes Erfolgsartefakt bestätigt
Readback und Integrität; Manifest-SHA256
`f9188b9ab660a40a1417048b1362ff40a18c662160d5a397fc3d58b9503f38e0`.
Der genaue historische Readback-Auslöser ist in beiden Läufen nicht reproduziert
und weiterhin nicht gezielt behoben. Die konkrete Merge-Bewertung steht im
[Abschlussbericht](../reports/ten-improvements-20261023.md).
Der echte Wochenlauf kann erst nach Integration des Cronwechsels belegt werden;
sein Fehlen vor Integration wird nicht mit einer ungeprüften Backup-Funktion gleichgesetzt.

Der historische `PRIVATE_READBACK_FAILED` bleibt ausdrücklich ungeklärt. Nach
Nutzerentscheidung ist er allein kein dauerhafter Draft-/Merge-Blocker: Beide
frischen Vollsicherungen sind erfolgreich, und die sichere Diagnose ist auf Main
aktiv. Bei Wiederauftreten feste Stufe (`GRANT`/`GET`/`BODY`), HTTP-Status und
Laufkennung auswerten; keine signierten URLs oder Geheimnisse protokollieren.
Kein Ursachenfix behauptet. Keine weiteren manuellen Backups als Ersatz für den
erst nach Integration möglichen echten Wochenplanlauf.

## Wochenlauf vom 26.10.2026

Der erste integrierte Wochenlauf 40289563849 ist fehlgeschlagen: `SOURCE_CAPTURE` /
`DB_SNAPSHOT_FAILED`, vor Dump und Readback. Die veröffentlichte PR130-Rechtearchitektur
enthält zwei zusätzliche Schutzfunktionen und drei Trigger, die im bisherigen exakten
Executable-Audit noch nicht referenziert waren. Isoliert mit unveränderten Migrationen
reproduziert und eng über vollständige Körper-/Attribut-/Triggerreferenzen korrigiert;
keine pauschale Lockerung. [Befund, Tests und verbleibender Wochenlaufnachweis](weekly-backup-20261026.md).
Der historische PRIVATE_READBACK_FAILED bleibt ungeklärt. Ein manueller Lauf ersetzt
weiterhin keinen erfolgreichen echten Wochenlauf nach Integration.
