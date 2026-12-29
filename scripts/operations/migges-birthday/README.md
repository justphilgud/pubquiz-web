# Migges Birthday · 31.12.2026

Der Bingo-Abend hat zwei Runden. Das Kult-Bingo verwendet die 75 festen Kartenantworten in `questions.json`. Die zweite Runde verwendet die reguläre Ziehung 1–75. Die Anlage nutzt die bestehenden Bingo- und Fragenmodelle und benötigt keine Migration.

## Datenanlage und erneuter Export

In Produktion `migges_birthday_series_id` und `migges_birthday_actor_id` beim geschützten Deployment angeben. Die vorhandene interne Reihe „Migge“ mit aktiviertem Bingo und LOVD-Design wird erst nach dem Smoke-Test befüllt. In einem privaten Repository stellt der Lauf das Duplex-PDF und den Nachweis als Artefakt bereit. In einem öffentlichen Repository erfolgt der Download ausschließlich über die angemeldete Bingo-Verwaltung. Bei einer Wiederaufnahme nach bereits erfolgter Promotion darf nur die Datenanlage über den freigegebenen Anlageweg wiederholt werden.

Den Anlageweg mit dem Data-Owner und der vorgesehenen Eventreihe für die jeweilige Zielumgebung freigeben. `DATABASE_URL` aus dem freigegebenen direkten Datenbankzugang setzen. Der verwendete App-Account benötigt Schreibrechte für die Bingo-Reihe und globale redaktionelle Fragenrechte. „Sport“ muss als aktive Fragenkategorie existieren.

```powershell
node --import tsx scripts/operations/migges-birthday/cli.ts --actor <benutzer-id> --series <eventreihen-id> --output <ordner> --confirm-target <hostname[:port]/datenbank>
```

Der Befehl erzeugt für den reservierten Abend je einen Bestand mit 120 Karten und einen gespeicherten Drucksatz, der beide Bestände enthält. Wiederholungen mit identischem Ziel verwenden dieselben Karten und Fragen. Der Nachweis im Ausgabeordner enthält Veranstaltungs-ID, Runden, Drucksatz, Kartenkennungen und Fragen-IDs. Abweichende gleichnamige Abende und mehrdeutige Fragen werden zur Prüfung gemeldet. Die Veranstaltung bleibt ein Entwurf.

In der App steht der Download unter **Karten → Gespeicherte Kartensätze → A4-Duplex herunterladen**. Die Front zeigt Kult-Bingo, die Rückseite Zahlen-Bingo. Der obere und der untere Kartencode haben zwischen den Runden jeweils dieselben letzten drei Ziffern. Drucken mit DIN A4 im Hochformat, beidseitig an der **langen Kante**, Maßstab **100 %** und ohne Anpassung an die Druckfläche. An der gestrichelten Mittellinie schneiden. Die Seiten 1 und 2 bilden den Testbogen für die Druckerregistrierung. Ausdrucke müssen aus derselben Zielumgebung stammen, in der die Karten geprüft werden.

## Medien und Freigabe

In der Themenrunde stehen 75 Fragenvormerkungen mit Kartenantwort und Quellenhinweis. Nach Ergänzung und Freigabe der Frage das echte Medium in der Zuordnung auswählen. Der Kartenbegriff bleibt gleich. Doppelbilder können als ein zusammengesetztes Bild im vorhandenen Standard-Bildslot hinterlegt werden. Die Kartensätze bleiben danach wiederverwendbar.

Für Produktion sind der reguläre Anwendungsrelease und die Datenanlage im freigegebenen Ziel erforderlich. Der lokale Nachweis enthält Kennungen aus der isolierten Testdatenbank.
