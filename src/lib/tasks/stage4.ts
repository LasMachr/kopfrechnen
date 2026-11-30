// Denken mit Zahlen und HSG-nahe Aufgaben (Kapitel 11 bis 14).
import { add, div, fmt, mul, r, roundTo, sub as rsub, toNumber, type Rational } from '../math/rational';
import type { Rng } from '../math/rng';
import { base, D, fracText, M, MINUS, part, twoDigit } from './helpers';
import type { ItemDef, Level, Task } from './types';

function sub(levelId: string, key: string, label: string, card: string, chunk: number, make: (rng: Rng, tier: number) => Task, tiers?: number): ItemDef {
  return { key: `${levelId}.${key}`, type: 'subtype', label, card, chunk, tiers, make: (rng, tier) => make(rng, tier ?? (tiers ? tiers - 1 : 0)) };
}

const T3 = 3;
const money = (x: Rational) => `${fmt(x)} €`;

// ---------- 3.3 Verhältnisse & Dreisatz ----------

const items33: ItemDef[] = [
  sub('3.3', 'aufteilen', 'Im Verhältnis aufteilen', '3.3-verhaeltnis', 0, (rng, tier) => {
    let parts: number[];
    // Der größte Teil muss eindeutig sein, sonst ist „Größter Anteil?“ unklar (z. B. 3 : 3)
    do parts = tier === 0 ? [rng.int(1, 4), rng.int(2, 5)] : [rng.int(1, 3), rng.int(2, 5), rng.int(3, 7)];
    while (tier < 2 && parts.filter((x) => x === Math.max(...parts)).length > 1);
    const sum = parts.reduce((a, b) => a + b, 0);
    const unit = tier === 2 ? rng.int(2, 9) * 1000 : rng.int(2, 12) * (tier === 0 ? 10 : 100);
    const total = sum * unit;
    const ask = tier === 2 ? rng.int(0, parts.length - 1) : parts.indexOf(Math.max(...parts));
    const askText = tier === 2 ? `Anteil zu „${parts[ask]}“?` : 'Größter Anteil?';
    const res = parts[ask] * unit;
    return base('3.3', '3.3.aufteilen', `${fmt(total)} im Verhältnis ${parts.join(' : ')}. ${askText}`, res, [`${parts.join(' + ')} = ${sum} Teile`, `1 Teil = ${fmt(total)} ${D} ${sum} = ${fmt(unit)}`, `${parts[ask]} Teile = ${fmt(res)}`], [
      part(`${parts.join(' + ')} (Teile)`, sum),
      part(`${fmt(total)} ${D} ${sum}`, unit),
      part(`${parts[ask]} ${M} ${fmt(unit)}`, res)
    ], { mistakes: [{ value: r(total, parts.length), hint: 'Nicht gleich aufteilen: erst die Teile zählen' }] });
  }, T3),
  sub('3.3', 'proportional', 'Dreisatz', '3.3-dreisatz', 1, (rng, tier) => {
    const a = tier === 0 ? rng.pick([2, 4, 5, 10]) : rng.int(2, 9);
    let b: number;
    do b = rng.int(2, tier === 2 ? 15 : 9);
    while (b === a);
    const unitCents = tier === 0 ? rng.int(2, 20) * 50 : rng.int(15, 99) * 10;
    const unit = r(unitCents, 100);
    const pa = mul(unit, r(a));
    const pb = mul(unit, r(b));
    const thing = rng.pick([['kg Äpfel', 'kg'], ['Liter Saft', 'Liter'], ['Hefte', 'Hefte'], ['Tickets', 'Tickets']]);
    return base('3.3', '3.3.proportional', `${a} ${thing[0]} kosten ${money(pa)}. Was kosten ${b} ${thing[1]}?`, pb, [`Auf 1: ${money(pa)} ${D} ${a} = ${money(unit)}`, `Mal ${b}: ${money(pb)}`], [
      part(`${fmt(pa)} ${D} ${a}`, unit),
      part(`${fmt(unit)} ${M} ${b}`, pb)
    ], { note: 'in €' });
  }, T3),
  sub('3.3', 'umgekehrt', 'Umgekehrt proportional', '3.3-dreisatz', 2, (rng, tier) => {
    let a: number, t: number, b: number;
    do {
      a = rng.int(2, tier === 0 ? 6 : 9);
      t = rng.int(2, tier === 0 ? 12 : tier === 1 ? 24 : 40);
      b = rng.int(2, tier === 2 ? 20 : 12);
    } while (b === a || (a * t) % b !== 0);
    const total = a * t;
    const res = total / b;
    const story = rng.pick([
      [`${a} Arbeiter brauchen ${t} Stunden.`, `Wie viele Stunden brauchen ${b} Arbeiter?`, 'Arbeiterstunden'],
      [`Mit ${a} Pumpen ist ein Becken in ${t} Minuten leer.`, `Wie viele Minuten dauert es mit ${b} Pumpen?`, 'Pumpenminuten'],
      [`Ein Vorrat reicht für ${a} Personen ${t} Tage.`, `Wie viele Tage reicht er für ${b} Personen?`, 'Personentage']
    ]);
    return base('3.3', '3.3.umgekehrt', `${story[0]} ${story[1]}`, res, [`Mehr ${story[2].includes('Personen') ? 'Personen' : 'Helfer'} heißt weniger Zeit: ${a} ${M} ${t} = ${total} ${story[2]}`, `${total} ${D} ${b} = ${res}`], [
      part(`${a} ${M} ${t}`, total),
      part(`${total} ${D} ${b}`, res)
    ], { mistakes: [{ value: r(t * b, a), hint: 'Umgekehrt: mehr Helfer, weniger Zeit' }] });
  }, T3)
];

// ---------- 4.4 Durchschnitt ----------

const items44: ItemDef[] = [
  sub('4.4', 'mittel', 'Mittelwert', '4.4-durchschnitt', 0, (rng, tier) => {
    const n = tier === 0 ? 3 : tier === 1 ? 4 : 5;
    let xs: number[];
    let sum: number;
    do {
      xs = Array.from({ length: n }, () => (tier === 2 ? rng.int(12, 98) : rng.int(2, 40)));
      sum = xs.reduce((a, b) => a + b, 0);
    } while ((sum * 2) % n !== 0);
    const res = r(sum, n);
    return base('4.4', '4.4.mittel', `Durchschnitt von ${xs.join(', ')}`, res, [`Summe: ${xs.join(' + ')} = ${sum}`, `${sum} ${D} ${n} = ${fmt(res)}`], [part('Summe', sum), part(`${sum} ${D} ${n}`, res)]);
  }, T3),
  sub('4.4', 'fehlend', 'Fehlender Wert', '4.4-durchschnitt', 1, (rng, tier) => {
    let n: number, avg: Rational, target: Rational, need: Rational, text: string, note: string;
    if (tier === 0 || rng.chance(0.4)) {
      // Noten 1 bis 6 (6 ist die beste), auch halbe Noten
      do {
        n = rng.int(2, 7);
        avg = r(rng.int(7, 11), 2);
        target = add(avg, r(rng.pick([-2, -1, 1, 2]), tier === 0 ? 2 : 10));
        need = rsub(mul(target, r(n + 1)), mul(avg, r(n)));
      } while (toNumber(need) < 1 || toNumber(need) > 6 || (need.d !== 1 && need.d !== 2));
      text = `${n} Noten haben den Schnitt ${fmt(avg)}. Welche Note ergibt den Schnitt ${fmt(target)}?`;
      note = 'Noten von 1 bis 6';
    } else {
      // Punkte von 0 bis 100
      const who = rng.pick(['Tests', 'Spiele', 'Monate', 'Kunden-Umfragen']);
      do {
        n = rng.int(2, 6);
        avg = r(rng.int(50, 90));
        target = add(avg, r(rng.pick([-6, -5, -4, -3, -2, 2, 3, 4, 5, 6])));
        need = rsub(mul(target, r(n + 1)), mul(avg, r(n)));
      } while (toNumber(need) < 0 || toNumber(need) > 100);
      text = `Nach ${n} ${who} liegt der Schnitt bei ${fmt(avg)} Punkten. Wie viele Punkte braucht der nächste für einen Schnitt von ${fmt(target)}?`;
      note = 'Punkte';
    }
    const old = mul(avg, r(n));
    const all = mul(target, r(n + 1));
    return base('4.4', '4.4.fehlend', text, need, [`Mit Summen rechnen: bisher ${n} ${M} ${fmt(avg)} = ${fmt(old)}`, `nachher ${n + 1} ${M} ${fmt(target)} = ${fmt(all)}`, `fehlt ${fmt(all)} ${MINUS} ${fmt(old)} = ${fmt(need)}`], [
      part(`${n} ${M} ${fmt(avg)}`, old),
      part(`${n + 1} ${M} ${fmt(target)}`, all),
      part(`${fmt(all)} ${MINUS} ${fmt(old)}`, need)
    ], { note });
  }, T3),
  sub('4.4', 'gewichtet', 'Gewichteter Durchschnitt', '4.4-gewichtet', 2, (rng) => {
    let na: number, nb: number, a: Rational, b: Rational, res: Rational;
    do {
      na = rng.int(1, 6) * 5;
      nb = rng.int(1, 6) * 5;
      a = r(rng.int(7, 11), 2);
      b = r(rng.int(7, 11), 2);
      res = div(add(mul(a, r(na)), mul(b, r(nb))), r(na + nb));
    } while (na === nb || a.n * b.d === b.n * a.d || res.d > 20 || ![1, 2, 4, 5, 10, 20].includes(res.d));
    const sa = mul(a, r(na));
    const sb = mul(b, r(nb));
    return base('4.4', '4.4.gewichtet', `Gruppe A: ${na} Personen, Schnitt ${fmt(a)}. Gruppe B: ${nb} Personen, Schnitt ${fmt(b)}. Gesamtschnitt?`, res, [`Summen: ${na} ${M} ${fmt(a)} = ${fmt(sa)}, ${nb} ${M} ${fmt(b)} = ${fmt(sb)}`, `${fmt(add(sa, sb))} ${D} ${na + nb} = ${fmt(res)}`], [
      part(`${na} ${M} ${fmt(a)}`, sa),
      part(`${nb} ${M} ${fmt(b)}`, sb),
      part(`${fmt(add(sa, sb))} ${D} ${na + nb}`, res)
    ], { mistakes: [{ value: div(add(a, b), r(2)), hint: 'Nicht einfach die beiden Schnitte mitteln: die Gruppengröße zählt' }] });
  })
];

// ---------- 3.4 Zahlenreihen ----------

function series(start: number, n: number, step: (x: number, i: number) => number): number[] {
  const xs = [start];
  for (let i = 1; i < n; i++) xs.push(step(xs[i - 1], i));
  return xs;
}

const items34: ItemDef[] = [
  sub('3.4', 'plus', 'Reihen mit Differenzen', '3.4-reihen', 0, (rng, tier) => {
    let xs: number[], rule: string;
    if (tier === 0) {
      const d = rng.int(3, 15) * (rng.chance(0.25) ? -1 : 1);
      xs = series(rng.int(d < 0 ? Math.max(60, 5 * -d + 1) : 2, d < 0 ? 99 : 30), 6, (x) => x + d);
      rule = `immer ${d > 0 ? '+' : MINUS}${Math.abs(d)}`;
    } else if (tier === 1) {
      const d0 = rng.int(1, 5);
      const dd = rng.int(1, 3);
      xs = series(rng.int(1, 20), 6, (x, i) => x + d0 + dd * (i - 1));
      rule = `Differenzen wachsen um ${dd}: +${d0}, +${d0 + dd}, +${d0 + 2 * dd}, …`;
    } else {
      const a = rng.int(2, 9);
      const b = rng.int(2, 9);
      xs = series(rng.int(30, 60), 7, (x, i) => (i % 2 ? x + a : x - b));
      if (a === b) xs = series(xs[0], 7, (x, i) => (i % 2 ? x + a + 1 : x - b));
      const a2 = xs[1] - xs[0];
      rule = `abwechselnd +${a2} und ${MINUS}${xs[1] - xs[2]}`;
    }
    const shown = xs.slice(0, -1);
    const res = xs[xs.length - 1];
    return base('3.4', '3.4.plus', `${shown.join(', ')}, ?`, res, [`Differenzen ansehen: ${rule}`, `nächste Zahl: ${res}`], [part('Differenz zur nächsten Zahl', res - shown[shown.length - 1]), part('nächste Zahl', res)], { needsMinus: res < 0 });
  }, T3),
  sub('3.4', 'mal', 'Reihen mit Faktoren', '3.4-reihen', 1, (rng, tier) => {
    let xs: number[], rule: string;
    if (tier === 0) {
      const f = rng.pick([2, 3]);
      xs = series(rng.int(1, 5), 6, (x) => x * f);
      rule = `immer ${M}${f}`;
    } else if (tier === 1) {
      const f = 2;
      const c = rng.pick([1, -1, 2]);
      xs = series(rng.int(2, 6), 6, (x) => x * f + c);
      rule = `${M}2, dann ${c > 0 ? '+' : MINUS}${Math.abs(c)}`;
    } else {
      const f = rng.int(2, 3);
      const c = rng.int(1, 4);
      xs = series(rng.int(1, 4), 6, (x, i) => (i % 2 ? x * f : x + c));
      rule = `abwechselnd ${M}${f} und +${c}`;
    }
    const shown = xs.slice(0, -1);
    const res = xs[xs.length - 1];
    const prev = shown[shown.length - 1];
    return base('3.4', '3.4.mal', `${shown.join(', ')}, ?`, res, ['Wachsen die Abstände stark? Dann Quotienten prüfen.', `Regel: ${rule}`, `nächste Zahl: ${fmt(res)}`], [part(`aus ${prev} wird`, res)]);
  }, T3),
  sub('3.4', 'quadrat', 'Quadrat- und Primzahlen', '3.4-besondere', 2, (rng) => {
    const kind = rng.int(0, 2);
    let xs: number[], rule: string;
    if (kind === 0) {
      const s = rng.int(1, 6);
      xs = Array.from({ length: 6 }, (_, i) => (s + i) ** 2);
      rule = `Quadratzahlen: ${s}², ${s + 1}², …`;
    } else if (kind === 1) {
      const primes = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43];
      // nicht ab 11: 11, 13, 17, 19, 23 ginge auch als „abwechselnd +2, +4“ weiter (25)
      let s: number;
      do s = rng.int(0, primes.length - 6);
      while (s === 4);
      xs = primes.slice(s, s + 6);
      rule = 'Primzahlen der Reihe nach';
    } else {
      const s = rng.int(1, 5);
      const c = rng.pick([1, -1]);
      xs = Array.from({ length: 6 }, (_, i) => (s + i) ** 2 + c);
      rule = `Quadratzahlen ${c > 0 ? '+' : MINUS} 1`;
    }
    const shown = xs.slice(0, -1);
    const res = xs[xs.length - 1];
    return base('3.4', '3.4.quadrat', `${shown.join(', ')}, ?`, res, ['Weder Differenz noch Faktor? Dann an Quadrat- und Primzahlen denken.', `Regel: ${rule}`, `nächste Zahl: ${res}`], [part('nächste Zahl', res)]);
  })
];

// ---------- 3.2 Plausibilität ----------

const CHOICES = ['Stimmt', 'Stimmt nicht'];
const digitSum = (n: number): number => String(Math.abs(n)).split('').reduce((a, c) => a + Number(c), 0);
const nineRest = (n: number) => n % 9;

const items32: ItemDef[] = [
  sub('3.2', 'mal', 'Produkte prüfen', '3.2-proben', 0, (rng, tier) => {
    const a = twoDigit(rng, 13, 98);
    const b = twoDigit(rng, 13, 98);
    const p = a * b;
    const right = rng.chance(0.45);
    let claim = p;
    let why: string;
    if (right) why = `Endziffer ${(a % 10) * (b % 10) % 10}, Überschlag und Neunerprobe passen. ${a} ${M} ${b} = ${p}`;
    else {
      // leicht: Endziffer falsch; mittel: Überschlag zeigt es; schwer: nur die Neunerprobe
      let kind = tier === 0 ? 0 : tier === 1 ? rng.int(0, 1) : 2;
      const est = Math.round(a / 10) * 10 * Math.round(b / 10) * 10;
      let far = 0;
      if (kind === 1) {
        // Die falsche Zahl muss deutlich weiter vom Überschlag weg liegen als das echte Ergebnis, sonst lügt die Begründung.
        for (let i = 0; i < 20 && !far; i++) {
          const c = p + rng.pick([1, -1]) * rng.int(3, 6) * 100;
          if (c > 0 && Math.abs(c - est) >= Math.abs(p - est) + 250) far = c;
        }
        if (!far) kind = 0;
      }
      if (kind === 0) {
        claim = p + rng.pick([1, 2, 3, -1, -2, -3]);
        why = `Endziffer: ${a % 10} ${M} ${b % 10} endet auf ${(a % 10) * (b % 10) % 10}, nicht auf ${Math.abs(claim) % 10}`;
      } else if (kind === 1) {
        claim = far;
        const ra = Math.round(a / 10) * 10;
        const rb = Math.round(b / 10) * 10;
        why = `Überschlag: ${ra} ${M} ${rb} = ${ra * rb}, ${claim} liegt zu weit weg (genau ${p})`;
      } else {
        claim = p + rng.pick([10, -10, 20, -20]);
        why = `Neunerprobe: Quersummen ${digitSum(a)} und ${digitSum(b)}, Rest ${nineRest(a)} ${M} ${nineRest(b)} → ${nineRest(nineRest(a) * nineRest(b))}. ${claim} hat Rest ${nineRest(claim)} (genau ${p})`;
      }
    }
    const ra = Math.round(a / 10) * 10;
    const rb = Math.round(b / 10) * 10;
    return base('3.2', '3.2.mal', `${a} ${M} ${b} = ${claim}?`, right ? 0 : 1, [why], [part(`Endziffer von ${a % 10} ${M} ${b % 10}`, ((a % 10) * (b % 10)) % 10), part(`Überschlag ${ra} ${M} ${rb}`, ra * rb)], { choices: CHOICES, answerText: CHOICES[right ? 0 : 1] });
  }, T3),
  sub('3.2', 'prozent', 'Prozent prüfen', '3.2-proben', 1, (rng) => {
    const pct = rng.pick([12, 15, 18, 22, 35, 45]);
    const g = rng.int(12, 98) * 10;
    const w = r(g * pct, 100);
    const right = rng.chance(0.45);
    let claim = w;
    while (!right && claim.n * w.d === w.n * claim.d) claim = rng.chance(0.5) ? mul(w, r(10)) : r(Math.round((g * (pct + rng.pick([-5, 5, 10]))) / 100));
    const ten = r(g, 10);
    return base('3.2', '3.2.prozent', `${pct} % von ${g} = ${fmt(claim)}?`, right ? 0 : 1, [`10 % von ${g} = ${fmt(ten)}, also liegt ${pct} % bei etwa ${fmt(roundTo(mul(ten, r(pct, 10)), 0))}`, `genau ${fmt(w)}`], [part(`10 % von ${g}`, ten)], {
      choices: CHOICES,
      answerText: CHOICES[right ? 0 : 1]
    });
  })
];

// ---------- 4.3 Mini-Tabellen ----------

const MONTHS = ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sep.', 'Okt.', 'Nov.', 'Dez.'];

function salesTable(rng: Rng, rows: number): { names: string[]; values: number[] } {
  const s = rng.int(0, 12 - rows);
  return { names: MONTHS.slice(s, s + rows), values: Array.from({ length: rows }, () => rng.int(20, 120)) };
}

const items43: ItemDef[] = [
  sub('4.3', 'veraenderung', 'Veränderung aus der Tabelle', '4.3-tabelle', 0, (rng, tier) => {
    let t: { names: string[]; values: number[] }, i: number, j: number, exact: number;
    do {
      t = salesTable(rng, tier === 0 ? 3 : 4);
      i = rng.int(0, t.values.length - 2);
      j = tier === 2 ? rng.int(i + 1, t.values.length - 1) : i + 1;
      exact = ((t.values[j] - t.values[i]) / t.values[i]) * 100;
    } while (t.values[i] === t.values[j] || Math.abs(Math.abs(exact % 1) - 0.5) < 0.08);
    const a = t.values[i];
    const b = t.values[j];
    const res = roundTo(div(r((b - a) * 100), r(a)), 0);
    return base('4.3', '4.3.veraenderung', `Veränderung von ${t.names[i]} bis ${t.names[j]}?`, res, [`${t.names[i]}: ${a}, ${t.names[j]}: ${b}`, `(${b} ${MINUS} ${a}) ${D} ${a} ≈ ${res.n > 0 ? '+' : ''}${fmt(res)} %`], [part(`${b} ${MINUS} ${a}`, b - a), part('in ganzen %', res)], {
      table: { head: ['Monat', 'Umsatz (Tsd. CHF)'], rows: t.names.map((n, k) => [n, String(t.values[k])]) },
      note: 'in ganzen %, mit Vorzeichen',
      needsMinus: true,
      mistakes: [{ value: roundTo(div(r((b - a) * 100), r(b)), 0), hint: 'Durch den Ausgangswert teilen' }]
    });
  }, T3),
  sub('4.3', 'anteil', 'Anteil aus der Tabelle', '4.3-tabelle', 1, (rng) => {
    let t: { names: string[]; values: number[] }, total: number, i: number, exact: number;
    do {
      t = salesTable(rng, 4);
      total = t.values.reduce((a, b) => a + b, 0);
      i = rng.int(0, 3);
      exact = (t.values[i] / total) * 100;
    } while (Math.abs((exact % 1) - 0.5) < 0.08);
    const res = roundTo(div(r(t.values[i] * 100), r(total)), 0);
    return base('4.3', '4.3.anteil', `Anteil von ${t.names[i]} am Gesamtumsatz?`, res, [`Gesamt: ${t.values.join(' + ')} = ${total}`, `${t.values[i]} ${D} ${total} ≈ ${fmt(res)} %`], [part('Gesamt', total), part('Anteil in ganzen %', res)], {
      table: { head: ['Monat', 'Umsatz (Tsd. CHF)'], rows: t.names.map((n, k) => [n, String(t.values[k])]) },
      note: 'in ganzen %'
    });
  }),
  sub('4.3', 'einheiten', 'Gemischte Einheiten', '4.3-einheiten', 2, (rng) => {
    const a = rng.int(12, 95) * 10; // Tsd.
    const bMio = r(rng.int(11, 49), 10); // Mio.
    const bT = toNumber(mul(bMio, r(1000)));
    const regions = rng.pick([['Nord', 'Süd'], ['Ost', 'West'], ['Bern', 'Zürich']]);
    return base('4.3', '4.3.einheiten', `Um wie viel Tsd. CHF liegt ${regions[1]} über ${regions[0]}?`, bT - a, [`${fmt(bMio)} Mio. = ${fmt(bT)} Tsd.`, `${fmt(bT)} ${MINUS} ${fmt(a)} = ${fmt(bT - a)}`], [part(`${fmt(bMio)} Mio. in Tsd.`, bT), part(`${fmt(bT)} ${MINUS} ${fmt(a)}`, bT - a)], {
      table: { head: ['Region', 'Umsatz'], rows: [[regions[0], `${fmt(a)} Tsd. CHF`], [regions[1], `${fmt(bMio)} Mio. CHF`]] },
      note: 'in Tsd. CHF',
      needsMinus: bT - a < 0,
      mistakes: [{ value: rsub(bMio, r(a)), hint: 'Erst in dieselbe Einheit umrechnen' }]
    });
  })
];

// ---------- 4.2 Formeln aufstellen ----------

const items42: ItemDef[] = [
  sub('4.2', 'gleich', 'Wann gleich teuer?', '4.2-formel', 0, (rng) => {
    let c1: number, c2: number, fix: number;
    do {
      c1 = rng.int(2, 9) * 5; // Cent pro km
      c2 = rng.int(1, 8) * 5;
      fix = rng.int(2, 30) * 10; // €
    } while (c2 >= c1 || (fix * 100) % (c1 - c2) !== 0);
    const x = (fix * 100) / (c1 - c2);
    const e = (c: number) => fmt(r(c, 100));
    return base('4.2', '4.2.gleich', `Eigenes Auto: ${e(c1)} € pro km. Mietwagen: ${fix} € plus ${e(c2)} € pro km. Ab wie vielen km gleich teuer?`, x, [`x = km: ${e(c1)}x = ${fix} + ${e(c2)}x`, `${e(c1 - c2)}x = ${fix}, x = ${fmt(x)}`], [part(`${e(c1)} ${MINUS} ${e(c2)}`, r(c1 - c2, 100)), part(`${fix} ${D} ${e(c1 - c2)}`, x)], { note: 'in km' });
  }),
  sub('4.2', 'alter', 'Anteile und Vielfache', '4.2-formel', 1, (rng) => {
    const k = rng.int(2, 5);
    const x = rng.int(3, 25);
    const kind = rng.int(0, 3);
    if (kind === 0) {
      const sum = x * (k + 1);
      const names = rng.pick([['Anna', 'Ben'], ['Lea', 'Tom'], ['Mia', 'Jan']]);
      return base('4.2', '4.2.alter', `${names[0]} ist ${k}-mal so alt wie ${names[1]}. Zusammen sind sie ${sum}. Wie alt ist ${names[1]}?`, x, [`${names[1]} = x, ${names[0]} = ${k}x`, `x + ${k}x = ${k + 1}x = ${sum}, x = ${x}`], [part(`1 + ${k}`, k + 1), part(`${sum} ${D} ${k + 1}`, x)]);
    }
    if (kind === 1) {
      const d = x * (k - 1);
      return base('4.2', '4.2.alter', `Eine Kiste wiegt ${k}-mal so viel wie eine Tasche, und zwar ${d} kg mehr. Wie viel wiegt die Tasche?`, x, [`Tasche = x, Kiste = ${k}x`, `${k}x ${MINUS} x = ${k - 1}x = ${d}, x = ${x}`], [part(`${k} ${MINUS} 1`, k - 1), part(`${d} ${D} ${k - 1}`, x)], { note: 'in kg' });
    }
    if (kind === 2) {
      const extra = rng.int(2, 15);
      const sum = 2 * x + extra;
      return base('4.2', '4.2.alter', `Zwei Teams haben zusammen ${sum} Mitarbeitende. Team A hat ${extra} mehr als Team B. Wie viele hat Team B?`, x, [`B = x, A = x + ${extra}`, `2x + ${extra} = ${sum}, x = ${x}`], [part(`${sum} ${MINUS} ${extra}`, sum - extra), part(`${sum - extra} ${D} 2`, x)]);
    }
    const unit = rng.int(2, 9) * 5;
    const big = rng.int(2, 4);
    const total = x * unit + (x * unit) * big;
    return base('4.2', '4.2.alter', `Ein Laden verkauft Hefte für ${unit} Cent und Ordner für ${big}-mal so viel. Von beidem gleich viele, zusammen ${fmt(r(total, 100))} €. Wie viele Hefte?`, x, [`x Hefte und x Ordner: x ${M} ${unit} + x ${M} ${unit * big} = ${x * unit * (1 + big)} Cent`, `x = ${total} ${D} ${unit * (1 + big)} = ${x}`], [part(`${unit} + ${unit * big} (Cent pro Paar)`, unit * (1 + big)), part(`${total} ${D} ${unit * (1 + big)}`, x)]);
  }),
  sub('4.2', 'tarif', 'Grundgebühr und Preis pro Stück', '4.2-formel', 2, (rng) => {
    const fix = rng.int(3, 20);
    const per = r(rng.int(1, 8) * 25, 100);
    const n = rng.int(4, 30);
    const bill = add(r(fix), mul(per, r(n)));
    return base('4.2', '4.2.tarif', `Ein Abo kostet ${fix} € Grundgebühr plus ${money(per)} pro Film. Die Rechnung ist ${money(bill)}. Wie viele Filme?`, n, [`${fix} + ${fmt(per)}x = ${fmt(bill)}`, `${fmt(per)}x = ${fmt(rsub(bill, r(fix)))}, x = ${n}`], [part(`${fmt(bill)} ${MINUS} ${fix}`, rsub(bill, r(fix))), part(`${fmt(rsub(bill, r(fix)))} ${D} ${fmt(per)}`, n)]);
  })
];

// ---------- 4.1 Gleichungen ----------

const items41: ItemDef[] = [
  sub('4.1', 'zwei', 'Zwei Unbekannte', '4.1-gleichungen', 0, (rng, tier) => {
    const a = rng.int(2, tier === 0 ? 12 : 20);
    let b: number;
    do b = rng.int(1, tier === 0 ? 12 : 20);
    while (b === a);
    if (tier < 2) {
      return base('4.1', '4.1.zwei', `A + B = ${a + b}, A ${MINUS} B = ${fmt(a - b)}. A = ?`, a, [`Beide Gleichungen addieren: 2A = ${a + b} + ${a - b < 0 ? `(${fmt(a - b)})` : a - b} = ${2 * a}`, `A = ${a}`], [part('2A', 2 * a), part('A', a)]);
    }
    const k = rng.int(2, 4);
    return base('4.1', '4.1.zwei', `${k}A + B = ${k * a + b}, A + B = ${a + b}. B = ?`, b, [`Untere von oberer abziehen: ${k - 1}A = ${(k - 1) * a}, A = ${a}`, `B = ${a + b} ${MINUS} ${a} = ${b}`], [part('A', a), part('B', b)]);
  }, T3),
  sub('4.1', 'drei', 'Drei Unbekannte', '4.1-gleichungen', 1, (rng) => {
    const [a, b, c] = [rng.int(1, 20), rng.int(1, 20), rng.int(1, 20)];
    const ask = rng.int(0, 2);
    const names = ['A', 'B', 'C'];
    const s = a + b + c;
    const res = [a, b, c][ask];
    const other = [b + c, a + c, a + b][ask];
    return base('4.1', '4.1.drei', `A + B = ${a + b}, B + C = ${b + c}, A + C = ${a + c}. ${names[ask]} = ?`, res, [`Alles addieren: 2(A + B + C) = ${2 * s}, also A + B + C = ${s}`, `${names[ask]} = ${s} ${MINUS} ${other} = ${res}`], [part('A + B + C', s), part(names[ask], res)]);
  })
];

// ---------- 4.5 Wahrscheinlichkeit ----------

const frac = (x: Rational) => (x.d === 1 ? String(x.n) : fracText(x.n, x.d));
const opts = { kind: 'fraction-any' as const, needsFraction: true, note: 'als Bruch' };

const items45: ItemDef[] = [
  sub('4.5', 'wuerfel', 'Würfel', '4.5-wahrscheinlichkeit', 0, (rng) => {
    if (rng.chance(0.4)) {
      const k = rng.int(2, 5);
      const res = r(7 - k, 6);
      return base('4.5', '4.5.wuerfel', `Ein Würfel: Wahrscheinlichkeit für mindestens ${k}?`, res, [`Günstig: ${k} bis 6, also ${7 - k} von 6`, `= ${frac(res)}`], [part('günstige Ergebnisse', 7 - k), part('Wahrscheinlichkeit', res)], { ...opts, answerText: frac(res) });
    }
    const s = rng.int(3, 11);
    const good = 6 - Math.abs(7 - s);
    const res = r(good, 36);
    return base('4.5', '4.5.wuerfel', `Zwei Würfel: Wahrscheinlichkeit für die Summe ${s}?`, res, [`Günstige Paare zählen: ${good} von 36`, `= ${frac(res)}`], [part('günstige Paare', good), part('Wahrscheinlichkeit', res)], { ...opts, answerText: frac(res) });
  }),
  sub('4.5', 'urne', 'Ziehen ohne Zurücklegen', '4.5-und-oder', 1, (rng) => {
    const red = rng.int(2, 6);
    const blue = rng.int(2, 6);
    const n = red + blue;
    if (rng.chance(0.4)) {
      const res = r(red, n);
      return base('4.5', '4.5.urne', `${red} rote und ${blue} blaue Kugeln. Eine ziehen: rot?`, res, [`${red} von ${n}`, `= ${frac(res)}`], [part('alle Kugeln', n), part('Wahrscheinlichkeit', res)], { ...opts, answerText: frac(res) });
    }
    const res = mul(r(red, n), r(red - 1, n - 1));
    return base('4.5', '4.5.urne', `${red} rote und ${blue} blaue Kugeln. Zwei ziehen ohne Zurücklegen: beide rot?`, res, [`„Und“ heißt multiplizieren: ${red}/${n} ${M} ${red - 1}/${n - 1}`, `= ${frac(res)}`], [part('erste rot', r(red, n)), part('beide rot', res)], {
      ...opts,
      answerText: frac(res),
      mistakes: [{ value: mul(r(red, n), r(red, n)), hint: 'Ohne Zurücklegen: beim zweiten Mal eine Kugel weniger' }]
    });
  }),
  sub('4.5', 'muenze', 'Mindestens einmal', '4.5-und-oder', 2, (rng) => {
    if (rng.chance(0.3)) {
      // Würfel: mindestens eine Sechs
      const k = rng.int(2, 3);
      const none = r(5 ** k, 6 ** k);
      const res = rsub(r(1), none);
      return base('4.5', '4.5.muenze', `${k}-mal würfeln: mindestens eine Sechs?`, res, [`Gegenteil: keine Sechs = (5/6)^${k} = ${frac(none)}`, `1 ${MINUS} ${frac(none)} = ${frac(res)}`], [part('keine Sechs (Zähler)', 5 ** k), part('Wahrscheinlichkeit', res)], { ...opts, answerText: frac(res) });
    }
    const k = rng.int(2, 5);
    const side = rng.pick(['Kopf', 'Zahl']);
    const res = rsub(r(1), r(1, 2 ** k));
    return base('4.5', '4.5.muenze', `${k}-mal eine Münze werfen: mindestens einmal ${side}?`, res, [`Gegenteil: nie ${side} = (1/2)^${k} = 1/${2 ** k}`, `1 ${MINUS} 1/${2 ** k} = ${frac(res)}`], [part(`nie ${side} (Nenner)`, 2 ** k), part('Wahrscheinlichkeit', res)], { ...opts, answerText: frac(res) });
  })
];

// ---------- 2.8 Wachstum & Zinsen ----------

const items28: ItemDef[] = [
  sub('2.8', 'zinseszins', 'Zinseszins', '2.8-zinseszins', 0, (rng, tier) => {
    const n = tier === 2 ? rng.pick([2, 3]) : 2;
    // Bei 3 Jahren nur 10 % oder 20 % auf volle Tausender, damit der Endbetrag höchstens Cent hat
    const amount = tier === 0 ? rng.pick([100, 1000, 10000]) : n === 3 ? rng.int(1, 9) * 1000 : rng.int(1, 50) * 100;
    const p = tier === 0 || n === 3 ? rng.pick([10, 20]) : rng.pick([2, 3, 4, 5, 6, 8, 10, 15, 20]);
    const f = r(100 + p, 100);
    let v = r(amount);
    const steps: string[] = [];
    const parts = [];
    for (let i = 1; i <= n; i++) {
      const next = mul(v, f);
      steps.push(`Jahr ${i}: ${fmt(v)} ${M} ${fmt(f)} = ${fmt(next)}`);
      parts.push(part(`nach Jahr ${i}`, next));
      v = next;
    }
    const askInterest = rng.chance(0.35);
    const what = rng.pick(['€ zu', '€ Sparguthaben zu', '€ Kredit zu']);
    const res = askInterest ? rsub(v, r(amount)) : v;
    if (askInterest) steps.push(`Zinsen = ${fmt(v)} ${MINUS} ${fmt(amount)} = ${fmt(res)}`);
    return base('2.8', '2.8.zinseszins', `${fmt(amount)} ${what} ${p} % Zins, ${n} Jahre mit Zinseszins. ${askInterest ? 'Wie viel Zinsen insgesamt?' : 'Endbetrag?'}`, res, steps, askInterest ? [...parts, part('Zinsen', res)] : parts, {
      note: 'in €',
      mistakes: [{ value: askInterest ? r((amount * p * n) / 100) : r(amount + (amount * p * n) / 100), hint: 'Zinseszins: Zinsen werden mitverzinst' }]
    });
  }, T3),
  sub('2.8', 'mehrjahr', 'Wachstum über mehrere Jahre', '2.8-zinseszins', 0, (rng) => {
    const a = rng.pick([5, 10, 20, 25, 50, -10, -20]);
    const b = rng.pick([5, 10, 20, 25, 50, -10, -20]);
    const fa = r(100 + a, 100);
    const fb = r(100 + b, 100);
    const total = mul(fa, fb);
    const change = mul(rsub(total, r(1)), r(100));
    const t = (x: number) => (x > 0 ? `+${x} %` : `${MINUS}${-x} %`);
    const what = rng.pick(['Der Umsatz', 'Die Nutzerzahl', 'Der Aktienkurs', 'Der Gewinn']);
    return base('2.8', '2.8.mehrjahr', `${what} ändert sich im ersten Jahr um ${t(a)}, im zweiten um ${t(b)}. Veränderung insgesamt?`, change, [`Faktoren multiplizieren: ${fmt(fa)} ${M} ${fmt(fb)} = ${fmt(total)}`, `also ${change.n >= 0 ? '+' : ''}${fmt(change)} %`], [part(`${fmt(fa)} ${M} ${fmt(fb)}`, total), part('Veränderung in %', change)], {
      note: 'in %, mit Vorzeichen',
      needsMinus: true,
      mistakes: [{ value: r(a + b), hint: 'Nicht addieren: Faktoren multiplizieren' }]
    });
  }),
  sub('2.8', 'verdopplung', '72er-Regel: Verdopplungszeit', '2.8-72er', 1, (rng) => {
    const p = rng.pick([2, 3, 4, 6, 8, 9, 12, 18, 24]);
    const four = rng.chance(0.3);
    const what = rng.pick(['Ein Sparguthaben wächst', 'Der Umsatz wächst', 'Die Bevölkerung wächst', 'Die Kosten steigen']);
    const res = four ? 144 / p : 72 / p;
    return base('2.8', '2.8.verdopplung', `${what} um ${p} % pro Jahr. Nach wie vielen Jahren hat es sich etwa ${four ? 'vervierfacht' : 'verdoppelt'}?`, res, four ? [`Verdoppeln: 72 ${D} ${p} = ${72 / p} Jahre`, `Vervierfachen = zweimal verdoppeln: ${res} Jahre`] : [`72er-Regel: 72 ${D} ${p} = ${res} Jahre`], [part(`72 ${D} ${p}`, 72 / p), ...(four ? [part('zweimal verdoppeln', res)] : [])], { note: 'nach der 72er-Regel' });
  }),
  sub('2.8', 'rate', 'Wachstumsrate aus Verdopplung', '2.8-72er', 1, (rng) => {
    const n = rng.int(3, 12);
    const four = rng.chance(0.3) && n % 2 === 0;
    const years = four ? 2 * n : n;
    const exact = (2 ** (1 / n) - 1) * 100;
    const res = r(Math.round(exact * 10), 10);
    const what = rng.pick(['Ein Umsatz', 'Eine Nutzerzahl', 'Ein Vermögen', 'Ein Markt']);
    return base('2.8', '2.8.rate', `${what} ${four ? 'vervierfacht' : 'verdoppelt'} sich in ${years} Jahren. Wie viel % Wachstum pro Jahr, ungefähr?`, res, [four ? `Vervierfachen in ${years} Jahren = verdoppeln in ${n}` : `Verdoppeln in ${n} Jahren`, `72er-Regel rückwärts: 72 ${D} ${n} ≈ ${fmt(roundTo(r(72, n), 1))} %`, `(genau ${fmt(res)} %)`], [part(`72 ${D} ${n}`, roundTo(r(72, n), 1))], {
      kind: 'estimate',
      answerText: `≈ ${fmt(res)} %`,
      note: 'in %, ungefähr'
    });
  })
];

// ---------- 3.5 Marktgröße ----------

const items35: ItemDef[] = [
  sub('3.5', 'umsatz', 'Marktgröße in €', '3.5-markt', 0, (rng) => {
    const pop = rng.pick([4, 5, 8, 9, 10, 20, 40, 60, 80]);
    const share = rng.pick([10, 20, 25, 30, 40, 50, 60]);
    const per = rng.pick([2, 3, 4, 6, 10, 12, 24, 50]);
    const price = rng.pick([2, 3, 5, 8, 10, 15, 20, 30]);
    const buyers = r(pop * share, 100);
    const res = mul(mul(buyers, r(per)), r(price));
    const thing = rng.pick(['kaufen Sportsocken', 'gehen ins Kino', 'kaufen Pflanzen', 'bestellen Pizza']);
    return base('3.5', '3.5.umsatz', `${pop} Mio. Einwohner. ${share} % ${thing}, ${per}-mal im Jahr, je ${price} €. Marktgröße pro Jahr?`, res, [`Kunden: ${share} % von ${pop} Mio. = ${fmt(buyers)} Mio.`, `${fmt(buyers)} ${M} ${per} ${M} ${price} = ${fmt(res)} Mio. €`], [part('Kunden in Mio.', buyers), part('Käufe in Mio.', mul(buyers, r(per))), part('Mio. €', res)], {
      kind: 'estimate',
      answerText: `≈ ${fmt(res)} Mio. €`,
      note: 'in Mio. €, ungefähr',
      timeLimitMs: 60000
    });
  }),
  sub('3.5', 'menge', 'Mengen hochrechnen', '3.5-markt', 1, (rng) => {
    const pop = rng.pick([4, 5, 8, 9, 10, 20, 40, 60, 80, 330]);
    const share = rng.pick([10, 20, 25, 30, 40, 50, 60, 75, 80]);
    const thing = rng.pick<[string, number, string]>([
      ['trinken Kaffee, je {n} Tasse(n) pro Tag', 365, 'Tassen'],
      ['putzen die Zähne {n}-mal pro Tag', 365, 'Zahnputz-Vorgänge'],
      ['fahren {n}-mal pro Woche Bus', 52, 'Busfahrten'],
      ['kaufen {n}-mal pro Monat Brot', 12, 'Brote'],
      ['streamen {n} Film(e) pro Woche', 52, 'Filme']
    ]);
    const k = rng.int(1, 3);
    const buyers = r(pop * share, 100);
    const perYear = mul(buyers, r(k * thing[1]));
    // unter 1 Mrd. in Mio. fragen, sonst wäre die Antwort fast 0
    const inMio = toNumber(perYear) < 1000;
    const unit = inMio ? 'Mio.' : 'Mrd.';
    const res = inMio ? perYear : div(perYear, r(1000));
    const shown = fmt(roundSig(res, 2));
    const label = thing[0].replace('{n}', String(k)).replace('(n)', k > 1 ? 'n' : '').replace('(e)', k > 1 ? 'e' : '');
    return base('3.5', '3.5.menge', `${pop} Mio. Menschen, ${share} % ${label}. ${thing[2]} pro Jahr in ${unit}?`, res, [`${share} % von ${pop} Mio. = ${fmt(buyers)} Mio.`, `${fmt(buyers)} Mio. ${M} ${k} ${M} ${thing[1]} ≈ ${shown} ${unit}`, thing[1] === 365 ? '365 ≈ 400 macht das Überschlagen leichter (dann etwas abziehen)' : 'Einheiten mitschreiben, dann Nullen zählen'], [part('Menschen in Mio.', buyers), part(`${unit} pro Jahr`, res)], {
      kind: 'estimate',
      answerText: `≈ ${shown} ${unit}`,
      note: `in ${unit}, ungefähr`,
      timeLimitMs: 60000
    });
  })
];

/** auf n gültige Ziffern runden (als Bruch) */
function roundSig(x: Rational, n: number): Rational {
  const v = toNumber(x);
  if (v === 0) return x;
  const places = Math.max(0, n - 1 - Math.floor(Math.log10(Math.abs(v))));
  return roundTo(x, places);
}

// ---------- 4.6 Wirtschaftsrechnen ----------

const items46: ItemDef[] = [
  sub('4.6', 'gewinn', 'Gewinn', '4.6-gewinn', 0, (rng, tier) => {
    const price = tier === 0 ? rng.pick([5, 10, 20, 25, 50]) : rng.int(6, 49);
    const n = tier === 0 ? rng.pick([100, 200, 500, 1000]) : rng.int(2, 40) * 100;
    const revenue = price * n;
    let cost: number;
    do cost = Math.round((revenue * rng.int(tier === 2 ? 70 : 50, tier === 2 ? 120 : 95)) / 100 / 100) * 100;
    while (tier === 2 ? cost === revenue : cost >= revenue);
    const profit = revenue - cost;
    return base('4.6', '4.6.gewinn', `Preis ${price} €, ${fmt(n)} Stück verkauft, Kosten ${fmt(cost)} €. Gewinn?`, profit, [`Umsatz = ${price} ${M} ${fmt(n)} = ${fmt(revenue)} €`, `Gewinn = ${fmt(revenue)} ${MINUS} ${fmt(cost)} = ${fmt(profit)} €`], [part('Umsatz', revenue), part('Gewinn', profit)], {
      note: tier === 2 ? 'in €, Verlust mit Minus' : 'in €',
      needsMinus: true
    });
  }, T3),
  sub('4.6', 'marge', 'Marge', '4.6-marge', 1, (rng) => {
    const m = rng.pick([5, 8, 10, 12, 15, 20, 25, 30, 40]);
    const revenue = rng.int(2, 40) * (100 / gcdInt(m, 100)) * 100;
    const profit = (revenue * m) / 100;
    return base('4.6', '4.6.marge', `Umsatz ${fmt(revenue)} €, Gewinn ${fmt(profit)} €. Marge?`, m, [`Marge = Gewinn ${D} Umsatz = ${fmt(profit)} ${D} ${fmt(revenue)} = ${m} %`], [part('Marge in %', m)], {
      note: 'in %',
      mistakes: [{ value: roundTo(r(profit * 100, revenue - profit), 0), hint: 'Marge bezieht sich auf den Umsatz, nicht auf die Kosten' }]
    });
  }),
  sub('4.6', 'breakeven', 'Break-even', '4.6-breakeven', 2, (rng) => {
    let price: number, varCost: number, fix: number;
    do {
      price = rng.int(8, 60);
      varCost = rng.int(2, price - 3);
      fix = rng.int(2, 60) * 1000;
    } while (fix % (price - varCost) !== 0);
    const n = fix / (price - varCost);
    return base('4.6', '4.6.breakeven', `Fixkosten ${fmt(fix)} €, Preis ${price} €, variable Kosten ${varCost} € pro Stück. Break-even bei wie vielen Stück?`, n, [`Deckungsbeitrag pro Stück: ${price} ${MINUS} ${varCost} = ${price - varCost} €`, `${fmt(fix)} ${D} ${price - varCost} = ${fmt(n)} Stück`], [part('Deckungsbeitrag', price - varCost), part('Stück', n)], {
      mistakes: [{ value: r(fix, price), hint: 'Erst die variablen Kosten abziehen (Deckungsbeitrag)' }]
    });
  }),
  sub('4.6', 'roi', 'Rendite und Amortisation', '4.6-roi', 3, (rng) => {
    const invest = rng.int(2, 50) * 10000;
    if (rng.chance(0.5)) {
      const pct = rng.pick([5, 8, 10, 12, 15, 20, 25, 40]);
      const gain = (invest * pct) / 100;
      return base('4.6', '4.6.roi', `Eine Investition von ${fmt(invest)} € bringt ${fmt(gain)} € Gewinn pro Jahr. Rendite (ROI) pro Jahr?`, pct, [`ROI = Gewinn ${D} Investition = ${fmt(gain)} ${D} ${fmt(invest)} = ${pct} %`], [part('ROI in %', pct)], { note: 'in %' });
    }
    const years = rng.pick([2, 4, 5, 8, 10]);
    const perYear = invest / years;
    return base('4.6', '4.6.roi', `Eine Maschine kostet ${fmt(invest)} € und spart ${fmt(perYear)} € pro Jahr. Nach wie vielen Jahren hat sie sich bezahlt gemacht?`, years, [`Amortisation = Kosten ${D} Ersparnis pro Jahr = ${fmt(invest)} ${D} ${fmt(perYear)} = ${years}`], [part('Jahre', years)], { note: 'in Jahren' });
  }),
  sub('4.6', 'marktanteil', 'Marktanteil', '4.6-marge', 3, (rng) => {
    const share = rng.pick([5, 8, 10, 12, 15, 20, 25, 30, 40]);
    const market = rng.int(2, 90) * (100 / gcdInt(share, 100)) * 10;
    const own = (market * share) / 100;
    if (rng.chance(0.5)) return base('4.6', '4.6.marktanteil', `Der Markt ist ${fmt(market)} Mio. € groß, die Firma macht ${fmt(own)} Mio. € Umsatz. Marktanteil?`, share, [`${fmt(own)} ${D} ${fmt(market)} = ${share} %`], [part('Marktanteil in %', share)], { note: 'in %' });
    return base('4.6', '4.6.marktanteil', `Die Firma hat ${share} % Marktanteil und ${fmt(own)} Mio. € Umsatz. Wie groß ist der Markt?`, market, [`${fmt(own)} ${D} ${fmt(r(share, 100))} = ${fmt(market)} Mio. €`], [part('Markt in Mio. €', market)], { note: 'in Mio. €' });
  })
];

const gcdInt = (a: number, b: number): number => (b ? gcdInt(b, a % b) : Math.abs(a));

const lvl = (id: string, stage: number, name: string, targetMs: number, items: ItemDef[], cards: Level['cards']): Level => ({ id, stage, name, unlockAfter: [], threshold: 0.85, targetMs, items, cards });

export const stage4: Level[] = [
  lvl('2.8', 2, 'Wachstum & Zinsen', 20000, items28, [
    { id: '2.8-zinseszins', title: 'Zinseszins', lines: ['Jedes Jahr mit dem Faktor malnehmen.', '1000 € zu 10 %, 2 Jahre: 1000 · 1,1 · 1,1 = 1210 €', 'Nicht 1200: die Zinsen werden mitverzinst.'], example: '2.8.zinseszins' },
    { id: '2.8-72er', title: '72er-Regel', lines: ['Verdopplungszeit ≈ 72 ÷ Zinssatz.', '6 % pro Jahr: 72 ÷ 6 = 12 Jahre.', 'Rückwärts: verdoppelt in 8 Jahren → etwa 9 %.'], example: '2.8.verdopplung' }
  ]),
  lvl('3.5', 3, 'Marktgröße schätzen', 45000, items35, [
    { id: '3.5-markt', title: 'Marktgröße in Schritten', lines: ['Einwohner × Anteil × Häufigkeit × Preis.', '8 Mio. · 25 % = 2 Mio. Kunden', '2 Mio. · 4 Käufe · 10 € = 80 Mio. €', 'Einheiten mitschreiben, dann Nullen zählen.'], example: '3.5.umsatz' }
  ]),
  lvl('4.6', 4, 'Wirtschaftsrechnen', 25000, items46, [
    { id: '4.6-gewinn', title: 'Umsatz und Gewinn', lines: ['Umsatz = Preis × Menge.', 'Gewinn = Umsatz − Kosten.', '12 € · 5000 = 60.000 €, minus 45.000 € = 15.000 €'], example: '4.6.gewinn' },
    { id: '4.6-marge', title: 'Marge und Marktanteil', lines: ['Marge = Gewinn ÷ Umsatz.', '12.000 von 80.000 = 15 %', 'Marktanteil = eigener Umsatz ÷ Marktgröße.'], example: '4.6.marge' },
    { id: '4.6-roi', title: 'Rendite und Amortisation', lines: ['ROI = Gewinn pro Jahr ÷ Investition.', '30.000 von 200.000 = 15 %', 'Amortisation = Kosten ÷ Ersparnis pro Jahr.'], example: '4.6.roi' },
    { id: '4.6-breakeven', title: 'Break-even', lines: ['Deckungsbeitrag = Preis − variable Kosten.', 'Break-even = Fixkosten ÷ Deckungsbeitrag.', '60.000 ÷ (25 − 13) = 5000 Stück'], example: '4.6.breakeven' }
  ]),
  lvl('3.3', 3, 'Verhältnisse & Dreisatz', 25000, items33, [
    { id: '3.3-verhaeltnis', title: 'Im Verhältnis aufteilen', lines: ['90.000 im Verhältnis 2 : 3 : 4:', '2 + 3 + 4 = 9 Teile, 1 Teil = 10.000', 'Größter Anteil: 4 Teile = 40.000'], example: '3.3.aufteilen' },
    { id: '3.3-dreisatz', title: 'Dreisatz', lines: ['Erst auf 1, dann auf die gesuchte Menge.', '3 kg kosten 7,20 €: 1 kg 2,40 €, 5 kg 12 €', 'Umgekehrt: 3 Arbeiter 8 h = 24 Arbeiterstunden,', '4 Arbeiter: 24 ÷ 4 = 6 h'], example: '3.3.proportional' }
  ]),
  lvl('4.4', 4, 'Durchschnitt', 25000, items44, [
    { id: '4.4-durchschnitt', title: 'Mit Summen rechnen', lines: ['Durchschnitt = Summe ÷ Anzahl.', '4 Noten Schnitt 5: Summe 20.', 'Für Schnitt 5,2 bei 5 Noten: 5 · 5,2 = 26.', 'Fehlende Note: 26 − 20 = 6'], example: '4.4.fehlend' },
    { id: '4.4-gewichtet', title: 'Gewichteter Schnitt', lines: ['Größere Gruppen zählen mehr.', '10 Personen Schnitt 4, 30 Personen Schnitt 5:', '(40 + 150) ÷ 40 = 4,75'], example: '4.4.gewichtet' }
  ]),
  lvl('3.4', 3, 'Zahlenreihen', 20000, items34, [
    { id: '3.4-reihen', title: 'Erst Differenzen, dann Quotienten', lines: ['3, 7, 11, 15: immer +4 → 19', '2, 5, 11, 23: ×2 + 1 → 47', 'Wachsen die Abstände stark, Quotienten prüfen.'], example: '3.4.plus' },
    { id: '3.4-besondere', title: 'Besondere Zahlen', lines: ['Passt nichts? An Quadratzahlen (1, 4, 9, 16, …)', 'und Primzahlen (2, 3, 5, 7, 11, …) denken.'], example: '3.4.quadrat' }
  ]),
  lvl('3.2', 3, 'Plausibilität', 12000, items32, [
    { id: '3.2-proben', title: 'Schnell prüfen statt rechnen', lines: ['Endziffer: 47·53 endet auf 1 (7·3 = 21).', 'Überschlag: 47·53 ≈ 50·50 = 2500.', 'Neunerprobe: Quersummen-Reste multiplizieren,', 'muss zum Rest des Ergebnisses passen.'], example: '3.2.mal' }
  ]),
  lvl('4.3', 4, 'Tabellen lesen', 30000, items43, [
    { id: '4.3-tabelle', title: 'Erst finden, dann rechnen', lines: ['Die zwei nötigen Werte suchen.', 'Veränderung = Differenz ÷ Ausgangswert.', 'Anteil = Teil ÷ Gesamt.', 'Vorher schätzen, dann genau rechnen.'], example: '4.3.veraenderung' },
    { id: '4.3-einheiten', title: 'Einheiten angleichen', lines: ['1 Mio. = 1000 Tsd.', '2,4 Mio. − 850 Tsd. = 2400 − 850 = 1550 Tsd.'], example: '4.3.einheiten' }
  ]),
  lvl('4.2', 4, 'Formeln aufstellen', 40000, items42, [
    { id: '4.2-formel', title: 'Unbekannte benennen', lines: ['x = das Gesuchte, beide Seiten als Formel.', 'Auto 0,30x, Miete 90 + 0,10x:', '0,30x = 90 + 0,10x → 0,20x = 90 → x = 450', 'Mit einer Zahl prüfen.'], example: '4.2.gleich' }
  ]),
  lvl('4.1', 4, 'Gleichungen', 30000, items41, [
    { id: '4.1-gleichungen', title: 'Gleichungen kombinieren', lines: ['A + B = 10, A − B = 4: addieren → 2A = 14, A = 7', 'Drei Gleichungen: alle addieren,', 'dann die passende abziehen.'], example: '4.1.zwei' }
  ]),
  lvl('4.5', 4, 'Wahrscheinlichkeit', 25000, items45, [
    { id: '4.5-wahrscheinlichkeit', title: 'Günstig durch möglich', lines: ['Zwei Würfel: 36 Paare.', 'Summe 7: (1,6), (2,5), … = 6 Paare → 6/36 = 1/6'], example: '4.5.wuerfel' },
    { id: '4.5-und-oder', title: '„Und“ multiplizieren', lines: ['Beide rot: 3/8 · 2/7 = 6/56 = 3/28', '„Mindestens einmal“: 1 − „nie“.', '3 Münzwürfe: 1 − 1/8 = 7/8'], example: '4.5.urne' }
  ])
];

