import { add, fmt, r, type Rational } from '../math/rational';
import type { Rng } from '../math/rng';
import { base, D, M, MINUS, part, splitSecond, splitSteps, twoDigit } from './helpers';
import type { ItemDef, Level, Task } from './types';

// ---------- 1.1 Kleines Einmaleins ----------

type Steps = { steps: string[]; parts: ReturnType<typeof part>[] };

/** Welche Tipp-Karte zu einem Einmaleins-Fakt gehört. */
export function card11(a: number, b: number): string {
  const has = (x: number) => a === x || b === x;
  if (has(10) || has(2)) return '1.1-leicht';
  if (has(9)) return '1.1-neun';
  if (has(5)) return '1.1-leicht';
  if (has(4) || has(8)) return '1.1-verdoppeln';
  return '1.1-anker';
}

/** Rechenweg passend zur Tipp-Karte. */
function factSteps(a: number, b: number): Steps {
  const p = a * b;
  const card = card11(a, b);
  const other = (x: number) => (a === x ? b : a);
  if (card === '1.1-leicht') {
    if (a === 10 || b === 10) {
      const o = other(10);
      return { steps: [`${a} ${M} ${b}: Null anhängen → ${p}`], parts: [part(`${o} ${M} 10`, p)] };
    }
    if (a === 2 || b === 2) {
      const o = other(2);
      return { steps: [`${a} ${M} ${b} = ${o} + ${o} = ${p}`], parts: [part(`${o} + ${o}`, p)] };
    }
    const o = other(5);
    return {
      steps: [`${a} ${M} ${b} = ${o} ${M} 10 ${D} 2 = ${10 * o} ${D} 2 = ${p}`],
      parts: [part(`${o} ${M} 10`, 10 * o), part(`${10 * o} ${D} 2`, p)]
    };
  }
  if (card === '1.1-neun') {
    const o = other(9);
    return {
      steps: [`9 ${M} ${o} = 10 ${M} ${o} ${MINUS} ${o} = ${10 * o} ${MINUS} ${o} = ${p}`],
      parts: [part(`10 ${M} ${o}`, 10 * o), part(`${10 * o} ${MINUS} ${o}`, p)]
    };
  }
  if (card === '1.1-verdoppeln') {
    const f = a === 8 || b === 8 ? 8 : 4;
    const o = other(f);
    const chain = f === 8 ? [2 * o, 4 * o, 8 * o] : [2 * o, 4 * o];
    return {
      steps: [`${a} ${M} ${b}: ${o} verdoppeln${f === 8 ? ' (dreimal)' : ' (zweimal)'}: ${chain.join(' → ')}`],
      parts: chain.map((v, i) => part(i === 0 ? `${o} + ${o}` : `${chain[i - 1]} verdoppeln`, v))
    };
  }
  // Anker: Quadrate, Nachbarn, ×3 und ×6
  if (a === b) return { steps: [`${a} ${M} ${b} = ${p} (Quadrat, auswendig)`], parts: [part(`${a} ${M} ${b}`, p)] };
  if (Math.abs(a - b) === 1) {
    const sq = Math.min(a, b);
    return {
      steps: [`${a} ${M} ${b} = ${sq} ${M} ${sq} + ${sq} = ${sq * sq} + ${sq} = ${p}`],
      parts: [part(`${sq} ${M} ${sq}`, sq * sq), part(`${sq * sq} + ${sq}`, p)]
    };
  }
  if (a === 3 || b === 3) {
    const o = other(3);
    return { steps: [`${a} ${M} ${b} = 2 ${M} ${o} + ${o} = ${2 * o} + ${o} = ${p}`], parts: [part(`2 ${M} ${o}`, 2 * o), part(`${2 * o} + ${o}`, p)] };
  }
  const o = other(6);
  return { steps: [`${a} ${M} ${b} = 5 ${M} ${o} + ${o} = ${5 * o} + ${o} = ${p}`], parts: [part(`5 ${M} ${o}`, 5 * o), part(`${5 * o} + ${o}`, p)] };
}

function difficulty11(a: number, b: number): number {
  const easy = (x: number) => (x === 2 || x === 10 ? 0 : x === 5 ? 1 : x === 3 || x === 4 ? 2 : x === 9 ? 3 : 4);
  return easy(a) + easy(b) + (a * b) / 100;
}

const facts11: ItemDef[] = [];
for (let a = 2; a <= 10; a++)
  for (let b = 2; b <= 10; b++) {
    facts11.push({
      key: `1.1:${a}x${b}`,
      type: 'fact',
      label: `${a}${M}${b}`,
      card: card11(a, b),
      chunk: 0,
      make: (rng: Rng): Task => {
        const p = a * b;
        const s = factSteps(a, b);
        if (rng.chance(0.25)) {
          return base('1.1', `1.1:${a}x${b}`, `${p} ${D} ${a}`, b, [`${a} ${M} ${b} = ${p}, also ${p} ${D} ${a} = ${b}`], [part(`${a} ${M} ? = ${p}`, b)]);
        }
        return base('1.1', `1.1:${a}x${b}`, `${a} ${M} ${b}`, p, s.steps, s.parts);
      }
    });
  }
facts11.sort((x, y) => {
  const [a1, b1] = x.key.slice(4).split('x').map(Number);
  const [a2, b2] = y.key.slice(4).split('x').map(Number);
  return difficulty11(a1, b1) - difficulty11(a2, b2);
});
facts11.forEach((f, i) => (f.chunk = i));

// ---------- 1.2 Großes Einmaleins & Quadrate ----------

const items12: ItemDef[] = [];
for (let a = 11; a <= 19; a++)
  for (let b = 2; b <= 9; b++) {
    items12.push({
      key: `1.2:${a}x${b}`,
      type: 'fact',
      label: `${a}${M}${b}`,
      card: '1.2-zerlegen',
      chunk: 0,
      make: () => {
        const s = splitSteps(a, b);
        return base('1.2', `1.2:${a}x${b}`, `${a} ${M} ${b}`, a * b, s.steps, s.parts);
      }
    });
  }
for (let n = 11; n <= 25; n++) {
  items12.push({
    key: `1.2:q${n}`,
    type: 'fact',
    label: `${n}²`,
    card: '1.2-quadrate',
    chunk: 0,
    make: () => {
      const tens = Math.floor(n / 10) * 10;
      const u = n % 10;
      let steps: string[];
      let parts;
      if (u === 0) {
        steps = [`${n}² = ${n * n}`];
        parts = [part(`${n}²`, n * n)];
      } else {
        const sq = tens * tens;
        const mid = 2 * tens * u;
        steps = [`${n}² = ${tens}² + 2 ${M} ${tens} ${M} ${u} + ${u}²`, `= ${sq} + ${mid} + ${u * u} = ${n * n}`];
        parts = [part(`${tens}²`, sq), part(`2 ${M} ${tens} ${M} ${u}`, mid), part(`${sq} + ${mid} + ${u * u}`, n * n)];
      }
      return base('1.2', `1.2:q${n}`, `${n}²`, n * n, steps, parts);
    }
  });
}
// Einführung: zuerst kleine Faktoren, Quadrate dazwischen
items12.sort((x, y) => weight12(x.key) - weight12(y.key));
items12.forEach((f, i) => (f.chunk = i));
function weight12(key: string): number {
  if (key.includes(':q')) {
    const n = Number(key.split(':q')[1]);
    return (n - 10) * 5 + 2;
  }
  const [a, b] = key.slice(4).split('x').map(Number);
  return (a - 10) * 4 + b * 3;
}

// ---------- Hilfen für Untertypen ----------

function sub(levelId: string, key: string, label: string, card: string, chunk: number, make: (rng: Rng, tier: number) => Task, tiers?: number): ItemDef {
  return { key: `${levelId}.${key}`, type: 'subtype', label, card, chunk, tiers, make: (rng, tier) => make(rng, tier ?? (tiers ? tiers - 1 : 0)) };
}

/** Drei Stufen: 0 leicht, 1 mittel, 2 schwer. */
const T3 = 3;
/** Zweistellige Zahl je nach Stufe: leicht bis 49, mittel alle, schwer ab 51. */
const twoByTier = (rng: Rng, tier: number) => (tier === 0 ? twoDigit(rng, 12, 49) : tier === 1 ? twoDigit(rng) : twoDigit(rng, 51, 99));
/** Einstelliger Faktor je nach Stufe. */
const oneByTier = (rng: Rng, tier: number) => (tier === 0 ? rng.int(2, 5) : tier === 1 ? rng.int(2, 9) : rng.int(6, 9));

// ---------- 1.3 ----------

const items13: ItemDef[] = [
  sub('1.3', 'zerlegen', 'Zweistellig mal einstellig', '1.3-zerlegen', 0, (rng, tier) => {
    const a = twoByTier(rng, tier);
    const b = oneByTier(rng, tier);
    const s = splitSteps(a, b);
    return base('1.3', '1.3.zerlegen', `${a} ${M} ${b}`, a * b, s.steps, s.parts);
  }, T3)
];

// ---------- 1.4 Rechentricks ----------

/** Aufgabe ohne Trick: leicht zweistellig mal 3 oder 4, schwer auch dreistellig. */
function plainTask(levelId: string, key: string, rng: Rng, tier = 1): Task {
  let a: number, b: number;
  do {
    a = tier === 0 ? twoDigit(rng, 12, 49) : tier === 1 || rng.chance(0.5) ? twoDigit(rng, 21, 98) : twoDigit(rng, 112, 498);
    b = rng.pick(tier === 0 ? [3, 4] : tier === 1 ? [3, 4, 6, 7, 8] : [6, 7, 8]);
  } while (a % 5 === 0);
  const s = splitSteps(a, b);
  return base(levelId, key, `${a} ${M} ${b}`, a * b, s.steps, s.parts);
}

/** Zahl ohne Endziffer 0 aus [min, max], die durch k teilbar ist. */
function multipleOf(rng: Rng, k: number, min: number, max: number): number {
  let a: number;
  do a = k * rng.int(Math.ceil(min / k), Math.floor(max / k));
  while (a % 10 === 0);
  return a;
}

const items14: ItemDef[] = [
  sub('1.4', 'x5', '×5-Trick', '1.4-x5', 0, (rng, tier) => {
    // leicht: gerade Zahlen bis 148, mittel: alle zweistelligen, schwer: auch dreistellige
    let a: number;
    if (tier === 0) a = multipleOf(rng, 2, 12, 148);
    else a = tier === 1 || rng.chance(0.6) ? twoDigit(rng, 12, 98) : twoDigit(rng, 112, 398);
    const p = a * 5;
    return base('1.4', '1.4.x5', `${a} ${M} 5`, p, [`${a} ${M} 5 = ${a} ${M} 10 ${D} 2 = ${fmt(a * 10)} ${D} 2 = ${fmt(p)}`], [
      part(`${a} ${M} 10`, a * 10),
      part(`${fmt(a * 10)} ${D} 2`, p)
    ]);
  }, T3),
  sub('1.4', 'ohne', 'Aufgaben ohne Trick', '1.4-x5', 0, (rng, tier) => plainTask('1.4', '1.4.ohne', rng, tier), T3),
  sub('1.4', 'x25', '×25-Trick', '1.4-x25', 1, (rng, tier) => {
    // leicht: durch 4 teilbar (glatt), mittel: gerade (÷ 4 gibt ,5), schwer: ungerade und dreistellig
    let a: number;
    if (tier === 0) a = multipleOf(rng, 4, 12, 276);
    else if (tier === 1) a = rng.chance(0.6) ? 2 * (2 * rng.int(3, 49) + 1) : multipleOf(rng, 4, 104, 396);
    else
      do a = 2 * rng.int(6, 299) + 1;
      while (a % 5 === 0);
    const p = a * 25;
    return base('1.4', '1.4.x25', `${a} ${M} 25`, p, [`${a} ${M} 25 = ${a} ${M} 100 ${D} 4 = ${fmt(a * 100)} ${D} 4 = ${fmt(p)}`], [
      part(`${a} ${M} 100`, a * 100),
      part(`${fmt(a * 100)} ${D} 4`, p)
    ]);
  }, T3),
  sub('1.4', 'x9', '×9-Trick', '1.4-x9', 2, (rng, tier) => {
    // leicht: 12 bis 69, mittel: alle zweistelligen, schwer: ab 51 oder dreistellig
    const a = tier === 0 ? twoDigit(rng, 12, 69) : tier === 1 ? twoDigit(rng) : rng.chance(0.6) ? twoDigit(rng, 51, 99) : twoDigit(rng, 112, 399);
    const p = a * 9;
    return base('1.4', '1.4.x9', `${a} ${M} 9`, p, [`${a} ${M} 9 = ${a} ${M} 10 ${MINUS} ${a} = ${fmt(a * 10)} ${MINUS} ${a} = ${fmt(p)}`], [
      part(`${a} ${M} 10`, a * 10),
      part(`${fmt(a * 10)} ${MINUS} ${a}`, p)
    ]);
  }, T3),
  sub('1.4', 'x11', '×11-Trick', '1.4-x11', 3, (rng, tier) => {
    // leicht: Ziffernsumme einstellig, mittel: alle zweistelligen, schwer: mit Übertrag oder dreistellig
    if (tier === 2 && rng.chance(0.5)) {
      let h: number, t: number, u: number;
      do {
        h = rng.int(1, 8);
        t = rng.int(0, 8);
        u = rng.int(1, 8);
      } while (h + t > 9 || t + u > 9);
      const a = 100 * h + 10 * t + u;
      const p = a * 11;
      return base('1.4', '1.4.x11', `${a} ${M} 11`, p, [`Ziffern außen: ${h} _ _ ${u}, Nachbarsummen in die Mitte: ${h} + ${t} = ${h + t}, ${t} + ${u} = ${t + u}`, `${a} ${M} 11 = ${fmt(p)}`], [
        part(`${h} + ${t}`, h + t),
        part(`${t} + ${u}`, t + u),
        part(`${a} ${M} 11`, p)
      ]);
    }
    let a: number;
    do a = twoDigit(rng, 12, 98);
    while (tier === 0 ? Math.floor(a / 10) + (a % 10) > 9 : tier === 2 ? Math.floor(a / 10) + (a % 10) < 10 : Math.floor(a / 10) === a % 10);
    const t = Math.floor(a / 10);
    const u = a % 10;
    const s = t + u;
    const p = a * 11;
    const steps =
      s < 10
        ? [`Ziffern außen: ${t} _ ${u}, Summe in die Mitte: ${t} + ${u} = ${s}`, `${a} ${M} 11 = ${p}`]
        : [`Ziffern außen: ${t} _ ${u}, Summe ${t} + ${u} = ${s} ist zweistellig`, `Eins nach vorn übertragen: ${t + 1} ${s - 10} ${u} → ${p}`];
    return base('1.4', '1.4.x11', `${a} ${M} 11`, p, steps, [part(`${t} + ${u}`, s), part(`${a} ${M} 11`, p)]);
  }, T3),
  sub('1.4', 'halb', 'Verdoppeln und Halbieren', '1.4-halb', 4, (rng, tier) => {
    // leicht: ×15 bis ×45 mit kleinen geraden Zahlen, mittel: größere, schwer: ×55 bis ×175
    const a = multipleOf(rng, 2, tier === 0 ? 12 : 14, tier === 0 ? 48 : 98);
    const b = rng.pick(tier === 0 ? [15, 25, 35, 45] : tier === 1 ? [15, 25, 35, 45, 55, 65] : [35, 45, 55, 65, 75, 125, 175]);
    const a2 = a / 2;
    const b2 = b * 2;
    return base('1.4', '1.4.halb', `${a} ${M} ${b}`, a * b, [`${a} ${M} ${b} = ${a2} ${M} ${b2} = ${fmt(a * b)}`, '(eine Zahl halbieren, die andere verdoppeln)'], [
      part(`${a} ${D} 2`, a2),
      part(`${b} ${M} 2`, b2),
      part(`${a2} ${M} ${b2}`, a * b)
    ]);
  }, T3)
];

// ---------- 1.5 – 1.7 ----------

const items15: ItemDef[] = [
  sub('1.5', 'rund', 'Mal runde Zahl', '1.5-leicht', 0, (rng, tier) => {
    const a = twoByTier(rng, tier);
    const z = oneByTier(rng, tier);
    const b = z * 10;
    return base('1.5', '1.5.rund', `${a} ${M} ${b}`, a * b, [`${a} ${M} ${b} = ${a} ${M} ${z} ${M} 10 = ${a * z} ${M} 10 = ${fmt(a * b)}`], [
      part(`${a} ${M} ${z}`, a * z),
      part(`${a * z} ${M} 10`, a * b)
    ]);
  }, T3),
  sub('1.5', 'teen', 'Mal 11 bis 19', '1.5-leicht', 0, (rng, tier) => {
    const a = twoByTier(rng, tier);
    let b: number;
    do b = tier === 0 ? rng.int(12, 14) : tier === 1 ? rng.int(12, 19) : rng.int(15, 19);
    while (b === 15 && tier === 1 && rng.chance(0.5));
    const s = splitSecond(a, b);
    return base('1.5', '1.5.teen', `${a} ${M} ${b}`, a * b, s.steps, s.parts);
  }, T3)
];

const items16: ItemDef[] = [
  sub('1.6', 'kleine-einer', 'Kleine Einer', '1.6-kleine-einer', 0, (rng, tier) => {
    const a = twoByTier(rng, tier);
    const b = oneByTier(rng, tier) * 10 + rng.int(1, 3);
    const s = splitSecond(a, b);
    return base('1.6', '1.6.kleine-einer', `${a} ${M} ${b}`, a * b, s.steps, s.parts);
  }, T3)
];

const items17: ItemDef[] = [
  sub('1.7', 'zerlegen', 'Zerlegen', '1.7-zerlegen', 0, (rng, tier) => {
    const a = twoByTier(rng, tier);
    const b = oneByTier(rng, tier) * 10 + rng.int(4, 7);
    const s = splitSecond(a, b);
    return base('1.7', '1.7.zerlegen', `${a} ${M} ${b}`, a * b, s.steps, s.parts);
  }, T3),
  sub('1.7', 'nahe-rund', 'Nahe an runder Zahl', '1.7-nahe-rund', 1, (rng, tier) => {
    const k = tier === 0 ? 1 : rng.pick([1, 2]);
    const round = tier === 0 ? rng.int(3, 5) * 10 : rng.int(3, 9) * 10;
    const a = round - k;
    const b = twoByTier(rng, tier);
    const big = round * b;
    const minus = k * b;
    const prompt = rng.chance(0.5) ? `${a} ${M} ${b}` : `${b} ${M} ${a}`;
    return base('1.7', '1.7.nahe-rund', prompt, a * b, [`${a} ${M} ${b} = ${round} ${M} ${b} ${MINUS} ${k === 1 ? '' : k + ' ' + M + ' '}${b}`, `= ${fmt(big)} ${MINUS} ${minus} = ${fmt(a * b)}`], [
      part(`${round} ${M} ${b}`, big),
      part(`${k} ${M} ${b}`, minus),
      part(`${fmt(big)} ${MINUS} ${minus}`, a * b)
    ]);
  }, T3)
];

// ---------- 1.8 Spezialstrukturen ----------

const items18: ItemDef[] = [
  sub('1.8', 'binom', '(a+b)(a−b)', '1.8-binom', 0, (rng, tier) => {
    // leicht: Mitte 20 bis 90, Abstand 1 bis 3; mittel: Abstand bis 6; schwer: Mitte bis 200, Abstand 3 bis 9
    const m = tier === 0 ? rng.pick([15, 20, 25, 30, 40, 50, 60, 70, 80, 90]) : tier === 1 ? rng.int(2, 9) * 10 : rng.pick([30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150, 200]);
    const d = tier === 0 ? rng.int(1, 3) : tier === 1 ? rng.int(1, 6) : rng.int(3, 9);
    const x = m - d;
    const y = m + d;
    const prompt = rng.chance(0.5) ? `${x} ${M} ${y}` : `${y} ${M} ${x}`;
    return base('1.8', '1.8.binom', prompt, x * y, [`${x} ${M} ${y} = (${m} ${MINUS} ${d})(${m} + ${d}) = ${m}² ${MINUS} ${d}²`, `= ${fmt(m * m)} ${MINUS} ${d * d} = ${fmt(x * y)}`], [
      part(`${m}²`, m * m),
      part(`${d}²`, d * d),
      part(`${fmt(m * m)} ${MINUS} ${d * d}`, x * y)
    ]);
  }, T3),
  sub('1.8', 'ohne', 'Ähnlich, ohne Trick', '1.8-binom', 0, (rng, tier) => {
    // sieht aus wie ein Trick, ist aber keiner (47·52 neben 47·53)
    const kind = rng.int(0, 2);
    let x: number, y: number;
    if (kind === 0) {
      const m = tier === 0 ? rng.int(3, 5) * 10 : tier === 1 ? rng.int(3, 8) * 10 : rng.pick([60, 70, 80, 90, 100]);
      const d = rng.int(1, 4);
      x = m - d;
      y = m + d + 1;
    } else if (kind === 1) {
      const t = tier === 0 ? rng.int(2, 4) : tier === 1 ? rng.int(2, 8) : rng.int(5, 9);
      const u = rng.int(1, 8);
      x = t * 10 + u;
      y = t * 10 + ((11 - u) % 10 || 1);
      if (u + (y % 10) === 10) y++;
      if (y === x) y++; // sonst entsteht ein Quadrat statt eines Produkts
    } else {
      // nicht 31 bis 69 und nicht 91 bis 109: dort passt der Trick „Quadrate um 50 und 100“
      x = rng.pick(tier === 0 ? [26, 27, 28, 29] : tier === 1 ? [26, 27, 28, 29, 71, 72, 73, 74] : [76, 77, 78, 82, 83, 84, 86, 87, 88]);
      y = x;
    }
    const s = splitSecond(x, y);
    const prompt = x === y ? `${x}²` : `${x} ${M} ${y}`;
    return base('1.8', '1.8.ohne', prompt, x * y, ['Kein Trick passt genau, also zerlegen:', ...s.steps], s.parts);
  }, T3),
  sub('1.8', 'quadrat-5', 'Quadrate mit Endziffer 5', '1.8-quadrat-5', 1, (rng, tier) => {
    // leicht: 15² bis 55², mittel: 65² bis 125², schwer: 105² bis 195² oder Kommazahlen wie 4,5²
    if (tier === 2 && rng.chance(0.4)) {
      const t = rng.int(1, 9);
      const head = t * (t + 1);
      const res = r(100 * head + 25, 100);
      const n = `${t},5`;
      return base('1.8', '1.8.quadrat-5', `${n}²`, res, [`${n}²: ${t} ${M} ${t + 1} = ${head}, dann ,25 anhängen`, `= ${fmt(res)}`], [
        part(`${t} ${M} ${t + 1}`, head),
        part(`${head} und ,25 anhängen`, res)
      ]);
    }
    const t = tier === 0 ? rng.int(1, 5) : tier === 1 ? rng.int(6, 12) : rng.int(10, 19);
    const n = t * 10 + 5;
    const head = t * (t + 1);
    return base('1.8', '1.8.quadrat-5', `${n}²`, n * n, [`${n}²: ${t} ${M} ${t + 1} = ${head}, dann 25 anhängen`, `= ${fmt(n * n)}`], [
      part(`${t} ${M} ${t + 1}`, head),
      part(`${head} und 25 anhängen`, n * n)
    ]);
  }, T3),
  sub('1.8', 'um-50', 'Quadrate um 50 und 100', '1.8-um-50', 2, (rng, tier) => {
    // leicht: 45² bis 55², mittel: 38² bis 62², schwer: 31² bis 69² oder 91² bis 109²
    const hundred = tier === 2 && rng.chance(0.5);
    let a: number;
    do a = hundred ? rng.int(-9, 9) : tier === 0 ? rng.int(-5, 5) : tier === 1 ? rng.int(-12, 12) : rng.int(-19, 19);
    while (a === 0 || Math.abs(a) === 10 || (tier === 2 && !hundred && Math.abs(a) < 6));
    const c = hundred ? 100 : 50;
    const n = c + a;
    const mid = 2 * c * Math.abs(a);
    const sign = a > 0 ? '+' : MINUS;
    return base('1.8', '1.8.um-50', `${n}²`, n * n, [`${n}² = (${c} ${sign} ${Math.abs(a)})² = ${fmt(c * c)} ${sign} ${fmt(mid)} + ${a * a}`, `= ${fmt(n * n)}`], [
      part(`${2 * c} ${M} ${Math.abs(a)}`, mid),
      part(`${fmt(c * c)} ${sign} ${fmt(mid)} + ${a * a}`, n * n)
    ]);
  }, T3),
  sub('1.8', 'zehner', 'Gleiche Zehner, Einer ergeben 10', '1.8-zehner', 3, (rng, tier) => {
    // leicht: Zehner 1 bis 5, mittel: 2 bis 9, schwer: 6 bis 9 oder dreistellig (103·107)
    const t = tier === 0 ? rng.int(1, 5) : tier === 1 ? rng.int(2, 9) : rng.chance(0.3) ? rng.int(6, 9) : rng.int(10, 19);
    let u: number;
    do u = rng.int(1, 9);
    while (u === 5);
    const x = t * 10 + u;
    const y = t * 10 + (10 - u);
    const head = t * (t + 1);
    const tail = u * (10 - u);
    const tailText = String(tail).padStart(2, '0');
    return base('1.8', '1.8.zehner', `${x} ${M} ${y}`, x * y, [`${x} ${M} ${y}: ${t} ${M} ${t + 1} = ${head}, ${u} ${M} ${10 - u} = ${tailText}`, `→ ${fmt(x * y)}`], [
      part(`${t} ${M} ${t + 1}`, head),
      part(`${u} ${M} ${10 - u}`, tail),
      part(`zusammen`, x * y)
    ]);
  }, T3)
];

// ---------- 1.A Plus/Minus ----------

const items1A: ItemDef[] = [
  sub('1.A', 'plus', 'Plus mit Übergang', '1.A-plus', 0, (rng, tier) => {
    // leicht: zweistellig + zweistellig, mittel: dreistellig + zweistellig, schwer: dreistellig + dreistellig
    let a: number, b: number;
    do {
      if (tier === 0) {
        a = rng.int(23, 89);
        b = rng.int(13, 89);
      } else {
        a = rng.int(112, 789);
        b = tier === 1 ? rng.int(13, 89) : rng.int(112, 389);
      }
    } while (a % 10 + (b % 10) < 10 || b % 10 === 0);
    const up = Math.ceil(b / 10) * 10;
    const k = up - b;
    return base('1.A', '1.A.plus', `${a} + ${b}`, a + b, [`${a} + ${b} = ${a} + ${up} ${MINUS} ${k}`, `= ${a + up} ${MINUS} ${k} = ${a + b}`], [
      part(`${a} + ${up}`, a + up),
      part(`${a + up} ${MINUS} ${k}`, a + b)
    ]);
  }, T3),
  sub('1.A', 'minus', 'Minus mit Übergang', '1.A-minus', 1, (rng, tier) => {
    // leicht: zweistellig − zweistellig, mittel: dreistellig − zweistellig, schwer: dreistellig − dreistellig
    let a: number, b: number;
    do {
      if (tier === 0) {
        a = rng.int(31, 98);
        b = rng.int(12, a - 5);
      } else {
        a = rng.int(201, 950);
        b = tier === 1 ? rng.int(13, 89) : rng.int(112, a - 20);
      }
    } while (a % 10 >= b % 10 || b % 10 === 0);
    const up = Math.ceil(b / 10) * 10;
    const k = up - b;
    return base('1.A', '1.A.minus', `${a} ${MINUS} ${b}`, a - b, [`${a} ${MINUS} ${b} = ${a} ${MINUS} ${up} + ${k}`, `= ${a - up} + ${k} = ${a - b}`], [
      part(`${a} ${MINUS} ${up}`, a - up),
      part(`${a - up} + ${k}`, a - b)
    ]);
  }, T3)
];

// ---------- 1.B Kommazahlen ----------

const dec = (n: number, places: number): Rational => r(n, 10 ** places);

const items1B: ItemDef[] = [
  sub('1.B', 'plusminus', 'Plus und Minus mit Komma', '1.B-plusminus', 0, (rng, tier) => {
    // leicht: gleich viele Kommastellen, mittel: gemischt, schwer: meist verschieden viele
    const mixedPlaces = tier === 0 ? 0 : tier === 1 ? 0.5 : 0.8;
    let x: Rational, y: Rational;
    do {
      x = dec(rng.int(11, 99), 1);
      y = rng.chance(mixedPlaces) ? dec(rng.int(101, 899), 2) : dec(rng.int(11, 99), 1);
    } while (x.d === 1 || y.d === 1 || x.n * y.d === y.n * x.d);
    const plus = rng.chance(0.5);
    let a = x,
      b = y;
    if (!plus && a.n / a.d < b.n / b.d) [a, b] = [b, a];
    const res = plus ? add(a, b) : add(a, r(-b.n, b.d));
    const op = plus ? '+' : MINUS;
    return base('1.B', '1.B.plusminus', `${fmt(a)} ${op} ${fmt(b)}`, res, [`Komma unter Komma: ${fmt(a)} ${op} ${fmt(b)} = ${fmt(res)}`], [part(`${fmt(a)} ${op} ${fmt(b)}`, res)]);
  }, T3),
  sub('1.B', 'mal', 'Mal mit Komma', '1.B-mal', 1, (rng, tier) => {
    // leicht: Kommazahl mal ganze Zahl, mittel: auch zwei Kommazahlen, schwer: zweistellig mit Komma mal Kommazahl
    let xInt: number, px: number, yInt: number, py: number;
    if (tier === 0) {
      xInt = rng.chance(0.5) ? rng.int(2, 9) : rng.int(11, 19);
      px = 1;
      yInt = rng.int(2, 9);
      py = 0;
    } else if (tier === 1) {
      const both = rng.chance(0.5);
      xInt = both ? rng.int(2, 9) : twoDigit(rng, 11, 49);
      px = 1;
      yInt = rng.int(2, 9);
      py = both ? 1 : 0;
    } else if (rng.chance(0.6)) {
      xInt = twoDigit(rng, 11, 99);
      px = 1;
      yInt = rng.int(2, 9);
      py = 1;
    } else {
      xInt = twoDigit(rng, 101, 999);
      px = 2;
      yInt = rng.int(3, 9);
      py = 0;
    }
    const x = dec(xInt, px);
    const y = dec(yInt, py);
    const places = px + py;
    const plain = xInt * yInt;
    const res = dec(plain, places);
    return base('1.B', '1.B.mal', `${fmt(x)} ${M} ${fmt(y)}`, res, [`Ohne Komma: ${xInt} ${M} ${yInt} = ${plain}`, `${places === 1 ? 'Eine Kommastelle' : places === 2 ? 'Zwei Kommastellen' : 'Drei Kommastellen'}, also ${fmt(res)}`], [
      part(`${xInt} ${M} ${yInt}`, plain),
      part(`mit ${places} Kommastelle${places > 1 ? 'n' : ''}`, res)
    ]);
  }, T3),
  sub('1.B', 'geteilt', 'Geteilt durch Kommazahl', '1.B-geteilt', 2, (rng, tier) => {
    if (tier === 0) {
      // ÷ 0,1, ÷ 0,2, ÷ 0,5 und ÷ 0,4 mit ganzer Zahl vorne
      const k = rng.pick([1, 2, 5, 4]);
      const n = k === 4 ? 2 * rng.int(1, 15) : rng.int(2, 30);
      const q = (n * 10) / k;
      return base('1.B', '1.B.geteilt', `${n} ${D} ${fmt(dec(k, 1))}`, q, [`Beide Zahlen mal 10: ${fmt(n * 10)} ${D} ${k} = ${fmt(q)}`], [part(`${fmt(n * 10)} ${D} ${k}`, q)]);
    }
    if (tier === 2 && rng.chance(0.5)) {
      // zwei Nachkommastellen im Teiler: beide mal 100
      const m = rng.pick([4, 5, 8, 12, 15, 16, 25, 75]);
      let q: number;
      do q = rng.int(3, 60);
      while ((q * m) % 10 === 0 && rng.chance(0.7));
      const d = dec(m, 2);
      const dividend = r(q * m, 100);
      return base('1.B', '1.B.geteilt', `${fmt(dividend)} ${D} ${fmt(d)}`, q, [`Beide Zahlen mal 100: ${fmt(q * m)} ${D} ${m} = ${q}`], [part(`${fmt(q * m)} ${D} ${m}`, q)]);
    }
    const k = tier === 1 ? rng.int(2, 9) : rng.pick([3, 6, 7, 8, 9, 12, 15, 25]);
    const d = dec(k, 1);
    const q = rng.int(2, 40) * (rng.chance(0.3) ? 1 : 5);
    const dividend = r(q * k, 10);
    const shifted = r(q * k);
    return base('1.B', '1.B.geteilt', `${fmt(dividend)} ${D} ${fmt(d)}`, q, [`Beide Zahlen mal 10: ${fmt(shifted)} ${D} ${k} = ${q}`], [part(`${fmt(shifted)} ${D} ${k}`, q)]);
  }, T3)
];

// ---------- 1.C Division ----------

const items1C: ItemDef[] = [
  sub('1.C', 'zerlegen', 'Dreistellig geteilt durch einstellig', '1.C-zerlegen', 0, (rng, tier) => {
    let d: number, q: number;
    do {
      d = tier === 0 ? rng.int(3, 5) : tier === 1 ? rng.int(3, 9) : rng.int(6, 9);
      q = tier === 2 ? twoDigit(rng, 31, 99) : twoDigit(rng, 12, 99);
    } while (q * d < 100);
    const n = q * d;
    const t = Math.floor(q / 10) * 10;
    const big = t * d;
    const rest = n - big;
    return base('1.C', '1.C.zerlegen', `${n} ${D} ${d}`, q, [`${n} = ${big} + ${rest}`, `${big} ${D} ${d} = ${t}, ${rest} ${D} ${d} = ${q - t}, zusammen ${q}`], [
      part(`${big} ${D} ${d}`, t),
      part(`${rest} ${D} ${d}`, q - t),
      part(`${t} + ${q - t}`, q)
    ]);
  }, T3),
  sub('1.C', 'rest', 'Mit Rest als Kommazahl', '1.C-rest', 1, (rng, tier) => {
    let d: number, n: number;
    do {
      d = rng.pick(tier === 0 ? [2, 4, 5] : tier === 1 ? [2, 4, 5, 8] : [4, 8]);
      n = tier === 0 ? rng.int(101, 399) : rng.int(101, 999);
    } while (n % d === 0);
    const q = Math.floor(n / d);
    const rem = n - q * d;
    const res = r(n, d);
    return base('1.C', '1.C.rest', `${n} ${D} ${d}`, res, [`${n} ${D} ${d} = ${q} Rest ${rem}`, `Rest ${rem}/${d} = ${fmt(r(rem, d))}, also ${fmt(res)}`], [
      part(`${n} ${D} ${d} (ganze Zahl ohne Rest)`, q),
      part(`${rem} ${D} ${d}`, r(rem, d)),
      part(`zusammen`, res)
    ]);
  }, T3)
];

// ---------- Level ----------

export const stage1: Level[] = [
  {
    id: '1.1',
    stage: 1,
    name: 'Kleines Einmaleins',
    unlockAfter: [],
    threshold: 0.92,
    targetMs: 3000,
    items: facts11,
    cards: [
      {
        id: '1.1-leicht',
        title: 'Die leichten Reihen zuerst',
        lines: ['×10: Null anhängen. 7·10 = 70', '×2: verdoppeln. 2·8 = 8 + 8 = 16', '×5: die Hälfte von ×10. 5·7 = 70 ÷ 2 = 35', 'Tauschen spart die Hälfte: 7·8 = 8·7'],
        example: '1.1:5x7'
      },
      {
        id: '1.1-verdoppeln',
        title: '×4 und ×8 durch Verdoppeln',
        lines: ['×4 = zweimal verdoppeln:', '4·7: 14 → 28', '×8 = dreimal verdoppeln:', '8·7: 14 → 28 → 56'],
        example: '1.1:8x7'
      },
      {
        id: '1.1-neun',
        title: '×9 = ×10 minus die Zahl',
        lines: ['9·7 = 70 − 7 = 63', 'Probe: Die Ziffern ergeben zusammen 9 (6 + 3).'],
        example: '1.1:9x7'
      },
      {
        id: '1.1-anker',
        title: 'Von Ankern ableiten',
        lines: ['Quadrate auswendig: 6·6 = 36, 7·7 = 49', 'Nachbar vom Quadrat: 6·7 = 6·6 + 6 = 42', '×3 = ×2 plus einmal: 3·7 = 14 + 7 = 21', '×6 = ×5 plus einmal: 6·3 = 15 + 3 = 18'],
        example: '1.1:6x7'
      }
    ]
  },
  {
    id: '1.2',
    stage: 1,
    name: 'Großes Einmaleins & Quadrate',
    unlockAfter: ['1.1'],
    threshold: 0.92,
    targetMs: 8000,
    items: items12,
    cards: [
      { id: '1.2-zerlegen', title: 'Zehner und Einer getrennt', lines: ['14·7 = 10·7 + 4·7', '= 70 + 28 = 98'], example: '1.2:14x7' },
      {
        id: '1.2-quadrate',
        title: 'Quadrate bis 25',
        lines: ['Quadrate bis 25² auswendig lernen.', 'Zum Herleiten: (10 + a)² = 100 + 20·a + a²', '17² = 100 + 140 + 49 = 289', 'Sie sind Bausteine für spätere Tricks.'],
        example: '1.2:q17'
      }
    ]
  },
  {
    id: '1.3',
    stage: 1,
    name: 'Zweistellig × einstellig',
    unlockAfter: ['1.2'],
    threshold: 0.92,
    targetMs: 8000,
    items: items13,
    cards: [{ id: '1.3-zerlegen', title: 'Zerlegen, von links rechnen', lines: ['47·6 = 40·6 + 7·6', '= 240 + 42 = 282', 'Zuerst die Zehner, dann die Einer.'], example: '1.3.zerlegen' }]
  },
  {
    id: '1.4',
    stage: 1,
    name: 'Rechentricks',
    unlockAfter: ['1.3'],
    threshold: 0.92,
    targetMs: 8000,
    items: items14,
    cards: [
      { id: '1.4-x5', title: 'Mal 5', lines: ['Mal 5 = mal 10, dann halbieren.', '68·5 = 680 ÷ 2 = 340', 'Auch ungerade: 47·5 = 470 ÷ 2 = 235', 'Nicht jede Aufgabe hat einen Trick: erst prüfen.'], example: '1.4.x5' },
      { id: '1.4-x25', title: 'Mal 25', lines: ['Mal 25 = mal 100, dann durch 4.', '36·25 = 3600 ÷ 4 = 900'], example: '1.4.x25' },
      { id: '1.4-x9', title: 'Mal 9', lines: ['Mal 9 = mal 10 minus die Zahl.', '47·9 = 470 − 47 = 423'], example: '1.4.x9' },
      {
        id: '1.4-x11',
        title: 'Mal 11',
        lines: ['Ziffern nach außen, Summe in die Mitte: 53·11 = 583', 'Ist die Summe zweistellig, Eins nach vorn übertragen:', '78·11: 7 + 8 = 15 → 858'],
        example: '1.4.x11'
      },
      { id: '1.4-halb', title: 'Verdoppeln und Halbieren', lines: ['Eine Zahl halbieren, die andere verdoppeln.', '16·35 = 8·70 = 560'], example: '1.4.halb' }
    ]
  },
  {
    id: '1.5',
    stage: 1,
    name: 'Zweistellig × zweistellig, leicht',
    unlockAfter: ['1.4'],
    threshold: 0.92,
    targetMs: 25000,
    items: items15,
    cards: [{ id: '1.5-leicht', title: 'Runde Zahl oder 11 bis 19', lines: ['37·20 = 37·2·10 = 740', '23·14 = 23·10 + 23·4 = 230 + 92 = 322'], example: '1.5.teen' }]
  },
  {
    id: '1.6',
    stage: 1,
    name: 'Zweistellig × zweistellig, kleine Einer',
    unlockAfter: ['1.5'],
    threshold: 0.92,
    targetMs: 25000,
    items: items16,
    cards: [{ id: '1.6-kleine-einer', title: 'Zehner, dann kleine Einer', lines: ['41·23 = 41·20 + 41·3', '= 820 + 123 = 943'], example: '1.6.kleine-einer' }]
  },
  {
    id: '1.7',
    stage: 1,
    name: 'Zweistellig × zweistellig, allgemein',
    unlockAfter: ['1.6'],
    threshold: 0.9,
    targetMs: 25000,
    items: items17,
    cards: [
      { id: '1.7-zerlegen', title: 'Zerlegen', lines: ['34·27 = 34·20 + 34·7', '= 680 + 238 = 918'], example: '1.7.zerlegen' },
      { id: '1.7-nahe-rund', title: 'Nahe an runder Zahl', lines: ['49·23 = 50·23 − 23', '= 1150 − 23 = 1127'], example: '1.7.nahe-rund' }
    ]
  },
  {
    id: '1.8',
    stage: 1,
    name: 'Spezialstrukturen',
    unlockAfter: ['1.7'],
    threshold: 0.9,
    targetMs: 25000,
    items: items18,
    cards: [
      { id: '1.8-binom', title: '(a + b)(a − b)', lines: ['Gleicher Abstand zur runden Mitte:', '47·53 = 50² − 3² = 2500 − 9 = 2491', 'Aber 47·52 passt nicht: genau hinsehen.'], example: '1.8.binom' },
      { id: '1.8-quadrat-5', title: 'Quadrate mit Endziffer 5', lines: ['35²: 3·4 = 12, dann 25 anhängen', '= 1225', 'Dreistellig genauso: 115²: 11·12 = 132 → 13225', 'Mit Komma: 4,5²: 4·5 = 20 → 20,25'], example: '1.8.quadrat-5' },
      { id: '1.8-um-50', title: 'Quadrate um 50 und 100', lines: ['(50 ± a)² = 2500 ± 100a + a²', '53² = 2500 + 300 + 9 = 2809', '47² = 2500 − 300 + 9 = 2209', 'Um 100: 103² = 10.000 + 600 + 9 = 10.609'], example: '1.8.um-50' },
      {
        id: '1.8-zehner',
        title: 'Gleiche Zehner, Einer ergeben 10',
        lines: ['43·47: 4·5 = 20, 3·7 = 21 → 2021', 'Einer-Produkt einstellig: mit führender Null', '41·49: 20 und 09 → 2009'],
        example: '1.8.zehner'
      }
    ]
  },
  {
    id: '1.A',
    stage: 1,
    name: 'Plus/Minus',
    unlockAfter: ['1.1'],
    threshold: 0.92,
    targetMs: 8000,
    items: items1A,
    cards: [
      { id: '1.A-plus', title: 'Runden und ausgleichen', lines: ['Auf den nächsten Zehner runden, dann ausgleichen:', '67 + 48 = 67 + 50 − 2 = 115', 'Oder erst Zehner, dann Einer:', '67 + 48 = 107 + 8 = 115'], example: '1.A.plus' },
      { id: '1.A-minus', title: 'Minus mit Ausgleich', lines: ['503 − 178 = 503 − 180 + 2', '= 323 + 2 = 325', 'Oder ergänzen: von 178 bis 503.'], example: '1.A.minus' }
    ]
  },
  {
    id: '1.B',
    stage: 1,
    name: 'Kommazahlen',
    unlockAfter: ['1.3'],
    threshold: 0.92,
    targetMs: 8000,
    items: items1B,
    cards: [
      { id: '1.B-plusminus', title: 'Komma unter Komma', lines: ['Fehlende Stellen mit 0 auffüllen:', '4,5 + 2,75 = 4,50 + 2,75 = 7,25', 'Dann rechnen wie mit ganzen Zahlen.'], example: '1.B.plusminus' },
      { id: '1.B-mal', title: 'Kommastellen zählen', lines: ['Ohne Komma rechnen, dann Stellen zählen:', '0,3·0,4: 3·4 = 12, zwei Stellen → 0,12'], example: '1.B.mal' },
      { id: '1.B-geteilt', title: 'Beide Zahlen verschieben', lines: ['Beide Zahlen gleich verschieben, bis der Teiler ganz ist:', '6 ÷ 0,2 = 60 ÷ 2 = 30', 'Merke: ÷ 0,5 ist dasselbe wie × 2.'], example: '1.B.geteilt' }
    ]
  },
  {
    id: '1.C',
    stage: 1,
    name: 'Division',
    unlockAfter: ['1.3'],
    threshold: 0.92,
    targetMs: 8000,
    items: items1C,
    cards: [
      { id: '1.C-zerlegen', title: 'In teilbare Teile zerlegen', lines: ['474 ÷ 6: 474 = 420 + 54', 'also 70 + 9 = 79'], example: '1.C.zerlegen' },
      { id: '1.C-rest', title: 'Rest als Bruch', lines: ['95 ÷ 4 = 23 Rest 3', '= 23 ¾ = 23,75'], example: '1.C.rest' }
    ]
  }
];
