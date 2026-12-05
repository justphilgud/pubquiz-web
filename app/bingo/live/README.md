# Bingo AP3

Contract, persistence, access, backup and tests:
[Bingo Live](../../../docs/architecture/bingo-live.md).
AP1 remains the rules authority; AP2 retains preparation and immutable cards.

## Lose pro Gewinnlinie

Neue automatische Kartenprüfungen schreiben `raffleVersion: 3` ins Abendjournal. Der Schlüssel einer Gewinnlinie besteht aus Runde, Karte und Linie. Der Registrierungszeitpunkt stammt aus dem bestätigenden Journalereignis. Der bestehende Lock auf dem Durchlauf serialisiert parallele Prüfungen. Die Moderation löst Karte und freiwilligen Namen aus den vorhandenen Daten auf. Die Präsentation erhält die veröffentlichte Platzierung.

Frühere Journalversionen behalten ihre Losnummern und ihre damaligen Vergaberegeln. Bei älteren Bestätigungen, die mehrere Linien mit einem Stufenlos erfassten, ist die historische Reihenfolge untereinander nicht belegt. Eine neue automatische Prüfung kann zusätzliche Linien zum aktuellen Zeitpunkt erfassen. Historische manuelle Anerkennungen ohne nachgewiesene Linie bleiben Stufenlose. Der vorhandene Kugelsatz reicht bis 90. Sobald eine gültige Losnummer darüber liegt, sperrt die Anwendung die Ziehung, bis für alle gültigen Lose ein gemeinsames Verfahren bereitsteht.

Die Änderung erfordert keine Schema-Migration. Ein älterer Stand kann neue Journalbefehle nicht lesen. Bei einem Rollback nach den ersten neuen Journalereignissen muss die Lesekompatibilität aus dieser Version erhalten bleiben. Das Journal ist die Grundlage für die Wiederherstellung und darf dabei nicht neu nummeriert werden.
