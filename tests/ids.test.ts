import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '../src/lib/chapters';
import { LEVELS } from '../src/lib/tasks';
import KNOWN from './known-ids.json';

// Gespeicherte Antworten verweisen auf diese IDs. Sie dürfen nie umbenannt oder entfernt werden,
// sonst gehen Lernstände verloren. Neue IDs sind erlaubt: dann known-ids.json ergänzen.
describe('Feste IDs für gespeicherte Daten', () => {
  it('alle bekannten Aufgaben-, Level- und Kapitel-IDs gibt es noch', () => {
    const items = new Set(LEVELS.flatMap((l) => l.items.map((it) => it.key)));
    const levels = new Set(LEVELS.map((l) => l.id));
    const chapters = new Set(CHAPTERS.map((c) => c.id));
    expect(KNOWN.items.filter((k: string) => !items.has(k))).toEqual([]);
    expect(KNOWN.levels.filter((k: string) => !levels.has(k))).toEqual([]);
    expect(KNOWN.chapters.filter((k: number) => !chapters.has(k))).toEqual([]);
  });
});
