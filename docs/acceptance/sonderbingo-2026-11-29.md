# Sonderbingo-Abnahme – 29.11.2026

## Stand und Umfang

Feature-Branch codex/sonderbingo wird auf PR #201 aufgebaut; der Hydrierungsfix bleibt dort separat reviewbar.
Noch kein Merge oder Production-Deployment. Keine echten Quizdaten oder Bewertungen
verändert. Kein neues Backup. Keine neue Migration, keine neue Abhängigkeit.

Implementierung und verbindliche Verträge: [Sonderbingo](../architecture/sonderbingo.md).

## Nachweise

| Prüfung | Ergebnis |
| --- | --- |
| Sechs Medienvarianten, sichere Hinweise, Einstellungen, Cue-/Replay-/Korrekturregeln | erfolgreich |
| Begriffe und Gewinnlinien im echten React-Kartendetailrenderer | erfolgreich |
| Chromium: Standardverzögerung 3 s, Bilddauer, Audioende, Neutral, Wiederholung, Polling, Verbindung/Runde, Medienfehler | erfolgreich |
| PostgreSQL: Quellen → unveränderliche Zuordnung → zwölf Karten/duplex PDF → automatische Cues → Replay → numerisches Bingo | erfolgreich |
| Gesamter PostgreSQL-Bingo-Integrationslauf inklusive unveränderter Policies und isoliertem Dump/Restore | erfolgreich, 166 s |
| Bingo-Suite seriell, identische Assertions | 70 Tests erfolgreich einschließlich Hydrierungsfix |
| Vollständige Druck-/Vorbereitungssuite seriell | 56 Tests erfolgreich |
| Typecheck und geänderte-Dateien-ESLint | erfolgreich |
| PR-CI und gehostete Preview mit tatsächlicher Runtime-SHA | folgt |

![Synthetische Bildrätselansicht im echten Boardrenderer](assets/sonderbingo/presentation-image.png)

Der Screenshot zeigt ausdrücklich eine synthetische Testgrafik, keine neu erstellten
redaktionellen Rätselinhalte. Motto, Fortschritt und Original-Projektlogos bleiben
sichtbar; keine Kugelnummer, Zahlenliste, Ziehungshistorie oder Lösung.

## Bekannte Grenzen

Unter Windows sperrten parallel gestartete Chrome-Prozesse beim ersten breiten Lauf
mehrere frisch erzeugte temporäre Profilverzeichnisse (EPERM beim Aufräumen).
Derselbe vollständige Bingo-Lauf bestand seriell ohne abgeschwächte Assertions.
Drucksuite und CI werden unabhängig nachgewiesen; keine erfolgreiche Prüfung wird
aus einem fehlgeschlagenen Lauf abgeleitet.

Keine physische Duplex-/Schneide-/Beamer-/Audioabnahme. Vorhandene Inhalte bleiben
unverändert. 150 neue Rätsel, Übersetzung und Sprachsynthese sind ausgeschlossen.
Nicht passend lesbare Begriffe werden vor Kartenerzeugung ausdrücklich gemeldet.

Lokaler Next/Turbopack-Build blieb ohne Fehlermeldung in compile stehen und wurde
nach Prüfung seiner Prozessidentität beendet; keine CI oder Deployments abgebrochen.
Der exakte CI-Build wird als maßgeblicher Buildnachweis separat dokumentiert.

Zusätzlicher Bediennachweis: unvollständige Sonderbingo-Zuordnungen lassen sich als
Entwurf speichern; vor erster Kartenproduktion wird die fehlende Kugel verständlich
gemeldet und es entstehen weder Teilkarten noch vorzeitig gesperrte Zuordnungen.

Der abschließende PostgreSQL-Gesamtlauf einschließlich Sonderbingo bestand in
178 Sekunden. Ein vorhandener Design-Browsertest las in CI eine noch unvollständig
geschriebene DevToolsActivePort-Datei. Er verwendet jetzt den vorhandenen
`waitForChromeEndpoint`-Helfer; Test und drei Startdatei-Regressionen bestehen lokal.
Anwendungslogik und CI-Schutzprüfungen wurden dafür nicht verändert.

Zusätzliche Druckregression: „Zurück in die Zukunft“ bleibt im A4-Vierfachformat
mit Arimo vollständig bei 11,5 pt erhalten. Der Sonderbingo-V4-Fitter misst dafür
die tatsächlich gezeichneten Glyphen statt der übergroßen Gesamtschrifthöhe.
Alle bestehenden PDF-Format-/Markenprüfungen bestehen; unpassende längere Titel
werden weiterhin ausdrücklich abgewiesen, niemals gekürzt oder unter 10 pt gesetzt.

## Ergänzung: gehostete Review-Abnahme

Die vorhandene Review-Datenbank benötigte zuerst die zwei bereits auf main
vorhandenen additiven Abendkartensatz-/Kartencode-Migrationen. Die konkrete Ursache
war die fehlende Spalte `bingo_cards.public_code`, nicht fehlende historische Läufe.
Die Schemaergänzung blieb auf `bingo_evening_review` beschränkt; Bestandskarten,
Spiele, Durchläufe und Ereignisse blieben per Prüfsummenvergleich unverändert.

Nach ausdrücklicher Freigabe wurde eine neue klar markierte synthetische Testreihe
mit eigenem EVENT_MANAGER-Testkonto, sechs Medienvarianten, zwölf Begriffskarten
und einem Durchlauf angelegt. Das Konto hat keine globale Administratorrolle.
Vorhandene Konten, Passwörter und Spiele wurden nicht verändert.

Die sichtbare gehostete Moderation zeigt bereits keine Kartenlösungen. Eine
zwischenzeitliche Prüfung mit body.textContent erfasste auch unsichtbare Next.js-
Scriptdaten; sie ist kein Nachweis eines sichtbaren Lösungslecks. Die dafür
probeweise eingeführte UI-Auslagerung wurde zurückgenommen. Ein echter
React-Rendertest der bestehenden MatchingModeration prüft Sondermodus ohne
Lösung/Medienvorschau sowie gewöhnliches Matching mit unveränderter Anzeige.
Gehostete Sichtbarkeitsprüfungen verwenden body.innerText.

Die Browserprüfung bestätigt die Audioaktivierung erst nach einer tatsächlichen
React-Zustandsänderung, damit ein vor Hydrierung angeklickter SSR-Button nicht als
Aktivierung gilt. Medienereignisse werden im Browser aufgezeichnet; kurze Dateien
werden dadurch nicht durch spätere Netzwerk-Lesezeiten verpasst. Finale URLs,
Commitbindungen und Screenshots werden im Ergebnisnachtrag von PR #202 ergänzt.


### Gehostete Screenshots der synthetischen Fixture

![Gehostetes Bildrätsel mit Motto, Fortschritt und beiden Logos](assets/sonderbingo/hosted-image.png)

![Gehostete Moderation ohne sichtbare Kartenlösung](assets/sonderbingo/hosted-moderation.png)

Die Testgrafik und die Begriffe sind ausdrücklich synthetisch. Der maßgebliche
fachliche Nachweis sind die sichtbare Oberfläche und die gefilterten Publikumsdaten,
nicht der gesamte textContent einschließlich unsichtbarer Next.js-Scripte.
