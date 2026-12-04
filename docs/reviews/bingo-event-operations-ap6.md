# AP6 – lesende Bestandsklärung vor Freigabe

Stand: 04.12.2026. **Keine Inhaltsänderung, keine Frage angelegt, keine Referenz ersetzt.** Separater Teil des v2-Auftrags; die übrigen Arbeitspakete laufen unabhängig weiter.

Geprüft mit `pubquiz_backup_reader` in einer ausdrücklich schreibgeschützten Transaktion. Keine produktive Eigentümer-Verbindung, keine Zugangsdaten angefordert und keine Berechtigungen verändert.

## Eindeutiger Veranstaltungs- und Quellenkontext

- Binglöckchen, bingelbingeling!: 08.12.2026, 19:00 Uhr, Eventreihe 2, Abend `d24b58b0-60cf-4fe2-9a0f-7c2a614dda08`.
- Zentrale Definition „Film und Musik“: `120d79f4-6888-4c1a-bc83-2418dca84fd0`, Revision 3. Im produktiven Bestand genau eine Definition mit Film im Namen gefunden.
- Tatsächlich zugeordnete Runde: Block 6, `a4261527-d397-458b-b39b-4306feef0daf`. Ihre vollständige Konfiguration ist mit der zentralen Definition identisch.
- Alle 840 Karten unverändert: SHA-256 `21f02c9f9d1a4cb2fd82dfaf3ab3e0ae5a1de436abeea639140f21911560d3ff`.

## Redaktionelle Auswahl und tatsächlicher Fund

Fragen anhand akzeptierter Lösungen und tatsächlicher Vorlagen gesucht, einschließlich strukturierter Antwortfelder und klassischer Antworten. Erweiterte Suche toleriert Satzzeichen, Groß-/Kleinschreibung und Titelzusätze. Die Interpreten stammen aus dem Auftrag; sie sind im gefundenen Songtextbestand kein unabhängig bestätigtes separates Antwortfeld.

| Gewünschter Song | Interpret laut Auftrag | Gewünschte Audio-Richtung | Tatsächlich gebundene Kugel / Frage |
|---|---|---|---|
| It's Raining Men | The Weather Girls | rückwärts | 31 / #1947 |
| I Will Survive | Gloria Gaynor | rückwärts | 35 / #1951 |
| Girls Just Want to Have Fun | Cyndi Lauper | vorwärts | 34 / #1950 |
| Livin' on a Prayer | Bon Jovi | rückwärts | 33 / #1949 |
| Don't Stop Believin' | Journey | vorwärts | Kein Songtext-Fund; #35 hat eine passende Lösungsvariante, aber keine solche Vorlage und ist hier nicht gebunden |
| Walking on Sunshine | Katrina and the Waves | vorwärts | Kein passender Fund |
| The Best | Tina Turner | rückwärts | 39 / #1955 |
| Believe | Cher | vorwärts | Kein passender Fund |
| Eye of the Tiger | Survivor | vorwärts | 32 / #1948 |
| The Final Countdown | Europe | rückwärts | Kein passender Fund |
| Wake Me Up Before You Go-Go | Wham! | vorwärts | Kein passender Fund |
| Footloose | Kenny Loggins | vorwärts | Kein passender Fund |
| These Boots Are Made for Walkin' | Nancy Sinatra | vorwärts | Kein passender Fund |
| Love Shack | The B-52s | vorwärts | Kein passender Fund |
| Let Me Entertain You | Robbie Williams | vorwärts | Kein passender Fund |

Die Richtungsspalte enthält den redaktionellen Wunsch, keine vorhandene Audio-Konfiguration. Die sechs gebundenen Fragen verwenden derzeit `uebersetzt_vorgelesen` und Browser-Vorlesen. Zusätzlich existieren ungebundene Titel-Dubletten #1995/#1996/#1997/#1998/#1999/#2003 mit derselben Vorlage; sie ersetzen keine bestätigte Abendzuordnung. Für Livin' on a Prayer finden sich außerdem #1382 (`musik`) und #1817 (dynamische Vorlage), ebenfalls kein Beleg für weitere gebundene Songtext-Aufgaben.

## Die übrigen unverändert zu erhaltenden Aufgaben

Kugel 36 Wonderwall, 37 Angels, 38 I Wanna Dance with Somebody, 40 American Pie, 41 Californication, 42 Video Killed the Radio Star, 43 Common People, 44 Who Let the Dogs Out, 45 Come On Eileen. Keine davon wird durch einen lediglich an gleicher Tabellenposition stehenden neuen Titel ersetzt.

## Erklärung und Grenze

Die Abweichung ist kein nachgewiesener Versatz zwischen zentralem Content und Veranstaltungsrunde: beide sind exakt gleich. Derselbe Bestand mit diesen Kugeln/Fragen ist bereits in der vorangegangenen 150-Zeilen-Zuordnungsliste dokumentiert. Die Konsolidierung hat diese Zuordnungen übernommen, nicht die neue redaktionelle 15er-Auswahl eingeführt. Warum die redaktionelle Liste andere neun Titel nennt, lässt sich aus diesen Daten nicht belegen.

Damit können derzeit sechs gewünschte Songtext-Aufgaben eindeutig identifiziert werden. Es gibt keine sichere Zuordnung der anderen neun zu unveränderten bestehenden Karten. AP6 bleibt bis zur fachlichen Klärung und Freigabe dieser Übersicht offen. Weder die neue Liste noch frühere Beispielnummern sind eine Erlaubnis, Kartentexte oder Zahl–Antwort-Zuordnungen zu verändern. Auch nach Klärung zunächst nur isolierte Preview und regulärer authentifizierter Anwendungsweg; Production benötigt weiterhin eine eigene Freigabe.

## Erweiterter 75er-Abgleich auf ausdrücklichen Folgeauftrag

Die [vollständige Markdown-Tabelle](bingo-event-operations-ap6-75.md) und die [CSV-Datei](bingo-event-operations-ap6-75.csv) enthalten alle 75 Zahlen, eingefrorene Druckbeschriftung, aktuelle Zuordnung, Frage und ID, konkrete Vorlage, gespeicherte Interpret-/Titelwerte, ausgewählte Medien und Richtung sowie die tatsächlich hinterlegten Mediendateien. CSV: Semikolon, UTF-8 mit BOM. Keine Zugangs- oder Verbindungsdaten enthalten.

**Wichtiger zusätzlicher Befund:** Bei Kugel 38 enthält die ursprüngliche Kartenserie `1e19e2c6-8441-45d8-9eb0-d1e61dd8dbc4` im eingefrorenen Drucksnapshot „I Wanna Dance with Somebody (Who Loves Me)“. Die aktuelle Veranstaltung und die zentrale Vorlage enthalten beide die kürzere Fassung „I Wanna Dance with Somebody“. Auch die vier gefundenen gespeicherten Gesamtsätze verwenden für Runde 6 die lange Druckfassung. Eine eigene `bingo_print_versions`-Fassung für diese Kartenserie existiert nicht. Numerische Wildcard-Abschnitte wurden dabei separat erkannt und nicht als Themenkarten gewertet. Der physisch gedruckte Papierbestand ist damit nicht direkt beweisbar; die gespeicherte Druckfassung bleibt die konservative Referenz. Diese bereits bestehende Differenz wird weder korrigiert noch zur Freigabe weiterer Änderungen umgedeutet.

Die bereits früher freigegebene Kurzform erklärt den heutigen Unterschied fachlich; aus den gespeicherten Daten ist jedoch kein neuer Drucklauf mit dieser Kurzform nachweisbar. Die Integritätsaussage „840 Karten unverändert“ betrifft die vollständigen Kartenzeilen und ihre Kennungen, nicht die Behauptung, dass heutige Content-Texte mit jeder historischen Druckfassung identisch wären.

### Tatsächlich gebundene Songtext-Aufgaben

Alle folgenden Aufgaben verwenden `uebersetzt_vorgelesen` / „Übersetzt vorgelesen“ und Browser-Vorlesen. Keine Audio-Aufnahme ist ausgewählt. Die 15 Filmtext-Aufgaben 61–75 verwenden dasselbe Template, sind jedoch **Filmbeschreibungen**, keine zusätzlichen Songtext-Aufgaben. Interpreten sind bei den Songtext-Fragen nicht als separates Antwortfeld gespeichert.

| Zahl | Karten-/Songtitel | Frage | Abgleich mit gewünschter 15er-Auswahl |
|---|---|---|---|
| 31 | It's Raining Men | #1947 | Eindeutiger Titel-Fund; tatsächliche Zahl verwenden |
| 32 | Eye of the Tiger | #1948 | Eindeutiger Titel-Fund; tatsächliche Zahl verwenden |
| 33 | Livin' on a Prayer | #1949 | Eindeutiger Titel-Fund; tatsächliche Zahl verwenden |
| 34 | Girls Just Want to Have Fun | #1950 | Eindeutiger Titel-Fund; tatsächliche Zahl verwenden |
| 35 | I Will Survive | #1951 | Eindeutiger Titel-Fund; tatsächliche Zahl verwenden |
| 36 | Wonderwall | #1952 | Nicht in neuer Auswahl; unverändert erhalten |
| 37 | Angels | #1953 | Nicht in neuer Auswahl; unverändert erhalten |
| 38 | I Wanna Dance with Somebody | #1954 | Nicht in neuer Auswahl; unverändert erhalten |
| 39 | The Best | #1955 | Eindeutiger Titel-Fund; tatsächliche Zahl verwenden |
| 40 | American Pie | #1956 | Nicht in neuer Auswahl; unverändert erhalten |
| 41 | Californication | #1957 | Nicht in neuer Auswahl; unverändert erhalten |
| 42 | Video Killed the Radio Star | #1958 | Nicht in neuer Auswahl; unverändert erhalten |
| 43 | Common People | #1959 | Nicht in neuer Auswahl; unverändert erhalten |
| 44 | Who Let the Dogs Out | #1960 | Nicht in neuer Auswahl; unverändert erhalten |
| 45 | Come On Eileen | #1961 | Nicht in neuer Auswahl; unverändert erhalten |

Die ursprünglich gewünschten Nummern waren ausdrücklich nicht verbindlich: I Will Survive liegt tatsächlich auf 35 (statt früher 32), Girls Just Want to Have Fun auf 34 (statt 33), Livin' on a Prayer auf 33 (statt 34), The Best auf 39 (statt 37), Eye of the Tiger auf 32 (statt 39); It's Raining Men liegt auf 31. Daraus entsteht keine Erlaubnis zum Verschieben. „Don't Stop Believin'“ ist nur außerhalb dieser Runde mit anderem bzw. keinem vergleichbaren Template gefunden; die übrigen acht gewünschten Titel sind im zuvor dokumentierten normalisierten Titel-/Lösungsabgleich nicht gefunden. Das ist eine Aussage über den geprüften Anwendungsbestand, keine Aussage über eventuell anders benannte oder externe Medien.

### Zentrale Vorlage, konkrete Zuordnung und ältere Fassungen

Genau eine aktuelle wiederverwendbare Definition mit „Film“ im Namen gefunden: „Film und Musik“, Revision 3, 75 aktive Einträge, Konfigurations-SHA-256 (PostgreSQL JSONB-Text) `e7d4625c213de8e230d0ee97b458f114a7dbc5dd271240c8aad65ec5b5135fb2`.
Die konkrete Veranstaltung ist ausdrücklich an Revision 3 gebunden. Daneben existiert eine Zuordnung von Revision 2 zum „Bingo-Test“ ohne konkrete Runde. Sie ist kein Beleg für eine andere Filmrunde der Veranstaltung am 08.12.2026 und wird nicht verändert.

Fünf unveränderliche `bingo_term_sets` mit diesem Namen im Quellabend gefunden. Das sind gespeicherte Inhaltsfassungen, keine vollständige redaktionelle Änderungshistorie der zentralen Definition. Der Vergleich bezeichnet Unterschiede zur **heutigen** Revision 3:

| Gespeichert (UTC) | Fassung | Abweichende Kartentexte | Abweichende Fragenreferenzen | Abweichende Medienvarianten |
|---|---|---|---|---|
| 29.11.2026 20:09:33 | 962528d7-6840-4cad-be8b-b9a12dae370b | 38: lange Druckfassung | 1–75: noch keine heutigen Referenzen | 1–30, 46–60 |
| 29.11.2026 20:58:32 | f936b145-2cdc-4095-9547-7e0fda28aafb | 38: lange Druckfassung | 1–75: noch keine heutigen Referenzen | 1–30, 46–60 |
| 01.12.2026 12:58:08 | 7d139267-65a9-4340-a865-1a1856499dd2 | keine | 31–75: spätere Quellen fehlen noch | 46–60 |
| 01.12.2026 20:39:56 | b0d441d2-b07d-45f6-b4f6-018e662ee193 | keine | 31–45, 61–75: Vorlese-Referenzen fehlen noch | keine |
| 02.12.2026 20:20:32 | c36969d9-83f9-416d-be46-1b1de4b35a37 | keine | keine | keine |

Die historischen 31–45-Kartentitel entsprechen bis auf den dokumentierten Titelzusatz bei 38 bereits den heutigen 15 Titeln; keine der gefundenen Inhaltsfassungen belegt stattdessen die neun abweichenden Titel der Excel-Auswahl. Die frühen Fassungen hatten noch keine Fragenreferenzen; daraus lassen sich auch keine damaligen Fragen-Templates rekonstruieren. Spätere Dateien und Vorlese-Referenzen vervollständigen den heutigen Bestand, ohne eine alternative 15er-Titelliste zu belegen.

### Nachweise, Grenzen und Freigabe

- Erneut ausschließlich `pubquiz_backup_reader`, explizit `REPEATABLE READ, READ ONLY`; keine Eigentümerrolle und keine Rechteänderung. Ein fehlerhafter SELECT beim zusätzlichen Druckabgleich wurde verworfen und korrigiert; kein Schreibvorgang.
- Alle 75 aktuellen Einträge und Präsentationen stimmen mit der gebundenen zentralen Definition überein. Damit auch gleiche Fragenreferenzen und dieselben aufgelösten aktuellen Templates.
- 45 ausgewählte Dateisnapshots vorhanden, Inhalts-SHA-256 korrekt. 30 Browser-Vorlese-Einträge benötigen keine vorgetäuschte Audiodatei. 8-Bit benutzt im tatsächlichen Bestand eine dynamische Vorlage „8bit“ und `question_audio`; nicht automatisch in ein anderes Template umbenannt.
- Die Dateiliste enthält die gespeicherten Medienreferenzen der Fragen. Der binäre Verfügbarkeits- und Integritätsnachweis betrifft die 45 tatsächlich ausgewählten, für Bingo gespeicherten Dateisnapshots. Nicht ausgewählte externe Quelldateien wurden nicht zusätzlich heruntergeladen; ihre heutige externe Erreichbarkeit wird nicht behauptet.
- Karten-Nachweis erneut: 840 Zeilen, SHA-256 `21f02c9f9d1a4cb2fd82dfaf3ab3e0ae5a1de436abeea639140f21911560d3ff`, identisch zum Ausgangsnachweis.
- Tatsächlich neu angelegte AP6-Fragen: **0**. Ersetzte AP6-Referenzen: **0**. Veränderte Karten, Texte, Zahlenzuordnungen und Kennungen: **0**.
- AP6 bleibt **offen bis zur ausdrücklichen redaktionellen Freigabe**. Insbesondere keine Auswahl alternativer Songs und keine selbständige Auflösung der Kugel-38-Druckdifferenz. AP1–AP5 und AP7–AP9 laufen unabhängig weiter.

### Zusätzlicher vorlagenübergreifender Abgleich

Alle drei aktuell gespeicherten Content-Definitionen wurden zusätzlich unabhängig vom Namen auf die 15 gebundenen Songtext-Fragen und auf normalisierte Kartenbegriffe der gewünschten 15er-Liste geprüft. Nur die bereits dokumentierte Definition „Film und Musik“ traf zu. Es gibt damit im geprüften zentralen Vorlagenbestand keinen weiteren Beleg für die neun fehlenden gewünschten Songtext-Zuordnungen. Diese Prüfung blieb ebenfalls strikt lesend mit `pubquiz_backup_reader`.

Abschließende erneute Reader-Prüfung am 04.12.2026 um 10:35 Uhr Europe/Berlin: `transaction_read_only=on`, weiterhin 840 Karten mit identischer obiger Prüfsumme, zentrale Revision 3 und Veranstaltungszuordnung weiterhin exakt gleich; Konfigurationsprüfsumme ebenfalls unverändert. Keine AP6-Inhalte geändert.

**Folge für spätere Inhaltsbearbeitung:** Der bestehende Writer `assertPrintedContent` vergleicht über `samePrintedCardTerms` sämtliche 75 Beschriftungen exakt mit den eingefrorenen Kartensätzen, bevor eine zentrale Änderung weitergegeben wird. Aus dem lesenden Befund und diesem Codevertrag folgt, dass die bestehende Differenz bei 38 auch das Speichern nur ergänzter Pixelvarianten blockieren würde. Dies wurde nicht durch einen produktiven Schreibversuch erprobt. Keine Lockerung des Guards, keine nachträgliche Druckfassung und keine Textkorrektur vorgenommen. Die Anwendungen aus AP7–AP9 können isoliert mit konsistenten synthetischen Zuordnungen geprüft werden; der konkrete Film-und-Musik-Bestand benötigt vor späterer Inhaltsbearbeitung eine ausdrückliche Klärung dieser Druckreferenz.
