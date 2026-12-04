# Bingo: Veranstaltungseinstellungen, Neustart und Medienbedienung

Arbeitsstand des v2-Auftrags vom 04.12.2026, noch keine fachliche Preview- oder Production-Abnahme. Ergänzt die bestehenden Bingo-, Kalender-, Editor- und Präsentationsverträge; PubQuiz und historische Journale behalten ihre fachlichen Regeln.

## Verantwortlichkeiten und Invarianten

Bestehende Anwendungsdienste prüfen Sitzung, Rechte, Produkt, Archiv, Revision und Request-Identität. UI-Komponenten zeigen Zustand, sammeln Eingaben und bestätigen folgenreiche Aktionen. Keine direkte produktive Content-Schreibroutine, keine Eigentümer-Verbindung, keine vorgetäuschte Administratoridentität. Entwicklung und Abnahme verwenden ausschließlich synthetische Daten. Production wird nur mit dem vorhandenen Reader lesend auf Integrität geprüft.

Nummer, UUID, Karten-ID, Druck-Snapshot und redaktionelle Zahl–Antwort-Zuordnung bleiben getrennte Identitäten. Numerische URLs lösen auf bestehende UUIDs auf und verleihen keine Rechte. Alte UUID-URLs bleiben gültig. Ein Spielstart oder Reset ist unabhängig von seiner Kalenderveröffentlichung.

## AP1–4: Verwaltung und Navigation

Bingo blendet Teams aus; Datenhaltung und andere Formate bleiben erhalten. Veranstaltungseinstellungen werden über das Zahnrad in der Übersicht geöffnet. Ein explizites Speichern umfasst Stammdaten und öffentliche Kalenderangaben mit gemeinsamer Konfliktprüfung. Serienvorgaben bleiben vererbt, solange kein Override gesetzt ist. Die Detailansicht behält Vorbereitung, Intro/Outro, Runden, Karten und Design.

Das globale Profilmenü verwendet einen schwarzen Button, rosa Initialen, weißen Pfeil und eine gelbe Hover-/Fokusmarkierung. Der schwarze Grund erhält den Pfeilkontrast auch auf bestehenden hellen Navigationsleisten, ohne einen weißen rechteckigen Hintergrund einzuführen. Dropdown und Tastaturvertrag bleiben erhalten.

## AP5: bewusster Neustart

Der vorhandene V2-Start bleibt zuständig. Zurücksetzen erfordert Sicherheitsabfrage und eine frische Revision. Ein eigener eng validierter Journalbefehl beendet den Testzustand und entfernt dessen operative Ziehungen, Rufe, Prüfungen, Lose, Medienbefehle und Präsentationsfortschritt aus dem aktuellen Read Model. Das append-only Journal bleibt im Hintergrund erhalten. Keine Karten, Einstellungen, Medien oder öffentlichen Informationen werden gelöscht. Auch ein vollständig beendeter Durchlauf ist zurücksetzbar. Mehrfachzustellung derselben Request-ID ist idempotent; ein fremder oder veralteter Durchlauf darf keinen aktuellen Abend zurücksetzen.

Moderation und Präsentation übernehmen den neutralen Zustand und nach bewusstem Start den neuen Durchlauf. Verschiedene Run-IDs dürfen nur aufgrund bestätigten Serverzustands gewechselt werden; verspätete alte Antworten dürfen keinen neueren Stand überschreiben.

Auch die Bingo- und allgemeine Eventübersicht zeigen einen zuletzt zurückgesetzten Durchlauf wieder als „Vorbereitung“. Der reine Status-Reader erkennt dafür das bestehende Reset-Journalereignis, ohne einen neuen Durchlauf zu erzeugen. Ein normal abgeschlossener Durchlauf bleibt „Beendet“.

## AP6: lesender Bestandsabgleich; Audiofragen zurückgestellt

Die nachträgliche Auftragskorrektur ersetzt die ursprüngliche Anlage von 15 Audiofragen zunächst durch eine ausschließlich lesende Analyse aller 75 tatsächlichen Veranstaltungszuordnungen einschließlich Fragen, Templates, Dateien und Abspielrichtung sowie den Vergleich mit Content- und Druckfassungen. Der lesend bestätigte Bestand weicht von der Auftragstabelle ab (u.a. Kugel 32 Eye of the Tiger, 38 I Wanna Dance with Somebody). Bis zur ausdrücklichen redaktionellen Freigabe werden keine AP6-Fragen angelegt und keine Referenzen ersetzt. Alte Songtextfragen, Weihnachtsinhalte, Karten und Antworttexte bleiben erhalten. Eine spätere Anlage ist ausschließlich über authentifizierte Anwendungsoperationen mit redaktioneller Berechtigung und Validierung vorgesehen. Fehlende Medien werden offen ausgewiesen; keine erfundenen Quellen oder alternativen Songs.

## AP7–9: Medienzustand und Inhalte

Manuelle Richtung, Stufe und Stopp sind Präsentationsbefehle für die aktuelle Ziehung, keine neue Zahlenveröffentlichung und kein redaktioneller Override. Richtungswechsel beendet die vorige Wiedergabe. Publikum erhält keine Lösungsnamen oder ursprünglichen Dateinamen. Originalbild bedeutet ausschließlich Bild, keine Textauflösung. Initiale Pixelstufe wird redaktionell gespeichert, Default 2; manuelle Stufenwahl verändert sie nicht. Die vorhandene Zuordnung der Pixelstufen bleibt erhalten. Die ausdrückliche Preview-Korrektur vom 04.12.2026 ersetzt die bisherige automatische Ausblendung ausschließlich für Pixelbilder: Sie bleiben bis zur nächsten Ziehung oder einem bewussten Medien-/Rundenwechsel sichtbar; gespeicherte `imageSeconds` und Kartensnapshots werden nicht umgeschrieben. Audio endet wie bisher, andere Bilder behalten ihre konfigurierte Dauer. Pause, Stopp, Verbindungsabbruch und Reset behalten ihre bestehenden Schutzgrenzen.

Bestätigte manuelle Medienauswahlen verwenden `aria-pressed` und eine sichtbare rosa Hervorhebung mit dunkler Zusatzmarkierung im bestehenden Moderations-Stylesheet. Hover, Tastaturfokus und deaktivierte Bedienelemente behalten ihre getrennten Zustände. Die UI wartet weiterhin auf die autoritative Speicherbestätigung; eine vorauseilende Rückmeldung der Präsentation ist keine lokale Schreibbestätigung.

## Persistenz, Rechte und Rückweg

Additive Migration `20261204100000_bingo_event_operations`: `game_drafts.public_id` als eindeutige positive SERIAL-ID, `eventreihen.veranstaltungsort` und `game_public_events.image_url` nullable. Bestehende UUIDs, Kartenzeilen und Beziehungen werden nicht verändert. Der Reihenort ist eine neue optionale Bingo-Vorgabe; die bestehende PubQuiz-Ortslogik bleibt eigenständig. Reservierungslink, Bild und Beschreibung verwenden die vorhandene öffentliche Inhaltsauflösung; eine eigene Bingo-Beschreibung ersetzt die Reihenbeschreibung, ein leeres Feld erbt sie.

`writeBingoSettings` führt die vorhandenen Stammdaten- und Veröffentlichungswriter in derselben Transaktion aus. Beide Ursprungsrevisionen werden geprüft; eine ungültige Kalenderangabe rollt auch die Metadatenänderung zurück. Datumsänderungen erhöhen die Kalenderrevision und behalten die UID. Formular und öffentliche Veröffentlichung starten kein Spiel.

Numerische IDs werden ausschließlich an den geschützten Seiten-/PDF-Routengrenzen aufgelöst. Anwendungsoperationen, APIs, CAS, Beziehungen und Karten behalten UUIDs. Der serverseitig autorisierte Layoutkontext übersetzt nur den Linkpräfix dieses Abends; andere Spiele, externe Links und API-URLs bleiben getrennt. Auch globale Eventeinträge erzeugen kurze Bingo-Links. Alte UUID-Pfade bleiben erreichbar.

Matching speichert optional `initialPixelStage` (1/2/3) und bis zu vier `pixelSources` derselben Frage und Quellrevision. Jede Quelle durchläuft die vorhandenen Rechte-, Identitäts-, Revisions-, Dateityp- und Retentionsprüfungen. Das Originalbild ist ausschließlich eine explizite Pixelvariante, keine gewöhnliche Rätselquelle. Für bestehende Fassung mit nur einer gespeicherten Stufe kann im autorisierten Content-Editor bewusst „Verfügbare Pixelstufen ergänzen“ gewählt und gespeichert werden. Dabei bleiben Nummern und gedruckte Begriffe erhalten; eine veränderte/nicht berechtigte Quelle wird abgewiesen. Laufende und historische Fassungen bleiben eingefroren. Fehlende Dateien werden nicht geraten oder erzeugt.

Vorwärts/Rückwärts betrifft registrierte Original-/Rückwärts-Musikaufnahmen. Die konfigurierte Datei bleibt unverändert; eine entgegengesetzte Richtung wird nur im Präsentationsbrowser als zeitlich umgekehrtes PCM/WAV vorbereitet. Der bestehende Quiz-Player behält Aktivierung, Pause, Fehler und Fortschritt. Wechsel entfernt/pausiert die vorige Instanz, Stopp entfernt die aktive Ausgabe. 8-Bit und Vorlesen behalten ihre jeweiligen Wiederholungsfunktionen. Bei Decoder-/Größenfehler wird nicht auf einen anderen Song ausgewichen.

Der Wiedergabestatus wird lokal zwischen Fenstern desselben Browsers bestätigt. Ohne passende frische Bestätigung zeigt die Moderation einen angeforderten Zustand, keine behauptete laufende Ausgabe. Die Bestätigung ist ausschließlich Anzeige, niemals Bewertung, Rechteprüfung oder Persistenz. Physische Lautstärke und Lautsprecheranschluss kann ein Headless-Test nicht bestätigen.

Sichtbare Pixelstufen bleiben 1 = wenig, 2 = mittel, 3 = stark verpixelt; keine Änderung an Quiz-Stufenwertung oder Generatoren. Die öffentliche Projektion kennzeichnet Pixelmedien einschließlich ausdrücklich gewähltem Original mit `persistUntilNextDraw`; keine Quellenfrage oder Antwort wird offengelegt. Auch bei Polling und Wiederverbindung nach Ablauf der alten Bilddauer wird das aktuelle Pixelbild wieder angezeigt. Eine manuelle Auswahl verändert die redaktionelle Startstufe nicht. Neue Befehle sind an die aktuelle Ziehungs-ID gebunden und verändern weder Ziehung noch Rufgrenze.

## Preview-Korrektur: Outro und Publikumsschrift

Am Ende der letzten geplanten Runde verwendet die kompakte Foliensteuerung ausdrücklich den Abschnitt Outro. Eine noch aktive Introfolie wird dabei nicht als Outro-Folie oder Navigationsposition ausgegeben. Sind frühere Runden noch offen, benennt die Oberfläche den Grund und zeigt keine irreführende Intro-Navigation. Der zusätzliche sichtbare Einstieg „Abend abschließen und Outro anzeigen“ benutzt ausschließlich den bestehenden `end`-Befehl mit ausdrücklicher endgültiger Bestätigung und allen bisherigen Sperren; kein automatischer Rundenabschluss. Danach erscheinen die aktivierten Outrofolien. Bei bereits abgeschlossenem Rundenplan kann „Outro anzeigen“ mit bestehender Ceremony-Action, unveränderter Revision und `placement: outro` die erste normale Outrofolie wählen. Rechte, CAS, deaktivierte Folien und Gewinnerrunde bleiben geschützt.

`AudienceClient` stellt einen eng begrenzten Schrift-Scope für alle Bingo-Publikumsfolien bereit. Rundentitel, Rätsel, Intro-/Outrotexte, Kalender, Buchung und Gewinnerrunde verwenden die bestehende Phil-Gud-WOFF-Datei; synthetische Fettschnitte werden vermieden. Verwaltung, Moderation, Quiz-Templates und Druck behalten ihre eigenen Zuständigkeiten und Schriften. Keine globale Typografieänderung und keine neue Datei oder Abhängigkeit für die Schrift.

Regressionen: `specialBingo.test.ts`, `specialBingo.browser.test.ts` (dauerhafte Pixelbilder, Polling, Wiederverbindung, alle manuellen Stufen, weiterhin zeitgesteuerte andere Bilder und Audioende), `bingo-evening.browser.test.ts` (konkreter falscher Intro-Einstieg, Abschlussbestätigung, explizite Outro-Auswahl, tatsächlich geladene Schrift und sichtbare Texte aller Folienarten) und die gehostete Zwei-Fenster-Abnahme einschließlich sichtbarem Outro und Kartenvergleich.

Schema-Rückmigration ist bei vorhandenen Spielen oder verwendeten neuen Feldern konservativ gesperrt: bereits veröffentlichte Kurz-IDs dürfen nicht verschwinden. Vor Nutzung der neuen Matchingfelder/Journalbefehle lesen alte Anwendungsversionen die unveränderten alten Spalten weiter. Nach solcher Nutzung ist ein blindes Code-Downgrade unzulässig; alte strenge Parser kennen diese Erweiterungen nicht. Im Fehlerfall anhalten und geprüft vorwärts korrigieren. Die exakte Rückprobe läuft ausschließlich im wegwerfbaren Schematest, nicht auf Production. Keine Rechtevergabe, kein Production-Schreibskript und kein zusätzlicher Operations-PR.

Der Legacy-V1-Verlauf bleibt unverändert; die neuen Abendbefehle gehören zum vorhandenen V2-Ereignisprotokoll. Ein expliziter Reset neutralisiert diesen Durchlauf, ohne das Journal umzuschreiben. Nur nach einem solchen Reset folgen ältere geöffnete Moderations-/Präsentationsfenster dem nächsten V2-Durchlauf desselben Abends. Auch die bedingten Polling-Validatoren wechseln die Identität; sie dürfen keinen alten 304-Zustand festhalten. Historische private Zusatzinformationen bleiben an ihre alte Run-ID gebunden.

## Abnahme und aktuelle Grenzen

Typecheck, geänderte-Dateien-ESLint, Build, Fach-/PostgreSQL-/Zwei-Fenster-Browsertests, UUID-/Kurz-URL-Kompatibilität, Reset/Neustart mit denselben Karten und Wildcards, Kalenderänderung ohne Spielstart, Medienwiederholung/Richtungswechsel/Stopp und freie Pixelstufenwahl. Alle neun AP werden im gemeinsamen PR und der gemeinsamen Preview mit Grenzen einzeln dokumentiert. Kein Merge oder Production-Deployment ohne nachfolgende Freigabe.

Bildnachweise prüfen zusätzlich erfolgreiche Decodierung (`complete`, positive natürliche Abmessungen) und eine sichtbare Bildfläche. Ein vorhandener Bildpfad allein ist kein Darstellungsnachweis. Screenshots werden nach dem nächsten tatsächlichen Browser-Paint aufgenommen.
