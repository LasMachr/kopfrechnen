import { describe, expect, it } from 'vitest';
import { LEVELS, type Task } from '../src/lib/tasks';
import { createRng } from '../src/lib/math/rng';
import { checkAnswer } from '../src/lib/math/answer';
import { eq, format, fromDecimal, isTerminating, r, type Rational, mul, div, add, sub } from '../src/lib/math/rational';

const num = (s: string): Rational => fromDecimal(s.replace(/\./g, ''))!;

/** Rechnet einfache Aufgabentexte nach: "a · b", "a ÷ b", "a + b", "a − b", "n²". */
function evalPrompt(p: string): Rational | null {
  let m = /^([\d.,]+) ([·÷+−]) ([\d.,]+)$/.exec(p);
  if (m) {
    const a = num(m[1]);
    const b = num(m[3]);
    return m[2] === '·' ? mul(a, b) : m[2] === '÷' ? div(a, b) : m[2] === '+' ? add(a, b) : sub(a, b);
  }
  m = /^(\d+)²$/.exec(p);
  if (m) return r(Number(m[1]) ** 2);
  return null;
}

describe('Aufgabengeneratoren', () => {
  for (const level of LEVELS) {
    it(`${level.id} erzeugt gültige Aufgaben`, () => {
      const rng = createRng(1234);
      for (const item of level.items) {
        for (let i = 0; i < (item.type === 'fact' ? 5 : 300); i++) {
          const t = item.make(rng, i % (item.tiers ?? 1));
          expect(t.itemKey).toBe(item.key);
          expect(t.levelId).toBe(level.id);
          expect(t.steps.length).toBeGreaterThan(0);
          expect(t.parts.length).toBeGreaterThan(0);
          expect(Number.isFinite(t.answer.n)).toBe(true);
          const v = evalPrompt(t.prompt);
          if (v) expect(eq(v, t.answer), `${t.prompt} = ${t.answer.n}/${t.answer.d}`).toBe(true);
          if (t.answer.n < 0) expect(t.needsMinus, t.prompt).toBe(true);
          for (const s of t.steps) expect(s).not.toMatch(/NaN|undefined|Infinity/);
          expect(t.prompt).not.toMatch(/NaN|undefined|Infinity/);
        }
      }
    });
  }

  it('keine trivialen Aufgaben in 1.3 bis 1.7', () => {
    const rng = createRng(7);
    for (const id of ['1.3', '1.6', '1.7']) {
      const level = LEVELS.find((l) => l.id === id)!;
      for (const item of level.items)
        for (let i = 0; i < 300; i++) {
          const [a, b] = item.make(rng).prompt.split(' · ').map(Number);
          expect(a % 10).not.toBe(0);
          expect(b % 10).not.toBe(0);
        }
    }
  });

  it('1.A erzwingt den Zehnerübergang', () => {
    const rng = createRng(9);
    const level = LEVELS.find((l) => l.id === '1.A')!;
    for (const item of level.items)
      for (let i = 0; i < 300; i++) {
        const t = item.make(rng);
        const [a, op, b] = t.prompt.split(' ');
        const x = Number(a),
          y = Number(b);
        if (op === '+') expect((x % 10) + (y % 10)).toBeGreaterThanOrEqual(10);
        else expect(x % 10).toBeLessThan(y % 10);
      }
  });

  it('Kürzen bekommt nie schon gekürzte Brüche', () => {
    const rng = createRng(3);
    const item = LEVELS.find((l) => l.id === '2.1')!.items.find((i) => i.key === '2.1.kuerzen')!;
    for (let i = 0; i < 300; i++) {
      const t = item.make(rng);
      const [a, b] = t.prompt.split(' ')[0].split('/').map(Number);
      const g = (x: number, y: number): number => (y ? g(y, x % y) : x);
      expect(g(a, b)).toBeGreaterThan(1);
    }
  });

  it('Tipp-Karten haben höchstens 4 Zeilen und ein gültiges Beispiel', () => {
    for (const level of LEVELS)
      for (const c of level.cards) {
        expect(c.lines.length).toBeLessThanOrEqual(4);
        expect(level.items.some((i) => i.key === c.example), c.id).toBe(true);
        expect(level.items.some((i) => i.card === c.id), c.id).toBe(true);
      }
  });

  it('IDs sind eindeutig', () => {
    const keys = LEVELS.flatMap((l) => l.items.map((i) => i.key));
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe('Schätzen', () => {
  it('der Tipp landet innerhalb der 10 %', () => {
    const rng = createRng(11);
    const level = LEVELS.find((l) => l.id === '3.1')!;
    for (const item of level.items)
      for (let i = 0; i < 500; i++) {
        const t = item.make(rng);
        const est = t.parts[t.parts.length - 1].answer;
        const e = est.n / est.d;
        const v = t.answer.n / t.answer.d;
        expect(Math.abs(e - v) / v, t.prompt).toBeLessThanOrEqual(0.1);
      }
  });
});

// ---------- Stufen: jede Stufe gültig, abwechslungsreich und Stufe 2 schwerer als Stufe 0 ----------

const RUNS = 2000;

/** So würde man die Lösung auf dem Zahlenfeld eintippen. */
function typed(t: Task): string {
  const a = t.answer;
  if (t.kind === 'fraction-reduced' || (t.kind === 'fraction-any' && !isTerminating(a))) return a.d === 1 ? String(a.n) : `${a.n}/${a.d}`;
  return format(a, { group: false }).replace('−', '-');
}

/** Weniger als 50 verschiedene Aufgaben in 2000 Versuchen, weil es mathematisch nicht mehr gibt. */
const FEW: Record<string, number> = {
  '1.4.x11/0': 30, // zweistellig ohne Übertrag: nur 36 Zahlen
  '1.8.ohne/0': 35,
  '1.8.quadrat-5/0': 5, // 15² bis 55²
  '1.8.quadrat-5/1': 7, // 65² bis 125²
  '1.8.quadrat-5/2': 18, // 105² bis 195² und 1,5² bis 9,5²
  '1.8.um-50/0': 10, // 45² bis 55²
  '1.8.um-50/1': 20,
  '1.8.um-50/2': 40,
  '1.8.zehner/0': 40, // Zehner 1 bis 5, 8 Einerpaare
  '2.8.verdopplung/0': 25, // Teiler von 72
  '2.8.rate/0': 30,
  '3.4.quadrat/0': 24, // Quadratzahlen und erste Primzahlen
  '3.4.quadrat/1': 40,
  '4.5.wuerfel/0': 24, // ein Würfel: 26 Ereignisse
  '4.5.wuerfel/1': 20, // zwei Würfel: 22 Ereignisse
  '4.5.wuerfel/2': 40,
  '4.5.muenze/0': 24, // Münze 2- bis 5-mal, 3 Fragen, 2 Seiten
  '4.5.muenze/1': 24,
  '4.6.aufschlag/1': 40, // nur 7 glatte Paare (25 % ↔ 20 % …), 3 Formulierungen
  '4.6.aufschlag/2': 50
};

const digits = (s: string) => (s.match(/\d/g) ?? []).length;

/** Grobes Maß für Schwierigkeit: Ziffern, große Ziffern, krumme Zahlen, Länge der Lösung und des Rechenwegs. */
function effort(t: Task): number {
  const all = t.prompt + ' ' + (t.table ? t.table.rows.flat().join(' ') : '');
  const digitSum = (all.match(/\d/g) ?? []).reduce((s, c) => s + Number(c), 0);
  const nonRound = (all.match(/\d+/g) ?? []).filter((x) => !/^(0|[125]|25|75)$/.test(x.replace(/0+$/, '') || '0')).length;
  const ans = `${Math.abs(t.answer.n)}${t.answer.d === 1 ? '' : t.answer.d}`;
  return digits(all) + digitSum / 10 + nonRound + ans.length + t.steps.join(' ').length / 40;
}

const lead = (t: Task) => Number(/^\d+/.exec(t.prompt)![0]);

/** Typen, bei denen die Schwierigkeit nicht an den Ziffern hängt, sondern an der Art der Aufgabe. */
const EFFORT: Record<string, (t: Task) => number> = {
  // ungerade Zahlen geben beim Halbieren bzw. Vierteln Kommas
  '1.4.x5': (t) => (lead(t) % 2) + digits(t.prompt) / 4,
  '1.4.x25': (t) => (lead(t) % 4 ? 1 : 0) + (lead(t) % 2) + digits(t.prompt) / 4,
  // abwechselnde Regeln sind schwerer als ein fester Faktor
  '3.4.mal': (t) => (t.steps.some((s) => s.includes('abwechselnd')) ? 2 : t.steps.some((s) => s.includes('dann')) ? 1 : 0),
  // nur die Neunerprobe entlarvt den Fehler
  '3.2.mal': (t) => (t.steps.some((s) => s.includes('Neunerprobe')) ? 2 : t.steps.some((s) => s.includes('Überschlag:')) ? 1 : 0),
  // zweimal ziehen, „genau eine“ oder „mindestens eine“
  '4.5.urne': (t) => (/Zwei ziehen|Zweimal ziehen/.test(t.prompt) ? 1 : 0) + (/genau|mindestens|Zurücklegen: beide/.test(t.prompt) ? 1 : 0),
  // direkt umrechnen ist schwerer als aus Preisen, gerundet am schwersten
  '4.6.aufschlag': (t) => (t.prompt.startsWith('Einkauf') ? 0 : 1) + (t.note === 'in ganzen %' ? 1 : 0)
};

describe('Stufen der Aufgabentypen', () => {
  const subtypes = LEVELS.flatMap((l) => l.items.filter((it) => it.type === 'subtype').map((it) => ({ level: l, item: it })));

  it('jeder Untertyp hat drei Stufen', () => {
    expect(subtypes.filter(({ item }) => item.tiers !== 3).map(({ item }) => item.key)).toEqual([]);
  });

  for (const { level, item } of subtypes) {
    it(`${item.key}: jede Stufe gültig, eintippbar und abwechslungsreich`, () => {
      const means: number[] = [];
      for (let tier = 0; tier < (item.tiers ?? 1); tier++) {
        const rng = createRng(5000 + tier);
        const seen = new Set<string>();
        let sum = 0;
        for (let i = 0; i < RUNS; i++) {
          const t = item.make(rng, tier);
          const where = `${item.key}/${tier}: ${t.prompt}`;
          expect(t.itemKey).toBe(item.key);
          expect(t.levelId).toBe(level.id);
          expect(Number.isFinite(t.answer.n / t.answer.d), where).toBe(true);
          expect(t.steps.length > 0 && t.parts.length > 0, where).toBe(true);
          for (const p of t.parts) expect(Number.isFinite(p.answer.n / p.answer.d), where).toBe(true);
          expect(t.prompt + t.steps.join(' ') + (t.answerText ?? ''), where).not.toMatch(/NaN|undefined|Infinity/);
          // Euro immer mit 0 oder 2 Nachkommastellen
          expect(t.prompt, where).not.toMatch(/(^|[^\d.,])\d+,\d €/);
          if (t.choices) expect(t.answer.n >= 0 && t.answer.n < t.choices.length, where).toBe(true);
          else if (t.kind === 'estimate') {
            // der Tipp aus dem Rechenweg liegt innerhalb der 10 %
            const tip = t.parts[t.parts.length - 1].answer;
            expect(Math.abs(tip.n / tip.d - t.answer.n / t.answer.d), where).toBeLessThanOrEqual(Math.abs(t.answer.n / t.answer.d) * 0.1 + 1e-9);
          } else {
            const s = typed(t);
            expect(s.length, `${where} → ${s}`).toBeLessThanOrEqual(12);
            expect(s, where).toMatch(t.needsFraction ? /^-?[\d,/]+$/ : /^-?[\d,]+$/);
            if (s.startsWith('-')) expect(t.needsMinus, where).toBe(true);
            if (t.kind === 'fraction-reduced') expect(s, where).not.toContain(',');
            expect(checkAnswer(s, t.answer, t.kind), `${where} → ${s}`).toBe(true);
          }
          seen.add(t.prompt + (t.table ? JSON.stringify(t.table.rows) : ''));
          sum += (EFFORT[item.key] ?? effort)(t);
        }
        expect(seen.size, `${item.key} Stufe ${tier}: verschiedene Aufgaben`).toBeGreaterThanOrEqual(FEW[`${item.key}/${tier}`] ?? 50);
        means.push(sum / RUNS);
      }
      // Stufe 2 ist im Mittel deutlich schwerer als Stufe 0
      expect(means[2], `${item.key}: Stufe 0 ${means[0].toFixed(2)}, Stufe 2 ${means[2].toFixed(2)}`).toBeGreaterThan(means[0] * 1.03);
    });
  }

  it('ohne Stufenangabe kommt die schwerste Stufe', () => {
    for (const { item } of subtypes) {
      const a = item.make(createRng(77));
      const b = item.make(createRng(77), (item.tiers ?? 1) - 1);
      expect(a.prompt, item.key).toBe(b.prompt);
    }
  });
});
