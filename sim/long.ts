// Lange Simulation: virtuelle Lernende über mehrere Monate, mit der echten Lernlogik und denselben
// Entscheidungen wie die App (Weiter-Knopf, harte 3-Minuten-Grenze, Kapiteltest, Fehler-Runde).
// Prüft bei jeder Runde Regeln und Invarianten und misst den Lernerfolg.
//
//   TZ=Europe/Berlin npx tsx sim/long.ts 120 2            # 120 Tage, 2 Seeds je Kombination
//   TZ=Europe/Berlin npx tsx sim/long.ts 120 2 stark      # nur Kombinationen mit "stark"

import { Learner, PROFILES, rightText, wrongText, type Profile } from './simulate';
import { DAY, dayKey, derive, TEST_TASKS } from '../src/lib/learn/derive';
import { mistakeKeys, newRoundData, Round, ROUND_MS, roundsOnDay, type RoundMode } from '../src/lib/learn/round';
import { canTest, chapterDone, recommend, roundsBeforeToday, todayRounds } from '../src/lib/progress';
import { chapterOpen } from '../src/lib/learn/derive';
import { PlacementRun } from '../src/lib/learn/placement';
import type { Attempt, Placement } from '../src/lib/learn/types';
import { createRng, type Rng } from '../src/lib/math/rng';
import { CHAPTERS, CORE, chapterById } from '../src/lib/chapters';
import { itemByKey, levelById } from '../src/lib/tasks';

interface Habit {
  name: string;
  rounds: (day: number, rng: Rng) => number;
  /** Startzeit in Minuten nach Mitternacht */
  start: (day: number, rng: Rng) => number;
}

const START = new Date(2026, 10, 30, 0, 0, 0).getTime(); // Montag

const HABITS: Habit[] = [
  { name: 'taeglich-1', rounds: () => 1, start: (_d, r) => 19 * 60 + r.int(0, 90) },
  { name: 'taeglich-3', rounds: () => 3, start: (_d, r) => 18 * 60 + r.int(0, 90) },
  { name: 'unregelmaessig', rounds: (_d, r) => (r.chance(0.55) ? r.int(1, 3) : 0), start: (_d, r) => 7 * 60 + r.int(0, 14 * 60) },
  { name: 'pause-14-tage', rounds: (d) => (d >= 30 && d < 44 ? 0 : 2), start: (_d, r) => 19 * 60 + r.int(0, 60) },
  // spät abends, die Runden laufen über Mitternacht
  { name: 'nachts', rounds: () => 2, start: () => 23 * 60 + 54 },
  { name: 'wochenende', rounds: (d) => ([5, 6].includes(d % 7) ? 4 : 0), start: (_d, r) => 10 * 60 + r.int(0, 300) }
];

type Policy = 'weiter' | 'weiter+test';

interface Stats {
  key: string;
  errors: string[];
  openDay: Record<number, number>;
  doneDay: Record<number, number>;
  testTried: number;
  testPassed: number;
  rounds: Record<string, number>;
  tasks: number;
  correct: number;
  overtime: number;
  dupSubtype: number;
  dupFact: number;
  mixedTransitions: number;
  mixedSame: number;
  folderMax: number;
  folderSum: number;
  folderDays: number;
  retentionEnd: number;
  retention14: number;
  sure14: number;
  items: number;
  topTier: number;
  tierItems: number;
  daysPractised: number;
}

function knownShare(learner: Learner, keys: string[], at: number, min = 0): number {
  if (!keys.length) return NaN;
  let s = 0;
  for (const k of keys) {
    const lvl = k.slice(0, 3);
    const v = learner.knowledge(k, lvl, at);
    s += min ? (v >= min ? 1 : 0) : v;
  }
  return s / keys.length;
}

export function runLong(profile: Profile, habit: Habit, policy: Policy, days: number, seed: number): Stats {
  const rng = createRng(seed);
  const appRng = createRng(seed * 7919 + 13);
  const learner = new Learner(profile, createRng(seed * 31 + 7));
  const attempts: Attempt[] = [];
  const placements: Placement[] = [];
  let nextId = 1;
  const st: Stats = {
    key: `${profile.name}/${habit.name}/${policy}`,
    errors: [],
    openDay: {},
    doneDay: {},
    testTried: 0,
    testPassed: 0,
    rounds: {},
    tasks: 0,
    correct: 0,
    overtime: 0,
    dupSubtype: 0,
    dupFact: 0,
    mixedTransitions: 0,
    mixedSame: 0,
    folderMax: 0,
    folderSum: 0,
    folderDays: 0,
    retentionEnd: 0,
    retention14: 0,
    sure14: 0,
    items: 0,
    topTier: 0,
    tierItems: 0,
    daysPractised: 0
  };
  const err = (day: number, msg: string) => {
    if (st.errors.length < 30) st.errors.push(`Tag ${day}: ${msg}`);
  };

  // Einstufung am ersten Abend
  let now = START + 19 * 60 * 60 * 1000 - 10 * 60 * 1000;
  const pr = new PlacementRun(appRng, now);
  for (;;) {
    const pt = pr.next(now);
    if (!pt) break;
    const r = pt.section === 'tippen' ? { thinkMs: 0, correct: true } : learner.respond(pt.task, now);
    const rawMs = r.thinkMs + profile.typingMs;
    pr.answer(r.correct ? rightText(pt.task) : wrongText(pt.task), rawMs);
    now += rawMs + 800;
  }
  placements.push(pr.result(now));
  for (const a of pr.attempts('placement', now)) attempts.push({ ...a, id: nextId++ });

  let seenCards: string[] = [];
  let lastChapter: number | null = null;
  const triedTest = new Set<number>();

  for (let day = 0; day < days; day++) {
    const n = habit.rounds(day, rng);
    if (n > 0) st.daysPractised++;
    now = Math.max(now, START + day * DAY + habit.start(day, rng) * 60 * 1000);
    for (let ri = 0; ri < n; ri++) {
      let derived = derive(attempts, placements);
      const rec = recommend(derived, now, lastChapter, todayRounds(attempts, now), roundsBeforeToday(attempts, now));
      if ((rec.kind === 'chapter' || rec.kind === 'deepen') && rec.chapter && !chapterOpen(derived, rec.chapter.id, now)) err(day, `Weiter schlägt gesperrtes Kapitel ${rec.chapter.id} vor`);
      let mode: RoundMode;
      if (rec.kind === 'mistakes') mode = { kind: 'mistakes' };
      else if (rec.kind === 'mixed' || !rec.chapter) mode = { kind: 'mixed' };
      else mode = { kind: 'chapter', chapter: rec.chapter.id };

      // Wer den Kapiteltest nutzt: probiert ihn bei einem neuen oder gesperrten nächsten Kapitel, wenn er sich sicher fühlt
      if (policy === 'weiter+test' && mode.kind === 'chapter') {
        const cands = CORE.filter((c) => !triedTest.has(c.id) && canTest(derived, c, attempts, now) && derived.chapters.get(c.id)!.startedAt === null);
        for (const c of cands) {
          const keys = c.sections.flatMap((s) => levelById.get(s)!.items.map((it) => it.key));
          if (knownShare(learner, keys, now) >= 0.75) {
            mode = { kind: 'test', chapter: c.id };
            triedTest.add(c.id);
            st.testTried++;
            break;
          }
        }
      }
      if (mode.kind === 'chapter') lastChapter = mode.chapter;
      st.rounds[mode.kind] = (st.rounds[mode.kind] ?? 0) + 1;

      const data = newRoundData(derived, now, roundsOnDay(attempts, now), appRng, { seenCards, mode });
      const round = new Round(data, derived, appRng);
      const folderAtStart = new Set(mistakeKeys(derived));
      const prompts = new Set<string>();
      const facts = new Set<string>();
      let lastLevel: string | null = null;
      let testCount = 0;
      try {
        for (let guard = 0; ; guard++) {
          if (guard > 400) {
            err(day, `Runde ${mode.kind} endet nicht`);
            break;
          }
          const step = round.next();
          if (step.type === 'end') break;
          if (step.type === 'card') {
            if (mode.kind === 'test') err(day, 'Tipp-Karte im Kapiteltest');
            for (const k of round.data.chunk) learner.update(k, k.slice(0, 3), null, now);
            now += 45000;
            round.cardDone();
            seenCards = round.data.seenCards;
            continue;
          }
          const cur = step.current;
          const task = cur.task;
          // Regeln prüfen
          const def = itemByKey.get(task.itemKey)!;
          const ist = derived.items.get(task.itemKey)!;
          if (mode.kind === 'mixed' && (!ist.everCorrect || !derived.levels.get(task.levelId)!.studied)) err(day, `Mischrunde bringt nicht Gelerntes ${task.itemKey}`);
          if (mode.kind === 'mistakes' && !folderAtStart.has(task.itemKey)) err(day, `Fehler-Runde bringt ${task.itemKey}, nicht im Ordner`);
          if (mode.kind === 'chapter' && !chapterById.get(mode.chapter)!.sections.includes(task.levelId)) err(day, `Kapitelrunde bringt fremden Abschnitt ${task.levelId}`);
          if (mode.kind === 'test') testCount++;
          if (cur.source !== 'requeue' && cur.source !== 'intro' && cur.source !== 'new') {
            if (def.type === 'subtype') {
              const sig = task.prompt + (task.table ? JSON.stringify(task.table.rows) : '');
              if (prompts.has(sig)) { st.dupSubtype++; dupLog.set(`${mode.kind}:${cur.source}:${task.itemKey}`, (dupLog.get(`${mode.kind}:${cur.source}:${task.itemKey}`) ?? 0) + 1); }
              prompts.add(sig);
            } else {
              if (facts.has(task.itemKey)) { st.dupFact++; dupLog.set(`${mode.kind}:${cur.source}:fact`, (dupLog.get(`${mode.kind}:${cur.source}:fact`) ?? 0) + 1); }
              facts.add(task.itemKey);
            }
          }
          if (mode.kind === 'mixed' && lastLevel !== null) {
            st.mixedTransitions++;
            if (lastLevel === task.levelId) st.mixedSame++;
          }
          lastLevel = task.levelId;

          const resp = learner.respond(task, now);
          let think = resp.thinkMs;
          let correct = resp.correct;
          let raw: string;
          if (task.timeLimitMs && think > task.timeLimitMs) {
            correct = false;
            think = task.timeLimitMs;
            raw = '';
          } else raw = correct ? rightText(task) : wrongText(task);
          const rawMs = think + (raw === '' ? 0 : profile.typingMs * (0.85 + 0.3 * rng.next()));
          // harte Grenze wie im Bildschirm: läuft die Zeit während der Aufgabe ab, wird sie verworfen
          if (mode.kind !== 'test' && round.data.elapsedMs + rawMs >= ROUND_MS) {
            now += ROUND_MS - round.data.elapsedMs;
            round.data.elapsedMs = ROUND_MS;
            round.data.current = null;
            round.data.ending = true;
            round.data.requeue = [];
            break;
          }
          if (mode.kind !== 'test' && round.data.elapsedMs > ROUND_MS) st.overtime++;
          now += rawMs;
          const res = round.answer(raw, rawMs, rng.chance(0.01), now);
          attempts.push({ ...res.attempt, id: nextId++ });
          learner.update(task.itemKey, task.levelId, correct, now);
          const fb = correct ? 900 : res.feedback.showSteps ? 6400 : 2900;
          round.data.elapsedMs += rawMs + fb;
          now += fb;
          st.tasks++;
          if (correct) st.correct++;
        }
      } catch (e) {
        err(day, `Ausnahme: ${(e as Error).message}`);
      }
      if (mode.kind === 'test') {
        if (testCount !== TEST_TASKS) err(day, `Kapiteltest mit ${testCount} Aufgaben`);
        const d2 = derive(attempts, placements);
        if (d2.chapters.get(mode.chapter)!.testPassedAt !== null) st.testPassed++;
      }
      // Invariante: neu berechnet = Stand während der Runde (außer nach dem Kapiteltest: dessen Ergebnis
      // rechnet erst die Neuberechnung ein, die App macht sie direkt nach der Runde)
      const fresh = derive(attempts, placements);
      for (const [k, s] of mode.kind === 'test' ? [] : round.derived.items) {
        const f = fresh.items.get(k)!;
        if (f.box !== s.box || f.due !== s.due || f.tier !== s.tier || (f.mistake === null) !== (s.mistake === null)) {
          err(day, `Neuberechnung weicht ab bei ${k}`);
          break;
        }
      }
      for (const s of fresh.items.values()) if (s.mistake && s.mistake.fixes >= 2) err(day, `Ordner-Eintrag mit ${s.mistake.fixes} richtigen: ${s.key}`);
      derived = fresh;
      now += 2 * 60 * 1000;
    }
    // Tagesende: Kapitelstand und Ordner
    const d = derive(attempts, placements);
    const eod = START + (day + 1) * DAY - 1;
    for (const c of CHAPTERS) {
      if (st.openDay[c.id] === undefined && chapterOpen(d, c.id, eod)) st.openDay[c.id] = day;
      if (st.doneDay[c.id] === undefined && chapterDone(d, c)) st.doneDay[c.id] = day;
    }
    const folder = mistakeKeys(d).length;
    st.folderMax = Math.max(st.folderMax, folder);
    st.folderSum += folder;
    st.folderDays++;
  }

  // Lernerfolg: Wissen über alle Aufgaben gelernter Kapitel, am Ende und 14 Tage später ohne Üben
  const d = derive(attempts, placements);
  const end = START + days * DAY;
  // nur eingeführte Aufgaben (schon einmal gestellt oder als bekannt eingestuft)
  const keys = CHAPTERS.flatMap((c) => c.sections.flatMap((s) => levelById.get(s)!.items.map((it) => it.key))).filter((k) => (d.items.get(k)?.box ?? 0) > 0);
  st.items = keys.length;
  st.retentionEnd = knownShare(learner, keys, end);
  st.retention14 = knownShare(learner, keys, end + 14 * DAY);
  st.sure14 = knownShare(learner, keys, end + 14 * DAY, 0.8);
  for (const k of keys) {
    const def = itemByKey.get(k)!;
    if (!def.tiers) continue;
    const s = d.items.get(k)!;
    if (s.box === 0) continue;
    st.tierItems++;
    if (s.tier === def.tiers - 1) st.topTier++;
  }
  return st;
}

export const dupLog = new Map<string, number>();

// ---------------- Bericht ----------------

const DAYS = Number(process.argv[2] ?? 120);
const SEEDS = Number(process.argv[3] ?? 2);
const only = process.argv[4];
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
const med = (xs: number[]) => {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};
const pct = (x: number) => (Number.isNaN(x) ? '–' : `${Math.round(100 * x)}%`);

const groups = new Map<string, Stats[]>();
const t0 = Date.now();
for (const p of PROFILES)
  for (const h of HABITS)
    for (const pol of ['weiter', 'weiter+test'] as Policy[]) {
      const key = `${p.name}/${h.name}/${pol}`;
      if (only && !new RegExp(only).test(key)) continue;
      for (let s = 1; s <= SEEDS; s++) {
        const r = runLong(p, h, pol, DAYS, s * 1000 + p.name.length * 17 + h.name.length);
        groups.set(key, [...(groups.get(key) ?? []), r]);
      }
    }

console.log(`\n${[...groups.values()].flat().length} Läufe à ${DAYS} Tage in ${Math.round((Date.now() - t0) / 1000)} s\n`);
console.log('== Fehler und Regelverstöße ==');
let anyErr = false;
for (const rs of groups.values())
  for (const r of rs)
    if (r.errors.length) {
      anyErr = true;
      console.log(`${r.key}: ${r.errors.length} – ${[...new Set(r.errors)].slice(0, 4).join(' | ')}`);
    }
if (!anyErr) console.log('keine');

console.log('\n== Kapitel: Median-Tag „geübt“ (Kapitel 1–12), "-" = nicht erreicht ==');
console.log('kombination'.padEnd(40) + CORE.map((_, i) => String(i + 1).padStart(5)).join(''));
for (const [k, rs] of groups) {
  const cells = CORE.map((c) => {
    const xs = rs.map((r) => r.doneDay[c.id]).filter((x) => x !== undefined);
    return (xs.length === rs.length ? String(med(xs)) : xs.length ? `${med(xs)}*` : '-').padStart(5);
  });
  console.log(k.padEnd(40) + cells.join(''));
}

console.log('\n== Runden, Quote, Tests, Ordner, Abwechslung, Lernerfolg ==');
for (const [k, rs] of groups) {
  const rounds: Record<string, number> = {};
  for (const r of rs) for (const [m, n] of Object.entries(r.rounds)) rounds[m] = (rounds[m] ?? 0) + n / rs.length;
  const rtxt = Object.entries(rounds)
    .map(([m, n]) => `${m} ${Math.round(n)}`)
    .join(' ');
  console.log(
    `${k.padEnd(40)} ${rtxt} | Quote ${pct(avg(rs.map((r) => r.correct / Math.max(1, r.tasks))))} | Test ${avg(rs.map((r) => r.testPassed)).toFixed(1)}/${avg(rs.map((r) => r.testTried)).toFixed(1)} | Ordner Ø${avg(rs.map((r) => r.folderSum / r.folderDays)).toFixed(1)} max ${Math.max(...rs.map((r) => r.folderMax))} | gleich hintereinander (Misch) ${pct(avg(rs.map((r) => r.mixedSame / Math.max(1, r.mixedTransitions))))} | doppelt ${avg(rs.map((r) => r.dupSubtype + r.dupFact)).toFixed(0)} | Wissen Ende ${pct(avg(rs.map((r) => r.retentionEnd)))} +14T ${pct(avg(rs.map((r) => r.retention14)))} sicher ${pct(avg(rs.map((r) => r.sure14)))} (${Math.round(avg(rs.map((r) => r.items)))} Aufg.) | Top-Stufe ${pct(avg(rs.map((r) => r.topTier / Math.max(1, r.tierItems))))}`
  );
}

if (process.env.DUPS) console.log('\n== Doppelte nach Art ==\n' + [...dupLog.entries()].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, n]) => `${k} ${n}`).join('\n'));
