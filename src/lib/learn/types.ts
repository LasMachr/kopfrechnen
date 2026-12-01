export interface Attempt {
  id?: number;
  itemKey: string;
  levelId: string;
  ts: number;
  roundId: string;
  answer: string;
  correct: boolean;
  /** reine Denkzeit in ms (Tippzeit abgezogen), null = unterbrochen oder über 60 s */
  ms: number | null;
  /** erste Abfrage einer fälligen Aufgabe: zählt für Aufstieg und Meistern */
  first: boolean;
  /** schnell falsch (vermutlich sicher geglaubt) */
  fast: boolean;
  /** 'practice' = gezielt geübt: zählt nicht für Fächer und Meistern */
  kind: 'round' | 'placement' | 'practice';
  /** Aufgabentext und Lösung (nur Einstufung, ab Version 0.2; ältere Einträge haben sie nicht) */
  prompt?: string;
  solution?: string;
  /** erste Abfrage dieser Aufgabe in der Runde (keine Wiederholung, nicht gerade eingeführt). Für „Geübt“. Ältere Einträge haben das Feld nicht. */
  firstInRound?: boolean;
  /** Rundenart. 'test' = Kapiteltest */
  mode?: 'chapter' | 'mixed' | 'mistakes' | 'test';
  /** beim Kapiteltest: welches Kapitel */
  testChapter?: number;
}

export interface Placement {
  ts: number;
  baselineMs: number;
  /** Startfächer pro Fakt */
  seeds: Record<string, number>;
  /** Level, die der Test als Startpunkt geöffnet hat */
  unlocked: string[];
}

export interface ItemState {
  key: string;
  /** 0 = noch nicht eingeführt, sonst Leitner-Fach 1–5 */
  box: number;
  due: number;
  extraDue: number[];
  lastPromoteDay: string | null;
  timesIn5: number;
  lastSeen: number;
  /** Untertypen: letzte 10 erste Abfragen */
  recent: boolean[];
  /** Schwierigkeitsstufe (0 = leicht). Nur Untertypen mit Stufen nutzen sie. */
  tier: number;
  /** Antworten auf der aktuellen Stufe, für Auf- und Abstieg */
  tierLog: boolean[];
  /** schon einmal richtig gelöst (nur dann kommt die Aufgabe in die Mischrunde) */
  everCorrect: boolean;
  /** im Ordner „Falsche Antworten“: die letzte falsche Antwort, bis die Aufgabe zweimal richtig war */
  mistake: MistakeEntry | null;
}

export interface MistakeEntry {
  ts: number;
  prompt: string;
  answer: string;
  solution: string;
  /** richtige Antworten seit dem Fehler (höchstens eine pro Runde, nicht in der Runde des Fehlers) */
  fixes: number;
  /** Runde, in der zuletzt ein Fehler oder eine zählende richtige Antwort war */
  lastRound?: string;
}

export interface WindowEntry {
  correct: boolean;
  ms: number | null;
  ts: number;
}

export interface LevelState {
  id: string;
  unlocked: boolean;
  mastered: boolean;
  everMastered: boolean;
  started: boolean;
  window: WindowEntry[]; // letzte 40 erste Abfragen
  times: number[]; // letzte 30 gültige Denkzeiten (richtig)
  firstTs: number | null;
  days: string[]; // Übungstage (erste Abfragen)
  /** „Geübt“: alle Aufgaben eingeführt, mindestens 85 % der letzten 20 ersten Versuche richtig */
  practiced: boolean;
  everPracticed: boolean;
  pwindow: boolean[];
  /** in einer Kapitelrunde gelernt (nicht nur aus der Einstufung, einer Mischrunde oder der ersten App-Version bekannt). Nur solche Abschnitte kommen in die Mischrunde. */
  studied: boolean;
  /** Zeitpunkt der ersten Antwort in einer Kapitelrunde */
  studiedSince: number | null;
}

export interface ChapterState {
  /** Kapiteltest bestanden (Zeitpunkt), sonst null */
  testPassedAt: number | null;
  /** in einer Kapitelrunde angefangen */
  studied: boolean;
  /** erste Antwort in einer Kapitelrunde */
  startedAt: number | null;
  /** ab wann das Kapitel öffnet (0 = sofort), null = das vorige ist noch nicht „Geübt“ */
  readyAt: number | null;
}

export interface Derived {
  items: Map<string, ItemState>;
  levels: Map<string, LevelState>;
  /** pro Kapitel-ID */
  chapters: Map<number, ChapterState>;
  baselineMs: number;
  placementDone: boolean;
}
