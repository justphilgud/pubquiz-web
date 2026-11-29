# Bingo-Moderation: Hydrierungsfehler #418 – 29.11.2026

## Ursache und Änderung

Die Moderation rendert Zeitstempel in gespeicherten Durchläufen und historischen
Rufen auch innerhalb geschlossener details-Elemente. toLocaleString mit de-DE
legt die Zeitzone nicht fest: UTC auf dem Server und lokale Browserzeit liefern
verschiedenen Text. journalTime.ts fixiert Europe/Berlin für Moderation und
Prüfhistorien. Fachzeit, Polling, Befehle, Karten und Bewertungen bleiben unverändert.

## Nachweise

- Synthetische UTC-SSR-Ausgabe wird im echten Chromium mit America/Los_Angeles
  hydratisiert. Alter HistoricalCalls-Ausdruck reproduziert #418; Fix besteht
  ohne recoverable errors. Keine Production-Daten erforderlich.
- Unit-Tests: vier Host-Zeitzonen, Tageswechsel, Sommer-/Winterzeit, Formatter an
  allen vier betroffenen Flächen. Drei gezielte Tests erfolgreich.
- Typecheck und ESLint für sämtliche geänderten TS-Dateien erfolgreich.
- Vollständige Bingo-Regression: 65 Tests erfolgreich. CI und gehostete Preview folgen.

## Grenzen

Keine Interaktionen oder Testdaten in Production. Kein Merge oder Deployment.
Dies behebt den reproduzierten Zeitstempelpfad, nicht pauschal jede denkbare
Ursache einer React-418-Meldung. Sonderbingo ist ein getrenntes Arbeitspaket.

## Freigegebener Preview-Pfad

Die beiden exakten Branches codex/bingo-moderation-hydration und
codex/sonderbingo nutzen den bestehenden isolierten Bingo-Preview-Pfad und die
synthetische bingo_evening_review-Datenbank. Keine Migration im Deploymentjob;
der bestehende Schutztest gegen allgemeines db:deploy bleibt erhalten. Der
gehostete Browsercheck liest Runtime-SHA und eine bestehende synthetische
Moderation in America/Los_Angeles. Er schreibt keine Bingo-Befehle oder Bewertungen.
Branch-, Herkunfts-, CI-, Datenbank- und Medienprüfungen bleiben obligatorisch.

Gehostete Fixture-Grenze: Die lesende Preview-Abnahme bevorzugt vorhandene V2-Durchläufe und protokolliert andernfalls ausdrücklich den älteren Protokollstand. Sie erzeugt keine neuen Läufe. Der eigentliche V2-SSR-/Zeitzonen-Regressionsnachweis bleibt der separate reale Chromium-Test; ein Legacy-Smoke-Test ersetzt ihn nicht.

## Nachtrag zur isolierten Preview am 29.11.2026

Die lesende Detaildiagnose widerlegt die zunächst vermutete fehlende Historie:
Drei synthetische Durchläufe waren vorhanden. Der aktuelle Reader scheiterte an
`bingo_cards.public_code`, weil die schemaweise aufgebaute Review-Datenbank die
beiden bestehenden Migrationen `20261128150000_bingo_evening_card_set` und
`20261128190000_bingo_numeric_card_codes` noch nicht enthielt. Nach ausdrücklicher
Review-Freigabe wurden ausschließlich diese exakten, bereits vorhandenen additiven
Migrationen dort angewendet. Prüfsummen der vorhandenen Karten, Spiele, Durchläufe
und Ereignisse sind unverändert; keine Prisma-Historie wurde erfunden.

Die gehostete Browser-Instrumentierung aktiviert jetzt `Page.enable` vor dem
New-Document-Listener. Der echte SSR-/Chromium-Test prüft zusätzlich, dass dieser
Listener bereits vor Hydrierung existiert und einen absichtlich ausgelösten
Kontrollfehler empfängt. Fehlende Instrumentierung gilt weiterhin als Fehler.
Finale Lauf-IDs, Preview-URLs und Screenshots werden als Ergebnisnachtrag in PR #201
dokumentiert, damit Ergebnisdokumentation keine zusätzliche Buildschleife auslöst.
