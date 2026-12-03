# Matching-Tabelle: Hydrierungsfehler #418

## Ursache und Änderung

Die Labels gespeicherter Fassungen formatierten Zeitstempel mit der jeweiligen
Host-Zeitzone. UTC-Server und Browser außerhalb UTC erzeugten unterschiedliche
Texte. Der bestehende Bingo-Formatter mit `Europe/Berlin` wird jetzt auch hier
verwendet. Bearbeitung, Auswahl und Persistenz bleiben in ihren bisherigen
Komponenten. Keine neue Abhängigkeit, keine Migration, keine Warnungsunterdrückung.

## Lokale Nachweise

Der neue Test rendert den tatsächlichen MatchingEditor mit Production-React auf
UTC und hydriert ihn im Chrome-Browser mit abweichender Zeitzone. Vor dem Fix:
reproduzierter React-Fehler #418. Nach dem Fix: identische Beschriftung über
Mitternacht, Sommerzeit und Zeitumstellung. Ein instrumentierter Fehlerlistener
und `onRecoverableError` sichern die Erkennung ab. Aktionen sind in dieser rein
synthetischen Fixture schreibgesperrt.

Bestehende Matching-Bearbeitungs-, Filter- und Druckschutztests bleiben aktiv.
Typecheck und ESLint bestanden. Die erste vollständige CI für `c53e3fd5`
bestand alle 26 Checks (Lauf `46967511934`). Die gehostete Preview dieses Stands
lud in Europe/Berlin ohne Browserfehler. Der erste Abnahmelauf `46969331317`
stoppte bei einer zu frühen DOM-Abfrage nach `Page.reload`: Dieser CDP-Aufruf
bestätigt die Planung, nicht den Aufbau des neuen Dokuments. Der Harness wartet
nun ausdrücklich auf ein neues Dokument, `readyState=complete`, 75 Tabellenzeilen
und dieselben erwarteten 30 Vorlese-Vorschauen. Die fachlichen Assertions bleiben
erhalten.

Die abschließenden Lauf-IDs, der exakte Preview-Commit, der direkte Preview-Link
und die gehosteten Ergebnisse werden im Abschnitt „Abnahme“ von
[PR #213](https://github.com/justphilgud/pubquiz-web/pull/213) dokumentiert.
Dort liegen auch die Screenshots und das unveränderliche Workflow-Artefakt.
So ist der tatsächlich gehostete Anwendungsstand eindeutig bezeichnet, ohne für
reine Ergebnisprosa weitere Anwendungsversionen zu deployen.

## Preview-Plan und Grenzen

Ausschließlich freigegebener Branch `codex/bingo-matching-hydration` und bestehende
synthetische Review-Datenbank. Gehosteter Test: Erstaufruf in Berlin sowie Reload
in Berlin, Los Angeles und Tokio; gespeicherte Fassungslabels identisch, keine
Browserfehler; Filter, Quellenauswahl, Speichern/Reload und gesperrte Druckbegriffe
weiterhin funktionsfähig. Die vorhandene synthetische Vorlese-Fixture wird
wiederverwendet, einschließlich Karten-/Druckfassungsnachweis und Desktop/Mobil.

Kein Merge, Production-Deployment oder Zugriff auf echte Quizdaten. Der Patch
ändert keine Karten, Begriffe, IDs oder Prüfcodes. Der Feature-Releaseplan wird
rein deklarativ mitgeführt; er löst keinen Release aus.

Der zweite Preview-Lauf `46972650925` stoppte bereits bei der synthetischen
Kartenerzeugung: Eine ausschließlich lesende Prüfung bestätigte neun belegte
Abendnummern im festen Fixture-Monat Dezember 2032. Die Fixture wählt deshalb
jetzt anhand der bestehenden Belegungszahlen einen freien synthetischen Monat.
Die reguläre transaktionale Codevergabe bleibt verbindlich. Keine alten Fixtures
löschen, keine Nummern wiederverwenden, keine Produktivregel lockern.
