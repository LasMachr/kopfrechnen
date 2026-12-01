import { CHAPTERS, chapterById, previousSection } from '../chapters';
import { LEVELS, itemByKey, levelById, levelOfItem } from '../tasks';
import type { Level } from '../tasks';
import type { Attempt, ChapterState, Derived, ItemState, LevelState, Placement } from './types';

export const DAY = 24 * 60 * 60 * 1000;
export const WINDOW = 40;
export const RECENT = 10;
/** Spielraum für die Zielzeit beim Meistern */
export const SPEED_SLACK = 1.5;

/** Lokaler Kalendertag, z. B. "2026-11-26". */
export function dayKey(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function startOfDay(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** Beginn des Tages, der `days` Tage nach `ts` liegt (sommerzeitfest). */
export function addDays(ts: number, days: number): number {
  const d = new Date(startOfDay(ts));
  d.setDate(d.getDate() + days);
  return d.getTime();
}

/** Abstand bis zur nächsten Abfrage pro Fach (in Tagen). */
export function intervalDays(box: number, timesIn5: number): number {
  switch (box) {
    case 1:
      return 1;
    case 2:
      return 1;
    case 3:
      return 3;
    case 4:
      return 7;
    default:
      return timesIn5 <= 1 ? 21 : 60;
  }
}

export function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export function newItemState(key: string): ItemState {
  return { key, box: 0, due: 0, extraDue: [], lastPromoteDay: null, timesIn5: 0, lastSeen: 0, recent: [], tier: 0, tierLog: [], everCorrect: false, mistake: null };
}

function newLevelState(id: string): LevelState {
  return {
    id,
    unlocked: false,
    mastered: false,
    everMastered: false,
    started: false,
    window: [],
    times: [],
    firstTs: null,
    days: [],
    practiced: false,
    everPracticed: false,
    pwindow: [],
    studied: false,
    studiedSince: null
  };
}

/** Grenze für „langsam“: das 1,5-Fache des eigenen Medians in diesem Level. */
export function isSlow(ls: LevelState, ms: number | null): boolean {
  if (ms === null || ls.times.length < 5) return false;
  const m = median(ls.times)!;
  return ms > 1.5 * m;
}

/** Grenze für „schnell falsch“. */
export function fastThreshold(ls: LevelState, level: Level): number {
  const m = ls.times.length >= 5 ? median(ls.times)! : level.targetMs;
  return Math.max(700, 0.5 * m);
}

/** Unter 85 % in den Wiederholungen fällt ein Abschnitt von „Sitzt“ auf „Geübt“ zurück. */
export function fallbackThreshold(_level: Level): number {
  return 0.85;
}

/** Prüft die Meister-Regeln für ein Level. */
export function checkMastery(level: Level, ls: LevelState, items: Map<string, ItemState>, now: number): boolean {
  if (ls.window.length < WINDOW) return false;
  const acc = ls.window.filter((w) => w.correct).length / ls.window.length;
  if (acc < level.threshold) return false;
  // Untertypen mit Schwierigkeitsstufen sitzen erst auf der schwersten Stufe.
  if (level.items.some((it) => it.tiers && (items.get(it.key)?.tier ?? 0) < it.tiers - 1)) return false;
  if (level.items[0]?.type === 'fact') {
    // Alle Fakten müssen eingeführt sein, sonst würden die schwersten (zuletzt eingeführten) nie geübt.
    if (level.items.some((it) => (items.get(it.key)?.box ?? 0) === 0)) return false;
    const strong = level.items.filter((it) => (items.get(it.key)?.box ?? 0) >= 4).length;
    if (strong / level.items.length < 0.8) return false;
  } else {
    for (const it of level.items) {
      const st = items.get(it.key);
      if (!st || st.recent.length < 5) return false;
      if (st.recent.filter(Boolean).length / st.recent.length < level.threshold) return false;
    }
  }
  const times = ls.window.filter((w) => w.correct && w.ms !== null).map((w) => w.ms!);
  const m = median(times);
  // Gründlichkeit vor Tempo: Die Zielzeit bremst nur, wenn man deutlich darüber liegt.
  if (m === null || m >= SPEED_SLACK * level.targetMs) return false;
  if (ls.firstTs === null || now - ls.firstTs < 7 * DAY - 60 * 60 * 1000) return false;
  if (ls.days.length < 3) return false;
  return true;
}

export const PRACTICE_WINDOW = 20;
export const PRACTICE_THRESHOLD = 0.85;

/** „Geübt“: alle Aufgaben eingeführt und mindestens 85 % der letzten 20 ersten Versuche richtig. Keine Zeitgrenze. */
export function checkPracticed(level: Level, ls: LevelState, items: Map<string, ItemState>): boolean {
  if (ls.mastered) return true;
  if (level.items.some((it) => (items.get(it.key)?.box ?? 0) === 0)) return false;
  if (ls.pwindow.length < PRACTICE_WINDOW) return false;
  return ls.pwindow.filter(Boolean).length / ls.pwindow.length >= PRACTICE_THRESHOLD;
}

export function windowAccuracy(ls: LevelState): number | null {
  if (!ls.window.length) return null;
  return ls.window.filter((w) => w.correct).length / ls.window.length;
}

/**
 * Leitet den gesamten Lernstand aus den gespeicherten Antworten ab.
 * Jede Antwort ist roh gespeichert, deshalb lässt sich die Logik später ändern.
 */
export function derive(attempts: Attempt[], placements: Placement[]): Derived {
  const items = new Map<string, ItemState>();
  const levels = new Map<string, LevelState>();
  for (const l of LEVELS) {
    levels.set(l.id, newLevelState(l.id));
    for (const it of l.items) items.set(it.key, newItemState(it.key));
  }
  const placementUnlocked = new Set<string>();
  let baselineMs = 0;

  const passes = testPasses(attempts);
  const testPassed = new Map<number, number>();
  type Ev = { ts: number; p?: Placement; a?: Attempt };
  const events: Ev[] = [...placements.map((p) => ({ ts: p.ts, p })), ...attempts.filter((a) => a.kind === 'round').map((a) => ({ ts: a.ts, a }))];
  // gleiche Zeit: Einstufung zuerst, dann in Speicher-Reihenfolge (eindeutig, unabhängig von der Ladereihenfolge)
  events.sort((x, y) => x.ts - y.ts || (x.p ? 0 : 1) - (y.p ? 0 : 1) || (x.a?.id ?? 0) - (y.a?.id ?? 0));

  for (const ev of events) {
    if (ev.p) {
      const p = ev.p;
      baselineMs = p.baselineMs;
      p.unlocked.forEach((id) => placementUnlocked.add(id));
      for (const [key, box] of Object.entries(p.seeds)) {
        const st = items.get(key);
        if (!st || st.box >= box) continue;
        st.box = box;
        st.due = box >= 3 ? addDays(p.ts, intervalDays(box, 0)) : p.ts;
        st.lastSeen = p.ts;
        // Im Einstufungstest richtig (oder als sicher eingestuft): zählt als schon einmal richtig gelöst
        st.everCorrect = true;
        const ls = levels.get(levelOfKey(key));
        if (ls) ls.started = true;
      }
      continue;
    }
    applyAttempt(ev.a!, items, levels);
    const passed = passes.get(ev.a!);
    if (passed !== undefined && !testPassed.has(passed)) {
      // Kapiteltest bestanden: alle Abschnitte gelten als geübt und als gelernt (kommen in die Mischrunde)
      testPassed.set(passed, ev.ts);
      for (const sid of chapterById.get(passed)?.sections ?? []) {
        const ls = levels.get(sid);
        if (!ls) continue;
        ls.started = true;
        ls.studied = true;
        if (ls.studiedSince === null) ls.studiedSince = ev.ts;
        ls.practiced = true;
        ls.everPracticed = true;
        // Alle Aufgaben des Kapitels laufen ab morgen als Wiederholung mit (wie nach der Einstufung),
        // damit Lücken, die der Test nicht gefunden hat, in der Mischrunde auffallen.
        for (const it of levelById.get(sid)?.items ?? []) {
          const st = items.get(it.key);
          if (!st || st.box >= 2) continue;
          st.box = 2;
          st.due = addDays(ev.ts, 1);
          st.lastSeen = ev.ts;
          st.everCorrect = true;
        }
      }
    }
  }

  // Freischalten: Abschnitte eines Kapitels der Reihe nach, der nächste öffnet, sobald der vorige „Geübt“ ist.
  // Ob das Kapitel selbst offen ist, regelt chapterOpen().
  for (const l of LEVELS) {
    const ls = levels.get(l.id)!;
    const prev = previousSection(l.id);
    const prevDone = prev === null || levels.get(prev)!.everPracticed || levels.get(prev)!.everMastered;
    ls.unlocked = placementUnlocked.has(l.id) || ls.studied || prevDone;
  }
  return { items, levels, chapters: chapterStates(levels, testPassed), baselineMs, placementDone: placements.length > 0 };
}

/** Kapiteltest: so viele Aufgaben, so viele davon richtig zum Bestehen. */
export const TEST_TASKS = 12;
export const TEST_PASS = 11;

/** Bestandene Kapiteltests: Antwort, mit der der Test bestanden ist → Kapitel. */
function testPasses(attempts: Attempt[]): Map<Attempt, number> {
  const rounds = new Map<string, Attempt[]>();
  for (const a of attempts) {
    if (a.kind !== 'round' || a.mode !== 'test' || a.testChapter === undefined) continue;
    const list = rounds.get(a.roundId) ?? [];
    // Nach einem Absturz kann dieselbe Aufgabe doppelt gespeichert sein: zählt einmal
    if (list.some((b) => b.itemKey === a.itemKey && b.prompt === a.prompt)) continue;
    list.push(a);
    rounds.set(a.roundId, list);
  }
  const out = new Map<Attempt, number>();
  for (const list of rounds.values()) {
    if (list.length < TEST_TASKS || list.filter((a) => a.correct).length < TEST_PASS) continue;
    const last = list.reduce((x, y) => (y.ts > x.ts || (y.ts === x.ts && (y.id ?? 0) > (x.id ?? 0)) ? y : x));
    out.set(last, last.testChapter!);
  }
  return out;
}

/** So oft muss eine falsche Aufgabe richtig sein, bis sie den Fehler-Ordner verlässt. */
export const MISTAKE_FIXES = 2;

/** Mindestdauer, die ein Kapitel geübt wird, bevor das nächste öffnet. */
export const CHAPTER_DAYS = 4;

/**
 * Pflicht-Kapitel der Reihe nach: Eins öffnet, wenn das vorige ganz „Geübt“ ist (gute Kenntnisse, nicht perfekt)
 * und vor mindestens 4 Tagen angefangen wurde. Vertiefungen öffnen, sobald ihr Pflicht-Kapitel „Geübt“ ist.
 * Ein schon angefangenes Kapitel bleibt immer offen.
 */
function chapterStates(levels: Map<string, LevelState>, testPassed: Map<number, number>): Map<number, ChapterState> {
  const out = new Map<number, ChapterState>();
  const info = new Map<number, { done: boolean; startedAt: number | null; tested: boolean }>();
  for (const c of CHAPTERS) {
    const ls = c.sections.map((s) => levels.get(s)!);
    const starts = ls.map((l) => l.studiedSince).filter((t): t is number => t !== null);
    info.set(c.id, { done: ls.every((l) => l.everPracticed || l.everMastered), startedAt: starts.length ? Math.min(...starts) : null, tested: testPassed.has(c.id) });
  }
  let prev: { done: boolean; startedAt: number | null; tested: boolean } | null = null;
  for (const c of CHAPTERS) {
    const me = info.get(c.id)!;
    const studied = c.sections.some((s) => levels.get(s)!.studied);
    let readyAt: number | null;
    if (c.optional) {
      readyAt = c.opensAfter === undefined || info.get(c.opensAfter)?.done ? 0 : null;
    } else {
      if (!prev) readyAt = 0;
      else if (!prev.done) readyAt = null;
      // Kapiteltest bestanden: keine Wartezeit, das nächste Kapitel öffnet sofort
      else readyAt = prev.startedAt === null || prev.tested ? 0 : addDays(prev.startedAt, CHAPTER_DAYS);
      prev = me;
    }
    out.set(c.id, { studied, startedAt: me.startedAt, readyAt, testPassedAt: testPassed.get(c.id) ?? null });
  }
  return out;
}

/** Ist das Kapitel offen? */
export function chapterOpen(d: Derived, chapterId: number, now: number): boolean {
  const c = d.chapters.get(chapterId);
  if (!c) return false;
  return c.studied || (c.readyAt !== null && now >= c.readyAt);
}

export function levelOfKey(key: string): string {
  // "1.1:7x8" → "1.1", "1.7.nahe-rund" → "1.7"
  const m = /^(\d\.[0-9A-Z])/.exec(key);
  return m ? m[1] : '';
}

export function applyAttempt(a: Attempt, items: Map<string, ItemState>, levels: Map<string, LevelState>): void {
  const st = items.get(a.itemKey);
  // Abschnitt aus der Aufgabe bestimmen, nicht aus dem gespeicherten Feld (falls eine Aufgabe je umzieht)
  const levelId = levelOfItem.get(a.itemKey)?.id ?? a.levelId;
  const level = levelById.get(levelId);
  const ls = levels.get(levelId);
  if (!st || !level || !ls) return;
  const today = dayKey(a.ts);
  const def = itemByKey.get(a.itemKey)!;
  ls.started = true;
  // Gelernt wird nur in der Kapitelrunde. Runden aus der ersten Version (ohne Modus) haben Neues
  // quer durch alle Themen eingeführt und zählen deshalb nicht.
  if (a.mode === 'chapter') {
    ls.studied = true;
    if (ls.studiedSince === null) ls.studiedSince = a.ts;
  }
  // Kapiteltest: zählt nur als Ganzes (bestanden oder nicht). Einzelne Antworten führen nichts ein,
  // ändern keine Fächer, Stufen oder „Geübt“. Nur bei schon gelernten Abschnitten wirken sie auf den Fehler-Ordner.
  if (a.mode === 'test') {
    if (!ls.studied || st.box === 0) return;
    st.lastSeen = a.ts;
    if (a.correct) {
      st.everCorrect = true;
      if (st.mistake && st.mistake.lastRound !== a.roundId) {
        st.mistake.lastRound = a.roundId;
        if (++st.mistake.fixes >= MISTAKE_FIXES) st.mistake = null;
      }
    } else {
      st.mistake = { ts: a.ts, prompt: a.prompt ?? def.label, answer: a.answer, solution: a.solution ?? '', fixes: 0, lastRound: a.roundId };
    }
    return;
  }
  st.lastSeen = a.ts;

  if (st.box === 0) {
    // brandneu: eingeführt, zählt noch nicht
    st.box = 1;
    st.due = addDays(a.ts, 1);
  }

  // „Geübt“ (heute sicher): erste Versuche in der Runde, ohne Wiederholungen und ohne die Einführung
  if (a.firstInRound ?? a.first) {
    ls.pwindow.push(a.correct);
    if (ls.pwindow.length > PRACTICE_WINDOW) ls.pwindow.shift();
  }
  ls.practiced = checkPracticed(level, ls, items);
  if (ls.practiced) ls.everPracticed = true;

  if (def.tiers && (a.first || a.firstInRound)) updateTier(st, def.tiers, a.correct);

  // Mischrunde und Fehler-Ordner. Runden der ersten Version (ohne Modus) zählen nicht.
  if (a.mode) {
    if (a.correct) {
      st.everCorrect = true;
      // Mit Abstand: Eine Aufgabe verlässt den Ordner erst nach richtigen Antworten in 2 späteren Runden.
      if (st.mistake && st.mistake.lastRound !== a.roundId) {
        st.mistake.lastRound = a.roundId;
        if (++st.mistake.fixes >= MISTAKE_FIXES) st.mistake = null;
      }
    } else {
      st.mistake = { ts: a.ts, prompt: a.prompt ?? def.label, answer: a.answer, solution: a.solution ?? '', fixes: 0, lastRound: a.roundId };
    }
  }

  if (!a.first) return;

  // Level-Fenster und Zeiten
  const slow = isSlow(ls, a.ms);
  ls.window.push({ correct: a.correct, ms: a.ms, ts: a.ts });
  if (ls.window.length > WINDOW) ls.window.shift();
  if (a.correct && a.ms !== null) {
    ls.times.push(a.ms);
    if (ls.times.length > 30) ls.times.shift();
  }
  if (ls.firstTs === null) ls.firstTs = a.ts;
  if (!ls.days.includes(today)) ls.days.push(today);

  // Rechenwege (Untertypen) bekommen dieselben Fächer und Abstände wie Fakten, damit sie wiederholt werden.
  // Zusätzlich zählt für sie die Quote der letzten 10 ersten Abfragen.
  if (def.type === 'subtype') {
    st.recent.push(a.correct);
    if (st.recent.length > RECENT) st.recent.shift();
  }
  {
    st.extraDue = st.extraDue.filter((d) => d > a.ts);
    if (a.correct) {
      const canPromote = st.lastPromoteDay !== today;
      if (st.box <= 3) {
        if (canPromote) {
          st.box += 1;
          st.lastPromoteDay = today;
        }
      } else if (slow) {
        st.box -= 1;
      } else if (st.box === 4) {
        if (canPromote) {
          st.box = 5;
          st.lastPromoteDay = today;
        }
      }
      if (st.box === 5) st.timesIn5 += 1;
      st.due = addDays(a.ts, intervalDays(st.box, st.timesIn5));
    } else {
      st.box = 1;
      st.timesIn5 = 0;
      st.due = addDays(a.ts, 1);
      if (a.fast) st.extraDue = [addDays(a.ts, 1), addDays(a.ts, 3)];
    }
  }

  // Meistern und Zurückfallen
  if (ls.mastered) {
    const acc = windowAccuracy(ls)!;
    if (ls.window.length >= 20 && acc < fallbackThreshold(level)) ls.mastered = false;
  } else if (checkMastery(level, ls, items, a.ts)) {
    ls.mastered = true;
    ls.everMastered = true;
    ls.practiced = true;
    ls.everPracticed = true;
  }
}

/** Aufstieg: 9 von 10 auf der Stufe richtig. Abstieg: höchstens 2 der letzten 5 richtig. */
export const TIER_UP = { of: 10, need: 9 };
export const TIER_DOWN = { of: 5, max: 2 };

/** Schwierigkeit pro Aufgabentyp: leicht anfangen, schwerer werden, sobald es sicher sitzt. */
export function updateTier(st: ItemState, tiers: number, correct: boolean): void {
  st.tierLog.push(correct);
  if (st.tierLog.length > TIER_UP.of) st.tierLog.shift();
  const right = st.tierLog.filter(Boolean).length;
  if (st.tier < tiers - 1 && st.tierLog.length >= TIER_UP.of && right >= TIER_UP.need) {
    st.tier++;
    st.tierLog = [];
  } else if (st.tier > 0 && st.tierLog.length >= TIER_DOWN.of && st.tierLog.slice(-TIER_DOWN.of).filter(Boolean).length <= TIER_DOWN.max) {
    st.tier--;
    st.tierLog = [];
  }
}

/** Ist ein Fakt jetzt fällig? */
export function isDue(st: ItemState, now: number): boolean {
  if (st.box === 0) return false;
  return st.due <= now || st.extraDue.some((d) => d <= now);
}
