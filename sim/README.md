# Simulation des Lernsystems

Virtuelle Lerner üben mit der echten Lernlogik (`derive`, `Round`, `PlacementRun`), nur ohne Bildschirme.

```
npm run sim -- 56 3            # 56 Tage, 3 Zufalls-Seeds je Kombination
npm run sim -- 56 3 stark      # nur Profile/Gewohnheiten, die "stark" enthalten
```

- `simulate.ts`: Lernermodell (Vorwissen, Lernen, Vergessen, Flüchtigkeitsfehler, Denkzeit) und ein Lauf über mehrere Wochen.
- `report.ts`: Tabellen zu Freischalten/Meistern, Rundenzusammensetzung, Hängern, schwachen Fakten, Rückfällen und Fehlern.

Profile: stark, mittel, schwach, luecken-7x8 (6 schwere Fakten fehlen), langsam-genau, rater.
Gewohnheiten: täglich 1 Runde, täglich 3 Runden, unregelmäßig, 10 Tage Pause.

Das Lernermodell ist eine grobe Annahme. Aussagekräftig sind Vergleiche (vorher/nachher) und Hänger, keine exakten Tage.

## Lange Simulation (`long.ts`)

```
TZ=Europe/Berlin npx tsx sim/long.ts 120 2                      # 120 Tage, 2 Seeds, alle Kombinationen
TZ=Europe/Berlin npx tsx sim/long.ts 120 1 '^mittel/taeglich-3'  # Filter als regulärer Ausdruck
```

- Folgt genau der App: „Weiter“-Knopf mit Tagesplan, harte 3-Minuten-Grenze, Fehler-Runde, optional Kapiteltest (`weiter+test`).
- Gewohnheiten: täglich 1 oder 3 Runden, unregelmäßig, 14 Tage Pause, nachts über Mitternacht, nur am Wochenende.
- Prüft bei jeder Runde: Regeln der Rundenarten, keine doppelten Fragen, Abwechslung in der Mischrunde, Neuberechnung = Stand in der Runde, Fehler-Ordner, Kapiteltest mit 12 Aufgaben.
- Misst: Tag „geübt“ je Kapitel, Rundenarten, Trefferquote, Ordnergröße, Wissen am Ende und 14 Tage später.
