# Living Specification: Quiz-Lifecycle (AP1)

## LOVD November 2026: bestätigte Navigation

Ein synchroner `NavigationTransition` serialisiert Weiter, Zurück, Anfang und
Enthüllungen. Wiederholte Eingaben während desselben Befehls werden verworfen,
nicht für später vorgemerkt. Die Moderation zeigt den Wartezustand sofort und
übernimmt eine neue Position erst nach der Serverbestätigung. Die Serveraktion
prüft optional den erwarteten Ausgangsschlüssel unter dem bestehenden Quiz-Lock;
ein bereits erreichtes Ziel bleibt idempotent. Veraltete Fenster überschreiben
keine inzwischen geänderte Position.

`presentationWindowSync` bestätigt über BroadcastChannel den angewendeten Stand
der verbundenen Präsentationsfenster desselben Browserprofils und Ursprungs.
Die Bestätigung erfolgt nach dem React-Commit des Zielzustands, unabhängig von
Fokus, Sichtbarkeit, Animationsframes und Podiumsanimationen. Sie ist keine
Behauptung über tatsächlich am Beamer sichtbare Pixel. Die frühere Wartefolge
aus zwei Frames und Animationen konnte im Hintergrund dauerhaft aussetzen.
Diese Quittung ist keine zweite fachliche Zustandsquelle und schreibt keine DB.
Öffentliche Fenster beantworten nur ausdrückliche Probes, niemals die Quittungen
anderer Fenster. Der Protokolltest schützt dadurch vor Echo-Rückkopplungen bei
mehreren gleichzeitig geöffneten Präsentationen.
Ein Timeout zeigt einen getrennten Hinweis „Wechsel gespeichert“ und entsperrt
weitere Navigation. „Anzeige erneut prüfen“ prüft nur die bereits gespeicherte
Zielposition und navigiert nicht erneut. Verspätete passende Quittungen löschen
den Hinweis automatisch. Echte Aktionsfehler bleiben Fehler; „Gespeicherten
Folienstand synchronisieren“ lädt ausschließlich den Live-Snapshot. Der
Serververgleich des erwarteten Ausgangsschlüssels verhindert ein Überspringen
nach einer verlorenen Aktionsantwort. Ohne verbundenes lokales Fenster endet
die Sperre nach Serverbestätigung.
Andere Geräte/Browserprofile liefern keine solche Quittung. Die bestehenden
Server-Snapshots bleiben dort maßgeblich; eine geräteübergreifende sichtbare
Renderbestätigung ist damit nicht nachgewiesen.

Browser-Performanceeinträge `pubquiz-navigation-server` und
`pubquiz-presentation-applied` trennen Eingabe→Serverbestätigung und die weitere
Wartezeit auf Anwendung im Player. Die vorhandenen serverseitigen Phasenmessungen bleiben.
Tests: `navigationTransition.test.ts`, `sponsorNavigation.test.ts` und der
[Abnahmebericht](../reports/lovd-november.md).

### Befristete P0-Diagnose auf Preview (22.11.2026)

Für die reale Latenzuntersuchung kann der isolierte Testbrowser eine zufällige
`x-qa-correlation`-ID mitsenden. Ausschließlich `VERCEL_ENV=preview` veröffentlicht
dann `navigation-trace`-Start-/Endzeitpunkte für Proxy nach Authentifizierung,
Navigationsaktion, Statuspoll, Snapshotpoll und HTTP-Snapshot sowie freigegebene
numerische Prisma-/Phasenmesswerte. Die Diagnose endet automatisch am 24.11.2026
um 00:00 UTC. Andere Umgebungen und unzulässige Headerwerte erzeugen keine Einträge.
Es werden keine Quiz-/Teamnamen, Positionenschlüssel, Antworten, Medieninhalte,
Cookies, Tokens oder SQL-Parameter protokolliert. Der Testbrowser zeichnet seine
Netzwerk-, React- und Broadcast-Ereignisse getrennt unter derselben ID auf.
Dies verändert weder Nutzdaten noch Rollen, Lifecycle oder Navigationssperren und
ist noch keine Behauptung einer behobenen Latenz. Regression: `navigationTrace.test.ts`.

## Ergänzung 16. Oktober 2026: dauerhaftes Meme-Archiv

Reset löscht weiterhin Sessions, Antworten, Runs und Votingdaten, aber keine
Meme-Archive. Vor der Löschung prüft er unter der bestehenden Quizsperre vollständige
Abgaben-Snapshots und dauerhafte Bildbytes. Bei fehlender Sicherung bleibt der Lauf
unverändert erhalten. Die PNG-Erstellung kann danach wiederholt werden.
Vollständige Quizlöschung ist bei noch vorhandenen Archivdaten gesperrt; eine
Teamlöschung entfernt keine archivierten Memes. Gezielte Archivlöschung ist eine
separate bestätigte Manageraktion. Details: [Meme-Archivvertrag](meme-archive.md).

Stand: 7. September 2026. Verbindliche Ausgangsbasis; Änderungen müssen die
Anforderung bewusst gegen diesen Vertrag prüfen, Regressionen testen und den
Vertrag aktualisieren. Siehe auch `answer-interaction.md` und `AGENTS.md`.

## Zweck und analysierter IST-Zustand

Ein Live-Abend braucht Vorbereitung, einen bewussten Start, ein persistentes Ende
und einen ausdrücklich bestätigten neuen Durchlauf. Vor AP1 war ausschließlich
`quiz_praesentation_status.quiz_started_at` vorhanden. Die Moderation rief `starteQuiz`
beim Audio-Play der festen Startsequenz auf; Mehrfachaufrufe überschrieben die Zeit.
`getOrCreatePraesentationStatus` synchronisierte beim Laden einen alten Slide mit
Interaction-Runs. Die Präsentation stellte grundsätzlich die letzte Position wieder
her. „Quiz beenden“ setzte nur lokalen React-State und beendete den Pausen-Countdown;
Reload verlor den Beendet-Zustand. Einen vollständigen Durchlauf-Reset gab es nicht.

Position, Medienbefehle, Reveal, Countdown und Schätzfragen-Overlay liegen im
Präsentationsstatus. Blockfreigaben und aktuelle Frage liegen in
`quiz_block_freigaben`. Interaction-Runs halten Öffnung, Deadline, Zustand und
Template-Snapshot. Teamanmeldungen liegen in `quiz_team_sessions`; globale Konten
in `teams`, historische Quiz-Team-Zuordnungen in `quiz_teams`. Drafts und Bewertungen
liegen in `team_antworten`, Auswahl-/Feldinhalte in deren Kindtabellen. Finale
Abgaben sind versionierte `team_answer_submissions`. Die Teamansicht rehydriert
signierte Sessions und Drafts über den gemeinsamen Live-Snapshot-Service.

Die bisherige Freigabe „irgendwann seit Blocköffnung geöffnet“ ließ nachfolgende
Fragen bei Rücknavigation sichtbar. Ein erneuter Besuch einer finalisierten Frage
konnte einen neuen Run erzeugen; dadurch wurden vorhandene Antworten beim nächsten
Speichern einem neuen Kontext zugeordnet. Diese beiden Ursachen werden getrennt
behandelt: Sichtbarkeit wird explizit, Run-Identität bleibt erhalten.

## Gemeinsames Zustandsmodell

Einzige Quelle ist der bestehende `quiz_praesentation_status`, kein zweiter
Quiz-Status auf `quiz`. `resolveQuizLifecycle` interpretiert:

| Zustand | Persistierte Bedingung | Verhalten |
| --- | --- | --- |
| PREPARATION | keine Start-/Stopzeit; auch fehlender Status | Moderation, QR, Teambeitritt, Vorschau und ausdrücklich geöffnete Testinteraktionen erlaubt |
| RUNNING | Startzeit vorhanden, keine Stopzeit | Regulärer Durchlauf; Position und Antworten bleiben bei Reload/Reconnect erhalten |
| STOPPED | Stopzeit vorhanden | Finale Position bleibt zur Nachvollziehbarkeit erhalten; Antwortannahme, neue Freigaben und Live-Steuerung gesperrt |

Start benötigt eine autorisierte explizite Aktion „Quiz starten“. Er schreibt die
Startzeit genau einmal. Wiederholte Startaufrufe desselben Durchlaufs sind
idempotent. Start löscht keine Testteams oder Testantworten und verändert die
getestete Position nicht. Wer einen sauberen Lauf braucht, setzt vorher zurück.
STOPPED kann nur über Reset verlassen werden. Ein vorhandener alter Startzeitpunkt
wird bei der additiven Migration als RUNNING interpretiert; ein historisch nur lokal
gestopptes Quiz kann technisch nicht nachträglich als STOPPED erkannt werden.

Stop bleibt eine bewusst bestätigte Aktion. Er persistiert zusätzlich zum bisherigen
Timerende die Stopzeit, stoppt Audio, schließt Blöcke und finalisiert nichtleere offene
Drafts über die vorhandene Close-/Bewertungslogik. Vorhandene Submissions und
Bewertungen werden nicht gelöscht. Leere Drafts erzeugen keine finale Abgabe.

## Laden, Position und Aktivierung

Moderation lädt/erstellt lediglich den Status; Laden synchronisiert keine Interaktion
mehr und startet kein Quiz. Moderation folgt der gemeinsam gespeicherten Position.
Eine neu geöffnete oder neu geladene Präsentation in PREPARATION zeigt lokal Slide 1.
Eine alte Position wird beim Polling nicht wiederhergestellt, solange kein neuer
Navigationszeitpunkt veröffentlicht wurde. Diese lokale Anfangsansicht ist keine
Freigabe und verändert keine Antworten. Anschließende bewusste Navigation folgt
wieder dem gemeinsamen Status. In RUNNING und STOPPED wird die gespeicherte
Position wiederhergestellt; Reset liefert Index 0 ohne alten Slide-Key.

Die Präsentation bleibt ein lesender Consumer ohne Quizstart-/Navigationsaktion.
Ihr lokaler Aktivierungsknopf ist die zweite bewusste Benutzerinteraktion. Vor der
Aktivierung werden keine Play-Befehle an Medien gegeben. RUNNING verlangt eine neue
Aktivierung auch nach einer bereits aktivierten Vorbereitung; Reload und Reset
heben die lokale Aktivierung auf. Die bestehende Medienkomponente behält ihren
Fallback bei abgelehntem `play()`. Eine Browserinteraktion ist keine Garantie, dass
jedes später neu erzeugte Medienelement in jedem Browser automatisch spielen darf.

## Fragen, Navigation und Submissions

Navigation validiert Index und Slide-Key gegen den tatsächlichen Quizablauf.
Block-Intro und Blockfreigabe behalten ihre vorhandene Fachlogik. Vorwärtsnavigation
lässt zuvor freigegebene normale Fragen im offenen Block verfügbar. Rücknavigation
blendet die nachfolgenden Frage-Slides über `quiz_interaction_runs.is_hidden` aus.
Sichtbarkeitsänderungen sperren auch serverseitige Schreibzugriffe.

„Frage schließen / ausblenden“ ist eine reversible Sichtbarkeitssperre, kein finales
Interaction-Close: Draft, Deadline, Run, Revisionen, Submission-Versionen und
Bewertung bleiben erhalten. „Frage wieder einblenden“ nimmt diese Sperre zurück.
Zeit läuft dadurch nicht rückwärts; abgelaufene Deadlines bleiben abgelaufen.
Das bestehende endgültige Blockschließen und die Lösungsphase finalisieren weiterhin
über `closeRun`. Bereits CLOSED/REVEALED gewordene Runs bleiben beim Wiederbesuch
finalisiert und werden lesend wiederverwendet. Erneut editierbar sind nur weiterhin
OPEN/COUNTDOWN befindliche Interaktionen mit gültiger Freigabe und Deadline.
Pixel-Stopper, Punkteallokation und Poll-Sonderregeln bleiben bestehen.

Navigation erzeugt einen Run nur bei erstmals besuchter Interaktion. Spätere Besuche
nutzen den jüngsten vorhandenen Run derselben Quizfrage. Normale Navigation,
Ausblenden und Wiederöffnen löschen weder Teams noch Drafts, Submissions oder
Bewertungen. Aktuelle Antworten behalten ihren ursprünglichen Run-Kontext.

## Reset und Datenentscheidung

Reset verlangt den bestehenden Bestätigungsdialog mit ausdrücklicher Beschreibung
der unwiderruflichen Löschung sowie serverseitig `confirmed === true` und die
aktuelle `lifecycle_revision`. In einer Transaktion:

- quizbezogene Meme-Ergebnisse und Stimmen vor den Sessions löschen, da deren
  Kandidaten-Fremdschlüssel die nachfolgende Cascade absichtlich einschränken;
- quizbezogene Team-Sessions löschen; deren FK-Cascades entfernen Drafts,
  Feld-/Auswahlwerte, Bewertungen, Submission-Snapshots und Meme-Kandidaten;
- Interaction-Runs und Blockfreigaben dieses Quiz löschen;
- quizbezogene `quiz_teams` (Punkte/Platzierung) entfernen;
- Team-/Teilnehmerzahl auf 0 setzen;
- Start-/Stopzeit, Medien, Timer, Reveal und Schätzfragen-Overlay zurücksetzen;
- Position auf Index 0 ohne alten Key setzen, Lifecycle-Revision erhöhen.

Globale `teams`, Quizinhalt, Fragen, Templates, andere Quizdaten und historisch
aggregierte Fragenstatistiken/Präsentationsdauer-Messungen bleiben erhalten.
Alte signierte Team-Sessions werden nach Reset serverseitig ungültig; die bestehende
401-Behandlung führt zur erneuten Anmeldung. Reset erzeugt keine neuen Sessions.

Historisierung wurde geprüft: Sessions sind pro Quiz/globaler Team-ID eindeutig, Drafts pro
Quizfrage/Session; Auswertung und zahlreiche Queries aggregieren unmittelbar pro
Quiz. Ein bloßes Archivflag würde alte Antworten und Ranglisten weiter einbeziehen.
Sichere vollständige Run-Historisierung erfordert eine neue Durchlaufidentität mit
Migration aller Lese-/Schreibwege und ist außerhalb AP1. Daher wird ausdrücklich
die beschriebene physische Löschung gewählt. Empfehlung für ein späteres AP:
vollständige Quizdurchlauf-Identität samt Audit-/Statistikvertrag einführen.

## Verantwortlichkeiten, Ein-/Ausgaben und Konkurrenz

- `quizLifecycle.ts`: reine Zustandsauflösung, Anzeigenamen und Revisionsprüfung.
- `quizLifecycle.server.ts`: gemeinsames Quiz-Row-Lock, Stop-Sperre und Resetdefaults.
- `praesentation/statusActions.ts`: autorisierte Lifecycle-/Navigationsaktionen;
  Eingaben Quiz-ID, Ziel/Operation und Durchlaufrevision; Ausgabe persistierter Status.
- `interaction.server.ts`: vorhandene Runs, Drafts, Finalisierung, Snapshots;
  berücksichtigt Sichtbarkeit und Lifecycle-Sperre.
- `quizAnswerLiveState.ts`: zentrale Sichtbarkeits- und Schreibfreigabeauswahl.
- `QuizLifecycleControls`: Anzeige, Pending-/Fehlerrückmeldung und Resetbestätigung.
- bestehende Moderation: Navigation, Fachbedienung und Darstellung; folgt auch
  Statusänderungen aus anderen Fenstern über den gemeinsamen Snapshot.
- bestehender Player: lokale Browseraktivierung und Darstellung, keine Fachmutation.

Sperrreihenfolge: Quiz → Run → Draft. Lifecycle-Aktionen, Navigation, Teambeitritt,
Antwortschreiben und Blockaktionen werden transaktional serialisiert. Start erhält
seine Zeit bei Doppelklick; Reset erhöht die Durchlaufrevision, sodass alte
Start-/Reset-/Navigationsbefehle der Moderation abgewiesen werden. Die Revision ist
keine Berechtigung: bestehende Quiz-Rollenprüfungen bleiben verpflichtend.

## Invarianten und Regressionen

INV-01/02: Oberflächen laden ohne impliziten Start. INV-03: Start nur ausdrücklich.
INV-04: PREPARATION-Präsentation beginnt lokal bei Slide 1. INV-05: RUNNING-Reconnect
erhält die Position. INV-06/07: Navigation/Ausblenden löschen keine Submissions.
INV-08: Wiederöffnen behält den Run. INV-09: nur bestätigter Durchlauf-Reset entfernt
die beschriebenen Laufzeitdaten. INV-10/11: Reset hinterlässt keine Freigabe und
beginnt auf Slide 1. INV-12: alle Oberflächen lesen dasselbe Lifecycle-Modell.

Regressionen: `quizLifecycleRegression.test.ts`, `quizAnswerLiveState.test.ts`,
`interactionArchitecture.test.ts`, `presentationLiveState.test.ts` und
`presentationOutputPolicy.test.ts`; außerdem bestehende Interaction-, Pixel-,
Poll- und Bewertungstests. A–H sind im AP1-Regressionstest zugeordnet. Die bisherigen
Source-Tests „keine Buttons im Player“ und „Audio startet Quiz“ widersprechen der
neuen Anforderung und wurden gezielt auf lokale Aktivierung bzw. expliziten Start
aktualisiert. Keine fachlichen Bewertungstests werden dafür abgeschwächt.

Die echte Browser-/Datenbank-Abnahme muss auf einem eigens angelegten Development-
oder Preview-Testquiz erfolgen: anmelden → öffnen → speichern/absenden → zurück →
ausblenden/einblenden → Reload → stoppen → Reset → neu öffnen. Niemals produktive
Quizdaten dafür zurücksetzen. Qualitäts- und Deployment-Ergebnisse siehe AP1-Bericht.

## Integration auf den aktuellen Preview-Vertrag

Die globale Teamidentität bleibt in `teams`; `startGlobalTeamQuizSession` sperrt
den Quiz-Lifecycle innerhalb seiner vorhandenen Transaktion, bevor sie Teilnahme
und Quiz-Team-Zuordnung schreibt. Profile, Avatare, Zugangswörter und Jahreswertung
anderer Quiz bleiben erhalten.

Eigenständige Content-Umfragen verwenden weiterhin `live_poll_responses` und
keine Frage-Submissions. Ihr Schreibweg beachtet Stop/Reset und ausgeblendete Runs.
Beim erneuten Besuch einer Platzierung wird deren Run inklusive bereits vorhandener
Antworten wiederverwendet; geschlossene Umfragen bleiben geschlossen. Reset entfernt
Umfrageantworten über die Session-/Run-Cascades, nicht den redaktionellen Poll oder
seine Revisionen. `live_text_response_publications` werden über die gelöschten
Submission-Snapshots entfernt; globale Textersetzungsregeln bleiben erhalten.

Der vorhandene LIVE-Close, die Trennung von Finalisierung und Evaluation,
moderator-only Originaltexte, öffentliche Ergebnisfreigaben und adaptives
Content-Poll-Polling bleiben erhalten. AP1 erweitert die zentrale Run-Reuse-Policy
bewusst auf CLOSED/REVEALED auch für Standardfragen; die bisherige Erwartung, dass
diese einen neuen leeren Kontext erhalten, widerspricht INV-08. Die zugehörigen
Regressionserwartungen wurden auf Erhalt der finalen Identität aktualisiert.

## Preview-Migrationen

Bei der Abnahme scheiterte das Folge-Deployment wiederholt mit Prisma P1002 am
Session-Advisory-Lock über den Neon-Pooler. Ausschließlich bei
`DEPLOYMENT_ENV=preview` verwendet die Prisma-CLI nun den direkten Endpunkt
desselben Neon-Computes (Entfernen des dokumentierten `-pooler`-Suffixes).
Datenbank, Schema, Zugangsdaten und TLS-Parameter bleiben identisch; die vorherige
Deployment-Identitätsprüfung bleibt bestehen. Runtime-Verbindung, lokale Umgebung
und Production werden nicht geändert. Regressionen prüfen diese Grenzen.
Siehe [Neon-Verbindungsfehler](https://neon.com/docs/connect/connection-errors)
und [Prisma-Datenbankverbindungen](https://www.prisma.io/docs/orm/prisma-client/setup-and-configuration/databases-connections).

Der zuvor belegte Lock gehörte laut lesender Diagnose einer inaktiven PgBouncer-
Sitzung ohne Transaktion. Beim anschließenden Wiederherstellungslauf war er bereits
freigegeben; die eng begrenzte Freigabeaktion traf keine Sitzung und beendete keine
Verbindung. Migration und Statusprüfung liefen danach regulär durch. Die einmalige
Diagnose/Freigabe und ihr npm-Hook wurden anschließend wieder entfernt.

## AP2: Antwortfortschritt

[Submission- und Moderationskonsistenz](submission-live-state.md) definiert den
rein lesenden Antwortzähler aus gespeichertem Inhalt und wirksamen finalen
Abgaben. Lifecycle, Finalisierung und Bewertung behalten ihre bestehenden Regeln.

## UI-Nachtrag: kompakte Moderationsleiste

Für Pixel-Timer, Stufen-Snapshots und deren Einbindung in Stop/Reset gilt ergänzend
[Pixel-Frage (AP3)](pixel-question.md). Der gemeinsame Lifecycle bleibt maßgeblich.

Status und Lifecycle-Aktionen stehen gemeinsam im oberen Header: PREPARATION
zeigt Start und Reset, RUNNING Beenden und Reset, STOPPED nur Reset. Beenden
öffnet unverändert den bestehenden Bestätigungsdialog der Moderation. Start und
Reset behalten Revisionsprüfung, Pending-/Doppelklickschutz und Resetbestätigung.
Die untere Foliensteuerung enthält keinen zusätzlichen Beenden-Button und keinen
zugehörigen Platzhalter. Navigation zur Quizverwaltung ist optisch separat.

Die Leiste verwendet reduzierte Abstände, mindestens 36 px hohe Klickziele und
umbricht bei geringer Breite. Lange Quiznamen werden mit vollständig verfügbarem
Titel gekürzt. Dies ändert ausschließlich Darstellung und Bedienort, keine
Lifecycle-, Submission-, Bewertungs- oder Schreibregeln.

## AP4: Bewertung und Ergebnisaktualisierung

[Bewertungsworkflow](evaluation-workflow.md) definiert Persistenz, Konkurrenzschutz
und automatische Ergebnisaktualisierung unter Erhaltung dieses Vertrags.

## AP6: Intro und Teambegrüßung

[Intro-/QR-Flow und Teambeitritt](intro-team-join.md) definiert den manuellen QR-Abschluss,
die rein lokale Begrüßungsqueue und die Wiederverwendung vorhandener Snapshots.

## Begrenzte Sponsorposition (LOVD)

Der freigegebene moderierte Sponsor-Moment ist eine explizite, rein darstellende
Position im vorhandenen Deck, keine neue Lifecyclephase. Eintritt schreibt nur
Präsentationsposition/-zeit; Interaktionssync, Run-Hide und Countdownreset werden
für diese Position übersprungen. Teilnehmer sehen den serverseitigen Wartezustand.
Erst Weiter zur Frage verwendet unverändert die bestehende Fragenlogik. Bereits
laufende Deadlines laufen unabhängig weiter. Details und Tests:
[LOVD-Sponsorvertrag](../design/lovd-brand-refinement.md).

## Eventarten-Rechte (25. Oktober 2026)

Quizstart verlangt zusätzlich das aktive Quizprodukt der Eventreihe. Start und
Produktdeaktivierung serialisieren über denselben Reihensperrschlüssel, bevor
Quiz-Lifecycle-Locks genommen werden. Deaktivierung wird bei RUNNING verweigert;
STOPPED/PREPARATION und fehlender Status erlauben sie. Signierte Teilnahme- und
Antwortpfade prüfen die Produktfreischaltung ebenfalls. Es gibt keine neuen
Lifecyclezustände, keine neue Durchlaufidentität und keinen impliziten Reset.
Details: [Rollen-/Eventartenvertrag](role-assignments.md).

## Preisfolie im Intro

Beim Betreten setzt die Moderation wie der Server die Anzahl sichtbarer Preise auf null.
Die Präsentation bestätigt genau den gespeicherten Stand, auch bei null und nach einem
Neuladen. Jeder bestätigte Weiter-Schritt zeigt einen weiteren Preis in der Reihenfolge
3, 2, 1. Bei älteren Abschnittsfolien bleibt eine ausdrücklich gespeicherte Null erhalten.
Testabdeckung in `presentationLiveState.test.ts` und `prizeReveal.test.tsx`.
