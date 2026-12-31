# Bingo-Gewinnerrunde und Antwortvorschau

Stand: 01.12.2026. Dieser Vertrag erweitert die Bingo-Live-Moderation; historische Journale und Quiz-Siegerehrungen bleiben unverändert.

## Kugelverteilung für neue Hauptpreisverlosungen

Vor dem ersten Preisplatz wählt die Moderation den im Blower befindlichen
Kugelsatz mit 75 oder 90 Kugeln. Beim Öffnen des Platzes prüft der Server die
gültigen Lose und mischt die Nummern mit Fisher–Yates und dem Zufallsgenerator
von Node.js. Die erste Runde der Zuteilung berücksichtigt je das früheste
bestätigte Los jeder gespielten Runde in der Reihenfolge des Rundenplans.
Danach folgen die zweiten Lose und so weiter. Jede nächste Kugel geht an
das Los mit den wenigsten Kugeln. Bei Gleichstand entscheidet diese
rundenübergreifende Reihenfolge. Leere und bereits ausgeschöpfte Runden
werden übersprungen.

Die Ziehung selbst erfolgt weiterhin physisch. Der Server speichert die
Kugelnummer und die vom Kugelsatz unabhängige Los-ID. Die gezogene Kugel und
das Gewinnerlos scheiden aus. Nur dessen übrige Kugeln werden verteilt.
Bestehende Zuordnungen anderer Lose bleiben erhalten. Bereits separat
bestätigte Einzellinien behalten ihre Lose. Bei historischen oder manuellen
Stufenbestätigungen ergänzt die Verlosung fehlende Lose bis zur bestätigten
Stufe. Dieselbe Karte kann mit verschiedenen Losen mehrere Preise gewinnen.

`raffleAllocation.ts` enthält den Verteilungsalgorithmus. `winnerRound.ts`
validiert Zuordnung, Gewinner und Verlauf. Die Zuordnung wird mit der bestehenden
Ceremony-Revision atomar in `game_ceremonies.state` gespeichert. Nach einem
Reload gilt derselbe Stand. Die Moderation sieht Zuordnung, verfügbare Kugeln,
verbleibende Lose und Preisverlauf. Die Publikumsprojektion gibt nur den
veröffentlichten Gewinner und den Preis weiter. Es gibt keine Schemaänderung.

Bei weniger Losen als Preisen bleiben die letzten Plätze offen. Bei mehr
gültigen Losen als Kugeln bleibt die physische Ziehung in der App gesperrt.
Eine faire Alternative ist ein eigener, gleichartiger Loszettel je gültigem Los
und eine separate physische Ziehung. Vor einer Veröffentlichung zeigt die
Eingabe das gefundene Los. Nach einer Veröffentlichung erfordert eine
Korrektur ausdrücklich eine neue Ersatzkugel. Beide Ziehungen bleiben im
Verlauf, die bereits gezogenen Kugeln und Lose bleiben ausgeschieden.

Bereits geöffnete Gewinnerrunden aus älteren Versionen behalten ihre bisherige
Zuordnung. Sobald eine neue Zuordnung gespeichert wurde, können ältere Versionen
mit strikt validiertem Ceremony-JSON diesen Stand nicht mehr lesen. Ein
Anwendungsrollback nach der ersten Benutzung braucht deshalb eine kompatible
Version, die das optionale Zuordnungsfeld kennt.

## Verantwortung und Persistenz

`eventRun.ts` bleibt der deterministische Journal-Replay, `raffle.ts` projiziert die Lose. Neue atomare Kartenprüfungen tragen `raffleVersion: 2`; alte Ereignisse behalten ihre ursprüngliche Linien-Losvergabe. `winnerRound.ts` enthält die reine Platzierungslogik. Die vorhandene `game_ceremonies.state` speichert optionale Spitznamen und Gewinnerrunde; keine neue SQL-Tabelle oder Migration. Der bestehende Repository-Schreibpfad prüft frische Berechtigung und Archivstatus, sperrt Spiel und Durchlauf und verwendet den Ceremony-Revisionsvergleich. UI-Komponenten besitzen nur Eingabeentwürfe, keinen zweiten Ergebnisstand.

## Historische Losvergabe und Namen

Jede neu bestätigte Gewinnstufe BINGO, DOUBLE oder TRIPLE erhält genau ein zusätzliches Los. Wiederholte Prüfung erzeugt keines. Wird direkt eine höhere Stufe bestätigt, entsteht ausschließlich deren Los; nicht bestätigte niedrigere Stufen werden nicht erfunden. Identität ist Durchlauf, Runde und tatsächliche Karten-ID, einschließlich Wildcards und Themenkarten. Nummern bleiben chronologisch stabil und werden bei Widerruf nicht wiederverwendet. Ungültige Kugeln müssen vor der physischen Ziehung entfernt werden.

Die Trommel umfasst 1–90. Weitere bestätigte Stufen bleiben als unnummerierte offene Zuteilungen im Journal erhalten; die Verlosung ist bis zur Klärung gesperrt. Es gibt keine Kugel 91 und keine automatische Umnummerierung. Die Moderation zeigt Anzahl, Bereich, offene Zuteilungen und ein aufklappbares Ledger. Im normalen Publikum fehlen diese Daten.

Spitznamen sind optional, maximal 80 Zeichen, ohne Steuerzeichen oder HTML-Begrenzer. Sie gehören zum Karten-/Durchlaufpaar, gelten über die Runden hinweg und blockieren die Kartenprüfung nicht. Bereits veröffentlichte Gewinner verwenden einen eingefrorenen Namen und Kartencode. Spätere Änderungen schreiben diesen Stand nicht still um.

## Preise und bisherige manuelle Auslosung

Preise werden ausschließlich im Intro gepflegt (Index 1/2/3). Die Outro-Option ist bei vorhandenen Preisen standardmäßig aktiv und ausdrücklich abschaltbar. Ohne Preise findet keine Gewinnerrunde statt. Fehlende Preisplätze werden übersprungen; Reihenfolge vorhandener Plätze ist 3, 2, 1. Vor dem Abschluss sämtlicher Runden ist kein Start möglich.

Jeder Platz beginnt nur mit Platzierung und Preis. Der Moderator zieht physisch und gibt die Losnummer ein. Enter veröffentlicht genau einen bestätigten Stand, Plus fokussiert das Feld. Es gibt keinen Zufallsgenerator und keinen automatischen Folienwechsel. Nicht zugeteilte, ungültige oder bereits auf einem anderen Platz gezogene Nummern werden abgewiesen. Dieselbe Karte darf mit unterschiedlichen Losen mehrfach gewinnen. Bei weniger Losen als Preisen bleiben nicht auslosbare Preise offen.

Korrekturen erfordern eine ausdrückliche Aktion und bleiben im Verlauf erhalten (höchstens 100 Veröffentlichungen). Bei nachträglich ungültiger Gewinnergrundlage bleibt die öffentliche Anzeige unverändert; vor Fortsetzung muss der betroffene Platz überprüft und korrigiert werden. Ein neuer Durchlauf beginnt ohne Gewinner; frühere Namen haben einen anderen Durchlaufschlüssel.

## Präsentation und Schutzgrenze

`PodiumCeremony` erhält einen optionalen Einzelplatz-Modus. Bingo verwendet dieselben Figuren, Konfetti und Platzphasen einschließlich Rakete für Platz 1; Quiz verwendet weiterhin den bisherigen Mehrplatz-Modus. Nach Animation bleibt die Darstellung stehen. Reload startet mit dem stabilen Haltezustand. Publikum erhält ausschließlich aktuellen Platz, Preis, Kartencode und optional veröffentlichten Spitznamen, niemals Losnummer, private Namenstabelle oder Gewinnerhistorie. Kartenprüfung und normale Zahleneingabe sind während der Gewinnerrunde ausgeblendet.

Bingo-Intro, Outro und Gewinnerrunde verwenden bewusst den vorhandenen LOVD-Rotwert #74291D. Rundenfarben und Quizwelten bleiben bestehen. Die Gestaltung verwendet vorhandene Logos, Schriften und Animationen statt eines zweiten Siegertemplates.

## Themenbingo-Quellensuche

Die geschützte Suche projiziert akzeptierte Textlösungen über die bestehende `matchingAnswers`-Funktion. Kombinierte Duplikate werden ausgeblendet. Mehrere unterschiedliche Antworten stehen gemeinsam am Treffer, fehlende Antworten werden ausdrücklich benannt. Falsche beziehungsweise nicht akzeptierte Antworten fehlen. Vorlagen-/Suchfilter, Reihenberechtigung und frische Autorisierung vor Übernahme bleiben erhalten. Die Antwortvorschau wird keinem öffentlichen Präsentationsendpunkt hinzugefügt.

## Regressionen

`winnerRound.test.ts`: neue und historische Losvergabe, Wiederholung, Widerruf, Überlauf, Reihenfolge, Korrektur, Mehrfachgewinn, optionale Preise und private Projektion. `bingo-live-moderation.acceptance.ts`: echte PostgreSQL-Transaktionen, Rollenprüfung, CAS, Gewinner-/Namenspersistenz und öffentliche Projektion. `bingo-matching.acceptance.ts` und `SourcePicker.browser.test.ts`: richtige Antworten sichtbar, nicht akzeptierte Antworten ausgeschlossen, Filter und erneute Autorisierung erhalten. Bestehende Bingo-, Podium- und Renderingtests bleiben erforderlich.

## Rückweg

Die SQL-Struktur bleibt unverändert. Neue Journalmarker und optionale Ceremony-Felder sind jedoch neue Anwendungsdaten: Ein Rücksprung auf die alte Anwendung ist nach ersten neuen Schreibaktionen nicht freigegeben, weil deren strikte Parser diese Daten nicht kennen. Dafür ist eine vorwärtskompatible Behebung erforderlich; keine Löschung von Gewinnern, Namen oder Journalereignissen als improvisierter Rückweg. Historische Daten werden nur gelesen, nicht umgeschrieben.

## Explizite Losrücknahme nach Rundenabschluss

Historische Ziehungen und Bingo-Bestätigungen werden nach Abschluss nicht umgeschrieben. Für ein irrtümlich bestätigtes Bingo kann die Moderation stattdessen das konkrete Los in der Losübersicht ausdrücklich und nach zweiter Bestätigung endgültig aus der Verlosung nehmen. `ticketWithdrawals` speichert Durchlauf, stabile Losnummer und Ceremony-Revision im vorhandenen JSON-Zustand. Die Nummer wird nicht neu vergeben. Der ursprüngliche Nachweis bleibt nachvollziehbar. Diese Entscheidung ist privat; die öffentliche Projektion entfernt auch die Rücknahmeliste.

War das Los bereits gezogen, bleibt der veröffentlichte Gewinner stehen und erhält in der Moderation eine Prüfmarkierung. Andere Plätze sind bis zur expliziten Korrektur dieses Platzes gesperrt. Ein neues gültiges, unbenutztes Los muss physisch gezogen und bewusst veröffentlicht werden. Es gibt keinen automatischen Ersatzgewinner. Die Prüfung bleibt nach Browser-Reload erhalten. Eine endgültige Losrücknahme ist nicht automatisch rückgängig zu machen; der ursprüngliche Bingo-Nachweis wird dadurch nicht gelöscht oder verändert.

Der Kartenkontext jeder weiteren Ziehung und des Journal-Replays enthält auch zuvor zulässig geprüfte Wildcards. Das ergänzt die eingefrorenen regulären Kartendecks, ohne eine Wildcard nachträglich zu deren Mitglied zu machen. Eine Datenbankregression prüft ausdrücklich die Folgeziehung nach einem bestätigten Wildcard-Bingo in zwei Zahlenrunden; Themenrunden lehnen Zahlen-Wildcards weiterhin ab.
