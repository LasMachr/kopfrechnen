// Status von Abschnitten und Kapiteln für die Übersicht.
import { CHAPTERS, CORE, chapterById, chapterOfLevel } from './chapters';
import { chapterOpen, dayKey } from './learn/derive';
import type { Chapter } from './chapters';
import { currentSection, dueKeys, learnedLevels, mistakeKeys } from './learn/round';
import type { Attempt, Derived } from './learn/types';
import { levelById } from './tasks';

export type SectionStatus = 'locked' | 'new' | 'started' | 'practiced' | 'sits';

export const STATUS_LABEL: Record<SectionStatus, string> = {
  locked: 'Noch zu',
  new: 'Neu',
  started: 'Angefangen',
  practiced: 'Geübt',
  sits: 'Sitzt'
};

export function sectionStatus(d: Derived, levelId: string, now = Date.now()): SectionStatus {
  const ls = d.levels.get(levelId)!;
  if (ls.mastered) return 'sits';
  if (ls.everPracticed || ls.everMastered) return 'practiced';
  if (!ls.unlocked || !chapterOpen(d, chapterOfLevel.get(levelId)!.id, now)) return 'locked';
  const level = levelById.get(levelId)!;
  const introduced = level.items.some((it) => (d.items.get(it.key)?.box ?? 0) > 0);
  return introduced || ls.started ? 'started' : 'new';
}

/** Ein Abschnitt saß schon einmal und ist wieder schwächer geworden. */
export function needsReview(d: Derived, levelId: string): boolean {
  const ls = d.levels.get(levelId)!;
  return ls.everMastered && !ls.mastered;
}

/** Anteil der Aufgaben, die sitzen: Fakten ab Fach 4, Rechenwege ab Fach 4 oder mit sicherer Quote. */
export function sureShare(d: Derived, levelIds: string[]): number {
  let total = 0;
  let sure = 0;
  for (const id of levelIds) {
    const level = levelById.get(id)!;
    for (const it of level.items) {
      total++;
      const st = d.items.get(it.key);
      if (!st) continue;
      if (st.box >= 4) sure++;
      else if (it.type === 'subtype' && st.recent.length >= 5 && st.recent.filter(Boolean).length / st.recent.length >= level.threshold) sure++;
    }
  }
  return total ? sure / total : 0;
}

export function chapterDone(d: Derived, c: Chapter): boolean {
  return c.sections.every((s) => {
    const ls = d.levels.get(s)!;
    return ls.everPracticed || ls.everMastered;
  });
}

export function chapterStarted(d: Derived, c: Chapter): boolean {
  return c.sections.some((s) => sectionStatus(d, s) !== 'new' && sectionStatus(d, s) !== 'locked');
}

/** Das als Nächstes empfohlene Kapitel: das erste offene in der Reihenfolge, das noch nicht ganz geübt ist. */
export function nextChapter(d: Derived, now = Date.now()): Chapter | null {
  return CORE.find((c) => chapterOpen(d, c.id, now) && !chapterDone(d, c) && currentSection(d, c.id) !== null) ?? null;
}

/** Warum ein Kapitel noch zu ist: wartet auf das vorige oder auf ein Datum. null = offen. */
export function chapterLock(d: Derived, c: Chapter, now = Date.now()): { previous: Chapter; at: number | null } | null {
  if (chapterOpen(d, c.id, now)) return null;
  const st = d.chapters.get(c.id)!;
  if (c.optional) return { previous: chapterById.get(c.opensAfter!)!, at: null };
  return { previous: CORE[CORE.indexOf(c) - 1], at: st.readyAt };
}

/** Das nächste Kapitel, das nur noch auf sein Datum wartet. */
export function upcomingChapter(d: Derived, now = Date.now()): { chapter: Chapter; at: number } | null {
  for (const c of CORE) {
    const lock = chapterLock(d, c, now);
    if (lock) return lock.at !== null ? { chapter: c, at: lock.at } : null;
  }
  return null;
}

/**
 * Kapiteltest möglich? Für Pflicht-Kapitel, die noch nicht geübt sind und offen sind oder als nächstes
 * öffnen würden. Höchstens ein Versuch pro Kapitel und Tag.
 */
export function canTest(d: Derived, c: Chapter, attempts: Attempt[], now = Date.now()): boolean {
  if (c.optional || chapterDone(d, c)) return false;
  const firstLocked = CORE.find((x) => !chapterOpen(d, x.id, now));
  if (!chapterOpen(d, c.id, now)) {
    if (firstLocked?.id !== c.id) return false;
    // Überspringen per Test: höchstens ein Kapitel pro Tag, damit nicht der ganze Plan an einem Tag aufgeht
    const today = dayKey(now);
    if ([...d.chapters.values()].some((s) => s.testPassedAt !== null && dayKey(s.testPassedAt) === today)) return false;
  }
  return !testedToday(attempts, c.id, now);
}

/** Heute schon ein Kapiteltest für dieses Kapitel? Zählt der Tag, an dem der Test begonnen hat. */
export function testedToday(attempts: Attempt[], chapter: number, now = Date.now()): boolean {
  const today = dayKey(now);
  const start = new Map<string, number>();
  for (const a of attempts) {
    if (a.mode !== 'test' || a.testChapter !== chapter) continue;
    start.set(a.roundId, Math.min(start.get(a.roundId) ?? a.ts, a.ts));
  }
  return [...start.values()].some((ts) => dayKey(ts) === today);
}

/** Datum als „Montag, 7. Dezember“. */
export function dayText(ts: number): string {
  return new Date(ts).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
}

/** Ab so vielen fälligen Aufgaben lohnt sich eine Mischrunde. */
export const REVIEW_MIN_DUE = 5;
/** Ab so vielen Einträgen im Fehler-Ordner wird eine Fehler-Runde vorgeschlagen. */
export const MISTAKES_MIN = 5;
/** Tagesziel: drei Runden, etwa 10 Minuten. */
export const DAILY_ROUNDS = 3;

/** Lernen = Kapitelrunde (neu oder vertiefen), Wiederholen = Mischrunde oder Fehler-Runde. */
export type NextKind = 'chapter' | 'deepen' | 'mixed' | 'mistakes';
export type Slot = 'learn' | 'review';

export interface Recommendation {
  kind: NextKind;
  /** Kapitel für „chapter“ (Neues) oder „deepen“ (Vertiefen) */
  chapter: Chapter | null;
  dueTotal: number;
  /** fällig außerhalb dieses Kapitels */
  dueElsewhere: number;
  mistakes: number;
  /** true, wenn die Mischrunde dran ist */
  mixed: boolean;
  /** Tagesplan: erledigte und geplante Runden */
  plan: { slot: Slot; done: boolean }[];
}

/** Runden von heute in ihrer Reihenfolge, als Modus. */
export function todayRounds(attempts: Attempt[], now: number): string[] {
  const today = dayKey(now);
  const seen = new Map<string, { ts: number; mode: string }>();
  for (const a of attempts) {
    if (a.kind !== 'round' || dayKey(a.ts) !== today || seen.has(a.roundId)) continue;
    seen.set(a.roundId, { ts: a.ts, mode: a.mode ?? 'mixed' });
  }
  return [...seen.values()].sort((x, y) => x.ts - y.ts).map((x) => x.mode);
}

const slotOf = (mode: string): Slot => (mode === 'chapter' || mode === 'test' ? 'learn' : 'review');

/** Was vor heute war: die Runden des letzten Übungstags (als Modus) und die letzte Wiederholungsrunde überhaupt. */
export type History = { lastDay: string[]; lastReview?: string };

export function historyBefore(attempts: Attempt[], now: number): History {
  const today = dayKey(now);
  const seen = new Map<string, { ts: number; mode: string }>();
  for (const a of attempts) {
    if (a.kind !== 'round' || dayKey(a.ts) >= today || seen.has(a.roundId)) continue;
    seen.set(a.roundId, { ts: a.ts, mode: a.mode ?? 'mixed' });
  }
  const rounds = [...seen.values()].sort((x, y) => x.ts - y.ts);
  if (!rounds.length) return { lastDay: [] };
  const day = dayKey(rounds[rounds.length - 1].ts);
  const lastReview = rounds.filter((r) => slotOf(r.mode) === 'review').pop()?.mode;
  return { lastDay: rounds.filter((r) => dayKey(r.ts) === day).map((r) => r.mode), lastReview };
}

/** Kapitel zum Vertiefen: das zuletzt angefangene offene Kapitel, das noch nicht ganz sitzt. */
export function deepenChapter(d: Derived, now: number): Chapter | null {
  return (
    CHAPTERS.filter((c) => d.chapters.get(c.id)?.startedAt != null && chapterOpen(d, c.id, now) && !c.sections.every((s) => d.levels.get(s)!.mastered))
      .sort((a, b) => d.chapters.get(b.id)!.startedAt! - d.chapters.get(a.id)!.startedAt!)[0] ?? null
  );
}

/** Lernen und Wiederholen wechseln sich ab. Geht eins nicht, kommt das andere. */
function nextSlot(learned: number, reviewed: number, canLearn: boolean, canReview: boolean): Slot | null {
  if (canLearn && (learned <= reviewed || !canReview)) return 'learn';
  if (canReview) return 'review';
  return null;
}

/**
 * Was „Weiter“ als Nächstes vorschlägt. Der Tag folgt einem festen Wechsel:
 * erst Neues im Kapitel (frischer Kopf), dann Wiederholen, dann wieder Kapitel und so weiter.
 * Wiederholen ist die Mischrunde, jede zweite Wiederholung die Fehler-Runde, wenn der Ordner voll ist.
 * Wartet das nächste Kapitel noch, wird im zuletzt angefangenen Kapitel vertieft.
 * Gab es am letzten Übungstag kein Wiederholen, beginnt der Tag mit Wiederholen.
 */
export function recommend(d: Derived, now: number, lastChapter: number | null, today: string[] = [], before: History = { lastDay: [] }): Recommendation {
  const last = lastChapter ? chapterById.get(lastChapter) : undefined;
  const fresh = last && !last.optional && chapterOpen(d, last.id, now) && !chapterDone(d, last) ? last : nextChapter(d, now);
  const deepen = fresh ? null : deepenChapter(d, now);
  const all = dueKeys(d, now);
  const mistakes = mistakeKeys(d).length;
  const anyLearned = learnedLevels(d).size > 0;
  const canLearn = !!(fresh || deepen);
  const canReview = anyLearned && (all.length >= REVIEW_MIN_DUE || mistakes >= MISTAKES_MIN);

  let learned = today.filter((m) => slotOf(m) === 'learn').length;
  // Wer nur eine Runde am Tag macht, käme sonst nie zum Wiederholen: Gab es am letzten Übungstag
  // kein Wiederholen, beginnt der Tag mit Wiederholen.
  if (!today.length && canReview && before.lastDay.length && before.lastDay.every((m) => slotOf(m) === 'learn')) learned++;
  let reviewed = today.length - learned;
  // Mischrunde und Fehler-Runde wechseln sich auch über Tage hinweg ab
  const lastReview = today.filter((m) => slotOf(m) === 'review').pop() ?? before.lastReview;

  const slot = nextSlot(learned, reviewed, canLearn, canReview);
  let kind: NextKind;
  if (slot === 'learn') kind = fresh ? 'chapter' : 'deepen';
  else if (slot === 'review') {
    const wantMistakes = mistakes >= MISTAKES_MIN && lastReview !== 'mistakes' && (all.length < REVIEW_MIN_DUE || lastReview === 'mixed');
    kind = wantMistakes ? 'mistakes' : 'mixed';
  } else kind = anyLearned ? 'mixed' : 'chapter';

  const chapter = kind === 'chapter' ? (fresh ?? nextChapter(d, now)) : kind === 'deepen' ? deepen : (fresh ?? deepen);
  const inChapter = new Set(chapter?.sections ?? []);
  const dueElsewhere = all.filter((k) => !inChapter.has(k.slice(0, 3))).length;

  // Tagesplan: was heute schon war, dann die nächsten Runden nach derselben Regel
  const plan: Recommendation['plan'] = today.map((m) => ({ slot: slotOf(m), done: true }));
  while (plan.length < DAILY_ROUNDS) {
    const s = nextSlot(learned, reviewed, canLearn, canReview) ?? 'review';
    plan.push({ slot: s, done: false });
    if (s === 'learn') learned++;
    else reviewed++;
  }
  return { kind, chapter, dueTotal: all.length, dueElsewhere, mistakes, mixed: kind === 'mixed', plan };
}

/** Kapitel, auf die `c` aufbaut und von denen noch kein Abschnitt geübt ist. */
export function missingPrereqs(d: Derived, c: Chapter): Chapter[] {
  return c.buildsOn
    .map((id) => chapterById.get(id)!)
    .filter((p) => !p.sections.some((s) => d.levels.get(s)!.everPracticed || d.levels.get(s)!.everMastered));
}
