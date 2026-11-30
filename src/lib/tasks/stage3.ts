import { fmt, mul, r, roundTo } from '../math/rational';
import type { Rng } from '../math/rng';
import { base, D, M, part, twoDigit } from './helpers';
import type { ItemDef, Level, Task } from './types';

const LIMIT = 20000;

function sub(key: string, label: string, chunk: number, make: (rng: Rng, tier: number) => Task, tiers?: number): ItemDef {
  return { key: `3.1.${key}`, type: 'subtype', label, card: '3.1-schaetzen', chunk, tiers, make: (rng, tier) => make(rng, tier ?? (tiers ? tiers - 1 : 0)) };
}

/** Drei Stufen: 0 leicht, 1 mittel, 2 schwer. */
const T3 = 3;

const round10 = (n: number) => Math.round(n / 10) * 10;

const items31: ItemDef[] = [
  sub('mal', 'Produkte schätzen', 0, (rng, tier) => {
    // leicht: zweistellig mal einstellig, mittel: zweistellig mal zweistellig, schwer: dreistellig mal zweistellig.
    // Nur Aufgaben, bei denen gegenläufiges Runden auf Zehner innerhalb 7 % landet.
    let a: number, b: number, ra: number, rb: number;
    for (;;) {
      a = tier === 2 ? rng.int(112, 989) : twoDigit(rng, 23, 98);
      b = tier === 0 ? rng.int(3, 9) : twoDigit(rng, 13, 98);
      if (a % 10 === 0) continue;
      if (tier === 0) {
        ra = round10(a);
        rb = b;
        if (Math.abs(ra * rb - a * b) / (a * b) <= 0.07) break;
        continue;
      }
      const opts: [number, number][] = [
        [Math.ceil(a / 10) * 10, Math.floor(b / 10) * 10],
        [Math.floor(a / 10) * 10, Math.ceil(b / 10) * 10]
      ];
      const ok = opts.filter(([x, y]) => y > 0 && Math.abs(x * y - a * b) / (a * b) <= 0.07);
      if (ok.length) {
        ok.sort((p, q) => Math.abs(p[0] * p[1] - a * b) - Math.abs(q[0] * q[1] - a * b));
        [ra, rb] = ok[0];
        break;
      }
    }
    const est = ra * rb;
    return base('3.1', '3.1.mal', `${a} ${M} ${b}`, a * b, [tier === 0 ? `Runden: ≈ ${ra} ${M} ${rb} = ${fmt(est)}` : `Gegenläufig runden: ≈ ${ra} ${M} ${rb} = ${fmt(est)}`, `(genau ${fmt(a * b)})`], [part(`${ra} ${M} ${rb}`, est)], {
      kind: 'estimate',
      timeLimitMs: LIMIT,
      answerText: `≈ ${fmt(a * b)}`,
      note: 'ungefähr'
    });
  }, T3),
  sub('geteilt', 'Quotienten schätzen', 0, (rng, tier) => {
    // leicht: dreistellig durch 2 bis 5 auf die nächste teilbare Zahl, mittel: vierstellig durch 3 bis 9,
    // schwer: fünfstellig durch zweistellige Zahl
    let d: number, n: number, near: number;
    do {
      d = tier === 0 ? rng.int(2, 5) : tier === 1 ? rng.int(3, 9) : rng.pick([12, 15, 16, 18, 24, 25, 32, 35, 45, 48]);
      n = tier === 0 ? rng.int(101, 999) : tier === 1 ? rng.int(1000, 9999) : rng.int(10000, 99999);
      near = tier === 0 ? Math.round(n / d) * d : Math.round(n / d / 10) * 10 * d;
    } while (n % d === 0 || (tier === 2 && n / d < 200));
    const est = near / d;
    const exact = r(n, d);
    return base('3.1', '3.1.geteilt', `${fmt(n)} ${D} ${d}`, exact, [`Auf teilbare Zahl runden: ${fmt(near)} ${D} ${d} = ${fmt(est)}`, `(genau ${fmt(roundTo(exact, 1))})`], [part(`${fmt(near)} ${D} ${d}`, est)], {
      kind: 'estimate',
      timeLimitMs: LIMIT,
      answerText: `≈ ${fmt(roundTo(exact, 1))}`,
      note: 'ungefähr'
    });
  }, T3),
  sub('prozent', 'Prozent schätzen', 0, (rng, tier) => {
    // leicht: runder Grundwert, mittel: Grundwert auf Zehner runden, schwer: vierstellig auf Hunderter runden
    let p: number;
    do p = tier === 0 ? rng.int(6, 29) : tier === 1 ? rng.int(6, 49) : rng.int(6, 89);
    while (p % 5 === 0);
    const g = tier === 0 ? rng.int(10, 49) * 10 : tier === 1 ? rng.int(120, 980) : rng.int(1010, 9890);
    const exact = mul(r(g), r(p, 100));
    const gr = tier === 2 ? Math.round(g / 100) * 100 : round10(g);
    const ten = r(gr, 10);
    const restP = p - 10 * Math.floor(p / 10);
    const tens = Math.floor(p / 10);
    const est = r(gr * p, 100);
    const pieces = [tens >= 1 ? (tens > 1 ? `${tens} · 10 %` : '10 %') : '', restP ? `${restP} %` : ''].filter(Boolean);
    const steps = [`${gr === g ? fmt(g) : `${fmt(g)} ≈ ${fmt(gr)}`}, 10 % davon = ${fmt(ten)}`, `${p} % = ${pieces.join(' + ')} ≈ ${fmt(roundTo(est, 0))}`, `(genau ${fmt(exact)})`];
    return base('3.1', '3.1.prozent', `${p} % von ${fmt(g)}`, exact, steps, [part(`10 % von ${fmt(gr)}`, ten), part(`${p} % von ${fmt(gr)}`, est)], {
      kind: 'estimate',
      timeLimitMs: LIMIT,
      answerText: `≈ ${fmt(roundTo(exact, 1))}`,
      note: 'ungefähr'
    });
  }, T3)
];

export const stage3: Level[] = [
  {
    id: '3.1',
    stage: 3,
    name: 'Schätzen',
    unlockAfter: ['1.B', '1.C'],
    threshold: 0.85,
    targetMs: 10000,
    items: items31,
    cards: [
      {
        id: '3.1-schaetzen',
        title: 'Schätzen',
        lines: ['Innerhalb 10 % gilt als richtig, die Zeit ist kurz.', 'Mal: gegenläufig runden: 49·21 ≈ 50·20 = 1000', 'Geteilt: auf teilbare Zahl runden:', '1873 ÷ 9 → 1890 ÷ 9 = 210'],
        example: '3.1.mal'
      }
    ]
  }
];
