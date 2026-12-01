# Kopfrechnen

Web-App fürs iPhone, um Kopfrechnen zu trainieren, mit Blick auf den HSG-Aufnahmetest und Case-Interviews. Läuft komplett auf dem Gerät, offline, ohne Konto.

**App:** https://lasmachr.github.io/kopfrechnen/ (in Safari öffnen, dann „Teilen“ → „Zum Home-Bildschirm“)

## Was die App macht

- 12 Pflichtkapitel in fester Reihenfolge (Plus & Minus bis Tabellen & Formeln), dazu 4 freiwillige Vertiefungen. Das nächste Kapitel öffnet, wenn das vorige geübt ist und seit seinem Start mindestens 4 Tage vergangen sind.
- Kapiteltest: 12 Aufgaben aus allen Abschnitten, ohne Zeitlimit. Ab 11 richtigen gilt das Kapitel als geübt und das nächste öffnet sofort. Ein Versuch pro Kapitel und Tag, per Test höchstens ein Kapitel pro Tag überspringen.
- 3-Minuten-Runden mit harter Grenze: Kapitelrunde (Neues), Mischrunde (nur schon richtig Gelöstes, echt gemischt, etwa 70 % aus den zwei jüngsten Kapiteln) und Fehler-Runde (Ordner „Falsche Antworten“, eine Aufgabe verlässt ihn nach richtigen Antworten in 2 späteren Runden).
- „Weiter“ wechselt Lernen und Wiederholen ab (gab es am letzten Übungstag kein Wiederholen, beginnt der Tag damit) und schlägt Vertiefen vor, wenn das nächste Kapitel noch wartet.
- 3 Schwierigkeitsstufen pro Aufgabentyp (hoch bei 9 von 10 richtig, runter bei höchstens 2 von 5).
- Antworten werden auf einem eigenen Zahlenfeld eingetippt, Schätzungen gelten innerhalb von 10 %.
- Tipp-Karten mit geführten Beispielen, Fehler-Feedback in zwei Stufen, kurzer Einstufungstest beim ersten Start.
- Kein Punktesystem: Fortschritt steht nur im Hintergrund (Kapitelseite, Fortschritt). Backup über das Teilen-Menü.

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
