# Bingo-Betrieb – gemeinsamer Umsetzungs- und Abnahmebericht

Stand: 04.12.2026. Branch `codex/bingo-event-operations`, Basis `53640c9e96d1ef9f958860850ba40e046dc1b711`. Technische lokale Prüfung abgeschlossen; CI und gehostete Preview werden unten nachgetragen. **Kein Merge, kein Production-Deployment und keine produktiven Inhaltsänderungen.**

## Arbeitspakete

| AP | Implementierter Stand | Prüfung / Grenze |
|---|---|---|
| 1 Teams | Bingo-Teamzugänge und Teamabfrage ausgeblendet; andere Formate behalten ihre Verwaltung | Browser und Architekturregression |
| 2 Einstellungen | Zahnrad öffnet ein Formular oberhalb der Bingo-Liste; Stammdaten und öffentliche Kalenderangaben gemeinsam gespeichert; Reihenort und weitere öffentliche Vorgaben vererbt | PostgreSQL: Rechte, atomarer Rollback, Konflikte, stabile Kalender-UID, Datumsänderung ohne Spielstart |
| 3 Profil | Schwarzer Navigationsbutton auch auf hellen Headern, rosa Initialen, weißer Pfeil, gelber Hover/Fokus | Echte lokale Browserprüfung beider Kontexte, Dropdown, Escape und physischer gelber Hover bestanden; gehosteter Nachweis unten |
| 4 Kurz-URLs | Dauerhafte numerische Alias-ID; UUID und interne Beziehungen erhalten; Berechtigungen bleiben erforderlich | Parser-/Routingtests und PostgreSQL-Aliasprüfung; UUID-/Kurzpfade in Preview |
| 5 Neustart | Bestehender Start, bestätigter Reset auch nach Ende; neuer leerer Durchlauf, Hintergrundjournal bleibt erhalten | Zustands- und PostgreSQL-Tests: Karten/Wildcards unverändert, Retry/CAS, alte Fenster und ETag folgen ausschließlich nach Reset dem neuen Durchlauf |
| 6 Songauswahl | **Offen zur redaktionellen Freigabe. Ausschließlich Bestandsanalyse, keine Anlage oder Referenzänderung** | [Prüfbericht](bingo-event-operations-ap6.md), [75 Einträge als Markdown](bingo-event-operations-ap6-75.md), [CSV](bingo-event-operations-ap6-75.csv) |
| 7 Audio | Vorwärts, rückwärts, Stopp; ursprüngliche automatische Wiedergabe bleibt; Ausgabe nur in Präsentation, keine neue Ziehung | Testtöne und Browser: Richtungswechsel, kein Überlappen, unveränderte Spielgrenzen; tatsächliche Empfangsbestätigung nur bei frischer Rückmeldung desselben Browsers |
| 8 Pixel | Stufen 1–3 und Original beliebig wechseln; ausgeblendetes Bild erneut zeigen, Original ohne Lösungstext | Tatsächlich gespeicherte Varianten, keine geratenen Dateien; Unit-/Rendering-/Browserprüfung |
| 9 Startstufe | Pro Matching-Aufgabe 1/2/3, Standard 2; bewusstes Ergänzen vorhandener Varianten über regulären Content-Editor | Rechte-, Revisions-, Datei- und Retentionsprüfung; Speicherung/Neuladen und Startstufe im Browser vorgesehen |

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

## Gemeinsame Preview und technische Abnahme

[PR #216](https://github.com/justphilgud/pubquiz-web/pull/216), weiterhin Draft. Die abschließende gehostete Gesamtprüfung ist noch offen; keine fachliche Abnahme oder Production-Freigabe behauptet.

Der letzte vollständig grüne CI- und gehostete Teilnachweis betrifft `f8ad20966a2fc85a8e8c93855710b86cb216d4cb`: 26 Checks grün, darunter [CI](https://github.com/justphilgud/pubquiz-web/actions/runs/47329933991), [Safety](https://github.com/justphilgud/pubquiz-web/actions/runs/47329933838) und [Bridge](https://github.com/justphilgud/pubquiz-web/actions/runs/47329933924).
[Preview-Lauf 47331225733](https://github.com/justphilgud/pubquiz-web/actions/runs/47331225733) bestätigt:

- Geschützte Runtime-/Commit-/Review-DB-Identität, UUID- und Kurzpfade sowie fehlende Bingo-Teamoberfläche.
- Ein gemeinsames Einstellungsformular, öffentliches Speichern mit geerbtem Ort/Reservierungslink/Beschreibung und eigenem Bild; Datumsänderung mit stabiler Kalender-UID und höherer Sequenz, ohne einen Durchlauf zu starten.
- Profilfarben und Dropdown. Der Linux-Headless-Browser meldet `(hover:hover)=false`; keine behauptete gehostete gelbe Hover-Farbe. Der native gelbe Maus-Hover ist separat lokal mit echter Komponente und gebautem CSS bestanden.
- Vorhandene autorisierte Pixelvarianten ergänzen, Startstufen speichern/neu laden und den Standard 2 wiederherstellen.
- Regulär bestätigter Spielstart und Wechsel zur zweiten Themenrunde. Tatsächliche Vorwärts-/Rückwärtswiedergabe, ein decodiertes 12-Sekunden-WAV (192.000 Frames bei 16 kHz, ein Kanal), alte Instanz pausiert, genau ein aktives Audioelement, bestätigter Stopp und bestehende 8-Bit-Wiederholung.

Die Gesamtprüfung stoppte anschließend: Der Treiber veröffentlichte eine neue Zahl, während die vorherige Medienaktion noch gespeichert wurde. Der unveränderte Revisionsschutz wies sie korrekt ab und erhielt die Eingabe. Der sequenzielle Abnahmetreiber wartet jetzt vor jeder Ziehung auch auf die Bestätigung sämtlicher vorheriger Schreibbefehle. Die normale Zahleneingabe bleibt während Medien-Schreibzugriffen bewusst editierbar; kein automatisches Umdeuten oder Wiederholen eines abgewiesenen Befehls. Die korrigierte Gesamtprüfung wird erst nach grüner CI erneut gestartet.

Frühere Vorläufe korrigierten Testtreiberfehler (Variablenschatten, Menüvertrag, Anker-Scrollen, verspätete RSC-Navigation, vorhandener Startdialog, asynchrones Zahlenfeld und DevTools-DOM-Rückgabewerte) sowie eine ungültige synthetische Logo-URL. Die drei korrigierten DOM-Referenzausdrücke wurden zusätzlich durch natives lokales Chrome DevTools geprüft. Der bestehende Asset-Guard bleibt streng: Live-Logo als enthaltene lokale Datei, öffentliches Kalenderbild separat als HTTP-URL. Als tatsächlicher Anwendungsfehler wurde die Reset-Anzeige der Übersichten korrigiert und mit eigener Regression abgesichert. Keine Schutzregel oder fachliche Prüfung wurde gelockert.

Die isolierte Preview-Environment-Regel wurde ausschließlich um den ausdrücklich genehmigten exakten Branch ergänzt; alle vorherigen Regeln und Schutzmetadaten sind unverändert. Kein Production-Environment verändert. Alle gehosteten Schreibprüfungen betreffen ausschließlich neue synthetische Veranstaltungen, Testtöne und geometrische Pixelbilder in der genehmigten Review-Datenbank. Keine echten Quizdaten oder Bewertungen.

Der ergänzende Lauf `47334484515` brach im ersten Versuch vor dem Browser an einer eindeutigen synthetischen Testreihen-ID ab (`23505`). Eine einzelne Wiederholung mit unverändertem grünem Commit konnte neue Testdaten regulär anlegen; keine Datenbereinigung, Sequenzreparatur oder Rechteänderung. Sie erreichte initiale Pixelanzeige, automatische Ausblendung und manuelle Bildübertragung. Der Treiber prüft die lokale Auswahlmarkierung jetzt erst nach deren Speicherbestätigung; eine schneller eintreffende Präsentationsantwort genügt dafür nicht. Dabei wurde außerdem die zuvor nur semantische Auswahlmarkierung tatsächlich sichtbar ergänzt: rosa Hintergrund, dunkler Text und dunkle Zusatzmarkierung im vorhandenen Moderations-Stylesheet. Die echte lokale Chrome-Regression mit allen vier Wechseln und deaktiviertem Zustand ist bestanden. Der gehostete Test verlangt künftig zusätzlich die tatsächlich berechnete rosa Farbe.

[Lauf 47338671652](https://github.com/justphilgud/pubquiz-web/actions/runs/47338671652) für `041f2a85` bestand erstmals den gesamten automatischen Browserdurchlauf und den anschließenden Kartenvergleich: 24 synthetische Karten und Kennungen unverändert, zwei zurückgesetzte Durchläufe, alle 90 internen Beschriftungsslots unverändert, Neustart im offenen Präsentationsfenster und Übersicht wieder „Vorbereitung“. Beim visuellen Gegencheck war das Originalbild im Screenshot jedoch noch nicht sichtbar. Der Test wird deshalb verschärft: Er wartet auf vollständig geladene, tatsächlich decodierte Bildpixel und eine sichtbare Fläche von mindestens 80 × 80 Pixeln; reine `src`-Attribute genügen nicht mehr. Die lokale echte Browserregression hat diese Bildprüfung für sämtliche vier Varianten bestanden. Die abschließende gehostete Bildprüfung bleibt bis zu ihrer tatsächlichen Ausführung offen.

Die verschärfte Bildregression bestand auch in CI `47340267932`. Dort scheiterte ein anderer, zuvor unveränderter Test (`board.browser.test.ts`) vor dem eigentlichen Browsercheck an einer unvollständig geschriebenen DevTools-Datei und dadurch ungültigen WebSocket-URL. Er verwendet jetzt den bereits vorhandenen geprüften `waitForChromeEndpoint`-Helper mit unverändertem 30-Sekunden-Budget. Dessen bestehende Regressionen für fehlende, leere und halbfertige Dateien sind bestanden; keine fachliche Prüfung oder Zeitgrenze wurde gelockert.

[Lauf 47343372793](https://github.com/justphilgud/pubquiz-web/actions/runs/47343372793) bestand die vollständige strengere Abnahme samt sichtbaren und decodierten Bildern: alle vier Varianten 256 × 256 natürliche Pixel, jeweils 498 × 498 sichtbare Pixel; das Originalbild ist auch im Screenshot tatsächlich sichtbar. Kartenvergleich, Reset und Neustart sind erneut grün. Die zusätzliche Sichtprüfung der Kartenseite zeigte jedoch den weißen Profilpfeil auf einer bestehenden hellen Navigation. Der Button erhält deshalb global den laut Auftrag ebenfalls zulässigen schwarzen Grund; Textkontrast, rosa Avatar, Dropdown und Escape sind für beide Header-Kontexte mit echter Komponente und tatsächlichem CSS lokal bestanden. Die gehostete Kartenseitenprüfung verlangt nun ebenfalls schwarzen Grund und weißen Pfeil.

Bekannte Grenzen:

- Browser-Autoplay kann eine bewusste Aktivierung im Präsentationsfenster verlangen. Der vorhandene Aktivierungsablauf bleibt erhalten. Physische Lautsprecher und echte Musikaufnahmen sind durch synthetische Audiotests nicht abgenommen.
- Die Moderation zeigt nur bei frischer Rückmeldung im selben Browser einen bestätigten Wiedergabestatus. Über andere Geräte meldet sie wahrheitsgemäß den angeforderten Zustand; kein vorgetäuschtes Abspielsignal.
- Bestehende Pixelzuordnungen mit nur einer eingefrorenen Stufe benötigen das bewusste Ergänzen tatsächlich vorhandener Varianten und Speichern vor dem Spielstart. Fehlende Dateien bleiben gesperrt. Laufende und historische Fassungen werden nicht verändert.
- Im konkreten Film-und-Musik-Bestand würde die bestehende Drucktext-Differenz bei Zahl 38 nach dem unveränderten exakten Karten-Guard auch das Speichern ergänzter Pixelvarianten blockieren. Das ist aus lesendem Bestand und Writer-Code abgeleitet, kein produktiver Schreibversuch. Vor einer späteren Inhaltsbearbeitung ist die Druckreferenz redaktionell zu klären; keine automatische Reparatur oder Lockerung.
- Neue Abendbefehle betreffen V2; Legacy-V1-Journale werden nicht umgeschrieben. Ein Reset erhält das Hintergrundjournal und bindet private historische Zusatzdaten weiter an deren alten Durchlauf.
- Nach einer später freigegebenen Veröffentlichung müssen noch auf altem Anwendungscode laufende Browserfenster neu geladen werden, bevor neue Matchingfelder oder Journalbefehle genutzt werden. Die automatische Reset-/Neustart-Synchronisierung ist für Fenster der neuen Anwendung geprüft; alte strenge Parser kennen die Erweiterungen nicht.
- Die tatsächliche physisch gedruckte Datei lässt sich aus Datenbankeinträgen allein nicht bestätigen.

Production bleibt unverändert. Eine spätere Veröffentlichung braucht fachliche Freigabe und den bestehenden geschützten Release-Ablauf.
