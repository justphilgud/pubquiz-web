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
Typecheck und ESLint bestanden. Gehostete Preview und CI: noch ausstehend.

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
