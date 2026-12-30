# Sonderbingo – vorhandene Matching- und Kartenverträge erweitern

Stand: 29.11.2026. Separates Arbeitspaket neben dem Hydrierungsfix PR #201.
Kein Merge oder Production-Deployment freigegeben.

## Zweck und Zuständigkeiten

Eine neue, ausdrücklich aktivierte Sonderbingo-Fassung verbindet bestehende
Quizmedien mit den numerischen 75er-Spielregeln. `MatchingEditor` besitzt weiterhin
Entwurf, Suche und explizites Speichern. `specialBingo.ts` validiert Motto,
Startverzögerung, Bilddauer und gesuchten Antworttyp. `eventRun` behält Journal,
Revision/CAS, Idempotenz, Ziehung, Korrektur und Kartenprüfung. `specialAudience`
projiziert ausschließlich den aktuellen Rätselinhalt. `SpecialBingoPresentation`
koordiniert lokale Timer und Medienende; Audio spielt der vorhandene Quizbaustein
`SynchronizedMedia`. Keine zweite Quiz-/Bewertungsengine, keine neue Abhängigkeit.

## Tatsächliche Vorlagen und Matching

| Rätsel | Vorhandener Slot | Kartenbegriff / Hinweis |
| --- | --- | --- |
| Musik vorwärts (`musik`) | `music_original_audio` | Künstler/Band |
| Musik rückwärts (`musik_rueckwaerts`) | `music_reverse_audio` | Künstler/Band |
| 8-Bit-Musik (`eight_bit`, vorhandene Varianten) | `music_bitcrush_audio` | Songtitel |
| Übersetzt vorgelesen (`uebersetzt_vorgelesen`) | `lyrics_tts_audio` | Songtitel |
| Pixelbilder | `pixel_stage_3_image` / `_2_` / `_1_`, Legacy `pixel_result_image` bzw. ausdrücklich gewähltes `question_image` | Person/Figur |
| Allgemeine Videofrage | `question_video` | Passender Begriff auf eurer Karte (Standard); ausdrücklicher Antworttyp bleibt möglich |
| Filmbeschreibung | vorhandene Aufnahme `question_audio`; bei Vorleseaufnahme ausdrücklich Antworttyp Film wählen | Filmtitel |

Allgemeine Videos übernehmen ohne expliziten Antworttyp keinen Filmtitel-Hinweis. Das gilt auch im normalen Matching und für bereits gespeicherte Zuordnungen, ohne Kartenbegriffe, Quellen, Spielstände oder gespeicherte Fassungen zu ändern. Im Sonderbingo-Editor ist der allgemeine Kartenbegriff für Videos auswählbar; ausdrücklich gewählte Antworttypen bleiben erhalten.

Die Registry enthält keine eigene Film-Beschreibungsengine. Vorhandene Standard-
oder dynamische Quellen mit Aufnahme werden verwendet. Pixel-Originalbilder sind im Sondermodus ausdrücklich gesperrt; es gibt keinen Original-Fallback. Browser-TTS ohne Datei ist
kein Medium. Eine vorhandene `lyrics_tts_audio`-Aufnahme kann mit ausdrücklich
gewähltem Film-Antworttyp eine Filmbeschreibung enthalten. Der Quelltyp wird nicht
umgeschrieben, es werden keine Texte übersetzt oder Audiodateien erzeugt.

Die tatsächlichen kanonischen Antwortfelder/akzeptierten Lösungen bleiben die
Quelle. Falsch zugeordnete bekannte Interpret-/Titelfelder und kombinierte Antworten
werden bei Sonderbingo abgewiesen; eigener Text ist eine bewusste redaktionelle
Entscheidung. Kein Erraten aus der Position eines Antwortfelds. Die 150 geplanten
Inhalte sind nicht Bestandteil dieses Auftrags. Bilder, Audiodateien und Rechte
verwaltet weiterhin das bestehende Content-System.

## Persistenz und Bestandskompatibilität

Optionales `special: {motto, delaySeconds, imageSeconds}` ergänzt die bestehende
unveränderliche MatchingSet-V2-Fassung; optionales `answerType` pro Eintrag benennt
ARTIST/SONG/PERSON/FILM. Standard beim Aktivieren: drei Sekunden Startverzögerung,
20 Sekunden Bilddauer. Grenzen: 0–30 bzw. 1–300 Sekunden, Motto 1–80 Zeichen.
Der vorhandene kleine FrozenMatching-Verweis friert diese Einstellungen mit ein.
Keine neuen Tabellen, Schemaänderungen, Migrationen oder Backfills. Bestehende
V1/V2-Fassungen ohne special behalten ihre exakten Inhalte und ihr Verhalten.

Gedruckte Karten behalten Nummern, Begriffe, Belegung und Codes. Vor dem Rundenstart dürfen Medien ergänzt werden, sofern alle 75 gedruckten Begriffe je Nummer exakt erhalten bleiben. Laufende/pausierte Runden sind vollständig gesperrt; historische Durchläufe verwenden weiterhin ihre eingefrorene Matching-Fassung. Änderung des Mottos oder
der Zeiten gehört vor die Kartenproduktion; bestehende Karten werden nicht still
auf eine neue Fassung umgestellt. Unvollständige Zuordnungen sind als Entwurf speicherbar; vor Kartenerzeugung werden alle 75 Rätsel verlangt. Erst eine vollständige Fassung darf Karten unveränderlich binden. Vor Rundenstart stimmen Matching- und Karten-
Snapshot vollständig überein. Für Sonderbingo werden alle Kugeln 1–75 und ihre
Medien-IDs, Dateilänge und tatsächlichen SHA-256-Werte geprüft. Keine Medienbytes
oder vollständigen Tabellen im Polling; aktuelle Berechtigungen bleiben nötig.
76–90 sind weiterhin nur Verwaltungsalternativen, keine zusätzliche Ziehungsmenge.

## Ablauf und Invarianten

1. Bewusste Zahlenveröffentlichung erzeugt im vorhandenen Journal gleichzeitig
   den automatischen Medien-Cue. Die Veröffentlichung bleibt genau eine Ziehung.
2. Der Player wartet bis zur gespeicherten Cue-Zeit plus Verzögerung. Pollantworten
   starten denselben Cue nicht neu. Serverzeit plus lokale monotone Interpolation
   bestimmen den Wiederanschluss; es gibt keine Timer-Schreibbefehle.
3. Audio läuft einmal bis ended; andere Bilder bis zur konfigurierten Dauer. Die
   ausdrückliche Preview-Korrektur vom 04.12.2026 ersetzt diese Zeitgrenze für
   Pixelbilder einschließlich manuell gewähltem Original: Sie bleiben bis zum
   nächsten Rätsel oder bewussten Wechsel sichtbar, auch nach Polling/Reload mit
   bereits verstrichener alter Bilddauer. Bestehende Pause-/Stopp-/Verbindungsgrenzen
   bleiben erhalten. Danach ist der Inhalt ausgehängt. Runde, Motto,
   Fortschritt und Logos bleiben im bestehenden Boardheader erhalten.
4. Audio benötigt die verständlich beschriftete Aktivierung im Publikumsfenster;
   falls der Browser play ablehnt, bleibt der vorhandene Aktivierungsbutton des
   Quizplayers erreichbar. Kein Autoplay-Attribut oder Schutz-Bypass.
5. „Rätsel erneut zeigen/abspielen“ verwendet den vorhandenen REPLAY-Befehl mit
   neuer Cue-ID und unveränderter Draw-ID. Bild und Audio starten erneut, ohne
   neue Ziehung, Fortschritt, Kartenprüfung oder Punkte. Ohne aktuelles Medium ist
   der Button deaktiviert. Nach Pause kann ausdrücklich wiederholt werden.
6. Neue Ziehung, aktuelle Korrektur, Rundenwechsel, Ende und Demontage entfernen
   alte Medien/Timer. Verbindungsausfall stoppt Audio und Anzeige. Wiederverbindung
   respektiert die verstrichene Cue-Zeit; fertig abgespielte Cues werden nicht aus
   Pollantworten erneut gestartet. Reload verlangt erneut Audioaktivierung.

Sonderbingo-Publikumsdaten enthalten keine Kugelnummern, Lösungen, Quellenfragen,
Antwortfelder, Dateinamen oder Historie. `draws` und `labels` sind dort leer; nur
Anzahl, Ziel, opake Cue-/Asset-IDs und ein fester Antworttyp-Hinweis werden geliefert.
Auch ein historisches reveal gibt im Sondermodus keine Lösung frei. Die reguläre
Moderation zeigt weiterhin Kugelnummer, aber keine zusätzliche Kartenlösung oder
Medienvorschau. Vorbereitung und bewusst geöffnete Kartendetails bleiben getrennt.

## Karten, Druck und Prüfung

Intern bleiben Belegung, Identität, Rundenzuordnung und Gewinnrechnung numerisch.
Die bereits eingefrorenen Kartenbegriffe werden in allen vorhandenen Exportwegen
verwendet: Einzel-PDF, bestehende Papierformate und SRA3-/A4-Abendkartensatz.
Für neue Sonderfassungen nutzt V4 denselben glyphenbasierten Umbruch-/Größenfitter
wie V3 mit tatsächlichen Glyphenhöhen und V4-Zeilenabstand; der alte numerische und normale V4-Zweig bleibt unverändert. Keine Kürzung,
keine Ellipse, mindestens 10 pt. Nicht physisch passend darstellbare Begriffe
werden mit Kugelnummer vor atomarer Produktion gemeldet; keine Teilkarten.

Kartendetails zeigen vollständige Begriffe, gezogene Markierungen und doppelt
konturierte Gewinnlinien. Ursprünglicher Prüfstand und spätere Korrekturen bleiben
getrennt. Historische Prüfgrenzen werden nicht durch spätere Ziehungen geheilt.
Bestehende Links öffnen im eigenen Tab; Fremdrundenkarten bleiben gesperrt.

## Tests und Grenzen

- `specialBingo.test.ts`: sieben reale Slots, Prompts, keine Lösungsmetadaten,
  strikte Optionen, automatische Cues, Replay ohne Draw-/Prüfänderung, Korrektur.
- `matchingPlayback.browser.test.ts`: generischer Videohinweis in der regulären Präsentation, kein falscher Filmtitel.
- `specialBingo.render.test.tsx`: Begriffe statt Zahlen, vollständige Beschriftung,
  gezogene Felder und Gewinnlinien bei identischer numerischer Auswertung.
- `specialBingo.browser.test.ts`: tatsächlicher Board-/Quizplayer in Chromium,
  dreisekündige Verzögerung, Bilddauer, Audioende, neutraler Screen, Replay,
  Pollstabilität, Trennung bei Runde/Verbindung, fehlende Medien, keine Zahlenliste.
- Erweiterter echter PostgreSQL-Ablauf: sechs Slots → Quellprüfung → eingefrorene
  Zuordnung → zwölf numerische Karten/duplex PDF → Start/Cues → Replay → Bingo.
  Bestehende Rechte-/CAS-/Quellenlösch-/Snapshot-/Dump-/Restoreprüfungen bleiben.
- Vollständige `test:bingo`, `test:bingo-preparation`, Typecheck, geänderte Dateien
  ESLint, reguläre CI und Build. Gehostete Preview wird separat nachgewiesen.

Physische Drucker-/Beamer-/Lautsprecherabnahme und redaktionelle Qualität konkreter
Rätsel sind nicht durch Softwaretests belegt. Sehr lange Begriffe bleiben durch
Kartenfläche und Lesbarkeit begrenzt. Historische Bootstrapgrenzen bleiben offen.

Moderationsschutz: Ein echter React-Rendertest der bestehenden MatchingModeration prüft, dass der Sondermodus keine Kartenlösung, Medienvorschau oder Auflösung rendert. Das gewöhnliche Matching behält seine bisherige Anzeige. Gehostete Sichtbarkeitsprüfungen lesen sichtbaren Text statt eingebetteter Scriptdaten.

## Ergänzung: Drucken vor der Medienvorbereitung (29.11.2026)

Die Druckreife und die Spielreife sind getrennt. Ein Sonderbingo mit 75 eindeutigen
Kartenbegriffen darf vor fertigen Medien gedruckt werden. Das bestehende SRA3-Layout,
die Druckprüfung, die kryptografisch erzeugten numerischen Karten und ihre Codes
bleiben unverändert. Die Druckfassung wird niemals aktualisiert.

`cardTerms.ts` projiziert ausschließlich die effektiven Beschriftungen 1–75.
Kartenkompatibilität verwendet diese Projektion statt Medien-ID, Quellenrevision,
Motto oder Veröffentlichungsregel. Eine andere oder vertauschte Beschriftung wird
vor dem Speichern abgewiesen. Alle zugeordneten und aus der Runde erzeugten Serien
werden unter dem bestehenden Spiel-Lock geprüft. Medienrechte, Asset-Aufnahme,
Revision/CAS und unveränderliche Matching-Fassungen bleiben erhalten.

Der Matching-Editor zeigt nach dem Druck feste Kartenfelder und bearbeitbare
Präsentationsmedien. Die Quellenauswahl darf keine neue Kartenlösung übernehmen.
Unvollständige Medien verhindern weiterhin den Spielstart in `frozenMatching`.
Bereits eingefrorene Durchläufe werden weder neu gebunden noch verändert.

Regressionen: `cardTerms.test.ts` sowie der PostgreSQL-Abnahmetest
`bingo-matching.acceptance.ts`: Begriffe ohne Medien speichern → Karten drucken →
Start abweisen → Medien ergänzen → identische Karten/Codes/Druckfassung → Start.

### Lesbare Themenbegriffe mit Oswald

Oswald ist als zusätzliche eingebettete Druckschrift auswählbar. Die bereits
gebündelte Datei `assets/fonts/bingo/oswald.ttf` wird unverändert verwendet;
keine neue Abhängigkeit, keine Standard- oder Datenmigration. Schriftvorschau,
Validierung und eingefrorene PDF-Schrift verwenden dieselbe Familie.

Für den vorbereiteten Binglöckchen-Abend wurden zehn abweichende Kartenbegriffe
vom Benutzer ausdrücklich bestätigt. Die vollständigen Lösungen bleiben erhalten.
Der Fixture `fixtures/bingloeckchen-approved-card-terms.json` dokumentiert die
75 nummerierten Lösungen und Drucktexte je Thema. `oswaldPrint.test.ts` prüft
alle 150 Beschriftungen mit realen Glyphen, mindestens 10 pt, exakter Erhaltung
aller Zeichen, zehn und nur zehn abweichenden Aliasen sowie tatsächliche
SRA3-Duplex-PDFs mit eingefrorener Oswald-Datei und unveränderten Kopfschriften.
