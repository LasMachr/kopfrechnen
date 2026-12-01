// Kapitel: Die Level sind in Kapitel mit je 1 bis 4 Abschnitten gruppiert.
// Intern bleiben die Level-IDs (z. B. "1.7"), damit gespeicherte Daten gültig bleiben.

export interface Chapter {
  id: number;
  name: string;
  about: string; // „Worum es geht“, 2 Sätze
  sections: string[]; // Level-IDs in Reihenfolge
  buildsOn: number[]; // Kapitel, auf die es aufbaut
  /** Vertiefung: freiwillig, blockiert die Pflicht-Kapitel nicht */
  optional?: boolean;
  /** nur Vertiefung: öffnet, sobald dieses Pflicht-Kapitel „Geübt“ ist */
  opensAfter?: number;
}

// Reihenfolge = Lernreihenfolge. Pflicht-Kapitel öffnen nacheinander: das nächste, sobald das vorige
// „Geübt“ ist und mindestens 4 Tage geübt wurde (siehe derive.ts). Vertiefungen sind freiwillig.
// Ziel: HSG-Test (Prozent, Verhältnisse, Tabellen, Sachaufgaben) und Case-Interviews (Kopfrechnen,
// Wachstum, große Zahlen, Marktgröße, Gewinn und Marge).
// Die IDs bleiben stabil, damit gespeicherte Daten gültig bleiben. Angezeigt wird die Position.
export const CHAPTERS: Chapter[] = [
  {
    id: 2,
    name: 'Plus & Minus',
    about: 'Zwei- und dreistellige Zahlen mit Zehnerübergang. Runden und Ausgleichen macht es schnell und sicher.',
    sections: ['1.A'],
    buildsOn: []
  },
  {
    id: 1,
    name: 'Kleines Einmaleins',
    about: 'Das kleine Einmaleins ist das Fundament für alles andere. Ziel ist Abrufen statt Rechnen.',
    sections: ['1.1'],
    buildsOn: [2]
  },
  {
    id: 3,
    name: 'Malnehmen im Kopf',
    about: 'Größere Zahlen malnehmen, indem man sie in Zehner und Einer zerlegt. Eine Methode gründlich statt viele halb.',
    sections: ['1.3', '1.5', '1.6', '1.7'],
    buildsOn: [1]
  },
  {
    id: 5,
    name: 'Teilen',
    about: 'Dreistellige Zahlen durch einstellige teilen, auch mit Rest als Kommazahl. Zerlegen in gut teilbare Teile ist der Schlüssel.',
    sections: ['1.C'],
    buildsOn: [1]
  },
  {
    id: 6,
    name: 'Kommazahlen',
    about: 'Plus, minus, mal und geteilt mit Dezimalzahlen. Ohne Komma rechnen und die Stellen danach richtig setzen.',
    sections: ['1.B'],
    buildsOn: [2, 3, 5]
  },
  {
    id: 8,
    name: 'Brüche & Prozent-Fakten',
    about: 'Brüche kürzen und vergleichen, dazu die wichtigsten Brüche als Prozent auswendig (⅛ = 12,5 %). Das spart in jeder Prozentrechnung Zeit.',
    sections: ['2.1', '2.2'],
    buildsOn: [1, 5]
  },
  {
    id: 9,
    name: 'Prozent',
    about: 'Prozentwert, Grundwert, Aufschläge und Rabatte. Die wichtigste Rechenart für HSG und Wirtschaft.',
    sections: ['2.3', '2.4'],
    buildsOn: [6, 8]
  },
  {
    id: 11,
    name: 'Verhältnisse, Dreisatz & Durchschnitt',
    about: 'Aufteilen im Verhältnis, Dreisatz und Durchschnitte. Die ersten echten HSG-Aufgaben.',
    sections: ['3.3', '4.4'],
    buildsOn: [5, 6]
  },
  {
    id: 12,
    name: 'Prozentveränderung & Wachstum',
    about: 'Wachstumsraten, Prozentpunkte, Zinseszins und die 72er-Regel. Kommt in Tabellen und in jedem Finanz-Interview.',
    sections: ['2.5', '2.6', '2.8'],
    buildsOn: [9]
  },
  {
    id: 10,
    name: 'Große Zahlen, Schätzen & Plausibilität',
    about: 'Mit Millionen und Milliarden rechnen, Marktgrößen schätzen und Ergebnisse in Sekunden prüfen. Das Handwerk für Case-Interviews.',
    sections: ['2.7', '3.1', '3.2', '3.5'],
    buildsOn: [3, 5, 9]
  },
  {
    id: 13,
    name: 'Wirtschaftsrechnen',
    about: 'Umsatz, Gewinn, Marge und Break-even. Die Grundrechnungen jeder Firma.',
    sections: ['4.6'],
    buildsOn: [9, 10]
  },
  {
    id: 14,
    name: 'Tabellen & Formeln',
    about: 'Werte aus Tabellen ziehen und kurze Sachaufgaben als Formel lösen. Der Kern der HSG-Aufgaben.',
    sections: ['4.3', '4.2'],
    buildsOn: [11, 12]
  },
  // ---------- Vertiefung (freiwillig) ----------
  {
    id: 7,
    name: 'Großes Einmaleins & Quadrate',
    about: 'Das Einmaleins bis 20 und die Quadrate bis 25. Macht schneller, ist aber kein Muss.',
    sections: ['1.2'],
    buildsOn: [1],
    optional: true,
    opensAfter: 1
  },
  {
    id: 4,
    name: 'Rechentricks',
    about: 'Abkürzungen für besondere Zahlen wie ×5, ×25, ×11 oder 47·53. Dazu gehört zu erkennen, wann ein Trick nicht passt.',
    sections: ['1.4', '1.8'],
    buildsOn: [1, 3],
    optional: true,
    opensAfter: 3
  },
  {
    id: 15,
    name: 'Zahlenreihen',
    about: 'Regeln in Zahlenreihen finden. Gutes Denktraining, im HSG-Test aber selten.',
    sections: ['3.4'],
    buildsOn: [3],
    optional: true,
    opensAfter: 3
  },
  {
    id: 16,
    name: 'Gleichungen & Wahrscheinlichkeit',
    about: 'Kleine Gleichungssysteme und einfache Zufallsexperimente. Für alle, die tiefer gehen wollen.',
    sections: ['4.1', '4.5'],
    buildsOn: [8],
    optional: true,
    opensAfter: 8
  }
];

export const chapterById = new Map(CHAPTERS.map((c) => [c.id, c]));
export const CORE = CHAPTERS.filter((c) => !c.optional);
export const OPTIONAL = CHAPTERS.filter((c) => c.optional);
/** Angezeigte Kapitelnummer: Pflicht 1, 2, 3 …, Vertiefung V1, V2 … */
export const chapterNumber = new Map<number, string>([...CORE.map((c, i) => [c.id, String(i + 1)] as const), ...OPTIONAL.map((c, i) => [c.id, `V${i + 1}`] as const)]);
export const chapterOfLevel = new Map<string, Chapter>();
for (const c of CHAPTERS) for (const s of c.sections) chapterOfLevel.set(s, c);

/** Der Abschnitt davor im selben Kapitel, oder null beim ersten. */
export function previousSection(levelId: string): string | null {
  const c = chapterOfLevel.get(levelId);
  if (!c) return null;
  const i = c.sections.indexOf(levelId);
  return i > 0 ? c.sections[i - 1] : null;
}
