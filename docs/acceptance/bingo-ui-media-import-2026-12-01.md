# Bingo-Verwaltung und Medienimport · Arbeitsstand 01.12.2026

## Zwei getrennte Arbeitspakete

Software auf `codex/bingo-ui-media-import`, Basis main/Production `a1e6bdeb7ba3ca04e57d8d647bed829ee2fa7e9a`. Gewinnerrunde PR #209 bleibt abgeschlossen. Eigener Draft-PR und isolierte Preview; kein Merge oder Production-Deployment für diese Software beauftragt.

Content-Ziel: [Film und Musik · Runde 6](https://quiz.philgud.events/bingo/d24b58b0-60cf-4fe2-9a0f-7c2a614dda08/matching?round=a4261527-d397-458b-b39b-4306feef0daf), Abend „Binglöckchen, bingelbingeling!“. 120 bestehende gedruckte Karten; Nummern, Begriffe, IDs und Codes unverändert lassen. Weihnachtsrunde ausgeschlossen.

## Lesender Ist-Nachweis / Dry-Run

Alle 75 bestehenden Fragen 1917–1991 einzeln über den angemeldeten Editor geöffnet und anhand der tatsächlichen Antworten mit dem nummerierten früheren Anlageregister und den gedruckten Begriffen verglichen. Keine Zuordnung anhand einer unbestimmten Datenbankreihenfolge. Alle 75 Matching-Zeilen enthalten bisher TEXT mit Kartenbegriff statt Rätselmedium. Die 30 Textquellen besitzen gespeicherten Vorlesetext; Songtexte 031–045 wurden manuell redaktionell bearbeitet. Ihre Texte/Antworten werden nicht überschrieben. Bei 031–045 waren keine Audio-/Videoelemente im Editor vorhanden. Browser-TTS ohne Aufnahme ist im bestehenden Sonderbingo ausdrücklich kein Rätselmedium. Daher noch keine Spielreife von 75/75 behauptet.

Lokaler Quellordner wie im Auftrag. 30 MP3s vollständig mit vorhandenem FFmpeg dekodiert, 15 Bilder mit Sharp vollständig gelesen. Alle 45 Dateien lesbar und innerhalb bestehender Uploadbudgets. SHA-256 und Dateigrößen in `.artifacts/bingo-ui-media-import/local-dry-run.json`. Keine Audacity-Projektdateien ausgewählt. Originaldateien unverändert. „READY_LOCAL“ bedeutet ausdrücklich nur lokale Dateireife, keinen abgeschlossenen Upload oder Matching-Import.

Nutzerklärung: Alle Musikdateien liegen vorwärts vor. Benötigte Rückwärtsfassungen dürfen mit dem vorhandenen Vorlagengenerator erzeugt werden; dies ersetzt für diese Fassungen die frühere Vorgabe „keine zusätzlichen Audioeffekte“. Nutzer bestätigt: 021–030 sind fertige 8-Bit-Versionen und werden unverändert übernommen. Beispiel 046.jpg ist ein Originalfoto; für Bingo ausschließlich gespeicherte Pixelstufe 2 des vorhandenen Generators auswählen. Keine neue Pixel-Laufzeit, keine Änderung der regulären Quiz-Stufen.

Geschütztes Backup vor Schreibzugriffen angefordert: [46640020960](https://github.com/justphilgud/pubquiz-web/actions/runs/46640020960). Erfolg/Readback noch zu verifizieren. Bis dahin keine produktiven Content-Schreibzugriffe. Rückweg: Originalfragen-/Zuordnungsstand und neue Medien-IDs protokollieren; bestehende immutable Matching-Fassungen und vollständige Sicherung bewahren. Keine improvisierte Löschung oder Wiederherstellung.

## Software und bisherige Prüfungen

Gemeinsamer AdminAppearance-Scope ergänzt Bingo-Content und Intro/Outro-Verwaltung; Liveflächen bleiben ausgeschlossen. Avatar verwendet PHIL_GUD-Pink/Ink. Matching nutzt vorhandene Inputs/Buttons/Selects und gemeinsame Markenwerte. Hinweis volle Rasterbreite, Bilddauer kompakt. Filter Alle/Noch offen/Vollständig und 75er-Fortschritt verwenden `matchingErrors` plus vorhandenen Sonderbingo-Startvalidator. Geänderte Zeilen bleiben bis erfolgreichem Speichern auch im anderen Filter sichtbar; Fehler erhalten den Entwurf. Filter bleibt über Serverrefresh erhalten; nummerierte 90er-Verwaltungsdaten werden nie beschnitten.

Neue Vorlesefragen erhalten die geräteunabhängige Präferenz `auto:nl-NL` und 1,2×. Vorhandene explizite Einstellungen und Legacy-Normalisierung bleiben unverändert. Auf dem Wiedergabegerät zuerst nl-NL, dann andere niederländische Stimme; bei fehlender Stimme sichtbarer Fehler statt fremdsprachigem Ersatz. Texte werden nicht übersetzt und fertige Audiodateien nicht beschleunigt. Reichweite: vorhandene gemeinsame Browser-Vorlesekomponente des Frageneditors und der Quizpräsentation; dies fügt dem Sonderbingo keine Browser-TTS-Quelle hinzu.

Lokale Filter-/Speicherfehler-/Netzfehler-/Refresh-Browserprüfung und Audio-/Replay-/Niederländisch-Browserregression erfolgreich. Weitere vollständige Regressionen, CI, gehostete Preview, Screenshots sowie Content-Abnahme folgen. Keine fehlenden Prüfungen als bestanden ausgeben.

## Vollständige nummerierte Importliste (vor Schreibzugriffen)

Fragen-ID und Begriff im Editor geprüft. Status bei allen: noch nicht importiert; Präsentation/Replay des produktiven Zielinhalts noch nicht getestet. TEXT = ausschließlich lesende Prüfung, keine Textänderung. Bei den 45 Medienquellen fehlen Pflichtmedien/Freigabe; Quellenprüfung bleibt wirksam.

| Kugel | Bestehende Fragen-ID | Gedruckter Begriff | Datei | Typ | Import / Vollständigkeit / Präsentation |
| --- | ---: | --- | --- | --- | --- |
| 001 | 1917 | Earth, Wind & Fire | 001.mp3 | AUDIO | Lokal geprüft; Upload/Matching offen; noch kein Präsentationstest |
| 002 | 1918 | Lou Bega | 002.mp3 | AUDIO | Lokal geprüft; Upload/Matching offen; noch kein Präsentationstest |
| 003 | 1919 | Outkast | 003.mp3 | AUDIO | Lokal geprüft; Upload/Matching offen; noch kein Präsentationstest |
| 004 | 1920 | Backstreet Boys | 004.mp3 | AUDIO | Lokal geprüft; Upload/Matching offen; noch kein Präsentationstest |
| 005 | 1921 | Gala | 005.mp3 | AUDIO | Lokal geprüft; Upload/Matching offen; noch kein Präsentationstest |
| 006 | 1922 | Shakira | 006.mp3 | AUDIO | Lokal geprüft; Upload/Matching offen; noch kein Präsentationstest |
| 007 | 1923 | The Killers | 007.mp3 | AUDIO | Lokal geprüft; Upload/Matching offen; noch kein Präsentationstest |
| 008 | 1924 | Bloodhound Gang | 008.mp3 | AUDIO | Lokal geprüft; Upload/Matching offen; noch kein Präsentationstest |
| 009 | 1925 | Peter Schilling | 009.mp3 | AUDIO | Lokal geprüft; Upload/Matching offen; noch kein Präsentationstest |
| 010 | 1926 | Chumbawamba | 010.mp3 | AUDIO | Lokal geprüft; Upload/Matching offen; noch kein Präsentationstest |
| 011 | 1927 | ABBA | 011.mp3 | AUDIO | Lokal geprüft; Upload/Matching offen; noch kein Präsentationstest |
| 012 | 1928 | Queen | 012.mp3 | AUDIO | Lokal geprüft; Upload/Matching offen; noch kein Präsentationstest |
| 013 | 1929 | Spice Girls | 013.mp3 | AUDIO | Lokal geprüft; Upload/Matching offen; noch kein Präsentationstest |
| 014 | 1930 | Aqua | 014.mp3 | AUDIO | Lokal geprüft; Upload/Matching offen; noch kein Präsentationstest |
| 015 | 1931 | The Proclaimers | 015.mp3 | AUDIO | Lokal geprüft; Upload/Matching offen; noch kein Präsentationstest |
| 016 | 1932 | Britney Spears | 016.mp3 | AUDIO | Lokal geprüft; Upload/Matching offen; noch kein Präsentationstest |
| 017 | 1933 | Michael Jackson | 017.mp3 | AUDIO | Lokal geprüft; Upload/Matching offen; noch kein Präsentationstest |
| 018 | 1934 | Eiffel 65 | 018.mp3 | AUDIO | Lokal geprüft; Upload/Matching offen; noch kein Präsentationstest |
| 019 | 1935 | Los del Río | 019.mp3 | AUDIO | Lokal geprüft; Upload/Matching offen; noch kein Präsentationstest |
| 020 | 1936 | Village People | 020.mp3 | AUDIO | Lokal geprüft; Upload/Matching offen; noch kein Präsentationstest |
| 021 | 1937 | Never Gonna Give You Up | 021.mp3 | AUDIO | Lokal geprüft; Upload/Matching offen; noch kein Präsentationstest |
| 022 | 1938 | Take on Me | 022.mp3 | AUDIO | Lokal geprüft; Upload/Matching offen; noch kein Präsentationstest |
| 023 | 1939 | Smells Like Teen Spirit | 023.mp3 | AUDIO | Lokal geprüft; Upload/Matching offen; noch kein Präsentationstest |
| 024 | 1940 | All the Small Things | 024.mp3 | AUDIO | Lokal geprüft; Upload/Matching offen; noch kein Präsentationstest |
| 025 | 1941 | Ice Ice Baby | 025.mp3 | AUDIO | Lokal geprüft; Upload/Matching offen; noch kein Präsentationstest |
| 026 | 1942 | Back in Black | 026.mp3 | AUDIO | Lokal geprüft; Upload/Matching offen; noch kein Präsentationstest |
| 027 | 1943 | Wake Me Up | 027.mp3 | AUDIO | Lokal geprüft; Upload/Matching offen; noch kein Präsentationstest |
| 028 | 1944 | The Nights | 028.mp3 | AUDIO | Lokal geprüft; Upload/Matching offen; noch kein Präsentationstest |
| 029 | 1945 | Africa | 029.mp3 | AUDIO | Lokal geprüft; Upload/Matching offen; noch kein Präsentationstest |
| 030 | 1946 | Break My Stride | 030.mp3 | AUDIO | Lokal geprüft; Upload/Matching offen; noch kein Präsentationstest |
| 031 | 1947 | It's Raining Men | — | TEXT | Nur lesend; Text vorhanden; Aufnahme/Matching offen |
| 032 | 1948 | Eye of the Tiger | — | TEXT | Nur lesend; Text vorhanden; Aufnahme/Matching offen |
| 033 | 1949 | Livin' on a Prayer | — | TEXT | Nur lesend; Text vorhanden; Aufnahme/Matching offen |
| 034 | 1950 | Girls Just Want to Have Fun | — | TEXT | Nur lesend; Text vorhanden; Aufnahme/Matching offen |
| 035 | 1951 | I Will Survive | — | TEXT | Nur lesend; Text vorhanden; Aufnahme/Matching offen |
| 036 | 1952 | Wonderwall | — | TEXT | Nur lesend; Text vorhanden; Aufnahme/Matching offen |
| 037 | 1953 | Angels | — | TEXT | Nur lesend; Text vorhanden; Aufnahme/Matching offen |
| 038 | 1954 | I Wanna Dance with Somebody | — | TEXT | Nur lesend; Text vorhanden; Aufnahme/Matching offen |
| 039 | 1955 | The Best | — | TEXT | Nur lesend; Text vorhanden; Aufnahme/Matching offen |
| 040 | 1956 | American Pie | — | TEXT | Nur lesend; Text vorhanden; Aufnahme/Matching offen |
| 041 | 1957 | Californication | — | TEXT | Nur lesend; Text vorhanden; Aufnahme/Matching offen |
| 042 | 1958 | Video Killed the Radio Star | — | TEXT | Nur lesend; Text vorhanden; Aufnahme/Matching offen |
| 043 | 1959 | Common People | — | TEXT | Nur lesend; Text vorhanden; Aufnahme/Matching offen |
| 044 | 1960 | Who Let the Dogs Out | — | TEXT | Nur lesend; Text vorhanden; Aufnahme/Matching offen |
| 045 | 1961 | Come On Eileen | — | TEXT | Nur lesend; Text vorhanden; Aufnahme/Matching offen |
| 046 | 1962 | Quentin Tarantino | 046.jpg | IMAGE | Lokal geprüft; Upload/Matching offen; noch kein Präsentationstest |
| 047 | 1963 | George Lucas | 047.jpg | IMAGE | Lokal geprüft; Upload/Matching offen; noch kein Präsentationstest |
| 048 | 1964 | Steven Spielberg | 048.jpg | IMAGE | Lokal geprüft; Upload/Matching offen; noch kein Präsentationstest |
| 049 | 1965 | Alfred Hitchcock | 049.jpg | IMAGE | Lokal geprüft; Upload/Matching offen; noch kein Präsentationstest |
| 050 | 1966 | Charlie Chaplin | 050.jpg | IMAGE | Lokal geprüft; Upload/Matching offen; noch kein Präsentationstest |
| 051 | 1967 | Marilyn Monroe | 051.jpg | IMAGE | Lokal geprüft; Upload/Matching offen; noch kein Präsentationstest |
| 052 | 1968 | Arnold Schwarzenegger | 052.jpg | IMAGE | Lokal geprüft; Upload/Matching offen; noch kein Präsentationstest |
| 053 | 1969 | Whoopi Goldberg | 053.jpg | IMAGE | Lokal geprüft; Upload/Matching offen; noch kein Präsentationstest |
| 054 | 1970 | Dolly Parton | 054.jpg | IMAGE | Lokal geprüft; Upload/Matching offen; noch kein Präsentationstest |
| 055 | 1971 | Freddie Mercury | 055.jpg | IMAGE | Lokal geprüft; Upload/Matching offen; noch kein Präsentationstest |
| 056 | 1972 | Elton John | 056.jpg | IMAGE | Lokal geprüft; Upload/Matching offen; noch kein Präsentationstest |
| 057 | 1973 | Lady Gaga | 057.jpg | IMAGE | Lokal geprüft; Upload/Matching offen; noch kein Präsentationstest |
| 058 | 1974 | David Bowie | 058.jpg | IMAGE | Lokal geprüft; Upload/Matching offen; noch kein Präsentationstest |
| 059 | 1975 | Kiss | 059.jpg | IMAGE | Lokal geprüft; Upload/Matching offen; noch kein Präsentationstest |
| 060 | 1976 | Snoop Dogg | 060.jpg | IMAGE | Lokal geprüft; Upload/Matching offen; noch kein Präsentationstest |
| 061 | 1977 | Zurück in die Zukunft | — | TEXT | Nur lesend; Text vorhanden; Aufnahme/Matching offen |
| 062 | 1978 | Forrest Gump | — | TEXT | Nur lesend; Text vorhanden; Aufnahme/Matching offen |
| 063 | 1979 | Pulp Fiction | — | TEXT | Nur lesend; Text vorhanden; Aufnahme/Matching offen |
| 064 | 1980 | Titanic | — | TEXT | Nur lesend; Text vorhanden; Aufnahme/Matching offen |
| 065 | 1981 | Jurassic Park | — | TEXT | Nur lesend; Text vorhanden; Aufnahme/Matching offen |
| 066 | 1982 | Matrix | — | TEXT | Nur lesend; Text vorhanden; Aufnahme/Matching offen |
| 067 | 1983 | Dirty Dancing | — | TEXT | Nur lesend; Text vorhanden; Aufnahme/Matching offen |
| 068 | 1984 | Der Pate | — | TEXT | Nur lesend; Text vorhanden; Aufnahme/Matching offen |
| 069 | 1985 | The Big Lebowski | — | TEXT | Nur lesend; Text vorhanden; Aufnahme/Matching offen |
| 070 | 1986 | Inception | — | TEXT | Nur lesend; Text vorhanden; Aufnahme/Matching offen |
| 071 | 1987 | Gladiator | — | TEXT | Nur lesend; Text vorhanden; Aufnahme/Matching offen |
| 072 | 1988 | The Truman Show | — | TEXT | Nur lesend; Text vorhanden; Aufnahme/Matching offen |
| 073 | 1989 | Findet Nemo | — | TEXT | Nur lesend; Text vorhanden; Aufnahme/Matching offen |
| 074 | 1990 | Der Teufel trägt Prada | — | TEXT | Nur lesend; Text vorhanden; Aufnahme/Matching offen |
| 075 | 1991 | Bohemian Rhapsody | — | TEXT | Nur lesend; Text vorhanden; Aufnahme/Matching offen |

## Zusätzliche 15 Fragen

Anlage noch nicht ausgeführt. Vorher globale Duplikatprüfung und verifiziertes Backup. Originalbeschreibungen aus dem Auftrag unverändert; offene Frage „Welches Lied wird hier beschrieben?“, Kategorie Musik, eigene IDs, keine automatische Bingo-Zuordnung und keine Änderung der bestehenden 75 Quellen. Status/Freigabe folgt tatsächlicher Validierung, kein künstliches Pflichtmedium.

## Offene Nachweise

- Backup-Erfolg und Rückrollprotokoll.
- Produktiver Upload, Vorlagengenerierung, Quellenfreigabe und eindeutige unveränderliche Medienübernahme.
- 021–030: als fertig bestätigte 8-Bit-Fassungen unverändert in den tatsächlichen Vorlagenslot übernehmen.
- 30 Textzuordnungen sind ohne Aufnahme nicht spielbereit; nicht durch erfundene Medien oder geänderte Schutzprüfung heilen.
- Duplikatprüfung und Anlage der zusätzlichen 15 Fragen.
- Vollständige Regressionsergebnisse, CI, Draft-PR, isolierte Preview und Screenshots ergänzen.


### Gefundene produktive Grenze für AP7

`parseMatchingSource` wies bisher Slotnamen mit Ziffern ab, also auch
`pixel_stage_2_image`. PR #210 korrigiert nur die Slotnamensyntax; alle aktuellen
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
