# Bingo-Betrieb – gemeinsamer Umsetzungs- und Abnahmebericht

Stand: 04.12.2026. Branch `codex/bingo-event-operations`, Basis `53640c9e96d1ef9f958860850ba40e046dc1b711`. Technische lokale Prüfung abgeschlossen; CI und gehostete Preview werden unten nachgetragen. **Kein Merge, kein Production-Deployment und keine produktiven Inhaltsänderungen.**

## Arbeitspakete

| AP | Implementierter Stand | Prüfung / Grenze |
|---|---|---|
| 1 Teams | Bingo-Teamzugänge und Teamabfrage ausgeblendet; andere Formate behalten ihre Verwaltung | Browser und Architekturregression |
| 2 Einstellungen | Zahnrad öffnet ein Formular oberhalb der Bingo-Liste; Stammdaten und öffentliche Kalenderangaben gemeinsam gespeichert; Reihenort und weitere öffentliche Vorgaben vererbt | PostgreSQL: Rechte, atomarer Rollback, Konflikte, stabile Kalender-UID, Datumsänderung ohne Spielstart |
| 3 Profil | Transparenter Navigationsbutton, rosa Initialen, weißer Pfeil, gelber Hover/Fokus | Rendering und gehostete Browserprüfung vorgesehen |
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
| Lokales Profilmenü mit gebautem CSS | Formular-Anker reproduziert; Sichtbar-Scrollen, echter gelber Maus-Hover, Dropdown und Escape bestanden |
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

## Gemeinsame Preview und noch offene Abnahme

[PR #216](https://github.com/justphilgud/pubquiz-web/pull/216). Anwendungsstand `8264f843521a23c782583f2c3435ff83b5db40e5`: sämtliche 26 Checks grün, darunter [CI](https://github.com/justphilgud/pubquiz-web/actions/runs/47305994941), [Safety](https://github.com/justphilgud/pubquiz-web/actions/runs/47305994834) und [Bridge](https://github.com/justphilgud/pubquiz-web/actions/runs/47305994988).

Erste [isolierte Preview](https://pubquiz-2tfqvocpl-just-phil-gud.vercel.app), [Workflow 47307528181](https://github.com/justphilgud/pubquiz-web/actions/runs/47307528181): Herkunft, SHA, Review-Identität, additive Migration und Deployment erfolgreich. Die fehlende Preview-Environment-Branchregel wurde ausschließlich um den ausdrücklich genehmigten exakten Branch ergänzt; alle vorherigen Regeln und Schutzmetadaten sind unverändert. Kein Production-Environment verändert.

Der erste gehostete Test brach noch vor dem Login an einem lokalen Variablenschatten im neuen Abnahmeskript ab. Browser-Profilpfad und Profilbutton-Messung tragen jetzt unterschiedliche Namen; eine strenge `no-use-before-define`-Prüfung schützt diesen Test zusätzlich. Die Anwendung war dabei noch nicht fachlich geprüft. Die korrigierte gehostete Prüfung und Screenshots werden nach tatsächlicher Ausführung ergänzt. Noch keine fachliche Abnahme oder Production-Empfehlung für AP6.

Weiterer gehosteter Teilnachweis für `cf4d5308`, [Lauf 47316685322](https://github.com/justphilgud/pubquiz-web/actions/runs/47316685322): Login, geschützte Runtime-/DB-Identität, UUID-/Kurzpfade, gemeinsames Formular, Profilfarben/Dropdown, Veröffentlichung mit vererbten Angaben und Datumsänderung erfolgreich. Dieser Linux-Headless-Browser meldet `(hover:hover)=false`; trotz echtem DOM-Hover bleibt deshalb die CSS-Hover-Regel inaktiv. Die physische gelbe Hover-Farbe ist separat lokal mit realer Komponente und gebautem CSS geprüft, kein behaupteter gehosteter Hover-Nachweis. Der Browserlauf stoppte anschließend beim konkurrierenden Wechsel nach dem Speichern; der Test wartet jetzt auf die Rückkehr zur Liste und trennt bewusste Voll-Reloads über ein neutrales Dokument von verspäteter RSC-Navigation. Unabhängige Profilfehler werden gesammelt und lassen die Abnahme weiterhin fehlschlagen.

Beim ergänzenden Read-Model-Abgleich wurde eine tatsächliche Reset-Anzeige korrigiert: Der bestehende Status-Reader erkannte den fachlich zurückgesetzten, technisch beendeten Durchlauf bislang nur als „Beendet“. Er zeigt ihn nun in beiden Übersichten wieder als „Vorbereitung“, ohne einen Durchlauf anzulegen. Eigene Regression und zusätzlicher gehosteter Nachweis sind Bestandteil desselben PRs.

Teilnachweis für `bb09ea7d`, [Lauf 47319824403](https://github.com/justphilgud/pubquiz-web/actions/runs/47319824403): Die Verwaltungsprüfungen sind erneut erfolgreich; zusätzlich sind das autorisierte Ergänzen realer Pixelvarianten sowie Speichern/Neuladen der Startstufen erfolgreich durchlaufen. Vor dem Spielstart blieb der Test am vorhandenen Sicherheitsdialog stehen, weil dessen Bestätigung im Treiber fehlte. Beide Teststarts bestätigen jetzt ausdrücklich den regulären Dialog. Moderation und Präsentation werden in getrennten Browserfenstern geprüft; Screenshots aktivieren ihr eigenes Fenster. Nur die synthetischen Testtöne wurden auf zwölf Sekunden und die Test-Bilddauer auf fünf Sekunden verlängert, damit normale Netzlatenz die Wiedergabeprüfung nicht überholt. Die produktiven Medien und Einstellungen bleiben unberührt. Die Prüfung verlangt jetzt auch tatsächlich laufendes Rückwärtsaudio und das Pausieren genau dieser Instanz durch Stopp.

Die gehostete Prüfung verwendet ausschließlich neue synthetische Veranstaltungen, Testtöne und geometrische Pixelbilder in der ausdrücklich freigegebenen Review-Datenbank. Sie verändert keinen echten Spielstand und keine echten Bewertungen.

Lauf `47323321345` erreichte den regulär bestätigten Spielstart, der vom bestehenden Design-Guard abgewiesen wurde: Die synthetische Reihe hatte eine absolute Preview-URL als Live-Logo, obwohl die bestehende Asset-Policy nur lokale oder verwaltete Blob-Dateien erlaubt. Die Fixture nutzt jetzt eine tatsächlich enthaltene lokale Bilddatei; das öffentliche Kalenderbild wird separat über das dafür vorgesehene HTTP-URL-Feld gespeichert und geprüft. Keine Änderung oder Abschwächung der Asset-Policy. Die verbleibende gehostete Laufzeitprüfung ist weiterhin offen.

Lauf `47326064221` bestätigte anschließend den erfolgreichen regulären Spielstart. Der Treiber griff nach „Runde starten“ noch vor der Serverbestätigung auf das noch nicht gerenderte Zahlenfeld zu. Eingaben warten jetzt auf ein sichtbares, freigegebenes Feld; nach der Ziehung wird zusätzlich der bestätigte aktuelle Zahlenwert und das Ende des Schreibzustands geprüft. Der Standard-Pixeltest verlangt außerdem ein neues Bildelement der neuen Ziehung, damit die vorherige Stufe 2 nicht als Beleg genügt. Die Anwendungslogik bleibt unverändert.

Lauf `47328886532` erreichte die gestartete zweite Themenrunde und bestätigte tatsächliche Vorwärtswiedergabe samt frischer Rückmeldung „Wiedergabe läuft“. Danach scheiterte ausschließlich die DevTools-Serialisierung einer zu Diagnosezwecken gespeicherten Audio-DOM-Referenz. Alle drei solchen Referenzspeicherungen behalten jetzt das Element im Browser und liefern ausdrücklich keinen DOM-Rückgabewert. Die drei tatsächlichen Ausdrücke sind zusätzlich lokal durch natives Chrome DevTools mit `returnByValue` erfolgreich geprüft; keine Anwendung oder Datenbank wurde dabei angesprochen.

Lauf `47331225733` bestand die vollständige Audiosequenz: 12 Sekunden rückwärts decodiertes WAV, ein aktives Audioelement, vorherige Instanz pausiert, Stopp entfernt und pausiert genau diese Instanz, frische Statusbestätigungen sowie 8-Bit-Wiederholung. Danach sendete der Treiber eine Ziehung, während die vorherige Medienaktion noch gespeichert wurde; der unveränderte Revisionsschutz wies sie korrekt ab und erhielt die Eingabe. Der sequenzielle Abnahmetreiber wartet jetzt vor jeder Ziehung auch auf das Ende sämtlicher vorheriger Schreibbefehle. Die normale Zahleneingabe bleibt während Medien-Schreibzugriffen bewusst editierbar; kein automatisches Umdeuten oder Wiederholen eines abgewiesenen Befehls.

Bekannte Grenzen:

- Browser-Autoplay kann eine bewusste Aktivierung im Präsentationsfenster verlangen. Der vorhandene Aktivierungsablauf bleibt erhalten. Physische Lautsprecher und echte Musikaufnahmen sind durch synthetische Audiotests nicht abgenommen.
- Die Moderation zeigt nur bei frischer Rückmeldung im selben Browser einen bestätigten Wiedergabestatus. Über andere Geräte meldet sie wahrheitsgemäß den angeforderten Zustand; kein vorgetäuschtes Abspielsignal.
- Bestehende Pixelzuordnungen mit nur einer eingefrorenen Stufe benötigen das bewusste Ergänzen tatsächlich vorhandener Varianten und Speichern vor dem Spielstart. Fehlende Dateien bleiben gesperrt. Laufende und historische Fassungen werden nicht verändert.
- Im konkreten Film-und-Musik-Bestand würde die bestehende Drucktext-Differenz bei Zahl 38 nach dem unveränderten exakten Karten-Guard auch das Speichern ergänzter Pixelvarianten blockieren. Das ist aus lesendem Bestand und Writer-Code abgeleitet, kein produktiver Schreibversuch. Vor einer späteren Inhaltsbearbeitung ist die Druckreferenz redaktionell zu klären; keine automatische Reparatur oder Lockerung.
- Neue Abendbefehle betreffen V2; Legacy-V1-Journale werden nicht umgeschrieben. Ein Reset erhält das Hintergrundjournal und bindet private historische Zusatzdaten weiter an deren alten Durchlauf.
- Nach einer später freigegebenen Veröffentlichung müssen noch auf altem Anwendungscode laufende Browserfenster neu geladen werden, bevor neue Matchingfelder oder Journalbefehle genutzt werden. Die automatische Reset-/Neustart-Synchronisierung ist für Fenster der neuen Anwendung geprüft; alte strenge Parser kennen die Erweiterungen nicht.
- Die tatsächliche physisch gedruckte Datei lässt sich aus Datenbankeinträgen allein nicht bestätigen.

Production bleibt unverändert. Eine spätere Veröffentlichung braucht fachliche Freigabe und den bestehenden geschützten Release-Ablauf.
