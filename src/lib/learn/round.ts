import { checkAnswer, detectSlip, parseInput } from '../math/answer';
import { eq, format } from '../math/rational';
import type { Rng } from '../math/rng';
import { CHAPTERS, chapterById, chapterOfLevel } from '../chapters';
import { LEVELS, cardById, itemByKey, levelById } from '../tasks';
import type { Level, Task } from '../tasks';
import { applyAttempt, dayKey, fastThreshold, isDue, median, TEST_TASKS } from './derive';
import type { Attempt, Derived } from './types';

/** Kurze Runden: lieber mehrere hintereinander als eine lange. */
export const ROUND_MS = 3 * 60 * 1000;
export const MAX_DUE_FOR_NEW = 30;
export const INTRO_BLOCK = 8;
export const TRICK_BLOCK = 5;
/** Obergrenze für neue Fakten pro Runde: Gründlichkeit vor Tempo. */
export const MAX_NEW_PER_ROUND = 16;
/** Mischrunde: so viel kommt aus den zuletzt gelernten Kapiteln, der Rest aus älteren. */
export const RECENT_SHARE = 0.7;
export const RECENT_CHAPTERS = 2;
/** Nach Ablauf der Zeit keine Zusatzaufgaben mehr: Runden dauern wirklich 3 Minuten. */
export const MAX_APPENDED = 0;

export interface Requeue {
  key: string;
  at: number;
  tries: number;
}

export interface CurrentTask {
  task: Task;
  first: boolean;
  source: 'requeue' | 'intro' | 'due' | 'new' | 'practice' | 'mastered' | 'extra' | 'mistake' | 'test';
}

/** Kapitelrunde: nur Aufgaben aus einem Kapitel, Neues aus dem aktuellen Abschnitt. Mischrunde: nur Wiederholung aus Abschnitten, die schon in einer Kapitelrunde gelernt wurden. */
export type RoundMode = { kind: 'chapter'; chapter: number } | { kind: 'mixed' } | { kind: 'mistakes' } | { kind: 'test'; chapter: number };

/** Alles, was zu einer laufenden Runde gehört. Reines JSON, damit es nach jeder Antwort gespeichert werden kann. */
export interface RoundData {
  id: string;
  /** fehlt bei Runden aus älteren Versionen, dann gilt Mischrunde */
  mode?: RoundMode;
  startedAt: number;
  lastActive: number;
  elapsedMs: number;
  taskIndex: number;
  dueQueue: string[];
  dueAtStart: number;
  askedFirst: string[];
  requeue: Requeue[];
  triesInRound: Record<string, number>;
  chunk: string[];
  chunkDone: string[];
  newThisRound: string[];
  intro: { levelId: string; remaining: number; items: string[] } | null;
  pendingCard: string | null;
  /** die Karte eröffnet ein neues Thema (für die Ansage) */
  pendingCardNewLevel?: boolean;
  seenCards: string[];
  /** Aufgaben, die in dieser Runde schon einmal (außerhalb der Einführung) dran waren */
  servedOnce?: string[];
  /** Abschnitte, die bei Rundenbeginn schon „Geübt“ waren */
  practicedBefore?: string[];
  cardQueue?: string[];
  afterCard?: { key: string; first: boolean; source: CurrentTask['source'] } | null;
  masteredTarget: number;
  masteredDone: number;
  lastNewLevel: string | null;
  lastSource: string | null;
  errorTypes: string[];
  ending: boolean;
  appended: number;
  current: CurrentTask | null;
  results: { key: string; levelId: string; correct: boolean; ms: number | null; first: boolean }[];
  boxesBefore: Record<string, number>;
  /** Kapiteltest: die festen Aufgaben-IDs in ihrer Reihenfolge */
  testPlan?: string[];
  /** zuletzt gestellte Aufgaben, damit sich nichts wörtlich wiederholt */
  recentPrompts?: string[];
  /** Schwierigkeitsstufen bei Rundenbeginn (fehlt bei älteren Runden) */
  tiersBefore?: Record<string, number>;
  recentBefore: Record<string, number>;
  masteredBefore: string[];
  unlockedBefore: string[];
}

export type Step = { type: 'card'; cardId: string } | { type: 'task'; current: CurrentTask } | { type: 'end' };

export interface Feedback {
  correct: boolean;
  fast: boolean;
  showSteps: boolean; // Rechenweg sofort zeigen
  hint: string | null; // z. B. „Komma prüfen“
}

const typeOf = (key: string) => {
  const def = itemByKey.get(key);
  if (!def) return key;
  return def.type === 'fact' ? key.split(':')[0] : key;
};

export interface RoundOptions {
  /** schon gezeigte Tipp-Karten */
  seenCards?: string[];
  /** Kapitel- oder Mischrunde (Standard: Mischrunde) */
  mode?: RoundMode;
}

/** Abschnitte, die schon in einer Kapitelrunde gelernt wurden. Nur aus ihnen schöpft die Mischrunde. */
export function learnedLevels(derived: Derived): Set<string> {
  return new Set([...derived.levels.values()].filter((l) => l.studied).map((l) => l.id));
}

/** Abschnitte der zuletzt angefangenen zwei Kapitel. */
export function recentLevels(derived: Derived): Set<string> {
  const chapters = CHAPTERS.filter((c) => derived.chapters.get(c.id)?.startedAt != null)
    .sort((a, b) => derived.chapters.get(b.id)!.startedAt! - derived.chapters.get(a.id)!.startedAt!)
    .slice(0, RECENT_CHAPTERS);
  return new Set(chapters.flatMap((c) => c.sections));
}

/** Level-IDs, aus denen eine Runde Aufgaben nimmt: das Kapitel oder, in der Mischrunde, alles schon Gelernte. */
export function levelsOfMode(mode: RoundMode | undefined, derived: Derived): Set<string> {
  if (mode?.kind === 'chapter' || mode?.kind === 'test') return new Set(chapterById.get(mode.chapter)?.sections ?? []);
  if (mode?.kind === 'mistakes') return new Set(LEVELS.map((l) => l.id));
  return learnedLevels(derived);
}

/** Darf diese Aufgabe in der Runde kommen? Mischrunde: nur schon einmal richtig Gelöstes. Fehler-Runde: nur der Fehler-Ordner. */
export function itemAllowed(derived: Derived, mode: RoundMode | undefined, key: string): boolean {
  const st = derived.items.get(key);
  if (!st) return false;
  if (mode?.kind === 'chapter' || mode?.kind === 'test') return true;
  if (mode?.kind === 'mistakes') return st.mistake !== null;
  return st.everCorrect;
}

/** Der Ordner „Falsche Antworten“, älteste zuerst. */
export function mistakeKeys(derived: Derived): string[] {
  return [...derived.items.values()]
    .filter((s) => s.mistake && itemByKey.has(s.key))
    .sort((a, b) => a.mistake!.ts - b.mistake!.ts)
    .map((s) => s.key);
}

/** Fällige Aufgaben (Fakten und Rechenwege) in einem Kapitel oder, ohne Kapitel, in allem schon Gelernten. */
export function dueKeys(derived: Derived, now: number, chapter?: number): string[] {
  const allowed = levelsOfMode(chapter ? { kind: 'chapter', chapter } : undefined, derived);
  return [...derived.items.values()]
    .filter((s) => {
      const def = itemByKey.get(s.key)!;
      return !!def && isDue(s, now) && allowed.has(s.key.slice(0, 3)) && (chapter !== undefined || s.everCorrect);
    })
    .map((s) => s.key);
}

/**
 * Aktueller Abschnitt eines Kapitels: der erste, der noch nicht „Geübt“ ist und offen ist.
 * null, wenn alle Abschnitte geübt sind.
 */
export function currentSection(derived: Derived, chapter: number): string | null {
  const c = chapterById.get(chapter);
  if (!c) return null;
  for (let i = 0; i < c.sections.length; i++) {
    const ls = derived.levels.get(c.sections[i])!;
    if (ls.everPracticed || ls.everMastered) continue;
    const prev = i > 0 ? derived.levels.get(c.sections[i - 1])! : null;
    if (ls.unlocked || !prev || prev.everPracticed || prev.everMastered) return c.sections[i];
    return null;
  }
  return null;
}

/**
 * Kapiteltest: 12 Aufgaben, gleichmäßig über die Abschnitte verteilt, jede Aufgabe nur einmal.
 * Rechenwege auf mittlerer Stufe, keine Tipp-Karten, keine Zeitgrenze.
 */
export function makeTestPlan(chapter: number, rng: Rng): string[] {
  const sections = chapterById.get(chapter)?.sections ?? [];
  const pools = sections.map((s) => [...(levelById.get(s)?.items ?? [])].map((it) => it.key));
  const plan: string[] = [];
  let guard = 0;
  while (plan.length < TEST_TASKS && guard++ < 500) {
    const pool = pools[plan.length % pools.length];
    if (!pool?.length) break;
    const fresh = pool.filter((k) => !plan.includes(k) || itemByKey.get(k)!.type === 'subtype');
    // Rechenwege dürfen mehrfach vorkommen (jedes Mal eine neue Aufgabe), aber nicht direkt hintereinander
    const options = fresh.filter((k) => k !== plan[plan.length - 1]);
    plan.push(rng.pick(options.length ? options : pool));
  }
  return plan;
}

export function newRoundData(derived: Derived, now: number, roundsToday: number, rng: Rng, opts: RoundOptions = {}): RoundData {
  const allowed = levelsOfMode(opts.mode, derived);
  const due =
    opts.mode?.kind === 'mistakes' || opts.mode?.kind === 'test'
      ? []
      : [...derived.items.values()].filter((s) => isDue(s, now) && allowed.has(s.key.slice(0, 3)) && itemAllowed(derived, opts.mode, s.key));
  if (roundsToday >= 1) due.sort((a, b) => a.lastSeen - b.lastSeen);
  else due.sort((a, b) => a.box - b.box || a.due - b.due);
  const boxesBefore: Record<string, number> = {};
  const recentBefore: Record<string, number> = {};
  const tiersBefore: Record<string, number> = {};
  for (const s of derived.items.values()) {
    if (s.tier > 0) tiersBefore[s.key] = s.tier;
    if (s.box > 0) boxesBefore[s.key] = s.box;
    if (s.recent.length) recentBefore[s.key] = s.recent.filter(Boolean).length / s.recent.length;
  }
  const levels = [...derived.levels.values()];
  const testPlan = opts.mode?.kind === 'test' ? makeTestPlan(opts.mode.chapter, rng) : undefined;
  const seenCards = new Set<string>(opts.seenCards ?? []);
  return {
    id: `r${now.toString(36)}${Math.floor(rng.next() * 1e6).toString(36)}`,
    mode: opts.mode ?? { kind: 'mixed' },
    startedAt: now,
    lastActive: now,
    elapsedMs: 0,
    taskIndex: 0,
    dueQueue: due.map((s) => s.key),
    dueAtStart: due.length,
    askedFirst: [],
    requeue: [],
    triesInRound: {},
    chunk: [],
    chunkDone: [],
    newThisRound: [],
    intro: null,
    pendingCard: null,
    pendingCardNewLevel: false,
    seenCards: [...seenCards],
    servedOnce: [],
    practicedBefore: levels.filter((l) => l.everPracticed || l.everMastered).map((l) => l.id),
    cardQueue: [],
    afterCard: null,
    masteredTarget: rng.int(2, 3),
    masteredDone: 0,
    lastNewLevel: null,
    lastSource: null,
    errorTypes: [],
    ending: false,
    appended: 0,
    current: null,
    results: [],
    boxesBefore,
    tiersBefore,
    recentBefore,
    testPlan,
    masteredBefore: levels.filter((l) => l.mastered).map((l) => l.id),
    unlockedBefore: levels.filter((l) => l.unlocked).map((l) => l.id)
  };
}

export class Round {
  constructor(
    public data: RoundData,
    public derived: Derived,
    private rng: Rng
  ) {}

  private get allowed(): Set<string> {
    return levelsOfMode(this.data.mode, this.derived);
  }

  private get mixed(): boolean {
    return !this.data.mode || this.data.mode.kind === 'mixed';
  }

  private get mistakes(): boolean {
    return this.data.mode?.kind === 'mistakes';
  }

  private ok(key: string): boolean {
    return itemAllowed(this.derived, this.data.mode, key);
  }

  private inMode(l: Level): boolean {
    return this.allowed.has(l.id);
  }

  /** Der Kapiteltest hat keine Zeitgrenze, alle anderen Runden 3 Minuten. */
  get timeUp(): boolean {
    return this.data.mode?.kind !== 'test' && this.data.elapsedMs >= ROUND_MS;
  }

  /** Nächster Schritt: Tipp-Karte, Aufgabe oder Ende. */
  next(): Step {
    const d = this.data;
    if (d.pendingCard) return { type: 'card', cardId: d.pendingCard };
    if (d.current) return { type: 'task', current: d.current };
    if (d.mode?.kind === 'test') {
      const key = d.testPlan?.[d.taskIndex];
      return key ? this.serve(key, false, 'test', { tier: 1, noCard: true }) : { type: 'end' };
    }
    if (d.afterCard) {
      const a = d.afterCard;
      d.afterCard = null;
      return this.serve(a.key, a.first, a.source);
    }

    if (this.timeUp) d.ending = true;
    if (d.ending) {
      const open = d.requeue.shift();
      // Harte Grenze: nach 3 Minuten ist Schluss. Offene Fehler warten im Ordner „Falsche Antworten“.
      if (!open || d.appended >= MAX_APPENDED) return { type: 'end' };
      d.appended++;
      return this.serve(open.key, false, 'requeue');
    }

    // 1. Falsche Aufgaben kommen nach 3–5 Aufgaben wieder
    // (in der Mischrunde nie direkt nach einer Aufgabe aus demselben Abschnitt, dann eben eine später)
    const lastLevel = d.results[d.results.length - 1]?.levelId;
    const ri = d.requeue.findIndex((q) => q.at <= d.taskIndex && !(this.mixed && q.key.slice(0, 3) === lastLevel));
    if (ri >= 0) {
      const [q] = d.requeue.splice(ri, 1);
      return this.serve(q.key, false, 'requeue');
    }

    // 2. Einführungsblock eines neuen Levels oder Tricks
    if (d.intro && d.intro.remaining > 0) {
      d.intro.remaining--;
      const items = d.intro.items;
      const key = items[d.intro.remaining % items.length];
      if (d.intro.remaining === 0) d.intro = null;
      return this.serve(key, false, 'intro');
    }

    if (this.mistakes) return this.nextMistake();

    // 3. Gelegentlich eine Aufgabe aus gemeisterten Leveln
    const mastered = LEVELS.filter((l) => this.inMode(l) && this.derived.levels.get(l.id)!.mastered && !(this.mixed && l.id === lastLevel));
    if (mastered.length && d.masteredDone < d.masteredTarget && d.taskIndex >= 3 && this.rng.chance(0.12)) {
      const level = this.rng.pick(mastered);
      const askedFacts = new Set(d.results.filter((r) => itemByKey.get(r.key)?.type === 'fact').map((r) => r.key));
      const introduced = level.items.filter((it) => (this.derived.items.get(it.key)?.box ?? 0) > 0 && !askedFacts.has(it.key) && this.ok(it.key));
      if (introduced.length) {
        const it = this.rng.pick(introduced);
        d.masteredDone++;
        const first = it.type === 'subtype' || (isDue(this.derived.items.get(it.key)!, d.lastActive) && !d.askedFirst.includes(it.key));
        return this.serve(it.key, first, 'mastered');
      }
    }

    const dueLeft = d.dueQueue.filter((k) => !d.askedFirst.includes(k));
    const chunkPending = d.chunk.filter((k) => !d.chunkDone.includes(k));
    const practice = this.practiceKeys();

    if (this.mixed) return this.nextMixed(dueLeft, practice);

    // 4. Neue Fakten verzahnt mit dem Rest
    if (chunkPending.length && d.lastSource !== 'new') {
      return this.serve(this.rng.pick(chunkPending), false, 'new');
    }

    // 5. Fällige Wiederholungen zuerst
    if (dueLeft.length && (!practice.length || this.rng.chance(0.7))) {
      return this.serve(dueLeft[0], true, 'due');
    }

    // 6. Neues Häppchen (nur in der Kapitelrunde)
    if (!this.mixed && !chunkPending.length && d.dueAtStart <= MAX_DUE_FOR_NEW) {
      const started = this.introduceNext();
      if (started) return this.next();
    }

    // 7. Untertypen der aktiven Level üben
    if (practice.length) {
      const key = this.weightedPick(practice);
      return this.serve(key, !d.newThisRound.includes(key), 'practice');
    }
    if (chunkPending.length) return this.serve(this.rng.pick(chunkPending), false, 'new');
    if (dueLeft.length) return this.serve(dueLeft[0], true, 'due');

    // 8. Nichts fällig und nichts Neues: freies Üben mit eingeführten Fakten
    // zuerst die schwächsten, die in dieser Runde noch nicht dran waren; sonst irgendeine eingeführte, noch nicht gestellte
    const asked = new Set(d.results.filter((r) => itemByKey.get(r.key)?.type === 'fact').map((r) => r.key));
    let extra = this.extraKeys((k) => !asked.has(k), 12);
    if (!extra.length) extra = [...this.derived.items.values()].filter((s) => s.box > 0 && this.allowed.has(s.key.slice(0, 3)) && !asked.has(s.key) && this.ok(s.key)).map((s) => s.key);
    if (!extra.length) extra = this.extraKeys();
    if (extra.length) return this.serve(this.rng.pick(extra), false, 'extra');
    return { type: 'end' };
  }

  /**
   * Fehler-Runde: jede Aufgabe aus dem Ordner einmal (falsche kommen wie sonst nach 3–5 Aufgaben wieder).
   * Eine richtige Antwort zählt höchstens einmal pro Runde, deshalb endet die Runde, wenn alle einmal dran waren.
   */
  private nextMistake(): Step {
    const d = this.data;
    const folder = mistakeKeys(this.derived);
    const asked = new Set(d.results.map((r) => r.key));
    const pool = folder.filter((k) => !asked.has(k));
    if (!pool.length) return { type: 'end' };
    return this.serve(pool[0], false, 'mistake');
  }

  /**
   * Mischrunde: etwa 70 % aus den zuletzt gelernten zwei Kapiteln, der Rest aus älteren.
   * Echt gemischt: Es kommt immer der Abschnitt dran, der in dieser Runde am seltensten war, nie derselbe
   * wie eben (wenn es andere gibt), und innerhalb des Abschnitts möglichst ein anderer Aufgabentyp als eben.
   * Im Abschnitt zuerst das Dringendste: Fälliges, dann Schwaches, dann freie Wiederholung.
   */
  private nextMixed(dueLeft: string[], practice: string[]): Step {
    const recent = recentLevels(this.derived);
    // feste Quote statt Zufall: liegt der Anteil der neuen Kapitel unter 70 %, kommen sie dran, sonst die älteren
    const done = this.data.results.length;
    const fromRecent = this.data.results.filter((r) => recent.has(r.levelId)).length;
    const groups = fromRecent < RECENT_SHARE * (done + 1) ? [true, false] : [false, true];
    // Bietet die gewünschte Gruppe nur den Abschnitt von eben, kommt die andere dran.
    const lastLevel = this.data.results[this.data.results.length - 1]?.levelId;
    let fallback: ReturnType<Round['pickMixed']> = null;
    for (const wantRecent of groups) {
      const inGroup = (k: string) => recent.has(k.slice(0, 3)) === wantRecent;
      // Fakten nicht doppelt in einer Runde (Rechenwege erzeugen jedes Mal eine neue Aufgabe)
      const asked = new Set(this.data.results.filter((r) => itemByKey.get(r.key)?.type === 'fact').map((r) => r.key));
      let extra = this.extraKeys((k) => inGroup(k) && !asked.has(k), 40);
      if (!extra.length) extra = this.extraKeys(inGroup, 40);
      const pick = this.pickMixed(dueLeft.filter(inGroup), practice.filter(inGroup), extra);
      if (pick && pick.key.slice(0, 3) !== lastLevel) return this.serve(pick.key, pick.first, pick.source);
      fallback ??= pick;
    }
    // Bleibt nur der Abschnitt von eben: lieber irgendeine schon gelöste Aufgabe aus einem anderen Abschnitt,
    // die am längsten nicht dran war (auch wenn sie schon sitzt).
    if (lastLevel && (!fallback || fallback.key.slice(0, 3) === lastLevel)) {
      const asked = new Set(this.data.results.filter((r) => itemByKey.get(r.key)?.type === 'fact').map((r) => r.key));
      const other: string[] = [];
      for (const l of LEVELS) {
        if (l.id === lastLevel || !this.inMode(l)) continue;
        for (const it of l.items) if ((this.derived.items.get(it.key)?.box ?? 0) > 0 && !asked.has(it.key) && this.ok(it.key)) other.push(it.key);
      }
      if (other.length) {
        other.sort((a, b) => this.derived.items.get(a)!.lastSeen - this.derived.items.get(b)!.lastSeen);
        return this.serve(this.rng.pick(other.slice(0, 6)), false, 'extra');
      }
    }
    if (fallback) return this.serve(fallback.key, fallback.first, fallback.source);
    return { type: 'end' };
  }

  /** Wählt in der Mischrunde Abschnitt und Aufgabe so, dass sich die Themen abwechseln. */
  pickMixed(due: string[], practice: string[], extra: string[]): { key: string; first: boolean; source: CurrentTask['source'] } | null {
    const d = this.data;
    const levelOf = (k: string) => k.slice(0, 3);
    const levels = [...new Set([...due, ...practice, ...extra].map(levelOf))];
    if (!levels.length) return null;
    const served = new Map<string, number>();
    for (const r of d.results) served.set(r.levelId, (served.get(r.levelId) ?? 0) + 1);
    const last = d.results[d.results.length - 1];
    const lastLevel = last?.levelId;
    const lastType = last ? typeOf(last.key) : null;
    const candidates = levels.length > 1 ? levels.filter((l) => l !== lastLevel) : levels;
    const least = Math.min(...candidates.map((l) => served.get(l) ?? 0));
    const level = this.rng.pick(candidates.filter((l) => (served.get(l) ?? 0) === least));
    // anderer Aufgabentyp als eben, wenn möglich
    const vary = (keys: string[]) => {
      const inLevel = keys.filter((k) => levelOf(k) === level);
      const other = inLevel.filter((k) => typeOf(k) !== lastType);
      return other.length ? other : inLevel;
    };
    const dueL = vary(due);
    const pracL = vary(practice);
    const extraL = vary(extra);
    if (dueL.length && (!pracL.length || this.rng.chance(0.7))) return { key: dueL[0], first: true, source: 'due' };
    if (pracL.length) {
      const key = this.weightedPick(pracL);
      return { key, first: !d.newThisRound.includes(key), source: 'practice' };
    }
    if (extraL.length) return { key: this.rng.pick(this.unseen(extraL).slice(0, 6)), first: false, source: 'extra' };
    return null;
  }

  /** Lieber Aufgaben, die in dieser Runde noch nicht dran waren (keine doppelten Fragen). */
  private unseen(keys: string[]): string[] {
    const asked = new Set(this.data.results.map((r) => r.key));
    const fresh = keys.filter((k) => !asked.has(k));
    return fresh.length ? fresh : keys;
  }

  /**
   * Untertypen zum Üben, die schon eingeführt sind.
   * Kapitelrunde: alle nicht gemeisterten Abschnitte des Kapitels. Mischrunde: nur schon geübte Abschnitte.
   */
  practiceKeys(): string[] {
    const keys: string[] = [];
    for (const l of LEVELS) {
      const ls = this.derived.levels.get(l.id)!;
      if (!this.inMode(l) || ls.mastered) continue;
      if (this.mixed && !(this.data.practicedBefore ?? []).includes(l.id)) continue;
      for (const it of l.items) if (it.type === 'subtype' && this.derived.items.get(it.key)!.box > 0 && this.ok(it.key)) keys.push(it.key);
    }
    return keys;
  }

  extraKeys(filter: (key: string) => boolean = () => true, limit = 12): string[] {
    const keys: string[] = [];
    for (const l of LEVELS) {
      const ls = this.derived.levels.get(l.id)!;
      if (!this.inMode(l)) continue;
      for (const it of l.items) {
        const st = this.derived.items.get(it.key)!;
        if (st.box > 0 && st.box <= (ls.mastered ? 3 : 4) && filter(it.key) && this.ok(it.key)) keys.push(it.key);
      }
    }
    if (!keys.length) {
      for (const st of this.derived.items.values()) if (st.box > 0 && this.allowed.has(st.key.slice(0, 3)) && filter(st.key) && this.ok(st.key)) keys.push(st.key);
    }
    // die schwächsten zuerst
    keys.sort((a, b) => this.derived.items.get(a)!.box - this.derived.items.get(b)!.box);
    return keys.slice(0, limit);
  }

  private weightedPick(keys: string[]): string {
    const weights = keys.map((k) => {
      const st = this.derived.items.get(k)!;
      const quote = st.recent.length ? st.recent.filter(Boolean).length / st.recent.length : 0.5;
      return 1 + (1 - quote) * 3 + (st.recent.length < 5 ? 1 : 0);
    });
    let x = this.rng.next() * weights.reduce((a, b) => a + b, 0);
    for (let i = 0; i < keys.length; i++) {
      x -= weights[i];
      if (x <= 0) return keys[i];
    }
    return keys[keys.length - 1];
  }

  /** Führt das nächste Häppchen ein. Gibt false zurück, wenn es nichts Neues gibt. */
  introduceNext(): boolean {
    const d = this.data;
    if (d.newThisRound.length >= MAX_NEW_PER_ROUND || d.mode?.kind !== 'chapter') return false;
    // Neues nur aus dem aktuellen Abschnitt des Kapitels
    const current = currentSection(this.derived, d.mode.chapter);
    if (!current) return false;
    const level = levelById.get(current)!;
    const ls = this.derived.levels.get(level.id)!;
    const fresh = level.items.filter((it) => this.derived.items.get(it.key)!.box === 0 && !d.newThisRound.includes(it.key));
    if (!fresh.length) return false;
    let chunk: typeof fresh;
    if (fresh[0].type === 'fact') {
      chunk = fresh.slice(0, this.rng.int(3, 5));
    } else {
      const minChunk = Math.min(...fresh.map((it) => it.chunk));
      chunk = fresh.filter((it) => it.chunk === minChunk);
    }
    const keys = chunk.map((it) => it.key);
    d.chunk = keys;
    d.chunkDone = [];
    d.newThisRound.push(...keys);
    d.lastNewLevel = level.id;
    const levelStarted = ls.started || level.items.some((it) => d.askedFirst.includes(it.key));
    const cardId = chunk[0].card;
    if (!d.seenCards.includes(cardId)) {
      d.pendingCardNewLevel = !level.cards.some((c) => d.seenCards.includes(c.id));
      d.pendingCard = cardId;
      d.seenCards.push(cardId);
      d.intro = { levelId: level.id, remaining: levelStarted ? TRICK_BLOCK : INTRO_BLOCK, items: keys };
    }
    return true;
  }

  /** Die Tipp-Karte samt geführten Beispielen ist durch. */
  cardDone(): void {
    const d = this.data;
    const nextCard = d.cardQueue?.shift();
    if (nextCard) {
      d.pendingCard = nextCard;
      d.pendingCardNewLevel = false;
      if (!d.seenCards.includes(nextCard)) d.seenCards.push(nextCard);
    } else {
      d.pendingCard = null;
      d.pendingCardNewLevel = false;
    }
  }

  private serve(key: string, first: boolean, source: CurrentTask['source'], opt: { tier?: number; noCard?: boolean } = {}): Step {
    const def = itemByKey.get(key)!;
    // Wichtige Tricks kommen vorab: Hat diese Aufgabe eine noch nie gezeigte Tipp-Karte, erst die Karte.
    if (!opt.noCard && !this.data.seenCards.includes(def.card)) {
      const level = levelById.get(def.key.slice(0, 3))!;
      this.data.pendingCardNewLevel = !level.cards.some((c) => this.data.seenCards.includes(c.id));
      this.data.pendingCard = def.card;
      this.data.seenCards.push(def.card);
      this.data.afterCard = { key, first, source };
      return { type: 'card', cardId: def.card };
    }
    const tier = opt.tier !== undefined && def.tiers ? Math.min(opt.tier, def.tiers - 1) : (this.derived.items.get(key)?.tier ?? 0);
    // Rechenwege: keine wörtlich gleiche Aufgabe zweimal in einer Runde (Fakten wiederholen sich absichtlich)
    const recent = (this.data.recentPrompts ??= []);
    const sig = (t: Task) => t.prompt + (t.table ? JSON.stringify(t.table.rows) : '');
    let task = def.make(this.rng, tier);
    for (let i = 0; def.type === 'subtype' && i < 12 && recent.includes(sig(task)); i++) task = def.make(this.rng, tier);
    recent.push(sig(task));
    if (recent.length > 60) recent.shift();
    if (first && !this.data.askedFirst.includes(key)) this.data.askedFirst.push(key);
    // Neu eingeführte Aufgaben zählen in dieser Runde nicht
    if (this.data.newThisRound.includes(key)) first = false;
    const current: CurrentTask = { task, first, source };
    this.data.current = current;
    return { type: 'task', current };
  }

  /** Wertet eine Antwort aus. `rawMs` ist die gemessene Zeit, `interrupted`, wenn die App dazwischen im Hintergrund war. */
  answer(raw: string, rawMs: number, interrupted: boolean, now: number): { attempt: Attempt; feedback: Feedback } {
    const d = this.data;
    const cur = d.current!;
    const task = cur.task;
    const level = levelById.get(task.levelId)!;
    const ls = this.derived.levels.get(level.id)!;
    const correct = checkAnswer(raw, task.answer, task.kind);
    let ms: number | null = Math.max(0, rawMs - this.derived.baselineMs);
    if (interrupted || rawMs > 60000) ms = null;
    const fast = !correct && ms !== null && ms < fastThreshold(ls, level);
    // Erste Abfrage in dieser Runde (nicht in der Einführung, keine Wiederholung): zählt für „Geübt“
    // Bei Rechenwegen ist jede neu erzeugte Aufgabe eine eigene Abfrage, sonst sammelt ein Abschnitt mit nur
    // einem Aufgabentyp höchstens eine Antwort pro Runde für „Geübt“.
    const servedOnce = (d.servedOnce ??= []);
    const onceKey = itemByKey.get(task.itemKey)?.type === 'subtype' ? `${task.itemKey}|${task.prompt}` : task.itemKey;
    const firstInRound = cur.source !== 'intro' && cur.source !== 'requeue' && !servedOnce.includes(onceKey);
    if (cur.source !== 'intro') servedOnce.push(onceKey);
    const attempt: Attempt = {
      itemKey: task.itemKey,
      levelId: task.levelId,
      ts: now,
      roundId: d.id,
      answer: raw,
      correct,
      ms,
      first: cur.first,
      fast: fast && cur.first,
      kind: 'round',
      prompt: task.prompt,
      solution: task.answerText ?? format(task.answer),
      firstInRound,
      mode: d.mode?.kind ?? 'mixed',
      ...(d.mode?.kind === 'test' ? { testChapter: d.mode.chapter } : {})
    };
    applyAttempt(attempt, this.derived.items, this.derived.levels);

    d.triesInRound[task.itemKey] = (d.triesInRound[task.itemKey] ?? 0) + 1;
    d.results.push({ key: task.itemKey, levelId: task.levelId, correct, ms, first: cur.first });

    let showSteps = false;
    let hint: string | null = null;
    if (correct) {
      if (d.chunk.includes(task.itemKey) && !d.chunkDone.includes(task.itemKey)) d.chunkDone.push(task.itemKey);
    } else {
      const type = typeOf(task.itemKey);
      showSteps = fast || !d.errorTypes.includes(type);
      if (!d.errorTypes.includes(type)) d.errorTypes.push(type);
      if (d.mode?.kind !== 'test' && d.triesInRound[task.itemKey] < 3 && !d.requeue.some((q) => q.key === task.itemKey)) {
        d.requeue.push({ key: task.itemKey, at: d.taskIndex + 1 + this.rng.int(3, 5), tries: d.triesInRound[task.itemKey] });
      }
      const parsed = parseInput(raw);
      if (parsed) {
        const m = task.mistakes?.find((x) => eq(x.value, parsed.value));
        hint = m?.hint ?? detectSlip(raw, task.answer);
      }
    }
    d.lastSource = cur.source;
    d.current = null;
    d.taskIndex++;
    d.lastActive = now;
    return { attempt, feedback: { correct, fast, showSteps, hint } };
  }

  /** Zusammenfassung fürs Rundenende. */
  summary(previousTimes: Record<string, number[]>): RoundSummary {
    const d = this.data;
    const newlySure: string[] = [];
    for (const [key, st] of this.derived.items) {
      const def = itemByKey.get(key)!;
      if (def.type === 'fact') {
        if (st.box >= 4 && (d.boxesBefore[key] ?? 0) < 4) newlySure.push(def.label);
      } else {
        const level = levelById.get(def.key.slice(0, 3))!;
        const q = st.recent.length >= 5 ? st.recent.filter(Boolean).length / st.recent.length : 0;
        if (q >= level.threshold && (d.recentBefore[key] ?? 0) < level.threshold && st.recent.length >= 5) newlySure.push(def.label);
      }
    }
    const harder: string[] = [];
    if (d.tiersBefore) {
      for (const [key, st] of this.derived.items) {
        if (st.tier > (d.tiersBefore[key] ?? 0)) harder.push(itemByKey.get(key)!.label);
      }
    }
    const trends: RoundSummary['trends'] = [];
    const byLevel = new Map<string, number[]>();
    for (const r of d.results) if (r.first && r.correct && r.ms !== null) byLevel.set(r.levelId, [...(byLevel.get(r.levelId) ?? []), r.ms]);
    for (const [levelId, times] of byLevel) {
      const prev = previousTimes[levelId] ?? [];
      if (times.length >= 3 && prev.length >= 3) trends.push({ levelId, before: median(prev)!, now: median(times)! });
    }
    const levels = [...this.derived.levels.values()];
    const done = (id: string) => this.derived.levels.get(id)!.everPracticed || this.derived.levels.get(id)!.everMastered;
    const unlockedNow = LEVELS.filter((l) => {
      const ls = this.derived.levels.get(l.id)!;
      const c = chapterOfLevel.get(l.id)!;
      const i = c.sections.indexOf(l.id);
      return ls.unlocked || i === 0 || done(c.sections[i - 1]);
    }).map((l) => l.id);
    return {
      newlyPracticed: levels.filter((l) => (l.everPracticed || l.everMastered) && !(d.practicedBefore ?? []).includes(l.id)).map((l) => l.id),
      harder,
      count: d.results.length,
      correct: d.results.filter((r) => r.correct).length,
      newlySure,
      trends,
      newlyMastered: levels.filter((l) => l.mastered && !d.masteredBefore.includes(l.id)).map((l) => l.id),
      newlyUnlocked: unlockedNow.filter((id) => !d.unlockedBefore.includes(id))
    };
  }
}

export interface RoundSummary {
  count: number;
  correct: number;
  newlySure: string[];
  trends: { levelId: string; before: number; now: number }[];
  newlyMastered: string[];
  newlyUnlocked: string[];
  /** Abschnitte, die in dieser Runde „Geübt“ wurden */
  newlyPracticed: string[];
  /** Aufgabentypen, die in dieser Runde eine Stufe schwerer geworden sind */
  harder: string[];
}

export function roundsOnDay(attempts: Attempt[], now: number): number {
  const today = dayKey(now);
  return new Set(attempts.filter((a) => a.kind === 'round' && dayKey(a.ts) === today).map((a) => a.roundId)).size;
}

export { cardById };
