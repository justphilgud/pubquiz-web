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
