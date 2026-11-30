# Kopfrechnen

Web-App fürs iPhone, um Kopfrechnen und logisches Denken zu trainieren. Läuft komplett auf dem Gerät, offline, ohne Konto.

**App:** https://lasmachr.github.io/kopfrechnen/ (in Safari öffnen, dann „Teilen“ → „Zum Home-Bildschirm“)

## Erste Version

- Großer Knopf „Runde starten“: 3-Minuten-Runden, die App mischt fällige Wiederholungen, neuen Stoff und alte Aufgaben. 12 Pflicht-Kapitel öffnen der Reihe nach (nach „Geübt“ und mindestens 4 Tagen), dazu 4 freiwillige Vertiefungen, Mischrunde nur mit schon richtig Gelöstem, Ordner „Falsche Antworten“
- Kurzer Einstufungstest beim ersten Start
- Stufe 1 (1.1 bis 1.8, 1.A bis 1.C), Stufe 2 (2.1 bis 2.7), Schätzen (3.1)
- Tipp-Karten mit geführten Beispielen, Fehler-Feedback in zwei Stufen
- Leitner-Wiederholung mit 5 Fächern, Meistern frühestens nach 7 Tagen
- Fortschritt mit Einmaleins-Raster, Backup über das Teilen-Menü

## Entwicklung

```sh
npm install
npm run dev      # lokal starten, im Browser mit ?browser am Ende der Adresse
npm test         # Tests für Generatoren und Lernlogik
npm run check    # Typen prüfen
npm run build
```

Technik: Svelte 5, Vite, TypeScript, vite-plugin-pwa, IndexedDB über Dexie, Vitest. Jeder Push auf `main` wird getestet und über GitHub Actions auf GitHub Pages veröffentlicht.

## Daten bleiben bei Updates erhalten

- Gespeichert wird nur jede einzelne Antwort (roh), dazu der Einstufungstest. Fächer, Stufen, „Geübt“, „Sitzt“ und Freischaltungen werden bei jedem Start daraus neu berechnet. Eine geänderte Lernlogik gilt deshalb sofort auch für alte Daten, ohne Zurücksetzen.
- Aufgaben-, Level- und Kapitel-IDs dürfen nie umbenannt oder entfernt werden. `tests/ids.test.ts` prüft das gegen `tests/known-ids.json`. Neue Inhalte bekommen neue IDs.
- Ändert sich das Speicherformat, bekommt die Datenbank (Dexie) eine neue Versionsnummer mit Umwandlung der alten Daten.
