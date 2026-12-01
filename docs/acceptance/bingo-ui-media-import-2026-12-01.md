# Bingo-Verwaltung und Medienimport · Abnahmebericht 01.12.2026

## Ergebnisübersicht

| Bereich | Verifizierter Stand | Verbleibende Grenze |
| --- | --- | --- |
| Software AP1–5/AP10 | Gemeinsame Verwaltung, Avatar, Matching-Layout, Filter und Sprachdefaults im Draft-PR #210 | Technische Preview-Abnahme bestanden; fachliche Freigabe und Release getrennt |
| Audio AP6 | 30 Quellen und gespeicherte Matching-Assets freigegeben, Wiedergabe/Neustart 1,0× geprüft | Physischer Lautsprecher-/Beamercheck fehlt |
| Pixel AP7 | 15 Quellen samt regulären Stufen vorbereitet; isolierter Renderer zeigt ausschließlich Stufe 2 | Produktive Bindung wartet auf gesonderten Parser-/Constraint-Release |
| Text AP8 | 30 vorhandene Texte/Antworten lesend geprüft, Textprüfsummen unverändert | Ohne geeignete Aufnahme im vorhandenen Sonderbingo nicht spielbereit |
| Zusätzliche Fragen AP9 | 15 eigenständige globale Musik-Entwürfe nach Reload geprüft; keine aktive identische Doppelanlage | Medien/Freigabe offen; keine automatische Bingo-Zuordnung |
| Stimme AP10 | Neue Software bevorzugt nl-NL, Tempo 1,2; bestehende explizite Einstellungen erhalten | Zielbrowser hat nur deutsche Stimmen; akustische NL-Abnahme fehlt |
| Production | Ausschließlich freigegebener Content-Import nach verifiziertem Backup | Kein Software-Merge oder Production-Deployment in diesem Auftrag |

**Runde Film und Musik: 30 vollständig / 45 offen. Keine 75/75-Spielreife behauptet.**


## Zwei getrennte Arbeitspakete

Software auf `codex/bingo-ui-media-import`, Basis main/Production `a1e6bdeb7ba3ca04e57d8d647bed829ee2fa7e9a`. Gewinnerrunde PR #209 bleibt abgeschlossen. Eigener Draft-PR und isolierte Preview; kein Merge oder Production-Deployment für diese Software beauftragt.

Content-Ziel: [Film und Musik · Runde 6](https://quiz.philgud.events/bingo/d24b58b0-60cf-4fe2-9a0f-7c2a614dda08/matching?round=a4261527-d397-458b-b39b-4306feef0daf), Abend „Binglöckchen, bingelbingeling!“. 120 bestehende gedruckte Karten; Nummern, Begriffe, IDs und Codes unverändert lassen. Weihnachtsrunde ausgeschlossen.

## Lesender Ist-Nachweis / Dry-Run

Alle 75 bestehenden Fragen 1917–1991 einzeln über den angemeldeten Editor geöffnet und anhand der tatsächlichen Antworten mit dem nummerierten früheren Anlageregister und den gedruckten Begriffen verglichen. Keine Zuordnung anhand einer unbestimmten Datenbankreihenfolge. Vor dem Import enthielten alle 75 Matching-Zeilen TEXT mit Kartenbegriff statt Rätselmedium. Nach gespeichertem Import enthalten 001–030 die geprüfte Audioquelle; 031–075 bleiben unverändert offen. Die 30 Textquellen besitzen gespeicherten Vorlesetext; Songtexte 031–045 wurden manuell redaktionell bearbeitet. Ihre Texte/Antworten werden nicht überschrieben. Bei 031–045 waren keine Audio-/Videoelemente im Editor vorhanden. Browser-TTS ohne Aufnahme ist im bestehenden Sonderbingo ausdrücklich kein Rätselmedium. Daher noch keine Spielreife von 75/75 behauptet.

Lokaler Quellordner wie im Auftrag. 30 MP3s vollständig mit vorhandenem FFmpeg dekodiert, 15 Bilder mit Sharp vollständig gelesen. Alle 45 Dateien lesbar und innerhalb bestehender Uploadbudgets. SHA-256 und Dateigrößen in `.artifacts/bingo-ui-media-import/local-dry-run.json`. Keine Audacity-Projektdateien ausgewählt. Originaldateien unverändert. „READY_LOCAL“ bedeutet ausdrücklich nur lokale Dateireife, keinen abgeschlossenen Upload oder Matching-Import.

Nutzerklärung: Alle Musikdateien liegen vorwärts vor. Benötigte Rückwärtsfassungen dürfen mit dem vorhandenen Vorlagengenerator erzeugt werden; dies ersetzt für diese Fassungen die frühere Vorgabe „keine zusätzlichen Audioeffekte“. Nutzer bestätigt: 021–030 sind fertige 8-Bit-Versionen und werden unverändert übernommen. Beispiel 046.jpg ist ein Originalfoto; für Bingo ausschließlich gespeicherte Pixelstufe 2 des vorhandenen Generators auswählen. Keine neue Pixel-Laufzeit, keine Änderung der regulären Quiz-Stufen.

Geschütztes Backup vor Schreibzugriffen erfolgreich verifiziert: [46640020960](https://github.com/justphilgud/pubquiz-web/actions/runs/46640020960). Kennung `production/acceptance/run-46640020960-1`; Snapshot 01.12.2026 11:50:31 UTC, Abschluss 12:23:23 UTC. Manifest vorhanden, privater Readback und Integrität erfolgreich, vollständiger Workflow erfolgreich. Die ersten produktiven Content-Schreibzugriffe erfolgten erst danach. Manifest-SHA-256 `a11abafedef1558282e75e83a6e9c0925cb3d43c8e5762a94ce1eab7d2d97309`. Gesicherte Quelle: Production `a1e6bdeb`, Datenbank `neondb`, Schema `pubquiz`. Keine Wiederherstellung ausgeführt. Rückweg: Originalfragen-/Zuordnungsstand und neue Medien-IDs protokollieren; bestehende immutable Matching-Fassungen und vollständige Sicherung bewahren. Keine improvisierte Löschung oder Wiederherstellung.

## Software und bisherige Prüfungen

Gemeinsamer AdminAppearance-Scope ergänzt Bingo-Content und Intro/Outro-Verwaltung; Liveflächen bleiben ausgeschlossen. Avatar verwendet PHIL_GUD-Pink/Ink. Matching nutzt vorhandene Inputs/Buttons/Selects und gemeinsame Markenwerte. Hinweis volle Rasterbreite, Bilddauer kompakt. Filter Alle/Noch offen/Vollständig und 75er-Fortschritt verwenden `matchingErrors` plus vorhandenen Sonderbingo-Startvalidator. Geänderte Zeilen bleiben bis erfolgreichem Speichern auch im anderen Filter sichtbar; Fehler erhalten den Entwurf. Filter bleibt über Serverrefresh erhalten; nummerierte 90er-Verwaltungsdaten werden nie beschnitten.

Neue Vorlesefragen erhalten die geräteunabhängige Präferenz `auto:nl-NL` und 1,2×. Vorhandene explizite Einstellungen und Legacy-Normalisierung bleiben unverändert. Auf dem Wiedergabegerät zuerst nl-NL, dann andere niederländische Stimme; bei fehlender Stimme sichtbarer Fehler statt fremdsprachigem Ersatz. Texte werden nicht übersetzt und fertige Audiodateien nicht beschleunigt. Reichweite: vorhandene gemeinsame Browser-Vorlesekomponente des Frageneditors und der Quizpräsentation; dies fügt dem Sonderbingo keine Browser-TTS-Quelle hinzu.

Lokale Filter-/Speicherfehler-/Netzfehler-/Refresh-Browserprüfung und Audio-/Replay-/Niederländisch-Browserregression erfolgreich. Vollständige Regressionen und alle26CI-Checks für e01fd76c sind grün. Zu diesem Zwischenstand war die gehostete Software-Abnahme noch offen; der abschließende erfolgreiche Lauf ist unten dokumentiert. Keine fehlenden Prüfungen als bestanden ausgeben.

## Vollständige nummerierte Importliste · verifizierter Ist-Stand

Fragen-ID und Begriff einzeln geprüft. 30 Audioquellen hochgeladen, freigegeben, als unveränderliche Matching-Medien übernommen und nach Reload geprüft. 15 Bildquellen mit vorhandenem Generator vorbereitet und freigegeben, aber noch nicht produktiv als Stufe 2 verknüpft. TEXT = ausschließlich lesende Prüfung, keine Textänderung. Keine 75/75-Spielreife: aktueller bestehender Validator meldet 45 offene Medienzuordnungen.

| Kugel | Bestehende Fragen-ID | Gedruckter Begriff | Datei | Typ | Import / Vollständigkeit / Präsentation |
| --- | ---: | --- | --- | --- | --- |
| 001 | 1917 | Earth, Wind & Fire | 001.mp3 | AUDIO | Quelle + Matching gespeichert/freigegeben; Original unverändert; gespeicherte Vorschau + Neustart 1,0× bestanden |
| 002 | 1918 | Lou Bega | 002.mp3 | AUDIO | Quelle + Matching gespeichert/freigegeben; Original unverändert; gespeicherte Vorschau + Neustart 1,0× bestanden |
| 003 | 1919 | Outkast | 003.mp3 | AUDIO | Quelle + Matching gespeichert/freigegeben; Original unverändert; gespeicherte Vorschau + Neustart 1,0× bestanden |
| 004 | 1920 | Backstreet Boys | 004.mp3 | AUDIO | Quelle + Matching gespeichert/freigegeben; Original unverändert; gespeicherte Vorschau + Neustart 1,0× bestanden |
| 005 | 1921 | Gala | 005.mp3 | AUDIO | Quelle + Matching gespeichert/freigegeben; Original unverändert; gespeicherte Vorschau + Neustart 1,0× bestanden |
| 006 | 1922 | Shakira | 006.mp3 | AUDIO | Quelle + Matching gespeichert/freigegeben; Original unverändert; gespeicherte Vorschau + Neustart 1,0× bestanden |
| 007 | 1923 | The Killers | 007.mp3 | AUDIO | Quelle + Matching gespeichert/freigegeben; Original unverändert; gespeicherte Vorschau + Neustart 1,0× bestanden |
| 008 | 1924 | Bloodhound Gang | 008.mp3 | AUDIO | Quelle + Matching gespeichert/freigegeben; Original unverändert; gespeicherte Vorschau + Neustart 1,0× bestanden |
| 009 | 1925 | Peter Schilling | 009.mp3 | AUDIO | Quelle + Matching gespeichert/freigegeben; Original unverändert; gespeicherte Vorschau + Neustart 1,0× bestanden |
| 010 | 1926 | Chumbawamba | 010.mp3 | AUDIO | Quelle + Matching gespeichert/freigegeben; Original unverändert; gespeicherte Vorschau + Neustart 1,0× bestanden |
| 011 | 1927 | ABBA | 011.mp3 | AUDIO | Quelle + Matching gespeichert/freigegeben; Vorlagengenerator: rückwärts; gespeicherte Vorschau + Neustart 1,0× bestanden |
| 012 | 1928 | Queen | 012.mp3 | AUDIO | Quelle + Matching gespeichert/freigegeben; Vorlagengenerator: rückwärts; gespeicherte Vorschau + Neustart 1,0× bestanden |
| 013 | 1929 | Spice Girls | 013.mp3 | AUDIO | Quelle + Matching gespeichert/freigegeben; Vorlagengenerator: rückwärts; gespeicherte Vorschau + Neustart 1,0× bestanden |
| 014 | 1930 | Aqua | 014.mp3 | AUDIO | Quelle + Matching gespeichert/freigegeben; Vorlagengenerator: rückwärts; gespeicherte Vorschau + Neustart 1,0× bestanden |
| 015 | 1931 | The Proclaimers | 015.mp3 | AUDIO | Quelle + Matching gespeichert/freigegeben; Vorlagengenerator: rückwärts; gespeicherte Vorschau + Neustart 1,0× bestanden |
| 016 | 1932 | Britney Spears | 016.mp3 | AUDIO | Quelle + Matching gespeichert/freigegeben; Vorlagengenerator: rückwärts; gespeicherte Vorschau + Neustart 1,0× bestanden |
| 017 | 1933 | Michael Jackson | 017.mp3 | AUDIO | Quelle + Matching gespeichert/freigegeben; Vorlagengenerator: rückwärts; gespeicherte Vorschau + Neustart 1,0× bestanden |
| 018 | 1934 | Eiffel 65 | 018.mp3 | AUDIO | Quelle + Matching gespeichert/freigegeben; Vorlagengenerator: rückwärts; gespeicherte Vorschau + Neustart 1,0× bestanden |
| 019 | 1935 | Los del Río | 019.mp3 | AUDIO | Quelle + Matching gespeichert/freigegeben; Vorlagengenerator: rückwärts; gespeicherte Vorschau + Neustart 1,0× bestanden |
| 020 | 1936 | Village People | 020.mp3 | AUDIO | Quelle + Matching gespeichert/freigegeben; Vorlagengenerator: rückwärts; gespeicherte Vorschau + Neustart 1,0× bestanden |
| 021 | 1937 | Never Gonna Give You Up | 021.mp3 | AUDIO | Quelle + Matching gespeichert/freigegeben; Fertige 8-Bit-Datei unverändert; gespeicherte Vorschau + Neustart 1,0× bestanden |
| 022 | 1938 | Take on Me | 022.mp3 | AUDIO | Quelle + Matching gespeichert/freigegeben; Fertige 8-Bit-Datei unverändert; gespeicherte Vorschau + Neustart 1,0× bestanden |
| 023 | 1939 | Smells Like Teen Spirit | 023.mp3 | AUDIO | Quelle + Matching gespeichert/freigegeben; Fertige 8-Bit-Datei unverändert; gespeicherte Vorschau + Neustart 1,0× bestanden |
| 024 | 1940 | All the Small Things | 024.mp3 | AUDIO | Quelle + Matching gespeichert/freigegeben; Fertige 8-Bit-Datei unverändert; gespeicherte Vorschau + Neustart 1,0× bestanden |
| 025 | 1941 | Ice Ice Baby | 025.mp3 | AUDIO | Quelle + Matching gespeichert/freigegeben; Fertige 8-Bit-Datei unverändert; gespeicherte Vorschau + Neustart 1,0× bestanden |
| 026 | 1942 | Back in Black | 026.mp3 | AUDIO | Quelle + Matching gespeichert/freigegeben; Fertige 8-Bit-Datei unverändert; gespeicherte Vorschau + Neustart 1,0× bestanden |
| 027 | 1943 | Wake Me Up | 027.mp3 | AUDIO | Quelle + Matching gespeichert/freigegeben; Fertige 8-Bit-Datei unverändert; gespeicherte Vorschau + Neustart 1,0× bestanden |
| 028 | 1944 | The Nights | 028.mp3 | AUDIO | Quelle + Matching gespeichert/freigegeben; Fertige 8-Bit-Datei unverändert; gespeicherte Vorschau + Neustart 1,0× bestanden |
| 029 | 1945 | Africa | 029.mp3 | AUDIO | Quelle + Matching gespeichert/freigegeben; Fertige 8-Bit-Datei unverändert; gespeicherte Vorschau + Neustart 1,0× bestanden |
| 030 | 1946 | Break My Stride | 030.mp3 | AUDIO | Quelle + Matching gespeichert/freigegeben; Fertige 8-Bit-Datei unverändert; gespeicherte Vorschau + Neustart 1,0× bestanden |
| 031 | 1947 | It's Raining Men | — | TEXT | Lesend geprüft; Text-SHA unverändert; ohne Aufnahme nicht spielbereit; kein Matching geändert |
| 032 | 1948 | Eye of the Tiger | — | TEXT | Lesend geprüft; Text-SHA unverändert; ohne Aufnahme nicht spielbereit; kein Matching geändert |
| 033 | 1949 | Livin' on a Prayer | — | TEXT | Lesend geprüft; Text-SHA unverändert; ohne Aufnahme nicht spielbereit; kein Matching geändert |
| 034 | 1950 | Girls Just Want to Have Fun | — | TEXT | Lesend geprüft; Text-SHA unverändert; ohne Aufnahme nicht spielbereit; kein Matching geändert |
| 035 | 1951 | I Will Survive | — | TEXT | Lesend geprüft; Text-SHA unverändert; ohne Aufnahme nicht spielbereit; kein Matching geändert |
| 036 | 1952 | Wonderwall | — | TEXT | Lesend geprüft; Text-SHA unverändert; ohne Aufnahme nicht spielbereit; kein Matching geändert |
| 037 | 1953 | Angels | — | TEXT | Lesend geprüft; Text-SHA unverändert; ohne Aufnahme nicht spielbereit; kein Matching geändert |
| 038 | 1954 | I Wanna Dance with Somebody | — | TEXT | Lesend geprüft; Text-SHA unverändert; ohne Aufnahme nicht spielbereit; kein Matching geändert |
| 039 | 1955 | The Best | — | TEXT | Lesend geprüft; Text-SHA unverändert; ohne Aufnahme nicht spielbereit; kein Matching geändert |
| 040 | 1956 | American Pie | — | TEXT | Lesend geprüft; Text-SHA unverändert; ohne Aufnahme nicht spielbereit; kein Matching geändert |
| 041 | 1957 | Californication | — | TEXT | Lesend geprüft; Text-SHA unverändert; ohne Aufnahme nicht spielbereit; kein Matching geändert |
| 042 | 1958 | Video Killed the Radio Star | — | TEXT | Lesend geprüft; Text-SHA unverändert; ohne Aufnahme nicht spielbereit; kein Matching geändert |
| 043 | 1959 | Common People | — | TEXT | Lesend geprüft; Text-SHA unverändert; ohne Aufnahme nicht spielbereit; kein Matching geändert |
| 044 | 1960 | Who Let the Dogs Out | — | TEXT | Lesend geprüft; Text-SHA unverändert; ohne Aufnahme nicht spielbereit; kein Matching geändert |
| 045 | 1961 | Come On Eileen | — | TEXT | Lesend geprüft; Text-SHA unverändert; ohne Aufnahme nicht spielbereit; kein Matching geändert |
| 046 | 1962 | Quentin Tarantino | 046.jpg | IMAGE | Original + 3 Pixelstufen gespeichert/freigegeben; Matching Stufe 2 wartet auf PR210-Release; lokaler Stufe-2-/Replaytest bestanden |
| 047 | 1963 | George Lucas | 047.jpg | IMAGE | Original + 3 Pixelstufen gespeichert/freigegeben; Matching Stufe 2 wartet auf PR210-Release; lokaler Stufe-2-/Replaytest bestanden |
| 048 | 1964 | Steven Spielberg | 048.jpg | IMAGE | Original + 3 Pixelstufen gespeichert/freigegeben; Matching Stufe 2 wartet auf PR210-Release; lokaler Stufe-2-/Replaytest bestanden |
| 049 | 1965 | Alfred Hitchcock | 049.jpg | IMAGE | Original + 3 Pixelstufen gespeichert/freigegeben; Matching Stufe 2 wartet auf PR210-Release; lokaler Stufe-2-/Replaytest bestanden |
| 050 | 1966 | Charlie Chaplin | 050.jpg | IMAGE | Original + 3 Pixelstufen gespeichert/freigegeben; Matching Stufe 2 wartet auf PR210-Release; lokaler Stufe-2-/Replaytest bestanden |
| 051 | 1967 | Marilyn Monroe | 051.jpg | IMAGE | Original + 3 Pixelstufen gespeichert/freigegeben; Matching Stufe 2 wartet auf PR210-Release; lokaler Stufe-2-/Replaytest bestanden |
| 052 | 1968 | Arnold Schwarzenegger | 052.jpg | IMAGE | Original + 3 Pixelstufen gespeichert/freigegeben; Matching Stufe 2 wartet auf PR210-Release; lokaler Stufe-2-/Replaytest bestanden |
| 053 | 1969 | Whoopi Goldberg | 053.jpg | IMAGE | Original + 3 Pixelstufen gespeichert/freigegeben; Matching Stufe 2 wartet auf PR210-Release; lokaler Stufe-2-/Replaytest bestanden |
| 054 | 1970 | Dolly Parton | 054.jpg | IMAGE | Original + 3 Pixelstufen gespeichert/freigegeben; Matching Stufe 2 wartet auf PR210-Release; lokaler Stufe-2-/Replaytest bestanden |
| 055 | 1971 | Freddie Mercury | 055.jpg | IMAGE | Original + 3 Pixelstufen gespeichert/freigegeben; Matching Stufe 2 wartet auf PR210-Release; lokaler Stufe-2-/Replaytest bestanden |
| 056 | 1972 | Elton John | 056.jpg | IMAGE | Original + 3 Pixelstufen gespeichert/freigegeben; Matching Stufe 2 wartet auf PR210-Release; lokaler Stufe-2-/Replaytest bestanden |
| 057 | 1973 | Lady Gaga | 057.jpg | IMAGE | Original + 3 Pixelstufen gespeichert/freigegeben; Matching Stufe 2 wartet auf PR210-Release; lokaler Stufe-2-/Replaytest bestanden |
| 058 | 1974 | David Bowie | 058.jpg | IMAGE | Original + 3 Pixelstufen gespeichert/freigegeben; Matching Stufe 2 wartet auf PR210-Release; lokaler Stufe-2-/Replaytest bestanden |
| 059 | 1975 | Kiss | 059.jpg | IMAGE | Original + 3 Pixelstufen gespeichert/freigegeben; Matching Stufe 2 wartet auf PR210-Release; lokaler Stufe-2-/Replaytest bestanden |
| 060 | 1976 | Snoop Dogg | 060.jpg | IMAGE | Original + 3 Pixelstufen gespeichert/freigegeben; Matching Stufe 2 wartet auf PR210-Release; lokaler Stufe-2-/Replaytest bestanden |
| 061 | 1977 | Zurück in die Zukunft | — | TEXT | Lesend geprüft; Text-SHA unverändert; ohne Aufnahme nicht spielbereit; kein Matching geändert |
| 062 | 1978 | Forrest Gump | — | TEXT | Lesend geprüft; Text-SHA unverändert; ohne Aufnahme nicht spielbereit; kein Matching geändert |
| 063 | 1979 | Pulp Fiction | — | TEXT | Lesend geprüft; Text-SHA unverändert; ohne Aufnahme nicht spielbereit; kein Matching geändert |
| 064 | 1980 | Titanic | — | TEXT | Lesend geprüft; Text-SHA unverändert; ohne Aufnahme nicht spielbereit; kein Matching geändert |
| 065 | 1981 | Jurassic Park | — | TEXT | Lesend geprüft; Text-SHA unverändert; ohne Aufnahme nicht spielbereit; kein Matching geändert |
| 066 | 1982 | Matrix | — | TEXT | Lesend geprüft; Text-SHA unverändert; ohne Aufnahme nicht spielbereit; kein Matching geändert |
| 067 | 1983 | Dirty Dancing | — | TEXT | Lesend geprüft; Text-SHA unverändert; ohne Aufnahme nicht spielbereit; kein Matching geändert |
| 068 | 1984 | Der Pate | — | TEXT | Lesend geprüft; Text-SHA unverändert; ohne Aufnahme nicht spielbereit; kein Matching geändert |
| 069 | 1985 | The Big Lebowski | — | TEXT | Lesend geprüft; Text-SHA unverändert; ohne Aufnahme nicht spielbereit; kein Matching geändert |
| 070 | 1986 | Inception | — | TEXT | Lesend geprüft; Text-SHA unverändert; ohne Aufnahme nicht spielbereit; kein Matching geändert |
| 071 | 1987 | Gladiator | — | TEXT | Lesend geprüft; Text-SHA unverändert; ohne Aufnahme nicht spielbereit; kein Matching geändert |
| 072 | 1988 | The Truman Show | — | TEXT | Lesend geprüft; Text-SHA unverändert; ohne Aufnahme nicht spielbereit; kein Matching geändert |
| 073 | 1989 | Findet Nemo | — | TEXT | Lesend geprüft; Text-SHA unverändert; ohne Aufnahme nicht spielbereit; kein Matching geändert |
| 074 | 1990 | Der Teufel trägt Prada | — | TEXT | Lesend geprüft; Text-SHA unverändert; ohne Aufnahme nicht spielbereit; kein Matching geändert |
| 075 | 1991 | Bohemian Rhapsody | — | TEXT | Lesend geprüft; Text-SHA unverändert; ohne Aufnahme nicht spielbereit; kein Matching geändert |

## Zusätzliche 15 Fragen

15 eigenständige globale Musik-Entwürfe bereit: 14 Neuanlagen 1995–2008 und der vorhandene separate Entwurf 1994 (Come On Eileen) wiederverwendet. Eigene Doppelanlage 2009 reversibel archiviert, nicht gelöscht. 1994 gehört nicht zu den ursprünglichen75 Bingoquellen; dort nur den verbindlichen Fragetext, die Kategorie Musik und1,2× gesetzt, Beschreibung/Lösung unverändert. Verifiziertes Backup vor Anlage; Suche nach exakt verbindlichem Fragetext zuvor 0 Treffer (auch separat Archiviert), vor der Dublettenbereinigung15 Treffer unter dem verbindlichen Fragetext; nach Wiederverwendung15 aktive Fragen plus eine archivierte eigene Doppelanlage. Originalbeschreibungen aus dem Auftrag unverändert; offene Frage „Welches Lied wird hier beschrieben?“, Kategorie Musik, eigene IDs, keine automatische Bingo-Zuordnung und keine Änderung der bestehenden 75 Quellen. Status DRAFT, keine Freigabe und kein künstliches Pflichtmedium. Originalfeld leer; Beschreibung unverändert im Übersetzungs-/Vorlesefeld; Songtitel einzige Lösung. Tempo ausdrücklich 1,2×. Keine niederländische Systemstimme auf dem aktuellen Gerät verfügbar; aktuelle Standardstimme wird nicht als niederländisch behauptet. Neue Softwarepräferenz gilt erst nach gesondertem Software-Release. Alle 15 nach Reload auf exakten Text, Lösung, Musik, Global, DRAFT und Tempo geprüft.


| Arbeitsnummer | Neue ID | Richtiger Songtitel | Status |
| --- | ---: | --- | --- |
| 031 | 1995 | It's Raining Men | Global · Musik · Entwurf · Reload geprüft |
| 032 | 1996 | Eye of the Tiger | Global · Musik · Entwurf · Reload geprüft |
| 033 | 1997 | Livin' on a Prayer | Global · Musik · Entwurf · Reload geprüft |
| 034 | 1998 | Girls Just Want to Have Fun | Global · Musik · Entwurf · Reload geprüft |
| 035 | 1999 | I Will Survive | Global · Musik · Entwurf · Reload geprüft |
| 036 | 2000 | Wonderwall | Global · Musik · Entwurf · Reload geprüft |
| 037 | 2001 | Angels | Global · Musik · Entwurf · Reload geprüft |
| 038 | 2002 | I Wanna Dance with Somebody (Who Loves Me) | Global · Musik · Entwurf · Reload geprüft |
| 039 | 2003 | The Best | Global · Musik · Entwurf · Reload geprüft |
| 040 | 2004 | American Pie | Global · Musik · Entwurf · Reload geprüft |
| 041 | 2005 | Californication | Global · Musik · Entwurf · Reload geprüft |
| 042 | 2006 | Video Killed the Radio Star | Global · Musik · Entwurf · Reload geprüft |
| 043 | 2007 | Common People | Global · Musik · Entwurf · Reload geprüft |
| 044 | 2008 | Who Let the Dogs Out | Global · Musik · Entwurf · Reload geprüft |
| 045 | 1994 | Come On Eileen | Global · Musik · Entwurf · Reload geprüft |

## Offene Nachweise

- Rückweg bleibt geschützt: vorherige immutable Matching-Fassung vom 29.11.2026 erhalten; neue Audiofassung 01.12.2026 13:58:08 CET. 45 zuvor medienlose Entwürfe,14 neue aktive Fragen und die Anpassung des separaten Entwurfs1994 im Importprotokoll identifiziert. Eigene archivierte2009 bleibt wiederherstellbar. Restore ausschließlich separat geprüft über den dokumentierten geschützten Backup-/Restoreprozess; kein automatisches Zurücksetzen anderer zwischenzeitlicher Änderungen, keine physische Blob-Löschung.
- Produktiver Stufe-2-Matching-Import der 15 Bilder wartet ausdrücklich auf gesonderten Release des Parserfixes und der gezielten CHECK-Migration; Quellen einschließlich aller Pixelstufen sind bereits vorbereitet.
- Niederländische Stimme fehlt auf dem tatsächlichen Browsergerät (nur Microsoft Hedda/Katja/Stefan de-DE). Keine Systeminstallation vorgenommen. Akustische NL-Abnahme am Zielgerät daher offen; Stub-/Browserregressionen sichern Präferenz und sichtbaren Fehler ohne falschen Sprachfallback.
- 30 Textzuordnungen sind ohne Aufnahme nicht spielbereit; nicht durch erfundene Medien oder geänderte Schutzprüfung heilen.
- Physischer Lautsprecher-/Beamercheck und vollständiger Spielabend weiterhin nicht ausgeführt; keine produktiven Ziehungen zum Test erzeugt.
- Software-Regressionen, CI und gehostete Preview-Abnahme abgeschlossen; Nachweise und Screenshots im folgenden Abschlussabschnitt.


### Gefundene produktive Grenze für AP7

`parseMatchingSource` wies bisher Slotnamen mit Ziffern ab, also auch
`pixel_stage_2_image`. PR #210 korrigiert die Slotnamensyntax im Parser und im gezielten Datenbank-CHECK; alle aktuellen
Rechte-/Quell-/Medienprüfungen bleiben erhalten. Die ursprüngliche Software darf
nicht automatisch veröffentlicht werden. Der produktive Stufe-2-Matching-Import
wartet daher auf gesonderte Abnahme und Production-Freigabe dieses Fixes. Originale
und generierte Quiz-Stufen können über bestehende Vorlagen vorbereitet werden;
keine andere Variante wird stellvertretend als Stufe 2 ausgegeben.


### Lokale Abnahme mit tatsächlichen Medien

`local-playback-originals.json` und `local-playback-with-reverse.json` unter
`.artifacts/bingo-ui-media-import/` dokumentieren zwei erfolgreiche isolierte
Browserdurchläufe. 30 tatsächliche Clips: Metadaten/Dauer, Wiedergabe, Replay und
unverändertes Tempo 1,0×. Zweiter Durchlauf erzeugt 011–020 mit exakt dem bestehenden
`reverseAudio`-Vorlagenprozessor; die übrigen 20 Clips bleiben unverändert. Alle
15 Originalbilder wurden mit `pixelateImageStages` verarbeitet, ausschließlich
`pixel_stage_2_image` an den echten BingoBoard-Renderer geliefert und je zweimal
angezeigt. Gleicher Stufe-2-URL bis zum Ende der Bilddauer, danach neutraler Screen,
Replay wieder dieselbe Stufe; kein Original und keine 3→2→1-Progression. Hashprüfung
aller 45 Quelldateien danach identisch zum Dry-Run. Keine Datenbank, kein Upload,
keine produktiven Ziehungen. Dies belegt die lokalen Dateien und den gemeinsamen
Renderer/Prozessor; nicht die noch ausstehende produktive Upload-/Matching-Fassung
oder physische Lautsprecher-/Beamerqualität. Der isolierte Testbrowser erlaubt
Autoplay; die vorhandene explizite Aktivierung wird zusätzlich im Ablauf betätigt.

Die 30 bestehenden Vorlesetexte wurden vor Schreibzugriffen als SHA-256/Länge in
`text-before.json` gesichert. Suche nach dem verbindlichen zusätzlichen Fragetext
mit Status Alle und separat Archiviert: jeweils 0 Treffer. Die Suche indexiert
Fragetext und akzeptierte Antworten; keine vollständige semantische oder alle
Template-Texte umfassende Dublettenprüfung behauptet.

Pixelvarianten werden im neuen Quelldialog ausdrücklich als Stufe 3/2/1 benannt,
statt dreimal „Vorhandenes Medium“. Alle Matching-Markenfarben verwenden die
gemeinsamen Verwaltungsvariablen mit sicheren Portal-/Standalone-Fallbacks.
Die bestehende Datenbank- und Quellenautorisierung bleibt unverändert.


### Bestehender historischer Safety-Test

Die reguläre CI 46642025770 für 97b54480 ist erfolgreich. Die zusätzliche Safety-
Matrix 46642025641 scheiterte am bestehenden PR180-Bytevergleich der Browserdatei:
Der bereits gemergte Commit c7dd372b00cfc22438f41e344b238e408e7b2018 hatte dort nur
Chrome-Endpunktbereitschaft korrigiert. Der historische Test bindet jetzt diese
vollständige Browserdatei exakt an diesen geprüften Commit und verlangt zusätzlich
das unveränderte komplette inline Browser-Szenario gegenüber seinem unveränderten
historischen PR180-Kandidaten. MatchingPresentation bleibt weiterhin vollständig
an den historischen Kandidaten gebunden. Keine aktuellen Anwendungsbytes werden
als historische Domain-Belege ausgeführt. Alle 12 Varianten des Kandidatentests
laufen lokal erfolgreich. Keine SQL-/SHA-Paar-Freigabe erweitert und keine Prüfung
übersprungen. Abschließende CI der gebündelten Änderungen bleibt erforderlich.

## Gesicherter Content-Abschluss

- 30/30 gespeicherte Audioquellen freigegeben: 001–010 Originalaufnahme, 011–020 Rückwärtsaufnahme, 021–030 Audiodatei der fertigen 8-Bit-Vorlage. Die erste20-Quellen verwenden bereits die Musik-rückwärts-Vorlage; deren Pflicht-Zweitfassung wurde über denselben Generator ergänzt. Für 001–010 spielt Bingo ausdrücklich das Original.
- 15/15 Bildquellen freigegeben, Original und drei reguläre Pixelstufen vorhanden; keine Änderung der Quiz-Stufenwertung oder Vorlage. Kein produktiver Stage-2-Fallback.
- Alle 30 gespeicherten Audio-Assets über die angemeldete Matching-Vorschau abgespielt, Neustart über native Medienbedienung geprüft, Dauer endlich/positiv, playbackRate=1 und keine Medienfehler. Keine produktive Ziehung, kein Replay-Livebefehl und kein Spielstart. Zusätzlich lokale isolierte Präsentations-/Replayprüfung aller tatsächlichen Dateien. Die native Vorschau-Neustartprüfung ist kein Ersatz für den lokalen Synchronisations-/Replaytest.
- Alle75 gedruckten Begriffe stimmen exakt mit der bereits freigegebenen Druckfixture überein: SHA-256 der sortierten JSON-Liste `{number,text}` `41ac41b15a0f5a01103acc897f7e80216b665bf788dbe65766d327eca021fc3e`. Keine neuen Karten oder Codes erzeugt.
- 30/30 Vorlesetext-Prüfsummen nach Import identisch zu den vor Schreibzugriffen gesicherten Werten. Quellen 031–045 und061–075 ausschließlich gelesen.
- 15 eigenständige Liedfragen als globale Musik-Entwürfe mit Tempo1,2 und exakten Beschreibungen/Lösungen nach Reload bestätigt:14 neue IDs1995–2008 plus wiederverwendete1994. Eigene Doppelanlage2009 reversibel archiviert. Erweiterte Prüfung aller15 Songlösungen: ansonsten nur die ursprünglichen15 Bingoquellen mit abweichenden Beschreibungen;3 zusätzliche Californication-Treffer1813/1370/1174 sind andere Templates/Fragen ohne identische Beschreibung. Keine automatische Bingo-Zuordnung.
- Ist-Zustand der Runde:30 vollständige Audiozuordnungen,45 offene Medienzuordnungen. 15 warten auf Stufe2-Parser-/Constraint-Release,30 auf vorhandene geeignete Aufnahme/Medienquelle. Nicht als75 vollständige Kugeln abgenommen.
- Lokale Nachweise unter `.artifacts/bingo-ui-media-import/`: `content-import-progress.json`, `stored-audio-preview.json`, `text-before.json`, `text-after.json`, `printed-terms-after.json`, `backup/external-import-backup-evidence.json`. Keine Secrets oder Medienbytes eingecheckt.

## Chronologie der Software-Preview und CI

[Draft-PR #210](https://github.com/justphilgud/pubquiz-web/pull/210). Kein Merge, keine Production-Softwareänderung; zu diesem Zwischenstand noch keine Migration. Alle26 Checks für7d8a5215 erfolgreich. Die Preview für diesen Stand wurde bereitgestellt, ihre synthetische Fixture scheiterte bei CREATE_EVENT; somit keine gehostete Abnahme behauptet. Die ausschließlich genehmigte Branchregel wurde im Preview-Environment ergänzt; andere Freigaben unverändert. Der Testaufbau wählt künftig eine für den synthetischen Nutzer tatsächlich erlaubte Eventreihe über den bestehenden Rechtevertrag und gibt nur sicheren Fehlercode/-typ aus. Typecheck, ESLint und Context-Guardtests lokal erfolgreich. Aktuelle CI/erneute gehostete Abnahme wird abschließend ergänzt.

Previewlauf46654291733: Software e01fd76c erfolgreich bereitgestellt, Fixture weiterhin CREATE_EVENT/P2010. Keine gehostete Abnahme behauptet. Nächste Diagnose trennt Eventanlage, Vorbereitung und synthetisches Matching und protokolliert ausschließlich erlaubte SQLSTATE-Codes/Bezeichner sowie lesende Lock-/Schema-Metadaten. Keine Grants, Migrationen oder Productionänderungen vorgenommen.

Lesende Review-Diagnose: beide synthetischen Events angelegt, Tabellen/Rechte/Fremdschlüssel vorhanden; P2010 liegt nach der Eventanlage. Bestehende numerische Preview-Fixture verwendet60s interaktives Transaktionsbudget, neue UI-Fixture bislang Prisma-Standard. Nur Testaufbau an bestehendes60s-Budget angeglichen; kein Productiontimeout und keine fachliche Sperre geändert. Gesonderte CI-Wiederholung war wegen unverändertem externem Import-Wrapper-Test nötig (15s-Subprozesslimit,856andereTestsgrün); gezielte fünfWrappertests lokal erfolgreich.


## Zusatzbefund: Datenbank-Constraint für Pixel-Slots

Previewlauf [46659318520](https://github.com/justphilgud/pubquiz-web/actions/runs/46659318520)
kam nach dem Fixture-Timeoutfix bis `ATTACH_SYNTHETIC_ASSET` und scheiterte mit
SQLSTATE `23514`. Lesender Katalognachweis: Der ursprüngliche CHECK erlaubt nur
Buchstaben/Unterstriche und weist damit ebenfalls `pixel_stage_2_image` ab.
Der Parserfix allein reichte nicht. Die neue eng begrenzte Migration ersetzt nur
diesen CHECK, ohne Medien, Karten oder Spielstände umzuschreiben. Damit gilt
jetzt **BINGO_MEDIA_VARIANTS mit einer Migration**, nicht NO_DELTA. Anwendung nur
in der ausdrücklich freigegebenen synthetischen Review-Datenbank; Production
bleibt unverändert. Technische Abnahme dieser Ergänzung und erneuter Previewlauf
werden nach den tatsächlichen Testergebnissen ergänzt. Ein Rücksetzen des alten
CHECKs nach Nutzung der neuen Slots ist absichtlich nicht verlustfrei möglich:
Es muss blockieren; keine unveränderlichen Medien löschen/ändern.


### Verifizierte Ergänzungsprüfungen

Commit `e914df09591dae374990ab640489b3ba171acccf`: TypeScript und ESLint aller
acht betroffenen TypeScript-Dateien lokal erfolgreich; acht gezielte Plan-/
Provenienztests erfolgreich. In [CI 46661833880](https://github.com/justphilgud/pubquiz-web/actions/runs/46661833880)
ist „PostgreSQL exact Bingo media variant delta and rollback“ erfolgreich:
PostgreSQL 17, vollständiger Basisaufbau, exakter Constraint-Diff, sämtliche
vorhandenen Tabellenzeilen unverändert, gültige Registry-Slots einschließlich
Pixelstufe 2, negative Namen/Assetwerte, Immutable-/Unique-/FK-Schutz und
transaktionaler sowie bei neuen Slots blockierter Rückweg. Der historische
[Safetylauf 46661834041](https://github.com/justphilgud/pubquiz-web/actions/runs/46661834041)
ist vollständig erfolgreich. Abschließende Anwendungs-CI und erneute gehostete
Abnahme werden separat anhand ihres tatsächlichen Ergebnisses ergänzt.


### Erster gehosteter Durchlauf nach Constraint-Korrektur

[Previewlauf 46663941634](https://github.com/justphilgud/pubquiz-web/actions/runs/46663941634):
exakter Commit e914df09, Review-Migration und synthetische Fixture erfolgreich.
Matching-Filter, echter Save/Reload, Avatar, kompakte Bilddauer und Layouts
1280/1920/390 sowie Bingo-Content wurden vor dem abschließenden Wechsel zu Quiz
geprüft und fotografiert. Der Gesamtlauf ist **nicht bestanden**: `/quiz` meldete
einen Server-Component-Fehler (Digest 813765344). Lesender Schemaabgleich zeigt,
dass in dieser älteren Review-Datenbank die bereits auf main vorhandene Spalte
`quiz.quiz_modus` fehlt. Der gesonderte Review-Bootstrap wendet ausschließlich die
prüfsummengebundene bestehende Migration `20261119150000_add_quiz_mode` an,
verifiziert Typ, Default, NOT NULL und den unabhängigen kanonischen CHECK sowie
unveränderte bestehende Quizdaten. Er ist im selben exakten Preview-Kontext
gekapselt; unbekannte Schemaformen blockieren. Dies ist keine zweite neue
Production-Migration und keine Anwendungs-/Quizlogikänderung. Erneute vollständige
gehostete Abnahme erforderlich; der fehlgeschlagene Lauf wird nicht umgedeutet.


## Abgeschlossene technische Software-Abnahme

[Draft-PR #210](https://github.com/justphilgud/pubquiz-web/pull/210) bleibt offen.
**Kein Merge, kein Production-Softwaredeployment.** Gehosteter Softwarestand:
`ee356f8843e2280d9856e1ba90de8a91ed1cdd4a`.

- [Isolierte Preview](https://pubquiz-2iclv7ibp-just-phil-gud.vercel.app)
- [Synthetische Matching-Tabelle](https://pubquiz-2iclv7ibp-just-phil-gud.vercel.app/bingo/b7f048e6-f786-4510-93e9-0a05840ed2d3/matching?round=c1fcb91c-47df-4d65-a8ff-270adfaef684)
- [Erfolgreiche gehostete Abnahme 46668076225](https://github.com/justphilgud/pubquiz-web/actions/runs/46668076225)
- [Erfolgreiche reguläre CI 46665757762](https://github.com/justphilgud/pubquiz-web/actions/runs/46665757762) und [Safety 46665757759](https://github.com/justphilgud/pubquiz-web/actions/runs/46665757759): alle 26 PR-Checks grün für den Softwarestand.
- [Maschinenlesbarer gehosteter Bericht](assets/bingo-ui-media-import-2026-12-01/report.json)

Authenticated Runtime bestätigt exakten Commit, `preview` und funktionierende
isolierte Datenbank. Synthetische Tabelle: 75 Zeilen, 1 vollständig, 74 offen;
Filter Alle/Offen/Vollständig, geänderte vollständige Zeile bleibt im Offen-Filter
bis erfolgreichem Save erhalten. Echter Save, Serverrefresh und Reload bestätigen
Wert und Filterverhalten. Lokale gerenderte Browserregressionen prüfen ergänzend
Validierungs-/Netzfehler und den Erhalt ungespeicherter Eingaben. Keine gehosteten
Fehler absichtlich in echten Daten erzeugt.

Avatarfarben exakt Phil-Gud-Rosa/Ink. Bei 1280, 1920 und 390 Pixeln kein äußerer
horizontaler Überlauf, kompakte Bilddauer unter 220 Pixeln. Quiz- und
Bingo-Content-Navigation laden im gemeinsamen Verwaltungsdesign. Gehosteter
Bericht: `PASS`, keine Browserfehler. Alle fünf Screenshots visuell geprüft;
Hinweis in voller Inhaltsbreite, Counter/Filter erkennbar, mobiler Formfluss
und gemeinsamer Header/Avatar bestätigt. Die Quizübersicht enthält im isolierten
Review keine echten Quizdaten; dies ist eine Verwaltungs-/Navigation-Abnahme,
kein vollständiger produktiver Quizdurchlauf.

| Ansicht | Screenshot |
| --- | --- |
| Matching mit Filter, Zähler und voller Hinweisbreite | [1920 Pixel](assets/bingo-ui-media-import-2026-12-01/matching-1920.png) |
| Matching, kompakte Bilddauer und Avatar | [1280 Pixel](assets/bingo-ui-media-import-2026-12-01/matching-1280.png) |
| Mobiler Formfluss | [390 Pixel](assets/bingo-ui-media-import-2026-12-01/matching-390.png) |
| Bingo-Content und gemeinsame Navigation | [1280 Pixel](assets/bingo-ui-media-import-2026-12-01/content-1280.png) |
| Quizverwaltung und gemeinsamer Avatar | [1280 Pixel](assets/bingo-ui-media-import-2026-12-01/quiz-1280.png) |

Die abschließende Ergänzung enthält ausschließlich Bericht und synthetische
Screenshots; Software-/Workflow-/Migrationsbytes der gehosteten Abnahme bleiben
unverändert. Kein zusätzlicher Preview-Build nur für diese Nachweise. Der
Dokumentations-HEAD erhält die regulären PR-Checks; ihr aktueller Status steht
im PR. Keine Schutzprüfung ersetzt oder umgangen.

### Verbleibende fachliche Grenzen

Die technische Software-Abnahme ist bestanden. Der Content ist ausdrücklich
**nicht 75/75 spielbereit**: 15 Pixel-Bindungen benötigen den separat freigegebenen
Production-Release samt gezielter CHECK-Migration; 30 Textquellen benötigen eine
vom vorhandenen Sonderbingo unterstützte Aufnahme/Medienquelle. Keine
Stellvertretermedien und keine gelockerten Vollständigkeitsregeln.

Die 15 Zusatzfragen wurden unter der bestehenden Production-Software angelegt:
Tempo 1,2 ist gespeichert; eine niederländische Stimme konnte auf dem tatsächlichen
Gerät nicht gewählt/akustisch geprüft werden. Der neue Default ändert alte
explizite Einstellungen nicht nachträglich. Nach einem später freigegebenen
Release auf dem Wiedergabegerät eine verfügbare niederländische Stimme wählen
und diese Fragen/Replay dort abhören. Fehlende Stimme wird von der neuen Software
sichtbar gemeldet. Keine Systemstimme installiert und keine Audiodatei beschleunigt.
