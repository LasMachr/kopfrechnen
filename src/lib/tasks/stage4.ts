// Denken mit Zahlen und HSG-nahe Aufgaben (Kapitel 11 bis 14).
import { add, div, fmt, mul, r, roundTo, sub as rsub, toNumber, type Rational } from '../math/rational';
import type { Rng } from '../math/rng';
import { base, D, fracText, M, MINUS, money, part, sup, twoDigit } from './helpers';
import type { ItemDef, Level, Task } from './types';

function sub(levelId: string, key: string, label: string, card: string, chunk: number, make: (rng: Rng, tier: number) => Task, tiers?: number): ItemDef {
  return { key: `${levelId}.${key}`, type: 'subtype', label, card, chunk, tiers, make: (rng, tier) => make(rng, tier ?? (tiers ? tiers - 1 : 0)) };
}

const T3 = 3;
/** Wert je nach Stufe: [leicht, mittel, schwer]. */
const byTier = <X>(tier: number, xs: [X, X, X]): X => xs[Math.max(0, Math.min(2, tier))];

// ---------- 3.3 Verhältnisse & Dreisatz ----------

const items33: ItemDef[] = [
  sub('3.3', 'aufteilen', 'Im Verhältnis aufteilen', '3.3-verhaeltnis', 0, (rng, tier) => {
    let parts: number[];
    // Der größte Teil muss eindeutig sein, sonst ist „Größter Anteil?“ unklar (z. B. 3 : 3)
    do parts = tier === 0 ? [rng.int(1, 4), rng.int(2, 5)] : [rng.int(1, 3), rng.int(2, 5), rng.int(3, 7)];
    while (tier < 2 ? parts.filter((x) => x === Math.max(...parts)).length > 1 : new Set(parts).size === 1);
    const sum = parts.reduce((a, b) => a + b, 0);
    const unit = tier === 2 ? rng.int(2, 9) * 1000 : rng.int(2, 12) * (tier === 0 ? 10 : 100);
    const total = sum * unit;
    const ask = tier === 2 ? rng.int(0, parts.length - 1) : parts.indexOf(Math.max(...parts));
    const askText = tier === 2 ? `Wie viel entfällt auf den Teil „${parts[ask]}“?` : 'Größter Anteil?';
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
    ], { note: 'in €', answerText: money(pb) });
  }, T3),
  sub('3.3', 'umgekehrt', 'Umgekehrt proportional', '3.3-dreisatz', 2, (rng, tier) => {
    // leicht: kleine Zahlen, mittel: bis 24 Stunden, schwer: größere Teams, auch halbe Stunden (7,5)
    let a: number, t: number, b: number;
    do {
      a = tier === 0 ? rng.int(2, 6) : tier === 1 ? rng.int(2, 9) : rng.int(3, 15);
      t = tier === 0 ? rng.int(2, 12) : tier === 1 ? rng.int(4, 24) : rng.int(6, 60);
      b = tier === 2 ? rng.int(3, 24) : rng.int(2, 12);
    } while (b === a || (tier < 2 ? (a * t) % b !== 0 : (2 * a * t) % b !== 0 || a * t < 40));
    const total = a * t;
    const res = r(total, b);
    const story = rng.pick([
      [`${a} Arbeiter brauchen ${t} Stunden.`, `Wie viele Stunden brauchen ${b} Arbeiter?`, 'Arbeiterstunden'],
      [`Mit ${a} Pumpen ist ein Becken in ${t} Minuten leer.`, `Wie viele Minuten dauert es mit ${b} Pumpen?`, 'Pumpenminuten'],
      [`Ein Vorrat reicht für ${a} Personen ${t} Tage.`, `Wie viele Tage reicht er für ${b} Personen?`, 'Personentage']
    ]);
    return base('3.3', '3.3.umgekehrt', `${story[0]} ${story[1]}`, res, [`${b > a ? 'Mehr' : 'Weniger'} ${story[2].includes('Personen') ? 'Personen' : story[2].includes('Pumpen') ? 'Pumpen' : 'Arbeiter'} heißt ${b > a ? 'weniger' : 'mehr'} Zeit: ${a} ${M} ${t} = ${total} ${story[2]}`, `${total} ${D} ${b} = ${fmt(res)}`], [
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
    // leicht: halbe Noten oder glatte Punkte, mittel: Punkte bis ±6 und Noten in Zehnteln, schwer: viele Werte, halbe Punkte
    let n: number, avg: Rational, target: Rational, need: Rational, text: string, note: string;
    if (rng.chance(tier === 0 ? 0.5 : 0.35)) {
      // Noten 1 bis 6 (6 ist die beste), auch halbe Noten
      do {
        n = tier === 2 ? rng.int(5, 9) : rng.int(2, 7);
        avg = r(rng.int(7, 11), 2);
        target = add(avg, r(rng.pick([-2, -1, 1, 2]), tier === 0 ? 2 : 10));
        need = rsub(mul(target, r(n + 1)), mul(avg, r(n)));
      } while (toNumber(need) < 1 || toNumber(need) > 6 || (need.d !== 1 && need.d !== 2));
      text = `${n} Noten haben den Schnitt ${fmt(avg)}. Welche Note ergibt den Schnitt ${fmt(target)}?`;
      note = 'Noten von 1 bis 6';
    } else {
      // Punkte von 0 bis 100
      const [who, nextOne] = rng.pick([['Tests', 'der nächste'], ['Spielen', 'das nächste'], ['Monaten', 'der nächste'], ['Kundenumfragen', 'die nächste']]);
      do {
        n = byTier(tier, [rng.int(2, 4), rng.int(2, 6), rng.int(5, 12)]);
        avg = byTier(tier, [r(rng.int(10, 17) * 5), r(rng.int(50, 90)), r(rng.int(100, 180), 2)]);
        target = add(avg, r(rng.pick(byTier(tier, [[-10, -5, 5, 10], [-6, -5, -4, -3, -2, 2, 3, 4, 5, 6], [-4, -3, -2, -1, 1, 2, 3, 4]]))));
        need = rsub(mul(target, r(n + 1)), mul(avg, r(n)));
      } while (toNumber(need) < 1 || toNumber(need) > 100 || (tier === 2 && avg.d === 1));
      text = `Nach ${n} ${who} liegt der Schnitt bei ${fmt(avg)} Punkten. Wie viele Punkte braucht ${nextOne} für einen Schnitt von ${fmt(target)}?`;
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
  sub('4.4', 'gewichtet', 'Gewichteter Durchschnitt', '4.4-gewichtet', 2, (rng, tier) => {
    // leicht: ganze Noten, Gruppen in Zehnern; mittel: halbe Noten; schwer: Noten mit Zehnteln, beliebige Gruppengrößen
    let na: number, nb: number, a: Rational, b: Rational, res: Rational;
    const dens = tier === 2 ? [1, 2, 4, 5, 10, 20, 25, 50, 100] : [1, 2, 4, 5, 10, 20];
    do {
      na = byTier(tier, [rng.int(1, 4) * 10, rng.int(1, 6) * 5, rng.int(3, 40)]);
      nb = byTier(tier, [rng.int(1, 4) * 10, rng.int(1, 6) * 5, rng.int(3, 40)]);
      a = byTier(tier, [r(rng.int(2, 6)), r(rng.int(7, 11), 2), r(rng.int(30, 58), 10)]);
      b = byTier(tier, [r(rng.int(2, 6)), r(rng.int(7, 11), 2), r(rng.int(30, 58), 10)]);
      res = div(add(mul(a, r(na)), mul(b, r(nb))), r(na + nb));
    } while (na === nb || a.n * b.d === b.n * a.d || !dens.includes(res.d) || (tier === 2 && (a.d === 1 || b.d === 1)));
    const sa = mul(a, r(na));
    const sb = mul(b, r(nb));
    return base('4.4', '4.4.gewichtet', `Gruppe A: ${na} Personen, Schnitt ${fmt(a)}. Gruppe B: ${nb} Personen, Schnitt ${fmt(b)}. Gesamtschnitt?`, res, [`Summen: ${na} ${M} ${fmt(a)} = ${fmt(sa)}, ${nb} ${M} ${fmt(b)} = ${fmt(sb)}`, `${fmt(add(sa, sb))} ${D} ${na + nb} = ${fmt(res)}`], [
      part(`${na} ${M} ${fmt(a)}`, sa),
      part(`${nb} ${M} ${fmt(b)}`, sb),
      part(`${fmt(add(sa, sb))} ${D} ${na + nb}`, res)
    ], { mistakes: [{ value: div(add(a, b), r(2)), hint: 'Nicht einfach die beiden Schnitte mitteln: die Gruppengröße zählt' }] });
  }, T3)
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
    return base('3.4', '3.4.plus', `${shown.join(', ')}, ?`, res, [`Differenzen ansehen: ${rule}`, `nächste Zahl: ${res}`], [part('Differenz zur nächsten Zahl', res - shown[shown.length - 1]), part('nächste Zahl', res)], { needsMinus: true });
  }, T3),
  sub('3.4', 'mal', 'Reihen mit Faktoren', '3.4-reihen', 1, (rng, tier) => {
    let xs: number[], rule: string;
    if (tier === 0) {
      // immer mal 2, 3, 4 oder 5, oder immer halbieren
      const kind = rng.int(0, 2);
      if (kind === 2) {
        xs = series(32 * rng.int(1, 20), 6, (x) => x / 2);
        rule = `immer ${D}2 (halbieren)`;
      } else {
        const f = kind === 0 ? 2 : rng.pick([3, 3, 4, 5]);
        xs = series(rng.int(1, f === 2 ? 20 : f === 3 ? 8 : f === 4 ? 4 : 3), 6, (x) => x * f);
        rule = `immer ${M}${f}`;
      }
    } else if (tier === 1) {
      // mal f, dann plus oder minus c
      let f: number, c: number, s: number;
      do {
        f = rng.pick([2, 2, 3]);
        c = rng.pick([-2, -1, 1, 2, 3]);
        s = rng.int(f === 2 ? 2 : 1, f === 2 ? 9 : 4);
      } while (s * (f - 1) + c <= 0);
      xs = series(s, 6, (x) => x * f + c);
      rule = `${M}${f}, dann ${c > 0 ? '+' : MINUS}${Math.abs(c)}`;
    } else {
      // abwechselnd mal f und plus c (mit beidem kann es anfangen)
      const f = rng.int(2, 3);
      const c = rng.int(1, 6);
      const first = rng.chance(0.5) ? 1 : 0;
      xs = series(rng.int(1, 5), 6, (x, i) => (i % 2 === first ? x * f : x + c));
      rule = first ? `abwechselnd ${M}${f} und +${c}` : `abwechselnd +${c} und ${M}${f}`;
    }
    const shown = xs.slice(0, -1);
    const res = xs[xs.length - 1];
    const prev = shown[shown.length - 1];
    return base('3.4', '3.4.mal', `${shown.join(', ')}, ?`, res, ['Wachsen die Abstände stark? Dann Quotienten prüfen.', `Regel: ${rule}`, `nächste Zahl: ${fmt(res)}`], [part(`aus ${prev} wird`, res)]);
  }, T3),
  sub('3.4', 'quadrat', 'Quadrat- und Primzahlen', '3.4-besondere', 2, (rng, tier) => {
    const primes = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71];
    // leicht: Quadratzahlen (auch rückwärts) und die ersten Primzahlen; mittel: größere Quadrate, Quadrate ± 1;
    // schwer: Kubikzahlen, doppelte Quadrate, Quadrate ± 2 oder 3, größere Primzahlen
    const kinds = byTier(tier, [['q', 'q', 'rueck', 'p'], ['q', 'p', 'q1', 'q1'], ['kubik', 'doppelt', 'q23', 'q23', 'p']]);
    const kind = rng.pick(kinds);
    let xs: number[], rule: string;
    if (kind === 'q') {
      const s = tier === 0 ? rng.int(1, 12) : rng.int(5, 20);
      xs = Array.from({ length: 6 }, (_, i) => (s + i) ** 2);
      rule = `Quadratzahlen: ${s}², ${s + 1}², …`;
    } else if (kind === 'rueck') {
      const s = rng.int(6, 15);
      xs = Array.from({ length: 6 }, (_, i) => (s - i) ** 2);
      rule = `Quadratzahlen rückwärts: ${s}², ${s - 1}², …`;
    } else if (kind === 'p') {
      // nicht ab 11: 11, 13, 17, 19, 23 ginge auch als „abwechselnd +2, +4“ weiter (25)
      let s: number;
      do s = tier === 0 ? rng.int(0, 3) : tier === 1 ? rng.int(0, 8) : rng.int(5, primes.length - 7);
      while (s === 4);
      xs = primes.slice(s, s + 6);
      rule = 'Primzahlen der Reihe nach';
    } else if (kind === 'q1' || kind === 'q23') {
      const c = kind === 'q1' ? rng.pick([1, -1]) : rng.pick([2, 3, -2, -3]);
      const s = rng.int(c < -1 ? 2 : 1, 10);
      xs = Array.from({ length: 6 }, (_, i) => (s + i) ** 2 + c);
      rule = `Quadratzahlen ${c > 0 ? '+' : MINUS} ${Math.abs(c)}`;
    } else if (kind === 'kubik') {
      const s = rng.int(1, 5);
      xs = Array.from({ length: 6 }, (_, i) => (s + i) ** 3);
      rule = `Kubikzahlen: ${s}³, ${s + 1}³, …`;
    } else {
      const s = rng.int(1, 8);
      xs = Array.from({ length: 6 }, (_, i) => 2 * (s + i) ** 2);
      rule = `doppelte Quadratzahlen: 2 ${M} ${s}², 2 ${M} ${s + 1}², …`;
    }
    const shown = xs.slice(0, -1);
    const res = xs[xs.length - 1];
    return base('3.4', '3.4.quadrat', `${shown.join(', ')}, ?`, res, ['Weder Differenz noch Faktor? Dann an Quadrat- und Primzahlen denken.', `Regel: ${rule}`, `nächste Zahl: ${res}`], [part('nächste Zahl', res)]);
  }, T3)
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
  sub('3.2', 'prozent', 'Prozent prüfen', '3.2-proben', 1, (rng, tier) => {
    // leicht: runde Sätze, falsche Werte um Faktor 10 daneben; mittel: um 5 bis 10 Punkte daneben; schwer: krumme Sätze, knapp daneben
    const pct = rng.pick(byTier(tier, [[10, 20, 25, 50], [12, 15, 18, 22, 35, 45], [17, 23, 27, 33, 37, 42, 48, 55, 65]]));
    const g = rng.int(12, 98) * 10;
    const w = r(g * pct, 100);
    const right = rng.chance(0.45);
    let claim = w;
    while (!right && claim.n * w.d === w.n * claim.d)
      claim =
        tier === 0
          ? rng.chance(0.5) ? mul(w, r(10)) : div(w, r(10))
          : tier === 1
            ? rng.chance(0.5) ? mul(w, r(10)) : r(Math.round((g * (pct + rng.pick([-5, 5, 10]))) / 100))
            : r(Math.round((g * (pct + rng.pick([-6, -5, -4, 4, 5, 6]))) / 100));
    const ten = r(g, 10);
    return base('3.2', '3.2.prozent', `${pct} % von ${g} = ${fmt(claim)}?`, right ? 0 : 1, [`10 % von ${g} = ${fmt(ten)}, also liegt ${pct} % bei etwa ${fmt(roundTo(mul(ten, r(pct, 10)), 0))}`, `genau ${fmt(w)}`], [part(`10 % von ${g}`, ten)], {
      choices: CHOICES,
      answerText: CHOICES[right ? 0 : 1]
    });
  }, T3)
];

// ---------- 4.3 Mini-Tabellen ----------

const MONTHS = ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sep.', 'Okt.', 'Nov.', 'Dez.'];

function salesTable(rng: Rng, rows: number, min = 20, max = 120): { names: string[]; values: number[] } {
  const s = rng.int(0, 12 - rows);
  return { names: MONTHS.slice(s, s + rows), values: Array.from({ length: rows }, () => rng.int(min, max)) };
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
  sub('4.3', 'anteil', 'Anteil aus der Tabelle', '4.3-tabelle', 1, (rng, tier) => {
    // leicht: 3 Monate, mittel: 4, schwer: 5 Monate mit größeren Werten
    let t: { names: string[]; values: number[] }, total: number, i: number, exact: number;
    do {
      t = salesTable(rng, tier + 3, tier === 2 ? 120 : 20, tier === 2 ? 480 : 120);
      total = t.values.reduce((a, b) => a + b, 0);
      i = rng.int(0, t.values.length - 1);
      exact = (t.values[i] / total) * 100;
    } while (Math.abs((exact % 1) - 0.5) < 0.08);
    const res = roundTo(div(r(t.values[i] * 100), r(total)), 0);
    return base('4.3', '4.3.anteil', `Anteil von ${t.names[i]} am Gesamtumsatz?`, res, [`Gesamt: ${t.values.join(' + ')} = ${total}`, `${t.values[i]} ${D} ${total} ≈ ${fmt(res)} %`], [part('Gesamt', total), part('Anteil in ganzen %', res)], {
      table: { head: ['Monat', 'Umsatz (Tsd. CHF)'], rows: t.names.map((n, k) => [n, String(t.values[k])]) },
      note: 'in ganzen %'
    });
  }, T3),
  sub('4.3', 'einheiten', 'Gemischte Einheiten', '4.3-einheiten', 2, (rng, tier) => {
    // leicht: volle Hunderter Tsd., mittel: Zehner Tsd., schwer: Mio. mit zwei Kommastellen und krumme Tsd.
    let a: number, bMio: Rational;
    do {
      a = byTier(tier, [rng.int(2, 9) * 100, rng.int(12, 95) * 10, twoDigit(rng, 112, 980)]); // Tsd.
      bMio = tier === 2 ? r(rng.int(101, 499), 100) : r(rng.int(11, 49), 10); // Mio.
    } while (bMio.d === 1 || (tier === 0 && toNumber(bMio) * 1000 <= a));
    const bT = toNumber(mul(bMio, r(1000)));
    const regions = rng.pick([['Nord', 'Süd'], ['Ost', 'West'], ['Bern', 'Zürich']]);
    return base('4.3', '4.3.einheiten', `Um wie viel Tsd. CHF liegt ${regions[1]} über ${regions[0]}?`, bT - a, [`${fmt(bMio)} Mio. = ${fmt(bT)} Tsd.`, `${fmt(bT)} ${MINUS} ${fmt(a)} = ${fmt(bT - a)}`], [part(`${fmt(bMio)} Mio. in Tsd.`, bT), part(`${fmt(bT)} ${MINUS} ${fmt(a)}`, bT - a)], {
      table: { head: ['Region', 'Umsatz'], rows: [[regions[0], `${fmt(a)} Tsd. CHF`], [regions[1], `${fmt(bMio)} Mio. CHF`]] },
      note: 'in Tsd. CHF',
      needsMinus: bT - a < 0,
      mistakes: [{ value: rsub(bMio, r(a)), hint: 'Erst in dieselbe Einheit umrechnen' }]
    });
  }, T3)
];

// ---------- 4.2 Formeln aufstellen ----------

const items42: ItemDef[] = [
  sub('4.2', 'gleich', 'Wann gleich teuer?', '4.2-formel', 0, (rng, tier) => {
    // leicht: Preisunterschied 10, 20 oder 50 Cent; mittel: beliebige 5-Cent-Schritte; schwer: zwei Tarife mit Grundgebühr
    let c1: number, c2: number, fix: number, fix1 = 0;
    do {
      c1 = tier === 0 ? rng.int(2, 9) * 10 : rng.int(2, 9) * 5; // Cent pro km
      c2 = tier === 0 ? c1 - rng.pick([10, 20, 50]) : rng.int(1, 8) * 5;
      fix = tier === 0 ? rng.int(2, 20) * 10 : rng.int(2, 30) * 10; // €
      if (tier === 2) fix1 = rng.int(1, fix / 10 - 1) * 10;
    } while (c2 <= 0 || c2 >= c1 || ((fix - fix1) * 100) % (c1 - c2) !== 0);
    const x = ((fix - fix1) * 100) / (c1 - c2);
    const e = (c: number) => money(r(c, 100));
    const n = (c: number) => fmt(r(c, 100));
    if (tier === 2)
      return base('4.2', '4.2.gleich', `Tarif A: ${fix1} € plus ${e(c1)} pro km. Tarif B: ${fix} € plus ${e(c2)} pro km. Ab wie vielen km gleich teuer?`, x, [`x = km: ${fix1} + ${n(c1)}x = ${fix} + ${n(c2)}x`, `${n(c1 - c2)}x = ${fix - fix1}, x = ${fmt(x)}`], [
        part(`${fix} ${MINUS} ${fix1}`, fix - fix1),
        part(`${n(c1)} ${MINUS} ${n(c2)}`, r(c1 - c2, 100)),
        part(`${fix - fix1} ${D} ${n(c1 - c2)}`, x)
      ], { note: 'in km' });
    return base('4.2', '4.2.gleich', `Eigenes Auto: ${e(c1)} pro km. Mietwagen: ${fix} € plus ${e(c2)} pro km. Ab wie vielen km gleich teuer?`, x, [`x = km: ${n(c1)}x = ${fix} + ${n(c2)}x`, `${n(c1 - c2)}x = ${fix}, x = ${fmt(x)}`], [part(`${n(c1)} ${MINUS} ${n(c2)}`, r(c1 - c2, 100)), part(`${fix} ${D} ${n(c1 - c2)}`, x)], { note: 'in km' });
  }, T3),
  sub('4.2', 'alter', 'Anteile und Vielfache', '4.2-formel', 1, (rng, tier) => {
    // leicht: Summe zweier Größen, mittel: alle Formen, schwer: größere Zahlen und Alter in der Zukunft
    if (tier === 2 && rng.chance(0.4)) {
      let k: number, m: number, x: number, j: number;
      do {
        k = rng.int(3, 5);
        m = rng.int(2, k - 1);
        x = rng.int(3, 20);
        j = (x * (k - m)) / (m - 1);
      } while (!Number.isInteger(j) || j < 2 || j > 30 || k * x > 80);
      const names = rng.pick([['Anna', 'Ben'], ['Lea', 'Tom'], ['Mia', 'Jan']]);
      return base('4.2', '4.2.alter', `${names[0]} ist heute ${k}-mal so alt wie ${names[1]}. In ${j} Jahren ist sie nur noch ${m}-mal so alt wie er. Wie alt ist ${names[1]} heute?`, x, [
        `${names[1]} = x, ${names[0]} = ${k}x`,
        `In ${j} Jahren: ${k}x + ${j} = ${m}(x + ${j}) = ${m}x + ${m * j}`,
        k - m === 1 ? `${k}x ${MINUS} ${m}x = ${m * j} ${MINUS} ${j}, also x = ${x}` : `${k - m}x = ${m * j} ${MINUS} ${j} = ${(m - 1) * j}, also x = ${x}`
      ], [part(`${m} ${M} ${j} ${MINUS} ${j}`, (m - 1) * j), part(`${(m - 1) * j} ${D} ${k - m}`, x)]);
    }
    const k = byTier(tier, [rng.int(2, 3), rng.int(2, 5), rng.int(3, 6)]);
    const x = byTier(tier, [rng.int(3, 15), rng.int(3, 25), rng.int(12, 40)]);
    const kind = tier === 0 ? rng.pick([0, 2]) : rng.int(0, 3);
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
      const extra = rng.int(2, tier === 0 ? 10 : 15);
      const sum = 2 * x + extra;
      return base('4.2', '4.2.alter', `Zwei Teams haben zusammen ${sum} Mitarbeitende. Team A hat ${extra} mehr als Team B. Wie viele hat Team B?`, x, [`B = x, A = x + ${extra}`, `2x + ${extra} = ${sum}, x = ${x}`], [part(`${sum} ${MINUS} ${extra}`, sum - extra), part(`${sum - extra} ${D} 2`, x)]);
    }
    const unit = rng.int(2, 9) * 5;
    const big = rng.int(2, 4);
    const total = x * unit + x * unit * big;
    return base('4.2', '4.2.alter', `Ein Laden verkauft Hefte für ${unit} Cent und Ordner für ${big}-mal so viel. Von beidem gleich viele, zusammen ${money(r(total, 100))}. Wie viele Hefte?`, x, [`x Hefte und x Ordner: x ${M} ${unit} + x ${M} ${unit * big} = ${x * unit * (1 + big)} Cent`, `x = ${total} ${D} ${unit * (1 + big)} = ${x}`], [part(`${unit} + ${unit * big} (Cent pro Paar)`, unit * (1 + big)), part(`${total} ${D} ${unit * (1 + big)}`, x)]);
  }, T3),
  sub('4.2', 'tarif', 'Grundgebühr und Preis pro Stück', '4.2-formel', 2, (rng, tier) => {
    // leicht: 0,50 €, 1 € oder 2 € pro Stück; mittel: Vierteleuro; schwer: krumme Preise und Grundgebühr mit Cent
    const fix = byTier(tier, [r(rng.int(3, 10)), r(rng.int(3, 20)), r(rng.int(30, 299), 10)]);
    let perC: number;
    do perC = byTier(tier, [rng.pick([50, 100, 200]), rng.int(1, 8) * 25, rng.int(7, 59) * 5]);
    while (tier === 2 && perC % 25 === 0);
    const per = r(perC, 100);
    const n = byTier(tier, [rng.int(4, 15), rng.int(4, 30), rng.int(6, 40)]);
    const bill = add(fix, mul(per, r(n)));
    const rest = rsub(bill, fix);
    return base('4.2', '4.2.tarif', `Ein Abo kostet ${money(fix)} Grundgebühr plus ${money(per)} pro Film. Die Rechnung ist ${money(bill)}. Wie viele Filme?`, n, [`${fmt(fix)} + ${fmt(per)}x = ${fmt(bill)}`, `${fmt(per)}x = ${fmt(rest)}, x = ${n}`], [part(`${fmt(bill)} ${MINUS} ${fmt(fix)}`, rest), part(`${fmt(rest)} ${D} ${fmt(per)}`, n)]);
  }, T3)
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
  sub('4.1', 'drei', 'Drei Unbekannte', '4.1-gleichungen', 1, (rng, tier) => {
    // leicht: Werte bis 10, mittel: bis 20, schwer: 11 bis 60
    const v = () => byTier(tier, [rng.int(1, 10), rng.int(1, 20), rng.int(11, 60)]);
    const [a, b, c] = [v(), v(), v()];
    const ask = rng.int(0, 2);
    const names = ['A', 'B', 'C'];
    const s = a + b + c;
    const res = [a, b, c][ask];
    const other = [b + c, a + c, a + b][ask];
    return base('4.1', '4.1.drei', `A + B = ${a + b}, B + C = ${b + c}, A + C = ${a + c}. ${names[ask]} = ?`, res, [`Alles addieren: 2(A + B + C) = ${2 * s}, also A + B + C = ${s}`, `${names[ask]} = ${s} ${MINUS} ${other} = ${res}`], [part('A + B + C', s), part(names[ask], res)]);
  }, T3)
];

// ---------- 4.5 Wahrscheinlichkeit ----------

const frac = (x: Rational) => (x.d === 1 ? String(x.n) : fracText(x.n, x.d));
const opts = { kind: 'fraction-any' as const, needsFraction: true, note: 'als Bruch' };
const FACES = ['Eins', 'Zwei', 'Drei', 'Vier', 'Fünf', 'Sechs'];
const PLURAL = ['Einsen', 'Zweien', 'Dreien', 'Vieren', 'Fünfen', 'Sechsen'];

type DieEvent = { text: string; ok: (a: number, b: number) => boolean };

/** Ereignisse für einen Würfel (leicht), zwei Würfel mit Summe (mittel) und zwei Würfel mit Bedingungen (schwer). */
function dieEvent(rng: Rng, tier: number): DieEvent {
  const ev: DieEvent[] = [];
  const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  if (tier === 0) {
    for (const k of range(2, 5)) ev.push({ text: `mindestens ${k}`, ok: (a) => a >= k }, { text: `höchstens ${k}`, ok: (a) => a <= k });
    for (const k of range(1, 4)) ev.push({ text: `mehr als ${k}`, ok: (a) => a > k });
    for (const k of range(3, 6)) ev.push({ text: `weniger als ${k}`, ok: (a) => a < k });
    for (const k of range(1, 6)) ev.push({ text: `genau eine ${FACES[k - 1]}`, ok: (a) => a === k });
    ev.push(
      { text: 'eine gerade Zahl', ok: (a) => a % 2 === 0 },
      { text: 'eine ungerade Zahl', ok: (a) => a % 2 === 1 },
      { text: 'eine Primzahl (2, 3 oder 5)', ok: (a) => a === 2 || a === 3 || a === 5 },
      { text: 'eine durch 3 teilbare Zahl', ok: (a) => a % 3 === 0 }
    );
  } else if (tier === 1) {
    for (const s of range(2, 12)) ev.push({ text: `die Summe ${s}`, ok: (a, b) => a + b === s });
    for (const k of range(1, 6)) ev.push({ text: `zwei ${PLURAL[k - 1]}`, ok: (a, b) => a === k && b === k });
    for (const m of range(1, 4)) ev.push({ text: `beide Augenzahlen größer als ${m}`, ok: (a, b) => a > m && b > m });
    ev.push({ text: 'zwei gleiche Zahlen (Pasch)', ok: (a, b) => a === b });
  } else {
    for (const s of range(3, 11))
      ev.push(
        { text: `die Summe mindestens ${s}`, ok: (a, b) => a + b >= s },
        { text: `die Summe höchstens ${s}`, ok: (a, b) => a + b <= s },
        { text: `eine Summe größer als ${s}`, ok: (a, b) => a + b > s },
        { text: `eine Summe kleiner als ${s}`, ok: (a, b) => a + b < s }
      );
    for (const d of range(0, 5)) ev.push({ text: `den Unterschied ${d} zwischen den Augenzahlen`, ok: (a, b) => Math.abs(a - b) === d });
    ev.push({ text: 'ein gerades Produkt', ok: (a, b) => (a * b) % 2 === 0 }, { text: 'ein ungerades Produkt', ok: (a, b) => (a * b) % 2 === 1 });
  }
  return rng.pick(ev);
}

const items45: ItemDef[] = [
  sub('4.5', 'wuerfel', 'Würfel', '4.5-wahrscheinlichkeit', 0, (rng, tier) => {
    const ev = dieEvent(rng, tier);
    if (tier === 0) {
      const good = [1, 2, 3, 4, 5, 6].filter((a) => ev.ok(a, 0));
      const res = r(good.length, 6);
      return base('4.5', '4.5.wuerfel', `Ein Würfel: Wahrscheinlichkeit für ${ev.text}?`, res, [`Günstig: ${good.join(', ')}, also ${good.length} von 6`, `= ${frac(res)}`], [part('günstige Ergebnisse', good.length), part('Wahrscheinlichkeit', res)], { ...opts, answerText: frac(res) });
    }
    let good = 0;
    for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) if (ev.ok(a, b)) good++;
    const res = r(good, 36);
    return base('4.5', '4.5.wuerfel', `Zwei Würfel: Wahrscheinlichkeit für ${ev.text}?`, res, [`Günstige Paare zählen: ${good} von 36`, `= ${frac(res)}`], [part('günstige Paare', good), part('Wahrscheinlichkeit', res)], { ...opts, answerText: frac(res) });
  }, T3),
  sub('4.5', 'urne', 'Ziehen ohne Zurücklegen', '4.5-und-oder', 1, (rng, tier) => {
    // leicht: einmal ziehen, mittel: zweimal ohne Zurücklegen, schwer: genau eine, mindestens eine oder mit Zurücklegen
    const red = rng.int(2, tier === 1 ? 7 : tier === 0 ? 9 : 6);
    const blue = rng.int(2, tier === 1 ? 7 : tier === 0 ? 9 : 6);
    const n = red + blue;
    if (tier === 0) {
      const green = rng.chance(0.4) ? rng.int(1, 6) : 0;
      const all = n + green;
      const ask = rng.pick(green ? ['rot', 'blau', 'grün'] : ['rot', 'blau']);
      const good = ask === 'rot' ? red : ask === 'blau' ? blue : green;
      const res = r(good, all);
      return base('4.5', '4.5.urne', `${red} rote${green ? ',' : ' und'} ${blue} blaue${green ? ` und ${green} grüne` : ''} Kugeln. Eine ziehen: ${ask}?`, res, [`${good} von ${all}`, `= ${frac(res)}`], [part('alle Kugeln', all), part('Wahrscheinlichkeit', res)], { ...opts, answerText: frac(res) });
    }
    if (tier === 1) {
      const blueAsk = rng.chance(0.3);
      const k = blueAsk ? blue : red;
      const res = mul(r(k, n), r(k - 1, n - 1));
      return base('4.5', '4.5.urne', `${red} rote und ${blue} blaue Kugeln. Zwei ziehen ohne Zurücklegen: beide ${blueAsk ? 'blau' : 'rot'}?`, res, [`„Und“ heißt multiplizieren: ${k}/${n} ${M} ${k - 1}/${n - 1}`, `= ${frac(res)}`], [part(`erste ${blueAsk ? 'blau' : 'rot'}`, r(k, n)), part(`beide ${blueAsk ? 'blau' : 'rot'}`, res)], {
        ...opts,
        answerText: frac(res),
        mistakes: [{ value: mul(r(k, n), r(k, n)), hint: 'Ohne Zurücklegen: beim zweiten Mal eine Kugel weniger' }]
      });
    }
    const kind = rng.int(0, 2);
    if (kind === 0) {
      const one = mul(r(red, n), r(blue, n - 1));
      const res = mul(r(2), one);
      return base('4.5', '4.5.urne', `${red} rote und ${blue} blaue Kugeln. Zwei ziehen ohne Zurücklegen: genau eine rot?`, res, [`Rot, dann blau: ${red}/${n} ${M} ${blue}/${n - 1} = ${frac(one)}`, `Blau, dann rot gleich groß, also 2 ${M} ${frac(one)} = ${frac(res)}`], [part('rot, dann blau', one), part('genau eine rot', res)], {
        ...opts,
        answerText: frac(res),
        mistakes: [{ value: one, hint: 'Zwei Reihenfolgen: rot-blau und blau-rot' }]
      });
    }
    if (kind === 1) {
      const none = mul(r(blue, n), r(blue - 1, n - 1));
      const res = rsub(r(1), none);
      return base('4.5', '4.5.urne', `${red} rote und ${blue} blaue Kugeln. Zwei ziehen ohne Zurücklegen: mindestens eine rot?`, res, [`Gegenteil: beide blau = ${blue}/${n} ${M} ${blue - 1}/${n - 1} = ${frac(none)}`, `1 ${MINUS} ${frac(none)} = ${frac(res)}`], [part('beide blau', none), part('mindestens eine rot', res)], {
        ...opts,
        answerText: frac(res),
        mistakes: [{ value: none, hint: 'Das ist das Gegenteil. Noch von 1 abziehen' }]
      });
    }
    const res = mul(r(red, n), r(red, n));
    return base('4.5', '4.5.urne', `${red} rote und ${blue} blaue Kugeln. Zweimal ziehen mit Zurücklegen: beide rot?`, res, [`Mit Zurücklegen bleibt es ${red} von ${n}: ${red}/${n} ${M} ${red}/${n}`, `= ${frac(res)}`], [part('erste rot', r(red, n)), part('beide rot', res)], {
      ...opts,
      answerText: frac(res),
      mistakes: [{ value: mul(r(red, n), r(red - 1, n - 1)), hint: 'Mit Zurücklegen: die Kugel kommt zurück, es bleiben ' + n }]
    });
  }, T3),
  sub('4.5', 'muenze', 'Mindestens einmal', '4.5-und-oder', 2, (rng, tier) => {
    const side = rng.pick(['Kopf', 'Zahl']);
    if (tier === 0) {
      // Münze: mindestens einmal, nie oder jedes Mal
      const k = rng.int(2, 5);
      const kind = rng.int(0, 2);
      const one = r(1, 2 ** k);
      if (kind === 0) {
        const res = rsub(r(1), one);
        return base('4.5', '4.5.muenze', `${k}-mal eine Münze werfen: mindestens einmal ${side}?`, res, [`Gegenteil: nie ${side} = (1/2)${sup(k)} = 1/${2 ** k}`, `1 ${MINUS} 1/${2 ** k} = ${frac(res)}`], [part(`nie ${side} (Nenner)`, 2 ** k), part('Wahrscheinlichkeit', res)], { ...opts, answerText: frac(res) });
      }
      return base('4.5', '4.5.muenze', `${k}-mal eine Münze werfen: ${kind === 1 ? `nie ${side}` : `jedes Mal ${side}`}?`, one, [`Jeder Wurf 1/2, „und“ heißt multiplizieren: (1/2)${sup(k)}`, `= 1/${2 ** k}`], [part('Nenner', 2 ** k), part('Wahrscheinlichkeit', one)], { ...opts, answerText: frac(one) });
    }
    // Würfel und Münze, mindestens einmal über das Gegenteil
    let p: Rational, k: number, what: string, noneText: string;
    const pick = rng.int(0, tier === 1 ? 2 : 3);
    if (pick === 0) {
      const f = rng.int(1, 6);
      k = tier === 1 ? rng.int(2, 3) : rng.int(2, 4);
      p = r(1, 6);
      what = `mindestens eine ${FACES[f - 1]}`;
      noneText = `keine ${FACES[f - 1]}`;
    } else if (pick === 1) {
      k = tier === 1 ? rng.int(2, 5) : rng.int(3, 6);
      p = r(1, 2);
      const even = rng.chance(0.5);
      what = `mindestens eine ${even ? 'gerade' : 'ungerade'} Zahl`;
      noneText = `nur ${even ? 'ungerade' : 'gerade'} Zahlen`;
    } else if (pick === 2) {
      k = tier === 1 ? rng.int(6, 8) : rng.int(6, 10);
      const res = rsub(r(1), r(1, 2 ** k));
      return base('4.5', '4.5.muenze', `${k}-mal eine Münze werfen: mindestens einmal ${side}?`, res, [`Gegenteil: nie ${side} = (1/2)${sup(k)} = 1/${2 ** k}`, `1 ${MINUS} 1/${2 ** k} = ${frac(res)}`], [part(`nie ${side} (Nenner)`, 2 ** k), part('Wahrscheinlichkeit', res)], { ...opts, answerText: frac(res) });
    } else {
      k = rng.int(2, 4);
      const f1 = rng.int(1, 5);
      const f2 = rng.int(f1 + 1, 6);
      p = r(1, 3);
      what = `mindestens eine ${FACES[f1 - 1]} oder ${FACES[f2 - 1]}`;
      noneText = `keine ${FACES[f1 - 1]} und keine ${FACES[f2 - 1]}`;
    }
    const q = rsub(r(1), p);
    const none = r(q.n ** k, q.d ** k);
    const res = rsub(r(1), none);
    const sum = mul(p, r(k));
    return base('4.5', '4.5.muenze', `${k}-mal würfeln: ${what}?`, res, [`Gegenteil: ${noneText} = (${frac(q)})${sup(k)} = ${frac(none)}`, `1 ${MINUS} ${frac(none)} = ${frac(res)}`], [part(`${noneText}: Zähler von (${frac(q)})${sup(k)}`, q.n ** k), part('Wahrscheinlichkeit', res)], {
      ...opts,
      answerText: frac(res),
      mistakes: toNumber(sum) < 1 && !(sum.n === res.n && sum.d === res.d) ? [{ value: sum, hint: 'Nicht addieren: über das Gegenteil rechnen' }] : []
    });
  }, T3)
];

// ---------- 2.8 Wachstum & Zinsen ----------

const items28: ItemDef[] = [
  sub('2.8', 'zinseszins', 'Zinseszins', '2.8-zinseszins', 0, (rng, tier) => {
    const n = tier === 2 ? rng.pick([2, 3]) : 2;
    // Bei 3 Jahren nur 10 % oder 20 % auf volle Tausender, damit der Endbetrag höchstens Cent hat
    const amount = tier === 0 ? rng.pick([100, 200, 500, 1000, 2000, 5000, 10000]) : n === 3 ? rng.int(1, 9) * 1000 : rng.int(1, 50) * 100;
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
      answerText: money(res),
      mistakes: [{ value: askInterest ? r((amount * p * n) / 100) : r(amount + (amount * p * n) / 100), hint: 'Zinseszins: Zinsen werden mitverzinst' }]
    });
  }, T3),
  sub('2.8', 'mehrjahr', 'Wachstum über mehrere Jahre', '2.8-zinseszins', 0, (rng, tier) => {
    // leicht: 10, 20, 50 %; mittel: auch 5 und 25 %; schwer: drei Jahre (25 % höchstens einmal, sonst zu viele Stellen)
    const set = byTier(tier, [[10, 20, 50, -10, -20], [5, 10, 20, 25, 50, -10, -20], [10, 20, 25, 50, -10, -20, -50]]);
    let ps: number[];
    do ps = Array.from({ length: tier === 2 ? 3 : 2 }, () => rng.pick(set));
    while (ps.filter((x) => x === 25).length > 1);
    const fs = ps.map((x) => r(100 + x, 100));
    const total = fs.reduce((a, b) => mul(a, b), r(1));
    const change = mul(rsub(total, r(1)), r(100));
    const t = (x: number) => (x > 0 ? `+${x} %` : `${MINUS}${-x} %`);
    const what = rng.pick(['Der Umsatz', 'Die Nutzerzahl', 'Der Aktienkurs', 'Der Gewinn']);
    const years = ps.length === 3 ? `im ersten Jahr um ${t(ps[0])}, im zweiten um ${t(ps[1])}, im dritten um ${t(ps[2])}` : `im ersten Jahr um ${t(ps[0])}, im zweiten um ${t(ps[1])}`;
    const sum = ps.reduce((a, b) => a + b, 0);
    return base('2.8', '2.8.mehrjahr', `${what} ändert sich ${years}. Veränderung insgesamt?`, change, [`Faktoren multiplizieren: ${fs.map((f) => fmt(f)).join(` ${M} `)} = ${fmt(total)}`, `also ${change.n >= 0 ? '+' : ''}${fmt(change)} %`], [part(fs.map((f) => fmt(f)).join(` ${M} `), total), part('Veränderung in %', change)], {
      note: 'in %, mit Vorzeichen',
      needsMinus: true,
      mistakes: sum !== toNumber(change) ? [{ value: r(sum), hint: 'Nicht addieren: Faktoren multiplizieren' }] : []
    });
  }, T3),
  sub('2.8', 'verdopplung', '72er-Regel: Verdopplungszeit', '2.8-72er', 1, (rng, tier) => {
    // leicht: nur verdoppeln, mittel: auch vervierfachen, schwer: auch verachtfachen und halbieren
    const p = rng.pick(byTier(tier, [[2, 3, 4, 6, 8, 9, 12], [2, 3, 4, 6, 8, 9, 12, 18, 24], [2, 3, 4, 6, 8, 9, 12, 18, 24, 36]]));
    // Halbieren nur bei kleinen Raten: dort passt die 72er-Regel gut, bei großen Rückgängen nicht
    const times = tier === 0 ? 1 : tier === 1 ? (rng.chance(0.3) ? 2 : 1) : rng.pick(p <= 12 ? [1, 2, 3, 3, -1] : [1, 2, 3, 3]);
    if (times === -1) {
      const what = rng.pick(['Die Kaufkraft sinkt', 'Der Bestand schrumpft', 'Die Kundenzahl sinkt']);
      return base('2.8', '2.8.verdopplung', `${what} um ${p} % pro Jahr. Nach wie vielen Jahren hat ${what.startsWith('Die') ? 'sie' : 'er'} sich etwa halbiert?`, 72 / p, [`Halbieren geht mit der 72er-Regel genauso: 72 ${D} ${p} = ${72 / p} Jahre`], [part(`72 ${D} ${p}`, 72 / p)], { note: 'nach der 72er-Regel' });
    }
    const [what, has] = rng.pick([['Ein Sparguthaben wächst', 'hat es'], ['Der Umsatz wächst', 'hat er'], ['Die Bevölkerung wächst', 'hat sie'], ['Die Kosten steigen', 'haben sie']]);
    const verb = times === 1 ? 'verdoppelt' : times === 2 ? 'vervierfacht' : 'verachtfacht';
    const res = (72 * times) / p;
    return base('2.8', '2.8.verdopplung', `${what} um ${p} % pro Jahr. Nach wie vielen Jahren ${has} sich etwa ${verb}?`, res, times === 1 ? [`72er-Regel: 72 ${D} ${p} = ${res} Jahre`] : [`Verdoppeln: 72 ${D} ${p} = ${72 / p} Jahre`, `${times === 2 ? 'Vervierfachen = zweimal' : 'Verachtfachen = dreimal'} verdoppeln: ${fmt(res)} Jahre`], [part(`72 ${D} ${p}`, 72 / p), ...(times > 1 ? [part(`${times}-mal verdoppeln`, res)] : [])], { note: 'nach der 72er-Regel' });
  }, T3),
  sub('2.8', 'rate', 'Wachstumsrate aus Verdopplung', '2.8-72er', 1, (rng, tier) => {
    // leicht: 72 ÷ n geht glatt auf, mittel: beliebige n, schwer: vervierfachen oder verachtfachen
    const n = tier === 0 ? rng.pick([3, 4, 6, 8, 9, 12, 18, 24]) : rng.int(3, 12);
    const times = tier === 2 ? rng.pick([2, 3]) : tier === 1 && rng.chance(0.3) ? 2 : 1;
    const years = times * n;
    const exact = (2 ** (1 / n) - 1) * 100;
    // genau auf 0,1 (unter 10 % auf 0,01), Bewertung mit 10 % Toleranz
    const res = exact < 10 ? r(Math.round(exact * 100), 100) : r(Math.round(exact * 10), 10);
    const what = rng.pick(['Ein Umsatz', 'Eine Nutzerzahl', 'Ein Vermögen', 'Ein Markt']);
    const verb = times === 1 ? 'verdoppelt' : times === 2 ? 'vervierfacht' : 'verachtfacht';
    return base('2.8', '2.8.rate', `${what} ${verb} sich in ${years} Jahren. Wie viel % Wachstum pro Jahr, ungefähr?`, res, [times === 1 ? `Verdoppeln in ${n} Jahren` : `${times === 2 ? 'Vervierfachen = zweimal' : 'Verachtfachen = dreimal'} verdoppeln: einmal verdoppeln in ${n} Jahren`, `72er-Regel rückwärts: 72 ${D} ${n} ≈ ${fmt(roundTo(r(72, n), 1))} %`, `(genau ${fmt(res)} %)`], [...(times > 1 ? [part(`Jahre fürs Verdoppeln (${years} ${D} ${times})`, n)] : []), part(`72 ${D} ${n}`, roundTo(r(72, n), 1))], {
      kind: 'estimate',
      answerText: `≈ ${fmt(res)} %`,
      note: 'in %, ungefähr'
    });
  }, T3),
  sub('2.8', 'barwert', 'Barwert: heute wert', '2.8-barwert', 2, (rng, tier) => {
    // leicht: 1 Jahr mit 5 bis 50 %, mittel: 1 Jahr krummer Zins oder 2 Jahre mit 10/20 %, schwer: 2 Jahre beliebig oder 3 Jahre
    let n: number, p: number, pv: number;
    if (tier === 0) {
      n = 1;
      p = rng.pick([5, 10, 20, 25, 50]);
      pv = rng.int(1, 20) * 100;
    } else if (tier === 1) {
      if (rng.chance(0.5)) {
        n = 1;
        p = rng.pick([4, 6, 8, 12, 15]);
        pv = rng.int(2, 40) * 50;
      } else {
        n = 2;
        p = rng.pick([10, 20]);
        pv = rng.int(1, 20) * 100;
      }
    } else if (rng.chance(0.7)) {
      n = 2;
      p = rng.pick([5, 10, 20, 25]);
      pv = rng.int(1, 50) * 100;
    } else {
      n = 3;
      p = rng.pick([10, 20]);
      pv = rng.int(1, 9) * 1000;
    }
    const f = r(100 + p, 100);
    let fv = r(pv);
    for (let i = 0; i < n; i++) fv = mul(fv, f);
    const back: Rational[] = [fv];
    for (let i = 0; i < n; i++) back.push(div(back[i], f));
    const wrong = mul(fv, r((100 - p) ** n, 100 ** n));
    const when = n === 1 ? 'In 1 Jahr' : `In ${n} Jahren`;
    return base('2.8', '2.8.barwert', `${when} bekommst du ${money(fv)}. Zins ${p} % pro Jahr. Was ist das heute wert?`, pv, [
      `Heute wert = Betrag ÷ ${fmt(f)}${n > 1 ? ` (${n}-mal)` : ''}`,
      ...back.slice(1).map((v, i) => `${fmt(back[i])} ${D} ${fmt(f)} = ${fmt(v)}`)
    ], back.slice(1).map((v, i) => part(`${fmt(back[i])} ${D} ${fmt(f)}`, v)), {
      note: 'in €',
      mistakes: [{ value: wrong, hint: `Nicht ${p} % abziehen, sondern durch ${fmt(f)} teilen` }]
    });
  }, T3),
  sub('2.8', 'cagr', 'Wachstum pro Jahr (CAGR)', '2.8-cagr', 3, (rng, tier) => {
    // leicht: 2 Jahre, Endwert genau (100 → 121), mittel: 2 oder 3 Jahre gerundet (100 → 133), schwer: bis 5 Jahre, krumme Startwerte
    let n: number, p: number, a: number, b: number, exact: number, simpleAvg: number;
    do {
      if (tier === 0) {
        n = 2;
        p = rng.pick([30, 40, 50, 60]);
        a = rng.pick([100, 200, 300, 400, 500, 1000, 2000]);
      } else if (tier === 1) {
        n = rng.pick([2, 3]);
        p = rng.pick(n === 2 ? [5, 15, 25, 40] : [5, 10, 15, 20]);
        a = rng.pick([50, 80, 100, 200, 250, 400, 500, 1000]);
      } else {
        n = rng.int(3, 5);
        p = rng.pick([5, 8, 10, 12, 15, 20, 25]);
        a = rng.int(4, 90) * 10;
      }
      b = Math.round(a * (1 + p / 100) ** n);
      exact = ((b / a) ** (1 / n) - 1) * 100;
      // der typische Fehler (Gesamtwachstum ÷ Jahre) darf nicht in die 10-%-Toleranz fallen
      simpleAvg = ((b - a) / a / n) * 100;
    } while (Math.abs(p - exact) / exact > 0.05 || Math.abs(simpleAvg - exact) / exact <= 0.12 || (tier === 0 && Math.abs(b - a * (1 + p / 100) ** n) > 1e-6));
    // genau auf 0,1 (unter 10 % auf 0,01), Bewertung mit 10 % Toleranz
    const res = exact < 10 ? r(Math.round(exact * 100), 100) : r(Math.round(exact * 10), 10);
    const factor = roundTo(r(b, a), 2);
    const fp = r(100 + p, 100);
    const pow = (x: Rational, k: number): Rational => (k === 0 ? r(1) : mul(x, pow(x, k - 1)));
    const fpn = pow(fp, n);
    const fpnShown = roundTo(fpn, 2);
    const isExact = fpn.n === fpnShown.n && fpn.d === fpnShown.d;
    const simple = roundTo(r((b - a) * 100, a * n), 1);
    const what = rng.pick(['Der Umsatz', 'Die Nutzerzahl', 'Der Gewinn', 'Die Kundenzahl']);
    return base('2.8', '2.8.cagr', `${what} wächst in ${n} Jahren von ${fmt(a)} auf ${fmt(b)}. Wachstum pro Jahr, ungefähr?`, res, [
      `Faktor: ${fmt(b)} ${D} ${fmt(a)} ${r(b, a).d === factor.d && r(b, a).n === factor.n ? '=' : '≈'} ${fmt(factor)}`,
      `Bekannten Faktor suchen: ${fmt(fp)}${sup(n)} ${isExact ? '=' : '≈'} ${fmt(fpnShown)}, also etwa ${p} % pro Jahr`,
      `Nicht ${fmt(roundTo(r((b - a) * 100, a), 0))} % ${D} ${n}: das vergisst den Zinseszins`
    ], [part(`${fmt(b)} ${D} ${fmt(a)} (auf 2 Stellen)`, factor), part('Wachstum pro Jahr in %', p)], {
      kind: 'estimate',
      answerText: `≈ ${p} % (genau ${fmt(res)} %)`,
      note: 'in % pro Jahr, ungefähr',
      mistakes: Math.abs(toNumber(simple) - exact) / exact > 0.11 ? [{ value: simple, hint: 'Nicht einfach durch die Jahre teilen: Wachstum verzinst sich mit' }] : []
    });
  }, T3)
];

// ---------- 3.5 Marktgröße ----------

const items35: ItemDef[] = [
  sub('3.5', 'umsatz', 'Marktgröße in €', '3.5-markt', 0, (rng, tier) => {
    // leicht: runde Zahlen, mittel: vier Faktoren, schwer: krumme Einwohnerzahlen, Häufigkeit pro Monat, Preise mit Cent
    const pop = rng.pick(byTier(tier, [[10, 20, 40, 80], [4, 5, 8, 9, 10, 20, 40, 60, 80], [9, 17, 47, 67, 83]]));
    const share = rng.pick(byTier(tier, [[10, 20, 25, 50], [10, 20, 25, 30, 40, 50, 60], [15, 35, 45, 65]]));
    const per = rng.pick(byTier(tier, [[1, 2, 4, 10], [2, 3, 4, 6, 10, 12, 24, 50], [1, 2, 3, 4]]));
    const price = byTier(tier, [r(rng.pick([5, 10, 20, 50])), r(rng.pick([2, 3, 5, 8, 10, 15, 20, 30])), rng.pick([r(5, 2), r(9, 2), r(7), r(12), r(25, 2), r(18)])]);
    const perYear = tier === 2 ? per * 12 : per;
    const buyers = r(pop * share, 100);
    const res = mul(mul(buyers, r(perYear)), price);
    const thing = rng.pick(['kaufen Sportsocken', 'gehen ins Kino', 'kaufen Pflanzen', 'bestellen Pizza']);
    const often = per === 1 ? (tier === 2 ? 'einmal im Monat' : 'einmal im Jahr') : tier === 2 ? `${per}-mal im Monat` : `${per}-mal im Jahr`;
    const shown = tier === 2 ? fmt(roundSig(res, 3)) : fmt(res);
    return base('3.5', '3.5.umsatz', `${pop} Mio. Einwohner. ${share} % ${thing}, ${often}, je ${money(price)}. Marktgröße pro Jahr?`, res, [
      `Kunden: ${share} % von ${pop} Mio. = ${fmt(buyers)} Mio.`,
      tier === 2 ? `${fmt(buyers)} ${M} ${per} ${M} 12 ${M} ${fmt(price)} ≈ ${shown} Mio. €` : `${fmt(buyers)} ${M} ${per} ${M} ${fmt(price)} = ${fmt(res)} Mio. €`,
      ...(tier === 2 ? ['Grob runden reicht, 10 % Abweichung sind erlaubt'] : [])
    ], [part('Kunden in Mio.', buyers), part('Käufe in Mio.', mul(buyers, r(perYear))), part('Mio. €', res)], {
      kind: 'estimate',
      answerText: `≈ ${shown} Mio. €`,
      note: 'in Mio. €, ungefähr',
      timeLimitMs: 60000
    });
  }, T3),
  sub('3.5', 'menge', 'Mengen hochrechnen', '3.5-markt', 1, (rng, tier) => {
    // leicht: pro Monat oder Woche mit runden Zahlen, mittel: alle, schwer: krumme Einwohnerzahlen und Anteile
    const pop = rng.pick(byTier(tier, [[10, 20, 40, 80], [4, 5, 8, 9, 10, 20, 40, 60, 80, 330], [9, 17, 47, 67, 83, 330]]));
    const share = rng.pick(byTier(tier, [[10, 20, 25, 50], [10, 20, 25, 30, 40, 50, 60, 75, 80], [15, 35, 45, 65, 85]]));
    const things: [string, number, string][] = [
      ['kaufen {n}-mal pro Monat Brot', 12, 'Brote'],
      ['fahren {n}-mal pro Woche Bus', 52, 'Busfahrten'],
      ['streamen {n} Film(e) pro Woche', 52, 'Filme'],
      ['trinken Kaffee, je {n} Tasse(n) pro Tag', 365, 'Tassen'],
      ['putzen die Zähne {n}-mal pro Tag', 365, 'Zahnputz-Vorgänge']
    ];
    const thing = rng.pick(tier === 0 ? things.slice(0, 3) : things);
    const k = rng.int(1, tier === 0 ? 2 : 3);
    const buyers = r(pop * share, 100);
    const perYear = mul(buyers, r(k * thing[1]));
    // unter 1 Mrd. in Mio. fragen, sonst wäre die Antwort fast 0
    const inMio = toNumber(perYear) < 1000;
    const unit = inMio ? 'Mio.' : 'Mrd.';
    const res = inMio ? perYear : div(perYear, r(1000));
    const shown = fmt(roundSig(res, 2));
    const label = thing[0].replace('{n}-mal', k === 1 ? 'einmal' : `${k}-mal`).replace('{n}', String(k)).replace('(n)', k > 1 ? 'n' : '').replace('(e)', k > 1 ? 'e' : '');
    return base('3.5', '3.5.menge', `${pop} Mio. Menschen, ${share} % ${label}. ${thing[2]} pro Jahr in ${unit}?`, res, [`${share} % von ${pop} Mio. = ${fmt(buyers)} Mio.`, `${fmt(buyers)} Mio. ${M} ${k} ${M} ${thing[1]} ≈ ${shown} ${unit}`, thing[1] === 365 ? '365 ≈ 400 macht das Überschlagen leichter (dann etwas abziehen)' : 'Einheiten mitschreiben, dann Nullen zählen'], [part('Menschen in Mio.', buyers), part(`${unit} pro Jahr`, res)], {
      kind: 'estimate',
      answerText: `≈ ${shown} ${unit}`,
      note: `in ${unit}, ungefähr`,
      timeLimitMs: 60000
    });
  }, T3)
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
  sub('4.6', 'marge', 'Marge', '4.6-marge', 1, (rng, tier) => {
    // leicht: 10, 20, 25, 50 % von vollen Tausendern; mittel: übliche Margen; schwer: krumme Margen, auch rückwärts
    const m = rng.pick(byTier(tier, [[10, 20, 25, 50], [5, 8, 10, 12, 15, 20, 25, 30, 40], [4, 6, 7, 12, 14, 16, 35, 45]]));
    const revenue = tier === 0 ? rng.int(2, 20) * 1000 : rng.int(2, tier === 2 ? 60 : 40) * (100 / gcdInt(m, 100)) * 100;
    const profit = (revenue * m) / 100;
    const kind = tier === 2 ? rng.int(0, 2) : 0;
    if (kind === 1)
      return base('4.6', '4.6.marge', `Umsatz ${fmt(revenue)} €, Marge ${m} %. Gewinn?`, profit, [`Gewinn = Umsatz ${M} Marge = ${fmt(revenue)} ${M} ${fmt(r(m, 100))} = ${fmt(profit)} €`], [part(`1 % von ${fmt(revenue)}`, r(revenue, 100)), part('Gewinn in €', profit)], { note: 'in €' });
    if (kind === 2)
      return base('4.6', '4.6.marge', `Gewinn ${fmt(profit)} €, Marge ${m} %. Umsatz?`, revenue, [`Umsatz = Gewinn ${D} Marge = ${fmt(profit)} ${D} ${fmt(r(m, 100))} = ${fmt(revenue)} €`], [part(`1 % des Umsatzes (${fmt(profit)} ${D} ${m})`, r(profit, m)), part('Umsatz in €', revenue)], {
        note: 'in €'
      });
    return base('4.6', '4.6.marge', `Umsatz ${fmt(revenue)} €, Gewinn ${fmt(profit)} €. Marge?`, m, [`Marge = Gewinn ${D} Umsatz = ${fmt(profit)} ${D} ${fmt(revenue)} = ${m} %`], [part('Marge in %', m)], {
      note: 'in %',
      mistakes: [{ value: roundTo(r(profit * 100, revenue - profit), 0), hint: 'Marge bezieht sich auf den Umsatz, nicht auf die Kosten' }]
    });
  }, T3),
  sub('4.6', 'breakeven', 'Break-even', '4.6-breakeven', 2, (rng, tier) => {
    // leicht: runder Deckungsbeitrag, mittel: beliebige Preise, schwer: Preise mit 50 Cent oder ein Gewinnziel
    let price: Rational, varCost: Rational, fix: number, target = 0;
    const withTarget = tier === 2 && rng.chance(0.5);
    for (;;) {
      if (tier === 0) {
        const db = rng.pick([5, 10, 20, 25, 50]);
        price = r(rng.int(db + 2, db + 40));
        varCost = rsub(price, r(db));
        fix = rng.int(2, 60) * 1000;
      } else if (tier === 2 && !withTarget) {
        price = r(rng.int(16, 120), 2);
        varCost = r(rng.int(4, price.n * (2 / price.d) - 6), 2);
        fix = rng.int(2, 60) * 1000;
      } else {
        price = r(rng.int(8, 60));
        varCost = r(rng.int(2, price.n - 3));
        fix = rng.int(2, 60) * 1000;
        if (withTarget) target = rng.int(1, 20) * 1000;
      }
      const db = rsub(price, varCost);
      const n = div(r(fix + target), db);
      if (n.d === 1 && (tier < 2 || withTarget || price.d === 2 || varCost.d === 2)) break;
    }
    const db = rsub(price, varCost);
    const n = div(r(fix + target), db);
    if (withTarget)
      return base('4.6', '4.6.breakeven', `Fixkosten ${fmt(fix)} €, Preis ${money(price)}, variable Kosten ${money(varCost)} pro Stück. Wie viele Stück für einen Gewinn von ${fmt(target)} €?`, n, [`Deckungsbeitrag pro Stück: ${money(price)} ${MINUS} ${money(varCost)} = ${money(db)}`, `Zu decken: ${fmt(fix)} + ${fmt(target)} = ${fmt(fix + target)} €`, `${fmt(fix + target)} ${D} ${fmt(db)} = ${fmt(n)} Stück`], [part('Deckungsbeitrag', db), part('Fixkosten plus Gewinn', fix + target), part('Stück', n)], {
        mistakes: [{ value: div(r(fix), db), hint: 'Der Gewinn muss zusätzlich zu den Fixkosten gedeckt werden' }]
      });
    return base('4.6', '4.6.breakeven', `Fixkosten ${fmt(fix)} €, Preis ${money(price)}, variable Kosten ${money(varCost)} pro Stück. Break-even bei wie vielen Stück?`, n, [`Deckungsbeitrag pro Stück: ${money(price)} ${MINUS} ${money(varCost)} = ${money(db)}`, `${fmt(fix)} ${D} ${fmt(db)} = ${fmt(n)} Stück`], [part('Deckungsbeitrag', db), part('Stück', n)], {
      mistakes: [{ value: div(r(fix), price), hint: 'Erst die variablen Kosten abziehen (Deckungsbeitrag)' }]
    });
  }, T3),
  sub('4.6', 'roi', 'Rendite und Amortisation', '4.6-roi', 3, (rng, tier) => {
    // leicht: 10 bis 50 %, glatte Jahre; mittel: übliche Werte; schwer: halbe Prozent und halbe Jahre
    const invest = rng.int(2, tier === 0 ? 20 : 50) * 10000;
    if (rng.chance(0.5)) {
      const pct = rng.pick(byTier(tier, [[r(10), r(20), r(25), r(50)], [r(5), r(8), r(10), r(12), r(15), r(20), r(25), r(40)], [r(15, 2), r(25, 2), r(6), r(18), r(35), r(45, 2)]]));
      const gain = mul(r(invest, 100), pct);
      return base('4.6', '4.6.roi', `Eine Investition von ${fmt(invest)} € bringt ${fmt(gain)} € Gewinn pro Jahr. Rendite (ROI) pro Jahr?`, pct, [`ROI = Gewinn ${D} Investition = ${fmt(gain)} ${D} ${fmt(invest)} = ${fmt(pct)} %`], [part('1 % der Investition', r(invest, 100)), part('ROI in %', pct)], { note: 'in %' });
    }
    const years = rng.pick(byTier(tier, [[r(2), r(4), r(5), r(10)], [r(2), r(4), r(5), r(8), r(10)], [r(5, 4), r(5, 2), r(25, 4), r(25, 2), r(4), r(8)]]));
    const perYear = div(r(invest), years);
    return base('4.6', '4.6.roi', `Eine Maschine kostet ${fmt(invest)} € und spart ${fmt(perYear)} € pro Jahr. Nach wie vielen Jahren hat sie sich bezahlt gemacht?`, years, [`Amortisation = Kosten ${D} Ersparnis pro Jahr = ${fmt(invest)} ${D} ${fmt(perYear)} = ${fmt(years)}`], [part('Jahre', years)], { note: 'in Jahren' });
  }, T3),
  sub('4.6', 'marktanteil', 'Marktanteil', '4.6-marge', 3, (rng, tier) => {
    // leicht: 10 bis 50 %, mittel: übliche Anteile, schwer: krumme Anteile wie 12,5 % oder 7 %
    const share = rng.pick(byTier(tier, [[r(10), r(20), r(25), r(50)], [r(5), r(8), r(10), r(12), r(15), r(20), r(25), r(30), r(40)], [r(4), r(6), r(7), r(14), r(35), r(25, 2), r(5, 2), r(35, 2)]]));
    const f = div(share, r(100));
    const market = tier === 0 ? rng.int(1, 20) * 100 : rng.int(2, tier === 1 ? 90 : 60) * f.d * (tier === 1 ? 10 : 1);
    const own = mul(r(market), f);
    if (rng.chance(0.5)) return base('4.6', '4.6.marktanteil', `Der Markt ist ${fmt(market)} Mio. € groß, die Firma macht ${fmt(own)} Mio. € Umsatz. Marktanteil?`, share, [`${fmt(own)} ${D} ${fmt(market)} = ${fmt(share)} %`], [part('Marktanteil in %', share)], { note: 'in %' });
    return base('4.6', '4.6.marktanteil', `Die Firma hat ${fmt(share)} % Marktanteil und ${fmt(own)} Mio. € Umsatz. Wie groß ist der Markt?`, market, [`${fmt(own)} ${D} ${fmt(f)} = ${fmt(market)} Mio. €`], [part('Markt in Mio. €', market)], { note: 'in Mio. €' });
  }, T3),
  sub('4.6', 'aufschlag', 'Aufschlag und Marge umrechnen', '4.6-aufschlag', 4, (rng, tier) => {
    const toMarge = rng.chance(0.5);
    if (tier === 0) {
      // Einkauf und Verkauf gegeben, ganzzahlige Antwort
      const pctV = rng.pick(toMarge ? [10, 20, 25, 30, 40, 50, 60, 75, 80] : [10, 20, 25, 30, 40, 50, 60, 75, 100]);
      const step = 100 / gcdInt(pctV, 100);
      let cost: number, price: number;
      if (toMarge) {
        price = step * rng.int(Math.max(1, Math.ceil(20 / step)), Math.floor(400 / step));
        cost = (price * (100 - pctV)) / 100;
      } else {
        cost = step * rng.int(Math.max(1, Math.ceil(20 / step)), Math.floor(400 / step));
        price = (cost * (100 + pctV)) / 100;
      }
      const gain = price - cost;
      const other = roundTo(r(gain * 100, toMarge ? cost : price), 0);
      return base('4.6', '4.6.aufschlag', `Einkauf ${fmt(cost)} €, Verkauf ${fmt(price)} €. ${toMarge ? 'Marge?' : 'Aufschlag?'}`, pctV, [
        `Gewinn = ${fmt(price)} ${MINUS} ${fmt(cost)} = ${fmt(gain)} €`,
        toMarge ? `Marge = Gewinn ${D} Verkaufspreis = ${fmt(gain)} ${D} ${fmt(price)} = ${pctV} %` : `Aufschlag = Gewinn ${D} Einkaufspreis = ${fmt(gain)} ${D} ${fmt(cost)} = ${pctV} %`
      ], [part('Gewinn in €', gain), part(toMarge ? 'Marge in %' : 'Aufschlag in %', pctV)], {
        note: 'in %',
        mistakes: [{ value: other, hint: toMarge ? 'Das wäre der Aufschlag. Marge = Gewinn ÷ Verkaufspreis' : 'Das wäre die Marge. Aufschlag = Gewinn ÷ Einkaufspreis' }]
      });
    }
    // direkt umrechnen: mittel mit glatten Paaren (25 % ↔ 20 %), schwer gerundet
    const list = tier === 1 ? (toMarge ? [25, 60, 100, 150, 300, 400, 900] : [20, 37.5, 50, 60, 75, 80, 90]) : toMarge ? [10, 15, 20, 30, 35, 40, 45, 70, 80, 120, 200] : [10, 15, 25, 30, 35, 40, 45, 55, 65, 70];
    let fromR: Rational, exact: Rational;
    do {
      const v = rng.pick(list);
      fromR = r(v * 2, 2);
      exact = toMarge ? div(mul(r(100), fromR), add(r(100), fromR)) : div(mul(r(100), fromR), rsub(r(100), fromR));
    } while (tier === 2 && Math.abs((toNumber(exact) % 1) - 0.5) < 0.1);
    const res = tier === 2 ? roundTo(exact, 0) : exact;
    const rel = tier === 2 && !(res.n === exact.n && res.d === exact.d) ? '≈' : '=';
    const f = fmt(fromR);
    const prompt = toMarge
      ? rng.pick([`Aufschlag ${f} %. Marge?`, `Ein Händler schlägt ${f} % auf den Einkaufspreis auf. Wie groß ist seine Marge?`, `Preis = Kosten + ${f} %. Welcher Anteil des Preises ist Gewinn?`])
      : rng.pick([`Marge ${f} %. Aufschlag?`, `Ein Händler will ${f} % Marge. Wie viel % muss er auf den Einkaufspreis aufschlagen?`, `${f} % des Verkaufspreises sind Gewinn. Aufschlag auf die Kosten?`]);
    const rest = toMarge ? add(r(100), fromR) : rsub(r(100), fromR);
    return base('4.6', '4.6.aufschlag', prompt, res, toMarge
      ? [`Kosten 100 → Preis ${fmt(rest)}, Gewinn ${f}`, `Marge = ${f} ${D} ${fmt(rest)} ${rel} ${fmt(res)} %`]
      : [`Preis 100 → Gewinn ${f}, Kosten ${fmt(rest)}`, `Aufschlag = ${f} ${D} ${fmt(rest)} ${rel} ${fmt(res)} %`], [
      part(toMarge ? 'Preis bei Kosten 100' : 'Kosten bei Preis 100', rest),
      part(`${f} ${D} ${fmt(rest)} in %${tier === 2 ? ' (ganze %)' : ''}`, res)
    ], {
      note: tier === 2 ? 'in ganzen %' : 'in %',
      mistakes: [{ value: fromR, hint: toMarge ? 'Die Marge bezieht sich auf den Preis und ist kleiner als der Aufschlag' : 'Der Aufschlag bezieht sich auf die Kosten und ist größer als die Marge' }]
    });
  }, T3)
];

const gcdInt = (a: number, b: number): number => (b ? gcdInt(b, a % b) : Math.abs(a));

const lvl = (id: string, stage: number, name: string, targetMs: number, items: ItemDef[], cards: Level['cards']): Level => ({ id, stage, name, unlockAfter: [], threshold: 0.85, targetMs, items, cards });

export const stage4: Level[] = [
  lvl('2.8', 2, 'Wachstum & Zinsen', 20000, items28, [
    { id: '2.8-zinseszins', title: 'Zinseszins', lines: ['Jedes Jahr mit dem Faktor malnehmen.', '1000 € zu 10 %, 2 Jahre: 1000 · 1,1 · 1,1 = 1210 €', 'Nicht 1200: die Zinsen werden mitverzinst.'], example: '2.8.zinseszins' },
    { id: '2.8-72er', title: '72er-Regel', lines: ['Verdopplungszeit ≈ 72 ÷ Zinssatz.', '6 % pro Jahr: 72 ÷ 6 = 12 Jahre.', 'Rückwärts: verdoppelt in 8 Jahren → etwa 9 %.'], example: '2.8.verdopplung' },
    { id: '2.8-barwert', title: 'Barwert: was ist es heute wert?', lines: ['Heute wert = späterer Betrag ÷ Zinsfaktor.', '110 € in 1 Jahr bei 10 %: 110 ÷ 1,1 = 100 €', '121 € in 2 Jahren: 121 ÷ 1,1 ÷ 1,1 = 100 €', 'Nicht 10 % abziehen: 110 − 11 = 99 ist falsch.'], example: '2.8.barwert' },
    { id: '2.8-cagr', title: 'Wachstum pro Jahr (CAGR)', lines: ['Erst den Faktor bilden: 100 → 133 = 1,33.', 'Bekannte Faktoren: 1,1² = 1,21, 1,1³ ≈ 1,33, 1,2² = 1,44', 'Also etwa 10 % pro Jahr, nicht 33 ÷ 3 = 11 %.', 'Verdoppelt in n Jahren: etwa 72 ÷ n %.'], example: '2.8.cagr' }
  ]),
  lvl('3.5', 3, 'Marktgröße schätzen', 45000, items35, [
    { id: '3.5-markt', title: 'Marktgröße in Schritten', lines: ['Einwohner × Anteil × Häufigkeit × Preis.', '8 Mio. · 25 % = 2 Mio. Kunden', '2 Mio. · 4 Käufe · 10 € = 80 Mio. €', 'Einheiten mitschreiben, dann Nullen zählen.'], example: '3.5.umsatz' }
  ]),
  lvl('4.6', 4, 'Wirtschaftsrechnen', 25000, items46, [
    { id: '4.6-gewinn', title: 'Umsatz und Gewinn', lines: ['Umsatz = Preis × Menge.', 'Gewinn = Umsatz − Kosten.', '12 € · 5000 = 60.000 €, minus 45.000 € = 15.000 €'], example: '4.6.gewinn' },
    { id: '4.6-marge', title: 'Marge und Marktanteil', lines: ['Marge = Gewinn ÷ Umsatz.', '12.000 von 80.000 = 15 %', 'Marktanteil = eigener Umsatz ÷ Marktgröße.'], example: '4.6.marge' },
    { id: '4.6-roi', title: 'Rendite und Amortisation', lines: ['ROI = Gewinn pro Jahr ÷ Investition.', '30.000 von 200.000 = 15 %', 'Amortisation = Kosten ÷ Ersparnis pro Jahr.'], example: '4.6.roi' },
    { id: '4.6-breakeven', title: 'Break-even', lines: ['Deckungsbeitrag = Preis − variable Kosten.', 'Break-even = Fixkosten ÷ Deckungsbeitrag.', '60.000 ÷ (25 − 13) = 5000 Stück'], example: '4.6.breakeven' },
    { id: '4.6-aufschlag', title: 'Aufschlag oder Marge', lines: ['Aufschlag = Gewinn ÷ Kosten, Marge = Gewinn ÷ Preis.', 'Aufschlag 25 %: Kosten 100, Preis 125 → Marge 25 ÷ 125 = 20 %', 'Marge 20 %: Preis 100, Kosten 80 → Aufschlag 20 ÷ 80 = 25 %', 'Die Marge ist immer kleiner als der Aufschlag.'], example: '4.6.aufschlag' }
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

