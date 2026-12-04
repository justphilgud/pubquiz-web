# Bingo-Betrieb – gemeinsamer Umsetzungs- und Abnahmebericht

Stand: 04.12.2026. Branch `codex/bingo-event-operations`, Basis `53640c9e96d1ef9f958860850ba40e046dc1b711`. **Technische Preview-Abnahme bestanden; fachliche Freigabe steht aus. Kein Merge, kein Production-Deployment und keine produktiven Inhaltsänderungen.** AP1–AP5 und AP7–AP9 sind umgesetzt. AP6 bleibt ausschließlich lesend analysiert und zur redaktionellen Freigabe offen.

## Aktueller gemeinsamer Preview-Stand

Geprüfter Anwendungscode: `a909317ceabc274ba7065d9092a44a2bf8d05fbe`. Alle **26 CI-Checks grün**: [CI 47394764370](https://github.com/justphilgud/pubquiz-web/actions/runs/47394764370), [Safety 47394764430](https://github.com/justphilgud/pubquiz-web/actions/runs/47394764430), [Bridge 47394764494](https://github.com/justphilgud/pubquiz-web/actions/runs/47394764494). [Gemeinsamer isolierter Preview-Lauf 47396862975](https://github.com/justphilgud/pubquiz-web/actions/runs/47396862975) einschließlich Browserprüfung und Kartenvergleich erfolgreich.

- [Gespeicherte Buchungsfolie ansehen](https://pubquiz-61xfyn79s-just-phil-gud.vercel.app/bingo/102/slides/outro/preview?slide=booking)
- [Outro mit denselben Feldern wie im Quiz bearbeiten](https://pubquiz-61xfyn79s-just-phil-gud.vercel.app/bingo/102/slides/outro?slide=booking)
- [Synthetischen Testabend 102 öffnen](https://pubquiz-61xfyn79s-just-phil-gud.vercel.app/bingo/102/moderation)

Bestehende Preview-Benutzer bleiben erhalten; keine neuen Zugangsdaten oder Rücksetzung. Die automatisierte Prüfung verwendet ausschließlich ihren neu angelegten synthetischen Testabend 102 (UUID `36d8ca06-e6b3-4ab7-aae9-17df7326abd8`). Der bisherige manuelle Testabend 99 wurde nicht verändert. Testabend 102 steht nach zwei Testdurchläufen wieder vorbereitet bereit.

## Gemeinsame Quiz-/Bingo-Folien und philgud.events

Bingo verwendet die **echten Quiz-Editorbausteine und dieselben Präsentationskomponenten** für alle neun festen Folien. Einzelfolien werden getrennt gespeichert; andere Panelentwürfe bleiben erhalten. Buchungsfelder und QR-Ziel sind individuell pflegbar. Gespeicherte Einzelvorschauen ändern keinen Livezustand. Bingo behält seine eigenen Rechte, Writer, Revisionen, Medienbefehle und Durchläufe. Die zwei öffentlichen Bingo-/Gesamtkalender und die Gewinnerrunde bleiben formatbezogene Funktionen. Leere Bingo-Regeln bleiben leer und erben keine Quiz-Teamregeln.

Die sichtbaren Standardkontakte in Quiz und Bingo lauten **Website `https://philgud.events/` und Instagram `@philgud.events`**. Standard-QR-Ziel ist die Website. Exakt bekannte ehemalige Instagram-Standardkontakte werden beim Lesen auf das neue Instagramprofil abgebildet; eigene Ziele und explizite Leerwerte bleiben erhalten. Bekannte alte Kalender-Standardtexte und sichtbare Vorlagenbezeichnungen sind aktualisiert. Technische Template-IDs und gespeicherte Design-/Kartensnapshots behalten ihre Identität. Keine produktive Datenkorrektur.

Die gemeinsamen Folien verwenden dieselben Überschriften-/Leseschriften, Rahmen und Layouts wie Quiz. Der frühere pauschale Bingo-Schrift-Override gilt nur noch für die übrigen Bingo-Szenen. Gemeinsame QR-Raster begrenzen Codes nach dem tatsächlich verfügbaren Inhaltsbereich. Die alte Ein-Kalender-CSS gilt ausschließlich für unmarkierte Legacy-Folien. Keine automatische Textkürzung.

| Gehostete Prüfung | Ergebnis |
|---|---|
| Echte gemeinsame Pflege | Alle neun Buchungsfelder, Einzel-Speicherung, Neuladen und individuelles QR-Ziel geprüft; synthetische Standardwerte anschließend regulär wiederhergestellt |
| Gespeicherte Vorschau | Gleiche gespeicherte Konfiguration; Live-Ceremony und Revision durch Vorschau unverändert |
| Buchung / Kontakt | Vollständiger Text und QR, `@philgud.events` sichtbar, QR aus Screenshot als `https://philgud.events/` decodiert |
| Kalender / Frageneinreichung | Beide Kalenderziele und Einreichungsziel aus tatsächlichen gerenderten Codes decodiert; Text vollständig sichtbar, keine QR-/Textüberlagerung |
| Schrift / Rahmen / Logo | Geteilte Quiz-Komponenten und tatsächliche Schriftrollen geprüft; eingefrorenes synthetisches Logo geladen; Screenshots zusätzlich visuell kontrolliert |
| Pixel / Outro | Pixelbild über die gespeicherte Anzeigedauer hinaus und nach Reload sichtbar; freie Stufenwahl ohne Lösungsleck; letzte geschlossene Runde bei offener Vorrunde zeigt ausdrücklichen Outro-Hinweis, bestätigter regulärer Abschluss zeigt das tatsächliche Outro |
| Audio / Neustart | Vorwärts, rückwärts, Wiederholung, Stopp nur in Präsentation; synthetische Testtöne; frische Empfangsbestätigung; Reset mit Bestätigung und Synchronisierung beider Fenster |
| Kartenintegrität | Alle 24 synthetischen Karten, Kennungen und 90 Beschriftungsslots unverändert; SHA-256 `8f067b4613d3d41395ff0de1de79100d68958e0947b7ab6398dc1a795f6375ca`; 0 AP6-Fragen, 0 Production-Schreibzugriffe |
| Browserfehler | Keine Browserausnahmen, keine verweigerten Transportanfragen oder Proxyfehler |

Maschinenlesbar: [gehosteter Bericht](assets/bingo-event-operations-fixed-slides-hosted/report.json), [Kartenvergleich](assets/bingo-event-operations-fixed-slides-hosted/integrity.json).

![Gehostete Buchungsfolie mit philgud.events und vollständig sichtbarem QR](assets/bingo-event-operations-fixed-slides-hosted/shared-outro-booking.png)

![Gehosteter Kalender mit zwei vollständigen QR-Codes ohne Überlagerung](assets/bingo-event-operations-fixed-slides-hosted/shared-outro-calendar.png)

[Gemeinsamer Editor](assets/bingo-event-operations-fixed-slides-hosted/shared-booking-editor.png) · [gespeicherte Einzelvorschau](assets/bingo-event-operations-fixed-slides-hosted/shared-booking-saved-preview.png). Das absichtlich einfache Logo im gehosteten Test ist ein synthetisches Fixture; die lokalen Designprüfungen verwenden die vorhandenen Designvorlagen.

## Zusätzliche lokale Nachweise und Grenzen

199 gezielte Tests bestanden; eine PostgreSQL-Prüfung lokal mangels Test-DB übersprungen und in der verbindlichen CI erfolgreich ausgeführt. TypeScript sowie ESLint sämtlicher geänderter Quelldateien ohne Warnungen bestanden. Drei native Browserprüfungen für feste Folien, persistente Pixelbilder und Bingo-Abend mit Folienpflege bestanden. Die eigentliche Upload-Route ist mit drei signierten Route-Tests abgesichert; ein externer Blob-Upload wurde hier nicht Ende-zu-Ende ausgeführt.

Nativer Chrome vergleicht neun Folien in zwei Designs bei 1280×720, 1366×768, 1920×1080 und 900×1000 (**72 gepaarte Varianten**), zusätzlich 20 Quiz-Designfälle einschließlich tatsächlicher Komm.ONE-CSS. Schriftrollen und Buchungsgeometrie stimmen überein. QR-Codes werden in tatsächlicher gerenderter Größe decodiert. Derselbe DOM-Range-Prüfer prüft lokal und gehostet echte Textflächen, Clipping-Vorfahren und Überlagerungen; ein absichtlich erzeugter alter Fehler wird zuverlässig abgewiesen. Mit echter zweisekündiger WAV-Metadatenquelle zeigen Quiz und Bingo denselben Intro-Countdown `00:02`, ohne Spielstart oder hörbare Wiedergabe. Die Wiederaufnahme ist an den Bingo-Durchlauf gebunden. Ein separater unverändert wiederholter Audiotest bestand nach einmaligem Windows-Profil-Aufräumfehler.

[Lokaler Layout-/QR-Bericht](assets/bingo-event-operations-fixed-slides/local-report.json) · [LOVD-Buchung](assets/bingo-event-operations-fixed-slides/lovd-ungegoogelt-booking-1280.png) · [Phil-Gud-Buchung](assets/bingo-event-operations-fixed-slides/phil-gud-booking-1280.png) · [Phil-Gud-Kalender](assets/bingo-event-operations-fixed-slides/phil-gud-calendar-1280.png).

Physische Lautsprecher, echte Songs und browserübergreifende Geräteausgabe sind nicht durch synthetische Töne belegt. Physischer gelber Profil-Hover wurde lokal geprüft; der gehostete Browser meldet keine Hover-Fähigkeit. Individuelle besonders lange Redaktionstexte sind in der gespeicherten Vorschau zu prüfen. Diese Folienergänzung benötigt keine neue SQL-Migration und keine neue Abhängigkeit; die bereits im PR vorhandene additive AP1-Migration bleibt unverändert. AP6, Produktionsdaten und Schutzregeln bleiben unberührt.

**Audit-Hinweis:** Die Zwischenpreview [47391172971](https://github.com/justphilgud/pubquiz-web/actions/runs/47391172971) zu `13f9554e` bestand Speicherung, QR-Decodierung und Integrität, wurde wegen des bei manueller Sichtprüfung erkannten Kalender-Overlays jedoch ausdrücklich nicht visuell abgenommen. Sie ist durch die obige korrigierte Preview ersetzt. Frühere Nachweise unten sind historische Ausgangsstände. Der abschließende Nachweiscommit ändert nur Dokumentation und Prüfartefakte; dafür wird kein zusätzlicher Preview-Build gestartet. Seine CI ist unter den [aktuellen PR-Checks](https://github.com/justphilgud/pubquiz-web/pull/216/checks) nachvollziehbar.

## Arbeitspakete

| AP | Implementierter Stand | Prüfung / Grenze |
|---|---|---|
| 1 Teams | Bingo-Teamzugänge und Teamabfrage ausgeblendet; andere Formate behalten ihre Verwaltung | Browser und Architekturregression |
| 2 Einstellungen | Zahnrad öffnet ein Formular oberhalb der Bingo-Liste; Stammdaten und öffentliche Kalenderangaben gemeinsam gespeichert; Reihenort und weitere öffentliche Vorgaben vererbt | PostgreSQL: Rechte, atomarer Rollback, Konflikte, stabile Kalender-UID, Datumsänderung ohne Spielstart |
| 3 Profil | Schwarzer Navigationsbutton auch auf hellen Headern, rosa Initialen, weißer Pfeil, gelber Hover/Fokus | Echte lokale Browserprüfung beider Kontexte, Dropdown, Escape und physischer gelber Hover bestanden; gehosteter Nachweis unten |
| 4 Kurz-URLs | Dauerhafte numerische Alias-ID; UUID und interne Beziehungen erhalten; Berechtigungen bleiben erforderlich | Parser-/Routingtests und PostgreSQL-Aliasprüfung; UUID-/Kurzpfade in Preview |
| 5 Neustart | Bestehender Start, bestätigter Reset auch nach Ende; neuer leerer Durchlauf, Hintergrundjournal bleibt erhalten | Zustands- und PostgreSQL-Tests: Karten/Wildcards unverändert, Retry/CAS, alte Fenster und ETag folgen ausschließlich nach Reset dem neuen Durchlauf |
| 6 Songauswahl | **Offen zur redaktionellen Freigabe. Ausschließlich Bestandsanalyse, keine Anlage oder Referenzänderung** | [Prüfbericht](bingo-event-operations-ap6.md), [75 Einträge als Markdown](bingo-event-operations-ap6-75.md), [CSV](bingo-event-operations-ap6-75.csv) |
| 7 Audio | Vorwärts, rückwärts, Stopp; ursprüngliche automatische Wiedergabe bleibt; Ausgabe nur in Präsentation, keine neue Ziehung | Testtöne und Browser: Richtungswechsel, kein Überlappen, unveränderte Spielgrenzen; tatsächliche Empfangsbestätigung nur bei frischer Rückmeldung desselben Browsers und Origins |
| 8 Pixel | Stufen 1–3 und Original beliebig wechseln; ausgeblendetes Bild erneut zeigen, Original ohne Lösungstext | Tatsächlich gespeicherte Varianten, keine geratenen Dateien; Unit-/Rendering-/Browserprüfung |
| 9 Startstufe | Pro Matching-Aufgabe 1/2/3, Standard 2; bewusstes Ergänzen vorhandener Varianten über regulären Content-Editor | Rechte-, Revisions-, Datei- und Retentionsprüfung; Speicherung/Neuladen und tatsächliche Startstufen im gehosteten Browser bestanden |

## Architektur und geänderte Dateien

Die bestehenden Anwendungsdienste behalten Authentifizierung, Rechte, Transaktionen, Revisionen, eingefrorene Inhalte und Medienretention. UI-Komponenten sammeln Eingaben und zeigen bestätigten Zustand. Die neue Einstellungs-Komponente führt die vorhandenen Stammdaten- und Veröffentlichungswriter in einer Transaktion zusammen. Kurze IDs werden ausschließlich an den autorisierten Routengrenzen auf UUIDs aufgelöst. Die bestehenden Moderations- und Präsentationskomponenten nutzen zusätzliche streng validierte Journalbefehle. Der Audioadapter bereitet bei Bedarf nur im Browser eine umgekehrte Wiedergabefassung vor.

Wesentliche Dateigruppen:

- `app/bingo/BingoEventSettings.tsx`, `settingsActions.ts`, `settingsRepository.server.ts`; `app/games/*`, `app/calendar/programme*`, `app/eventreihen/*`, `app/admin/eventreihen/EventSeriesManager.tsx`.
- `app/bingo/routeId*`, `BingoLink.tsx`, `[gameId]/layout.tsx` und bestehende Bingo-Seiten-/PDF-Routengrenzen; `app/events/*`, geteilte Designlinks.
- `app/components/UserMenu.tsx`.
- `app/bingo/live/eventRun.ts`, `eventRepository.server.ts`, `resetSuccessor.server.ts`, `pollVersion.server.ts`, Moderation/Präsentation, `DirectedAudio.tsx`, `audioDirection.ts`, `mediaReceipt.ts`.
- `app/bingo/matching/*`, `app/bingo/preparation/matching.ts`, zugehörige Fach-, Browser- und PostgreSQL-Tests.
- `prisma/schema.prisma`, additive Migration und daraus generierte Prisma-Dateien; exakte Releaseplan-/Deltaprüfungen im selben Feature-PR.
- Living Specifications unter `docs/architecture/bingo-*.md`, dieser Bericht sowie die getrennten AP6-Tabellen.
- Eng begrenzte isolierte Preview-Schritte, synthetische Fixtures und Testmedien; keine neue Abhängigkeit und kein zusätzlicher Operations-PR.

## Lokale technische Nachweise

| Prüfung | Ergebnis |
|---|---|
| TypeScript `tsc --noEmit` | Bestanden |
| ESLint geänderte Quelldateien, keine Warnungen erlaubt | Bestanden, einschließlich der inkrementellen Korrekturen: 0 Fehler und 0 Warnungen |
| Next.js Production-Build | Bestanden mit ausschließlich lokaler synthetischer Datenbankkonfiguration |
| Fach-/Plan-/Workflow-/Browser-Ausdrucktests | 68 gezielte Tests bestanden; zusätzliche gezielte Zustands-, Matching-, Kalender- und Renderingtests bestanden |
| Echte Chrome-Regressionen | Fünf Prüfungen bestanden: Matching-Wiedergabe, Spezialpräsentation, Matching-Editor, Hydrierung mit fremder Zeitzone, SourcePicker. Spezialpräsentation zusätzlich mit echter asynchroner Rückwärts-Decodierung, Richtungswechsel ohne Überlappung, Stopp, Audio-Ende und freien Bildwechseln ohne private Parallel-Lösung geprüft |
| Lokales Profilmenü mit gebautem CSS | Formular-Anker reproduziert; Sichtbar-Scrollen, schwarzer Grund/weißer Pfeil auf dunklem und hellem Header, echter gelber Maus-Hover, Dropdown und Escape bestanden |
| Reset-Status der Übersichten | Lokale Regression bestanden: neuester Reset = Vorbereitung, normales Ende = Beendet; Lauf-/Pause-/Zwischenrundenstatus unverändert; keine Initialisierung durch Listenlesen |
| Gesamte PostgreSQL-Bingo-Abnahme | Bestanden, einschließlich bestehender Lifecycle-, Karten-, Wildcard-, Content-, Berechtigungs- und synthetischer Dump/Restore-Prüfungen |
| Exakte Schema-Delta-/Rückprobe | Bestanden in wegwerfbarer lokaler Datenbank |
| AP6-CSV | 75 eindeutige Zahlen 1–75, 15 Spalten, Referenzen gegen Reader-Nachweis geprüft, UTF-8/BOM und Semikolon; keine Formelfelder |

Lokale PostgreSQL-Version 18; CI verwendet die verbindliche Version 17 und prüft das Delta erneut. Ein lokaler Build wurde durch die Sandbox blockiert; derselbe Build lief anschließend regulär außerhalb der Sandbox erfolgreich. Ein unter gleichzeitigem Build auftretender Transaktions-Wartefehler wurde ohne Änderung der Zeitlimits durch sequenzielle Wiederholung vollständig grün geprüft. Keine Prüfgrenze oder Schutzregel wurde gelockert.

Der erste PR-CI-Lauf deckte drei anzupassende Testannahmen auf: Der historische PR180-Test verglich den aktuellen Player noch wortwörtlich mit der alten Implementierung; jetzt prüft er die weiterhin geltenden Aktivierungs-/Timing-/Playerverträge einschließlich der ausdrücklich beauftragten Erweiterung, während die historische Laufzeit unverändert gepinnt bleibt. Die Repository-Fixtures erhalten nach ihren historischen Erhaltungsprüfungen das aktuelle additive Schema. Der Importgrenzen-Test ergänzt lediglich den Router-Export seiner Next-Fixture; die strengen Ausschlüsse für Mediengenerierung bleiben erhalten. Alle betroffenen Prüfungen sind lokal erneut bestanden, die vollständige CI wird am korrigierten Head wieder geprüft.

## Migration und Rückweg

`20261204100000_bingo_event_operations` ergänzt `game_drafts.public_id` (eindeutig, positiv, automatisch vergeben), `eventreihen.veranstaltungsort` und `game_public_events.image_url`. Bestehende UUIDs, Kartenzeilen und Beziehungen bleiben erhalten. Vollständiges Manifest und Schema-Hash sind im eng validierten `release/plan.json` gebunden; erwartete Basis ist `53640c9e` mit 87 Migrationen, danach 88.

Die isolierte Rückprobe prüft Katalog und Bestandszeilen. Ein produktiver Schema-Rückbau ist konservativ gesperrt, sobald Spiele bzw. neue Felder verwendet sind: veröffentlichte Kurz-IDs dürfen nicht verschwinden. Vor Nutzung der neuen Matchingfelder/Journalbefehle lesen alte Anwendungsversionen die unveränderten alten Spalten weiter. Nach deren Nutzung ist kein blindes Code-Downgrade zulässig, weil alte strenge Parser diese Erweiterungen nicht kennen. Im Fehlerfall anhalten und einen geprüften Vorwärtsfix vorbereiten. Keine Produktionsmigration oder Rückmigration wurde hier ausgeführt.

## Schutz gedruckter Karten und AP6

Die lesende Production-Analyse nutzt ausschließlich `pubquiz_backup_reader` in `REPEATABLE READ, READ ONLY`. Keine Eigentümerrolle, keine Rechteausweitung und keine rohen produktiven Zugangsdaten.

840 Kartenzeilen des tatsächlichen Abends unverändert: SHA-256 `21f02c9f9d1a4cb2fd82dfaf3ab3e0ae5a1de436abeea639140f21911560d3ff`. Alle 75 aktuellen Einträge sind mit der gebundenen zentralen Vorlage Revision 3 identisch. 45 ausgewählte Dateisnapshots sind vollständig und SHA-geprüft; 30 Einträge nutzen Browser-Vorlesen.

Bei Zahl 38 ist die **bereits bestehende** Differenz zwischen langer eingefrorener Druckbeschriftung und kurzer heutiger Content-Beschriftung dokumentiert. Keine Änderung oder Interpretation als Freigabe. AP6: **0 neue Fragen, 0 ersetzte Referenzen, 0 Inhaltsänderungen**. Die abweichende redaktionelle Songauswahl bleibt ausdrücklich offen; kein eigenständiger Ersatz der neun nicht zugeordneten Wunschtitel.

## Frühere gemeinsame Preview und technische Abnahme – Ausgangsstand 41e05274

**Technische Abnahme bestanden. Fachliche Abnahme und Production-Freigabe stehen aus.** AP6 enthält ausschließlich die abgeschlossene lesende Analyse und bleibt hinsichtlich Inhaltsänderungen ausdrücklich offen.

[PR #216](https://github.com/justphilgud/pubquiz-web/pull/216) · [gemeinsame Preview, synthetische Reihe](https://pubquiz-jjqtri4t7-just-phil-gud.vercel.app/bingo?series=14) · [Moderation](https://pubquiz-jjqtri4t7-just-phil-gud.vercel.app/bingo/99/moderation) · [Content mit Startstufen](https://pubquiz-jjqtri4t7-just-phil-gud.vercel.app/bingo/content/e07b4d70-8bbb-4761-a109-e0f7a6cc4ee7).
Der Testabend ist nach der Prüfung zurückgesetzt und bereit für die manuelle Review. Es handelt sich nicht um den echten Binglöckchen-Abend.

Exakter gehosteter Anwendungsstand: `41e0527404362fe7a19325eba1142abc169fbaa7`. Alle 26 CI-Checks grün: [CI](https://github.com/justphilgud/pubquiz-web/actions/runs/47345049988), [Safety](https://github.com/justphilgud/pubquiz-web/actions/runs/47345049976), [Bridge](https://github.com/justphilgud/pubquiz-web/actions/runs/47345050064).
[Geschützter isolierter Preview-Lauf 47346717983](https://github.com/justphilgud/pubquiz-web/actions/runs/47346717983) vollständig erfolgreich: Herkunft, exakte getestete Revision, Review-Identität, additive Migration, Deployment, gehostete Zwei-Fenster-Abnahme und anschließender Datenbankvergleich.

| Gehostete Prüfung | Ergebnis |
|---|---|
| Verwaltung und Kalender | Ein Formular oberhalb der Liste; keine Bingo-Teamsuche/-zuordnung; gemeinsame Speicherung, geerbter Ort/Link/Beschreibung und eigenes Bild; Datumsänderung mit stabiler Kalender-UID und höherer Sequenz; kein Spielstart durch Veröffentlichung |
| Profil und Navigation | Schwarzer Button, weißer Pfeil und rosa Avatar; Dropdown funktioniert. Kontrast auch auf der bestehenden hellen Kartenseite bestanden. UUID- und kurze numerische Wege funktionieren |
| Audio | Konfigurierte Erstwiedergabe, Vorwärts, Rückwärts, Wiederholung, Stopp; decodiertes 12-Sekunden-WAV mit 192.000 Frames bei 16 kHz; genau ein aktives Audioelement; vorherige Instanz pausiert; tatsächliche frische Statusbestätigungen; 8-Bit-Wiederholung erhalten |
| Pixel und Startstufen | Varianten regulär ergänzen, Startstufe 3 speichern/neu laden, Standard 2 wiederherstellen und konfigurierte 1 tatsächlich anzeigen; nach automatischer Ausblendung 3 → 1 → Original → 2 wechseln; ausgewählte Taste sichtbar rosa; Original ohne Lösungstext |
| Tatsächliche Bilddarstellung | Alle vier Bilder vollständig geladen und decodiert: 256 × 256 natürliche Pixel, jeweils 498 × 498 sichtbare Pixel. Screenshot nach Browser-Paint; ein bloßer Bildpfad gilt nicht als Nachweis |
| Reset und Neustart | Sicherheitsabfrage, Medien/Zustand beider Fenster neutral, neuer leerer Durchlauf, bereits geöffnetes Präsentationsfenster folgt dem Neustart und zeigt dessen neue 7; zweite Rücksetzung zeigt in der Übersicht „Vorbereitung“ |
| Unveränderte Testkarten | Alle 24 synthetischen Kartenzeilen und Kennungen bytegleich, SHA-256 `a0e01a27ec0b4b7148785db34777523e638850c6e36cea87f93b4e59cb472c1d`; alle 90 internen Beschriftungsslots und initialen Einstellungen unverändert; zwei beendete Durchläufe, Reset-Journal erhalten |
| Fehler und Isolation | 0 Browserausnahmen, 0 Proxyfehler, 0 verweigerte Transportanfragen; ausschließlich neue synthetische Testdaten, 0 AP6-Fragen, 0 Production-Schreibvorgänge |

Maschinenlesbare Nachweise: [gehosteter Bericht](assets/bingo-event-operations/hosted-report.json), [Datenbankvergleich](assets/bingo-event-operations/integrity.json), [lokaler Profil-/Hover-Nachweis](assets/bingo-event-operations/profile-local.json). Der Linux-Headless-Browser meldet `(hover:hover)=false`; ein gehosteter physischer gelber Maus-Hover wird deshalb nicht behauptet. Er ist separat lokal mit tatsächlicher Komponente und gebautem CSS bestanden, einschließlich Dropdown, Escape und beider Headerfarben.

### Sichtgeprüfte Screenshots

[Einstellungsformular oberhalb der Liste](assets/bingo-event-operations/settings-and-profile.png) · [gespeicherte Startstufen 1 und 2](assets/bingo-event-operations/initial-pixel-stage.png) · [neuer Durchlauf im offenen Präsentationsfenster](assets/bingo-event-operations/fresh-presentation.png) · [kurzer Kartenpfad und Profilkontrast auf hellem Header](assets/bingo-event-operations/numeric-card-navigation.png).

![Bestätigte Pixelstufe 2 sichtbar markiert in der Moderation](assets/bingo-event-operations/media-controls.png)

![Tatsächlich geladenes Original der synthetischen Testgrafik ohne Kartenlösung im Publikum](assets/bingo-event-operations/pixel-original-no-answer.png)

![Nach dem zweiten Reset wieder Vorbereitung mit denselben 24 Testkarten](assets/bingo-event-operations/reset-overview-prepared.png)

### Korrekturen und Prüfumfang

Vorläufe deckten Testtreiberfehler auf: Variablenschatten, Menüvertrag/Scrollposition, verspätete Navigation nach Speichern, vorhandener Startdialog, asynchrone Eingaben und Bestätigungen sowie unzulässige DOM-Rückgabewerte über DevTools. Der sequenzielle Treiber wartet auf bestätigte Schreibzustände; der Revisionsschutz bleibt unverändert. Eine ungeeignete synthetische Logo-URL wurde durch eine tatsächliche lokale Datei ersetzt, ohne den bestehenden Asset-Guard zu lockern. Ein Eindeutigkeitskonflikt bei der Anlage einer synthetischen Testreihe ließ sich durch eine einzelne Wiederholung mit unverändertem Commit lösen; keine Datenbereinigung oder Sequenz-/Rechtereparatur.

Als tatsächliche Anwendungslücken wurden die Reset-Anzeige der Übersichten, die sichtbare Medienauswahl sowie der Profilkontrast auf hellen Headern korrigiert und mit Regressionen gesichert. Die Bildprüfung wurde nach einem zu früh aufgenommenen Screenshot ausdrücklich um Decodierung und sichtbare Fläche ergänzt; die oben abgelegten Bilder stammen aus dem danach vollständig erfolgreichen Lauf. Ein zuvor unveränderter Board-Test nutzt nach dem in CI beobachteten halbfertigen DevTools-Start den vorhandenen geprüften Warte-Helper, mit unverändertem Zeitbudget. Keine fachliche Prüfung oder Schutzregel wurde gelockert.

Die Preview-Environment-Regel ergänzt ausschließlich den ausdrücklich genehmigten exakten Branch; alle bisherigen Regeln und Schutzmetadaten bleiben erhalten. Kein Production-Environment verändert. Releaseplan und exakte additive Delta-/Rückprobe befinden sich im selben Feature-PR, ohne zusätzlichen Operations-PR und ohne zusätzliche Feature-Push-CI.

Der damalige Nachweiscommit ergänzte ausschließlich diese Dokumentation und die oben genannten Bilder/JSON-Dateien. Die geprüfte Anwendung dieser früheren gemeinsamen Preview blieb unverändert. Für den aktuellen korrigierten Stand und dessen CI gilt der Nachtrag am Anfang dieses Berichts.

Bekannte Grenzen:

- Eine neue Ziehung soll erst nach Bestätigung vorheriger Schreibbefehle veröffentlicht werden. Überschneidende Befehle können weiterhin einen Revisionskonflikt auslösen; die Eingabe bleibt erhalten. Keine automatische Wiederholung oder Umdeutung eines abgewiesenen Befehls.

- Browser-Autoplay kann eine bewusste Aktivierung im Präsentationsfenster verlangen. Der vorhandene Aktivierungsablauf bleibt erhalten. Physische Lautsprecher und echte Musikaufnahmen sind durch synthetische Audiotests nicht abgenommen.
- Die Moderation zeigt nur bei frischer Rückmeldung im selben Browser und Origin einen bestätigten Wiedergabestatus. Über andere Geräte meldet sie wahrheitsgemäß den angeforderten Zustand; kein vorgetäuschtes Abspielsignal.
- Bestehende Pixelzuordnungen mit nur einer eingefrorenen Stufe benötigen das bewusste Ergänzen tatsächlich vorhandener Varianten und Speichern vor dem Spielstart. Fehlende Dateien bleiben gesperrt. Laufende und historische Fassungen werden nicht verändert.
- Im konkreten Film-und-Musik-Bestand würde die bestehende Drucktext-Differenz bei Zahl 38 nach dem unveränderten exakten Karten-Guard auch das Speichern ergänzter Pixelvarianten blockieren. Das ist aus lesendem Bestand und Writer-Code abgeleitet, kein produktiver Schreibversuch. Vor einer späteren Inhaltsbearbeitung ist die Druckreferenz redaktionell zu klären; keine automatische Reparatur oder Lockerung.
- Neue Abendbefehle betreffen V2; Legacy-V1-Journale werden nicht umgeschrieben. Ein Reset erhält das Hintergrundjournal und bindet private historische Zusatzdaten weiter an deren alten Durchlauf.
- Nach einer später freigegebenen Veröffentlichung müssen noch auf altem Anwendungscode laufende Browserfenster neu geladen werden, bevor neue Matchingfelder oder Journalbefehle genutzt werden. Die automatische Reset-/Neustart-Synchronisierung ist für Fenster der neuen Anwendung geprüft; alte strenge Parser kennen die Erweiterungen nicht.
- Die tatsächliche physisch gedruckte Datei lässt sich aus Datenbankeinträgen allein nicht bestätigen.

Production bleibt unverändert. Eine spätere Veröffentlichung braucht fachliche Freigabe und den bestehenden geschützten Release-Ablauf.
