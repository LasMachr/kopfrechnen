import { describe, expect, it } from 'vitest';
import { chapterOpen, DAY, derive, updateTier } from '../src/lib/learn/derive';
import { newItemState } from '../src/lib/learn/derive';
import { newRoundData, recentLevels, Round } from '../src/lib/learn/round';
import type { Attempt } from '../src/lib/learn/types';
import { CHAPTERS } from '../src/lib/chapters';
import { recommend, upcomingChapter } from '../src/lib/progress';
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

  it('das nächste Kapitel öffnet erst, wenn das vorige geübt ist und 7 Tage vergangen sind', () => {
    const d = derive(practice('1.A', T0), []);
    expect(d.levels.get('1.A')!.everPracticed).toBe(true);
    expect(chapterOpen(d, 1, T0 + 3 * DAY)).toBe(false);
    expect(upcomingChapter(d, T0 + 3 * DAY)!.chapter.id).toBe(1);
    // Kapitel ist geübt, das nächste noch zu: „Weiter“ führt in die Mischrunde
    const rec = recommend(d, T0 + 3 * DAY, 2);
    expect(rec.chapter).toBeNull();
    expect(chapterOpen(d, 1, T0 + 7 * DAY)).toBe(true);
    expect(recommend(d, T0 + 7 * DAY, 2).chapter!.id).toBe(1);
    // übernächstes Kapitel bleibt zu
    expect(chapterOpen(d, 3, T0 + 30 * DAY)).toBe(false);
  });

  it('nach 7 Tagen ohne „Geübt“ bleibt das nächste Kapitel zu', () => {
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
    let last: Round | null = null;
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
      last = r;
    }
    expect(Number(prompts[0].split(' + ')[0])).toBeLessThan(100);
    expect(derive(attempts, []).items.get('1.A.plus')!.tier).toBeGreaterThan(0);
    expect(last!.summary({}).harder).toContain('Plus mit Übergang');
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
