import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '../src/lib/chapters';
import { LEVELS } from '../src/lib/tasks';
import KNOWN from './known-ids.json';

const items = LEVELS.flatMap((l) => l.items.map((it) => it.key));
const levels = LEVELS.map((l) => l.id);
const chapters = CHAPTERS.map((c) => c.id);
const cards = LEVELS.flatMap((l) => l.cards.map((c) => c.id));

// Gespeicherte Antworten verweisen auf diese IDs. Sie dürfen nie umbenannt oder entfernt werden,
// sonst gehen Lernstände verloren. Neue IDs sind erlaubt: dann known-ids.json ergänzen.
describe('Feste IDs für gespeicherte Daten', () => {
  it('alle bekannten Aufgaben-, Level-, Kapitel- und Karten-IDs gibt es noch', () => {
    expect(KNOWN.items.filter((k: string) => !items.includes(k))).toEqual([]);
    expect(KNOWN.levels.filter((k: string) => !levels.includes(k))).toEqual([]);
    expect(KNOWN.chapters.filter((k: number) => !chapters.includes(k))).toEqual([]);
    expect(KNOWN.cards.filter((k: string) => !cards.includes(k))).toEqual([]);
  });

  it('jede aktuelle ID steht in known-ids.json (neue IDs dort eintragen)', () => {
    expect(items.filter((k) => !KNOWN.items.includes(k))).toEqual([]);
    expect(levels.filter((k) => !KNOWN.levels.includes(k))).toEqual([]);
    expect(chapters.filter((k) => !KNOWN.chapters.includes(k))).toEqual([]);
    expect(cards.filter((k) => !KNOWN.cards.includes(k))).toEqual([]);
  });

  it('IDs sind eindeutig', () => {
    for (const ids of [items, levels, chapters, cards]) expect(new Set<string | number>(ids).size).toBe(ids.length);
  });

  it('das Präfix jeder Aufgaben- und Karten-ID passt zum Level', () => {
    for (const l of LEVELS) {
      for (const it of l.items) {
        // Fakten: "1.1:7x8", Untertypen: "1.7.nahe-rund"
        const sep = it.type === 'fact' ? ':' : '.';
        expect(it.key.startsWith(l.id + sep), it.key).toBe(true);
        expect(it.key.length, it.key).toBeGreaterThan(l.id.length + 1);
      }
      for (const c of l.cards) expect(c.id.startsWith(l.id + '-'), c.id).toBe(true);
    }
  });
});
