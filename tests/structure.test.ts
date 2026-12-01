import { describe, expect, it } from 'vitest';
import { chapterOpen, DAY, derive, updateTier } from '../src/lib/learn/derive';
import { newItemState } from '../src/lib/learn/derive';
import { mistakeKeys, newRoundData, recentLevels, Round } from '../src/lib/learn/round';
import type { Attempt } from '../src/lib/learn/types';
import { CHAPTERS } from '../src/lib/chapters';
import { canTest, recommend, upcomingChapter } from '../src/lib/progress';
import { createRng } from '../src/lib/math/rng';
import { format } from '../src/lib/math/rational';
import { itemByKey, levelById } from '../src/lib/tasks';

const T0 = new Date(2026, 0, 5, 10, 0, 0).getTime();
const att = (over: Partial<Attempt>): Attempt => ({
  itemKey: '1.A.plus',
  levelId: '1.A',
  ts: T0,
  roundId: 'r',
  answer: '0',
  correct: true,
  ms: 1500,
  first: false,
  fast: false,
  kind: 'round',
  mode: 'chapter',
  ...over
});

/** Einen Abschnitt in Kapitelrunden auf „Geübt“ bringen. */
function practice(levelId: string, ts: number): Attempt[] {
  const keys = levelById.get(levelId)!.items.map((it) => it.key);
  const out: Attempt[] = [];
  for (const k of keys) out.push(att({ itemKey: k, levelId, ts: ts++, firstInRound: false }));
  for (let i = 0; i < 20; i++) out.push(att({ itemKey: keys[i % keys.length], levelId, ts: ts++, firstInRound: true }));
  return out;
}

describe('Kapitel der Reihe nach', () => {
  it('Plus & Minus kommt zuerst, das kleine Einmaleins danach', () => {
    expect(CHAPTERS[0].name).toBe('Plus & Minus');
    expect(CHAPTERS[1].name).toBe('Kleines Einmaleins');
    const d = derive([], []);
    expect(chapterOpen(d, 2, T0)).toBe(true);
    expect(chapterOpen(d, 1, T0)).toBe(false);
    expect(recommend(d, T0, null).chapter!.id).toBe(2);
  });

  it('das nächste Kapitel öffnet erst, wenn das vorige geübt ist und 4 Tage vergangen sind', () => {
    const d = derive(practice('1.A', T0), []);
    expect(d.levels.get('1.A')!.everPracticed).toBe(true);
    expect(chapterOpen(d, 1, T0 + 3 * DAY)).toBe(false);
    expect(upcomingChapter(d, T0 + 3 * DAY)!.chapter.id).toBe(1);
    // Kapitel ist geübt, das nächste noch zu: „Weiter“ vertieft das Kapitel (oder wiederholt)
    const rec = recommend(d, T0 + 3 * DAY, 2);
    expect(rec.kind).toBe('deepen');
    expect(rec.chapter!.id).toBe(2);
    expect(chapterOpen(d, 1, T0 + 4 * DAY)).toBe(true);
    expect(recommend(d, T0 + 4 * DAY, 2).chapter!.id).toBe(1);
    // übernächstes Kapitel bleibt zu
    expect(chapterOpen(d, 3, T0 + 30 * DAY)).toBe(false);
  });

  it('ohne „Geübt“ bleibt das nächste Kapitel zu', () => {
    const d = derive([att({ ts: T0 })], []);
    expect(chapterOpen(d, 1, T0 + 10 * DAY)).toBe(false);
  });

  it('ein schon angefangenes Kapitel bleibt offen', () => {
    const d = derive([att({ itemKey: '1.1:2x3', levelId: '1.1', ts: T0 })], []);
    expect(chapterOpen(d, 1, T0)).toBe(true);
  });
});

describe('Steigende Schwierigkeit', () => {
  it('9 von 10 richtig: eine Stufe schwerer, schwache Phase: eine Stufe leichter', () => {
    const st = newItemState('1.A.plus');
    for (let i = 0; i < 10; i++) updateTier(st, 3, i !== 4);
    expect(st.tier).toBe(1);
    for (let i = 0; i < 5; i++) updateTier(st, 3, i < 2);
    expect(st.tier).toBe(0);
  });

  it('leicht: zweistellig plus zweistellig, schwer: dreistellig plus dreistellig', () => {
    const rng = createRng(7);
    const plus = itemByKey.get('1.A.plus')!;
    for (let i = 0; i < 50; i++) {
      const [a0, b0] = plus.make(rng, 0).prompt.split(' + ').map(Number);
      expect(a0).toBeLessThan(100);
      expect(b0).toBeLessThan(100);
      const [a2, b2] = plus.make(rng, 2).prompt.split(' + ').map(Number);
      expect(a2).toBeGreaterThan(99);
      expect(b2).toBeGreaterThan(99);
    }
  });

  it('Runden stellen Aufgaben auf der eigenen Stufe, ab der zweiten Runde geht es aufwärts', () => {
    const rng = createRng(4);
    const attempts: Attempt[] = [];
    const prompts: string[] = [];
    const harder: string[] = [];
    for (let round = 0; round < 2; round++) {
      const derived = derive(attempts, []);
      let now = T0 + round * DAY;
      const r = new Round(newRoundData(derived, now, 0, rng, { mode: { kind: 'chapter', chapter: 2 }, seenCards: ['1.A-plus', '1.A-minus'] }), derived, rng);
      for (let i = 0; i < 40; i++) {
        const step = r.next();
        if (step.type === 'card') {
          r.cardDone();
          continue;
        }
        if (step.type !== 'task') break;
        if (step.current.task.itemKey === '1.A.plus') prompts.push(step.current.task.prompt);
        now += 4000;
        attempts.push(r.answer(format(step.current.task.answer, { group: false }), 2000, false, now).attempt);
      }
      harder.push(...r.summary({}).harder);
    }
    expect(Number(prompts[0].split(' + ')[0])).toBeLessThan(100);
    expect(derive(attempts, []).items.get('1.A.plus')!.tier).toBeGreaterThan(0);
    expect(harder).toContain('Plus mit Übergang');
  });
});

describe('Mischrunde', () => {
  it('etwa 70 % aus den letzten zwei Kapiteln', () => {
    // gelernt: Plus & Minus, kleines Einmaleins, Malnehmen im Kopf (jeweils etwas)
    const attempts: Attempt[] = [att({ ts: T0 }), att({ itemKey: '1.A.minus', ts: T0 + 1 })];
    let ts = T0 + 10;
    for (const it of levelById.get('1.1')!.items.slice(0, 20)) attempts.push(att({ itemKey: it.key, levelId: '1.1', ts: ts++ }));
    attempts.push(att({ itemKey: '1.3.zerlegen', levelId: '1.3', ts: ts++ }));
    const derived = derive(attempts, []);
    const recent = recentLevels(derived);
    expect([...recent].sort()).toEqual(['1.1', '1.3', '1.5', '1.6', '1.7']);
    const rng = createRng(11);
    let fromRecent = 0;
    let total = 0;
    for (let round = 0; round < 20; round++) {
      const d = derive(attempts, []);
      const r = new Round(newRoundData(d, T0 + 2 * DAY, 0, rng, { mode: { kind: 'mixed' }, seenCards: ['1.A-plus', '1.A-minus', '1.1-leicht', '1.1-verdoppeln', '1.1-neun', '1.1-anker', '1.3-zerlegen'] }), d, rng);
      for (let i = 0; i < 20; i++) {
        const step = r.next();
        if (step.type !== 'task') break;
        total++;
        if (recent.has(step.current.task.levelId)) fromRecent++;
        r.answer(format(step.current.task.answer, { group: false }), 2000, false, T0 + 2 * DAY + i * 5000);
      }
    }
    const share = fromRecent / total;
    expect(share).toBeGreaterThan(0.6);
    expect(share).toBeLessThan(0.8);
  });
});

describe('Mischrunde wirklich gemischt', () => {
  // gelernt: Plus & Minus, kleines Einmaleins (viele fällige Fakten), Malnehmen, Teilen, Kommazahlen
  const attempts: Attempt[] = [...practice('1.A', T0), ...practice('1.1', T0 + 5 * DAY), ...practice('1.3', T0 + 10 * DAY), ...practice('1.C', T0 + 15 * DAY), ...practice('1.B', T0 + 20 * DAY)];
  const allCards = [...new Set(['1.A', '1.1', '1.3', '1.C', '1.B'].flatMap((l) => levelById.get(l)!.items.map((it) => it.card)))];
  const now = T0 + 60 * DAY;

  it('nie zweimal hintereinander derselbe Abschnitt, jeder Abschnitt kommt vor', () => {
    for (const seed of [1, 5, 17, 42]) {
      const rng = createRng(seed);
      const d = derive(attempts, []);
      const data = newRoundData(d, now, 0, rng, { mode: { kind: 'mixed' }, seenCards: allCards });
      expect(data.dueAtStart).toBeGreaterThan(60);
      const r = new Round(data, d, rng);
      const levels: string[] = [];
      for (let i = 0; i < 40; i++) {
        const step = r.next();
        if (step.type !== 'task') break;
        levels.push(step.current.task.levelId);
        r.answer(format(step.current.task.answer, { group: false }), 2000, false, now + i * 4000);
      }
      expect(levels.length).toBe(40);
      for (let i = 1; i < levels.length; i++) expect(levels[i]).not.toBe(levels[i - 1]);
      for (const l of ['1.A', '1.1', '1.3', '1.C', '1.B']) expect(levels.filter((x) => x === l).length).toBeGreaterThanOrEqual(3);
    }
  });

  it('endet nach 3 Minuten, auch wenn noch viel fällig ist', () => {
    const rng = createRng(9);
    const d = derive(attempts, []);
    const r = new Round(newRoundData(d, now, 0, rng, { mode: { kind: 'mixed' }, seenCards: allCards }), d, rng);
    let n = 0;
    for (;;) {
      const step = r.next();
      if (step.type !== 'task') break;
      // jede zweite Antwort falsch, damit Fehler zum Wiederholen offen sind
      r.answer(n % 2 ? '99999' : format(step.current.task.answer, { group: false }), 4000, false, now + n * 5000);
      r.data.elapsedMs += 5000;
      n++;
      expect(n).toBeLessThan(200);
    }
    expect(r.data.elapsedMs).toBeLessThanOrEqual(3 * 60 * 1000 + 5000);
  });
});

describe('Empfehlung Weiter', () => {
  it('Wiederholen wechselt zwischen Mischrunde und Fehler-Runde, wenn der Ordner voll ist', () => {
    const facts = levelById.get('1.1')!.items.slice(0, 6).map((it) => it.key);
    const attempts = [...practice('1.A', T0), ...practice('1.1', T0 + 5 * DAY)];
    let ts = T0 + 6 * DAY;
    for (const k of facts) attempts.push(att({ itemKey: k, levelId: '1.1', ts: ts++, correct: false }));
    const d = derive(attempts, []);
    const now = T0 + 20 * DAY;
    expect(mistakeKeys(d).length).toBeGreaterThanOrEqual(5);
    expect(recommend(d, now, null, ['chapter']).kind).toBe('mixed');
    expect(recommend(d, now, null, ['chapter', 'mixed', 'chapter']).kind).toBe('mistakes');
    expect(recommend(d, now, null, ['chapter', 'mixed', 'chapter', 'mistakes', 'chapter']).kind).toBe('mixed');
  });

  it('wer nur eine Runde am Tag macht, wiederholt trotzdem regelmäßig', () => {
    const facts = levelById.get('1.1')!.items.slice(0, 6).map((it) => it.key);
    const attempts = [...practice('1.A', T0), ...practice('1.1', T0 + 5 * DAY)];
    let ts = T0 + 6 * DAY;
    for (const k of facts) attempts.push(att({ itemKey: k, levelId: '1.1', ts: ts++, correct: false }));
    const d = derive(attempts, []);
    const now = T0 + 20 * DAY;
    // am letzten Übungstag nur gelernt: heute zuerst Wiederholen
    expect(recommend(d, now, null, [], { lastDay: ['chapter', 'chapter'] }).plan[0].slot).toBe('review');
    expect(recommend(d, now, null, [], { lastDay: ['chapter'] }).kind).not.toBe('chapter');
    // am letzten Übungstag auch wiederholt: heute zuerst Lernen
    expect(recommend(d, now, null, [], { lastDay: ['mixed', 'chapter'], lastReview: 'mixed' }).plan[0].slot).toBe('learn');
    // Fehler-Runde und Mischrunde wechseln sich über Tage ab, auch wenn die letzte Wiederholung länger her ist
    expect(recommend(d, now, null, [], { lastDay: ['chapter'], lastReview: 'mixed' }).kind).toBe('mistakes');
  });
});

describe('Vertiefung', () => {
  it('freiwillige Kapitel öffnen nach ihrem Pflicht-Kapitel und blockieren nichts', () => {
    const attempts = [...practice('1.A', T0), ...practice('1.1', T0 + 5 * DAY)];
    const d = derive(attempts, []);
    // Großes Einmaleins (7) öffnet, sobald das kleine Einmaleins geübt ist, ohne Wartezeit
    expect(chapterOpen(d, 7, T0 + 5 * DAY + DAY / 2)).toBe(true);
    // Malnehmen im Kopf (3) öffnet 4 Tage nach dem Start des kleinen Einmaleins, ohne Kapitel 7
    expect(chapterOpen(d, 3, T0 + 9 * DAY)).toBe(true);
    expect(CHAPTERS.filter((c) => !c.optional).map((c) => c.name)).toContain('Wirtschaftsrechnen');
  });
});

describe('Mischrunde und Fehler-Ordner', () => {
  it('in die Mischrunde kommt nur, was schon einmal richtig war', () => {
    const attempts = [att({ itemKey: '1.A.plus', correct: true, ts: T0 }), att({ itemKey: '1.A.minus', correct: false, answer: '12', prompt: '52 − 38', solution: '14', ts: T0 + 1 })];
    const d = derive(attempts, []);
    expect(d.items.get('1.A.plus')!.everCorrect).toBe(true);
    expect(d.items.get('1.A.minus')!.everCorrect).toBe(false);
    const rng = createRng(2);
    const r = new Round(newRoundData(d, T0 + 2 * DAY, 0, rng, { mode: { kind: 'mixed' }, seenCards: ['1.A-plus', '1.A-minus'] }), d, rng);
    for (let i = 0; i < 15; i++) {
      const step = r.next();
      if (step.type !== 'task') break;
      expect(step.current.task.itemKey).toBe('1.A.plus');
      r.answer(format(step.current.task.answer, { group: false }), 2000, false, T0 + 2 * DAY + i * 5000);
    }
  });

  it('falsche Antworten landen im Ordner und gehen nach zwei richtigen in späteren Runden wieder raus', () => {
    const wrong = att({ itemKey: '1.A.minus', correct: false, answer: '12', prompt: '52 − 38', solution: '14', ts: T0, roundId: 'a' });
    let d = derive([wrong], []);
    expect(mistakeKeys(d)).toEqual(['1.A.minus']);
    expect(d.items.get('1.A.minus')!.mistake!.prompt).toBe('52 − 38');
    // richtige Antworten in derselben Runde wie der Fehler zählen nicht
    d = derive([wrong, att({ itemKey: '1.A.minus', ts: T0 + 1, roundId: 'a' }), att({ itemKey: '1.A.minus', ts: T0 + 2, roundId: 'a' })], []);
    expect(mistakeKeys(d)).toEqual(['1.A.minus']);
    // höchstens eine pro Runde
    d = derive([wrong, att({ itemKey: '1.A.minus', ts: T0 + 1, roundId: 'b' }), att({ itemKey: '1.A.minus', ts: T0 + 2, roundId: 'b' })], []);
    expect(mistakeKeys(d)).toEqual(['1.A.minus']);
    d = derive([wrong, att({ itemKey: '1.A.minus', ts: T0 + 1, roundId: 'b' }), att({ itemKey: '1.A.minus', ts: T0 + 2, roundId: 'c' })], []);
    expect(mistakeKeys(d)).toEqual([]);
  });

  it('die Fehler-Runde übt nur den Ordner, jede Aufgabe einmal', () => {
    const attempts = [att({ itemKey: '1.A.plus', ts: T0, roundId: 'a' }), att({ itemKey: '1.A.minus', correct: false, answer: '1', ts: T0 + 1, roundId: 'a' })];
    const rng = createRng(6);
    const d = derive(attempts, []);
    const r = new Round(newRoundData(d, T0 + DAY, 0, rng, { mode: { kind: 'mistakes' }, seenCards: ['1.A-plus', '1.A-minus'] }), d, rng);
    const seen: string[] = [];
    for (let i = 0; i < 10; i++) {
      const step = r.next();
      if (step.type !== 'task') break;
      seen.push(step.current.task.itemKey);
      const res = r.answer(format(step.current.task.answer, { group: false }), 2000, false, T0 + DAY + i * 5000);
      expect(res.attempt.mode).toBe('mistakes');
    }
    expect(seen).toEqual(['1.A.minus']);
    expect(d.items.get('1.A.minus')!.mistake!.fixes).toBe(1);
  });
});

describe('Abwechslung', () => {
  it('in einer Runde kommt keine Rechenweg-Aufgabe wörtlich doppelt', () => {
    const attempts: Attempt[] = [att({ itemKey: '4.4.fehlend', levelId: '4.4', ts: T0 }), att({ itemKey: '4.4.mittel', levelId: '4.4', ts: T0 + 1 })];
    const d = derive(attempts, []);
    const rng = createRng(8);
    const r = new Round(newRoundData(d, T0 + DAY, 0, rng, { mode: { kind: 'mixed' }, seenCards: ['4.4-durchschnitt'] }), d, rng);
    const prompts: string[] = [];
    for (let i = 0; i < 30; i++) {
      const step = r.next();
      if (step.type !== 'task') break;
      prompts.push(step.current.task.prompt);
      r.answer(format(step.current.task.answer, { group: false }), 2000, false, T0 + DAY + i * 5000);
    }
    expect(prompts.length).toBeGreaterThan(10);
    expect(new Set(prompts).size).toBe(prompts.length);
  });
});

describe('Kapiteltest', () => {
  /** Einen Kapiteltest mit der echten Runde durchspielen, `wrong` Antworten falsch. */
  function runTest(chapter: number, attempts: Attempt[], now: number, wrong: number, seed = 3): Attempt[] {
    const rng = createRng(seed);
    const d = derive(attempts, []);
    const r = new Round(newRoundData(d, now, 0, rng, { mode: { kind: 'test', chapter } }), d, rng);
    const out: Attempt[] = [];
    for (let i = 0; i < 40; i++) {
      const step = r.next();
      if (step.type === 'end') break;
      expect(step.type).toBe('task'); // keine Tipp-Karten im Test
      if (step.type !== 'task') break;
      const raw = i < wrong ? '999999' : step.current.task.choices ? String(step.current.task.answer.n) : format(step.current.task.answer, { group: false }).replace('−', '-');
      out.push(r.answer(raw, 2000, false, now + i * 1000).attempt);
    }
    return out;
  }

  it('12 Aufgaben aus allen Abschnitten, bei 11 richtigen ist das Kapitel geübt und das nächste sofort offen', () => {
    const base = practice('1.A', T0); // Kapitel 1 geübt, aber noch keine 4 Tage
    const now = T0 + DAY;
    const ch2 = CHAPTERS[1].id;
    const ch3 = CHAPTERS[2].id;
    expect(chapterOpen(derive(base, []), ch2, now)).toBe(false);
    const test = runTest(ch2, base, now, 1);
    expect(test.length).toBe(12);
    expect(new Set(test.map((a) => a.levelId))).toEqual(new Set(CHAPTERS[1].sections));
    const d = derive([...base, ...test], []);
    expect(chapterOpen(d, ch2, now)).toBe(true);
    expect(CHAPTERS[1].sections.every((s) => d.levels.get(s)!.everPracticed)).toBe(true);
    expect(chapterOpen(d, ch3, now + 1000)).toBe(true);
  });

  it('mit 2 Fehlern nicht bestanden, und nur ein Versuch pro Tag', () => {
    const base = practice('1.A', T0);
    const now = T0 + DAY;
    const ch2 = CHAPTERS[1];
    const test = runTest(ch2.id, base, now, 2);
    const d = derive([...base, ...test], []);
    expect(d.chapters.get(ch2.id)!.testPassedAt).toBeNull();
    expect(chapterOpen(d, ch2.id, now)).toBe(false);
    expect(canTest(d, ch2, [...base, ...test], now + 1000)).toBe(false);
    expect(canTest(d, ch2, [...base, ...test], now + DAY)).toBe(true);
    // weiter hinten liegende Kapitel sind nicht testbar
    expect(canTest(d, CHAPTERS[3], [...base, ...test], now)).toBe(false);
  });

  it('nicht bestandene Tests machen nichts geübt, führen nichts ein und füllen den Fehler-Ordner nicht mit Ungelerntem', () => {
    const ch1 = CHAPTERS[0];
    const t1 = runTest(ch1.id, [], T0, 2, 5);
    const t2 = runTest(ch1.id, t1, T0 + DAY, 2, 6);
    const all = [...t1, ...t2];
    const d = derive(all, []);
    expect(ch1.sections.some((s) => d.levels.get(s)!.everPracticed)).toBe(false);
    expect(chapterOpen(d, CHAPTERS[1].id, T0 + 2 * DAY)).toBe(false);
    expect([...d.items.values()].filter((st) => st.box > 0 || st.mistake).length).toBe(0);
  });

  it('per Test höchstens ein Kapitel pro Tag überspringen', () => {
    const base = practice('1.A', T0);
    const now = T0 + DAY;
    const test = runTest(CHAPTERS[1].id, base, now, 0);
    const all = [...base, ...test];
    const d = derive(all, []);
    // Kapitel 3 ist jetzt offen; das nächste gesperrte (Kapitel 4) heute nicht mehr testbar, morgen schon
    const firstLocked = CHAPTERS.find((c) => !c.optional && !chapterOpen(d, c.id, now + 1000))!;
    expect(canTest(d, firstLocked, all, now + 1000)).toBe(false);
    expect(canTest(d, firstLocked, all, now + DAY)).toBe(true);
  });

  it('eine nach einem Absturz doppelt gespeicherte Aufgabe zählt nur einmal', () => {
    const base = practice('1.A', T0);
    const now = T0 + DAY;
    const test = runTest(CHAPTERS[1].id, base, now, 2);
    // 10 von 12 richtig; die letzte (richtige) Antwort steht doppelt drin
    const dup = { ...test[test.length - 1], id: undefined, ts: test[test.length - 1].ts + 5 };
    const d = derive([...base, ...test, dup], []);
    expect(d.chapters.get(CHAPTERS[1].id)!.testPassedAt).toBeNull();
  });
});
