# Bingo-Betrieb – gemeinsamer Umsetzungs- und Abnahmebericht

Stand: 04.12.2026. Branch `codex/bingo-event-operations`, Basis `53640c9e96d1ef9f958860850ba40e046dc1b711`. AP1–AP5 und AP7–AP9 implementiert und technisch in der gemeinsamen Preview abgenommen; AP6-Bestandsanalyse abgeschlossen, Inhaltsänderungen bleiben offen. Fachliche Freigabe steht aus. **Kein Merge, kein Production-Deployment und keine produktiven Inhaltsänderungen.**

**Früherer Zwischenstand vor dem unten dokumentierten Layoutbefund:** Pixelbilder bleiben dauerhaft sichtbar; Outro-Einstieg und Phil-Gud-Typografie wurden gezielt korrigiert. Aktueller gehosteter Anwendungsstand ist `7c6f3e769424abd6793633c6f6b8e843d3bbd9df`. Die weiter unten dokumentierte Abnahme von `41e05274` bleibt der frühere Ausgangsstand. Keine erneute AP6-Inhaltsbearbeitung oder neue Migration. Fachliche Freigabe steht weiterhin aus.

## Neue Rückmeldung: feste Folien wie im Quiz

**Erneute technische Abnahme nach Sichtprüfung erforderlich.** Der neue Screenshot widerlegt die frühere vollständige Layoutabnahme der Buchungsfolie: Geprüft war die Schrift, nicht deren vollständiger Rahmen. Die früheren Nachweise bleiben historische Belege für Pixel/Outro/Integrität, ersetzen keine aktuelle Layoutprüfung.

Bingo verwendet nun die echten Quiz-Editorbausteine und dieselben Präsentationskomponenten für alle neun festen Folien. Buchungsfelder und QR-Ziel sind individuell pflegbar. Die tatsächliche gemeinsame FixedSlideFields-Komponente wird auch von beiden Quiz-Pflegeseiten verwendet. Gespeicherte Einzelvorschauen ändern keinen Livezustand. Zwei öffentliche Bingo-/Gesamtkalender und die eigene Gewinnerrunde bleiben fachlich getrennt. Keine neue Migration/Abhängigkeit, keine produktiven Inhaltsänderungen; AP6 bleibt unverändert offen.

Lokale Nachweise: 199 Tests bestanden, eine PostgreSQL-Prüfung lokal mangels Test-DB übersprungen (Pflicht in der CI); Einzelfolien-/Legacy-/Validierungstests und drei Tests der signierten Upload-Route bestanden. Nativer Chrome vergleicht neun Folien in zwei Designs bei 1280×720, 1366×768, 1920×1080 und 900×1000 (72 Kombinationen, jeweils Quiz/Bingo). Buchungselemente sind vollständig sichtbar, Schriftrollen und Buchungsgeometrie stimmen überein, QR-Codes werden in tatsächlicher gerenderter Größe decodiert. Der zusätzliche native Audiovergleich zeigt mit echter zweisekündiger WAV-Metadatenquelle in Quiz und Bingo denselben sichtbaren Intro-Countdown `00:02`, ohne Spielstart oder hörbare Wiedergabe. Die Wiederaufnahme ist an den Bingo-Durchlauf gebunden. Der bestehende Bingo-Abend-Browsertest besteht mit Einzel-Speicherung, erhaltenen Panelentwürfen und den bisherigen Outro-/Moderationsregressionen.

Zusätzliche Markenkorrektur: Website `https://philgud.events/`, Instagram `@philgud.events`, neues Standard-QR-Ziel Website. Exakt bekannte ehemalige Instagram-Standardkontakte werden beim Lesen auf das neue Instagramprofil abgebildet; eigene Ziele/Leerwerte bleiben erhalten. Bekannte alte Kalender-Standardtexte und sichtbare Vorlagenbezeichnungen sind aktualisiert. Technische Template-IDs und gespeicherte Design-/Kartensnapshots behalten ihre Identität. Keine produktive Datenkorrektur.

TypeScript und ESLint aller geänderten Quelldateien ohne Warnungen bestanden. Drei native Browserprüfungen (72 Folienkombinationen, persistente Pixelbilder und Bingo-Abend mit Folienpflege) bestanden. Der zusätzliche Audiotest traf einmal auf einen ausschließlich beim Aufräumen gesperrten Windows-Chrome-Profilordner; separat unverändert erneut bestanden. [Lokaler Layout-/QR-Bericht](assets/bingo-event-operations-fixed-slides/local-report.json).

![LOVD: dieselbe Buchungsfolie wie im Quiz, mit aktueller Website/Instagram](assets/bingo-event-operations-fixed-slides/lovd-ungegoogelt-booking-1280.png)

![Phil Gud: geteilte Überschriften-/Leseschriften und vollständiger QR-Code](assets/bingo-event-operations-fixed-slides/phil-gud-booking-1280.png)

Zusätzlicher Regressionsfall: Leere Bingo-Regeln bleiben leer und erben niemals Quiz-Standardregeln mit Teamhinweisen. Der erste Preview-Anlauf 47386468236 wurde dafür noch während npm ci, vor Deployment und synthetischer Datenanlage, beendet. Der vorherige Commit 166e7922 bestand alle 26 CI-Checks; der abschließende Adapterstand erhält eine eigene vollständige CI.

Zwischenpreview [47391172971](https://github.com/justphilgud/pubquiz-web/actions/runs/47391172971), Anwendung `13f9554e`: Workflow, Speicherung, reine Vorschau, QR-Decodierung und Kartenintegrität bestanden. **Die Sichtprüfung hat die Kalenderfolie dennoch ausdrücklich nicht abgenommen**, weil alte, spezifischere Ein-Kalender-Regeln die neue Zweieransicht überlagerten. Dieser Zwischenstand ist kein Layout-Abnahmenachweis.

Die korrigierte gemeinsame QR-Komponente besitzt nun ihre eigene Größen-/Rasterberechnung; unmarkierte Legacy-Kalender behalten ihre bisherigen Regeln. Der neue DOM-Range-Prüfer kontrolliert echte Textflächen, Clipping-Vorfahren und Überlagerung durch QR-Codes. Er läuft lokal und gehostet identisch. 72 gepaarte Varianten sowie 20 weitere Quiz-Designfälle mit tatsächlicher Komm.ONE-CSS bestanden; ein absichtlich erzeugter alter Fehler wird zuverlässig abgewiesen. QR-Größen hängen auch vom tatsächlich verfügbaren Inhaltsbereich ab. Keine Textänderung, keine Kartenänderung.

![Korrigierter Kalender im Phil-Gud-Design](assets/bingo-event-operations-fixed-slides/phil-gud-calendar-1280.png)

Neue CI, gemeinsame Preview und gehostete Abnahme werden nach erfolgreichem Abschluss hier ergänzt. Kein Merge oder Production-Deployment.

## Nachtrag: Pixelbild, tatsächliches Outro und durchgängige Publikumsschrift

- **Pixelbild:** Der Server projiziert für echte Pixelquellen einschließlich explizitem Original `persistUntilNextDraw`. Der Player hält das Bild ohne Ablauf nach `imageSeconds` sichtbar. Startverzögerung sowie Pause/Stopp/Verbindungs- und Rundengrenzen bleiben erhalten. Andere Bilder und Audio behalten ihre bisherigen Enden; gedruckte Karten und gespeicherte Matching-/Druckfassungen werden nicht verändert. Der Editor erklärt diese Unterscheidung.
- **Outro-Befund:** Der konkret lesend geprüfte synthetische Testabend 99 hatte die zweite Runde geschlossen, die erste aber noch offen. Die letzte Zwischenansicht leitete ihre kompakte Foliennavigation vom noch gespeicherten Intro ab und konnte so wieder „countdown“ anzeigen. Sie richtet sich jetzt ausdrücklich auf Outro aus. Offene Runden werden erklärt; ein sichtbarer endgültiger Abschluss verwendet den vorhandenen `end`-Befehl mit ausdrücklicher Bestätigung und allen bisherigen Sperren. Bei freiem Outro wird die bestehende Ceremony-Action mit `placement: outro` verwendet. Kein stiller Abschluss, keine Änderung an Rechten, CAS oder Gewinnprüfung.
- **Schrift:** Ein CSS-Modul am bestehenden `AudienceClient` begrenzt die Phil-Gud-Schrift auf die gesamte Bingo-Publikumsfläche. Rundentitel, Intro-/Outrotexte, Kalender, Buchung und Gewinnerrunde verwenden dieselbe vorhandene WOFF-Datei. Verwaltung, Moderation, Quiz und Druck bleiben getrennt. Keine neue Schriftdatei oder Abhängigkeit.

Lokale Regressionen: **20 gezielte Prüfungen bestanden**, einschließlich echter Chrome-Prüfungen mit gebauter App-CSS, dauerhafter Sichtbarkeit über die alte Bilddauer hinaus, Polling, Wiederverbindung und erneutem Mounten, allen vier Pixelvarianten ohne Lösungsleck, konkretem offenen-Vorrundenfall samt unbestätigt wirkungslosem Abschlussbutton, expliziter Outro-Auswahl statt Intro sowie geladener Phil-Gud-Schrift auf allen Publikumsfolien. TypeScript und ESLint sämtlicher geänderter Quelldateien ohne Warnungen bestanden. Der lokale Outro-Screenshot wurde visuell geprüft.

**Aktuelle gemeinsame Preview:** [Bingo-Übersicht, synthetische Reihe 15](https://pubquiz-hz2x7op6c-just-phil-gud.vercel.app/bingo?series=15) · [frisch geprüfter Testabend 100](https://pubquiz-hz2x7op6c-just-phil-gud.vercel.app/bingo/100/moderation) · [bisheriger manueller Testabend 99 auf der neuen Version](https://pubquiz-hz2x7op6c-just-phil-gud.vercel.app/bingo/99/moderation). Der bisherige manuelle Testabend wurde durch die neue Abnahme nicht zurückgesetzt. Der neue Abnahmeabend ist wieder vorbereitet. Bestehende Preview-Benutzer bleiben erhalten.

Alle **26 CI-Checks des exakten Anwendungsstands grün**: [CI 47369190598](https://github.com/justphilgud/pubquiz-web/actions/runs/47369190598), [Safety 47369190557](https://github.com/justphilgud/pubquiz-web/actions/runs/47369190557), [Bridge 47369190795](https://github.com/justphilgud/pubquiz-web/actions/runs/47369190795). [Isolierter Preview-Lauf 47371608303](https://github.com/justphilgud/pubquiz-web/actions/runs/47371608303) vollständig erfolgreich.

| Gehosteter Nachweis der Korrekturen | Ergebnis |
|---|---|
| Pixelbild | Nach 6,2 Sekunden bei gespeicherter Bilddauer von 5 Sekunden weiter sichtbar; danach vollständiger Präsentations-Reload und dieselbe alte Bildstufe weiter sichtbar |
| Freie Pixelwahl | 3 → 1 → Original → 2 mit tatsächlich geladenen 256×256-Dateien und jeweils rund 442×442 sichtbaren Pixeln; keine Kartenlösung; neue Ziehung verwendet wieder die konfigurierte Startstufe |
| Konkreter Outro-Fehlerfall | Letzte Runde geschlossen, frühere noch offen: ausdrücklicher Outro-Hinweis statt Intro-Navigation; bestätigter regulärer Abendabschluss zeigt tatsächlich „Bis zum nächsten Mal / Danke fürs Mitspielen!“ |
| Outro-Folge und Schrift | Danach Frageneinreichung, Bingo-Kalender und Buchung erfolgreich angezeigt; auf allen vier Flächen Phil-Gud-Schrift geladen und tatsächliche Schriftfamilie des sichtbaren Textes geprüft |
| Regressionen | Ursprüngliche Verwaltungs-, Kalender-, Audio-/Richtungs-/Stopp-, Reset- und Fensterprüfungen erneut bestanden; keine Browserausnahmen, Proxyfehler oder verweigerten Transportanfragen |
| Kartenintegrität | Alle 24 neuen synthetischen Karten und Kennungen sowie 90 Beschriftungsslots unverändert; SHA-256 `38e16a5866c65e259dc411448f5ab1231f37e33c10c67b3b1fb6c81ecb84e43e`; zwei beendete Testdurchläufe, anschließend wieder vorbereitet |

Sichtgeprüfte Nachweise: [dauerhaft sichtbare anfängliche Pixelstufe](assets/bingo-event-operations-feedback/pixel-persistent-initial.png) · [Original ohne Lösung](assets/bingo-event-operations-feedback/pixel-original-no-answer.png) · [tatsächliches Outro mit Phil-Gud-Schrift](assets/bingo-event-operations-feedback/outro-announcements.png). Maschinenlesbar: [gehosteter Bericht](assets/bingo-event-operations-feedback/report.json), [Kartenvergleich](assets/bingo-event-operations-feedback/integrity.json).

Der abschließende Nachweiscommit ergänzt ausschließlich diesen Bericht und diese Bilder/JSON-Dateien. Die geprüfte Anwendung der Preview bleibt unverändert; dafür wird kein zusätzlicher Vercel-Build gestartet. Seine CI ist unter den [aktuellen PR-Checks](https://github.com/justphilgud/pubquiz-web/pull/216/checks) nachvollziehbar. Kein Merge, kein Production-Deployment und kein Production-Backup.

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
